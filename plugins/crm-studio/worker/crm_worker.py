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
                       "recovered": 0, "cycles": 0, "maxCycle": 0, "running": None,
                       "pollFailures": 0, "heartbeatFailures": 0,
                       "health": "ok", "backoffMs": 0}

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
    routes = cfg.get("scrapeRoutes")
    if routes is not None:
        if not isinstance(routes, dict):
            raise ValueError("scrapeRoutes")
        sources = routes.get("officialApiSources")
        if sources is not None and (not isinstance(sources, list)
                                    or len(sources) > 20
                                    or not all(isinstance(x, str)
                                               and 0 < len(x) <= 50
                                               for x in sources)):
            raise ValueError("scrapeRoutes.officialApiSources")
        if "apifyConnected" in routes and not isinstance(routes["apifyConnected"], bool):
            raise ValueError("scrapeRoutes.apifyConnected")
    creds = cfg.get("scrapeCredentials")
    if creds is not None:
        if not isinstance(creds, dict) or len(creds) > 5:
            raise ValueError("scrapeCredentials")
        for key, entry in creds.items():
            if key not in ("maps", "telegram", "facebook", "instagram",
                           "apify") or not isinstance(entry, dict):
                raise ValueError("scrapeCredentials")
            secret = entry.get("secret")
            if not isinstance(secret, str) or not 8 <= len(secret) <= 512:
                raise ValueError("scrapeCredentials.secret")
            account = entry.get("accountId")
            if account is not None and (not isinstance(account, str)
                                        or len(account) > 128):
                raise ValueError("scrapeCredentials.accountId")
            actors = entry.get("actors")
            if actors is not None and (not isinstance(actors, dict)
                                       or len(actors) > 9 or not all(
                                           isinstance(a, str) and len(a) <= 128
                                           for a in actors.values())):
                raise ValueError("scrapeCredentials.actors")
    api = cfg.get("scrapeApi")
    if api is not None:
        if not isinstance(api, dict):
            raise ValueError("scrapeApi")
        bases = api.get("bases")
        if bases is not None and (not isinstance(bases, dict)
                                  or len(bases) > 4 or not all(
                                      isinstance(v, str) and len(v) <= 200
                                      for v in bases.values())):
            raise ValueError("scrapeApi.bases")
        for key, lo, hi in (("apifyPollMs", 50, 60000),
                            ("apifyTimeoutMs", 1000, 1800000)):
            if key in api and (not _is_int(api[key])
                               or not lo <= api[key] <= hi):
                raise ValueError("scrapeApi." + key)
    posting = cfg.get("posting")
    if posting is not None:
        if not isinstance(posting, dict):
            raise ValueError("posting")
        mock = posting.get("postingMockUrl")
        if mock is not None and (not isinstance(mock, str) or len(mock) > 200
                                 or not (mock.startswith("http://127.0.0.1:")
                                         or mock.startswith("http://[::1]:"))):
            raise ValueError("posting.postingMockUrl")
        for key, lo, hi in (("mockTimeoutMs", 100, 60000),):
            if key in posting and (not _is_int(posting[key])
                                   or not lo <= posting[key] <= hi):
                raise ValueError("posting." + key)
    direct = cfg.get("scrapeDirect")
    if direct is not None:
        if not isinstance(direct, dict):
            raise ValueError("scrapeDirect")
        for key, lo, hi in (("minIntervalMs", 0, 60000),
                            ("timeoutMs", 100, 120000),
                            ("maxBytes", 1024, 20000000)):
            if key in direct and (not _is_int(direct[key])
                                  or not lo <= direct[key] <= hi):
                raise ValueError("scrapeDirect." + key)
        rand = direct.get("randomIntervalMs")
        if rand is not None and (not isinstance(rand, list) or len(rand) != 2
                                 or not all(_is_int(x) and 0 <= x <= 60000
                                            for x in rand)
                                 or rand[0] > rand[1]):
            raise ValueError("scrapeDirect.randomIntervalMs")
        allow = direct.get("allowHosts")
        if allow is not None and (not isinstance(allow, list)
                                  or len(allow) > 10
                                  or not all(isinstance(x, str)
                                             and 0 < len(x) <= 100
                                             for x in allow)):
            raise ValueError("scrapeDirect.allowHosts")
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
                    "VALUES($1::uuid,$2::uuid,'keluar',$3,'whatsapp','draf') "
                    "ON CONFLICT DO NOTHING RETURNING id::text AS id")

# ---------- Shared send gate ----------
# One gate for every outbound send: the global kill switch and the daily
# cap per channel per WIB day in gerbang_kirim and kirim_harian. Posting
# claims here. A future batch dispatch claims at this same point. There
# is no second cap. The claim is one atomic statement made immediately
# before the send attempt, after every park check, so a parked send is
# never counted and a failed attempt is counted. A claim is never
# refunded: a process that dies after claiming may have sent.

def wib_date(epoch: float) -> str:
    """WIB calendar date for an epoch. WIB is UTC+7 with no daylight saving."""
    from datetime import datetime, timedelta, timezone

    return (datetime.fromtimestamp(epoch, timezone.utc)
            + timedelta(hours=7)).date().isoformat()


def send_gate_state(channel: str, epoch: float) -> Row:
    """Read the gate without claiming. Kill switch, cap, and used today."""
    rows = query(
        "SELECT g.kill_switch AS kill_switch, g.cap_harian AS cap_harian, "
        "(SELECT coalesce(sum(k.jumlah),0)::int FROM kirim_harian k "
        "WHERE k.channel=$1 AND k.tanggal_wib=$2::date) AS used "
        "FROM gerbang_kirim g WHERE g.id=1", [channel, wib_date(epoch)])
    if not rows:
        return {"killSwitch": True, "cap": 0, "used": 0}
    cap = rows[0].get("cap_harian")
    used = rows[0].get("used")
    return {"killSwitch": rows[0].get("kill_switch") is True,
            "cap": cap if _is_int(cap) else 0,
            "used": used if _is_int(used) else 0}


CLAIM_SEND_SQL = (
    "INSERT INTO kirim_harian (channel, akun_key, tanggal_wib, jumlah) "
    "SELECT $1, 'default', $2::date, 1 FROM gerbang_kirim g "
    "WHERE g.id=1 AND NOT g.kill_switch AND g.cap_harian >= 1 "
    "ON CONFLICT (channel, akun_key, tanggal_wib) "
    "DO UPDATE SET jumlah = kirim_harian.jumlah + 1 "
    "WHERE kirim_harian.jumlah < (SELECT cap_harian FROM gerbang_kirim WHERE id=1) "
    "AND NOT (SELECT kill_switch FROM gerbang_kirim WHERE id=1) "
    "RETURNING jumlah")


def claim_send(channel: str, epoch: float) -> bool:
    """Claim one send against the shared cap. False means park, not fail."""
    return bool(execute(CLAIM_SEND_SQL, [channel, wib_date(epoch)]))


def global_kill_switch() -> bool:
    rows = query("SELECT kill_switch FROM gerbang_kirim WHERE id=1", [])
    return not rows or rows[0].get("kill_switch") is True


def job_draft_followup(job: Row) -> Row:
    """Save one follow-up draft message. It is never sent.

    Held, blocked, and opt out leads are refused. One lead keeps one
    active draft per channel across every source: a second draft is
    skipped and reported as deduped, never written.
    """
    lead_id = get_uuid(job, "leadId")
    campaign_id = get_uuid(job, "campaignId", required=False)
    body = get_str(job, "body", 2000, required=False)
    rows = query("SELECT l.nama AS nama, l.tertahan AS tertahan, ls.kategori AS kategori, "
                 "EXISTS (SELECT 1 FROM messages o WHERE o.lead_id=l.id "
                 "AND o.arah='masuk' AND o.intent='berhenti') AS optout "
                 "FROM leads l LEFT JOIN lead_stages ls ON ls.lead_id=l.id "
                 "WHERE l.id=$1::uuid LIMIT 1", [lead_id])
    if not rows:
        raise JobError("lead_not_found")
    if rows[0].get("tertahan"):
        raise JobError("lead_held")
    if rows[0].get("kategori") == "blokir":
        raise JobError("lead_blocked")
    if rows[0].get("optout"):
        raise JobError("lead_optout")
    if body is None:
        body = f"Halo {rows[0].get('nama') or ''}, ini draf pesan tindak lanjut. Pesan ini belum dikirim."[:2000]
    active = query("SELECT id::text AS id FROM messages WHERE lead_id=$1::uuid "
                   "AND channel='whatsapp' AND arah='keluar' "
                   "AND status IN ('draf','antrean') LIMIT 1", [lead_id])
    if active:
        return {"draftId": active[0]["id"], "status": "draf", "sent": False,
                "deduped": True, "skipped": 1}
    draft = execute(INSERT_DRAFT_SQL, [lead_id, campaign_id, body])
    if not draft:
        active = query("SELECT id::text AS id FROM messages WHERE lead_id=$1::uuid "
                       "AND channel='whatsapp' AND arah='keluar' "
                       "AND status IN ('draf','antrean') LIMIT 1", [lead_id])
        return {"draftId": active[0]["id"] if active else None, "status": "draf",
                "sent": False, "deduped": True, "skipped": 1}
    return {"draftId": draft[0]["id"], "status": "draf", "sent": False, "skipped": 0}


def job_campaign_run(job: Row) -> Row:
    """Retired. Campaign drafts go through campaign batches only.

    The old direct run bypassed batch approval, the kill switches, quiet
    hours, and the eligible rules, so it now refuses honestly and points
    at the batch path. Nothing is drafted and nothing is sent.
    """
    raise JobError("use_campaign_batch", 409, {"sent": False, "drafted": 0})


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
    "AND NOT EXISTS (SELECT 1 FROM messages d WHERE d.lead_id=l.id AND d.arah='keluar' "
    "AND d.status IN ('draf','antrean') "
    "AND d.channel=(SELECT channel FROM campaigns WHERE id=$2::uuid))))::int AS eligible "
    + SEGMENT_LEADS_SQL)
BATCH_DRAFT_SQL = (
    "INSERT INTO messages(lead_id,campaign_id,arah,isi,channel,status,batch_no,rule_hash) "
    "SELECT l.id,$2::uuid,'keluar',$4,$5,'draf',$6::int,$7 "
    + SEGMENT_LEADS_SQL
    + f"AND NOT l.tertahan AND coalesce(ls.kategori,'cold') IN ('cold','warm','hot') "
    f"AND l.telepon IS NOT NULL AND NOT {OPTOUT_SQL} "
    "AND NOT EXISTS (SELECT 1 FROM messages d WHERE d.lead_id=l.id AND d.arah='keluar' "
    "AND d.status IN ('draf','antrean') AND d.channel=$5) "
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
    if global_kill_switch():
        raise BatchPark("batch_global_kill_switch", base)
    if aturan.get("killSwitch") is True or camp.get("status") == "berhenti":
        raise BatchPark("batch_kill_switch", base)
    if aturan.get("approvedRuleHash") != rule_hash:
        raise BatchPark("batch_awaiting_approval", base)
    if batch_no > 1:
        prev = query("SELECT status FROM scrape_jobs WHERE job_jenis='campaign-batch' "
                     "AND parameter->>'campaignId'=$1 "
                     "AND (parameter->>'batchNo')::int=$2::int LIMIT 1",
                     [campaign_id, batch_no - 1])
        if not prev or prev[0].get("status") in ("gagal", "dibatalkan"):
            # A dead chain ends here. The batch fails honestly instead of
            # parking forever behind a previous batch that will never run.
            raise JobError("batch_previous_failed", 409, {**base, "sent": 0})
        if prev[0].get("status") != "selesai":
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
                                         text, camp.get("channel") or "whatsapp", batch_no,
                                         rule_hash])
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


# ---------- Scrape routes, force scrape, and the direct executor ----------
# Route order is fixed: official API, then Apify, then direct scrape.
# The first two routes run for real when connected. The fallback reason
# is recorded on every job. Direct scrape runs only
# when the user turned force scrape on in the app. Force off parks the job
# with zero network. The choice is recorded and can be turned off again.
# The manual interval comes from the same recorded settings. Empty means
# a random interval per request from 2000 to 8000 milliseconds, so there
# is no fixed pattern. Retry-After is honoured by stopping and cooling
# the host down. A block stops the job with no attempt to get around it.
# robots.txt is fetched once per origin and honoured. LinkedIn is never
# requested by this server. Manual import stays.

import email.utils
import html.parser
import http.client
import ipaddress
import random
import re
import socket
import ssl
import unicodedata
import urllib.parse as _up
from datetime import timezone

_SCRAPE_UA = "BINDER CRM Studio scrape"
_SCRAPE_ACCEPT = "text/html,application/xhtml+xml,*/*;q=0.1"
_SCRAPE_LAST: dict[str, float] = {}
_ROBOTS_CACHE: dict[str, tuple[float, list[tuple[bool, str]], int]] = {}
_SCRAPE_LOCK = threading.Lock()
_REDIRECTS = (301, 302, 303, 307, 308)
_COOLDOWN_SQL = (
    "SELECT CASE WHEN progres->'result'->>'cooldownUntil' ~ '^[0-9]{1,12}$' "
    "THEN (progres->'result'->>'cooldownUntil')::bigint END AS cu "
    "FROM scrape_jobs WHERE galat='scrape_rate_limited' "
    "AND progres->'result'->>'host'=$1 "
    "ORDER BY selesai DESC NULLS LAST, dibuat DESC LIMIT 1")
_RANDOM_INTERVAL_MS = (2000, 8000)
_MANUAL_INTERVAL_MS = (2000, 60000)
_MAX_PAGES_PER_JOB = 5
_MAX_CANDIDATES = 50


class ScrapePark(Exception):
    """Park a scrape job in jeda with an honest reason code."""

    def __init__(self, code: str, extra: Row | None = None) -> None:
        super().__init__(code)
        self.code, self.extra = code, extra or {}


def scrape_cfg() -> Row:
    """Scrape route and direct limits from config with safe defaults.

    Presence flags only. No token rides in this config. allowHosts and a
    small randomIntervalMs range are test seams for a local fixture.
    Production never sets them, so production intervals stay polite.
    """
    cfg = STATE.config if isinstance(STATE.config, dict) else {}
    routes = cfg.get("scrapeRoutes")
    routes = routes if isinstance(routes, dict) else {}
    direct = cfg.get("scrapeDirect")
    direct = direct if isinstance(direct, dict) else {}

    def num(key: str, default: int, low: int) -> int:
        v = direct.get(key)
        return v if _is_int(v) and v >= low else default

    def strs(v: Any) -> list[str]:
        return [s for s in v if isinstance(s, str)] if isinstance(v, list) else []

    rand = direct.get("randomIntervalMs")
    if (isinstance(rand, list) and len(rand) == 2
            and all(_is_int(x) and 0 <= x <= 60000 for x in rand)
            and rand[0] <= rand[1]):
        random_range = (rand[0], rand[1])
    else:
        random_range = _RANDOM_INTERVAL_MS
    return {
        "officialApiSources": strs(routes.get("officialApiSources")),
        "apifyConnected": routes.get("apifyConnected") is True,
        "floorMs": num("minIntervalMs", 0, 0),
        "randomIntervalMs": random_range,
        "timeoutMs": num("timeoutMs", 15000, 1),
        "maxBytes": num("maxBytes", 1000000, 1),
        "allowHosts": strs(direct.get("allowHosts")),
    }


def route_plan(source: str | None) -> tuple[str, list[Row]]:
    """Return the fallback route plan from connected credentials.

    Used by the contract job and enrichment. A scrape job runs the routes
    for real and records each outcome as it goes.
    """
    creds = _credentials()
    if source is None:
        official = ("unavailable", "official_api_not_applicable")
    elif source not in _OFFICIAL_ENTRY:
        official = ("unavailable", "official_api_not_available")
    elif isinstance(creds.get(_OFFICIAL_ENTRY[source]), dict):
        official = ("unavailable", "official_api_connected")
    else:
        official = ("unavailable", "official_api_not_connected")
    apify_entry = creds.get("apify")
    if isinstance(apify_entry, dict):
        actors = apify_entry.get("actors")
        if source and isinstance(actors, dict) and actors.get(source):
            apify = ("unavailable", "apify_connected")
        else:
            apify = ("unavailable", "apify_actor_not_configured")
    else:
        apify = ("unavailable", "apify_not_connected")
    routes = [
        {"route": "official_api", "outcome": official[0],
         "reason": official[1]},
        {"route": "apify", "outcome": apify[0], "reason": apify[1]},
        {"route": "direct", "outcome": "chosen", "reason": None},
    ]
    return "direct", routes


def scrape_settings() -> Row:
    """Recorded force choice and manual interval. Missing row means off."""
    rows = query("SELECT force_enabled, force_confirmed, interval_ms "
                 "FROM scrape_consent WHERE id=1", [])
    if not rows:
        return {"forceEnabled": False, "forceConfirmed": False, "intervalMs": None}
    interval = rows[0].get("interval_ms")
    if not (_is_int(interval)
            and _MANUAL_INTERVAL_MS[0] <= interval <= _MANUAL_INTERVAL_MS[1]):
        interval = None
    return {"forceEnabled": rows[0].get("force_enabled") is True,
            "forceConfirmed": rows[0].get("force_confirmed") is True,
            "intervalMs": interval}


def _check_claim() -> None:
    if owner_claim_lost.get(threading.get_ident()):
        raise JobError("job_claim_lost")


def _fail(result: Row, code: str, detail: str | None = None) -> JobError:
    if detail:
        result["detail"] = detail
    return JobError(code, extra=result)


def _is_linkedin(host: str) -> bool:
    return host == "linkedin.com" or host.endswith(".linkedin.com")


def _split_url(url: Any) -> tuple[str, str, int, str, str] | None:
    """Return scheme, host, port, path, query. None if not valid."""
    if not isinstance(url, str) or not url or len(url) > 2048:
        return None
    if any(c.isspace() or ord(c) < 32 or ord(c) == 127 for c in url):
        return None
    try:
        p = _up.urlsplit(url)
        port = p.port
    except ValueError:
        return None
    scheme = p.scheme.lower()
    host = (p.hostname or "").lower().rstrip(".")
    if scheme not in ("http", "https") or not host or "@" in p.netloc:
        return None
    if port is None:
        port = 443 if scheme == "https" else 80
    return scheme, host, port, p.path or "/", p.query


def _check_target(result: Row, cfg: Row, host: str, port: int) -> None:
    if _is_linkedin(host):
        raise JobError("scrape_linkedin_manual_only", extra=result)
    if port not in (80, 443) and f"{host}:{port}" not in cfg["allowHosts"]:
        raise _fail(result, "scrape_fetch_failed", "port_not_allowed")


def _retry_seconds(value: str | None) -> int:
    """Parse Retry-After. Garbage or negative gives 60. Cap is one day."""
    if value is None:
        return 60
    value = value.strip()
    if re.fullmatch(r"[0-9]{1,30}", value):
        n = int(value)
    else:
        try:
            d = email.utils.parsedate_to_datetime(value)
            if d.tzinfo is None:
                d = d.replace(tzinfo=timezone.utc)
            n = int(d.timestamp() - now_epoch())
        except (TypeError, ValueError, OverflowError, IndexError):
            n = -1
    return min(n, 86400) if n >= 0 else 60


def _resolve(host: str, port: int, timeout: float) -> list[str] | None:
    """Resolve a host in a helper thread. Return addresses or None."""
    h = host[1:-1] if host.startswith("[") and host.endswith("]") else host
    try:
        ipaddress.ip_address(h.split("%")[0])
        return [h]
    except ValueError:
        pass
    box: dict[str, Any] = {}

    def work() -> None:
        try:
            box["r"] = [ai[4][0] for ai in
                        socket.getaddrinfo(h, port, type=socket.SOCK_STREAM)]
        except Exception:
            box["r"] = None

    t = threading.Thread(target=work, daemon=True)
    t.start()
    t.join(max(0.0, min(5.0, timeout)))
    if t.is_alive() or not box.get("r"):
        return None
    seen: set[str] = set()
    out: list[str] = []
    for a in box["r"]:
        if a not in seen:
            seen.add(a)
            out.append(a)
    return out


def _cooldown_until(host: str) -> int | None:
    """Latest persisted host cooldown from a rate limited job, if any."""
    rows = query(_COOLDOWN_SQL, [host])
    if not rows:
        return None
    v = rows[0].get("cu")
    if v is None:
        return None
    s = str(v).strip()
    return int(s) if re.fullmatch(r"[0-9]{1,12}", s) else None


class Fetcher:
    """Polite direct fetcher for one job. Counts every request it makes.

    Force is checked before every request, so turning force off mid job
    stops at the next request boundary. The interval for each request is
    the recorded manual interval, or a fresh random draw when no manual
    interval is set. Every interval used is recorded on the job result.
    """

    def __init__(self, routes: list[Row], mode: str) -> None:
        self.cfg = scrape_cfg()
        self.result: Row = {
            "route": "direct", "routes": routes, "executed": True,
            "parsed": False, "mode": mode, "network": False, "requests": 0,
            "fetched": 0, "bytes": 0, "httpStatus": None, "host": None,
            "path": None, "leads": 0, "sent": 0, "forceEnabled": False,
            "intervalMode": None, "intervalMs": None, "intervalsUsed": [],
            "robotsChecked": 0, "robotsDisallowed": 0}
        self.crawl_delay_ms: dict[str, int] = {}

    def snapshot(self) -> Row:
        out = dict(self.result)
        out["intervalsUsed"] = list(self.result["intervalsUsed"])
        return out

    def _pace(self, host: str, deadline: float) -> None:
        """Choose the interval for this request and wait for the slot."""
        settings = scrape_settings()
        self.result["forceEnabled"] = settings["forceEnabled"]
        if not (settings["forceEnabled"] and settings["forceConfirmed"]):
            raise ScrapePark("scrape_force_required", self.snapshot())
        manual = settings["intervalMs"]
        if manual is not None:
            chosen, mode = manual, "manual"
        else:
            lo, hi = self.cfg["randomIntervalMs"]
            chosen, mode = random.randint(lo, hi), "random"
        effective = max(chosen, self.cfg["floorMs"],
                        self.crawl_delay_ms.get(host, 0))
        self.result["intervalMode"] = mode
        self.result["intervalMs"] = manual
        self.result["intervalsUsed"].append(effective)
        gap = effective / 1000.0
        with _SCRAPE_LOCK:
            now = time.monotonic()
            if len(_SCRAPE_LAST) > 1024:
                for k in [k for k, v in _SCRAPE_LAST.items()
                          if v < now - 3600]:
                    del _SCRAPE_LAST[k]
            last = _SCRAPE_LAST.get(host)
            slot = now if last is None else max(now, last + gap)
            if slot >= deadline:
                raise JobError("job_timeout", extra=self.snapshot())
            _SCRAPE_LAST[host] = slot
        while True:
            _check_claim()
            wait = slot - time.monotonic()
            if wait <= 0:
                return
            time.sleep(min(wait, 0.25))

    def fetch(self, url: str, robots: bool = True) -> tuple[bytes, str, str]:
        """Fetch one page. Return body, content type, final URL."""
        cfg = self.cfg
        sp = _split_url(url)
        if not sp:
            raise JobError("invalid_input", extra=self.snapshot())
        _scheme, host, port, path, _q = sp
        self.result["host"], self.result["path"] = host, path
        _check_target(self.snapshot(), cfg, host, port)
        cu = _cooldown_until(host)
        if cu is not None and cu > now_epoch():
            raise ScrapePark("scrape_host_cooldown",
                             dict(self.snapshot(), nextWindow=cu))
        if robots:
            self._check_robots(url)
        return self._fetch_raw(url)

    def _fetch_raw(self, url: str) -> tuple[bytes, str, str]:
        cfg = self.cfg
        max_bytes = cfg["maxBytes"]
        tl = getattr(_TL, "deadline", None)
        job_deadline = tl if tl else float("inf")
        # The fetch timeout starts after the polite interval wait, so a
        # long manual interval never eats the fetch budget. The job
        # deadline still bounds the wait itself.
        deadline = job_deadline
        allow = set(cfg["allowHosts"])
        warned = False

        def remaining() -> float:
            r = deadline - time.monotonic()
            if r <= 0:
                raise JobError("job_timeout", extra=self.snapshot())
            return r

        for hop in range(4):
            sp = _split_url(url)
            if not sp:
                raise JobError("invalid_input", extra=self.snapshot())
            scheme, host, port, path, query_s = sp
            self.result["host"], self.result["path"] = host, path
            _check_target(self.snapshot(), cfg, host, port)
            if hop > 0:
                cu = _cooldown_until(host)
                if cu is not None and cu > now_epoch():
                    raise ScrapePark("scrape_host_cooldown",
                                     dict(self.snapshot(), nextWindow=cu))
                self._check_robots(url)
            self._pace(host, job_deadline)
            deadline = min(time.monotonic() + cfg["timeoutMs"] / 1000.0,
                           job_deadline)
            remaining()
            addrs = _resolve(host, port, remaining())
            if not addrs:
                remaining()
                raise _fail(self.snapshot(), "scrape_fetch_failed", "dns")
            allowed = f"{host}:{port}" in allow
            for a in addrs:
                try:
                    ip = ipaddress.ip_address(a.split("%")[0])
                except ValueError:
                    raise _fail(self.snapshot(), "scrape_fetch_failed",
                                "dns") from None
                if isinstance(ip, ipaddress.IPv6Address) and ip.ipv4_mapped:
                    ip = ip.ipv4_mapped
                if not ip.is_global:
                    if not allowed:
                        raise _fail(self.snapshot(), "scrape_fetch_failed",
                                    "non_global_address")
                    if not warned:
                        warned = True
                        log("crm-worker scrape allowHosts test seam used "
                            f"host={host} port={port}")
            target = path + ("?" + query_s if query_s else "")
            hh = f"[{host}]" if ":" in host and not host.startswith("[") else host
            if port != (443 if scheme == "https" else 80):
                hh = f"{hh}:{port}"
            headers = {"Host": hh, "User-Agent": _SCRAPE_UA,
                       "Accept": _SCRAPE_ACCEPT, "Connection": "close"}
            conn = None
            stage = "connect"
            try:
                self.result["network"] = True
                sock = socket.create_connection((addrs[0], port),
                                                timeout=remaining())
                if scheme == "https":
                    stage = "tls"
                    try:
                        sock = ssl.create_default_context().wrap_socket(
                            sock, server_hostname=host)
                    except BaseException:
                        sock.close()
                        raise
                stage = "connect"
                conn = http.client.HTTPConnection(host, port,
                                                  timeout=remaining())
                conn.sock = sock
                sock.settimeout(remaining())
                conn.request("GET", target, headers=headers)
                self.result["requests"] += 1
                stage = "timeout"
                resp = conn.getresponse()
                status = resp.status
                self.result["httpStatus"] = status
                if status in _REDIRECTS:
                    loc = resp.getheader("Location")
                    if not loc or hop >= 3:
                        raise _fail(self.snapshot(), "scrape_http_error",
                                    "redirect")
                    got = 0
                    while got < max_bytes:
                        _check_claim()
                        if sock.fileno() >= 0:
                            sock.settimeout(remaining())
                        chunk = resp.read(min(65536, max_bytes - got))
                        if not chunk:
                            break
                        got += len(chunk)
                    url = _up.urljoin(url, loc)
                    continue
                if status == 429 or (status == 503
                                     and resp.getheader("Retry-After")):
                    ras = _retry_seconds(resp.getheader("Retry-After"))
                    snap = self.snapshot()
                    snap["retryAfterSeconds"] = ras
                    snap["cooldownUntil"] = int(now_epoch()) + ras
                    raise _fail(snap, "scrape_rate_limited", f"http_{status}")
                if status in (401, 403, 451):
                    raise _fail(self.snapshot(), "scrape_blocked",
                                f"http_{status}")
                if not 200 <= status < 300:
                    raise _fail(self.snapshot(), "scrape_http_error",
                                f"http_{status}")
                cl = (resp.getheader("Content-Length") or "").strip()
                if cl.isdigit() and int(cl) > max_bytes:
                    raise _fail(self.snapshot(),
                                "scrape_response_too_large", "content_length")
                chunks: list[bytes] = []
                total = 0
                while True:
                    _check_claim()
                    if sock.fileno() >= 0:
                        sock.settimeout(remaining())
                    chunk = resp.read(65536)
                    if not chunk:
                        break
                    total += len(chunk)
                    if total > max_bytes:
                        raise _fail(self.snapshot(),
                                    "scrape_response_too_large", "body")
                    chunks.append(chunk)
                self.result["fetched"] += 1
                self.result["bytes"] += total
                ctype = (resp.getheader("Content-Type") or "").lower()
                return b"".join(chunks), ctype, url
            except (JobError, ScrapePark):
                raise
            except socket.gaierror:
                raise _fail(self.snapshot(), "scrape_fetch_failed",
                            "dns") from None
            except (socket.timeout, TimeoutError):
                raise _fail(self.snapshot(), "scrape_fetch_failed",
                            "timeout") from None
            except ssl.SSLError:
                raise _fail(self.snapshot(), "scrape_fetch_failed",
                            "tls") from None
            except (OSError, http.client.HTTPException) as exc:
                log(f"crm-worker scrape fetch error type={type(exc).__name__}")
                raise _fail(self.snapshot(), "scrape_fetch_failed",
                            "tls" if stage == "tls" else "connect") from None
            finally:
                if conn is not None:
                    try:
                        conn.close()
                    except Exception:
                        pass
        raise _fail(self.snapshot(), "scrape_http_error", "redirect")

    def _check_robots(self, url: str) -> None:
        """Honour robots.txt for this URL. Stop honestly when disallowed."""
        sp = _split_url(url)
        if not sp:
            raise JobError("invalid_input", extra=self.snapshot())
        scheme, host, port, path, query_s = sp
        if path == "/robots.txt":
            return
        origin = f"{scheme}://{host}:{port}"
        now = time.monotonic()
        with _SCRAPE_LOCK:
            cached = _ROBOTS_CACHE.get(origin)
        if cached is None or now - cached[0] > 3600:
            rules, delay_ms = self._fetch_robots(scheme, host, port)
            with _SCRAPE_LOCK:
                _ROBOTS_CACHE[origin] = (now, rules, delay_ms)
        else:
            _at, rules, delay_ms = cached
        self.result["robotsChecked"] += 1
        if delay_ms > 60000:
            self.result["robotsDisallowed"] += 1
            raise _fail(self.snapshot(), "scrape_robots_disallowed",
                        "crawl_delay")
        if delay_ms:
            self.crawl_delay_ms[host] = max(
                self.crawl_delay_ms.get(host, 0), delay_ms)
        target = path + ("?" + query_s if query_s else "")
        best_len, allowed = -1, True
        for is_allow, pattern in rules:
            if _robots_match(pattern, target):
                if len(pattern) > best_len or (len(pattern) == best_len
                                               and is_allow):
                    best_len, allowed = len(pattern), is_allow
        if not allowed:
            self.result["robotsDisallowed"] += 1
            raise _fail(self.snapshot(), "scrape_robots_disallowed",
                        "disallow")

    def _fetch_robots(self, scheme: str, host: str,
                      port: int) -> tuple[list[tuple[bool, str]], int]:
        """Fetch and parse robots.txt once per origin.

        No file means allow all. A refusal or a server error means stay
        away. A 429 stops with the usual cooldown. The fetch itself is
        paced and force checked like any other request.
        """
        hh = f"[{host}]" if ":" in host and not host.startswith("[") else host
        if port != (443 if scheme == "https" else 80):
            hh = f"{hh}:{port}"
        robots_url = f"{scheme}://{hh}/robots.txt"
        try:
            body, ctype, _final = self._fetch_raw(robots_url)
        except JobError as exc:
            if exc.code == "scrape_http_error" and exc.extra.get("detail") \
                    in ("http_404", "http_410", "http_400"):
                return [], 0
            if exc.code == "scrape_blocked":
                raise _fail(self.snapshot(), "scrape_robots_disallowed",
                            "robots_forbidden") from None
            if exc.code in ("scrape_rate_limited", "scrape_linkedin_manual_only",
                            "job_timeout", "job_claim_lost"):
                raise
            raise _fail(self.snapshot(), "scrape_robots_disallowed",
                        "robots_unreachable") from None
        if "text/html" in ctype:
            return [], 0
        return _parse_robots(body[:512000].decode("utf-8", "replace"))


def _robots_match(pattern: str, target: str) -> bool:
    """Prefix match with star wildcard and a trailing dollar anchor."""
    if not pattern:
        return False
    anchored = pattern.endswith("$")
    core = pattern[:-1] if anchored else pattern
    regex = "^" + ".*".join(re.escape(part) for part in core.split("*"))
    if anchored:
        regex += "$"
    return re.match(regex, target) is not None


def _parse_robots(text: str) -> tuple[list[tuple[bool, str]], int]:
    """Parse robots groups. Our agent group wins over the star group."""
    groups: list[tuple[list[str], list[tuple[bool, str]], float | None]] = []
    agents: list[str] = []
    rules: list[tuple[bool, str]] = []
    delay: float | None = None
    in_agents = False

    def flush() -> None:
        nonlocal agents, rules, delay
        if agents:
            groups.append((agents, rules, delay))
        agents, rules, delay = [], [], None

    for raw in text.lstrip("\ufeff").splitlines():
        line = raw.split("#", 1)[0].strip()
        if not line or ":" not in line:
            continue
        field, value = line.split(":", 1)
        field, value = field.strip().lower(), value.strip()
        if field == "user-agent":
            if not in_agents:
                flush()
                in_agents = True
            agents.append(value.lower())
        elif field in ("disallow", "allow", "crawl-delay") and agents:
            in_agents = False
            if field == "crawl-delay":
                try:
                    delay = max(0.0, float(value))
                except ValueError:
                    delay = None
            elif value:
                rules.append((field == "allow", value))
    flush()
    specific = [g for g in groups
                if any(a and a != "*" and ("binder".startswith(a)
                                           or a.startswith("binder"))
                       for a in g[0])]
    chosen = specific or [g for g in groups if "*" in g[0]]
    merged: list[tuple[bool, str]] = []
    delay_ms = 0
    for _agents, group_rules, group_delay in chosen:
        merged.extend(group_rules)
        if group_delay is not None:
            delay_ms = max(delay_ms, int(group_delay * 1000))
    return merged, delay_ms


# ---------- Extraction from public HTML ----------

_SOCIAL_HOSTS = {
    "instagram.com": "instagram", "facebook.com": "facebook",
    "tiktok.com": "tiktok", "threads.net": "threads",
    "x.com": "x", "twitter.com": "x", "youtube.com": "youtube",
    "linkedin.com": "linkedin",
}
_SOCIAL_REJECT = {"sharer", "share", "intent", "hashtag", "explore", "p",
                  "reel", "reels", "login", "plugins", "watch", "search",
                  "profile.php", "pages", "groups", "events"}
_EMAIL_RE = re.compile(r"[A-Za-z0-9._%+\-]{1,64}@[A-Za-z0-9\-]+"
                       r"(?:\.[A-Za-z0-9\-]+)+")
_PHONE_TEXT_RE = re.compile(r"(?<!\d)(?:\+?62|0)[\s().\-]*\d"
                            r"(?:[\s().\-]*\d){7,12}(?!\d)")
_BAD_EMAIL_TLD = {"png", "jpg", "jpeg", "gif", "webp", "svg", "css", "js"}
_BAD_EMAIL_LOCAL = {"noreply", "no-reply", "donotreply", "mailer-daemon",
                    "postmaster", "your", "name", "user", "test", "email",
                    "nama"}
_BAD_EMAIL_DOMAIN = {"example.com", "domain.com", "email.com",
                     "yourdomain.com", "wixpress.com"}


def normalize_phone(raw: Any, bare_ok: bool = False) -> str | None:
    """Normalize an Indonesian phone to 62 digits. None when not valid."""
    if not isinstance(raw, str):
        return None
    text = unicodedata.normalize("NFKC", raw).strip()
    text = re.split(r"(?i)\b(?:ext|extension|x)\b\.?\s*\d+\s*$", text)[0]
    plus = text.startswith("+")
    digits = re.sub(r"\D", "", text)
    if digits.startswith("0062"):
        digits = digits[2:]
    if digits.startswith("62"):
        national = digits[2:]
        if national.startswith("0"):
            national = national[1:]
    elif digits.startswith("0"):
        national = digits[1:]
    elif bare_ok and digits.startswith("8"):
        national = digits
    elif plus:
        return None
    else:
        return None
    if national.startswith("800") or national.startswith("1500"):
        return None
    if national.startswith("8"):
        if not 9 <= len(national) <= 12:
            return None
    elif national[:1] in "234567":
        if not 8 <= len(national) <= 11:
            return None
    else:
        return None
    if len(set(national)) == 1 or national in "12345678901234567890":
        return None
    return "62" + national


def clean_email(raw: Any) -> str | None:
    """Return a lower case email when it looks real. None otherwise."""
    if not isinstance(raw, str):
        return None
    email = raw.strip().strip(".,;:)>\"'").lower()
    if len(email) > 254 or not _EMAIL_RE.fullmatch(email):
        return None
    local, domain = email.rsplit("@", 1)
    tld = domain.rsplit(".", 1)[-1]
    if not tld.isalpha() or not 2 <= len(tld) <= 24:
        return None
    if tld in _BAD_EMAIL_TLD or local in _BAD_EMAIL_LOCAL:
        return None
    if domain in _BAD_EMAIL_DOMAIN or domain.endswith(".example"):
        return None
    return email


def _clean_text(value: Any, limit: int) -> str | None:
    if not isinstance(value, str):
        return None
    text = " ".join(unicodedata.normalize("NFKC", value).split())
    return text[:limit] if len(text) >= 2 else None


def _social_from_url(url: str) -> tuple[str, str] | None:
    sp = _split_url(url)
    if not sp:
        return None
    _scheme, host, _port, path, _q = sp
    bare = host[4:] if host.startswith("www.") else host
    platform = _SOCIAL_HOSTS.get(bare)
    if not platform:
        return None
    parts = [p for p in path.split("/") if p]
    if not parts or parts[0].lower() in _SOCIAL_REJECT:
        return None
    handle = parts[0].lstrip("@").lower()
    if platform == "linkedin":
        if parts[0].lower() not in ("company", "in") or len(parts) < 2:
            return None
        handle = parts[1].lower()
    if platform == "youtube" and not parts[0].startswith("@"):
        return None
    if not re.fullmatch(r"[a-z0-9._\-]{2,50}", handle):
        return None
    return platform, "@" + handle


def _website_key(url: Any) -> str | None:
    sp = _split_url(url)
    if not sp:
        return None
    _scheme, host, _port, path, _q = sp
    bare = host[4:] if host.startswith("www.") else host
    if bare in _SOCIAL_HOSTS or bare in ("wa.me", "linktr.ee",
                                         "api.whatsapp.com"):
        return None
    return bare + (path.rstrip("/") if path != "/" else "")


class _PageParser(html.parser.HTMLParser):
    """Collect title, headings, links, meta, JSON-LD, and visible text."""

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.title: list[str] = []
        self.h1: list[str] = []
        self.address: list[str] = []
        self.text: list[str] = []
        self.links: list[str] = []
        self.meta: dict[str, str] = {}
        self.jsonld: list[str] = []
        self._stack: list[str] = []
        self._ld = False

    def handle_starttag(self, tag: str, attrs: list) -> None:
        a = {k.lower(): (v or "") for k, v in attrs}
        self._stack.append(tag)
        if tag == "a" and a.get("href"):
            self.links.append(a["href"].strip())
        elif tag == "link" and a.get("rel") == "canonical" and a.get("href"):
            self.meta.setdefault("canonical", a["href"].strip())
        elif tag == "meta":
            key = (a.get("property") or a.get("name") or "").lower()
            if key and a.get("content"):
                self.meta.setdefault(key, a["content"].strip())
        elif tag == "script" and a.get("type", "").lower() == "application/ld+json":
            self._ld = True
            self.jsonld.append("")

    def handle_endtag(self, tag: str) -> None:
        if tag == "script":
            self._ld = False
        if tag in self._stack:
            while self._stack and self._stack[-1] != tag:
                self._stack.pop()
            if self._stack:
                self._stack.pop()

    def handle_data(self, data: str) -> None:
        if self._ld and self.jsonld:
            self.jsonld[-1] += data
            return
        if any(t in self._stack for t in ("script", "style", "noscript")):
            return
        if "title" in self._stack:
            self.title.append(data)
        if "h1" in self._stack:
            self.h1.append(data)
        if "address" in self._stack:
            self.address.append(data)
        self.text.append(data)


def _ld_candidates(parser: _PageParser) -> list[Row]:
    """Business candidates from JSON-LD blocks."""
    out: list[Row] = []

    def walk(node: Any, depth: int) -> None:
        if depth > 5 or len(out) >= _MAX_CANDIDATES:
            return
        if isinstance(node, list):
            for item in node[:100]:
                walk(item, depth + 1)
            return
        if not isinstance(node, dict):
            return
        for key in ("@graph", "itemListElement", "mainEntity"):
            if key in node:
                walk(node[key], depth + 1)
        name = _clean_text(node.get("name"), 120)
        phones: list[str] = []
        emails: list[str] = []

        def add_phone(v: Any) -> None:
            p = normalize_phone(v, bare_ok=True)
            if p and p not in phones:
                phones.append(p)

        def add_email(v: Any) -> None:
            e = clean_email(v)
            if e and e not in emails:
                emails.append(e)

        add_phone(node.get("telephone"))
        add_email(node.get("email"))
        contact = node.get("contactPoint")
        for c in contact if isinstance(contact, list) else [contact]:
            if isinstance(c, dict):
                add_phone(c.get("telephone"))
                add_email(c.get("email"))
        address = node.get("address")
        alamat = kota = None
        if isinstance(address, dict):
            parts = [_clean_text(address.get(k), 200) for k in
                     ("streetAddress", "addressLocality", "addressRegion",
                      "postalCode")]
            alamat = ", ".join(p for p in parts if p)[:300] or None
            kota = _clean_text(address.get("addressLocality"), 100)
        elif isinstance(address, str):
            alamat = _clean_text(address, 300)
        website = node.get("url") if isinstance(node.get("url"), str) else None
        sosial: dict[str, str] = {}
        same = node.get("sameAs")
        for link in same if isinstance(same, list) else [same]:
            if isinstance(link, str):
                found = _social_from_url(link)
                if found:
                    sosial.setdefault(found[0], found[1])
        if name and (phones or emails or website or alamat or sosial):
            out.append({"nama": name, "phones": phones, "emails": emails,
                        "website": website, "alamat": alamat, "kota": kota,
                        "sosial": sosial})

    for block in parser.jsonld[:20]:
        try:
            walk(json.loads(block), 0)
        except ValueError:
            continue
    return out


def extract_candidates(body: bytes, ctype: str, final_url: str) -> list[Row]:
    """Extract lead candidates from one public HTML page."""
    charset = "utf-8"
    m = re.search(r"charset=([\w\-]+)", ctype)
    if m:
        charset = m.group(1)
    try:
        text = body.decode(charset, "replace")
    except LookupError:
        text = body.decode("utf-8", "replace")
    parser = _PageParser()
    try:
        parser.feed(text)
    except Exception:
        pass
    phones: list[str] = []
    emails: list[str] = []
    sosial: dict[str, str] = {}

    def add_phone(v: Any, bare: bool = False) -> None:
        p = normalize_phone(v, bare_ok=bare)
        if p and p not in phones and len(phones) < 5:
            phones.append(p)

    def add_email(v: Any) -> None:
        e = clean_email(v)
        if e and e not in emails and len(emails) < 5:
            emails.append(e)

    for href in parser.links[:2000]:
        low = href.lower()
        if low.startswith("tel:"):
            add_phone(_up.unquote(href[4:].split(";")[0]), bare=True)
        elif low.startswith("mailto:"):
            for part in _up.unquote(href[7:].split("?")[0]).split(","):
                add_email(part)
        else:
            absolute = _up.urljoin(final_url, href)
            sp = _split_url(absolute)
            if sp and sp[1] in ("wa.me", "www.wa.me"):
                add_phone(sp[3].strip("/"), bare=True)
            elif sp and sp[1] == "api.whatsapp.com":
                add_phone(_up.parse_qs(sp[4]).get("phone", [""])[0],
                          bare=True)
            else:
                found = _social_from_url(absolute)
                if found:
                    sosial.setdefault(found[0], found[1])
    visible = unicodedata.normalize("NFKC", " ".join(parser.text))
    for match in _PHONE_TEXT_RE.findall(visible):
        add_phone(match)
    for match in _EMAIL_RE.findall(visible):
        add_email(match)

    candidates = _ld_candidates(parser)
    if candidates:
        if len(candidates) == 1:
            only = candidates[0]
            for p in phones:
                if p not in only["phones"]:
                    only["phones"].append(p)
            for e in emails:
                if e not in only["emails"]:
                    only["emails"].append(e)
            for k, v in sosial.items():
                only["sosial"].setdefault(k, v)
            only["alamat"] = only["alamat"] or _clean_text(
                " ".join(parser.address), 300)
        return candidates[:_MAX_CANDIDATES]

    name = (_clean_text(parser.meta.get("og:site_name"), 120)
            or _clean_text(parser.meta.get("og:title"), 120)
            or _clean_text(" ".join(parser.h1), 120))
    if not name:
        title = _clean_text(" ".join(parser.title), 200) or ""
        parts = [p.strip() for p in re.split(r"[|\-–—·]", title) if p.strip()]
        generic = {"home", "beranda", "selamat datang", "welcome"}
        name = next((p[:120] for p in parts
                     if p.lower() not in generic and len(p) >= 2), None)
    if not name:
        return []
    website = parser.meta.get("canonical") or final_url
    if not _website_key(website):
        website = None
    return [{"nama": name, "phones": phones, "emails": emails,
             "website": website,
             "alamat": _clean_text(" ".join(parser.address), 300),
             "kota": None, "sosial": sosial}]


def _candidate_row(cand: Row) -> Row:
    """Flatten one candidate into lead columns."""
    phones = cand.get("phones") or []
    emails = cand.get("emails") or []
    sosial = cand.get("sosial") or {}
    handle = next(iter(sosial.values()), None)
    return {"nama": cand.get("nama"),
            "telepon": phones[0] if phones else None,
            "telepon_lain": phones[1] if len(phones) > 1 else None,
            "email": emails[0] if emails else None,
            "website": cand.get("website"), "alamat": cand.get("alamat"),
            "kota": cand.get("kota"), "sosial": sosial, "handle": handle}


def _match_existing(row: Row) -> Row | None:
    """Find an existing lead by strong keys. None when truly new."""
    phones = [p for p in (row.get("telepon"), row.get("telepon_lain")) if p]
    clauses: list[str] = []
    params: list[Any] = []
    if phones:
        params.append(phones)
        clauses.append(f"(l.telepon = ANY(${len(params)}::text[]) "
                       f"OR l.telepon_lain = ANY(${len(params)}::text[]))")
    if row.get("email"):
        params.append(row["email"])
        clauses.append(f"lower(l.email) = ${len(params)}")
    site_key = _website_key(row.get("website"))
    if site_key:
        params.append("%" + site_key.split("/")[0] + "%")
        clauses.append(f"l.website ILIKE ${len(params)}")
    handles = list((row.get("sosial") or {}).values())
    if handles:
        params.append(handles)
        clauses.append(f"l.handle = ANY(${len(params)}::text[])")
    if row.get("nama") and row.get("alamat"):
        params.append(row["nama"].lower())
        params.append(row["alamat"].lower())
        clauses.append(f"(lower(l.nama) = ${len(params) - 1} "
                       f"AND lower(l.alamat) = ${len(params)})")
    if not clauses:
        return None
    rows = query(
        "SELECT l.id::text AS id, l.nama, l.telepon, l.telepon_lain, "
        "l.email, l.website, l.alamat, l.kota, l.sosial, l.handle, "
        "l.tertahan, s.kategori AS stage, " + OPTOUT_SQL + " AS optout "
        "FROM leads l LEFT JOIN lead_stages s ON s.lead_id=l.id WHERE "
        + " OR ".join(clauses) + " LIMIT 20", params)
    for found in rows:
        found_phones = {found.get("telepon"), found.get("telepon_lain")}
        if phones and found_phones & set(phones):
            return found
        if row.get("email") and (found.get("email") or "").lower() \
                == row["email"]:
            return found
        if site_key and _website_key(found.get("website")) == site_key:
            return found
        if handles and found.get("handle") in handles:
            return found
        if row.get("nama") and row.get("alamat") \
                and (found.get("nama") or "").lower() == row["nama"].lower() \
                and (found.get("alamat") or "").lower() \
                == row["alamat"].lower():
            return found
    return None


def _protected_kind(found: Row) -> str | None:
    if found.get("optout"):
        return "optout"
    if found.get("stage") == "blokir":
        return "blocked"
    if found.get("tertahan"):
        return "held"
    return None


def _store_candidates(candidates: list[Row], source: str | None,
                      group: str | None, kategori: str | None) -> Row:
    """Insert new leads into Cold. Duplicates and protected stay untouched."""
    counts = {"found": len(candidates), "inserted": 0, "duplicates": 0,
              "skippedHeld": 0, "skippedBlocked": 0, "skippedOptout": 0,
              "failed": 0}
    sumber = source if source in ("maps", "wa_group", "telegram", "csv",
                                  "instagram", "threads", "tiktok",
                                  "facebook", "fb_group", "tg_group") \
        else "web"
    for cand in candidates:
        row = _candidate_row(cand)
        if not row["nama"] or not (row["telepon"] or row["email"]
                                   or row["website"] or row["sosial"]):
            counts["failed"] += 1
            continue
        found = _match_existing(row)
        if found is not None:
            kind = _protected_kind(found)
            if kind == "held":
                counts["skippedHeld"] += 1
            elif kind == "blocked":
                counts["skippedBlocked"] += 1
            elif kind == "optout":
                counts["skippedOptout"] += 1
            else:
                counts["duplicates"] += 1
            continue
        lead_id = str(uuid.uuid4())
        skor = score_lead(row)
        try:
            gateway_call("transaction", statements=[
                {"sql": "INSERT INTO leads (id, nama, telepon, telepon_lain, "
                        "email, website, kota, alamat, kategori, sumber, "
                        "asal_grup, handle, sosial, skor) VALUES "
                        "($1::uuid,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,"
                        "$13::jsonb,$14)",
                 "params": [lead_id, row["nama"], row["telepon"],
                            row["telepon_lain"], row["email"],
                            row["website"], row["kota"], row["alamat"],
                            kategori, sumber, group, row["handle"],
                            json.dumps(row["sosial"]), skor]},
                {"sql": "INSERT INTO lead_stages (lead_id, kategori) "
                        "VALUES ($1::uuid, 'cold')",
                 "params": [lead_id]}])
            counts["inserted"] += 1
        except GatewayError:
            counts["failed"] += 1
    return counts


def _is_html(ctype: str, body: bytes) -> bool:
    if "text/html" in ctype or "application/xhtml" in ctype:
        return True
    if ctype and not ctype.startswith("text/plain"):
        return False
    head = body[:512].lstrip().lower()
    return head.startswith(b"<!doctype html") or head.startswith(b"<html") \
        or b"<body" in head


# ---------- Official API and Apify routes ----------
# The official API route runs first when a sealed credential for the source
# is connected. Apify runs second when a token and a user configured actor
# for the source exist. Direct scrape runs last and only while force scrape
# is on. Every route outcome and reason is recorded on the job result.
# Credentials arrive in memory from the main process. They never enter a
# log line, a job result, or an error message. Tokens travel only in an
# Authorization header, except the Telegram bot token which the Bot API
# itself places in the request path. That path is never recorded.
# Sources with no official lead API say so honestly. WhatsApp groups,
# Facebook groups, Threads, and TikTok have no official API that resolves
# an arbitrary target into leads.

_OFFICIAL_ENTRY = {"maps": "maps", "tg_group": "telegram",
                   "telegram": "telegram", "instagram": "instagram",
                   "facebook": "facebook"}
_API_BASES = {"maps": "https://places.googleapis.com",
              "telegram": "https://api.telegram.org",
              "graph": "https://graph.facebook.com/v21.0",
              "apify": "https://api.apify.com"}


class RouteFail(Exception):
    """One route failed with an honest reason. Fallback may continue."""

    def __init__(self, reason: str) -> None:
        super().__init__(reason)
        self.reason = reason


def _credentials() -> Row:
    cfg = STATE.config if isinstance(STATE.config, dict) else {}
    creds = cfg.get("scrapeCredentials")
    return creds if isinstance(creds, dict) else {}


def _api_bases() -> Row:
    cfg = STATE.config if isinstance(STATE.config, dict) else {}
    api = cfg.get("scrapeApi") if isinstance(cfg.get("scrapeApi"), dict) else {}
    bases = api.get("bases") if isinstance(api.get("bases"), dict) else {}
    out = dict(_API_BASES)
    for key in out:
        value = bases.get(key)
        if isinstance(value, str) and value.startswith(("http://", "https://")):
            out[key] = value.rstrip("/")
    return out


def _apify_bounds() -> tuple[int, int]:
    cfg = STATE.config if isinstance(STATE.config, dict) else {}
    api = cfg.get("scrapeApi") if isinstance(cfg.get("scrapeApi"), dict) else {}
    poll = api.get("apifyPollMs")
    timeout = api.get("apifyTimeoutMs")
    poll = poll if _is_int(poll) and 50 <= poll <= 60000 else 2000
    timeout = timeout if _is_int(timeout) and 1000 <= timeout <= 1800000 else 300000
    return poll, timeout


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args: Any, **kwargs: Any) -> None:
        return None


def _api_call(prefix: str, method: str, url: str,
              headers: Row | None = None, body: Row | None = None,
              timeout_s: float = 15.0) -> tuple[int, Row]:
    """Call an official endpoint. Return status and parsed JSON object.

    Raises RouteFail with a plain reason. The URL and headers are never
    recorded, so a token in either place cannot leak into a result.
    """
    _check_claim()
    data = json.dumps(body).encode() if body is not None else None
    request = urllib.request.Request(url, data=data, method=method)
    request.add_header("User-Agent", _SCRAPE_UA)
    request.add_header("Accept", "application/json")
    if data is not None:
        request.add_header("Content-Type", "application/json")
    for key, value in (headers or {}).items():
        request.add_header(key, value)
    opener = urllib.request.build_opener(_NoRedirect)
    try:
        with opener.open(request, timeout=timeout_s) as response:
            status = response.status
            raw = response.read(2000001)
    except urllib.error.HTTPError as exc:
        status = exc.code
        try:
            raw = exc.read(2000001)
        except Exception:
            raw = b""
    except TimeoutError:
        raise RouteFail(prefix + "_timeout") from None
    except urllib.error.URLError as exc:
        if isinstance(exc.reason, TimeoutError):
            raise RouteFail(prefix + "_timeout") from None
        raise RouteFail(prefix + "_network") from None
    except OSError:
        raise RouteFail(prefix + "_network") from None
    if len(raw) > 2000000:
        raise RouteFail(prefix + "_bad_response")
    try:
        parsed = json.loads(raw.decode("utf-8", "replace")) if raw else {}
    except ValueError:
        raise RouteFail(prefix + "_bad_response") from None
    if isinstance(parsed, list):
        parsed = {"items": parsed}
    if not isinstance(parsed, dict):
        raise RouteFail(prefix + "_bad_response")
    return status, parsed


def _classify(prefix: str, status: int, body: Row) -> str:
    """Map an official API failure to one honest reason code."""
    error = body.get("error") if isinstance(body.get("error"), dict) else {}
    details = error.get("details") if isinstance(error.get("details"), list) else []
    detail_reasons = [d.get("reason") for d in details if isinstance(d, dict)]
    if "API_KEY_INVALID" in detail_reasons or error.get("status") == "UNAUTHENTICATED":
        return prefix + "_unauthorized"
    if error.get("status") == "PERMISSION_DENIED":
        return prefix + "_forbidden"
    if error.get("status") == "RESOURCE_EXHAUSTED":
        return prefix + "_rate_limited"
    code = error.get("code")
    if code == 190:
        return prefix + "_unauthorized"
    if code in (4, 17, 32, 613):
        return prefix + "_rate_limited"
    if code in (10, 200, 803):
        return prefix + "_forbidden"
    if status == 401:
        return prefix + "_unauthorized"
    if status == 403:
        return prefix + "_forbidden"
    if status == 429:
        return prefix + "_rate_limited"
    return prefix + "_http_error"


def _job_text(job: Row, *keys: str, limit: int = 200) -> str | None:
    for key in keys:
        value = job.get(key)
        if isinstance(value, str) and value.strip():
            return value.strip()[:limit]
    return None


def _job_usernames(job: Row) -> list[str]:
    names: list[str] = []
    raw = job.get("usernames")
    if isinstance(raw, list):
        for item in raw[:5]:
            if isinstance(item, str) and item.strip():
                names.append(item.strip().lstrip("@")[:100])
    return names


def _username_from(value: str | None, hosts: tuple[str, ...]) -> str | None:
    """Read a public username from a handle or a profile URL."""
    if not value:
        return None
    text = value.strip()
    if text.startswith("@"):
        name = text[1:]
        return name if re.fullmatch(r"[A-Za-z0-9._-]{2,100}", name) else None
    sp = _split_url(text)
    if sp:
        _scheme, host, _port, path, _q = sp
        bare = host[4:] if host.startswith("www.") else host
        if bare not in hosts:
            return None
        parts = [p for p in path.split("/") if p]
        if not parts or parts[0] in ("groups", "share", "joinchat") \
                or parts[0].startswith("+"):
            return None
        name = parts[0].lstrip("@")
        return name if re.fullmatch(r"[A-Za-z0-9._-]{2,100}", name) else None
    if re.fullmatch(r"[A-Za-z0-9._-]{2,100}", text):
        return text
    return None


def _text_contacts(text: str | None) -> tuple[list[str], list[str], str | None]:
    """Phones, emails, and a website mentioned in a public description."""
    phones: list[str] = []
    emails: list[str] = []
    website = None
    if not text:
        return phones, emails, website
    for match in re.findall(r"\+?62[\d\s.-]{8,16}|08[\d\s.-]{8,14}", text):
        phone = normalize_phone(match)
        if phone and phone not in phones:
            phones.append(phone)
    for match in re.findall(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}", text):
        email = clean_email(match)
        if email and email not in emails:
            emails.append(email)
    for match in re.findall(r"https?://[^\s)\"']+", text):
        if _website_key(match):
            website = match.rstrip(".,;")
            break
    return phones[:2], emails[:1], website


def _candidate(nama: Any, phones: list[str], emails: list[str],
               website: Any, alamat: Any, kota: Any,
               sosial: Row) -> Row:
    site = website.strip()[:500] if isinstance(website, str) \
        and _split_url(website.strip()) else None
    return {"nama": _clean_text(nama, 200), "phones": phones[:2],
            "emails": emails[:1], "website": site,
            "alamat": _clean_text(alamat, 300),
            "kota": _clean_text(kota, 100), "sosial": sosial}


def _official_maps(job: Row, entry: Row) -> list[Row]:
    keyword = _job_text(job, "keyword", "query", "kategori")
    kota = _job_text(job, "kota", limit=100)
    group = _job_text(job, "group", "grup", limit=120)
    query_text = " ".join(p for p in (keyword, kota) if p) or group
    if not query_text:
        raise RouteFail("official_api_no_target")
    jumlah = job.get("jumlah")
    count = jumlah if _is_int(jumlah) and 1 <= jumlah <= 20 else 20
    status, body = _api_call(
        "official_api", "POST",
        _api_bases()["maps"] + "/v1/places:searchText",
        headers={"X-Goog-Api-Key": entry["secret"],
                 "X-Goog-FieldMask": "places.id,places.displayName,"
                 "places.formattedAddress,places.internationalPhoneNumber,"
                 "places.nationalPhoneNumber,places.websiteUri,"
                 "places.googleMapsUri"},
        body={"textQuery": query_text, "maxResultCount": count})
    if not 200 <= status < 300:
        raise RouteFail(_classify("official_api", status, body))
    places = body.get("places")
    if not isinstance(places, list):
        raise RouteFail("official_api_bad_response")
    candidates = []
    for place in places[:_MAX_CANDIDATES]:
        if not isinstance(place, dict):
            continue
        name = place.get("displayName")
        nama = name.get("text") if isinstance(name, dict) else None
        phones = []
        for raw in (place.get("internationalPhoneNumber"),
                    place.get("nationalPhoneNumber")):
            phone = normalize_phone(raw) if isinstance(raw, str) else None
            if phone and phone not in phones:
                phones.append(phone)
        candidates.append(_candidate(
            nama, phones, [], place.get("websiteUri"),
            place.get("formattedAddress"), kota, {}))
    return candidates


def _official_telegram(job: Row, entry: Row) -> list[Row]:
    names = _job_usernames(job)
    if not names:
        target = _job_text(job, "group_id", "group", "grup", "url",
                           "targetUrl", limit=300)
        name = _username_from(target, ("t.me", "telegram.me"))
        if name:
            names = [name]
    if not names:
        raise RouteFail("official_api_no_target")
    candidates = []
    for name in names:
        status, body = _api_call(
            "official_api", "GET",
            _api_bases()["telegram"] + "/bot" + entry["secret"]
            + "/getChat?chat_id=" + _up.quote("@" + name, safe=""))
        if body.get("ok") is not True:
            code = body.get("error_code")
            code = code if _is_int(code) else status
            if code in (401, 404):
                raise RouteFail("official_api_unauthorized")
            raise RouteFail(_classify("official_api", code, body))
        chat = body.get("result")
        if not isinstance(chat, dict):
            raise RouteFail("official_api_bad_response")
        username = chat.get("username")
        sosial = {"telegram": "@" + username} if isinstance(username, str) \
            and username else {}
        phones, emails, website = _text_contacts(
            chat.get("description") if isinstance(
                chat.get("description"), str) else None)
        candidates.append(_candidate(
            chat.get("title") or username, phones, emails, website,
            None, _job_text(job, "kota", limit=100), sosial))
    return candidates


def _official_facebook(job: Row, entry: Row) -> list[Row]:
    names = _job_usernames(job)
    target = names[0] if names else _username_from(
        _job_text(job, "group_id", "group", "url", "targetUrl", limit=300),
        ("facebook.com", "fb.com", "m.facebook.com"))
    if not target:
        raise RouteFail("official_api_no_target")
    fields = "id,name,username,phone,website,link,location"
    status, body = _api_call(
        "official_api", "GET",
        _api_bases()["graph"] + "/" + _up.quote(target, safe="")
        + "?fields=" + fields,
        headers={"Authorization": "Bearer " + entry["secret"]})
    if not 200 <= status < 300:
        raise RouteFail(_classify("official_api", status, body))
    if not isinstance(body.get("id"), str):
        raise RouteFail("official_api_bad_response")
    location = body.get("location") if isinstance(
        body.get("location"), dict) else {}
    phones = []
    phone = normalize_phone(body.get("phone")) \
        if isinstance(body.get("phone"), str) else None
    if phone:
        phones.append(phone)
    username = body.get("username")
    sosial = {"facebook": "@" + username} if isinstance(username, str) \
        and username else {}
    return [_candidate(body.get("name"), phones, [], body.get("website"),
                       location.get("street"), location.get("city")
                       or _job_text(job, "kota", limit=100), sosial)]


def _official_instagram(job: Row, entry: Row) -> list[Row]:
    account = entry.get("accountId")
    if not isinstance(account, str) or not account:
        raise RouteFail("official_api_not_connected")
    names = _job_usernames(job)
    if not names:
        name = _username_from(
            _job_text(job, "group_id", "group", "url", "targetUrl",
                      limit=300),
            ("instagram.com",))
        if name:
            names = [name]
    if not names:
        raise RouteFail("official_api_no_target")
    candidates = []
    for name in names:
        fields = ("business_discovery.username(" + name + ")"
                  "{id,username,name,biography,website}")
        status, body = _api_call(
            "official_api", "GET",
            _api_bases()["graph"] + "/" + _up.quote(account, safe="")
            + "?fields=" + _up.quote(fields, safe=""),
            headers={"Authorization": "Bearer " + entry["secret"]})
        if not 200 <= status < 300:
            raise RouteFail(_classify("official_api", status, body))
        found = body.get("business_discovery")
        if not isinstance(found, dict):
            raise RouteFail("official_api_bad_response")
        phones, emails, site = _text_contacts(
            found.get("biography") if isinstance(
                found.get("biography"), str) else None)
        username = found.get("username")
        sosial = {"instagram": "@" + username} if isinstance(
            username, str) and username else {}
        candidates.append(_candidate(
            found.get("name") or username, phones, emails,
            found.get("website") or site, None,
            _job_text(job, "kota", limit=100), sosial))
    return candidates


def _official_candidates(source: str, job: Row) -> list[Row]:
    """Run the official API route. Raises RouteFail with the reason."""
    entry_key = _OFFICIAL_ENTRY.get(source)
    if entry_key is None:
        raise RouteFail("official_api_not_available")
    entry = _credentials().get(entry_key)
    if not isinstance(entry, dict) or not isinstance(
            entry.get("secret"), str) or not entry["secret"]:
        raise RouteFail("official_api_not_connected")
    if source == "maps":
        return _official_maps(job, entry)
    if source in ("telegram", "tg_group"):
        return _official_telegram(job, entry)
    if source == "facebook":
        return _official_facebook(job, entry)
    return _official_instagram(job, entry)


def _apify_item(item: Any, source: str, job: Row) -> Row | None:
    """Map one generic Apify dataset item to the lead candidate contract."""
    if not isinstance(item, dict):
        return None

    def text(*keys: str) -> str | None:
        for key in keys:
            value = item.get(key)
            if isinstance(value, str) and value.strip():
                return value.strip()
        return None

    phones: list[str] = []
    raw_phones: list[Any] = []
    for key in ("phone", "phoneNumber", "telephone", "whatsapp"):
        if item.get(key) is not None:
            raw_phones.append(item[key])
    if isinstance(item.get("phones"), list):
        raw_phones.extend(item["phones"][:4])
    for raw in raw_phones:
        phone = normalize_phone(raw) if isinstance(raw, str) else None
        if phone and phone not in phones:
            phones.append(phone)
    emails: list[str] = []
    raw_emails: list[Any] = []
    if item.get("email") is not None:
        raw_emails.append(item["email"])
    if isinstance(item.get("emails"), list):
        raw_emails.extend(item["emails"][:4])
    for raw in raw_emails:
        email = clean_email(raw) if isinstance(raw, str) else None
        if email and email not in emails:
            emails.append(email)
    sosial: Row = {}
    raw_sosial = item.get("sosial") or item.get("social")
    if isinstance(raw_sosial, dict):
        for platform, handle in list(raw_sosial.items())[:6]:
            if isinstance(platform, str) and isinstance(handle, str) \
                    and re.fullmatch(r"@?[A-Za-z0-9._-]{2,60}", handle):
                sosial[platform[:30]] = handle if handle.startswith("@") \
                    else "@" + handle
    for platform in ("instagram", "facebook", "telegram", "tiktok",
                     "threads"):
        handle = text(platform, platform + "Username",
                      platform + "_username")
        if handle and platform not in sosial:
            found = _username_from(handle, ())
            if found:
                sosial[platform] = "@" + found
    username = text("username", "handle")
    if username and source in ("instagram", "facebook", "telegram",
                               "tiktok", "threads", "tg_group",
                               "fb_group"):
        platform = {"tg_group": "telegram", "fb_group": "facebook"}.get(
            source, source)
        found = _username_from(username, ())
        if found and platform not in sosial:
            sosial[platform] = "@" + found
    address = text("address", "formattedAddress", "alamat")
    location = item.get("location")
    if address is None and isinstance(location, dict):
        address = location.get("address") if isinstance(
            location.get("address"), str) else None
    return _candidate(
        text("name", "title", "businessName", "nama", "username"),
        phones, emails,
        text("website", "websiteUri", "url", "site"),
        address,
        text("city", "kota") or _job_text(job, "kota", limit=100),
        sosial)


def _apify_candidates(source: str, job: Row) -> list[Row]:
    """Run the configured Apify actor for this source, bounded in time."""
    entry = _credentials().get("apify")
    if not isinstance(entry, dict) or not isinstance(
            entry.get("secret"), str) or not entry["secret"]:
        raise RouteFail("apify_not_connected")
    actors = entry.get("actors") if isinstance(
        entry.get("actors"), dict) else {}
    actor = actors.get(source)
    if not isinstance(actor, str) or not re.fullmatch(
            r"[A-Za-z0-9][A-Za-z0-9._~-]{0,127}", actor):
        raise RouteFail("apify_actor_not_configured")
    headers = {"Authorization": "Bearer " + entry["secret"]}
    base = _api_bases()["apify"]
    poll_ms, timeout_ms = _apify_bounds()
    jumlah = job.get("jumlah")
    max_items = jumlah if _is_int(jumlah) and 1 <= jumlah <= 50 else 50
    run_input: Row = {"source": source, "maxItems": max_items}
    for key, job_key in (("keyword", "keyword"), ("kota", "kota"),
                         ("group", "group"), ("groupId", "group_id"),
                         ("url", "url")):
        value = _job_text(job, job_key, limit=300)
        if value:
            run_input[key] = value
    names = _job_usernames(job)
    if names:
        run_input["usernames"] = names
    timeout_s = max(30, timeout_ms // 1000)
    status, body = _api_call(
        "apify", "POST",
        base + "/v2/acts/" + _up.quote(actor, safe="~")
        + "/runs?timeout=" + str(timeout_s),
        headers=headers, body=run_input, timeout_s=30.0)
    if not 200 <= status < 300:
        raise RouteFail(_classify("apify", status, body))
    data = body.get("data") if isinstance(body.get("data"), dict) else {}
    run_id = data.get("id")
    if not isinstance(run_id, str) or not run_id:
        raise RouteFail("apify_bad_response")
    deadline = time.monotonic() + timeout_ms / 1000.0
    dataset_id = None
    while True:
        _check_claim()
        status, body = _api_call(
            "apify", "GET",
            base + "/v2/actor-runs/" + _up.quote(run_id, safe=""),
            headers=headers, timeout_s=30.0)
        if not 200 <= status < 300:
            raise RouteFail(_classify("apify", status, body))
        data = body.get("data") if isinstance(
            body.get("data"), dict) else {}
        run_status = data.get("status")
        if run_status == "SUCCEEDED":
            dataset_id = data.get("defaultDatasetId")
            break
        if run_status in ("FAILED", "ABORTED", "TIMED-OUT"):
            raise RouteFail("apify_run_failed")
        if time.monotonic() >= deadline:
            try:
                _api_call("apify", "POST",
                          base + "/v2/actor-runs/"
                          + _up.quote(run_id, safe="") + "/abort",
                          headers=headers, body={}, timeout_s=10.0)
            except RouteFail:
                pass
            raise RouteFail("apify_timeout")
        time.sleep(min(poll_ms / 1000.0,
                       max(0.05, deadline - time.monotonic())))
    if not isinstance(dataset_id, str) or not dataset_id:
        raise RouteFail("apify_bad_response")
    status, body = _api_call(
        "apify", "GET",
        base + "/v2/datasets/" + _up.quote(dataset_id, safe="")
        + "/items?clean=true&limit=" + str(_MAX_CANDIDATES),
        headers=headers, timeout_s=30.0)
    if not 200 <= status < 300:
        raise RouteFail(_classify("apify", status, body))
    items = body.get("items")
    if items is None and isinstance(body.get("data"), list):
        items = body["data"]
    if not isinstance(items, list):
        raise RouteFail("apify_bad_response")
    candidates = []
    for item in items[:_MAX_CANDIDATES]:
        mapped = _apify_item(item, source, job)
        if mapped is not None:
            candidates.append(mapped)
    return candidates


def _route_result(route: str, routes: list[Row], source: str | None,
                  stored: Row) -> Row:
    """Job result for an API or Apify route, same counts as direct."""
    settings = scrape_settings()
    return {"route": route, "routes": routes, "executed": True,
            "parsed": True, "mode": route, "network": True, "requests": 1,
            "fetched": 1, "bytes": 0, "httpStatus": 200, "host": None,
            "path": None, "leads": stored["inserted"], "sent": 0,
            "forceEnabled": settings["forceEnabled"],
            "intervalMode": None, "intervalMs": settings["intervalMs"],
            "intervalsUsed": [], "robotsChecked": 0,
            "robotsDisallowed": 0, "source": source,
            "found": stored["found"], "inserted": stored["inserted"],
            "duplicates": stored["duplicates"],
            "skippedHeld": stored["skippedHeld"],
            "skippedBlocked": stored["skippedBlocked"],
            "skippedOptout": stored["skippedOptout"],
            "failed": stored["failed"], "pages": 1, "pagesFailed": 0,
            "newLeads": stored["inserted"]}



def job_scrape(job: Row) -> Row:
    """Run one scrape job through official API, Apify, then direct.

    The official API runs when a credential is connected. Apify runs when
    a token and actor are configured. Direct fetches a public page only
    while force scrape is on. A direct job without a URL uses registered
    target websites. No website means scrape_no_target and zero network
    on the direct route.
    """
    source = job.get("source") or job.get("sumber")
    if not isinstance(source, str) or len(source) > 50:
        source = None
    group = job.get("group") or job.get("grup")
    if not isinstance(group, str) or len(group) > 120:
        group = None
    kategori = job.get("kategori")
    if not isinstance(kategori, str) or len(kategori) > 100:
        kategori = None
    # Route order is fixed. Official API first when connected, Apify second
    # when a token and actor exist, direct last under the force gate. Each
    # outcome is recorded. A failure reason never carries a secret or URL.
    routes: list[Row] = []
    if source is None:
        routes.append({"route": "official_api", "outcome": "unavailable",
                       "reason": "official_api_not_applicable"})
    else:
        try:
            candidates = _official_candidates(source, job)
            stored = _store_candidates(candidates, source, group, kategori)
            routes.append({"route": "official_api", "outcome": "chosen",
                           "reason": None})
            routes.append({"route": "apify", "outcome": "not_tried",
                           "reason": None})
            routes.append({"route": "direct", "outcome": "not_tried",
                           "reason": None})
            return _route_result("official_api", routes, source, stored)
        except RouteFail as exc:
            outcome = "unavailable" if exc.reason in (
                "official_api_not_available",
                "official_api_not_connected") else "failed"
            routes.append({"route": "official_api", "outcome": outcome,
                           "reason": exc.reason})
    if source is None:
        routes.append({"route": "apify", "outcome": "unavailable",
                       "reason": "apify_not_applicable"})
    else:
        try:
            candidates = _apify_candidates(source, job)
            stored = _store_candidates(candidates, source, group, kategori)
            routes.append({"route": "apify", "outcome": "chosen",
                           "reason": None})
            routes.append({"route": "direct", "outcome": "not_tried",
                           "reason": None})
            return _route_result("apify", routes, source, stored)
        except RouteFail as exc:
            outcome = "unavailable" if exc.reason in (
                "apify_not_connected",
                "apify_actor_not_configured") else "failed"
            routes.append({"route": "apify", "outcome": outcome,
                           "reason": exc.reason})
    routes.append({"route": "direct", "outcome": "chosen", "reason": None})
    fetcher = Fetcher(routes, "direct_parse")
    urls: list[str] = []
    url = job.get("url") or job.get("targetUrl") or job.get("website")
    if isinstance(url, str) and url.strip():
        urls = [url.strip()]
    elif source:
        rows = query(
            "SELECT DISTINCT website FROM leads WHERE sumber=$1 "
            "AND ($2::text IS NULL OR asal_grup=$2) "
            "AND btrim(coalesce(website,'')) <> '' AND NOT tertahan "
            "ORDER BY website LIMIT $3::int",
            [source, group, _MAX_PAGES_PER_JOB])
        urls = [r["website"] for r in rows
                if isinstance(r.get("website"), str)]
    if not urls:
        result = fetcher.snapshot()
        result.update({"executed": False, "mode": "direct_parse",
                       "source": source, "found": 0, "inserted": 0,
                       "duplicates": 0, "failed": 0,
                       "detail": {"missing": "url",
                                  "resolver": "registered_target"}})
        raise JobError("scrape_no_target", extra=result)
    totals = {"found": 0, "inserted": 0, "duplicates": 0, "skippedHeld": 0,
              "skippedBlocked": 0, "skippedOptout": 0, "failed": 0,
              "pages": 0, "pagesFailed": 0}
    for page_url in urls[:_MAX_PAGES_PER_JOB]:
        try:
            body, ctype, final_url = fetcher.fetch(page_url)
        except (ScrapePark, JobError) as exc:
            if len(urls) > 1 and isinstance(exc, JobError) and exc.code in (
                    "scrape_http_error", "scrape_fetch_failed",
                    "scrape_not_html", "scrape_response_too_large",
                    "scrape_robots_disallowed", "invalid_input"):
                totals["pagesFailed"] += 1
                totals["failed"] += 1
                continue
            merged = fetcher.snapshot()
            merged.update(totals)
            merged["source"] = source
            merged["leads"] = totals["inserted"]
            if isinstance(exc, ScrapePark):
                raise ScrapePark(exc.code, merged) from None
            detail = exc.extra.get("detail") if isinstance(exc.extra, dict) \
                else None
            if isinstance(exc.extra, dict):
                for key in ("retryAfterSeconds", "cooldownUntil",
                            "nextWindow"):
                    if key in exc.extra:
                        merged[key] = exc.extra[key]
            raise _fail(merged, exc.code,
                        detail if isinstance(detail, str) else None) from None
        if not _is_html(ctype, body):
            merged = fetcher.snapshot()
            merged.update(totals)
            merged["source"] = source
            raise _fail(merged, "scrape_not_html", ctype.split(";")[0]
                        or "unknown")
        fetcher.result["parsed"] = True
        totals["pages"] += 1
        candidates = extract_candidates(body, ctype, final_url)
        stored = _store_candidates(candidates, source, group, kategori)
        for key in totals:
            if key in stored:
                totals[key] += stored[key]
    result = fetcher.snapshot()
    result.update(totals)
    result["source"] = source
    result["leads"] = totals["inserted"]
    result["newLeads"] = totals["inserted"]
    return result


_ENRICH_COUNTS_SQL = (
    "SELECT count(*) FILTER (WHERE eligible) AS eligible_total, "
    "count(*) FILTER (WHERE tertahan AND NOT optout AND stage <> 'blokir') "
    "AS skipped_held, "
    "count(*) FILTER (WHERE stage = 'blokir' AND NOT optout) "
    "AS skipped_blocked, "
    "count(*) FILTER (WHERE optout) AS skipped_optout, "
    "count(*) FILTER (WHERE NOT eligible AND NOT tertahan AND NOT optout "
    "AND stage NOT IN ('blokir','tunda') AND NOT site) "
    "AS skipped_no_website FROM (SELECT "
    "coalesce(l.tertahan,false) AS tertahan, "
    "coalesce(s.kategori,'cold') AS stage, "
    + OPTOUT_SQL + " AS optout, "
    "(btrim(coalesce(l.website,'')) <> '') AS site, "
    "(NOT coalesce(l.tertahan,false) "
    "AND coalesce(s.kategori,'cold') IN ('cold','warm','hot') "
    "AND btrim(coalesce(l.website,'')) <> '' AND NOT " + OPTOUT_SQL
    + ") AS eligible "
    "FROM leads l LEFT JOIN lead_stages s ON s.lead_id=l.id WHERE_PLACEHOLDER) t")


def job_enrichment(job: Row) -> Row:
    """Fetch eligible lead websites and fill empty fields only.

    Held, blocked, Tunda, and opt out leads are skipped and counted and
    never fetched. Existing values are never overwritten. Force off
    parks the job before any network request.
    """
    preset = get_str(job, "preset", 100)
    batas = job.get("batas")
    if batas is None:
        batas = 50
    if not _is_int(batas) or not 1 <= batas <= 500:
        raise JobError("invalid_input")
    ids = job.get("lead_ids")
    if ids is not None:
        if not isinstance(ids, list) or len(ids) > 500:
            raise JobError("invalid_input")
        for x in ids:
            if not isinstance(x, str):
                raise JobError("invalid_input")
            try:
                uuid.UUID(x)
            except ValueError:
                raise JobError("invalid_input") from None
    where = "WHERE l.id = ANY($1::uuid[])" if ids else ""
    params: list[Any] = [ids] if ids else []
    rows = query(_ENRICH_COUNTS_SQL.replace("WHERE_PLACEHOLDER", where),
                 params)
    row = rows[0] if rows else {}
    total = int(row.get("eligible_total") or 0)
    routes = route_plan(None)[1]
    fetcher = Fetcher(routes, "enrichment")
    base = {"preset": preset, "batas": batas,
            "eligible": min(total, batas), "eligibleTotal": total,
            "skippedHeld": int(row.get("skipped_held") or 0),
            "skippedBlocked": int(row.get("skipped_blocked") or 0),
            "skippedOptout": int(row.get("skipped_optout") or 0),
            "skippedNoWebsite": int(row.get("skipped_no_website") or 0),
            "enriched": 0, "unchanged": 0, "failed": 0, "fieldsFilled": 0,
            "skippedRobots": 0}
    if total == 0:
        result = fetcher.snapshot()
        result.update(base)
        result["executed"] = False
        raise JobError("enrichment_no_website", extra=result)
    settings = scrape_settings()
    fetcher.result["forceEnabled"] = settings["forceEnabled"]
    if not (settings["forceEnabled"] and settings["forceConfirmed"]):
        result = fetcher.snapshot()
        result.update(base)
        raise ScrapePark("scrape_force_required", result)
    leads = query(
        "SELECT l.id::text AS id, l.nama, l.telepon, l.telepon_lain, "
        "l.email, l.website, l.alamat, l.kota, l.sosial, l.handle "
        "FROM leads l LEFT JOIN lead_stages s ON s.lead_id=l.id "
        + (where + " AND " if where else "WHERE ")
        + "NOT l.tertahan AND coalesce(s.kategori,'cold') "
        "IN ('cold','warm','hot') AND btrim(coalesce(l.website,'')) <> '' "
        "AND NOT " + OPTOUT_SQL + " ORDER BY l.id LIMIT $"
        + str(len(params) + 1) + "::int",
        params + [batas])
    for lead in leads:
        try:
            body, ctype, final_url = fetcher.fetch(lead["website"])
        except ScrapePark as exc:
            merged = fetcher.snapshot()
            merged.update(base)
            raise ScrapePark(exc.code, merged) from None
        except JobError as exc:
            if exc.code in ("scrape_rate_limited", "scrape_blocked",
                            "job_timeout", "job_claim_lost",
                            "scrape_linkedin_manual_only"):
                merged = fetcher.snapshot()
                merged.update(base)
                detail = exc.extra.get("detail") \
                    if isinstance(exc.extra, dict) else None
                if isinstance(exc.extra, dict):
                    for key in ("retryAfterSeconds", "cooldownUntil",
                                "nextWindow"):
                        if key in exc.extra:
                            merged[key] = exc.extra[key]
                raise _fail(merged, exc.code,
                            detail if isinstance(detail, str) else None) \
                    from None
            if exc.code == "scrape_robots_disallowed":
                base["skippedRobots"] += 1
            base["failed"] += 1
            continue
        if not _is_html(ctype, body):
            base["failed"] += 1
            continue
        fetcher.result["parsed"] = True
        candidates = extract_candidates(body, ctype, final_url)
        if not candidates:
            base["unchanged"] += 1
            continue
        cand = _candidate_row(candidates[0])
        for other in candidates[1:]:
            flat = _candidate_row(other)
            if flat["telepon"] and flat["telepon"] == lead.get("telepon"):
                cand = flat
                break
        fills = _enrich_lead(lead, cand)
        if fills:
            base["enriched"] += 1
            base["fieldsFilled"] += fills
        else:
            base["unchanged"] += 1
    result = fetcher.snapshot()
    result.update(base)
    result["leads"] = base["enriched"]
    return result


def _enrich_lead(lead: Row, cand: Row) -> int:
    """Fill empty fields of one lead. Return the number of fields filled."""
    def empty(v: Any) -> bool:
        return v is None or (isinstance(v, str) and not v.strip())

    telepon = cand["telepon"] if empty(lead.get("telepon")) else None
    telepon_lain = None
    if empty(lead.get("telepon_lain")):
        for phone in (cand["telepon"], cand["telepon_lain"]):
            if phone and phone != lead.get("telepon") and phone != telepon:
                telepon_lain = phone
                break
    email = cand["email"] if empty(lead.get("email")) else None
    alamat = cand["alamat"] if empty(lead.get("alamat")) else None
    kota = cand["kota"] if empty(lead.get("kota")) else None
    existing_sosial = lead.get("sosial") if isinstance(
        lead.get("sosial"), dict) else {}
    new_sosial = {k: v for k, v in (cand["sosial"] or {}).items()
                  if k not in existing_sosial}
    handle = cand["handle"] if empty(lead.get("handle")) else None
    fills = sum(1 for v in (telepon, telepon_lain, email, alamat, kota,
                            handle) if v) + len(new_sosial)
    if not fills:
        return 0
    updated = execute(
        "UPDATE leads SET "
        "telepon = CASE WHEN btrim(coalesce(telepon,''))='' AND $2::text "
        "IS NOT NULL THEN $2 ELSE telepon END, "
        "telepon_lain = CASE WHEN btrim(coalesce(telepon_lain,''))='' "
        "AND $3::text IS NOT NULL THEN $3 ELSE telepon_lain END, "
        "email = CASE WHEN btrim(coalesce(email,''))='' AND $4::text "
        "IS NOT NULL THEN $4 ELSE email END, "
        "alamat = CASE WHEN btrim(coalesce(alamat,''))='' AND $5::text "
        "IS NOT NULL THEN $5 ELSE alamat END, "
        "kota = CASE WHEN btrim(coalesce(kota,''))='' AND $6::text "
        "IS NOT NULL THEN $6 ELSE kota END, "
        "handle = CASE WHEN btrim(coalesce(handle,''))='' AND $7::text "
        "IS NOT NULL THEN $7 ELSE handle END, "
        "sosial = $8::jsonb || coalesce(sosial,'{}'::jsonb) "
        "WHERE id=$1::uuid AND NOT tertahan "
        "AND NOT EXISTS (SELECT 1 FROM lead_stages s WHERE s.lead_id=leads.id "
        "AND s.kategori IN ('blokir','tunda')) "
        "AND NOT EXISTS (SELECT 1 FROM messages o WHERE o.lead_id=leads.id "
        "AND o.arah='masuk' AND o.intent='berhenti') "
        "RETURNING id::text AS id",
        [lead["id"], telepon, telepon_lain, email, alamat, kota, handle,
         json.dumps(new_sosial)])
    return fills if updated else 0


def job_scrape_contract(job: Row) -> Row:
    """Return the scrape contract and route plan. No network, no force."""
    source = get_str(job, "source", 50)
    if source not in SUPPORTED_SOURCES:
        raise JobError("unknown_source")
    return {"source": source, "status": "contract-only",
            "supported": list(SUPPORTED_SOURCES), "network": False,
            "route": "direct", "routes": route_plan(source)[1],
            "executed": False, "parsed": False, "mode": "contract_only",
            "requests": 0, "fetched": 0, "leads": 0, "sent": 0}


_RELEASE_SET = ("SET status='antre', galat=NULL, dibuat=now(), progres="
                "(coalesce(progres,'{}'::jsonb)"
                "-'claim'-'heartbeat'-'nextWindow') "
                "|| jsonb_build_object('releasedFrom', galat) ")
_RELEASE_WHERE = "WHERE status='jeda' AND "
_RELEASE_RET = " RETURNING id::text AS id"


def release_parked_scrape() -> int:
    """Release parked scrape jobs whose blocker has cleared.

    Old verdict rows always release. They then run or park on force.
    Force rows, including the old consent reason, release only while
    force scrape is on. Cooldown rows release when their window is due.
    A manual pause has no reason code and is never released here.
    """
    a = execute(
        "UPDATE scrape_jobs " + _RELEASE_SET + _RELEASE_WHERE +
        "galat IN ('scrape_awaiting_verdict','enrichment_awaiting_verdict')"
        + _RELEASE_RET, [])
    b = execute(
        "UPDATE scrape_jobs " + _RELEASE_SET + _RELEASE_WHERE +
        "galat IN ('scrape_force_required','scrape_consent_required') "
        "AND EXISTS (SELECT 1 FROM scrape_consent WHERE id=1 "
        "AND force_enabled AND force_confirmed)" + _RELEASE_RET, [])
    c = execute(
        "UPDATE scrape_jobs " + _RELEASE_SET + _RELEASE_WHERE +
        "galat='scrape_host_cooldown' AND progres->>'nextWindow' ~ "
        "'^[0-9]{1,12}$' AND (progres->>'nextWindow')::bigint <= $1::bigint"
        + _RELEASE_RET, [int(now_epoch())])
    return len(a) + len(b) + len(c)


def job_whatsapp_dispatch(job: Row) -> Row:
    """Always refuse. The worker has no WhatsApp client."""
    STATE.add(refused=1)
    allow = (STATE.config or {}).get("whatsappDispatch", {}).get("allowlist", [])
    code = "dispatch_via_main_only" if allow else "dispatch_refused_empty_allowlist"
    raise JobError(code, 403, {"sent": False})


# ---------- Scheduled posting ----------
# One schedule publishes once to one group or feed target. Drafts never
# publish. Approval is explicit in Studio and never replaces the batch
# rule approval or the draft message approval. The posting window is
# 09.00 to 20.00 WIB, an extra window inside the batch active hours
# 08.00 to 21.00 WIB. It is not the batch guard read as it stands.
# Late means publish only when at most 60 minutes late and still inside
# the window, else terlewat for the owner. Retry parks are exempt from
# the 60 minute rule because the approved schedule is already running,
# but a retry outside the window still ends terlewat. Without platform
# credentials the channel is not connected and the schedule parks with
# no network. The mock is the only sender in this phase: a loopback
# POST with the schedule id as the idempotency key. The cap claim is
# the shared send gate, once per attempt, failed attempts included.

POSTING_CHANNELS = ("threads", "telegram", "whatsapp")
POSTING_RETRY_MINUTES = (5, 15, 60)


class PostingPark(Exception):
    """Park a posting job in jeda with an honest reason and wake time."""

    def __init__(self, code: str, extra: Row | None = None) -> None:
        super().__init__(code)
        self.code, self.extra = code, extra or {}


def posting_window(epoch: float) -> bool:
    """True inside 09.00 to 20.00 WIB."""
    hour = int(((epoch + WIB_OFFSET_SECONDS) % 86400) // 3600)
    return 9 <= hour < 20


def posting_wake(epoch: float, waktu: float) -> float:
    """Last useful wake: 60 minutes late or the 20.00 window end."""
    wib = waktu + WIB_OFFSET_SECONDS
    day_start = wib - (wib % 86400)
    window_end = day_start + 20 * 3600 - WIB_OFFSET_SECONDS
    return min(waktu + 3600 + 1, window_end + 1)


def posting_mock() -> Row | None:
    cfg = STATE.config if isinstance(STATE.config, dict) else {}
    posting = cfg.get("posting")
    if not isinstance(posting, dict):
        return None
    url = posting.get("postingMockUrl")
    if not isinstance(url, str) or not url:
        return None
    timeout = posting.get("mockTimeoutMs")
    return {"url": url,
            "timeoutMs": timeout if _is_int(timeout) else 10000}


def _posting_finish(jadwal_id: str, status: str, galat: str | None,
                    hasil: Row) -> None:
    execute("UPDATE jadwal_posting SET status=$2, galat=$3, "
            "hasil=coalesce(hasil,'{}'::jsonb) || $4::jsonb, diubah=now() "
            "WHERE id=$1::uuid", [jadwal_id, status, galat, json.dumps(hasil)])


def job_posting(job: Row) -> Row:
    """Publish one approved schedule once, or park or miss honestly."""
    jadwal_id = get_uuid(job, "jadwalId")
    rows = query("SELECT id::text AS id, channel, target, isi, media_nama, "
                 "extract(epoch FROM waktu_terbit)::double precision AS waktu, "
                 "status, percobaan, hasil FROM jadwal_posting "
                 "WHERE id=$1::uuid LIMIT 1", [jadwal_id])
    if not rows:
        raise JobError("posting_failed", 404, {"sent": False})
    row = rows[0]
    status = row.get("status")
    base = {"jadwalId": jadwal_id, "channel": row.get("channel"), "sent": False}
    if status in ("draf", "terbit", "gagal", "dibatalkan", "terlewat"):
        return {**base, "status": status, "noop": True}
    now = now_epoch()
    waktu = float(row.get("waktu") or 0)
    percobaan = int(row.get("percobaan") or 0)
    replay = status == "menerbitkan"
    if not replay and now < waktu:
        raise PostingPark("posting_outside_window",
                          {**base, "nextWindow": int(waktu)})
    late_seconds = now - waktu
    retrying = percobaan > 0 and not replay
    if not replay and not posting_window(now):
        _posting_finish(jadwal_id, "terlewat",
                        "Terlewat di luar jendela posting 09.00 sampai 20.00 WIB. "
                        "Menunggu keputusan owner.",
                        {"terlambatMenit": max(0, int(late_seconds // 60))})
        return {**base, "status": "terlewat"}
    if not replay and not retrying and late_seconds > 3600:
        _posting_finish(jadwal_id, "terlewat",
                        "Terlewat lebih dari 60 menit. Menunggu keputusan owner.",
                        {"terlambatMenit": int(late_seconds // 60)})
        return {**base, "status": "terlewat"}
    wake = int(posting_wake(now, waktu)) if not retrying else int(now + 3600)
    gate = send_gate_state(str(row.get("channel")), now)
    if gate["killSwitch"] and not replay:
        raise PostingPark("posting_kill_switch", {**base, "nextWindow": wake})
    mock = posting_mock()
    if mock is None:
        raise PostingPark("posting_not_connected", {**base, "nextWindow": wake})
    if not replay:
        flipped = execute(
            "UPDATE jadwal_posting SET status='menerbitkan', "
            "percobaan=percobaan+1, diubah=now() "
            "WHERE id=$1::uuid AND status='menunggu' "
            "RETURNING percobaan", [jadwal_id])
        if not flipped:
            return {**base, "status": "berubah", "noop": True}
        percobaan = int(flipped[0].get("percobaan") or percobaan + 1)
        if not claim_send(str(row.get("channel")), now):
            execute("UPDATE jadwal_posting SET status='menunggu', "
                    "percobaan=greatest(percobaan-1,0), diubah=now() "
                    "WHERE id=$1::uuid AND status='menerbitkan'", [jadwal_id])
            state = send_gate_state(str(row.get("channel")), now)
            code = "posting_kill_switch" if state["killSwitch"] else "posting_cap_reached"
            raise PostingPark(code, {**base, "nextWindow": wake,
                                     "cap": state["cap"], "used": state["used"]})
    # Send to the loopback mock only. No redirect follows. The schedule
    # id is the idempotency key, so a restart replay returns the same
    # post instead of publishing twice.
    body = json.dumps({
        "channel": row.get("channel"), "target": row.get("target"),
        "isi": row.get("isi"), "media": row.get("media_nama"),
        "idempotencyKey": jadwal_id}).encode()
    req = urllib.request.Request(
        mock["url"], data=body, method="POST",
        headers={"Content-Type": "application/json"})
    opener = urllib.request.build_opener(
        urllib.request.ProxyHandler({}), _NoRedirect())
    status_code = 0
    payload: Row = {}
    try:
        with opener.open(req, timeout=mock["timeoutMs"] / 1000.0) as resp:
            status_code = int(resp.status)
            payload = json.loads(resp.read(1_000_000) or b"{}")
    except urllib.error.HTTPError as exc:
        status_code = int(exc.code)
        try:
            payload = json.loads(exc.read(1_000_000) or b"{}")
        except (ValueError, OSError):
            payload = {}
    except (OSError, ValueError):
        status_code = 0
    if not isinstance(payload, dict):
        payload = {}
    if 200 <= status_code < 300 and payload.get("post_id"):
        hasil = {"post_id": str(payload.get("post_id"))[:200],
                 "url": str(payload.get("url") or "")[:500],
                 "terbitAt": now, "terlambat": late_seconds > 60,
                 "terlambatMenit": max(0, int(late_seconds // 60)),
                 "percobaan": percobaan, "mock": True}
        _posting_finish(jadwal_id, "terbit", None, hasil)
        return {**base, "status": "terbit", "sent": True, **hasil}
    transient = status_code == 0 or status_code == 429 or status_code >= 500
    plain = (f"Galat sementara dari pengirim tiruan (HTTP {status_code})."
             if transient else
             f"Ditolak pengirim tiruan (HTTP {status_code}).")
    if transient and percobaan <= len(POSTING_RETRY_MINUTES):
        wait_minutes = POSTING_RETRY_MINUTES[percobaan - 1]
        execute("UPDATE jadwal_posting SET status='menunggu', galat=$2, "
                "hasil=coalesce(hasil,'{}'::jsonb) || $3::jsonb, diubah=now() "
                "WHERE id=$1::uuid",
                [jadwal_id, plain,
                 json.dumps({"galatTerakhir": plain, "percobaan": percobaan})])
        raise PostingPark("posting_retry",
                          {**base, "nextWindow": int(now + wait_minutes * 60),
                           "percobaan": percobaan})
    _posting_finish(jadwal_id, "gagal",
                    plain + (" Batas coba ulang tercapai." if transient else ""),
                    {"galatTerakhir": plain, "percobaan": percobaan})
    raise JobError("posting_failed", 502, {**base, "percobaan": percobaan})



JOBS: dict[str, Callable[[Row], Row]] = {
    "segment": job_segment, "score-tag": job_score_tag, "draft-followup": job_draft_followup,
    "campaign-run": job_campaign_run, "campaign-batch": job_campaign_batch,
    "tunda-sweep": job_tunda_sweep, "import-csv": job_import_csv,
    "scrape-contract": job_scrape_contract, "whatsapp-dispatch": job_whatsapp_dispatch,
    "scrape": job_scrape, "enrichment": job_enrichment,
    "posting": job_posting,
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
# runner writes nothing over it. Scrape and enrichment run through the
# route plan. Direct scrape needs force scrape on and parks in jeda
# without it. Held and blocked leads are refused inside the draft
# handlers and skipped by enrichment.

RUNNER_DEFAULTS = {"pollMs": 500, "claimDelayMs": 2000, "maxPerCycle": 5,
                   "timeoutMs": 120000, "staleMs": 120000, "maxAttempts": 3}
QUEUE_KINDS = {"segment", "score-tag", "draft-followup", "campaign-run", "campaign-batch", "tunda-sweep",
               "import-csv", "scrape-contract", "whatsapp-dispatch",
               "scrape", "enrichment", "posting"}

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
    "progres=(coalesce(progres,'{}'::jsonb) || $5::jsonb) || "
    "jsonb_build_object('attempts', greatest("
    "coalesce((progres->>'attempts')::int,0) "
    "- CASE WHEN $3='jeda' THEN 1 ELSE 0 END, 0)) "
    "WHERE id=$1::uuid AND status='berjalan' AND progres->>'claim'=$2 "
    "RETURNING id::text AS id")
HEARTBEAT_SQL = (
    "UPDATE scrape_jobs SET progres=progres || "
    "jsonb_build_object('heartbeat',extract(epoch from now())) "
    "WHERE id=$1::uuid AND status='berjalan' AND progres->>'claim'=$2 "
    "RETURNING id::text AS id")
RECOVER_SQL = (
    "UPDATE scrape_jobs SET "
    "status=CASE WHEN coalesce((progres->>'interupsi')::int,0) + 1 < $1::int "
    "THEN 'antre' ELSE 'gagal' END, "
    "galat=CASE WHEN coalesce((progres->>'interupsi')::int,0) + 1 < $1::int "
    "THEN NULL ELSE 'worker_interrupted' END, "
    "selesai=CASE WHEN coalesce((progres->>'interupsi')::int,0) + 1 < $1::int "
    "THEN NULL ELSE now() END, pid=NULL, dibuat=now(), "
    "progres=(coalesce(progres,'{}'::jsonb) - 'claim') || jsonb_build_object("
    "'recovered',coalesce((progres->>'recovered')::int,0)+1,"
    "'interupsi',coalesce((progres->>'interupsi')::int,0)+1) "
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
    draft and no double lead. Interruptions count separately from claim
    attempts, and parking refunds the claim attempt, so a parked job
    never burns its attempts. At the interruption limit the job fails
    with worker_interrupted. No job hangs in berjalan forever.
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
    failures = 0
    while not stop.wait(2.0):
        try:
            rows = execute(HEARTBEAT_SQL, [job_id, claim])
        except (GatewayError, JobError) as exc:
            failures += 1
            _bump("heartbeatFailures")
            if failures == 1 or failures % 15 == 0:
                log(f"crm-worker heartbeat failed job={job_id} "
                    f"failures={failures} error={type(exc).__name__}")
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
        if kind not in QUEUE_KINDS or kind not in JOBS:
            raise JobError("unknown_job")
        job = dict(payload)
        job["kind"] = kind
        if not job.get("source") and isinstance(row.get("sumber"), str):
            job["source"] = row["sumber"]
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
        patch = {"result": result}
        if isinstance(result.get("network"), bool):
            patch["network"] = result["network"]
        if _finish(job_id, claim, "selesai", None, patch):
            _bump("done")
            STATE.add(done=1)
    except ScrapePark as park:
        extra = dict(park.extra)
        patch = {"result": {**extra, "sent": 0}}
        if isinstance(extra.get("network"), bool):
            patch["network"] = extra["network"]
        if _is_int(extra.get("nextWindow")):
            patch["nextWindow"] = extra["nextWindow"]
            patch["result"] = {k: v for k, v in patch["result"].items()
                               if k != "nextWindow"}
        if _finish(job_id, claim, "jeda", park.code, patch):
            _bump("paused")
    except PostingPark as park:
        patch = {"result": {**park.extra, "sent": park.extra.get("sent") is True}}
        if park.extra.get("nextWindow") is not None:
            patch["nextWindow"] = park.extra["nextWindow"]
        if _finish(job_id, claim, "jeda", park.code, patch):
            _bump("paused")
    except BatchPark as park:
        patch = {"result": {**park.extra, "sent": 0}}
        if park.extra.get("nextWindow") is not None:
            patch["nextWindow"] = park.extra["nextWindow"]
        if _finish(job_id, claim, "jeda", park.code, patch):
            _bump("paused")
    except JobError as exc:
        patch = {"result": {**exc.extra, "sent": 0}}
        if isinstance(exc.extra.get("network"), bool):
            patch["network"] = exc.extra["network"]
        if _finish(job_id, claim, "gagal", exc.code, patch):
            _bump("failed")
    except GatewayError:
        if _finish(job_id, claim, "gagal", "gateway_unavailable", {"result": {"sent": 0}}):
            _bump("failed")
    except Exception as exc:
        log(f"crm-worker job failed job={job_id} kind={kind} "
            f"error={type(exc).__name__}: {str(exc)[:300]}")
        if _finish(job_id, claim, "gagal", "internal_error", {"result": {"sent": 0}}):
            _bump("failed")
    finally:
        with STATE.lock:
            STATE.runner["running"] = None


def runner_loop(stop: threading.Event) -> None:
    """Claim and run queued jobs one by one, bounded per cycle."""
    cfg = runner_cfg()
    order = 0
    poll_failures = 0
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
            # Release parked scrape jobs whose blocker cleared. Old
            # verdict rows run again and park on consent when needed.
            release_parked_scrape()
            # Release parked batches whose blocker cleared. Quiet hours
            # release at the next window on the injected clock. A waiting
            # batch releases when the previous batch is done.
            execute("UPDATE scrape_jobs SET status='antre', galat=NULL, dibuat=now() "
                    "WHERE job_jenis='campaign-batch' AND status='jeda' "
                    "AND galat='batch_quiet_hours' "
                    "AND coalesce((progres->>'nextWindow')::double precision,0) <= $1::double precision",
                    [now_epoch()])
            execute("UPDATE scrape_jobs j SET status='gagal', "
                    "galat='batch_previous_failed', selesai=now() "
                    "WHERE j.job_jenis='campaign-batch' AND j.status='jeda' "
                    "AND j.galat='batch_waiting_previous' AND NOT EXISTS ("
                    "SELECT 1 FROM scrape_jobs p WHERE p.job_jenis='campaign-batch' "
                    "AND p.parameter->>'campaignId'=j.parameter->>'campaignId' "
                    "AND (p.parameter->>'batchNo')::int=(j.parameter->>'batchNo')::int-1 "
                    "AND p.status NOT IN ('gagal','dibatalkan'))", [])
            execute("UPDATE scrape_jobs SET status='antre', galat=NULL, dibuat=now() "
                    "WHERE job_jenis='campaign-batch' AND status='jeda' "
                    "AND galat='batch_global_kill_switch' AND EXISTS ("
                    "SELECT 1 FROM gerbang_kirim WHERE id=1 AND NOT kill_switch)", [])
            execute("UPDATE scrape_jobs j SET status='antre', galat=NULL, dibuat=now() "
                    "WHERE j.job_jenis='campaign-batch' AND j.status='jeda' "
                    "AND j.galat='batch_waiting_previous' AND EXISTS ("
                    "SELECT 1 FROM scrape_jobs p WHERE p.job_jenis='campaign-batch' "
                    "AND p.parameter->>'campaignId'=j.parameter->>'campaignId' "
                    "AND (p.parameter->>'batchNo')::int=(j.parameter->>'batchNo')::int-1 "
                    "AND p.status='selesai')", [])
            # Release parked posting jobs. Time parks release at their
            # wake time and re-evaluate, so a missed schedule becomes
            # terlewat instead of publishing late. Kill, cap, and
            # not-connected parks also release early when their blocker
            # clears. The handler decides again either way.
            execute("UPDATE scrape_jobs SET status='antre', galat=NULL, dibuat=now() "
                    "WHERE job_jenis='posting' AND status='jeda' "
                    "AND galat IN ('posting_outside_window','posting_retry',"
                    "'posting_kill_switch','posting_cap_reached',"
                    "'posting_not_connected') "
                    "AND coalesce((progres->>'nextWindow')::double precision,0) "
                    "<= $1::double precision", [now_epoch()])
            execute("UPDATE scrape_jobs SET status='antre', galat=NULL, dibuat=now() "
                    "WHERE job_jenis='posting' AND status='jeda' "
                    "AND galat='posting_kill_switch' AND EXISTS ("
                    "SELECT 1 FROM gerbang_kirim WHERE id=1 AND NOT kill_switch)", [])
            for channel in POSTING_CHANNELS:
                gate = send_gate_state(channel, now_epoch())
                if not gate["killSwitch"] and gate["used"] < gate["cap"]:
                    execute("UPDATE scrape_jobs j SET status='antre', galat=NULL, "
                            "dibuat=now() WHERE j.job_jenis='posting' "
                            "AND j.status='jeda' AND j.galat='posting_cap_reached' "
                            "AND EXISTS (SELECT 1 FROM jadwal_posting p "
                            "WHERE p.id=(j.parameter->>'jadwalId')::uuid "
                            "AND p.channel=$1)", [channel])
            if posting_mock() is not None:
                execute("UPDATE scrape_jobs SET status='antre', galat=NULL, dibuat=now() "
                        "WHERE job_jenis='posting' AND status='jeda' "
                        "AND galat='posting_not_connected'", [])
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
            poll_failures = 0
            with STATE.lock:
                STATE.runner["maxCycle"] = max(int(STATE.runner["maxCycle"]), claimed)
                STATE.runner["pollFailures"] = 0
                STATE.runner["health"] = "ok"
                STATE.runner["backoffMs"] = 0
            if claimed == 0:
                stop.wait(cfg["pollMs"] / 1000.0)
        except Exception as exc:
            # Bounded staged backoff. The health state stays visible in
            # the job status instead of a silent tight retry loop.
            poll_failures += 1
            stage = 1 if poll_failures <= 2 else 3 if poll_failures <= 5 \
                else 6 if poll_failures <= 10 else 12
            backoff_ms = min(cfg["pollMs"] * stage, 60000)
            with STATE.lock:
                STATE.runner["pollFailures"] = poll_failures
                STATE.runner["health"] = ("degraded" if poll_failures < 11
                                           else "down")
                STATE.runner["backoffMs"] = backoff_ms
            if poll_failures in (1, 3, 6, 11) or poll_failures % 10 == 0:
                log(f"crm-worker runner poll failed failures={poll_failures} "
                    f"backoffMs={backoff_ms} error={type(exc).__name__}: "
                    f"{str(exc)[:200]}")
            stop.wait(backoff_ms / 1000.0)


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
        """Serve POST /jobs and POST /scrape-credentials."""
        if not self._guard():
            return
        if self.path == "/scrape-credentials":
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
                payload = json.loads(self.rfile.read(length))
            except ValueError:
                payload = None
            creds = payload.get("credentials") if isinstance(
                payload, dict) else None
            if not isinstance(creds, dict) or STATE.config is None:
                self._send(400, {"ok": False, "error": "invalid_body"})
                return
            probe = dict(STATE.config)
            probe["scrapeCredentials"] = creds
            try:
                parse_config(json.dumps(probe))
            except ValueError:
                self._send(400, {"ok": False, "error": "invalid_body"})
                return
            with STATE.lock:
                if STATE.config is not None:
                    STATE.config["scrapeCredentials"] = creds
            self._send(200, {"ok": True})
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
        except Exception as exc:
            log(f"crm-worker request failed kind={job.get('kind')} "
                f"error={type(exc).__name__}: {str(exc)[:300]}")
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
