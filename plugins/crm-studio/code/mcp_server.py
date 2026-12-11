#!/usr/bin/env python3
"""Server MCP stdio untuk plugin Fase 2+3+5 CRM Studio (crm-scrape,
crm-segment, crm-memory, crm-followup, crm-channels, crm-dashboard).
JSON-RPC 2.0, newline-delimited, protokol 2024-11-05.

Tools (39): scrape_maps, import_csv, list_leads, export_leads,
       segment_leads, tag_lead, score_lead, log_reply, get_lead_history,
       draft_followup, advance_stage, summarize_thread,
       send_whatsapp, send_telegram, send_messenger, inbox,
       start_campaign, pause_campaign, stop_campaign, campaign_stats,
       + Fase 4 (B-1/B-3/B-4/B-5/B-7, S-Sosial): scrape_start, scrape_status,
       scrape_pause, scrape_resume, scrape_cancel, scrape_validate,
       scrape_pemakaian, scrape_social, enrichment_start,
       enrichment_preview, enrichment_cancel, enrichment_preset,
       flow_daftar, flow_pasang, flow_simpan, mutu_sumber,
       + R38: scrape_wa_group, scrape_fb_group.
       + R40: scrape_telegram_group.
Jalankan: python3 code/mcp_server.py [--plugin <nama-plugin>]
  --plugin memfilter tools hanya untuk plugin itu (dipakai 6 entry point
  di package/mcp/). Tanpa --plugin: semua 20 tools.
  (DB via env CRM_DB_NAME)

Lisensi (R19, v0.7.0): SEMUA tools/call dijaga gerbang lisensi.
Tanpa kode / palsu / dicabut / kedaluwarsa -> tools/call ditolak
dengan pesan bahasa biasa; initialize + tools/list tetap terbuka
(supaya BINDER bisa menampilkan layar aktivasi). Akun owner lolos
lewat kode universal di .env.licence (bukan lewat sesi — MCP stdio
tidak punya sesi login).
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
import enrich as enrich_mod  # noqa: E402
import flows as flows_mod  # noqa: E402
import funnel  # noqa: E402
import inbox as inbox_mod  # noqa: E402
import lisensi  # noqa: E402
import memory  # noqa: E402
import scrape as scrape_mod  # noqa: E402
import scrape_jobs as jobs_mod  # noqa: E402
import segment  # noqa: E402

PROTOCOL_VERSION = "2024-11-05"

PLUGIN_TOOLS = {
    # Fase 4 (B-6): tool B-1/B-3/B-4/B-5/B-7 masuk filter plugin crm-scrape.
    # Kontrak permukaan: crm-scrape.md §7 (diperluas saat build Fase 4).
    "crm-scrape": ["scrape_maps", "import_csv", "list_leads", "export_leads",
                   "scrape_start", "scrape_status", "scrape_pause",
                   "scrape_resume", "scrape_cancel", "scrape_validate",
                   "scrape_pemakaian", "scrape_social",
                   "scrape_wa_group", "scrape_fb_group",
                   "scrape_telegram_group",
                   "enrichment_start", "enrichment_preview",
                   "enrichment_cancel", "enrichment_preset",
                   "flow_daftar", "flow_pasang", "flow_simpan",
                   "mutu_sumber"],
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
    # ---- Fase 4 B-1/B-3/B-4/B-7 + S-Sosial (kontrak: crm-scrape.md §7) ----
    {"name": "scrape_start",
     "description": "Pesan job scrape latar (Maps/Instagram/Threads/TikTok/Grup WA/Grup FB/Grup Telegram). Langsung kembali dengan job_id; progres dipolling via scrape_status. scrape_maps sinkron tetap ada untuk CLI/smoke test. B-5: akun_operator opsional (id UUID / handle / 'channel:handle', mis. '@patriabicara'); kosong = rotasi otomatis (instagram/threads), maps/tiktok/wa_group/fb_group/tg_group tanpa akun. wa_group/fb_group/tg_group memakai group_id (bukan keyword). tg_group butuh sesi wizard Telegram (/telegram-wizard).",
     "inputSchema": {"type": "object", "properties": {
         "sumber": {"type": "string", "enum": ["maps", "instagram", "threads", "tiktok", "wa_group", "fb_group", "tg_group"]},
         "keyword": {"type": "string"}, "kota": {"type": "string"},
         "jumlah": {"type": "integer"},
         "akun_operator": {"type": "string"},
         "group_id": {"type": "string"},
         "usernames": {"type": "array", "items": {"type": "string"}}},
        "required": ["sumber"]}},
    {"name": "scrape_status",
     "description": "Status + progres + metering satu job scrape/enrichment. B-5: info akun operator yang dipakai job (bila ada).",
     "inputSchema": {"type": "object", "properties": {
         "job_id": {"type": "string"}}, "required": ["job_id"]}},
    {"name": "scrape_pause",
     "description": "Jeda job scrape/enrichment yang sedang berjalan.",
     "inputSchema": {"type": "object", "properties": {
         "job_id": {"type": "string"}}, "required": ["job_id"]}},
    {"name": "scrape_resume",
     "description": "Lanjutkan job scrape/enrichment yang sedang jeda.",
     "inputSchema": {"type": "object", "properties": {
         "job_id": {"type": "string"}}, "required": ["job_id"]}},
    {"name": "scrape_cancel",
     "description": "Batalkan job scrape/enrichment (matikan worker + tandai dibatalkan).",
     "inputSchema": {"type": "object", "properties": {
         "job_id": {"type": "string"}}, "required": ["job_id"]}},
    {"name": "scrape_validate",
     "description": "Periksa ulang hasil job: dedup + field wajib + laporan mutu.",
     "inputSchema": {"type": "object", "properties": {
         "job_id": {"type": "string"}}, "required": ["job_id"]}},
    {"name": "scrape_pemakaian",
     "description": "Metering satu job: pemakaian terukur + biaya + biaya per kontak (B-4).",
     "inputSchema": {"type": "object", "properties": {
         "job_id": {"type": "string"}}, "required": ["job_id"]}},
    {"name": "scrape_social",
     "description": "Cari akun PUBLIK di media sosial (instagram/threads/tiktok) — read-only, maks 10 akun/job. TikTok memakai daftar username, bukan kata kunci. B-5: akun_operator opsional (rotasi otomatis bila kosong).",
     "inputSchema": {"type": "object", "properties": {
         "platform": {"type": "string", "enum": ["instagram", "threads", "tiktok"]},
         "keyword": {"type": "string"}, "kota": {"type": "string"},
         "jumlah": {"type": "integer"},
         "akun_operator": {"type": "string"},
         "usernames": {"type": "array", "items": {"type": "string"}}},
        "required": ["platform"]}},
    {"name": "scrape_wa_group",
     "description": "Pratinjau peserta satu grup WhatsApp (sesi operator crm-pilot via WAHA) — TANPA menulis DB. Peserta hanya memberi nomor (nama tidak tersedia dari WAHA); nomor operator sendiri dikecualikan. Return baris kanonis + ringkasan (total/valid/baru/sudah_ada). Simpan ke DB lewat scrape_start sumber wa_group + simpan hasil job.",
     "inputSchema": {"type": "object", "properties": {
         "group_id": {"type": "string"},
         "jumlah": {"type": "integer"}},
        "required": ["group_id"]}},
    {"name": "scrape_fb_group",
     "description": "Pratinjau penulis + komentator postingan satu grup Facebook yang dikelola Patria (via facebook-cli) — TANPA menulis DB. Hanya nama + profil Facebook; tanpa telepon, jadi barisnya belum bisa disimpan sebagai lead (tanpa_telepon) sebelum ada nomor. Return baris kanonis + ringkasan.",
     "inputSchema": {"type": "object", "properties": {
         "group_id": {"type": "string"},
         "jumlah": {"type": "integer"}},
        "required": ["group_id"]}},
    {"name": "scrape_telegram_group",
     "description": "Pratinjau peserta satu grup Telegram (sesi wizard Telethon /telegram-wizard) — TANPA menulis DB. Nama + username Telegram (t.me/<username>); nomor telepon umumnya tidak ditampilkan Telegram (privasi), jadi baris tanpa nomor belum bisa disimpan sebagai lead (tanpa_telepon) sebelum ada nomor. Return baris kanonis + ringkasan (total/valid/tanpa_telepon/baru/sudah_ada). Simpan ke DB lewat scrape_start sumber tg_group + simpan hasil job.",
     "inputSchema": {"type": "object", "properties": {
         "group_id": {"type": "string"},
         "jumlah": {"type": "integer"}},
        "required": ["group_id"]}},
    {"name": "enrichment_start",
     "description": "Pesan job enrichment (preset Resto lengkap / Hemat) atas lead contoh atau satu sumber.",
     "inputSchema": {"type": "object", "properties": {
         "preset": {"type": "string"}, "sumber": {"type": "string"},
         "lead_ids": {"type": "array", "items": {"type": "string"}},
         "batas": {"type": "integer"}}, "required": ["preset"]}},
    {"name": "enrichment_preview",
     "description": "Pratinjau preset enrichment pada 5 lead contoh — tanpa menulis apa pun. Setujui dulu sebelum enrichment_start.",
     "inputSchema": {"type": "object", "properties": {
         "preset": {"type": "string"}, "sumber": {"type": "string"},
         "lead_ids": {"type": "array", "items": {"type": "string"}},
         "batas": {"type": "integer"}}, "required": ["preset"]}},
    {"name": "enrichment_cancel",
     "description": "Batalkan job enrichment yang sedang berjalan.",
     "inputSchema": {"type": "object", "properties": {
         "job_id": {"type": "string"}}, "required": ["job_id"]}},
    {"name": "enrichment_preset",
     "description": "Daftar preset enrichment, atau simpan preset baru (aksi=daftar/simpan).",
     "inputSchema": {"type": "object", "properties": {
         "aksi": {"type": "string", "enum": ["daftar", "simpan"]},
         "nama": {"type": "string"},
         "langkah": {"type": "array", "items": {"type": "string"}}}}},
    {"name": "flow_daftar",
     "description": "Daftar flow scrape di katalog (data/flows/).",
     "inputSchema": {"type": "object", "properties": {}}},
    {"name": "flow_pasang",
     "description": "Pasang satu flow dari katalog — satu klik membuat job dari parameter flow itu.",
     "inputSchema": {"type": "object", "properties": {
         "nama": {"type": "string"}}, "required": ["nama"]}},
    {"name": "flow_simpan",
     "description": "Simpan konfigurasi pencarian sebagai flow baru di katalog.",
     "inputSchema": {"type": "object", "properties": {
         "nama": {"type": "string"}, "sumber": {"type": "string"},
         "parameter": {"type": "object"}, "deskripsi": {"type": "string"},
         "preset_enrichment": {"type": "string"}},
        "required": ["nama", "sumber"]}},
    {"name": "mutu_sumber",
     "description": "Laporan mutu sumber dari label intent balasan (per sumber+mode).",
     "inputSchema": {"type": "object", "properties": {
         "sumber": {"type": "string"}, "mode": {"type": "string"}}}},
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


def _pesan_lisensi(st: dict) -> str:
    """Pesan penolakan gerbang lisensi, bahasa biasa (R19)."""
    alasan = st["alasan"]
    if alasan == "kedaluwarsa":
        return ("Lisensi CRM Studio (tier %s) kedaluwarsa pada %s. "
                "Perpanjang lisensinya untuk memakai tool lagi — "
                "dashboard tetap bisa dibaca." %
                (st["tier"], st["kedaluwarsa"].isoformat()))
    if alasan == "dicabut":
        return ("Kode lisensi ini sudah dicabut. Hubungi Patria untuk "
                "kode pengganti.")
    if alasan in ("format", "palsu"):
        return ("Kode lisensi tidak valid (tanda tangan tidak cocok). "
                "Periksa tempelan kodenya, atau minta kode baru.")
    if alasan == "kunci":
        return ("Kunci publik lisensi belum dikonfigurasi di paket ini — "
                "hubungi Patria.")
    return ("Lisensi CRM Studio belum diaktifkan. Buka Studio → "
            "Pengaturan → Lisensi, pilih tier (C Rp600.000, B Rp1.000.000, "
            "A Rp1.500.000 per tahun), bayar, lalu tempel kode lisensinya. "
            "Akun owner BINDER tidak butuh lisensi.")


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
    # ---- Fase 4 B-1/B-3/B-4/B-7 + S-Sosial ----
    if nama == "scrape_start":
        sumber = args["sumber"]
        params = {"keyword": args.get("keyword") or "",
                  "kota": args.get("kota") or "Surabaya",
                  "jumlah": int(args.get("jumlah") or 10)}
        if args.get("group_id"):
            params["group_id"] = args["group_id"]
        if args.get("usernames"):
            params["usernames"] = list(args["usernames"])
        job_id = jobs_mod.buat_job_db(
            sumber, params, akun_operator_id=args.get("akun_operator"))
        job = jobs_mod.baca_job_db(job_id) or {}
        return {"job_id": job_id, "sumber": sumber, "status": "antre",
                "akun_operator_id": job.get("akun_operator_id"),
                "akun": jobs_mod.info_akun_job(job)}
    if nama == "scrape_wa_group":
        return jobs_mod.pratinjau_wa_group(
            args["group_id"], int(args.get("jumlah") or 50))
    if nama == "scrape_fb_group":
        return jobs_mod.pratinjau_fb_group(
            args["group_id"], int(args.get("jumlah") or 5))
    if nama == "scrape_telegram_group":
        return jobs_mod.pratinjau_tg_group(
            args["group_id"], int(args.get("jumlah") or 50))
    if nama == "scrape_social":
        sumber = args["platform"]
        params = {"keyword": args.get("keyword") or "",
                  "kota": args.get("kota") or "Surabaya",
                  "jumlah": int(args.get("jumlah") or 10)}
        if args.get("usernames"):
            params["usernames"] = list(args["usernames"])
        if sumber == "tiktok" and not params.get("usernames"):
            raise ValueError("TikTok memakai daftar usernames, bukan kata kunci "
                             "(tidak ada pencarian kata kunci tanpa login)")
        job_id = jobs_mod.buat_job_db(
            sumber, params, akun_operator_id=args.get("akun_operator"))
        job = jobs_mod.baca_job_db(job_id) or {}
        return {"job_id": job_id, "sumber": sumber, "status": "antre",
                "akun_operator_id": job.get("akun_operator_id"),
                "akun": jobs_mod.info_akun_job(job)}
    if nama == "scrape_status":
        job = jobs_mod.baca_job_db(args["job_id"])
        if job is None:
            raise ValueError(f"job tidak ditemukan: {args['job_id']}")
        return {"job": job, "akun": jobs_mod.info_akun_job(job)}
    if nama == "scrape_pause":
        return {"job": jobs_mod.jeda_job_db(args["job_id"])}
    if nama == "scrape_resume":
        return {"job": jobs_mod.lanjut_job_db(args["job_id"])}
    if nama == "scrape_cancel":
        return {"job": jobs_mod.batalkan_job_db(args["job_id"])}
    if nama == "scrape_validate":
        return jobs_mod.scrape_validate_db(args["job_id"])
    if nama == "scrape_pemakaian":
        job = jobs_mod.baca_job_db(args["job_id"])
        if job is None:
            raise ValueError(f"job tidak ditemukan: {args['job_id']}")
        meter = scrape_mod.hitung_metering(job.get("hasil") or [],
                                           job.get("sumber") or "")
        return {"job_id": job["id"], "sumber": job.get("sumber"),
                "status": job.get("status"),
                "pemakaian_terukur": job.get("pemakaian_terukur"),
                "biaya_usd": float(job.get("biaya_usd") or 0),
                "biaya_per_kontak": float(job.get("biaya_per_kontak") or 0),
                "penjelasan": meter["penjelasan"]}
    if nama == "enrichment_preview":
        return enrich_mod.pratinjau(
            args["preset"], lead_ids=args.get("lead_ids"),
            sumber=args.get("sumber"), batas=int(args.get("batas") or 5))
    if nama == "enrichment_start":
        b = args.get("batas")
        job_id = enrich_mod.mulai_job_enrichment(
            args["preset"], lead_ids=args.get("lead_ids"),
            sumber=args.get("sumber"),
            batas=int(b) if b is not None else None)
        return {"job_id": job_id, "preset": args["preset"], "status": "antre"}
    if nama == "enrichment_cancel":
        return {"job": jobs_mod.batalkan_job_db(args["job_id"])}
    if nama == "enrichment_preset":
        if (args.get("aksi") or "daftar") == "simpan":
            return enrich_mod.simpan_preset(args["nama"],
                                            args.get("langkah") or [])
        return {"preset": enrich_mod.daftar_preset()}
    if nama == "flow_daftar":
        return {"flow": flows_mod.daftar_flow()}
    if nama == "flow_pasang":
        job_id = flows_mod.pasang_flow(args["nama"])
        return {"job_id": job_id, "flow": args["nama"], "status": "antre"}
    if nama == "flow_simpan":
        return flows_mod.simpan_flow({
            "nama": args["nama"], "sumber": args["sumber"],
            "parameter": args.get("parameter") or {},
            "deskripsi": args.get("deskripsi") or "",
            "preset_enrichment": args.get("preset_enrichment")})
    if nama == "mutu_sumber":
        return scrape_mod.laporan_mutu_sumber(sumber=args.get("sumber"),
                                              mode=args.get("mode"))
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
                "serverInfo": {"name": "crm-studio", "version": "0.7.1"}}})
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
                # R19 — gerbang lisensi: SEMUA tools/call dijaga. Tanpa
                # lisensi aktif, tolak dengan pesan bahasa biasa (bukan
                # traceback). initialize + tools/list tetap terbuka.
                st = lisensi.status_lisensi()
                if not st["aktif"]:
                    _kirim({"jsonrpc": "2.0", "id": req_id, "result": {
                        "content": [{"type": "text",
                                     "text": "ERROR: " + _pesan_lisensi(st)}],
                        "isError": True}})
                    continue
                hasil = _panggil(params.get("name"), params.get("arguments") or {})
                _kirim({"jsonrpc": "2.0", "id": req_id, "result": {
                    "content": [{"type": "text",
                                 "text": json.dumps(hasil, ensure_ascii=False)}]}})
            except (ValueError, SystemExit, OSError) as e:
                # v0.7.1: OSError (mis. FileNotFoundError code/.env yang
                # hilang) jadi isError bersih — proses MCP tidak boleh mati
                # dengan traceback saat .env tidak ada.
                _kirim({"jsonrpc": "2.0", "id": req_id, "result": {
                    "content": [{"type": "text", "text": f"ERROR: {e}"}],
                    "isError": True}})
        else:
            if req_id is not None:
                _error(req_id, -32601, f"method tidak dikenal: {method}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
