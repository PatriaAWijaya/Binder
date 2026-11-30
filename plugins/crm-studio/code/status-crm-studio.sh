#!/usr/bin/env bash
# status-crm-studio.sh — Satu baris per komponen stack CRM Studio.
set -u
cd "$(dirname "$0")"
export TZ=Asia/Jakarta

if pg_isready -q 2>/dev/null; then PG="jalan"; else PG="MATI"; fi
if curl -s -m 5 -o /dev/null http://127.0.0.1:3000/ 2>/dev/null; then WAHA="jalan (port 3000)"; else WAHA="MATI"; fi
if curl -s -m 5 http://127.0.0.1:3200/health 2>/dev/null | grep -q '"ok": true'; then WH="jalan (port 3200)"; else WH="MATI"; fi
if curl -s -m 5 http://127.0.0.1:3300/health 2>/dev/null | grep -q '"ok": true'; then ST="jalan (port 3300)"; else ST="MATI"; fi
SESI="tidak diketahui"
if [ -f .env.waha ]; then
    KEY=$(grep '^WAHA_API_KEY=' .env.waha | cut -d= -f2-)
    SESI=$(curl -s -m 5 -H "X-Api-Key: $KEY" http://127.0.0.1:3000/api/sessions/crm-pilot 2>/dev/null \
        | python3 -c "import json,sys; print(json.load(sys.stdin).get('status','?'))" 2>/dev/null || echo "?")
fi
echo "Postgres : $PG"
echo "WAHA     : $WAHA (sesi crm-pilot: $SESI)"
echo "Webhook  : $WH"
echo "Studio   : $ST"
