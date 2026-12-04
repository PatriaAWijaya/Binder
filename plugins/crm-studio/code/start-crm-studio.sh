#!/usr/bin/env bash
# start-crm-studio.sh — Nyalakan seluruh stack CRM Studio (idempotent).
# Urutan: Postgres -> (pulihkan DB bila hilang) -> migrasi -> WAHA ->
# webhook -> Studio. Dipakai sesudah VM restart (Postgres + WAHA + webhook
# + Studio TIDAK auto-start sendiri) dan oleh unit systemd crm-studio.
# Semua log dalam WIB. Keluar 0 bila semua komponen sehat, 1 bila ada yang gagal.
set -u
cd "$(dirname "$0")"
CODE_DIR="$PWD"
export TZ=Asia/Jakarta
LOG() { echo "[$(date '+%Y-%m-%d %H:%M:%S WIB')] $*"; }
GAGAL=0

# 1. Postgres ---------------------------------------------------------------
if pg_isready -q 2>/dev/null; then
    LOG "Postgres: sudah jalan"
else
    LOG "Postgres: menyalakan cluster 16/main ..."
    if pg_ctlcluster 16 main start 2>&1 | tail -2; then
        :
    fi
    for i in $(seq 1 30); do pg_isready -q 2>/dev/null && break; sleep 1; done
    if pg_isready -q 2>/dev/null; then LOG "Postgres: jalan"; else LOG "Postgres: GAGAL"; GAGAL=1; fi
fi

# 2. Database (pulihkan bila hilang) + migrasi -------------------------------
if [ "$GAGAL" = 0 ]; then
    if su postgres -c "psql -t -A -c \"SELECT 1 FROM pg_database WHERE datname='crm_studio'\"" 2>/dev/null | grep -q 1; then
        LOG "Database crm_studio: ada"
    else
        LOG "Database crm_studio: HILANG — menjalankan recover_db.py ..."
        python3 recover_db.py || GAGAL=1
    fi
fi
if [ "$GAGAL" = 0 ]; then
    for mig in sql/002_fase2.sql sql/003_fase3.sql sql/004_fase5.sql sql/005_media.sql sql/006_multiakun.sql sql/007_fase4.sql sql/008_b5.sql sql/009_tunda.sql; do
        PGPASSWORD=$(grep '^CRM_DB_PASSWORD=' .env | cut -d= -f2-) \
            psql -h 127.0.0.1 -U crm_studio -d crm_studio -v ON_ERROR_STOP=1 -q -f "$mig" \
            >/dev/null 2>&1 || { LOG "Migrasi $mig: GAGAL"; GAGAL=1; }
    done
    LOG "Migrasi 002/003/004/005/006: diterapkan"
fi

# 3. WAHA (port 3000) ---------------------------------------------------------
WAHA_DIR="$HOME/workspace/wacrm-work"
if curl -s -m 5 -o /dev/null http://127.0.0.1:3000/ 2>/dev/null; then
    LOG "WAHA: sudah jalan (port 3000 menjawab)"
else
    LOG "WAHA: menyalakan node dist/main ..."
    # WAHA membaca kunci API dari env WAHA_API_KEY; TANPA env ini, WAHA
    # auto-generate kredensial acak saat start (terbukti 30 Nov 2026) dan
    # kunci di code/.env.waha ditolak 401. Pakai kunci kanonik dari berkas itu.
    # Engine dipilih via env WHATSAPP_DEFAULT_ENGINE (bukan payload create —
    # terbukti: create dengan config.engine diabaikan, sesi jalan WEBJS lalu
    # FAILED); NOWEB adalah satu-satunya engine yang jalan di VM ini.
    WAHA_KEY=$(grep '^WAHA_API_KEY=' .env.waha 2>/dev/null | cut -d= -f2-)
    if [ -z "$WAHA_KEY" ]; then
        LOG "WAHA: GAGAL — WAHA_API_KEY tidak ditemukan di code/.env.waha"
        GAGAL=1
    else
        nohup env WAHA_API_KEY="$WAHA_KEY" WHATSAPP_DEFAULT_ENGINE=NOWEB bash -c "cd '$WAHA_DIR' && exec node dist/main" > "$CODE_DIR/waha/waha.log" 2>&1 &
        WAHA_DIMULAI=1
    fi
    if [ "${WAHA_DIMULAI:-0}" = 1 ]; then
        for i in $(seq 1 60); do curl -s -m 5 -o /dev/null http://127.0.0.1:3000/ 2>/dev/null && break; sleep 1; done
        if curl -s -m 5 -o /dev/null http://127.0.0.1:3000/ 2>/dev/null; then LOG "WAHA: jalan"; else LOG "WAHA: GAGAL"; GAGAL=1; fi
    fi
fi

# 3b. Sesi crm-pilot (registry WAHA hanya di memori — restart server
# mengosongkannya; pulihkan_sesi_waha.py membuat ulang + mendaftarkan
# webhook + start; kredensial lama dipakai lagi bila masih sah).
if [ "$GAGAL" = 0 ]; then
    python3 pulihkan_sesi_waha.py || {
        KODE=$?
        if [ "$KODE" = 2 ]; then
            LOG "Sesi crm-pilot: SCAN_QR_CODE — butuh Patria scan QR baru (bukan kegagalan stack)"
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
    nohup python3 webhook_server.py > waha/webhook.log 2>&1 &
    sleep 3
    if curl -s -m 5 http://127.0.0.1:3200/health 2>/dev/null | grep -q '"ok": true'; then LOG "Webhook: jalan"; else LOG "Webhook: GAGAL"; GAGAL=1; fi
fi

# 5. Studio (port 3300) -------------------------------------------------------
if [ ! -f .env.studio ]; then
    python3 -c "import secrets; print('STUDIO_TOKEN=' + secrets.token_hex(16))" > .env.studio
    chmod 600 .env.studio
    LOG "Studio: token baru dibuat di code/.env.studio (mode 600)"
fi
if curl -s -m 5 http://127.0.0.1:3300/health 2>/dev/null | grep -q '"ok": true'; then
    LOG "Studio: sudah jalan (port 3300)"
else
    LOG "Studio: menyalakan studio_server.py ..."
    export STUDIO_TOKEN
    STUDIO_TOKEN=$(grep '^STUDIO_TOKEN=' .env.studio | cut -d= -f2-)
    nohup python3 studio_server.py > data/studio.log 2>&1 &
    sleep 3
    if curl -s -m 5 http://127.0.0.1:3300/health 2>/dev/null | grep -q '"ok": true'; then LOG "Studio: jalan"; else LOG "Studio: GAGAL"; GAGAL=1; fi
fi

# 6. Ringkasan ----------------------------------------------------------------
LOG "--- STATUS AKHIR ---"
./status-crm-studio.sh
exit "$GAGAL"
