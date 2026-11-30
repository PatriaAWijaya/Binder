#!/usr/bin/env bash
# stop-crm-studio.sh — Hentikan Studio + webhook + WAHA (Postgres dibiarkan
# jalan; cluster dimatikan sistem saat VM restart). Idempotent.
set -u
cd "$(dirname "$0")"
export TZ=Asia/Jakarta
LOG() { echo "[$(date '+%Y-%m-%d %H:%M:%S WIB')] $*"; }

MATIKAN_PORT() { # $1 = port, $2 = nama
    PID=$(ss -ltnp 2>/dev/null | grep ":$1 " | grep -o 'pid=[0-9]*' | head -1 | cut -d= -f2)
    if [ -z "$PID" ]; then PID=$(pgrep -f "$3" | head -1); fi
    if [ -n "$PID" ]; then kill "$PID" 2>/dev/null; LOG "$2: PID $PID dimatikan"; else LOG "$2: tidak jalan"; fi
}

MATIKAN_PORT 3300 "Studio" "studio_server.p[y]"
MATIKAN_PORT 3200 "Webhook" "webhook_server.p[y]"
# WAHA: cari proses node dist/main (pola bracket supaya pkill tidak
# mengenai shell pemanggil sendiri — pelajaran 30 Nov 2026: pkill -f
# "node dist/main" ikut mematikan shell exec yang memanggilnya).
WPID=$(pgrep -f "node dist/mai[n]" | head -1)
if [ -n "$WPID" ]; then
    kill "$WPID" 2>/dev/null
    LOG "WAHA: PID $WPID dimatikan, menunggu port 3000 benar-benar tutup ..."
    for i in $(seq 1 15); do
        curl -s -m 2 -o /dev/null http://127.0.0.1:3000/ 2>/dev/null || break
        sleep 1
    done
    if curl -s -m 2 -o /dev/null http://127.0.0.1:3000/ 2>/dev/null; then
        LOG "WAHA: port 3000 masih menjawab sesudah 15 detik — matikan paksa"
        kill -9 "$WPID" 2>/dev/null
    else
        LOG "WAHA: port 3000 sudah tutup"
    fi
else
    LOG "WAHA: tidak jalan"
fi
sleep 2
./status-crm-studio.sh
