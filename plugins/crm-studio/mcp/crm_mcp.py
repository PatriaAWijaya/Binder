"""BINDER CRM Studio MCP sidecar (bundled).

This process hosts six MCP plugins with 39 tools in total:
crm-scrape, crm-segment, crm-followup, crm-channels, crm-memory
and crm-dashboard.

Rules of this runtime:
- The database is reached only through gateway v1 on loopback.
- Outbound scrape runs in the worker only, through the route plan.
- Direct scrape needs force scrape turned on by the user in the app.
- There is no channel dispatch; send tools only produce dry runs.
- A licence gate is checked on every tools/call.
"""

import csv
import hmac
import io
import json
import os
import re
import signal
import sys
import threading
import time
import urllib.request
import uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any, Callable

MAX_BODY = 256 * 1024
MAX_CSV_BYTES = 200000
MAX_CSV_ROWS = 500
PROTOCOL_VERSION = "2025-03-26"

PLUGIN_TOOLS = {
    "crm-scrape": [
        "scrape_maps", "import_csv", "list_leads", "export_leads",
        "scrape_start", "scrape_status", "scrape_pause", "scrape_resume",
        "scrape_cancel", "scrape_validate", "scrape_pemakaian",
        "scrape_social", "scrape_wa_group", "scrape_fb_group",
        "scrape_telegram_group", "enrichment_start", "enrichment_preview",
        "enrichment_cancel", "enrichment_preset", "flow_daftar",
        "flow_pasang", "flow_simpan", "mutu_sumber",
    ],
    "crm-segment": ["segment_leads", "tag_lead", "score_lead"],
    "crm-followup": ["draft_followup", "advance_stage", "summarize_thread"],
    "crm-channels": ["send_whatsapp", "send_telegram", "send_messenger", "inbox"],
    "crm-memory": ["log_reply", "get_lead_history"],
    "crm-dashboard": [
        "start_campaign", "pause_campaign", "stop_campaign", "campaign_stats",
    ],
}


# ---------------------------------------------------------------------------
# Tool definitions
# ---------------------------------------------------------------------------

def _str() -> dict:
    return {"type": "string"}


def _int() -> dict:
    return {"type": "integer"}


def _bool() -> dict:
    return {"type": "boolean"}


def _arr() -> dict:
    return {"type": "array", "items": {"type": "string"}}


def _obj() -> dict:
    return {"type": "object"}


def _enum(*values: str) -> dict:
    return {"type": "string", "enum": list(values)}


_DEFS: dict = {}


def _d(name: str, description: str, props: dict = None, required: list = None) -> None:
    # Register one tool: description plus a JSON schema for its input.
    _DEFS[name] = (
        description,
        {
            "type": "object",
            "properties": props or {},
            "required": required or [],
        },
    )


# crm-scrape
_d("scrape_maps",
   "Maps scrape contract only; no outbound network in the bundled runtime.",
   {"keyword": _str(), "kota": _str(), "maks": _int(), "depth": _int(), "geo": _str()},
   ["keyword", "kota"])
_d("import_csv",
   "Import leads from CSV text or a local file path into the database.",
   {"csv_text": _str(), "sumber": _str(), "path": _str()})
_d("list_leads",
   "List stored leads with optional city, category and source filters.",
   {"kota": _str(), "kategori": _str(), "sumber": _str(), "batas": _int()})
_d("export_leads",
   "Export stored leads as CSV, optionally filtered by segment or category.",
   {"segment": _str(), "kategori": _str()})
_d("scrape_start",
   "Scrape job contract only; no outbound network in the bundled runtime.",
   {"sumber": _enum("maps", "instagram", "threads", "tiktok", "wa_group", "fb_group", "tg_group"),
    "keyword": _str(), "kota": _str(), "jumlah": _int(), "akun_operator": _str(),
    "group_id": _str(), "usernames": _arr()},
   ["sumber"])
_d("scrape_status", "Read the status of a scrape job.", {"job_id": _str()}, ["job_id"])
_d("scrape_pause", "Pause a scrape job.", {"job_id": _str()}, ["job_id"])
_d("scrape_resume", "Resume a paused scrape job.", {"job_id": _str()}, ["job_id"])
_d("scrape_cancel", "Cancel a scrape job.", {"job_id": _str()}, ["job_id"])
_d("scrape_validate", "Validate the stored results of a scrape job.", {"job_id": _str()}, ["job_id"])
_d("scrape_pemakaian", "Read the usage counters of a scrape job.", {"job_id": _str()}, ["job_id"])
_d("scrape_social",
   "Social scrape contract only; no outbound network in the bundled runtime.",
   {"platform": _enum("instagram", "threads", "tiktok"), "keyword": _str(), "kota": _str(),
    "jumlah": _int(), "akun_operator": _str(), "usernames": _arr()},
   ["platform"])
_d("scrape_wa_group",
   "WhatsApp group scrape contract only; no outbound network in the bundled runtime.",
   {"group_id": _str(), "jumlah": _int()}, ["group_id"])
_d("scrape_fb_group",
   "Facebook group scrape contract only; no outbound network in the bundled runtime.",
   {"group_id": _str(), "jumlah": _int()}, ["group_id"])
_d("scrape_telegram_group",
   "Telegram group scrape contract only; no outbound network in the bundled runtime.",
   {"group_id": _str(), "jumlah": _int()}, ["group_id"])
_d("enrichment_start",
   "Start an enrichment job for stored leads using a preset.",
   {"preset": _str(), "sumber": _str(), "lead_ids": _arr(), "batas": _int()}, ["preset"])
_d("enrichment_preview",
   "Preview which leads an enrichment preset would touch, without changes.",
   {"preset": _str(), "sumber": _str(), "lead_ids": _arr(), "batas": _int()}, ["preset"])
_d("enrichment_cancel", "Cancel an enrichment job.", {"job_id": _str()}, ["job_id"])
_d("enrichment_preset",
   "List or save enrichment presets.",
   {"aksi": _enum("daftar", "simpan"), "nama": _str(), "langkah": _arr()})
_d("flow_daftar", "List the saved scrape flows.")
_d("flow_pasang", "Load a saved scrape flow by name.", {"nama": _str()}, ["nama"])
_d("flow_simpan",
   "Save a scrape flow with its parameters.",
   {"nama": _str(), "sumber": _str(), "parameter": _obj(), "deskripsi": _str(),
    "preset_enrichment": _str()},
   ["nama", "sumber"])
_d("mutu_sumber", "Report data quality per lead source.", {"sumber": _str(), "mode": _str()})

# crm-segment
_d("segment_leads", "Group stored leads into segments by score.")
_d("tag_lead", "Add tags to a lead.", {"lead_id": _str(), "tags": _arr()}, ["lead_id", "tags"])
_d("score_lead", "Compute and store the score of a lead.", {"lead_id": _str()}, ["lead_id"])

# crm-followup
_d("draft_followup",
   "Write a follow-up draft for a lead; stops at draft and never sends.",
   {"lead_id": _str(), "provider": _enum("template", "ollama")}, ["lead_id"])
_d("advance_stage",
   "Move a lead to the next pipeline stage after a reply or a timeout.",
   {"lead_id": _str(), "trigger": _enum("reply", "timeout"), "intent": _str(),
    "campaign_id": _str(), "cta": _str(), "alasan": _str()},
   ["lead_id", "trigger"])
_d("summarize_thread", "Summarize the message thread of a lead.", {"lead_id": _str()}, ["lead_id"])

# crm-channels
_send_props = {"lead_id": _str(), "isi": _str(), "campaign_id": _str(), "dry_run": _bool()}
_d("send_whatsapp",
   "WhatsApp send; dry run is the default, real dispatch stays locked in the main process.",
   dict(_send_props), ["lead_id", "isi"])
_d("send_telegram",
   "Telegram send; dry run is the default, real dispatch stays locked in the main process.",
   dict(_send_props), ["lead_id", "isi"])
_d("send_messenger",
   "Messenger send; dry run is the default, real dispatch stays locked in the main process.",
   dict(_send_props), ["lead_id", "isi"])
_d("inbox", "Read recent incoming replies.", {"limit": _int()})

# crm-memory
_d("log_reply",
   "Record a reply from a lead in the thread history.",
   {"lead_id": _str(), "isi": _str(), "channel": _str()}, ["lead_id", "isi"])
_d("get_lead_history", "Read the full history of a lead.", {"lead_id": _str()}, ["lead_id"])

# crm-dashboard
_d("start_campaign",
   "Start a campaign; dry run makes drafts only, so sent is 0.",
   {"campaign_id": _str(), "mode": _enum("dry-run", "send")}, ["campaign_id"])
_d("pause_campaign", "Pause a running campaign.", {"campaign_id": _str()}, ["campaign_id"])
_d("stop_campaign", "Stop a campaign.", {"campaign_id": _str()}, ["campaign_id"])
_d("campaign_stats", "Read campaign counters.", {"campaign_id": _str()})

# Build the public list in PLUGIN_TOOLS order, grouped by plugin.
TOOLS = [
    {"name": _n, "description": _DEFS[_n][0], "inputSchema": _DEFS[_n][1]}
    for _names in PLUGIN_TOOLS.values()
    for _n in _names
]
assert len(TOOLS) == 39 and len(_DEFS) == 39


# ---------------------------------------------------------------------------
# Errors and shared state
# ---------------------------------------------------------------------------

class ToolError(Exception):
    def __init__(self, code: str, message: str):
        super().__init__(message)
        self.code = code
        self.message = message


class GatewayError(Exception):
    pass


class State:
    def __init__(self) -> None:
        self.lock = threading.Lock()
        self.port = 0
        self.config = None
        self.gateway = False
        self.done = 0
        self.refused = 0

    def add(self, done: int = 0, refused: int = 0) -> None:
        with self.lock:
            self.done += done
            self.refused += refused

    def set_gateway(self, ok: bool) -> None:
        with self.lock:
            self.gateway = bool(ok)

    def health(self) -> dict:
        with self.lock:
            config = self.config
            return {
                "ok": True,
                "service": "crm-mcp" if config else "starting",
                "gateway": "connected" if self.gateway else "waiting",
                "runtime": config.get("runtimeLabel") if config else None,
                "python": sys.version.split()[0],
                "plugins": [
                    {"id": pid, "toolCount": len(names)}
                    for pid, names in PLUGIN_TOOLS.items()
                ],
                "toolsTotal": 39,
                "calls": {"done": self.done, "refused": self.refused},
            }


STATE = State()


def log(message: str) -> None:
    print(message, flush=True)


def fail(message: str, code: int = 1) -> None:
    # Write the error to stderr and stop the process.
    print(message, file=sys.stderr, flush=True)
    sys.exit(code)


# ---------------------------------------------------------------------------
# Config
# ---------------------------------------------------------------------------

def _is_int(value: Any) -> bool:
    # bool is a subclass of int, so it must be excluded explicitly.
    return isinstance(value, int) and not isinstance(value, bool)


def _is_token(value: Any) -> bool:
    return isinstance(value, str) and 1 <= len(value) <= 512


def parse_config(line: str) -> dict:
    try:
        data = json.loads(line)
    except (TypeError, ValueError):
        raise ValueError("config is not valid JSON")
    if not isinstance(data, dict):
        raise ValueError("config must be an object")
    if data.get("role") != "crm-mcp":
        raise ValueError("config role must be crm-mcp")
    port = data.get("gatewayPort")
    if not _is_int(port) or not 1 <= port <= 65535:
        raise ValueError("gatewayPort must be an integer in 1..65535")
    if not _is_token(data.get("gatewayToken")):
        raise ValueError("gatewayToken must be a string of 1..512 chars")
    if not _is_token(data.get("controlToken")):
        raise ValueError("controlToken must be a string of 1..512 chars")
    if data.get("runtimeLabel") not in ("bundled", "development"):
        raise ValueError("runtimeLabel must be bundled or development")
    licence = data.get("licence")
    if not isinstance(licence, dict):
        raise ValueError("licence must be an object")
    if not isinstance(licence.get("allowed"), bool):
        raise ValueError("licence.allowed must be a boolean")
    expires = licence.get("expiresAtEpoch")
    if expires is not None and not _is_int(expires):
        raise ValueError("licence.expiresAtEpoch must be an integer or null")
    dispatch = data.get("dispatch")
    if not isinstance(dispatch, dict):
        raise ValueError("dispatch must be an object")
    if dispatch.get("mode") != "test":
        raise ValueError("dispatch.mode must be test")
    allowlist = dispatch.get("allowlist")
    if not isinstance(allowlist, list) or not all(isinstance(x, str) for x in allowlist):
        raise ValueError("dispatch.allowlist must be a list of strings")
    return {
        "role": "crm-mcp",
        "gatewayPort": port,
        "gatewayToken": data["gatewayToken"],
        "controlToken": data["controlToken"],
        "runtimeLabel": data["runtimeLabel"],
        "licence": {"allowed": licence["allowed"], "expiresAtEpoch": expires},
        "dispatch": {"mode": "test", "allowlist": list(allowlist)},
    }


def read_config(ready: threading.Event) -> None:
    # Read the first stdin line. Config stays None if it is bad or missing.
    try:
        line = sys.stdin.readline(65536)
        if len(line) >= 65536 and not line.endswith("\n"):
            raise ValueError("config line is too long")
        config = parse_config(line)
        with STATE.lock:
            STATE.config = config
    except (ValueError, OSError):
        with STATE.lock:
            STATE.config = None
    finally:
        ready.set()


def licence_ok() -> bool:
    config = STATE.config
    if not config:
        return False
    licence = config.get("licence") or {}
    if licence.get("allowed") is not True:
        return False
    expires = licence.get("expiresAtEpoch")
    return expires is None or expires > time.time()


# ---------------------------------------------------------------------------
# Gateway client
# ---------------------------------------------------------------------------

def gateway_call(kind: str, sql: str = None, params: list = None,
                 statements: list = None) -> list:
    config = STATE.config
    if not config:
        raise GatewayError("gateway is not configured")
    body = json.dumps({
        "version": 1,
        "kind": kind,
        "sql": sql,
        "params": params or [],
        "statements": statements or [],
    }).encode("utf-8")
    request = urllib.request.Request(
        "http://127.0.0.1:%d/v1/database" % config["gatewayPort"],
        data=body,
        method="POST",
        headers={
            "Authorization": "Bearer " + config["gatewayToken"],
            "Content-Type": "application/json",
        },
    )
    # An empty ProxyHandler makes sure no proxy is ever used.
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    try:
        with opener.open(request, timeout=10) as response:
            raw = response.read(8_000_000)
        data = json.loads(raw.decode("utf-8"))
    except Exception as exc:
        raise GatewayError("gateway request failed") from exc
    if not isinstance(data, dict) or data.get("ok") is not True:
        raise GatewayError("gateway refused the request")
    result = data.get("result")
    if isinstance(result, list):
        # Transaction result carries no rows.
        return []
    if isinstance(result, dict):
        rows = result.get("rows")
        if isinstance(rows, list) and all(isinstance(r, dict) for r in rows):
            return rows
    raise GatewayError("gateway returned an unexpected result")


def query(sql: str, params: list = None) -> list:
    return gateway_call("query", sql, params)


def execute(sql: str, params: list = None) -> list:
    return gateway_call("execute", sql, params)


# ---------------------------------------------------------------------------
# Validation helpers
# ---------------------------------------------------------------------------

def get_str(args: dict, key: str, max_len: int, required: bool = True) -> Any:
    value = args.get(key)
    if value is None:
        if required:
            raise ToolError("invalid_input", "%s is required" % key)
        return None
    if not isinstance(value, str):
        raise ToolError("invalid_input", "%s must be a string" % key)
    value = value.strip()
    if not value:
        if required:
            raise ToolError("invalid_input", "%s must not be empty" % key)
        return None
    if len(value) > max_len:
        raise ToolError("invalid_input", "%s is longer than %d chars" % (key, max_len))
    return value


def get_uuid(args: dict, key: str, required: bool = True) -> Any:
    value = get_str(args, key, 36, required)
    if value is None:
        return None
    try:
        return str(uuid.UUID(value))
    except ValueError:
        raise ToolError("invalid_input", "%s must be a valid uuid" % key)


def get_int(args: dict, key: str, default: int, lo: int, hi: int) -> int:
    value = args.get(key)
    if value is None:
        return default
    if not _is_int(value):
        raise ToolError("invalid_input", "%s must be an integer" % key)
    if value < lo or value > hi:
        raise ToolError("invalid_input", "%s must be between %d and %d" % (key, lo, hi))
    return value


def get_bool(args: dict, key: str, default: bool) -> bool:
    value = args.get(key)
    if value is None:
        return default
    if not isinstance(value, bool):
        raise ToolError("invalid_input", "%s must be a boolean" % key)
    return value


def lead_or_error(lead_id: str) -> dict:
    rows = query(
        "SELECT l.id::text AS id, l.nama, l.telepon, l.email, l.website, "
        "l.kota, l.kategori, l.sumber, l.rating, l.jumlah_ulasan, l.skor, "
        "l.tertahan AS tertahan, ls.kategori AS stage, "
        "EXISTS (SELECT 1 FROM messages o WHERE o.lead_id = l.id "
        "AND o.arah = 'masuk' AND o.intent = 'berhenti') AS optout "
        "FROM leads l LEFT JOIN lead_stages ls ON ls.lead_id = l.id "
        "WHERE l.id = $1::uuid LIMIT 1",
        [lead_id],
    )
    if not rows:
        raise ToolError("lead_not_found", "lead not found")
    return rows[0]


def _num(value: Any) -> float:
    # Safe numeric conversion: bad or missing values count as 0.
    if value is None or isinstance(value, bool):
        return 0.0
    try:
        number = float(value)
    except (TypeError, ValueError):
        return 0.0
    if number != number or number in (float("inf"), float("-inf")):
        return 0.0
    return number


def score_row(row: dict) -> int:
    score = 0
    phone = re.sub(r"\D", "", str(row.get("telepon") or ""))
    if phone.startswith("62") and len(phone) >= 10:
        score += 30
    if "@" in str(row.get("email") or ""):
        score += 20
    if str(row.get("website") or "").strip():
        score += 15
    rating = _num(row.get("rating"))
    if rating >= 4.5:
        score += 20
    elif rating >= 4.0:
        score += 12
    elif rating > 0:
        score += 5
    reviews = _num(row.get("jumlah_ulasan"))
    if reviews >= 100:
        score += 15
    elif reviews >= 20:
        score += 8
    elif reviews > 0:
        score += 3
    return score# Scrape and segment tool handlers (part 2)

# CSV caps stay as part 1 defines them (200000 bytes, 500 rows).
MAX_FIELD_LEN = 500
SCRAPE_SOURCES = ("maps", "instagram", "threads", "tiktok", "wa_group", "fb_group", "tg_group")


# ---------- small private helpers ----------

def _num_or_none(value):
    # Numeric columns may arrive as strings; convert to float or None.
    if value is None or value == "":
        return None
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def _json_value(value, default):
    # jsonb may arrive parsed or as text.
    if value is None:
        return default
    if isinstance(value, str):
        try:
            return json.loads(value)
        except ValueError:
            return default
    return value


def _lead_out(r):
    # Make a lead row JSON-safe.
    out = dict(r)
    for k in ("rating", "skor"):
        if k in out:
            out[k] = _num(out[k])
    if "jumlah_ulasan" in out and out["jumlah_ulasan"] is not None:
        try:
            out["jumlah_ulasan"] = int(out["jumlah_ulasan"])
        except (TypeError, ValueError):
            out["jumlah_ulasan"] = None
    return out


def _opt_str(args, key, max_len):
    value = get_str(args, key, max_len, required=False)
    return value if value else None


# ---------- job helpers ----------

def contract_only(tool):
    raise ToolError(
        "contract_only_no_network",
        tool + ": the bundled runtime makes no outbound scrape request. "
        "Use import_csv with synthetic or exported CSV text.",
    )


def job_or_error(job_id):
    rows = query(
        "SELECT id::text AS id, sumber, mode, job_jenis, status, parameter, progres, "
        "pemakaian_terukur, biaya_usd, biaya_per_kontak, hasil, galat, dibuat::text AS dibuat "
        "FROM scrape_jobs WHERE id=$1::uuid",
        [job_id],
    )
    if not rows:
        raise ToolError("job_not_found", "Job not found")
    return rows[0]


def job_view(row):
    return {
        "job_id": row.get("id"),
        "sumber": row.get("sumber"),
        "mode": row.get("mode"),
        "job_jenis": row.get("job_jenis"),
        "status": row.get("status"),
        "parameter": _json_value(row.get("parameter"), {}),
        "progres": _json_value(row.get("progres"), {}),
        "pemakaian_terukur": int(_num_or_none(row.get("pemakaian_terukur")) or 0),
        "biaya_usd": float(_num_or_none(row.get("biaya_usd")) or 0.0),
        "biaya_per_kontak": float(_num_or_none(row.get("biaya_per_kontak")) or 0.0),
        "galat": row.get("galat"),
        "dibuat": row.get("dibuat"),
    }


def insert_job(job_jenis, sumber, mode, parameter):
    rows = query(
        "INSERT INTO scrape_jobs(job_jenis, sumber, mode, parameter, status) "
        "VALUES ($1, $2, $3, $4::jsonb, 'antre') RETURNING id::text AS id",
        [job_jenis, sumber, mode, json.dumps(parameter)],
    )
    return rows[0]["id"]


def _transition(args, from_states, to_state, err_code, err_msg):
    # Move a job to a new status only if it is in an allowed state.
    # The move is idempotent: a job already in the target state is a success,
    # so a pause that races the runner parking a scrape job still answers jeda.
    # The reason code clears on every manual move. The runner sets it again
    # when the job ends.
    job_id = get_uuid(args, "job_id")
    marks = ",".join("$%d" % (i + 3) for i in range(len(from_states)))
    rows = query(
        "UPDATE scrape_jobs SET status=$2, galat=NULL WHERE id=$1::uuid AND status IN (" + marks + ") "
        "RETURNING id::text AS id",
        [job_id, to_state] + list(from_states),
    )
    if not rows:
        current = job_or_error(job_id)
        if current.get("status") == to_state:
            return {"job_id": job_id, "status": to_state}
        raise ToolError(err_code, err_msg)
    return {"job_id": job_id, "status": to_state}


# ---------- scrape handlers ----------

def tool_scrape_maps(args):
    contract_only("scrape_maps")


def tool_scrape_social(args):
    contract_only("scrape_social")


def tool_scrape_wa_group(args):
    contract_only("scrape_wa_group")


def tool_scrape_fb_group(args):
    contract_only("scrape_fb_group")


def tool_scrape_telegram_group(args):
    contract_only("scrape_telegram_group")


def tool_import_csv(args):
    import csv
    import io

    csv_text = get_str(args, "csv_text", MAX_CSV_BYTES, required=False)
    if not csv_text:
        if args.get("path"):
            raise ToolError("path_not_supported", "Bundled runtime reads no file path, pass csv_text")
        raise ToolError("invalid_input", "csv_text is required")
    sumber = get_str(args, "sumber", 50, required=False) or "csv"

    reader = csv.DictReader(io.StringIO(csv_text))
    if reader.fieldnames:
        reader.fieldnames = [(h or "").strip().lower() for h in reader.fieldnames]
    inserted = skipped = invalid = 0
    count = 0
    for row in reader:
        count += 1
        if count > MAX_CSV_ROWS:
            raise ToolError("too_many", "CSV has more than %d rows" % MAX_CSV_ROWS)
        vals = {}
        bad = False
        for key in ("nama", "telepon", "email", "website", "kota", "kategori"):
            v = (row.get(key) or "").strip()
            if len(v) > MAX_FIELD_LEN:
                bad = True
            vals[key] = v or None
        if bad or not vals["nama"]:
            invalid += 1
            continue
        res = query(
            "INSERT INTO leads(nama, telepon, email, website, kota, kategori, sumber) "
            "VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (telepon, sumber) DO NOTHING "
            "RETURNING id::text AS id",
            [vals["nama"], vals["telepon"], vals["email"], vals["website"],
             vals["kota"], vals["kategori"], sumber],
        )
        if not res:
            skipped += 1
            continue
        inserted += 1
        execute(
            "INSERT INTO lead_stages(lead_id, kategori) VALUES ($1::uuid, 'cold') "
            "ON CONFLICT DO NOTHING",
            [res[0]["id"]],
        )
    return {"inserted": inserted, "skipped": skipped, "invalid": invalid, "network": False}


def tool_list_leads(args):
    batas = get_int(args, "batas", 50, 1, 500)
    where, params = [], []
    for key in ("kota", "kategori", "sumber"):
        v = _opt_str(args, key, 200)
        if v is not None:
            params.append(v)
            where.append("l.%s=$%d" % (key, len(params)))
    params.append(batas)
    sql = (
        "SELECT l.id::text AS id, l.nama, l.telepon, l.email, l.website, l.kota, l.kategori, "
        "l.sumber, l.rating, l.jumlah_ulasan, l.skor, ls.kategori AS stage "
        "FROM leads l LEFT JOIN lead_stages ls ON ls.lead_id=l.id "
        + ("WHERE " + " AND ".join(where) + " " if where else "")
        + "ORDER BY l.nama LIMIT $%d" % len(params)
    )
    leads = [_lead_out(r) for r in query(sql, params)]
    return {"leads": leads, "count": len(leads)}


def tool_export_leads(args):
    segment = _opt_str(args, "segment", 200)
    kategori = _opt_str(args, "kategori", 50)
    joins, where, params = "", [], []
    if segment is not None:
        params.append(segment)
        joins = (
            "JOIN lead_segments lsg ON lsg.lead_id=l.id "
            "JOIN segments s ON s.id=lsg.segment_id "
        )
        where.append("s.nama=$%d" % len(params))
    if kategori is not None:
        params.append(kategori)
        where.append("ls.kategori=$%d" % len(params))
    sql = (
        "SELECT l.id::text AS id, l.nama, l.telepon, l.email, l.website, l.kota, l.alamat, "
        "l.kategori, l.sumber, l.rating, l.jumlah_ulasan, l.skor, ls.kategori AS stage "
        "FROM leads l LEFT JOIN lead_stages ls ON ls.lead_id=l.id " + joins
        + ("WHERE " + " AND ".join(where) + " " if where else "")
        + "ORDER BY l.nama LIMIT 500"
    )
    rows = [_lead_out(r) for r in query(sql, params)]
    return {"baris": rows, "count": len(rows)}


def tool_scrape_start(args):
    sumber = get_str(args, "sumber", 50)
    if sumber not in SCRAPE_SOURCES:
        raise ToolError("invalid_input", "sumber must be one of: " + ", ".join(SCRAPE_SOURCES))
    parameter = {"jumlah": get_int(args, "jumlah", 10, 1, 500)}
    for key in ("keyword", "kota", "group_id"):
        v = _opt_str(args, key, 200)
        if v is not None:
            parameter[key] = v
    if args.get("usernames") is not None:
        names = args["usernames"]
        if (not isinstance(names, list) or len(names) > 500
                or not all(isinstance(n, str) and 0 < len(n) <= 100 for n in names)):
            raise ToolError("invalid_input", "usernames must be a list of short strings")
        parameter["usernames"] = names
    job_id = insert_job("scrape", sumber, "kontrak", parameter)
    return {
        "job_id": job_id,
        "sumber": sumber,
        "status": "antre",
        "network": False,
        "note": "Queued. The runner uses the official API, then Apify, then "
                "direct scrape only while force scrape is on. A job with no "
                "target address fails honestly and takes no data.",
    }


def tool_scrape_status(args):
    return {"job": job_view(job_or_error(get_uuid(args, "job_id")))}


def tool_scrape_pause(args):
    return _transition(args, ("antre", "berjalan"), "jeda", "job_not_pausable", "Job cannot be paused")


def tool_scrape_resume(args):
    return _transition(args, ("jeda",), "antre", "job_not_resumable", "Job cannot be resumed")


def tool_scrape_cancel(args):
    return _transition(args, ("antre", "berjalan", "jeda"), "dibatalkan",
                       "job_not_cancellable", "Job cannot be cancelled")


def tool_scrape_validate(args):
    job_id = get_uuid(args, "job_id")
    job = job_or_error(job_id)
    hasil = _json_value(job.get("hasil"), [])
    if not isinstance(hasil, list):
        hasil = []
    valid = invalid = duplicates = 0
    seen = set()
    for item in hasil:
        nama = item.get("nama") if isinstance(item, dict) else None
        telp = item.get("telepon") if isinstance(item, dict) else None
        if not nama or not telp:
            invalid += 1
            continue
        valid += 1
        if telp in seen:
            duplicates += 1
        seen.add(telp)
    return {"job_id": job_id, "total": len(hasil), "valid": valid,
            "invalid": invalid, "duplicates": duplicates}


def tool_scrape_pemakaian(args):
    job_id = get_uuid(args, "job_id")
    v = job_view(job_or_error(job_id))
    return {
        "job_id": job_id,
        "sumber": v["sumber"],
        "status": v["status"],
        "pemakaian_terukur": v["pemakaian_terukur"],
        "biaya_usd": v["biaya_usd"],
        "biaya_per_kontak": v["biaya_per_kontak"],
    }


# ---------- enrichment handlers ----------

def _preset_or_error(nama):
    rows = query("SELECT nama, langkah FROM enrichment_presets WHERE nama=$1", [nama])
    if not rows:
        raise ToolError("preset_not_found", "Enrichment preset not found")
    return _json_value(rows[0].get("langkah"), [])


def tool_enrichment_preview(args):
    preset = get_str(args, "preset", 100)
    langkah = _preset_or_error(preset)
    batas = get_int(args, "batas", 5, 1, 20)
    sumber = _opt_str(args, "sumber", 50)
    params = []
    sql = "SELECT id::text AS id, nama, website, email FROM leads "
    if sumber is not None:
        params.append(sumber)
        sql += "WHERE sumber=$1 "
    params.append(batas)
    sql += "ORDER BY nama LIMIT $%d" % len(params)
    sample = query(sql, params)
    return {"preset": preset, "langkah": langkah, "sample": sample,
            "count": len(sample), "writes": False}


def tool_enrichment_start(args):
    preset = get_str(args, "preset", 100)
    _preset_or_error(preset)
    batas = get_int(args, "batas", 50, 1, 500)
    sumber = _opt_str(args, "sumber", 50)
    raw_ids = args.get("lead_ids") or []
    if not isinstance(raw_ids, list) or len(raw_ids) > 500:
        raise ToolError("invalid_input", "lead_ids must be a list of at most 500 ids")
    lead_ids = [get_uuid({"lead_id": v}, "lead_id") for v in raw_ids]
    job_id = insert_job(
        "enrichment", sumber or "leads", "enrichment:" + preset,
        {"preset": preset, "batas": batas, "lead_ids": lead_ids},
    )
    return {"job_id": job_id, "preset": preset, "status": "antre", "network": False}


def tool_enrichment_cancel(args):
    return tool_scrape_cancel(args)


def tool_enrichment_preset(args):
    aksi = get_str(args, "aksi", 20, required=False) or "daftar"
    if aksi == "daftar":
        rows = query("SELECT nama, langkah FROM enrichment_presets ORDER BY nama", [])
        return {"preset": [{"nama": r["nama"], "langkah": _json_value(r.get("langkah"), [])}
                           for r in rows]}
    if aksi == "simpan":
        nama = get_str(args, "nama", 100)
        langkah = args.get("langkah")
        if (not isinstance(langkah, list) or len(langkah) > 20
                or not all(isinstance(s, str) and 0 < len(s) <= 200 for s in langkah)):
            raise ToolError("invalid_input", "langkah must be a list of up to 20 strings")
        execute(
            "INSERT INTO enrichment_presets(nama, langkah) VALUES ($1, $2::jsonb) "
            "ON CONFLICT (nama) DO UPDATE SET langkah=EXCLUDED.langkah",
            [nama, json.dumps(langkah)],
        )
        return {"nama": nama, "langkah": langkah, "saved": True}
    raise ToolError("invalid_input", "aksi must be daftar or simpan")


# ---------- flows (stored in flows.json) ----------

def _flows_path():
    from pathlib import Path
    return Path.cwd() / "flows.json"


def _read_flows():
    path = _flows_path()
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return []
    return data if isinstance(data, list) else []


def _write_flows(flows):
    # Write to a temp file in the same directory, then replace atomically.
    import tempfile
    path = _flows_path()
    fd, tmp = tempfile.mkstemp(dir=str(path.parent), prefix=".flows-", suffix=".tmp")
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            json.dump(flows, f, ensure_ascii=False, indent=2)
        os.replace(tmp, str(path))
    except BaseException:
        try:
            os.unlink(tmp)
        except OSError:
            pass
        raise


def _slug(text):
    return re.sub(r"[^A-Za-z0-9]+", "-", text).strip("-").lower()


def tool_flow_daftar(args):
    return {"flow": _read_flows()}


def tool_flow_simpan(args):
    nama = get_str(args, "nama", 100)
    if not _slug(nama):
        raise ToolError("invalid_input", "nama has no usable characters")
    sumber = get_str(args, "sumber", 50)
    parameter = args.get("parameter")
    if parameter is None:
        parameter = {}
    if not isinstance(parameter, dict):
        raise ToolError("invalid_input", "parameter must be an object")
    stored = {
        "nama": nama,
        "sumber": sumber,
        "parameter": parameter,
        "deskripsi": get_str(args, "deskripsi", 500, required=False) or "",
        "preset_enrichment": _opt_str(args, "preset_enrichment", 100),
    }
    flows = [f for f in _read_flows() if f.get("nama") != nama]
    flows.append(stored)
    _write_flows(flows)
    out = dict(stored)
    out["saved"] = True
    return out


def tool_flow_pasang(args):
    nama = get_str(args, "nama", 100)
    wanted = {nama, _slug(nama)}
    flow = next((f for f in _read_flows() if f.get("nama") in wanted), None)
    if flow is None:
        raise ToolError("flow_not_found", "Flow not found")
    job_id = insert_job("scrape", flow.get("sumber"), "flow", flow.get("parameter") or {})
    return {"job_id": job_id, "flow": flow["nama"], "status": "antre", "network": False}


def tool_mutu_sumber(args):
    where, params = [], []
    for key in ("sumber", "mode"):
        v = _opt_str(args, key, 50)
        if v is not None:
            params.append(v)
            where.append("l.%s=$%d" % (key, len(params)))
    sql = (
        "SELECT l.sumber, count(m.id)::int AS balasan, "
        "count(m.id) FILTER (WHERE m.intent='tertarik')::int AS tertarik, "
        "count(m.id) FILTER (WHERE m.intent IN ('menolak','berhenti'))::int AS menolak "
        "FROM leads l LEFT JOIN messages m ON m.lead_id=l.id AND m.arah='masuk' "
        + ("WHERE " + " AND ".join(where) + " " if where else "")
        + "GROUP BY l.sumber ORDER BY l.sumber"
    )
    return {"sumber": query(sql, params)}


# ---------- segment handlers ----------

def tool_segment_leads(args):
    rows = query(
        "SELECT id::text AS id, nama, telepon, email, website, rating, jumlah_ulasan, kategori "
        "FROM leads LIMIT 1000",
        [],
    )
    # Score every lead and save the scores in chunks of 50.
    scored = []
    for r in rows:
        scored.append((r, score_row(r)))
    for i in range(0, len(scored), 50):
        statements = [
            {"sql": "UPDATE leads SET skor=$2 WHERE id=$1::uuid", "params": [r["id"], s]}
            for r, s in scored[i:i + 50]
        ]
        gateway_call("transaction", None, None, statements)

    groups = {}
    for r, _s in scored:
        groups.setdefault(r.get("kategori") or "umum", []).append(r["id"])

    result = {}
    for kategori, ids in groups.items():
        seg_name = "Segmen " + kategori
        found = query("SELECT id::text AS id FROM segments WHERE nama=$1", [seg_name])
        if found:
            seg_id = found[0]["id"]
        else:
            seg_id = query(
                "INSERT INTO segments(nama, aturan) VALUES ($1, $2::jsonb) RETURNING id::text AS id",
                [seg_name, json.dumps({"kategori": kategori})],
            )[0]["id"]
        added = 0
        for lead_id in ids:
            res = query(
                "INSERT INTO lead_segments(lead_id, segment_id) VALUES ($1::uuid, $2::uuid) "
                "ON CONFLICT DO NOTHING RETURNING lead_id::text AS lead_id",
                [lead_id, seg_id],
            )
            if res:
                added += 1
        execute(
            "UPDATE segments SET jumlah_lead=(SELECT count(*) FROM lead_segments "
            "WHERE segment_id=$1::uuid) WHERE id=$1::uuid",
            [seg_id],
        )
        result[kategori] = {"segment_id": seg_id, "leads": len(ids), "added": added}
    return {"segmentasi": result, "scored": len(scored)}


def tool_tag_lead(args):
    lead_id = get_uuid(args, "lead_id")
    lead_or_error(lead_id)
    tags = args.get("tags")
    if (not isinstance(tags, list) or not 1 <= len(tags) <= 20
            or not all(isinstance(t, str) and 0 < len(t.strip()) <= 64 for t in tags)):
        raise ToolError("invalid_input", "tags must be a list of 1..20 strings, max 64 chars each")
    seen = []
    for t in tags:
        t = t.strip()
        if t not in seen:
            seen.append(t)
    # Add one tag at a time, skipping tags that already exist.
    for tag in seen:
        execute(
            "UPDATE leads SET minat=array_append(coalesce(minat,'{}'::text[]),$2::text) "
            "WHERE id=$1::uuid AND NOT ($2::text = ANY(coalesce(minat,'{}'::text[])))",
            [lead_id, tag],
        )
    rows = query("SELECT minat FROM leads WHERE id=$1::uuid", [lead_id])
    minat = rows[0].get("minat") if rows else []
    return {"lead_id": lead_id, "minat": list(minat or [])}


def tool_score_lead(args):
    lead_id = get_uuid(args, "lead_id")
    row = lead_or_error(lead_id)
    skor = score_row(row)
    execute("UPDATE leads SET skor=$2 WHERE id=$1::uuid", [lead_id, skor])
    return {"lead_id": lead_id, "skor": skor}# Intent and stage helpers

def detect_intent(text):
    t = (text or "").lower()
    # Order matters: refusals must be checked before "tertarik"
    if "berhenti" in t or "stop" in t or "jangan hubungi" in t:
        return "berhenti"
    if "tidak tertarik" in t or "menolak" in t or "tidak minat" in t:
        return "menolak"
    if "sudah transfer" in t or "sudah bayar" in t or "transaksi" in t:
        return "transaksi"
    if "rekening" in t or "transfer ke" in t:
        return "tanya_rekening"
    if "harga" in t or "berapa" in t:
        return "tanya_harga"
    if "cara join" in t or "cara gabung" in t or "daftar" in t:
        return "tanya_join"
    if "tertarik" in t or "minat" in t or "mau" in t:
        return "tertarik"
    return "tidak_jelas"


def stage_for_intent(intent, current):
    if intent in ("berhenti", "menolak"):
        return "blokir"
    if intent == "transaksi":
        return "hot"
    if intent in ("tertarik", "tanya_harga", "tanya_join", "tanya_rekening"):
        return "hot" if current == "hot" else "warm"
    return current or "cold"


def _stage_of(lead):
    # Read the stage name from a lead row
    st = lead.get("stage")
    if isinstance(st, dict):
        st = st.get("kategori")
    return st or "cold"


def _draft_guard(lead, channel):
    # Held, blocked, and opt out leads never get a draft. One lead keeps
    # one active draft per channel across every source. Returns the
    # active draft id when a second draft must be skipped, else None.
    if lead.get("tertahan"):
        raise ToolError("lead_held", "This lead is held back, no draft can be made.")
    if _stage_of(lead) == "blokir":
        raise ToolError("lead_blocked", "This lead is blocked, no draft can be made.")
    if lead.get("optout"):
        raise ToolError("lead_optout", "This lead asked to stop, no draft can be made.")
    rows = query(
        "SELECT id::text AS id FROM messages WHERE lead_id = $1::uuid "
        "AND channel = $2 AND arah = 'keluar' AND status IN ('draf', 'antrean') LIMIT 1",
        [lead["id"], channel],
    )
    row = _first(rows)
    return row.get("id") if row else None


def _first(rows):
    if isinstance(rows, list) and rows:
        return rows[0]
    if isinstance(rows, dict):
        return rows
    return {}


def _insert_id(sql, params):
    # Run an INSERT ... RETURNING id and return the id
    rows = execute(sql, params)
    if not isinstance(rows, (list, dict)):
        rows = query(sql, params)
    return _first(rows).get("id")


def set_stage(lead_id, kategori, alasan=None, campaign_id=None, cta=None):
    execute(
        "INSERT INTO lead_stages (lead_id, kategori, alasan, campaign_id, cta, tahap_percakapan, updated_at) "
        "VALUES ($1::uuid, $2, $3, $4::uuid, $5, 1, now()) "
        "ON CONFLICT (lead_id) DO UPDATE SET "
        "kategori = EXCLUDED.kategori, "
        "alasan = COALESCE(EXCLUDED.alasan, lead_stages.alasan), "
        "campaign_id = COALESCE(EXCLUDED.campaign_id, lead_stages.campaign_id), "
        "cta = COALESCE(EXCLUDED.cta, lead_stages.cta), "
        "tahap_percakapan = lead_stages.tahap_percakapan + 1, "
        "updated_at = now()",
        [lead_id, kategori, alasan, campaign_id, cta],
    )


def dispatch_refusal():
    cfg = STATE.config or {}
    disp = cfg.get("dispatch") or {}
    allow = disp.get("allowlist") if isinstance(disp, dict) else disp
    if not allow:
        raise ToolError(
            "dispatch_refused_empty_allowlist",
            "Test mode allowlist is empty, nothing was sent.",
        )
    raise ToolError(
        "dispatch_via_main_only",
        "Real dispatch runs only through the main process guard, nothing was sent.",
    )


# Memory handlers

CHANNELS = ("whatsapp", "telegram", "messenger", "instagram")


def tool_log_reply(args):
    lead_id = get_uuid(args, "lead_id", required=True)
    lead = lead_or_error(lead_id)
    isi = get_str(args, "isi", 4000)
    channel = get_str(args, "channel", 32, required=False) or "whatsapp"
    if channel not in CHANNELS:
        raise ToolError("invalid_argument", "channel must be one of: " + ", ".join(CHANNELS))
    intent = detect_intent(isi)
    mid = _insert_id(
        "INSERT INTO messages (lead_id, arah, isi, channel, status, intent, waktu) "
        "VALUES ($1::uuid, 'masuk', $2, $3, 'dibalas', $4, now()) RETURNING id::text AS id",
        [lead_id, isi, channel, intent],
    )
    new_stage = stage_for_intent(intent, _stage_of(lead))
    set_stage(lead_id, new_stage, alasan="intent:" + intent)
    return {"lead_id": lead_id, "message_id": mid, "intent": intent, "stage": new_stage}


def tool_get_lead_history(args):
    lead_id = get_uuid(args, "lead_id", required=True)
    lead = lead_or_error(lead_id)
    messages = query(
        "SELECT * FROM (SELECT id::text AS id, arah, isi, channel, status, intent, waktu::text AS waktu "
        "FROM messages WHERE lead_id = $1::uuid ORDER BY messages.waktu DESC LIMIT 50) t "
        "ORDER BY waktu",
        [lead_id],
    )
    memories = query(
        "SELECT ringkasan, created_at::text AS created_at FROM memories "
        "WHERE lead_id = $1::uuid ORDER BY created_at DESC LIMIT 5",
        [lead_id],
    )
    return {"lead": dict(lead), "messages": messages, "memories": memories, "stage": _stage_of(lead)}


def _clip(text, n=200):
    text = text or ""
    return text if len(text) <= n else text[:n]


def tool_summarize_thread(args):
    lead_id = get_uuid(args, "lead_id", required=True)
    lead = lead_or_error(lead_id)
    c = _first(query(
        "SELECT "
        "count(*) FILTER (WHERE arah = 'keluar' AND status <> 'draf')::int AS keluar, "
        "count(*) FILTER (WHERE arah = 'masuk')::int AS masuk, "
        "count(*) FILTER (WHERE status = 'draf')::int AS draf "
        "FROM messages WHERE lead_id = $1::uuid",
        [lead_id],
    ))
    last_in = _first(query(
        "SELECT isi FROM messages WHERE lead_id = $1::uuid AND arah = 'masuk' "
        "ORDER BY waktu DESC LIMIT 1", [lead_id]))
    last_out = _first(query(
        "SELECT isi FROM messages WHERE lead_id = $1::uuid AND arah = 'keluar' "
        "ORDER BY waktu DESC LIMIT 1", [lead_id]))
    ringkasan = (
        "Percakapan: %s pesan keluar, %s pesan masuk, %s draf. Tahap saat ini: %s."
        % (c.get("keluar", 0), c.get("masuk", 0), c.get("draf", 0), _stage_of(lead))
    )
    if last_in.get("isi"):
        ringkasan += " Balasan terakhir: " + _clip(last_in["isi"]) + "."
    if last_out.get("isi"):
        ringkasan += " Pesan keluar terakhir: " + _clip(last_out["isi"]) + "."
    execute(
        "INSERT INTO memories (lead_id, ringkasan, created_at) VALUES ($1::uuid, $2, now())",
        [lead_id, ringkasan],
    )
    return {"lead_id": lead_id, "ringkasan": ringkasan}


# Followup handlers

def tool_draft_followup(args):
    lead_id = get_uuid(args, "lead_id", required=True)
    lead = lead_or_error(lead_id)
    active = _draft_guard(lead, "whatsapp")
    if active:
        return {"lead_id": lead_id, "draft_id": active, "status": "draf",
                "sent": False, "deduped": True, "skipped": 1}
    provider = get_str(args, "provider", 32, required=False) or "template"
    if provider not in ("template", "ollama"):
        raise ToolError("invalid_argument", "provider must be template or ollama")
    nama = lead.get("nama") or "Kak"
    lines = ["Halo %s," % nama]
    kategori = lead.get("kategori")
    kota = lead.get("kota")
    if kategori and kota:
        lines.append("Kami melihat usaha %s Anda di %s." % (kategori, kota))
    elif kategori:
        lines.append("Kami melihat usaha %s Anda." % kategori)
    elif kota:
        lines.append("Kami melihat usaha Anda di %s." % kota)
    lines.append("Apakah Anda berkenan melanjutkan percakapan kita sebelumnya? Kabari kami kapan saja.")
    isi = " ".join(lines)
    draft_id = _insert_id(
        "INSERT INTO messages (lead_id, arah, isi, channel, status, waktu) "
        "VALUES ($1::uuid, 'keluar', $2, 'whatsapp', 'draf', now()) "
        "ON CONFLICT DO NOTHING RETURNING id::text AS id",
        [lead_id, isi],
    )
    out = {
        "lead_id": lead_id, "draft_id": draft_id, "status": "draf", "sent": False,
        "provider_used": "template", "isi": isi,
    }
    if provider == "ollama":
        out["note"] = "The bundled runtime has no local model call, so the template was used."
    return out


def tool_advance_stage(args):
    lead_id = get_uuid(args, "lead_id", required=True)
    lead = lead_or_error(lead_id)
    trigger = get_str(args, "trigger", 32)
    if trigger not in ("reply", "timeout"):
        raise ToolError("invalid_argument", "trigger must be reply or timeout")
    old = _stage_of(lead)
    if trigger == "reply":
        intent = get_str(args, "intent", 64, required=False) or "tidak_jelas"
        new = stage_for_intent(intent, old)
    else:
        new = {"hot": "warm", "warm": "cold"}.get(old, old)
    alasan = get_str(args, "alasan", 500, required=False) or trigger
    campaign_id = get_uuid(args, "campaign_id", required=False)
    cta = get_str(args, "cta", 200, required=False)
    set_stage(lead_id, new, alasan=alasan, campaign_id=campaign_id, cta=cta)
    return {"lead_id": lead_id, "from": old, "to": new, "trigger": trigger}


# Channel handlers

def _send(channel, args):
    lead_id = get_uuid(args, "lead_id", required=True)
    lead = lead_or_error(lead_id)
    isi = get_str(args, "isi", 4000)
    active = _draft_guard(lead, channel)
    dry_run = get_bool(args, "dry_run", True)
    if not dry_run:
        # Always raises, no draft is written
        dispatch_refusal()
    if active:
        return {"lead_id": lead_id, "channel": channel, "status": "draf",
                "sent": False, "dry_run": True, "draft_id": active,
                "deduped": True, "skipped": 1}
    campaign_id = get_uuid(args, "campaign_id", required=False)
    draft_id = _insert_id(
        "INSERT INTO messages (lead_id, campaign_id, arah, isi, channel, status, waktu) "
        "VALUES ($1::uuid, $2::uuid, 'keluar', $3, $4, 'draf', now()) "
        "ON CONFLICT DO NOTHING RETURNING id::text AS id",
        [lead_id, campaign_id, isi, channel],
    )
    return {
        "lead_id": lead_id, "channel": channel, "status": "draf",
        "sent": False, "dry_run": True, "draft_id": draft_id,
    }


def tool_send_whatsapp(args):
    return _send("whatsapp", args)


def tool_send_telegram(args):
    return _send("telegram", args)


def tool_send_messenger(args):
    return _send("messenger", args)


def tool_inbox(args):
    limit = get_int(args, "limit", 20, 1, 100)
    rows = query(
        "SELECT m.id::text AS id, m.lead_id::text AS lead_id, l.nama AS nama, m.isi AS isi, "
        "m.channel AS channel, m.intent AS intent, m.waktu::text AS waktu, "
        "COALESCE(ls.kategori, 'cold') AS stage "
        "FROM messages m JOIN leads l ON l.id = m.lead_id "
        "LEFT JOIN lead_stages ls ON ls.lead_id = m.lead_id "
        "WHERE m.arah = 'masuk' ORDER BY m.waktu DESC LIMIT $1",
        [limit],
    )
    counts = query(
        "SELECT channel, count(*)::int AS n FROM messages WHERE arah = 'masuk' GROUP BY channel", [])
    return {
        "masuk_terbaru": rows,
        "ringkasan": {r["channel"]: r["n"] for r in counts},
    }


# Dashboard handlers

def campaign_or_error(campaign_id):
    row = _first(query(
        "SELECT id::text AS id, nama, segment_id::text AS segment_id, channel, status, arahan "
        "FROM campaigns WHERE id = $1::uuid",
        [campaign_id],
    ))
    if not row:
        raise ToolError("campaign_not_found", "Campaign was not found.")
    return row


def tool_start_campaign(args):
    # Retired as a draft maker. It bypassed batch approval, the kill
    # switches, quiet hours, and the eligible rules. Campaign drafts go
    # through campaign batches in Studio, where approval binds to the
    # rule hash. Send mode keeps the dispatch refusal.
    cid = get_uuid(args, "campaign_id", required=True)
    campaign_or_error(cid)
    mode = get_str(args, "mode", 32, required=False) or "dry-run"
    if mode not in ("dry-run", "send"):
        raise ToolError("invalid_argument", "mode must be dry-run or send")
    if mode == "send":
        dispatch_refusal()
    raise ToolError(
        "use_campaign_batch",
        "Campaign drafts run through campaign batches in Studio. "
        "Nothing was drafted and nothing was sent.",
    )


def tool_pause_campaign(args):
    cid = get_uuid(args, "campaign_id", required=True)
    campaign_or_error(cid)
    execute("UPDATE campaigns SET status = 'berhenti' WHERE id = $1::uuid", [cid])
    return {"campaign_id": cid, "status": "berhenti", "paused": True}


def tool_stop_campaign(args):
    cid = get_uuid(args, "campaign_id", required=True)
    campaign_or_error(cid)
    execute("UPDATE campaigns SET status = 'berhenti' WHERE id = $1::uuid", [cid])
    return {"campaign_id": cid, "status": "berhenti", "stopped": True, "sent": 0}


def tool_campaign_stats(args):
    cid = get_uuid(args, "campaign_id", required=False)
    if cid:
        campaign_or_error(cid)
    rows = query(
        "SELECT c.id::text AS campaign_id, c.nama AS nama, c.status AS status, "
        "(SELECT count(*) FROM messages m WHERE m.campaign_id = c.id AND m.status = 'draf')::int AS draf, "
        "(SELECT count(*) FROM messages m WHERE m.campaign_id = c.id "
        "AND m.status IN ('terkirim', 'dibaca'))::int AS terkirim, "
        "(SELECT count(*) FROM messages m WHERE m.campaign_id = c.id AND m.arah = 'masuk')::int AS dibalas, "
        "(SELECT count(*) FROM lead_segments x JOIN lead_stages st ON st.lead_id = x.lead_id "
        "WHERE x.segment_id = c.segment_id AND st.kategori = 'warm')::int AS warm, "
        "(SELECT count(*) FROM lead_segments x JOIN lead_stages st ON st.lead_id = x.lead_id "
        "WHERE x.segment_id = c.segment_id AND st.kategori = 'hot')::int AS hot "
        "FROM campaigns c WHERE ($1::uuid IS NULL OR c.id = $1::uuid) ORDER BY c.nama LIMIT 100",
        [cid],
    )
    return {"campaigns": rows}


# Dispatch

HANDLERS = {}
for _names in PLUGIN_TOOLS.values():
    for _n in _names:
        HANDLERS[_n] = globals()["tool_" + _n]


def call_tool(plugin, name, args):
    if name not in PLUGIN_TOOLS.get(plugin, ()):
        raise ToolError("tool_not_in_plugin", "Tool %s is not part of plugin %s." % (name, plugin))
    if not licence_ok():
        STATE.add(refused=1)
        raise ToolError(
            "licence_inactive",
            "CRM Studio licence is not active. Open the licence screen. The tools list stays readable.",
        )
    try:
        result = HANDLERS[name](args)
    except ToolError:
        STATE.add(refused=1)
        raise
    except GatewayError:
        raise ToolError("gateway_unavailable", "The database gateway did not answer.")
    STATE.add(done=1)
    return result


# MCP protocol

def handle_rpc(plugin, req):
    if "id" not in req:
        return None  # notification
    rid = req.get("id")
    method = req.get("method")
    params = req.get("params")
    if not isinstance(params, dict):
        params = {}

    def ok(result):
        return {"jsonrpc": "2.0", "id": rid, "result": result}

    if method == "initialize":
        pv = params.get("protocolVersion")
        return ok({
            "protocolVersion": pv if isinstance(pv, str) else PROTOCOL_VERSION,
            "capabilities": {"tools": {}},
            "serverInfo": {"name": plugin, "version": "0.1.0"},
        })
    if method == "ping":
        return ok({})
    if method == "tools/list":
        allowed = PLUGIN_TOOLS.get(plugin, ())
        items = TOOLS.values() if isinstance(TOOLS, dict) else TOOLS
        return ok({"tools": [t for t in items if t.get("name") in allowed]})
    if method == "tools/call":
        name = params.get("name")
        args = params.get("arguments")
        if not isinstance(args, dict):
            args = {}
        try:
            result = call_tool(plugin, name, args)
        except ToolError as e:
            return ok({
                "content": [{"type": "text", "text": "ERROR: %s: %s" % (e.code, e.message)}],
                "isError": True,
            })
        except Exception as e:
            log("crm-mcp internal error: %s: %s" % (type(e).__name__, str(e)[:160]))
            return ok({
                "content": [{"type": "text", "text": "ERROR: internal_error: unexpected failure"}],
                "isError": True,
            })
        return ok({
            "content": [{"type": "text", "text": json.dumps(result, ensure_ascii=False)}],
            "structuredContent": result,
        })
    return {"jsonrpc": "2.0", "id": rid, "error": {"code": -32601, "message": "Method not found"}}


# HTTP server

class Handler(BaseHTTPRequestHandler):
    server_version = "crm-mcp"

    def log_message(self, *a):
        pass

    def _send(self, status, payload):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _guard(self):
        # Only accept local Host and no browser Origin
        if self.headers.get("Host") != "127.0.0.1:%s" % STATE.port or self.headers.get("Origin") is not None:
            self._send(403, {"ok": False, "error": "forbidden"})
            return False
        return True

    def _authorized(self):
        token = (STATE.config or {}).get("controlToken")
        auth = self.headers.get("Authorization") or ""
        if not token or not auth.startswith("Bearer "):
            return False
        return hmac.compare_digest(auth[7:].encode("utf-8"), str(token).encode("utf-8"))

    def do_GET(self):
        if not self._guard():
            return
        if self.path.split("?")[0] == "/health":
            self._send(200, STATE.health())
        else:
            self._send(404, {"ok": False, "error": "not_found"})

    def do_POST(self):
        if not self._guard():
            return
        m = re.fullmatch(r"/mcp/([A-Za-z0-9_-]+)", self.path.split("?")[0])
        if not m or m.group(1) not in PLUGIN_TOOLS:
            self._send(404, {"ok": False, "error": "not_found"})
            return
        plugin = m.group(1)
        if not self._authorized():
            self._send(403, {"ok": False, "error": "unauthorized"})
            return
        try:
            length = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            length = 0
        if length < 1 or length > MAX_BODY:
            self._send(400, {"ok": False, "error": "bad_length"})
            return
        try:
            req = json.loads(self.rfile.read(length).decode("utf-8"))
        except (ValueError, UnicodeDecodeError):
            req = None
        if not isinstance(req, dict):
            self._send(400, {"ok": False, "error": "bad_json"})
            return
        resp = handle_rpc(plugin, req)
        if resp is None:
            self._send(202, {})
        else:
            self._send(200, resp)


class Server(ThreadingHTTPServer):
    daemon_threads = True


def poll_loop(stop):
    connected = False
    while not stop.is_set():
        try:
            row = _first(query(
                "SELECT (SELECT count(*) FROM leads)::int AS leads, "
                "(SELECT count(*) FROM campaigns)::int AS campaigns", []))
            connected = True
            STATE.set_gateway(True)
            log("crm-mcp poll leads=%s campaigns=%s" % (row.get("leads", 0), row.get("campaigns", 0)))
        except (GatewayError, ToolError, ValueError, KeyError, TypeError):
            connected = False
            STATE.set_gateway(False)
        stop.wait(30 if connected else 0.5)


def main() -> int:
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
            log(f"crm-mcp started runtime={cfg['runtimeLabel']} plugins=6 tools=39")
            threading.Thread(target=poll_loop, args=(stop,), daemon=True).start()
            stop.wait()
    server.shutdown()
    return code

if __name__ == "__main__":
    raise SystemExit(main())