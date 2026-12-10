#!/usr/bin/env bash
# start-wsl.sh — Nyalakan stack CRM Studio di WSL2 (Ubuntu/Debian).
# Varian WSL2 dari start-linux.sh (Fase B lintas platform, vonis Patria
# 10 Des 2026: Windows WSL2 saja; Windows native TIDAK dibangun).
# WSL2 = Linux penuh: apt, pg_ctlcluster, Asterisk, dan cli_proxy semua
# bisa jalan — jadi skrip ini hanya memverifikasi lingkungan WSL2 lalu
# mendelegasikan ke start-linux.sh. Tanpa flag, suara JALAN bila Asterisk
# terpasang (batas tanpa-suara hanya berlaku untuk Mac/Windows native,
# BUKAN WSL2); flag --tanpa-suara tetap didukung untuk host tanpa Asterisk.
# Dijalankan dari dalam WSL2 sebagai root ATAU user biasa dengan sudo:
#   bash code/start-wsl.sh [--tanpa-suara]
# Catatan WSL2: Postgres + WAHA + webhook + Studio semua di dalam WSL2;
# dari Windows, Studio dijangkau lewat http://localhost:3300 (WSL2
# meneruskan localhost ke Windows). WAHA NOWEB butuh pairing QR sekali
# di instalasi pertama (sesi tersimpan di $HOME/.waha, bukan nomor produksi
# VM — JANGAN pairing nomor produksi untuk uji stack).
set -u
cd "$(dirname "$0")"
CODE_DIR="$PWD"
export TZ=Asia/Jakarta
LOG() { echo "[$(date '+%Y-%m-%d %H:%M:%S WIB')] $*"; }

# Verifikasi lingkungan WSL2 — keras (exit 1), bukan peringatan:
# skrip ini HANYA untuk WSL2; Linux biasa pakai start-linux.sh,
# WSL1 harus naik ke WSL2 dulu (dari PowerShell: wsl --set-version <Distro> 2).
if [ -n "${WSL_DISTRO_NAME:-}" ]; then
    :
elif grep -qi microsoft /proc/sys/kernel/osrelease 2>/dev/null || grep -qi microsoft /proc/version 2>/dev/null; then
    :
else
    LOG "GAGAL: bukan WSL — jalankan start-linux.sh untuk Linux biasa (lihat docs/PANDUAN-WSL2.md)"
    exit 1
fi
if grep -qi "microsoft-standard-WSL2" /proc/sys/kernel/osrelease 2>/dev/null; then
    :
elif grep -qi microsoft /proc/sys/kernel/osrelease 2>/dev/null; then
    LOG "GAGAL: ini WSL1, bukan WSL2 — naikkan dulu dari PowerShell: wsl --set-version ${WSL_DISTRO_NAME:-Ubuntu} 2"
    exit 1
fi
# Distro yang didukung: Ubuntu 24.04 / Debian 12 (per panduan). Distro lain
# hanya diperingatkan — start-linux.sh punya fallback pg_ctl generik.
if [ -r /etc/os-release ]; then
    # shellcheck disable=SC1091
    . /etc/os-release
    case "${ID:-}" in
        ubuntu|debian) ;;
        *) LOG "PERINGATAN: distro ${ID:-tak dikenal} — panduan memakai Ubuntu 24.04 / Debian 12; lanjut apa adanya" ;;
    esac
fi
if ! command -v pg_ctlcluster >/dev/null 2>&1 && ! command -v pg_ctl >/dev/null 2>&1; then
    LOG "Postgres: GAGAL — pg_ctlcluster/pg_ctl tidak ditemukan (jalankan install.sh dulu, lihat docs/PANDUAN-WSL2.md)"
    exit 1
fi

# Teruskan flag --tanpa-suara dengan benar: start-linux.sh hanya membaca
# $1, jadi normalisasi argumen dulu — tolak opsi yang tidak dikenal.
TANPA_SUARA=0
for arg in "$@"; do
    case "$arg" in
        --tanpa-suara) TANPA_SUARA=1 ;;
        -h|--help)
            echo "pakai: bash code/start-wsl.sh [--tanpa-suara]"
            echo "  --tanpa-suara  lewati Asterisk + server suara + worker suara"
            exit 0
            ;;
        *) LOG "GAGAL: opsi tidak dikenal: $arg (pakai: bash code/start-wsl.sh [--tanpa-suara])"; exit 2 ;;
    esac
done
if [ "$TANPA_SUARA" = 1 ]; then
    LOG "WSL2: lingkungan OK — mendelegasikan ke start-linux.sh --tanpa-suara"
    exec "$CODE_DIR/start-linux.sh" --tanpa-suara
else
    LOG "WSL2: lingkungan OK — mendelegasikan ke start-linux.sh (suara jalan bila Asterisk terpasang)"
    exec "$CODE_DIR/start-linux.sh"
fi
