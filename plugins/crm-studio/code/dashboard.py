#!/usr/bin/env python3
"""Modul crm-dashboard — Fase 5 (tools MCP: start_campaign, pause_campaign,
stop_campaign, campaign_stats).

Start default DRY-RUN (pola Studio Fase 4): mode kirim nyata HANYA bila
campaign punya approval batch (`aturan.batch_disetujui`); tanpa approval,
mode send DITOLAK dengan alasan (bukan diam-diam dry-run).
Pause/stop = kill switch (R9) via campaign_runner.minta_berhenti.
Stdlib saja. Semua waktu WIB (R6).
"""
import json
import os
import signal
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import campaign_runner as runner_mod  # noqa: E402
import crm_db as db  # noqa: E402

BASE = Path(__file__).resolve().parent


def _campaign(campaign_id: str) -> dict:
    camp = db.query_one("SELECT * FROM campaigns WHERE id = %s"
                        % db.esc(campaign_id))
    if camp is None:
        raise ValueError(f"campaign {campaign_id} tidak ditemukan")
    return camp


def _slug(nama: str) -> str:
    return "".join(c if c.isalnum() else "-" for c in nama.lower())


def start_campaign(campaign_id: str, mode: str = "dry-run") -> dict:
    """Jalankan campaign sebagai proses latar (runner).

    mode="dry-run" (default): runner --dry-run, status campaign TIDAK
    diubah (pola Studio Fase 4). mode="send": wajib approval batch;
    tanpa approval -> ditolak. Return {campaign, mode, pid}.
    """
    camp = _campaign(campaign_id)
    if mode not in ("dry-run", "send"):
        raise ValueError(f"mode tidak dikenal: {mode} (dry-run/send)")
    pid_lama = None
    pid_path = BASE / "data" / f"runner-{campaign_id}.pid"
    if pid_path.exists():
        try:
            pid_lama = int(pid_path.read_text().strip())
            os.kill(pid_lama, 0)
        except (ValueError, OSError):
            pid_lama = None
    if pid_lama:
        return {"campaign": camp["nama"], "status": "sudah_jalan",
                "pid": pid_lama, "mode": mode}
    kirim_nyata = (mode == "send")
    if kirim_nyata:
        aturan = camp.get("aturan") or {}
        if not aturan.get("batch_disetujui"):
            return {"campaign": camp["nama"], "status": "ditolak",
                    "alasan": "mode send butuh approval batch pertama "
                              "(aturan.batch_disetujui) — belum disetujui",
                    "mode": mode}
        # Fase 4 B-10: mode send ditolak dengan kalimat biasa bila tidak
        # ada pengirim siap (bukan galat). Dry-run TIDAK dicek — simulasi
        # tetap boleh jalan tanpa pengirim.
        import channels as channels_mod  # noqa: PLC0415 — lazy, hindari siklus
        siap, alasan = channels_mod.pengirim_siap_untuk_campaign(campaign_id)
        if not siap:
            return {"campaign": camp["nama"], "status": "ditolak",
                    "alasan": alasan, "mode": mode}
        db.exec_sql("UPDATE campaigns SET status = 'berjalan' WHERE id = %s"
                    % db.esc(campaign_id))
        runner_mod.stop_path(campaign_id).unlink(missing_ok=True)
    logf = open(BASE / "data" / f"studio-runner-{_slug(camp['nama'])}.log",
                "a", encoding="utf-8")
    proc = subprocess.Popen(
        [sys.executable, str(BASE / "campaign_runner.py"),
         "--campaign", camp["nama"], "--send" if kirim_nyata else "--dry-run"],
        stdout=logf, stderr=subprocess.STDOUT, start_new_session=True)
    pid_path.write_text(str(proc.pid))
    return {"campaign": camp["nama"], "status": "dimulai", "pid": proc.pid,
            "mode": "KIRIM NYATA" if kirim_nyata else "DRY-RUN"}


def pause_campaign(campaign_id: str) -> dict:
    """Jeda campaign (kill switch: status berhenti + file stop)."""
    camp = _campaign(campaign_id)
    runner_mod.minta_berhenti(campaign_id)
    return {"campaign": camp["nama"], "status": "berhenti",
            "catatan": "runner berhenti <60 detik (R9)"}


def stop_campaign(campaign_id: str) -> dict:
    """Hentikan campaign + matikan proses runner bila masih hidup."""
    camp = _campaign(campaign_id)
    runner_mod.minta_berhenti(campaign_id)
    pid_path = BASE / "data" / f"runner-{campaign_id}.pid"
    pid = None
    if pid_path.exists():
        try:
            pid = int(pid_path.read_text().strip())
            os.kill(pid, signal.SIGTERM)
        except (ValueError, OSError):
            pid = None
        pid_path.unlink(missing_ok=True)
    return {"campaign": camp["nama"], "status": "berhenti",
            "runner_dimatikan": pid}


def campaign_stats(campaign_id: str | None = None) -> dict:
    """Statistik campaign (satu campaign atau semua) — agregat dari DB."""
    where = ("WHERE c.id = %s" % db.esc(campaign_id)) if campaign_id else ""
    rows = db.query(
        "SELECT c.id, c.nama, c.channel, c.status, "
        "(SELECT count(*) FROM messages m WHERE m.campaign_id = c.id "
        " AND m.arah='keluar' AND m.status='terkirim') AS terkirim, "
        "(SELECT count(*) FROM messages m WHERE m.campaign_id = c.id "
        " AND m.arah='keluar' AND m.status='draf') AS draf, "
        "(SELECT count(*) FROM messages m WHERE m.campaign_id = c.id "
        " AND m.arah='masuk') AS dibalas, "
        "(SELECT count(*) FROM lead_stages ls WHERE ls.campaign_id = c.id "
        " AND ls.kategori='warm') AS warm, "
        "(SELECT count(*) FROM lead_stages ls WHERE ls.campaign_id = c.id "
        " AND ls.kategori='hot') AS hot FROM campaigns c " + where +
        " ORDER BY c.created_at")
    if campaign_id and not rows:
        raise ValueError(f"campaign {campaign_id} tidak ditemukan")
    return {"campaigns": rows}


def main() -> int:
    import argparse
    ap = argparse.ArgumentParser(description="crm-dashboard: kendali campaign")
    ap.add_argument("aksi", choices=["start", "pause", "stop", "stats"])
    ap.add_argument("--campaign", default=None)
    ap.add_argument("--mode", default="dry-run")
    args = ap.parse_args()
    if args.aksi == "start":
        if not args.campaign:
            print("--campaign wajib diisi untuk start")
            return 2
        print(json.dumps(start_campaign(args.campaign, mode=args.mode),
                         ensure_ascii=False, indent=2))
    elif args.aksi == "pause":
        print(json.dumps(pause_campaign(args.campaign),
                         ensure_ascii=False, indent=2))
    elif args.aksi == "stop":
        print(json.dumps(stop_campaign(args.campaign),
                         ensure_ascii=False, indent=2))
    else:
        print(json.dumps(campaign_stats(args.campaign),
                         ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
