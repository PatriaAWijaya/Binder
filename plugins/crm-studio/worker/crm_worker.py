"""CRM Studio worker: supervised sidecar for the BINDER Electron main process."""
from __future__ import annotations
import csv, hmac, io, json, os, signal, sys, threading, time, urllib.request, uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any, Callable

Row = dict[str, Any]
MAX_BODY = 256 * 1024
MAX_CSV_BYTES = 200_000
MAX_MATCH = 1000
MAX_CSV_ROWS = 500
TX_CHUNK = 50
SUPPORTED_SOURCES = ["maps", "wa_group", "telegram", "csv"]
RUNTIME_LABELS = {"bundled", "development"}
COUNTS_SQL = ("SELECT (SELECT count(*)::int FROM leads) AS leads,"
              "(SELECT count(*)::int FROM campaigns) AS campaigns,"
              "(SELECT count(*)::int FROM antrean_balasan WHERE status='menunggu') AS waiting")


class JobError(Exception):
    """Job failure that carries an error code only."""
    def __init__(self, code: str, status: int = 400, extra: Row | None = None) -> None:
        super().__init__(code)
        self.code, self.status, self.extra = code, status, extra or {}


class GatewayError(Exception):
    """The database gateway did not give a valid answer."""


class State:
    """Shared state of the worker. Access is guarded by a lock."""
    def __init__(self) -> None:
        self.lock = threading.Lock()
        self.port = 0
        self.config: Row | None = None
        self.gateway = False
        self.counts: Row | None = None
        self.done = 0
        self.refused = 0
        self.runner = {"claimed": 0, "done": 0, "failed": 0, "paused": 0,
                       "recovered": 0, "cycles": 0, "maxCycle": 0, "running": None}

    def add(self, done: int = 0, refused: int = 0) -> None:
        with self.lock:
            self.done += done
            self.refused += refused

    def set_gateway(self, ok: bool, counts: Row | None) -> None:
        with self.lock:
            self.gateway, self.counts = ok, counts

    def health(self) -> Row:
        with self.lock:
            cfg = self.config
            return {"ok": True, "service": "crm-worker" if cfg else "starting",
                    "gateway": "connected" if self.gateway else "waiting",
                    "runtime": cfg["runtimeLabel"] if cfg else None,
                    "python": sys.version.split()[0],
                    "counts": dict(self.counts) if self.counts else None,
                    "jobs": {"done": self.done, "refused": self.refused},
                    "runner": dict(self.runner)}


STATE = State()


def log(message: str) -> None:
    """Write one line to stdout and flush it."""
    print(message, flush=True)


def fail(message: str, code: int) -> int:
    """Write a message to stderr and return the exit code."""
    print(f"crm-worker: {message}", file=sys.stderr, flush=True)
    return code


# ---------- Configuration ----------

def _is_int(v: Any) -> bool:
    return isinstance(v, int) and not isinstance(v, bool)


def parse_config(line: str) -> Row:
    """Check the config line. Raise ValueError if it is not valid."""
    cfg = json.loads(line)
    if not isinstance(cfg, dict) or cfg.get("role") != "crm-worker":
        raise ValueError("role")
    if not _is_int(cfg.get("gatewayPort")) or not 1 <= cfg["gatewayPort"] <= 65535:
        raise ValueError("gatewayPort")
    for key in ("gatewayToken", "controlToken"):
        v = cfg.get(key)
        if not isinstance(v, str) or not 1 <= len(v) <= 512:
            raise ValueError(key)
    if cfg.get("runtimeLabel") not in RUNTIME_LABELS:
        raise ValueError("runtimeLabel")
    wd = cfg.get("whatsappDispatch")
    if not isinstance(wd, dict) or wd.get("mode") != "test":
        raise ValueError("whatsappDispatch")
    allow = wd.get("allowlist")
    if not isinstance(allow, list) or not all(isinstance(a, str) for a in allow):
        raise ValueError("allowlist")
    runner = cfg.get("jobRunner")
    if runner is not None:
        if not isinstance(runner, dict):
            raise ValueError("jobRunner")
        for key, lo, hi in (("pollMs", 50, 60000), ("claimDelayMs", 0, 60000),
                            ("maxPerCycle", 1, 50), ("timeoutMs", 100, 600000),
                            ("staleMs", 1000, 3600000), ("maxAttempts", 1, 10)):
            if key in runner and (not _is_int(runner[key]) or not lo <= runner[key] <= hi):
                raise ValueError("jobRunner." + key)
        clock = runner.get("clockIso")
        if clock is not None and (not isinstance(clock, str) or len(clock) > 40):
            raise ValueError("jobRunner.clockIso")
    return cfg


def read_config(ready: threading.Event) -> None:
    """Read the first stdin line and store the checked config."""
    try:
        STATE.config = parse_config(sys.stdin.readline(65536))
    except (ValueError, OSError):
        STATE.config = None
    ready.set()


# ---------- Gateway client ----------

_TL = threading.local()


def gateway_call(kind: str, sql: str | None = None, params: list[Any] | None = None,
                 statements: list[Row] | None = None) -> list[Row]:
    """Call the database gateway and return the result rows.

    A queued job carries a deadline in thread local storage. The check here
    stops the job at its next gateway call after the deadline. One call in
    flight can still finish. That call has its own 10 second limit.
    """
    deadline = getattr(_TL, "deadline", None)
    if deadline is not None and time.monotonic() > deadline:
        raise JobError("job_timeout")
    if owner_claim_lost.get(threading.get_ident()):
        raise JobError("job_claim_lost")
    cfg = STATE.config
    if cfg is None:
        raise GatewayError()
    body = {"version": 1, "kind": kind, "sql": sql, "params": params or [],
            "statements": statements or []}
    req = urllib.request.Request(
        f"http://127.0.0.1:{cfg['gatewayPort']}/v1/database",
        data=json.dumps(body).encode(), method="POST",
        headers={"Content-Type": "application/json",
                 "Authorization": "Bearer " + cfg["gatewayToken"]})
    # An empty proxy map keeps the call on the loopback interface.
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    try:
        with opener.open(req, timeout=10) as resp:
            payload = json.loads(resp.read(8_000_000))
    except (OSError, ValueError):
        raise GatewayError() from None
    result = payload.get("result") if isinstance(payload, dict) else None
    if not isinstance(payload, dict) or payload.get("ok") is not True:
        raise GatewayError()
    if isinstance(result, list):  # A transaction answers with one result per statement.
        return []
    if not isinstance(result, dict):
        raise GatewayError()
    rows = result.get("rows", [])
    if not isinstance(rows, list) or not all(isinstance(r, dict) for r in rows):
        raise GatewayError()
    return rows


def query(sql: str, params: list[Any] | None = None) -> list[Row]:
    """Run a read query through the gateway."""
    return gateway_call("query", sql, params)


def execute(sql: str, params: list[Any] | None = None) -> list[Row]:
    """Run a write statement through the gateway."""
    return gateway_call("execute", sql, params)


# ---------- Input validation ----------

def get_str(job: Row, key: str, max_len: int, required: bool = True) -> str | None:
    """Return a bounded string field. Raise invalid_input if wrong."""
    v = job.get(key)
    if v is None and not required:
        return None
    if not isinstance(v, str) or len(v) > max_len or (required and not v.strip()):
        raise JobError("invalid_input")
    return v.strip() or None


def get_uuid(job: Row, key: str, required: bool = True) -> str | None:
    """Return a canonical UUID string field."""
    v = get_str(job, key, 36, required)
    if v is None:
        return None
    try:
        return str(uuid.UUID(v))
    except ValueError:
        raise JobError("invalid_input") from None


# ---------- Jobs ----------

def build_where(rule: Row, start: int) -> tuple[str, list[Any]]:
    """Build a WHERE clause from known rule keys. Parameters start at $start."""
    parts: list[str] = []
    params: list[Any] = []
    for key, col, op in (("sumber", "sumber", "="), ("kategori", "kategori", "="),
                         ("kota", "kota", "="), ("minSkor", "skor", ">=")):
        if key in rule:
            params.append(rule[key])
            parts.append(f"{col} {op} ${start + len(params) - 1}")
    return (" AND ".join(parts) or "TRUE"), params


def job_segment(job: Row) -> Row:
    """Create or reuse a segment and add the matching leads."""
    name = get_str(job, "name", 200)
    rule = job.get("rule")
    if not isinstance(rule, dict) or not set(rule) <= {"sumber", "kategori", "kota", "minSkor"}:
        raise JobError("invalid_input")
    for key in ("sumber", "kategori", "kota"):
        if key in rule and (not isinstance(rule[key], str) or not 0 < len(rule[key]) <= 100):
            raise JobError("invalid_input")
    if "minSkor" in rule and (not _is_int(rule["minSkor"]) or not 0 <= rule["minSkor"] <= 100):
        raise JobError("invalid_input")
    clause, params = build_where(rule, 1)
    matched = int(query("SELECT count(*)::int AS n FROM leads WHERE " + clause, params)[0]["n"])
    if matched > MAX_MATCH:
        raise JobError("too_many")
    found = query("SELECT id::text AS id FROM segments WHERE nama=$1 LIMIT 1", [name])
    if found:
        seg_id = found[0]["id"]
    else:
        seg_id = execute("INSERT INTO segments(nama,aturan) VALUES($1,$2::jsonb) RETURNING id::text AS id",
                         [name, json.dumps(rule, sort_keys=True)])[0]["id"]
    clause, params = build_where(rule, 2)
    added = execute("INSERT INTO lead_segments(lead_id,segment_id) SELECT id,$1::uuid FROM leads WHERE "
                    + clause + " ON CONFLICT DO NOTHING RETURNING lead_id::text AS lead_id",
                    [seg_id] + params)
    execute("UPDATE segments SET jumlah_lead=(SELECT count(*) FROM lead_segments WHERE segment_id=$1::uuid) "
            "WHERE id=$1::uuid", [seg_id])
    return {"segmentId": seg_id, "matched": matched, "added": len(added)}


def _num(v: Any) -> float:
    """Convert a database value to float. Return 0.0 if not possible."""
    try:
        return 0.0 if v is None or isinstance(v, bool) else float(v)
    except (TypeError, ValueError):
        return 0.0


def score_lead(row: Row) -> int:
    """Compute the deterministic lead score from 0 to 100."""
    score = 0
    phone = str(row.get("telepon") or "")
    if phone.isascii() and phone.isdigit() and phone.startswith("62") and len(phone) >= 10:
        score += 30
    if "@" in str(row.get("email") or ""):
        score += 20
    if str(row.get("website") or "").strip():
        score += 15
    rating, reviews = _num(row.get("rating")), _num(row.get("jumlah_ulasan"))
    score += 20 if rating >= 4.5 else 12 if rating >= 4.0 else 5 if rating > 0 else 0
    score += 15 if reviews >= 100 else 8 if reviews >= 20 else 3 if reviews > 0 else 0
    return score


def job_score_tag(job: Row) -> Row:
    """Score leads and optionally add a tag to all leads."""
    tag = get_str(job, "tag", 64, required=False)
    leads = query("SELECT id::text AS id, telepon, email, website, rating, jumlah_ulasan "
                  "FROM leads ORDER BY id LIMIT 1000")
    stmts = [{"sql": "UPDATE leads SET skor=$2 WHERE id=$1::uuid", "params": [r["id"], score_lead(r)]}
             for r in leads]
    for i in range(0, len(stmts), TX_CHUNK):
        gateway_call("transaction", statements=stmts[i:i + TX_CHUNK])
    tagged = 0
    if tag:
        tagged = len(execute("UPDATE leads SET minat=array_append(coalesce(minat,'{}'::text[]),$1::text) "
                             "WHERE NOT ($1::text = ANY(coalesce(minat,'{}'::text[]))) "
                             "RETURNING id::text AS id", [tag]))
    return {"scored": len(leads), "tagged": tagged}


INSERT_DRAFT_SQL = ("INSERT INTO messages(lead_id,campaign_id,arah,isi,channel,status) "
                    "VALUES($1::uuid,$2::uuid,'keluar',$3,'whatsapp','draf') RETURNING id::text AS id")


def job_draft_followup(job: Row) -> Row:
    """Save one follow-up draft message. It is never sent."""
    lead_id = get_uuid(job, "leadId")
    campaign_id = get_uuid(job, "campaignId", required=False)
    body = get_str(job, "body", 2000, required=False)
    rows = query("SELECT l.nama AS nama, l.tertahan AS tertahan, ls.kategori AS kategori FROM leads l "
                 "LEFT JOIN lead_stages ls ON ls.lead_id=l.id WHERE l.id=$1::uuid LIMIT 1", [lead_id])
    if not rows:
        raise JobError("lead_not_found")
    if rows[0].get("tertahan"):
        raise JobError("lead_held")
    if rows[0].get("kategori") == "blokir":
        raise JobError("lead_blocked")
    if body is None:
        body = f"Halo {rows[0].get('nama') or ''}, ini draf pesan tindak lanjut. Pesan ini belum dikirim."[:2000]
    # A rerun after a worker restart must not make a second draft.
    same = query("SELECT id::text AS id FROM messages WHERE lead_id=$1::uuid "
                 "AND campaign_id IS NOT DISTINCT FROM $2::uuid AND arah='keluar' "
                 "AND status='draf' AND isi=$3 LIMIT 1", [lead_id, campaign_id, body])
    if same:
        return {"draftId": same[0]["id"], "status": "draf", "sent": False, "deduped": True}
    draft = execute(INSERT_DRAFT_SQL, [lead_id, campaign_id, body])
    return {"draftId": draft[0]["id"], "status": "draf", "sent": False}


def job_campaign_run(job: Row) -> Row:
    """Make draft messages for a campaign. This job never sends."""
    campaign_id = get_uuid(job, "campaignId")
    limit = job.get("limit", 20)
    if not _is_int(limit) or not 1 <= limit <= 100:
        raise JobError("invalid_input")
    camp = query("SELECT nama, segment_id::text AS segment_id, status FROM campaigns "
                 "WHERE id=$1::uuid LIMIT 1", [campaign_id])
    if not camp:
        raise JobError("campaign_not_found")
    if not camp[0].get("segment_id"):
        raise JobError("campaign_has_no_segment")
    leads = query("SELECT l.id::text AS id, l.nama AS nama FROM leads l "
                  "JOIN lead_segments s ON s.lead_id=l.id "
                  "LEFT JOIN lead_stages ls ON ls.lead_id=l.id "
                  "WHERE s.segment_id=$1::uuid AND coalesce(ls.kategori,'cold') <> 'blokir' AND NOT l.tertahan "
                  "AND l.telepon IS NOT NULL ORDER BY l.skor DESC NULLS LAST LIMIT $2",
                  [camp[0]["segment_id"], limit])
    drafted = skipped = 0
    for lead in leads:
        exists = query("SELECT 1 AS x FROM messages WHERE lead_id=$1::uuid AND campaign_id=$2::uuid "
                       "AND status='draf' LIMIT 1", [lead["id"], campaign_id])
        if exists:
            skipped += 1
            continue
        text = (f"Halo {lead.get('nama') or ''}, kami dari kampanye {camp[0].get('nama') or ''}. "
                "Ini draf pesan dan belum dikirim.")[:2000]
        gateway_call("transaction", statements=[
            {"sql": INSERT_DRAFT_SQL, "params": [lead["id"], campaign_id, text]},
            {"sql": "UPDATE lead_stages SET campaign_id=$2::uuid WHERE lead_id=$1::uuid",
             "params": [lead["id"], campaign_id]}])
        drafted += 1
    return {"campaignId": campaign_id, "mode": "no-send", "drafted": drafted, "skipped": skipped, "sent": 0}


# ---------- Campaign batches ----------
# One batch is one campaign-batch job. Batches run in order. The first batch
# needs explicit approval in Studio. Later batches follow the recorded rule
# without new approval while the rule hash stays the approved hash. A changed
# rule parks the batch for approval again. The kill switch and quiet hours
# park the batch in jeda with an honest reason. Drafts stop at drafts and
# sent stays 0 in test mode. Held, blocked, and opt out leads never enter a
# batch. The draft insert is one statement, so refusal is atomic. A restart
# mid batch drafts only the rest of the batch because messages.batch_no
# records batch membership.

WIB_OFFSET_SECONDS = 7 * 3600


class BatchPark(Exception):
    """Park a batch job in jeda with an honest reason code."""

    def __init__(self, code: str, extra: Row | None = None) -> None:
        super().__init__(code)
        self.code, self.extra = code, extra or {}


def now_epoch() -> float:
    """Now in epoch seconds. Tests inject a synthetic clock in config."""
    clock = ((STATE.config or {}).get("jobRunner") or {}).get("clockIso")
    if isinstance(clock, str) and clock:
        try:
            from datetime import datetime, timezone

            parsed = datetime.fromisoformat(clock.replace("Z", "+00:00"))
            if parsed.tzinfo is None:
                parsed = parsed.replace(tzinfo=timezone.utc)
            return parsed.timestamp()
        except ValueError:
            pass
    return time.time()


def quiet_state(epoch: float) -> tuple[bool, float]:
    """Quiet hours 21.00 to 08.00 WIB. Return quiet flag and next window."""
    wib = epoch + WIB_OFFSET_SECONDS
    day_start = wib - (wib % 86400)
    hour = int((wib % 86400) // 3600)
    if hour >= 21:
        return True, day_start + 86400 + 8 * 3600 - WIB_OFFSET_SECONDS
    if hour < 8:
        return True, day_start + 8 * 3600 - WIB_OFFSET_SECONDS
    return False, epoch


OPTOUT_SQL = ("EXISTS (SELECT 1 FROM messages o WHERE o.lead_id=l.id "
              "AND o.arah='masuk' AND o.intent='berhenti')")
SEGMENT_LEADS_SQL = ("FROM leads l JOIN lead_segments s ON s.lead_id=l.id "
                     "LEFT JOIN lead_stages ls ON ls.lead_id=l.id "
                     "WHERE s.segment_id=$1::uuid ")
BATCH_COUNTS_SQL = (
    "SELECT "
    f"(count(*) FILTER (WHERE {OPTOUT_SQL}))::int AS refused_optout, "
    f"(count(*) FILTER (WHERE NOT {OPTOUT_SQL} AND coalesce(ls.kategori,'cold')='blokir'))::int AS refused_blocked, "
    f"(count(*) FILTER (WHERE NOT {OPTOUT_SQL} AND coalesce(ls.kategori,'cold')<>'blokir' "
    "AND (l.tertahan OR coalesce(ls.kategori,'cold')='tunda')))::int AS refused_held, "
    f"(count(*) FILTER (WHERE NOT {OPTOUT_SQL} AND NOT l.tertahan "
    "AND coalesce(ls.kategori,'cold') IN ('cold','warm','hot') AND l.telepon IS NOT NULL "
    "AND NOT EXISTS (SELECT 1 FROM messages d WHERE d.campaign_id=$2::uuid "
    "AND d.lead_id=l.id AND d.arah='keluar' AND d.status='draf')))::int AS eligible "
    + SEGMENT_LEADS_SQL)
BATCH_DRAFT_SQL = (
    "INSERT INTO messages(lead_id,campaign_id,arah,isi,channel,status,batch_no) "
    "SELECT l.id,$2::uuid,'keluar',$4,$5,'draf',$6::int "
    + SEGMENT_LEADS_SQL
    + f"AND NOT l.tertahan AND coalesce(ls.kategori,'cold') IN ('cold','warm','hot') "
    f"AND l.telepon IS NOT NULL AND NOT {OPTOUT_SQL} "
    "AND NOT EXISTS (SELECT 1 FROM messages d WHERE d.campaign_id=$2::uuid "
    "AND d.lead_id=l.id AND d.arah='keluar' AND d.status='draf') "
    "ORDER BY l.skor DESC NULLS LAST, l.id ASC LIMIT $3::int "
    "RETURNING lead_id::text AS lead_id")


def job_campaign_batch(job: Row) -> Row:
    """Run one campaign batch. Drafts only. Sent stays 0."""
    campaign_id = get_uuid(job, "campaignId")
    batch_no, batch_size = job.get("batchNo"), job.get("batchSize")
    rule_hash = get_str(job, "ruleHash", 128)
    if not _is_int(batch_no) or not 1 <= batch_no <= 1000:
        raise JobError("invalid_input")
    if not _is_int(batch_size) or not 1 <= batch_size <= 100:
        raise JobError("invalid_input")
    camp_rows = query("SELECT nama, segment_id::text AS segment_id, channel, status, aturan "
                      "FROM campaigns WHERE id=$1::uuid LIMIT 1", [campaign_id])
    if not camp_rows:
        raise JobError("campaign_not_found")
    camp = camp_rows[0]
    if not camp.get("segment_id"):
        raise JobError("campaign_has_no_segment")
    aturan = camp.get("aturan")
    if isinstance(aturan, str):
        try:
            aturan = json.loads(aturan)
        except ValueError:
            aturan = {}
    if not isinstance(aturan, dict):
        aturan = {}
    base = {"campaignId": campaign_id, "batchNo": batch_no, "batchSize": batch_size, "sent": 0}
    if aturan.get("killSwitch") is True or camp.get("status") == "berhenti":
        raise BatchPark("batch_kill_switch", base)
    if aturan.get("approvedRuleHash") != rule_hash:
        raise BatchPark("batch_awaiting_approval", base)
    if batch_no > 1:
        prev = query("SELECT status FROM scrape_jobs WHERE job_jenis='campaign-batch' "
                     "AND parameter->>'campaignId'=$1 "
                     "AND (parameter->>'batchNo')::int=$2::int LIMIT 1",
                     [campaign_id, batch_no - 1])
        if not prev or prev[0].get("status") != "selesai":
            raise BatchPark("batch_waiting_previous", base)
    quiet, next_window = quiet_state(now_epoch())
    if quiet:
        raise BatchPark("batch_quiet_hours", {**base, "nextWindow": next_window})
    counts = query(BATCH_COUNTS_SQL, [camp["segment_id"], campaign_id])[0]
    already = int(query("SELECT count(*)::int AS n FROM messages WHERE campaign_id=$1::uuid "
                        "AND batch_no=$2::int AND arah='keluar' AND status='draf'",
                        [campaign_id, batch_no])[0]["n"])
    remaining = max(0, batch_size - already)
    drafted_new = 0
    if remaining > 0:
        text = (f"Halo, kami dari kampanye {camp.get('nama') or ''}. "
                "Ini draf pesan dan belum dikirim.")[:2000]
        rows = execute(BATCH_DRAFT_SQL, [camp["segment_id"], campaign_id, remaining,
                                         text, camp.get("channel") or "whatsapp", batch_no])
        drafted_new = len(rows)
    execute("UPDATE lead_stages SET campaign_id=$1::uuid WHERE lead_id IN "
            "(SELECT lead_id FROM messages WHERE campaign_id=$1::uuid "
            "AND batch_no=$2::int AND arah='keluar' AND status='draf')",
            [campaign_id, batch_no])
    return {**base, "mode": "no-send", "drafted": already + drafted_new,
            "draftedNew": drafted_new,
            "refusedHeld": int(counts.get("refused_held") or 0),
            "refusedBlocked": int(counts.get("refused_blocked") or 0),
            "refusedOptout": int(counts.get("refused_optout") or 0),
            "eligible": int(counts.get("eligible") or 0)}

# ---------- Tunda sweep ----------
# A lead in Tunda for 14 days or more returns to Cold with the attention
# flag and one follow up draft that stops at draft. The sweep is one
# tunda-sweep job. The runner queues it on a schedule and Studio queues
# it by hand. Held, blocked, and opt out leads are skipped and counted.
# The draft insert and the stage move are one atomic statement, and the
# episode key in messages.asal has a unique index, so a rerun or a
# restart mid sweep cannot make a second draft for the same episode.
# Due means updated_at plus 336 hours is at or before the injected
# clock, so exactly 14 days is due and 13 days is untouched.

TUNDA_SWEEP_LIMIT = 500
TUNDA_SWEEP_BODY = ("Halo, ini draf pesan tindak lanjut sesudah masa tunda 14 hari. "
                    "Pesan ini belum dikirim.")
TUNDA_COUNTS_SQL = (
    "SELECT "
    "(count(*) FILTER (WHERE kategori='tunda' AND NOT due))::int AS not_due, "
    "(count(*) FILTER (WHERE due AND kategori='tunda' AND NOT optout AND NOT tertahan))::int AS due, "
    "(count(*) FILTER (WHERE due AND optout))::int AS skipped_optout, "
    "(count(*) FILTER (WHERE due AND NOT optout AND kategori='blokir'))::int AS skipped_blocked, "
    "(count(*) FILTER (WHERE due AND NOT optout AND kategori='tunda' AND tertahan))::int AS skipped_held "
    "FROM (SELECT ls.kategori AS kategori, l.tertahan AS tertahan, "
    "(ls.updated_at + interval '336 hours' <= to_timestamp($1::double precision)) AS due, "
    f"{OPTOUT_SQL} AS optout "
    "FROM lead_stages ls JOIN leads l ON l.id=ls.lead_id "
    "WHERE ls.kategori='tunda' OR (ls.kategori='blokir' "
    "AND ls.updated_at + interval '336 hours' <= to_timestamp($1::double precision))) pool")
TUNDA_SWEEP_SQL = (
    "WITH n AS (SELECT to_timestamp($1::double precision) AS t), "
    "picked AS (SELECT ls.lead_id AS lead_id, ls.campaign_id AS campaign_id, "
    "ls.updated_at AS episode_at FROM lead_stages ls "
    "JOIN leads l ON l.id=ls.lead_id CROSS JOIN n "
    "WHERE ls.kategori='tunda' AND ls.updated_at + interval '336 hours' <= n.t "
    f"AND NOT l.tertahan AND NOT {OPTOUT_SQL} "
    "ORDER BY ls.updated_at ASC, ls.lead_id ASC LIMIT $3::int FOR UPDATE OF ls SKIP LOCKED), "
    "moved AS (UPDATE lead_stages ls SET kategori='cold', flag_atensi=TRUE, "
    "alasan='kembali: tunda 14 hari selesai', updated_at=n.t "
    "FROM picked p, n WHERE ls.lead_id=p.lead_id AND ls.kategori='tunda' "
    "AND ls.updated_at=p.episode_at "
    "RETURNING ls.lead_id AS lead_id, p.campaign_id AS campaign_id, p.episode_at AS episode_at), "
    "drafted AS (INSERT INTO messages(lead_id,campaign_id,arah,isi,channel,status,asal,waktu) "
    "SELECT m.lead_id, m.campaign_id, 'keluar', $2, 'whatsapp', 'draf', "
    "'tunda-sweep:' || m.lead_id::text || ':' || "
    "floor(extract(epoch FROM m.episode_at) * 1000000)::bigint::text, n.t "
    "FROM moved m CROSS JOIN n ON CONFLICT DO NOTHING RETURNING lead_id) "
    "SELECT (SELECT count(*)::int FROM moved) AS moved, "
    "(SELECT count(*)::int FROM drafted) AS drafted")
# Scheduled sweep: at most one active sweep job and at most one
# scheduled sweep per 6 hour slot. A manual job also blocks the slot
# while it waits or runs, and the sweep itself is idempotent either way.
TUNDA_SCHEDULE_SQL = (
    "INSERT INTO scrape_jobs (job_jenis, sumber, mode, parameter, status) "
    "SELECT 'tunda-sweep', 'tunda', 'jadwal', "
    "jsonb_build_object('origin', 'jadwal', 'slot', floor($1::double precision / 21600)::bigint), 'antre' "
    "WHERE NOT EXISTS (SELECT 1 FROM scrape_jobs WHERE job_jenis='tunda-sweep' "
    "AND status IN ('antre', 'berjalan', 'jeda')) "
    "AND NOT EXISTS (SELECT 1 FROM scrape_jobs WHERE job_jenis='tunda-sweep' "
    "AND mode='jadwal' AND parameter->>'slot' = floor($1::double precision / 21600)::bigint::text) "
    "RETURNING id::text AS id")


def job_tunda_sweep(job: Row) -> Row:
    """Return due Tunda leads to Cold with one draft each. Sent stays 0."""
    epoch = now_epoch()
    counts = query(TUNDA_COUNTS_SQL, [epoch])[0]
    moved = drafted = 0
    while True:
        rows = execute(TUNDA_SWEEP_SQL, [epoch, TUNDA_SWEEP_BODY, TUNDA_SWEEP_LIMIT])
        chunk_moved = int(rows[0].get("moved") or 0) if rows else 0
        chunk_drafted = int(rows[0].get("drafted") or 0) if rows else 0
        moved += chunk_moved
        drafted += chunk_drafted
        if chunk_moved < TUNDA_SWEEP_LIMIT:
            break
    return {"mode": "no-send", "moved": moved, "drafted": drafted,
            "notDue": int(counts.get("not_due") or 0),
            "due": int(counts.get("due") or 0),
            "skippedHeld": int(counts.get("skipped_held") or 0),
            "skippedBlocked": int(counts.get("skipped_blocked") or 0),
            "skippedOptout": int(counts.get("skipped_optout") or 0),
            "sent": 0}


def schedule_tunda_sweep() -> bool:
    """Queue the scheduled sweep for this 6 hour slot when none is active.

    False means the gateway did not answer yet, so the runner retries on
    the next cycle instead of waiting for the next check window.
    """
    try:
        rows = execute(TUNDA_SCHEDULE_SQL, [now_epoch()])
    except GatewayError:
        return False
    if rows:
        log("crm-worker tunda sweep queued on schedule")
    return True


def parse_csv_rows(text: str) -> list[Row]:
    """Read CSV text into rows with lower-case stripped header names."""
    rows: list[Row] = []
    try:
        for raw in csv.DictReader(io.StringIO(text)):
            rows.append({(k or "").strip().lower(): v.strip() for k, v in raw.items()
                         if isinstance(v, str)})
            if len(rows) > MAX_CSV_ROWS:
                raise JobError("too_many")
    except csv.Error:
        raise JobError("invalid_csv") from None
    return rows


def job_import_csv(job: Row) -> Row:
    """Import leads from CSV text."""
    text = job.get("csvText")
    if not isinstance(text, str) or len(text.encode()) > MAX_CSV_BYTES:
        raise JobError("invalid_input")
    sumber = get_str(job, "sumber", 50, required=False) or "csv"
    rows = parse_csv_rows(text)
    inserted = skipped = invalid = 0
    for row in rows:
        vals = [row.get(k) or None for k in ("nama", "telepon", "email", "website", "kota", "kategori")]
        if not vals[0] or any(v is not None and len(v) > 500 for v in vals):
            invalid += 1
            continue
        res = execute("INSERT INTO leads(nama,telepon,email,website,kota,kategori,sumber) "
                      "VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (telepon,sumber) DO NOTHING "
                      "RETURNING id::text AS id", vals + [sumber])
        if not res:
            skipped += 1
            continue
        inserted += 1
        execute("INSERT INTO lead_stages(lead_id,kategori) VALUES($1::uuid,'cold') ON CONFLICT DO NOTHING",
                [res[0]["id"]])
    return {"inserted": inserted, "skipped": skipped, "invalid": invalid}


def job_scrape_contract(job: Row) -> Row:
    """Return the scrape contract. No network and no database write."""
    source = get_str(job, "source", 50)
    if source not in SUPPORTED_SOURCES:
        raise JobError("unknown_source")
    return {"source": source, "status": "contract-only", "supported": list(SUPPORTED_SOURCES), "network": False}


def job_whatsapp_dispatch(job: Row) -> Row:
    """Always refuse. The worker has no WhatsApp client."""
    STATE.add(refused=1)
    allow = (STATE.config or {}).get("whatsappDispatch", {}).get("allowlist", [])
    code = "dispatch_via_main_only" if allow else "dispatch_refused_empty_allowlist"
    raise JobError(code, 403, {"sent": False})


JOBS: dict[str, Callable[[Row], Row]] = {
    "segment": job_segment, "score-tag": job_score_tag, "draft-followup": job_draft_followup,
    "campaign-run": job_campaign_run, "campaign-batch": job_campaign_batch,
    "tunda-sweep": job_tunda_sweep, "import-csv": job_import_csv,
    "scrape-contract": job_scrape_contract, "whatsapp-dispatch": job_whatsapp_dispatch,
}


def run_job(job: Row) -> Row:
    """Find the job handler by kind and run it."""
    kind = job.get("kind")
    fn = JOBS.get(kind) if isinstance(kind, str) else None
    if fn is None:
        raise JobError("unknown_job")
    return fn(job)


# ---------- Job queue runner ----------
# scrape_jobs is the queue. One runner thread claims the oldest antre row in
# one atomic UPDATE and runs it. The claim id in progres guards the finish
# write, so a pause or cancel during the run keeps its own status and this
# runner writes nothing over it. Scrape and enrichment never touch the
# network here. They park in jeda until Patria decides the scrape path.
# Held and blocked leads are refused inside the draft handlers.

RUNNER_DEFAULTS = {"pollMs": 500, "claimDelayMs": 2000, "maxPerCycle": 5,
                   "timeoutMs": 120000, "staleMs": 120000, "maxAttempts": 3}
AWAITING_VERDICT = {"scrape": "scrape_awaiting_verdict",
                    "enrichment": "enrichment_awaiting_verdict",
                    "scrape-contract": "scrape_awaiting_verdict"}
QUEUE_KINDS = {"segment", "score-tag", "draft-followup", "campaign-run", "campaign-batch", "tunda-sweep",
               "import-csv", "scrape-contract", "whatsapp-dispatch",
               "scrape", "enrichment"}

CLAIM_SQL = (
    "UPDATE scrape_jobs SET status='berjalan', mulai=now(), selesai=NULL, "
    "galat=NULL, pid=$1::int, progres=coalesce(progres,'{}'::jsonb) || "
    "jsonb_build_object('claim',$2::text,'attempts',"
    "coalesce((progres->>'attempts')::int,0)+1,"
    "'heartbeat',extract(epoch from now()),'runnerOrder',$3::int) "
    "WHERE status='antre' AND dibuat <= now() - ($4::int * interval '1 millisecond') "
    "AND id=(SELECT id FROM scrape_jobs WHERE status='antre' "
    "AND dibuat <= now() - ($4::int * interval '1 millisecond') "
    "ORDER BY urutan ASC LIMIT 1) "
    "RETURNING id::text AS id, job_jenis, sumber, mode, parameter, progres, urutan")
FINISH_SQL = (
    "UPDATE scrape_jobs SET status=$3, galat=$4, selesai=now(), pid=NULL, "
    "progres=coalesce(progres,'{}'::jsonb) || $5::jsonb "
    "WHERE id=$1::uuid AND status='berjalan' AND progres->>'claim'=$2 "
    "RETURNING id::text AS id")
HEARTBEAT_SQL = (
    "UPDATE scrape_jobs SET progres=progres || "
    "jsonb_build_object('heartbeat',extract(epoch from now())) "
    "WHERE id=$1::uuid AND status='berjalan' AND progres->>'claim'=$2 "
    "RETURNING id::text AS id")
RECOVER_SQL = (
    "UPDATE scrape_jobs SET "
    "status=CASE WHEN coalesce((progres->>'attempts')::int,0) < $1::int "
    "THEN 'antre' ELSE 'gagal' END, "
    "galat=CASE WHEN coalesce((progres->>'attempts')::int,0) < $1::int "
    "THEN NULL ELSE 'worker_interrupted' END, "
    "selesai=CASE WHEN coalesce((progres->>'attempts')::int,0) < $1::int "
    "THEN NULL ELSE now() END, pid=NULL, dibuat=now(), "
    "progres=(coalesce(progres,'{}'::jsonb) - 'claim') || jsonb_build_object("
    "'recovered',coalesce((progres->>'recovered')::int,0)+1) "
    "WHERE status='berjalan' AND ($2::double precision IS NULL OR "
    "coalesce((progres->>'heartbeat')::double precision,0) "
    "< extract(epoch from now()) - $2::double precision) "
    "RETURNING id::text AS id, status")


def runner_cfg() -> Row:
    """Runner limits from config with safe defaults."""
    cfg = dict(RUNNER_DEFAULTS)
    given = (STATE.config or {}).get("jobRunner")
    if isinstance(given, dict):
        cfg.update({k: v for k, v in given.items() if k in cfg})
    return cfg


def _bump(key: str, by: int = 1) -> None:
    with STATE.lock:
        STATE.runner[key] = int(STATE.runner.get(key) or 0) + by


def _json_obj(value: Any) -> Row:
    """jsonb can arrive parsed or as text. Return a dict either way."""
    if isinstance(value, str):
        try:
            value = json.loads(value)
        except ValueError:
            return {}
    return value if isinstance(value, dict) else {}


def recover_jobs(stale_seconds: float | None) -> int:
    """Requeue or fail berjalan rows from a dead or hung runner.

    Handlers are idempotent or deduped, so a requeued job makes no double
    draft and no double lead. At the attempt limit the job fails with
    worker_interrupted. No job hangs in berjalan forever.
    """
    rows = execute(RECOVER_SQL, [runner_cfg()["maxAttempts"], stale_seconds])
    if rows:
        _bump("recovered", len(rows))
        log(f"crm-worker runner recovered={len(rows)}")
    return len(rows)


def _finish(job_id: str, claim: str, status: str, galat: str | None, patch: Row) -> bool:
    rows = execute(FINISH_SQL, [job_id, claim, status, galat, json.dumps(patch)])
    return bool(rows)


def _heartbeat(job_id: str, claim: str, stop: threading.Event, owner: threading.Thread) -> None:
    """Keep the heartbeat fresh. Flag the owner thread if the claim is lost."""
    while not stop.wait(2.0):
        try:
            rows = execute(HEARTBEAT_SQL, [job_id, claim])
        except (GatewayError, JobError):
            continue
        if not rows:
            # Pause, cancel, or recovery took the job. The handler stops at
            # its next gateway call and the finish write is skipped.
            owner_claim_lost[owner.ident] = True
            return


owner_claim_lost: dict[int, bool] = {}


def execute_queued(row: Row, claim: str) -> None:
    """Run one claimed job and write its honest end status."""
    job_id, kind = row["id"], row["job_jenis"]
    payload = _json_obj(row.get("parameter"))
    with STATE.lock:
        STATE.runner["running"] = kind
    try:
        if kind in AWAITING_VERDICT:
            if kind == "scrape-contract":
                source = payload.get("source") or row.get("sumber")
                if source not in SUPPORTED_SOURCES:
                    raise JobError("unknown_source")
            patch = {"network": False, "result": {"status": "contract-only",
                                                  "network": False, "sent": 0}}
            if _finish(job_id, claim, "jeda", AWAITING_VERDICT[kind], patch):
                _bump("paused")
            return
        if kind not in QUEUE_KINDS or kind not in JOBS:
            raise JobError("unknown_job")
        job = dict(payload)
        job["kind"] = kind
        timeout_ms = job.pop("timeoutMs", None)
        if timeout_ms is not None and (not _is_int(timeout_ms)
                                       or not 100 <= timeout_ms <= 600000):
            raise JobError("invalid_input")
        stop_hb = threading.Event()
        hb = threading.Thread(target=_heartbeat,
                              args=(job_id, claim, stop_hb, threading.current_thread()),
                              daemon=True)
        hb.start()
        _TL.deadline = time.monotonic() + (timeout_ms or runner_cfg()["timeoutMs"]) / 1000.0
        _TL.claim_lost = False
        try:
            result = JOBS[kind](job)
        finally:
            _TL.deadline = None
            stop_hb.set()
            owner_claim_lost.pop(threading.current_thread().ident, None)
        if _finish(job_id, claim, "selesai", None, {"result": result}):
            _bump("done")
            STATE.add(done=1)
    except BatchPark as park:
        patch = {"result": {**park.extra, "sent": 0}}
        if park.extra.get("nextWindow") is not None:
            patch["nextWindow"] = park.extra["nextWindow"]
        if _finish(job_id, claim, "jeda", park.code, patch):
            _bump("paused")
    except JobError as exc:
        patch = {"result": {**exc.extra, "sent": 0}}
        if _finish(job_id, claim, "gagal", exc.code, patch):
            _bump("failed")
    except GatewayError:
        if _finish(job_id, claim, "gagal", "gateway_unavailable", {"result": {"sent": 0}}):
            _bump("failed")
    except Exception:
        if _finish(job_id, claim, "gagal", "internal_error", {"result": {"sent": 0}}):
            _bump("failed")
    finally:
        with STATE.lock:
            STATE.runner["running"] = None


def runner_loop(stop: threading.Event) -> None:
    """Claim and run queued jobs one by one, bounded per cycle."""
    cfg = runner_cfg()
    order = 0
    started = False
    last_stale = 0.0
    last_sweep_check: float | None = None
    while not stop.is_set():
        try:
            if not started:
                # This process just started. A berjalan row belongs to a
                # dead runner, so recover it before the first claim.
                recover_jobs(None)
                started = True
            now = time.monotonic()
            if now - last_stale >= 30.0:
                last_stale = now
                recover_jobs(cfg["staleMs"] / 1000.0)
            # Release parked batches whose blocker cleared. Quiet hours
            # release at the next window on the injected clock. A waiting
            # batch releases when the previous batch is done.
            execute("UPDATE scrape_jobs SET status='antre', galat=NULL, dibuat=now() "
                    "WHERE job_jenis='campaign-batch' AND status='jeda' "
                    "AND galat='batch_quiet_hours' "
                    "AND coalesce((progres->>'nextWindow')::double precision,0) <= $1::double precision",
                    [now_epoch()])
            execute("UPDATE scrape_jobs j SET status='antre', galat=NULL, dibuat=now() "
                    "WHERE j.job_jenis='campaign-batch' AND j.status='jeda' "
                    "AND j.galat='batch_waiting_previous' AND EXISTS ("
                    "SELECT 1 FROM scrape_jobs p WHERE p.job_jenis='campaign-batch' "
                    "AND p.parameter->>'campaignId'=j.parameter->>'campaignId' "
                    "AND (p.parameter->>'batchNo')::int=(j.parameter->>'batchNo')::int-1 "
                    "AND p.status='selesai')", [])
            if last_sweep_check is None or now - last_sweep_check >= 60.0:
                if schedule_tunda_sweep():
                    last_sweep_check = now
            claimed = 0
            while claimed < cfg["maxPerCycle"] and not stop.is_set():
                claim = uuid.uuid4().hex
                rows = execute(CLAIM_SQL, [os.getpid(), claim, order + 1,
                                           cfg["claimDelayMs"]])
                if not rows:
                    break
                order += 1
                claimed += 1
                _bump("claimed")
                execute_queued(rows[0], claim)
            _bump("cycles")
            with STATE.lock:
                STATE.runner["maxCycle"] = max(int(STATE.runner["maxCycle"]), claimed)
            if claimed == 0:
                stop.wait(cfg["pollMs"] / 1000.0)
        except (GatewayError, JobError):
            # Gateway not ready yet, or a claim race. Wait and try again.
            stop.wait(cfg["pollMs"] / 1000.0)
        except Exception:
            log("crm-worker runner cycle failed")
            stop.wait(cfg["pollMs"] / 1000.0)


# ---------- Poll thread ----------

def poll_loop(stop: threading.Event) -> None:
    """Check gateway health and counts. Poll fast until connected, then slow."""
    while not stop.is_set():
        delay = 0.5
        try:
            gateway_call("health")
            row = query(COUNTS_SQL)[0]
            counts = {k: int(row[k]) for k in ("leads", "campaigns", "waiting")}
            STATE.set_gateway(True, counts)
            log(f"crm-worker poll leads={counts['leads']} campaigns={counts['campaigns']} "
                f"waiting={counts['waiting']}")
            delay = 15
        except (GatewayError, KeyError, IndexError, TypeError, ValueError):
            STATE.set_gateway(False, None)
        stop.wait(delay)


# ---------- HTTP server ----------

class Handler(BaseHTTPRequestHandler):
    """Loopback HTTP handler for /health and /jobs."""
    server_version = "crm-worker"

    def log_message(self, *args: Any) -> None:
        """Keep the default access log silent."""

    def _send(self, status: int, payload: Row) -> None:
        data = json.dumps(payload).encode()
        try:
            self.send_response(status)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(data)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(data)
        except OSError:
            pass

    def _guard(self) -> bool:
        """Reject a wrong Host header or any Origin header."""
        if self.headers.get("Host") != f"127.0.0.1:{STATE.port}" or self.headers.get("Origin") is not None:
            self._send(403, {"ok": False, "error": "forbidden"})
            return False
        return True

    def _authorized(self) -> bool:
        cfg = STATE.config
        header = self.headers.get("Authorization") or ""
        if cfg is None or not header.startswith("Bearer "):
            return False
        return hmac.compare_digest(header[7:].encode(), cfg["controlToken"].encode())

    def do_GET(self) -> None:
        """Serve GET /health."""
        if not self._guard():
            return
        if self.path == "/health":
            self._send(200, STATE.health())
        else:
            self._send(404, {"ok": False, "error": "not_found"})

    def do_POST(self) -> None:
        """Serve POST /jobs."""
        if not self._guard():
            return
        if self.path != "/jobs":
            self._send(404, {"ok": False, "error": "not_found"})
            return
        if not self._authorized():
            self._send(403, {"ok": False, "error": "unauthorized"})
            return
        try:
            length = int(self.headers.get("Content-Length", ""))
        except ValueError:
            length = -1
        if not 0 < length <= MAX_BODY:
            self._send(400, {"ok": False, "error": "invalid_body"})
            return
        try:
            job = json.loads(self.rfile.read(length))
        except ValueError:
            job = None
        if not isinstance(job, dict):
            self._send(400, {"ok": False, "error": "invalid_body"})
            return
        try:
            result = run_job(job)
        except JobError as exc:
            self._send(exc.status, {"ok": False, "error": exc.code, **exc.extra})
            return
        except GatewayError:
            self._send(500, {"ok": False, "error": "gateway_unavailable"})
            return
        except Exception:
            self._send(500, {"ok": False, "error": "internal_error"})
            return
        STATE.add(done=1)
        self._send(200, {"ok": True, "result": result})


class Server(ThreadingHTTPServer):
    """Threading server whose request threads end with the process."""
    daemon_threads = True


def main() -> int:
    """Start the server, read config, poll the gateway, wait for a signal."""
    try:
        port = int(os.environ.get("BINDER_SERVICE_PORT", ""))
        if not 1 <= port <= 65535:
            raise ValueError
    except ValueError:
        return fail("BINDER_SERVICE_PORT is missing or not valid", 2)
    STATE.port = port
    try:
        server = Server(("127.0.0.1", port), Handler)
    except OSError:
        return fail("cannot bind the loopback port", 1)
    stop, ready = threading.Event(), threading.Event()
    for sig in (signal.SIGTERM, signal.SIGINT):
        signal.signal(sig, lambda *_: stop.set())
    threading.Thread(target=server.serve_forever, daemon=True).start()
    threading.Thread(target=read_config, args=(ready,), daemon=True).start()
    while not (ready.wait(0.2) or stop.is_set()):
        pass
    code = 0
    if not stop.is_set():
        cfg = STATE.config
        if cfg is None:
            code = fail("config is not valid", 2)
        else:

            log(f"crm-worker started runtime={cfg['runtimeLabel']}")
            threading.Thread(target=poll_loop, args=(stop,), daemon=True).start()
            threading.Thread(target=runner_loop, args=(stop,), daemon=True).start()
            stop.wait()
    server.shutdown()
    return code


if __name__ == "__main__":
    raise SystemExit(main())
