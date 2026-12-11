#!/usr/bin/env bash
# Instalasi 1 klik CRM Studio (plugin BINDER) — self-host.
# Idempotent: boleh dijalankan ulang. Tanpa argumen = instal penuh;
# --check = hanya periksa syarat, tanpa mengubah apa pun.
# Dibuat: 30 Nov 2026 (Fase 5). Syarat: Python 3.12+, Postgres 16 +
# pgvector 0.6.0, WAHA v2026.10.1, pg_dump/pg_restore.
# Biner gosom (Maps, 70 MB) TIDAK ikut paket — GitHub API menolak blob
# sebesar itu (422, terverifikasi 30 Nov 2026); install.sh mengunduhnya
# dari rilis gosom v1.30.1 (MIT) saat instal, ke code/bin/.
# Fase A (lintas platform, 9 Des 2026): aset gosom dipilih per OS/arsitektur
# (linux amd64, darwin arm64/amd64, windows amd64); --check per OS;
# migrasi 002-013 (bukan 002-009 — yang lama ketinggalan 4 migrasi);
# peluncur MCP memakai python3 absolut hasil instalasi.
set -euo pipefail
cd "$(dirname "$0")"

MODE="${1:-install}"
fail() { echo "GAGAL: $*" >&2; exit 1; }

# Deteksi OS/arsitektur (Fase A) — dipakai pemilihan aset gosom + pesan per OS.
OS_DETEK="$(uname -s)"
ARSITEK_DETEK="$(uname -m)"
case "$OS_DETEK" in
  Linux) GOSOM_OS="linux" ;;
  Darwin) GOSOM_OS="darwin" ;;
  MINGW*|MSYS*|CYGWIN*) fail "Windows native belum didukung (Fase B) — pakai WSL2, lihat docs/PANDUAN-WSL2.md" ;;
  *) fail "OS tidak dikenali: $OS_DETEK" ;;
esac
case "$ARSITEK_DETEK" in
  x86_64|amd64) GOSOM_ARSITEK="amd64" ;;
  arm64|aarch64) GOSOM_ARSITEK="arm64" ;;
  *) fail "arsitektur tidak dikenali: $ARSITEK_DETEK" ;;
esac
export GOSOM_OS GOSOM_ARSITEK
# macOS: PATH shell SSH minimal — tambahkan Homebrew + /usr/local/bin
# supaya command -v menemukan python3 3.13, psql/pg_ctl, node, brew.
if [ "$OS_DETEK" = "Darwin" ]; then
  export PATH="/opt/homebrew/opt/postgresql@16/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
fi

GOSOM_VERSI="v1.30.1"
GOSOM_API="https://api.github.com/repos/gosom/google-maps-scraper/releases/tags/${GOSOM_VERSI}"

sediakan_gosom() {
  # Biner gosom TIDAK ikut paket (GitHub API menolak blob 70 MB).
  # Unduh dari rilis gosom (MIT) saat instal; lewati bila sudah ada.
  [ -x code/bin/google_maps_scraper ] && return 0
  echo "== unduh biner gosom ${GOSOM_VERSI} (${GOSOM_OS} ${GOSOM_ARSITEK}) =="
  command -v curl >/dev/null || fail "curl tidak ditemukan (butuh unduh gosom)"
  command -v tar >/dev/null || fail "tar tidak ditemukan (butuh unduh gosom)"
  command -v python3 >/dev/null || fail "python3 tidak ditemukan (butuh unduh gosom)"
  mkdir -p code/bin tmp-gosom
  local json url arsip biner
  json="$(curl -fsSL "$GOSOM_API")" || fail "gagal baca rilis gosom ${GOSOM_VERSI}"
  # Aset rilis v1.30.1 (terverifikasi 9 Des 2026): google_maps_scraper-1.30.1-<os>-<arsitek>
  # (linux-amd64, linux-arm64, darwin-amd64, darwin-arm64, windows-amd64.exe; mentah, tanpa arsip).
  url="$(printf '%s' "$json" | python3 -c "import json,sys,os; rel=json.load(sys.stdin); os_=os.environ['GOSOM_OS']; ar=os.environ['GOSOM_ARSITEK']; print(next((a['browser_download_url'] for a in rel.get('assets',[]) if os_ in a.get('name','').lower() and (ar in a.get('name','').lower() or (ar=='amd64' and 'x86_64' in a.get('name','').lower()) or (ar=='arm64' and 'aarch64' in a.get('name','').lower()))), ''))" || true)"
  [ -n "$url" ] || fail "aset ${GOSOM_OS} ${GOSOM_ARSITEK} tidak ketemu di rilis gosom ${GOSOM_VERSI}"
  arsip="tmp-gosom/$(basename "$url")"
  curl -fsSL -o "$arsip" "$url" || fail "gagal unduh $url"
  if [ "${arsip%.tar.gz}" != "$arsip" ]; then
    tar -xzf "$arsip" -C tmp-gosom || fail "gagal ekstrak $arsip"
    biner="$(find tmp-gosom -type f \( -name 'google_maps_scraper*' -o -name 'gosom*' \) ! -name '*.tar.gz' ! -name '*.zip' | head -1)"
  elif [ "${arsip%.zip}" != "$arsip" ]; then
    command -v unzip >/dev/null || fail "unzip tidak ditemukan (butuh unduh gosom)"
    unzip -q -o "$arsip" -d tmp-gosom || fail "gagal ekstrak $arsip"
    biner="$(find tmp-gosom -type f \( -name 'google_maps_scraper*' -o -name 'gosom*' \) ! -name '*.tar.gz' ! -name '*.zip' | head -1)"
  else
    # Aset mentah (rilis v1.30.1): berkas yang diunduh ADALAH binernya.
    biner="$arsip"
  fi
  [ -n "$biner" ] || fail "biner gosom tidak ketemu di $arsip"
  cp "$biner" code/bin/google_maps_scraper
  chmod +x code/bin/google_maps_scraper
  rm -rf tmp-gosom
  echo "gosom siap: code/bin/google_maps_scraper"
}

pasang_peluncur() {
  # Peluncur MCP untuk entri katalog Marketplace (1 app stdio, semua tool).
  # Jalur tetap: ~/.crm-studio/bin/crm-studio-mcp (pola Paper: ~/.paper/bin/paper).
  # BINDER menjalankan perintah ini saat user menghubungkan CRM Studio.
  # Fase A: pakai python3 ABSOLUT hasil instalasi (di macOS, `python3` polos
  # di PATH BINDER bisa jadi 3.9.6 — peluncur harus menunjuk 3.12+).
  local dir="$HOME/.crm-studio/bin"
  local py3
  py3="$(command -v python3)" || fail "python3 tidak ditemukan (butuh pasang peluncur)"
  mkdir -p "$dir" || fail "tidak bisa buat $dir"
  printf '#!/usr/bin/env bash\n# Peluncur MCP CRM Studio (36 tool) — dibuat install.sh.\nexec "%s" "%s/code/mcp_server.py" "$@"\n' "$py3" "$(pwd)" > "$dir/crm-studio-mcp" \
    || fail "tidak bisa tulis $dir/crm-studio-mcp"
  chmod +x "$dir/crm-studio-mcp"
  echo "peluncur MCP: $dir/crm-studio-mcp (python: $py3)"
}

cek_syarat() {
  echo "== cek syarat CRM Studio (${OS_DETEK} ${ARSITEK_DETEK}) =="
  command -v python3 >/dev/null || fail "python3 tidak ditemukan"
  python3 -c "import sys; sys.exit(0 if sys.version_info >= (3, 12) else 1)" \
    || fail "butuh Python >= 3.12"
  command -v psql >/dev/null || fail "psql tidak ditemukan (butuh Postgres 16)"
  command -v pg_dump >/dev/null || fail "pg_dump tidak ditemukan"
  command -v pg_restore >/dev/null || fail "pg_restore tidak ditemukan"
  command -v node >/dev/null || fail "node tidak ditemukan (butuh WAHA)"
  # Postgres WAJIB jalan (recover_db.py butuh koneksi) — pesan per OS.
  if ! pg_isready -q 2>/dev/null; then
    if [ "$OS_DETEK" = "Darwin" ]; then
      fail "Postgres belum jalan — nyalakan dulu: pg_ctl -D /opt/homebrew/var/postgresql@16 -l /opt/homebrew/var/postgresql@16/logfile start"
    else
      fail "Postgres belum jalan — nyalakan dulu: pg_ctlcluster 16 main start"
    fi
  fi
  if [ -x code/bin/google_maps_scraper ]; then
    :
  elif [ "$MODE" = "--check" ]; then
    echo "catatan: biner gosom belum ada — akan diunduh otomatis saat install"
  else
    fail "biner gosom tidak ada di code/bin/ (unduhan gagal)"
  fi
  [ -f code/sql/001_schema_fase1.sql ] || fail "skema SQL tidak lengkap"
  [ -f studio/studio_server.py ] || fail "studio_server.py tidak ada"
  [ -f plugin.json ] || fail "plugin.json tidak ada"
  echo "syarat OK: python3 $(python3 --version | cut -d' ' -f2), psql, node, gosom, skema, studio"
}

if [ "$MODE" = "--check" ]; then
  cek_syarat
  echo "check OK — tidak ada yang diubah"
  exit 0
fi

if [ "$MODE" != "install" ]; then
  echo "pakai: bash install.sh [--check|install]" >&2
  exit 2
fi

sediakan_gosom
cek_syarat
echo "== buat database crm_studio (bila belum ada) =="
# Role DB dibaca dari code/.env bila ada; bila belum ada, buat contohnya dulu.
if [ ! -f code/.env ]; then
  echo "MEMBUAT code/.env contoh — ISI password sendiri sebelum lanjut."
  printf 'CRM_DB_HOST=127.0.0.1\nCRM_DB_NAME=crm_studio\nCRM_DB_USER=crm_studio\nCRM_DB_PASSWORD=GANTI_DENGAN_PASSWORD_KUAT\n' > code/.env
  chmod 600 code/.env
  fail "code/.env baru dibuat (contoh). Isi CRM_DB_PASSWORD, lalu jalankan lagi."
fi
# Skema: 001 (recover_db.py) + 002-013 (di bawah, idempotent).
# recover_db.py --tanpa-data-pilot membangun role + DB + pgvector + skema 001
# TANPA impor 71 lead pilot (data pilot TIDAK ikut paket; host bersih mulai kosong).
# Perintah ini memakai PGPASSWORD dari code/.env via crm_db.py (recover_db.py).
python3 code/recover_db.py --tanpa-data-pilot || fail "recover_db.py gagal (cek code/.env + Postgres jalan)"
echo "== terapkan migrasi 002-013 =="
PGPASSWORD="$(grep '^CRM_DB_PASSWORD=' code/.env | cut -d= -f2-)" \
  psql -h 127.0.0.1 -U crm_studio -d crm_studio -v ON_ERROR_STOP=1 -q \
  -f code/sql/002_fase2.sql -f code/sql/003_fase3.sql \
  -f code/sql/004_fase5.sql -f code/sql/005_media.sql \
  -f code/sql/006_multiakun.sql -f code/sql/007_fase4.sql \
  -f code/sql/008_b5.sql -f code/sql/009_tunda.sql \
  -f code/sql/010_lengkapi.sql -f code/sql/011_telepon_lain.sql \
  -f code/sql/012_balasan_realtime.sql -f code/sql/013_panggilan_suara.sql \
  || fail "migrasi 002-013 gagal"
pasang_peluncur
echo "== instalasi selesai =="
echo "Langkah berikut:"
echo "  1. Isi kredensial: code/.env.waha, code/.env.webhook, code/.env.studio"
echo "     (lihat docs/OPERATOR.md bagian 9 — nilai TIDAK pernah ditulis di dokumen)"
if [ "$OS_DETEK" = "Darwin" ]; then
  echo "  2. Nyalakan WAHA (engine NOWEB) + jalankan: cd code && ./start-macos.sh"
else
  echo "  2. Nyalakan WAHA (engine NOWEB) + jalankan: cd code && ./start-linux.sh"
fi
echo "  3. Buka Studio UI di http://127.0.0.1:3300"
echo "  4. Di BINDER: Marketplace -> CRM Studio -> Connect (peluncur MCP ada di ~/.crm-studio/bin/crm-studio-mcp)"
