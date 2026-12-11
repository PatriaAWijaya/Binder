#!/usr/bin/env bash
# start-macos.sh — Nyalakan stack CRM Studio di macOS (Apple Silicon/Intel).
# Varian Mac dari start-linux.sh (Fase A lintas platform, tanpa ubah arsitektur).
# Dijalankan sebagai user macOS biasa (BUKAN root, TANPA su/useradd):
#   bash code/start-macos.sh [--tanpa-suara]
# Perbedaan vs Linux (sengaja):
#   - Postgres Homebrew (postgresql@16) via pg_ctl langsung — data dir
#     /opt/homebrew/var/postgresql@16 (milik user, tanpa su postgres);
#     `brew services` TIDAK dipakai (service plist belum tentu terpasang).
#   - node + python3 via PATH absolut (PATH shell SSH macOS minimal:
#     /usr/local/bin/python3 3.13, /usr/local/bin/node 24; `python3` polos
#     adalah 3.9.6 dan `brew`/`node` tidak ada di PATH SSH biasa).
#   - TANPA Asterisk / server suara / worker suara — Asterisk Linux-only;
#     macOS SELALU jalan mode tanpa-suara (flag --tanpa-suara diterima
#     demi keseragaman antarmuka, tapi tidak mengubah apa pun).
#   - TANPA proxy CLI sosial (cli_proxy + socket privsep Hatch hanya ada
#     di VM) — scrape FB/IG/Threads di Mac gagal cepat dengan pesan jelas
#     (lihat _panggil_cli); bukan menggantung.
#   - WAHA dari $HOME/wacrm-work (clone PatriaAWijaya/WA-CRM + npm ci +
#     npm run build, lihat docs/PANDUAN-MAC.md); kunci API FRESH dari
#     code/.env.waha instalasi Mac (JANGAN salin .env.waha VM).
# Semua log dalam WIB. Keluar 0 bila semua komponen sehat, 1 bila ada yang gagal.
set -u
cd "$(dirname "$0")"
CODE_DIR="$PWD"
export TZ=Asia/Jakarta
export PATH="/opt/homebrew/opt/postgresql@16/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"
# macOS 26 + Postgres 16 via SSH: LANG/LC_ALL kosong membuat postmaster
# gagal "postmaster became multithreaded during startup" (terverifikasi
# 9 Des 2026) — set locale valid eksplisit sebelum apa pun menyentuh Postgres.
export LC_ALL=en_US.UTF-8
export LANG=en_US.UTF-8
LOG() { echo "[$(date '+%Y-%m-%d %H:%M:%S WIB')] $*"; }
GAGAL=0

# 0. Deteksi python3 (>= 3.12) + node — path absolut dulu, PATH belakangan.
PY=""
for c in /usr/local/bin/python3 /opt/homebrew/bin/python3; do
    if [ -x "$c" ] && "$c" -c "import sys; sys.exit(0 if sys.version_info >= (3, 12) else 1)" 2>/dev/null; then PY="$c"; break; fi
done
[ -n "$PY" ] || PY="$(command -v python3 || true)"
if [ -z "$PY" ] || ! "$PY" -c "import sys; sys.exit(0 if sys.version_info >= (3, 12) else 1)" 2>/dev/null; then
    LOG "Python: GAGAL — butuh python3 >= 3.12 (/usr/local/bin/python3 atau Homebrew)"
    exit 1
fi
NODE="$(command -v node || true)"
if [ -z "$NODE" ]; then
    LOG "Node: GAGAL — butuh node (WAHA) di /usr/local/bin/node atau /opt/homebrew/bin/node"
    exit 1
fi
LOG "Python: $PY ($("$PY" --version 2>&1))"
LOG "Node: $NODE ($("$NODE" --version 2>&1))"
LOG "Mode tanpa-suara: selalu aktif di macOS (Asterisk Linux-only) — panggilan suara tidak tersedia"

# 1. Postgres (Homebrew postgresql@16, pg_ctl langsung) ----------------------
PG_DATA="/opt/homebrew/var/postgresql@16"
PG_CTL="$(command -v pg_ctl || true)"
if pg_isready -q 2>/dev/null; then
    LOG "Postgres: sudah jalan"
elif [ ! -f "$PG_DATA/PG_VERSION" ]; then
    LOG "Postgres: GAGAL — cluster belum ada di $PG_DATA (jalankan install.sh dulu / lihat docs/PANDUAN-MAC.md)"
    GAGAL=1
elif [ -z "$PG_CTL" ]; then
    LOG "Postgres: GAGAL — pg_ctl tidak ditemukan (Postgres Homebrew belum terpasang?)"
    GAGAL=1
else
    LOG "Postgres: menyalakan (pg_ctl -D $PG_DATA) ..."
    "$PG_CTL" -D "$PG_DATA" -l "$PG_DATA/logfile" start >/dev/null 2>&1 || true
    for i in $(seq 1 30); do pg_isready -q 2>/dev/null && break; sleep 1; done
    if pg_isready -q 2>/dev/null; then LOG "Postgres: jalan"; else LOG "Postgres: GAGAL (cek $PG_DATA/logfile)"; GAGAL=1; fi
fi

# 2. Database (pulihkan bila hilang) + migrasi -------------------------------
# recover_db.py mendeteksi Darwin sendiri (tanpa `su postgres` — user macOS
# adalah superuser cluster Homebrew-nya).
if [ "$GAGAL" = 0 ]; then
    if psql -d postgres -t -A -c "SELECT 1 FROM pg_database WHERE datname='crm_studio'" 2>/dev/null | grep -q 1; then
        LOG "Database crm_studio: ada"
    else
        LOG "Database crm_studio: HILANG — menjalankan recover_db.py ..."
        # Paket tidak membawa CSV pilot (data/resto-surabaya.csv) — bila
        # CSV tidak ada, pulihkan skema saja (--tanpa-data-pilot).
        if [ -f "$CODE_DIR/data/resto-surabaya.csv" ]; then
            "$PY" recover_db.py || GAGAL=1
        else
            "$PY" recover_db.py --tanpa-data-pilot || GAGAL=1
        fi
    fi
fi
if [ "$GAGAL" = 0 ]; then
    MIGRASI_GAGAL=0
    for mig in sql/002_fase2.sql sql/003_fase3.sql sql/004_fase5.sql sql/005_media.sql sql/006_multiakun.sql sql/007_fase4.sql sql/008_b5.sql sql/009_tunda.sql sql/010_lengkapi.sql sql/011_telepon_lain.sql sql/012_balasan_realtime.sql sql/013_panggilan_suara.sql; do
        PGPASSWORD=$(grep '^CRM_DB_PASSWORD=' .env | cut -d= -f2-) \
            psql -h 127.0.0.1 -U crm_studio -d crm_studio -v ON_ERROR_STOP=1 -q -f "$mig" \
            >/dev/null 2>&1 || { LOG "Migrasi $mig: GAGAL"; GAGAL=1; MIGRASI_GAGAL=1; }
    done
    if [ "$MIGRASI_GAGAL" = 0 ]; then LOG "Migrasi 002-013: diterapkan"; else LOG "Migrasi: ADA YANG GAGAL (lihat di atas)"; fi
fi

# 3. WAHA (port 3000) ---------------------------------------------------------
# Direktori runtime belum tentu ada di instalasi paket — buat dulu.
mkdir -p "$CODE_DIR/waha" "$CODE_DIR/data"
WAHA_DIR="$HOME/wacrm-work"
if curl -s -m 5 -o /dev/null http://127.0.0.1:3000/ 2>/dev/null; then
    LOG "WAHA: sudah jalan (port 3000 menjawab)"
elif [ ! -f "$WAHA_DIR/dist/main.js" ]; then
    LOG "WAHA: GAGAL — $WAHA_DIR/dist/main.js tidak ada (clone + npm ci + npm run build dulu, lihat docs/PANDUAN-MAC.md)"
    GAGAL=1
else
    LOG "WAHA: menyalakan node dist/main ..."
    WAHA_KEY=$(grep '^WAHA_API_KEY=' .env.waha 2>/dev/null | cut -d= -f2-)
    if [ -z "$WAHA_KEY" ]; then
        LOG "WAHA: GAGAL — WAHA_API_KEY tidak ditemukan di code/.env.waha"
        GAGAL=1
    else
        nohup env WAHA_API_KEY="$WAHA_KEY" WHATSAPP_DEFAULT_ENGINE=NOWEB bash -c "cd '$WAHA_DIR' && exec '$NODE' dist/main" > "$CODE_DIR/waha/waha-mac.log" 2>&1 &
        for i in $(seq 1 90); do curl -s -m 5 -o /dev/null http://127.0.0.1:3000/ 2>/dev/null && break; sleep 1; done
        if curl -s -m 5 -o /dev/null http://127.0.0.1:3000/ 2>/dev/null; then LOG "WAHA: jalan"; else LOG "WAHA: GAGAL (cek waha/waha-mac.log)"; GAGAL=1; fi
    fi
fi

# 3b. Sesi crm-pilot — registry WAHA hanya di memori; pulihkan_sesi_waha.py
# membuat ulang + mendaftarkan webhook + start. Di instalasi Mac yang baru
# belum ada sesi lama: hasilnya SCAN_QR_CODE (exit 2) — BUKAN kegagalan
# stack; JANGAN scan QR nomor produksi di sini (uji stack saja).
if [ "$GAGAL" = 0 ]; then
    "$PY" pulihkan_sesi_waha.py || {
        KODE=$?
        if [ "$KODE" = 2 ]; then
            LOG "Sesi crm-pilot: SCAN_QR_CODE — instalasi Mac baru belum punya sesi (bukan kegagalan; jangan pairing nomor produksi untuk uji stack)"
        else
            LOG "Sesi crm-pilot: pemulihan gagal (exit $KODE)"
            GAGAL=1
        fi
    }
fi

# 4. Webhook (port 3200) ------------------------------------------------------
if curl -s -m 5 http://127.0.0.1:3200/health 2>/dev/null | grep -q '"ok": true'; then
    LOG "Webhook: sudah jalan (port 3200)"
else
    LOG "Webhook: menyalakan webhook_server.py ..."
    nohup "$PY" webhook_server.py > waha/webhook-mac.log 2>&1 &
    sleep 3
    if curl -s -m 5 http://127.0.0.1:3200/health 2>/dev/null | grep -q '"ok": true'; then LOG "Webhook: jalan"; else LOG "Webhook: GAGAL"; GAGAL=1; fi
fi

# 4b. Proxy CLI sosial — DILEWATI di macOS (VM-only, lihat header).
LOG "Proxy CLI: dilewati di macOS (tidak ada broker Hatch; scrape FB/IG/Threads gagal cepat dengan pesan jelas, bukan menggantung)"

# 5. Studio (port 3300) -------------------------------------------------------
if [ ! -f .env.studio ]; then
    "$PY" -c "import secrets; print('STUDIO_TOKEN=' + secrets.token_hex(16))" > .env.studio
    chmod 600 .env.studio
    LOG "Studio: token baru dibuat di code/.env.studio (mode 600)"
fi
if curl -s -m 5 http://127.0.0.1:3300/health 2>/dev/null | grep -q '"ok": true'; then
    LOG "Studio: sudah jalan (port 3300)"
else
    LOG "Studio: menyalakan studio_server.py ..."
    STUDIO_TOKEN="$(grep '^STUDIO_TOKEN=' .env.studio | cut -d= -f2-)"
    nohup env STUDIO_TOKEN="$STUDIO_TOKEN" "$PY" studio_server.py > data/studio-mac.log 2>&1 &
    sleep 3
    if curl -s -m 5 http://127.0.0.1:3300/health 2>/dev/null | grep -q '"ok": true'; then LOG "Studio: jalan"; else LOG "Studio: GAGAL (cek data/studio-mac.log)"; GAGAL=1; fi
fi

# 5b. Worker balasan real-time — jalan seperti Studio (cek PID file).
if [ -f "$CODE_DIR/data/balasan-realtime.pid" ] && kill -0 "$(cat "$CODE_DIR/data/balasan-realtime.pid")" 2>/dev/null; then
    LOG "Worker balasan: sudah jalan (PID $(cat "$CODE_DIR/data/balasan-realtime.pid"))"
else
    LOG "Worker balasan: menyalakan balasan_realtime.py ..."
    nohup "$PY" balasan_realtime.py > data/balasan-realtime-mac.out.log 2>&1 &
    sleep 3
    if [ -f "$CODE_DIR/data/balasan-realtime.pid" ] && kill -0 "$(cat "$CODE_DIR/data/balasan-realtime.pid")" 2>/dev/null; then LOG "Worker balasan: jalan"; else LOG "Worker balasan: GAGAL (cek data/balasan-realtime-mac.out.log)"; GAGAL=1; fi
fi

# 5c. Suara — TIDAK ADA di macOS (lihat header). Pesan sudah dicatat di atas.

# 6. Ringkasan ----------------------------------------------------------------
LOG "--- STATUS AKHIR ---"
./status-crm-studio.sh
exit "$GAGAL"
