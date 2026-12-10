#!/usr/bin/env bash
# start-linux.sh — Nyalakan seluruh stack CRM Studio di Linux (idempotent).
# Varian Linux dari start-crm-studio.sh (nama lama dipertahankan sebagai
# wrapper demi kompatibilitas: unit systemd + docs lama memanggil nama itu).
# Urutan: Postgres -> (pulihkan DB bila hilang) -> migrasi -> WAHA ->
# webhook -> Studio. Dipakai sesudah VM restart (Postgres + WAHA + webhook
# + Studio TIDAK auto-start sendiri) dan oleh unit systemd crm-studio.
# Semua log dalam WIB. Keluar 0 bila semua komponen sehat, 1 bila ada yang gagal.
# Flag: --tanpa-suara = lewati seluruh langkah suara (5c: Asterisk +
# server suara + worker suara) — untuk host tanpa Asterisk. Sisa stack
# tetap jalan; pesan yang jelas dicatat di log (Fase A lintas platform).
set -u
cd "$(dirname "$0")"
CODE_DIR="$PWD"
export TZ=Asia/Jakarta
LOG() { echo "[$(date '+%Y-%m-%d %H:%M:%S WIB')] $*"; }
GAGAL=0
TANPA_SUARA=0
if [ "${1:-}" = "--tanpa-suara" ]; then TANPA_SUARA=1; fi

# 1. Postgres ---------------------------------------------------------------
# Generik lintas distro Linux (Fase A): Debian/Ubuntu memakai pg_ctlcluster;
# distro lain (Fedora/Arch/dll.) memakai pg_ctl + datadir umum. Bila tidak
# ada yang cocok, gagal dengan pesan jelas (bukan menggantung).
nyalakan_postgres() {
    if command -v pg_ctlcluster >/dev/null 2>&1; then
        pg_ctlcluster 16 main start 2>&1 | tail -2
        return 0
    fi
    if command -v pg_ctl >/dev/null 2>&1; then
        for d in /var/lib/postgresql/*/main /var/lib/pgsql/data \
                 /var/lib/postgresql/data; do
            if [ -f "$d/PG_VERSION" ]; then
                pg_ctl -D "$d" -l "$d/logfile" start 2>&1 | tail -2
                return 0
            fi
        done
    fi
    return 1
}
if pg_isready -q 2>/dev/null; then
    LOG "Postgres: sudah jalan"
else
    LOG "Postgres: menyalakan ..."
    if nyalakan_postgres; then
        :
    fi
    for i in $(seq 1 30); do pg_isready -q 2>/dev/null && break; sleep 1; done
    if pg_isready -q 2>/dev/null; then LOG "Postgres: jalan"; else LOG "Postgres: GAGAL"; GAGAL=1; fi
fi

# 2. Database (pulihkan bila hilang) + migrasi -------------------------------
# Direktori runtime belum tentu ada di instalasi paket — buat dulu.
mkdir -p "$CODE_DIR/waha" "$CODE_DIR/data"
if [ "$GAGAL" = 0 ]; then
    if su postgres -c "psql -t -A -c \"SELECT 1 FROM pg_database WHERE datname='crm_studio'\"" 2>/dev/null | grep -q 1; then
        LOG "Database crm_studio: ada"
    else
        LOG "Database crm_studio: HILANG — menjalankan recover_db.py ..."
        # Paket tidak membawa CSV pilot — bila CSV tidak ada, pulihkan
        # skema saja (--tanpa-data-pilot); di VM live CSV ada sehingga
        # pemulihan pilot (71 lead) tetap seperti semula.
        if [ -f "$CODE_DIR/data/resto-surabaya.csv" ]; then
            python3 recover_db.py || GAGAL=1
        else
            python3 recover_db.py --tanpa-data-pilot || GAGAL=1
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
    # Pesan lama ("Migrasi 002/003/004/005/006: diterapkan") menyesatkan:
    # ia tercetak walau satu migrasi gagal (ke-39: 002 gagal karena
    # pgvector hilang, log tetap mengklaim diterapkan). Kini hanya
    # tercetak bila SEMUA migrasi lolos.
    if [ "$MIGRASI_GAGAL" = 0 ]; then LOG "Migrasi 002-013: diterapkan"; else LOG "Migrasi: ADA YANG GAGAL (lihat di atas)"; fi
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

# 4b. Proxy CLI sosial + kepemilikan berkas runtime (R45) ----------------------
# Studio jalan sebagai hatch (vonis Patria 7 Des 2026), tapi CLI konektor
# sosial butuh anggota grup root untuk mencapai socket privsep (sudo mati di
# VM ini — NoNewPrivs: 1). Proxy code/cli_proxy.py jalan sebagai user khusus
# `crmproxy` (grup utama root, tanpa hak lain) dan hanya menjalankan
# subcommand baca-saja (allowlist). Langkah ini: pastikan user ada, pastikan
# izin traversal ke skrip proxy, pasang direktori socket, nyalakan proxy
# bila belum menjawab ping sebagai hatch (jalur yang dipakai Studio),
# dan kembalikan kepemilikan berkas runtime yang sempat dibuat root.
if ! id crmproxy >/dev/null 2>&1; then
    useradd -r -g 0 -s /usr/sbin/nologin -M -c "CRM Studio CLI proxy" crmproxy \
        && LOG "Proxy CLI: user crmproxy dibuat (uid $(id -u crmproxy 2>/dev/null))"
fi
chmod 2771 "$(dirname "$CODE_DIR")" "$CODE_DIR" 2>/dev/null || true
chmod 644 "$CODE_DIR/cli_proxy.py" 2>/dev/null || true
mkdir -p /run/hatch/crm-cli-proxy
chown crmproxy:hatch /run/hatch/crm-cli-proxy
chmod 2770 /run/hatch/crm-cli-proxy
chown hatch:hatch data/audit-scrape.jsonl data/daftar-grup-wa.json 2>/dev/null || true
if su hatch -s /bin/bash -c "/usr/bin/python3 $CODE_DIR/cli_proxy.py --ping" 2>/dev/null; then
    LOG "Proxy CLI: sudah jalan (ping sebagai hatch ok)"
else
    LOG "Proxy CLI: menyalakan cli_proxy.py sebagai crmproxy ..."
    su crmproxy -s /bin/bash -c "nohup /usr/bin/python3 $CODE_DIR/cli_proxy.py > /tmp/crm-cli-proxy.log 2>&1 &"
    sleep 2
    if su hatch -s /bin/bash -c "/usr/bin/python3 $CODE_DIR/cli_proxy.py --ping" 2>/dev/null; then
        LOG "Proxy CLI: jalan"
    else
        LOG "Proxy CLI: GAGAL — job scrape sosial akan gagal (lihat /tmp/crm-cli-proxy.log)"
    fi
fi

# 5. Studio (port 3300) -------------------------------------------------------
if [ ! -f .env.studio ]; then
    python3 -c "import secrets; print('STUDIO_TOKEN=' + secrets.token_hex(16))" > .env.studio
    chmod 600 .env.studio
    chown hatch:hatch .env.studio
    LOG "Studio: token baru dibuat di code/.env.studio (mode 600)"
fi
if curl -s -m 5 http://127.0.0.1:3300/health 2>/dev/null | grep -q '"ok": true'; then
    LOG "Studio: sudah jalan (port 3300)"
else
    # R45: Studio jalan sebagai hatch (vonis Patria 7 Des 2026). Token dibaca
    # dari .env.studio DI DALAM shell hatch — nilainya tidak pernah muncul di
    # baris perintah root (tidak bocor ke ps/history).
    LOG "Studio: menyalakan studio_server.py sebagai hatch ..."
    su hatch -s /bin/bash -c "cd '$CODE_DIR' && STUDIO_TOKEN=\$(grep '^STUDIO_TOKEN=' .env.studio | cut -d= -f2-) nohup /usr/bin/python3 studio_server.py > data/studio.log 2>&1 &"
    sleep 3
    if curl -s -m 5 http://127.0.0.1:3300/health 2>/dev/null | grep -q '"ok": true'; then LOG "Studio: jalan"; else LOG "Studio: GAGAL"; GAGAL=1; fi
fi

# 5b. Worker balasan real-time (R48 Tahap 1) — jalan sebagai hatch, seperti
# Studio (lisensi universal dibaca dari code/.lisensi_universal oleh worker
# sendiri, pola R38). Hanya dinyalakan bila belum jalan (cek PID file).
if [ -f "$CODE_DIR/data/balasan-realtime.pid" ] && kill -0 "$(cat "$CODE_DIR/data/balasan-realtime.pid")" 2>/dev/null; then
    LOG "Worker balasan: sudah jalan (PID $(cat "$CODE_DIR/data/balasan-realtime.pid"))"
else
    LOG "Worker balasan: menyalakan balasan_realtime.py sebagai hatch ..."
    su hatch -s /bin/bash -c "cd '$CODE_DIR' && nohup /usr/bin/python3 balasan_realtime.py > data/balasan-realtime.out.log 2>&1 &"
    sleep 3
    if [ -f "$CODE_DIR/data/balasan-realtime.pid" ] && kill -0 "$(cat "$CODE_DIR/data/balasan-realtime.pid")" 2>/dev/null; then LOG "Worker balasan: jalan"; else LOG "Worker balasan: GAGAL (cek data/balasan-realtime.out.log)"; GAGAL=1; fi
fi

# 5c. Asterisk + server suara + worker suara (R48 Tahap 2) ------------------
# Asterisk jalan sebagai root (bind 5060, spool root). Server suara +
# worker jalan sebagai hatch (seperti Studio). Hanya dinyalakan bila
# belum jalan. asterisk -rx WAJIB -C <conf> (astrundir bukan /var/run).
# Flag --tanpa-suara: seluruh langkah 5c DILEWATI dengan pesan jelas —
# host tanpa Asterisk (Mac/Windows native) tetap jalan tanpa suara (Fase A).
if [ "$TANPA_SUARA" = 1 ]; then
    LOG "Mode tanpa-suara: Asterisk + server suara + worker suara DILEWATI (flag --tanpa-suara) — panggilan suara tidak tersedia di host ini"
fi
if [ "$GAGAL" = 0 ] && [ "$TANPA_SUARA" = 0 ]; then
    AST_CONF="$CODE_DIR/suara/asterisk/asterisk.conf"
    mkdir -p "$CODE_DIR/suara/asterisk/spool" "$CODE_DIR/suara/asterisk/log" \
        "$CODE_DIR/suara/asterisk/run" "$CODE_DIR/suara/asterisk/var/lib/astdb" \
        "$CODE_DIR/suara/asterisk/var/lib/keys" "$CODE_DIR/data/rekaman-suara" \
        "$CODE_DIR/data/suara-kerja"
    chown hatch:hatch "$CODE_DIR/data/rekaman-suara" "$CODE_DIR/data/suara-kerja" 2>/dev/null || true
    if /usr/sbin/asterisk -C "$AST_CONF" -rx "core show version" >/dev/null 2>&1; then
        LOG "Asterisk: sudah jalan"
    else
        LOG "Asterisk: menyalakan (konfig code/suara/asterisk) ..."
        setsid nohup env LD_PRELOAD="$CODE_DIR/suara/udp_shim.so" /usr/sbin/asterisk -f -C "$AST_CONF" > "$CODE_DIR/suara/asterisk/log/asterisk.log" 2>&1 < /dev/null &
        sleep 4
        if /usr/sbin/asterisk -C "$AST_CONF" -rx "core show version" >/dev/null 2>&1; then LOG "Asterisk: jalan"; else LOG "Asterisk: GAGAL"; GAGAL=1; fi
    fi
fi
if [ "$GAGAL" = 0 ] && [ "$TANPA_SUARA" = 0 ]; then
    if curl -s -m 5 http://127.0.0.1:3407/health 2>/dev/null | grep -q '"ok": true'; then
        LOG "Server suara: sudah jalan (port 3407)"
    else
        LOG "Server suara: menyalakan agen_suara.py sebagai hatch ..."
        su hatch -s /bin/bash -c "cd '$CODE_DIR' && nohup /usr/bin/python3 agen_suara.py --server > data/suara-kerja/server.log 2>&1 &"
        sleep 3
        if curl -s -m 5 http://127.0.0.1:3407/health 2>/dev/null | grep -q '"ok": true'; then LOG "Server suara: jalan"; else LOG "Server suara: GAGAL"; GAGAL=1; fi
    fi
fi
if [ "$GAGAL" = 0 ] && [ "$TANPA_SUARA" = 0 ]; then
    if [ -f "$CODE_DIR/data/crm-voice.pid" ] && kill -0 "$(cat "$CODE_DIR/data/crm-voice.pid")" 2>/dev/null; then
        LOG "Worker suara: sudah jalan (PID $(cat "$CODE_DIR/data/crm-voice.pid"))"
    else
        LOG "Worker suara: menyalakan crm_voice.py sebagai hatch ..."
        su hatch -s /bin/bash -c "cd '$CODE_DIR' && nohup /usr/bin/python3 crm_voice.py > data/crm-voice.out.log 2>&1 &"
        sleep 3
        if [ -f "$CODE_DIR/data/crm-voice.pid" ] && kill -0 "$(cat "$CODE_DIR/data/crm-voice.pid")" 2>/dev/null; then LOG "Worker suara: jalan"; else LOG "Worker suara: GAGAL (cek data/crm-voice.out.log)"; GAGAL=1; fi
    fi
fi

# 6. Ringkasan ----------------------------------------------------------------
LOG "--- STATUS AKHIR ---"
./status-crm-studio.sh
exit "$GAGAL"
