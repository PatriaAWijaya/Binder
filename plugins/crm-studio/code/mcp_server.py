#!/usr/bin/env python3
"""Server MCP stdio untuk plugin Fase 2+3+5 CRM Studio (crm-scrape,
crm-segment, crm-memory, crm-followup, crm-channels, crm-dashboard).
JSON-RPC 2.0, newline-delimited, protokol 2024-11-05.

Tools (20): scrape_maps, import_csv, list_leads, export_leads,
       segment_leads, tag_lead, score_lead, log_reply, get_lead_history,
       draft_followup, advance_stage, summarize_thread,
       send_whatsapp, send_telegram, send_messenger, inbox,
       start_campaign, pause_campaign, stop_campaign, campaign_stats.
Jalankan: python3 code/mcp_server.py [--plugin <nama-plugin>]
  --plugin memfilter tools hanya untuk plugin itu (dipakai 6 entry point
  di package/mcp/). Tanpa --plugin: semua 20 tools.
  (DB via env CRM_DB_NAME)
"""
import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import crm_db as db  # noqa: E402
import channels  # noqa: E402
import dashboard as dashboard_mod  # noqa: E402
import draft_followup as draft_mod  # noqa: E402
import funnel  # noqa: E402
import inbox as inbox_mod  # noqa: E402
import memory  # noqa: E402
import scrape as scrape_mod  # noqa: E402
import segment  # noqa: E402

PROTOCOL_VERSION = "2024-11-05"

PLUGIN_TOOLS = {
    "crm-scrape": ["scrape_maps", "import_csv", "list_leads", "export_leads"],
    "crm-segment": ["segment_leads", "tag_lead", "score_lead"],
    "crm-followup": ["draft_followup", "advance_stage", "summarize_thread"],
    "crm-channels": ["send_whatsapp", "send_telegram", "send_messenger",
                     "inbox"],
    "crm-memory": ["log_reply", "get_lead_history"],
    "crm-dashboard": ["start_campaign", "pause_campaign", "stop_campaign",
                      "campaign_stats"],
}

TOOLS = [
    {"name": "scrape_maps",
     "description": "Tarik lead dari Google Maps (kata kunci + kota) lalu impor ke database.",
     "inputSchema": {"type": "object", "properties": {
         "keyword": {"type": "string"}, "kota": {"type": "string"},
         "maks": {"type": "integer"}, "depth": {"type": "integer"},
         "geo": {"type": "string"}},
        "required": ["keyword", "kota"]}},
    {"name": "import_csv",
     "description": "Impor lead dari berkas CSV format Google Maps (dedup telepon+sumber).",
     "inputSchema": {"type": "object", "properties": {
         "path": {"type": "string"}, "sumber": {"type": "string"}},
        "required": ["path"]}},
    {"name": "list_leads",
     "description": "Daftar lead dengan filter kota/kategori/sumber.",
     "inputSchema": {"type": "object", "properties": {
         "kota": {"type": "string"}, "kategori": {"type": "string"},
         "sumber": {"type": "string"}, "batas": {"type": "integer"}}}},
    {"name": "export_leads",
     "description": "Baris ekspor CSV lead (per segmen atau kategori funnel).",
     "inputSchema": {"type": "object", "properties": {
         "segment": {"type": "string"}, "kategori": {"type": "string"}}}},
    {"name": "segment_leads",
     "description": "Kelompokkan semua lead menurut jenis usaha (Lapis 1) dan beri tag tier.",
     "inputSchema": {"type": "object", "properties": {}}},
    {"name": "tag_lead",
     "description": "Tambah tag minat ke satu lead.",
     "inputSchema": {"type": "object", "properties": {
         "lead_id": {"type": "string"}, "tags": {"type": "array", "items": {"type": "string"}}},
        "required": ["lead_id", "tags"]}},
    {"name": "score_lead",
     "description": "Hitung ulang skor satu lead (rating + ulasan + kelengkapan).",
     "inputSchema": {"type": "object", "properties": {
         "lead_id": {"type": "string"}}, "required": ["lead_id"]}},
    {"name": "log_reply",
     "description": "Catat satu balasan masuk: simpan pesan, deteksi intent, transisi funnel.",
     "inputSchema": {"type": "object", "properties": {
         "lead_id": {"type": "string"}, "isi": {"type": "string"},
         "channel": {"type": "string"}},
        "required": ["lead_id", "isi"]}},
    {"name": "get_lead_history",
     "description": "Ambil profil + seluruh pesan + stage + memori satu lead (konteks RAG).",
     "inputSchema": {"type": "object", "properties": {
         "lead_id": {"type": "string"}}, "required": ["lead_id"]}},
    {"name": "draft_followup",
     "description": "Susun draf follow-up dari riwayat lead (status draf, TIDAK mengirim).",
     "inputSchema": {"type": "object", "properties": {
         "lead_id": {"type": "string"},
         "provider": {"type": "string", "enum": ["template", "ollama"]}},
        "required": ["lead_id"]}},
    {"name": "advance_stage",
     "description": "Pindahkan stage lead (reply/timeout) sesuai aturan funnel.",
     "inputSchema": {"type": "object", "properties": {
         "lead_id": {"type": "string"},
         "trigger": {"type": "string", "enum": ["reply", "timeout"]},
         "intent": {"type": "string"}, "campaign_id": {"type": "string"},
         "cta": {"type": "string"}, "alasan": {"type": "string"}},
        "required": ["lead_id", "trigger"]}},
    {"name": "summarize_thread",
     "description": "Buat + simpan ringkasan ekstraktif percakapan satu lead.",
     "inputSchema": {"type": "object", "properties": {
         "lead_id": {"type": "string"}}, "required": ["lead_id"]}},
    {"name": "send_whatsapp",
     "description": "Kirim satu pesan WhatsApp ke lead (dry-run default; kirim nyata hanya bila dry_run=false dan semua guard R4 lolos).",
     "inputSchema": {"type": "object", "properties": {
         "lead_id": {"type": "string"}, "isi": {"type": "string"},
         "campaign_id": {"type": "string"}, "dry_run": {"type": "boolean"}},
        "required": ["lead_id", "isi"]}},
    {"name": "send_telegram",
     "description": "Kirim satu pesan Telegram ke lead (dry-run default; butuh token bot di code/.env.telegram untuk kirim nyata).",
     "inputSchema": {"type": "object", "properties": {
         "lead_id": {"type": "string"}, "isi": {"type": "string"},
         "campaign_id": {"type": "string"}, "dry_run": {"type": "boolean"}},
        "required": ["lead_id", "isi"]}},
    {"name": "send_messenger",
     "description": "Kirim satu pesan Messenger ke lead (dry-run default; butuh Page access token di code/.env.messenger untuk kirim nyata).",
     "inputSchema": {"type": "object", "properties": {
         "lead_id": {"type": "string"}, "isi": {"type": "string"},
         "campaign_id": {"type": "string"}, "dry_run": {"type": "boolean"}},
        "required": ["lead_id", "isi"]}},
    {"name": "inbox",
     "description": "Balasan masuk terbaru lintas channel (WhatsApp/Telegram/Messenger) + nama lead + stage + intent.",
     "inputSchema": {"type": "object", "properties": {
         "limit": {"type": "integer"}}}},
    {"name": "start_campaign",
     "description": "Jalankan campaign sebagai proses latar (default dry-run; mode send hanya bila batch pertama sudah disetujui).",
     "inputSchema": {"type": "object", "properties": {
         "campaign_id": {"type": "string"},
         "mode": {"type": "string", "enum": ["dry-run", "send"]}},
        "required": ["campaign_id"]}},
    {"name": "pause_campaign",
     "description": "Jeda campaign (kill switch: status berhenti + file stop).",
     "inputSchema": {"type": "object", "properties": {
         "campaign_id": {"type": "string"}}, "required": ["campaign_id"]}},
    {"name": "stop_campaign",
     "description": "Hentikan campaign + matikan proses runner bila masih hidup.",
     "inputSchema": {"type": "object", "properties": {
         "campaign_id": {"type": "string"}}, "required": ["campaign_id"]}},
    {"name": "campaign_stats",
     "description": "Statistik campaign (terkirim/draf/dibalas/warm/hot), satu campaign atau semua.",
     "inputSchema": {"type": "object", "properties": {
         "campaign_id": {"type": "string"}}}},
]


def _panggil(nama: str, args: dict):
    if nama == "scrape_maps":
        return scrape_mod.scrape_maps(
            args["keyword"], args["kota"], maks=int(args.get("maks") or 50),
            depth=int(args.get("depth") or 10), geo=args.get("geo"))
    if nama == "import_csv":
        return scrape_mod.import_csv(args["path"],
                                     sumber=args.get("sumber") or "csv")
    if nama == "list_leads":
        return {"leads": scrape_mod.list_leads(
            kota=args.get("kota"), kategori=args.get("kategori"),
            sumber=args.get("sumber"), batas=int(args.get("batas") or 50))}
    if nama == "export_leads":
        return {"baris": scrape_mod.export_leads(
            segment=args.get("segment"), kategori=args.get("kategori"))}
    if nama == "start_campaign":
        return dashboard_mod.start_campaign(
            args["campaign_id"], mode=args.get("mode") or "dry-run")
    if nama == "pause_campaign":
        return dashboard_mod.pause_campaign(args["campaign_id"])
    if nama == "stop_campaign":
        return dashboard_mod.stop_campaign(args["campaign_id"])
    if nama == "campaign_stats":
        return dashboard_mod.campaign_stats(args.get("campaign_id"))
    if nama == "segment_leads":
        return {"segmentasi": segment.segment_leads(), "skor": segment.score_all()}
    if nama == "tag_lead":
        return {"lead_id": args["lead_id"],
                "minat": segment.tag_lead(args["lead_id"], args["tags"])}
    if nama == "score_lead":
        return {"lead_id": args["lead_id"], "skor": segment.score_lead(args["lead_id"])}
    if nama == "log_reply":
        return memory.log_reply(args["lead_id"], args["isi"],
                                channel=args.get("channel", "whatsapp"))
    if nama == "get_lead_history":
        return memory.get_lead_history(args["lead_id"])
    if nama == "draft_followup":
        return draft_mod.draft_followup(args["lead_id"],
                                        provider=args.get("provider", "template"))
    if nama == "advance_stage":
        return funnel.advance_stage(
            args["lead_id"], args["trigger"], intent=args.get("intent"),
            campaign_id=args.get("campaign_id"), cta=args.get("cta"),
            alasan=args.get("alasan"))
    if nama == "summarize_thread":
        return {"lead_id": args["lead_id"],
                "ringkasan": memory.summarize_thread(args["lead_id"])}
    if nama in ("send_whatsapp", "send_telegram", "send_messenger"):
        channel = {"send_whatsapp": "whatsapp", "send_telegram": "telegram",
                   "send_messenger": "messenger"}[nama]
        return channels.kirim(args["lead_id"], args["isi"], channel,
                              campaign_id=args.get("campaign_id"),
                              dry_run=args.get("dry_run", True))
    if nama == "inbox":
        return {"masuk_terbaru": inbox_mod.inbox_terbaru(
            int(args.get("limit") or 20)),
            "ringkasan": inbox_mod.ringkasan_inbox()}
    raise ValueError(f"tool tidak dikenal: {nama}")


def _kirim(obj: dict) -> None:
    sys.stdout.write(json.dumps(obj, ensure_ascii=False) + "\n")
    sys.stdout.flush()


def _error(req_id, kode: int, pesan: str) -> None:
    _kirim({"jsonrpc": "2.0", "id": req_id,
            "error": {"code": kode, "message": pesan}})


def main() -> int:
    ap = argparse.ArgumentParser(description="Server MCP CRM Studio")
    ap.add_argument("--plugin", default=None,
                    choices=sorted(PLUGIN_TOOLS),
                    help="filter tools hanya untuk satu plugin")
    args = ap.parse_args()
    tools = ([t for t in TOOLS if t["name"] in PLUGIN_TOOLS[args.plugin]]
             if args.plugin else TOOLS)
    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        try:
            req = json.loads(line)
        except json.JSONDecodeError:
            continue
        method, req_id = req.get("method"), req.get("id")
        if method == "initialize":
            _kirim({"jsonrpc": "2.0", "id": req_id, "result": {
                "protocolVersion": PROTOCOL_VERSION,
                "capabilities": {"tools": {}},
                "serverInfo": {"name": "crm-studio-fase5", "version": "0.5.0"}}})
        elif method in ("notifications/initialized", "notifications/cancelled"):
            continue
        elif method == "ping":
            _kirim({"jsonrpc": "2.0", "id": req_id, "result": {}})
        elif method == "tools/list":
            _kirim({"jsonrpc": "2.0", "id": req_id, "result": {"tools": tools}})
        elif method == "tools/call":
            params = req.get("params") or {}
            if params.get("name") not in {t["name"] for t in tools}:
                _kirim({"jsonrpc": "2.0", "id": req_id, "result": {
                    "content": [{"type": "text",
                                 "text": f"ERROR: tool {params.get('name')} "
                                         "tidak tersedia di plugin ini"}],
                    "isError": True}})
                continue
            try:
                hasil = _panggil(params.get("name"), params.get("arguments") or {})
                _kirim({"jsonrpc": "2.0", "id": req_id, "result": {
                    "content": [{"type": "text",
                                 "text": json.dumps(hasil, ensure_ascii=False)}]}})
            except (ValueError, SystemExit) as e:
                _kirim({"jsonrpc": "2.0", "id": req_id, "result": {
                    "content": [{"type": "text", "text": f"ERROR: {e}"}],
                    "isError": True}})
        else:
            if req_id is not None:
                _error(req_id, -32601, f"method tidak dikenal: {method}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
