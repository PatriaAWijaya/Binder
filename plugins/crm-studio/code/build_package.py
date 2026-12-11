#!/usr/bin/env python3
"""Rakit paket marketplace CRM Studio (`package/`) dari tree live — Fase 5.

Idempotent: boleh dijalankan ulang; berkas yang ditulis tangan
(plugin.json, README.md, RELEASE_CHECKLIST.md, install.sh,
install-crm-studio.bat, install-crm-studio.ps1) TIDAK
disentuh — hanya bagian yang disalin/digenerate yang diperbarui:
  code/    <- code/*.py + *.sh + sql/ + bin/ (TANPA .env*, data/*,
             __pycache__, waha/, *.log)
  skills/  <- skills/*/SKILL.md (6 skill)
  studio/  <- studio_server.py (salinan)
  docs/    <- docs/OPERATOR.md + docs/KLIEN.md + docs/PANDUAN-MAC.md + docs/PANDUAN-WSL2.md
  mcp/     <- 6 entry point tipis -> code/mcp_server.py --plugin <nama>

Verifikasi akhir: tidak ada .env* / data lead / kredensial di package/
(grep pola rahasia = 0). Jalankan: python3 code/build_package.py
Stdlib saja. Semua waktu WIB (R6).
"""
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CODE = ROOT / "code"
PKG = ROOT / "package"

PLUGIN = ["crm-scrape", "crm-segment", "crm-followup",
          "crm-channels", "crm-memory", "crm-dashboard"]
# Berkas kode yang TIDAK ikut paket (alasan di bawah, di rakit()).
# - draft_batch.py: skrip dev Fase 1 yang MENYEMATKAN 20 nomor telepon
#   lead pilot nyata (nama + nomor) sebagai daftar hardcode — data nyata
#   TIDAK BOLEH ikut paket. Batch pertama tetap di code/data/ (live saja).
DIKECUALIKAN = {"draft_batch.py"}
# Pola yang TIDAK BOLEH muncul di paket (nilai rahasia / data nyata).
# - Nomor telepon nyata: 62[89]... (whitelist fixture uji 628000000xxx).
# - Nilai kredensial: penugasan VAR=<nilai 8+ karakter> yang bukan
#   placeholder (GANTI_/CONTOH) dan bukan substitusi perintah $(...).
#   Nama variabel saja (mis. pembaca `line.startswith("CRM_DB_PASSWORD=")`)
#   TIDAK dihitung — yang dilarang adalah NILAI.
# Catatan: string ".env" SENGAJA tidak dicek — docs/OPERATOR.md menyebut
# LOKASI berkas kredensial (code/.env, code/.env.waha, ...) tanpa nilai;
# yang dicek adalah tidak adanya BERKAS .env* (di bawah) dan nilai.
POLA_TELEPON = re.compile(r"62[89](?!000000)\d{7,}")
# PENGECUALIAN TUNGGAL pola telepon: nomor WA Patria sendiri
# (6285743232808) — nomor publiknya di formulir lamaran, BUKAN data lead;
# dipakai di halaman aktivasi lisensi (studio_server.py KONTAK_WA_LISENSI)
# supaya klien bisa konfirmasi pembayaran. Nomor lead TIDAK PERNAH diizinkan.
NOMOR_DIIZINKAN = {"6285743232808"}
# Berkas lisensi yang TIDAK BOLEH muncul di paket apa pun alasannya:
# kunci privat + kode universal + berkas kode lisensi instalasi.
BERKAS_LISENSI_TERLARANG = {".lisensi_kunci_privat", ".lisensi_universal",
                            ".env.licence"}
POLA_NILAI_KREDENSIAL = re.compile(
    r"(CRM_DB_PASSWORD|WAHA_API_KEY|STUDIO_TOKEN)\s*=\s*"
    r"['\"]?([A-Za-z0-9_\-+/=]{8,})")
PLACEHOLDER = ("GANTI", "CONTOH", "PLACEHOLDER", "XXX", "<")


def _salin_file(src: Path, dst: Path) -> None:
    dst.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(src, dst)


def _bersihkan_dan_salin_dir(src: Path, dst: Path, ignore=None) -> None:
    if dst.exists():
        shutil.rmtree(dst)
    shutil.copytree(src, dst, ignore=ignore)


def _abaikan_runtime_suara(dirpath, names):
    """Abaikan direktori runtime Asterisk + berkas soket saat menyalin suara/.

    copytree TANPA ignore gagal bila Asterisk sedang jalan: soket kontrol
    asterisk.ctl di asterisk/run/ tidak bisa disalin (ENXIO) sehingga
    rakit() mati dan test_07 error (ditemukan gate Tahap 2, 8 Des 2026).
    Runtime (spool/log/run/var) dibuat ulang saat instalasi/jalan, jadi
    tidak ikut paket — diabaikan SAAT salin, bukan dihapus sesudahnya.
    """
    dasar = Path(dirpath)
    keluar = []
    for nama in names:
        p = dasar / nama
        if dasar == CODE / "suara" / "asterisk" and nama in ("spool", "log",
                                                            "run", "var"):
            keluar.append(nama)
            continue
        try:
            if p.is_socket():
                keluar.append(nama)
        except OSError:
            pass
    return keluar


def rakit() -> dict:
    ringkasan: dict = {}
    # Bersihkan __pycache__ yang mungkin terbentuk saat entry point MCP
    # paket dijalankan (Python menulis .pyc di samping modul yang diimpor).
    for pyc in PKG.rglob("__pycache__"):
        shutil.rmtree(pyc, ignore_errors=True)
    # code/ — modul + skrip + sql + bin (tanpa biner gosom — GitHub API
    # menolak blob 70 MB (422); install.sh mengunduhnya dari rilis gosom
    # v1.30.1 saat instal; tanpa data/kredensial).
    dst_code = PKG / "code"
    if dst_code.exists():
        shutil.rmtree(dst_code)
    dst_code.mkdir(parents=True)
    for p in sorted(CODE.glob("*.py")):
        if p.name in DIKECUALIKAN:
            continue  # data nyata tersemat — jangan ikut paket (lihat atas)
        _salin_file(p, dst_code / p.name)
    for p in sorted(CODE.glob("*.sh")):
        _salin_file(p, dst_code / p.name)
    _bersihkan_dan_salin_dir(CODE / "sql", dst_code / "sql")
    _bersihkan_dan_salin_dir(CODE / "bin", dst_code / "bin")
    # suara/ — konfigurasi Asterisk + audio + udp_shim (Tahap 2 R48).
    # Direktori runtime (rekaman spool, log, .ctl/.pid, astdb) TIDAK ikut
    # paket — dibuat ulang saat instalasi/jalan; diabaikan SAAT salin
    # (_abaikan_runtime_suara) karena copytree gagal pada soket .ctl bila
    # Asterisk sedang jalan.
    _bersihkan_dan_salin_dir(CODE / "suara", dst_code / "suara",
                             ignore=_abaikan_runtime_suara)
    # Leaflet + peta.js di-vendor (R2 self-host): harus ikut paket supaya
    # /peta di instalasi plugin juga menampilkan basemap, bukan hanya SVG.
    _bersihkan_dan_salin_dir(CODE / "static", dst_code / "static")
    # Biner gosom TIDAK ikut paket (GitHub API menolak blob 70 MB, 422).
    (dst_code / "bin" / "google_maps_scraper").unlink(missing_ok=True)
    # Sanitasi 004_fase5.sql: seed nomor WA pilot Patria (data nyata)
    # diganti blok komentar — operator mendaftarkan pengirim sendiri.
    # Pola dibuat generik (tanpa menulis nomor nyatanya di skrip ini).
    sql004 = dst_code / "sql" / "004_fase5.sql"
    teks = sql004.read_text(encoding="utf-8")
    teks_baru, n = re.subn(
        r"-- Seed: nomor WA pilot \(data nyata.*?'\)\.\n"
        r"INSERT INTO pengirim \(channel, nomor, mulai, cap_maks, aktif\)\n"
        r"VALUES \('whatsapp', '\d+', '[^']+', \d+, TRUE\)\n"
        r"ON CONFLICT \(channel\) DO NOTHING;\n",
        "-- Seed pengirim: TIDAK disertakan di paket (nomor pilot adalah\n"
        "-- data nyata). Operator mendaftarkan pengirim sendiri sesudah\n"
        "-- instalasi:\n"
        "--   python3 code/caps.py --channel whatsapp --daftarkan <nomor> --mulai YYYY-MM-DD\n"
        "-- Tanpa baris pengirim, cap default 100/hari berlaku (lihat code/caps.py).\n",
        teks, flags=re.DOTALL)
    if n != 1:
        raise SystemExit("sanitasi 004_fase5.sql gagal (pola seed tidak cocok)")
    sql004.write_text(teks_baru, encoding="utf-8")
    # Sanitasi 006_multiakun.sql: seed tiga akun nyata (termasuk nomor WA
    # pilot) diganti blok komentar — operator menautkan akun sendiri dari
    # Pengaturan sesudah instalasi. Pola generik (tanpa menulis nomor
    # nyatanya di skrip ini); greedy sampai ON CONFLICT terakhir.
    sql006 = dst_code / "sql" / "006_multiakun.sql"
    teks = sql006.read_text(encoding="utf-8")
    teks_baru, n = re.subn(
        r"-- Seed: tiga akun NYATA[\s\S]*"
        r"ON CONFLICT \(channel, handle\) DO NOTHING;\n",
        "-- Seed akun: TIDAK disertakan di paket (akun nyata adalah data\n"
        "-- pribadi operator). Sesudah instalasi, tautkan akun sendiri dari\n"
        "-- Studio: Pengaturan -> Channel -> Tautkan akun (tanpa token).\n",
        teks)
    if n != 1:
        raise SystemExit("sanitasi 006_multiakun.sql gagal (pola seed tidak cocok)")
    sql006.write_text(teks_baru, encoding="utf-8")
    ringkasan["code"] = len(list(dst_code.rglob("*")))
    # skills/ (6 SKILL.md).
    dst_skills = PKG / "skills"
    if dst_skills.exists():
        shutil.rmtree(dst_skills)
    for plugin in PLUGIN:
        src = ROOT / "skills" / plugin / "SKILL.md"
        if not src.exists():
            raise SystemExit(f"skill hilang: {src}")
        _salin_file(src, dst_skills / plugin / "SKILL.md")
    ringkasan["skills"] = len(PLUGIN)
    # studio/ — salinan studio_server.py.
    dst_studio = PKG / "studio"
    dst_studio.mkdir(parents=True, exist_ok=True)
    _salin_file(CODE / "studio_server.py", dst_studio / "studio_server.py")
    # docs/ — salinan OPERATOR.md + KLIEN.md + panduan lintas platform (Fase A).
    dst_docs = PKG / "docs"
    dst_docs.mkdir(parents=True, exist_ok=True)
    for nama in ("OPERATOR.md", "KLIEN.md", "PANDUAN-MAC.md", "PANDUAN-WSL2.md"):
        _salin_file(ROOT / "docs" / nama, dst_docs / nama)
    # mcp/ — 6 entry point tipis.
    dst_mcp = PKG / "mcp"
    if dst_mcp.exists():
        shutil.rmtree(dst_mcp)
    dst_mcp.mkdir(parents=True)
    for plugin in PLUGIN:
        (dst_mcp / f"mcp-{plugin}.py").write_text(
            "#!/usr/bin/env python3\n"
            f'"""Entry point MCP plugin {plugin} — memanggil '
            "code/mcp_server.py --plugin <nama>. Stdlib saja.\"\"\"\n"
            "import os\n"
            "import sys\n"
            "from pathlib import Path\n\n"
            "BASE = Path(__file__).resolve().parent.parent\n"
            "sys.argv = [sys.argv[0], str(BASE / 'code' / 'mcp_server.py'),\n"
            f"            '--plugin', {plugin!r}] + sys.argv[1:]\n"
            "os.execv(sys.executable, [sys.executable] + sys.argv[1:])\n",
            encoding="utf-8")
    ringkasan["mcp"] = len(PLUGIN)
    return ringkasan


def verifikasi() -> list[str]:
    """0 = bersih. Return daftar temuan (kosong bila bersih)."""
    temuan = []
    for p in PKG.rglob("*"):
        if p.is_file():
            if p.name.startswith(".env") or p.suffix == ".env":
                temuan.append(f"berkas .env di paket: {p.relative_to(PKG)}")
            if p.name in BERKAS_LISENSI_TERLARANG:
                temuan.append(f"berkas lisensi rahasia di paket: "
                              f"{p.relative_to(PKG)}")
            if "__pycache__" in p.parts or p.suffix in (".log",):
                temuan.append(f"berkas tidak boleh ikut: {p.relative_to(PKG)}")
    if (PKG / "code" / "data").exists():
        temuan.append("code/data ikut paket (data lead nyata!)")
    if (PKG / "code" / "waha").exists():
        temuan.append("code/waha ikut paket (log + QR)")
    if (PKG / "code" / "draft_batch.py").exists():
        temuan.append("draft_batch.py ikut paket (nomor lead nyata tersemat!)")
    for p in PKG.rglob("*"):
        if not p.is_file() or p.suffix not in (".py", ".md", ".sh", ".json", ".sql", ".ps1", ".bat"):
            continue  # biner (gosom) tidak diperiksa teks
        teks = p.read_text(encoding="utf-8", errors="replace")
        for m in POLA_TELEPON.finditer(teks):
            if m.group(0) not in NOMOR_DIIZINKAN:
                temuan.append(
                    f"nomor telepon nyata di {p.relative_to(PKG)}")
                break
        for m in POLA_NILAI_KREDENSIAL.finditer(teks):
            nilai = m.group(2)
            if nilai.startswith(PLACEHOLDER) or "$(" in nilai:
                continue  # placeholder / substitusi perintah, bukan nilai
            temuan.append(
                f"nilai kredensial {m.group(1)} di {p.relative_to(PKG)}")
    return temuan


def main() -> int:
    ringkasan = rakit()
    print(f"paket dirakit: {ringkasan}")
    for wajib in ("plugin.json", "README.md", "RELEASE_CHECKLIST.md",
                  "install.sh"):
        if not (PKG / wajib).exists():
            raise SystemExit(f"berkas paket hilang: {wajib}")
    r = subprocess.run(["bash", "-n", str(PKG / "install.sh")],
                       text=True, capture_output=True)
    if r.returncode != 0:
        raise SystemExit(f"bash -n install.sh gagal: {r.stderr.strip()}")
    print("bash -n install.sh: OK")
    manifest = json.loads((PKG / "plugin.json").read_text())
    print(f"manifest: {manifest['name']} v{manifest['version']}, "
          f"{len(manifest['plugins'])} plugin")
    temuan = verifikasi()
    if temuan:
        print("TEMUAN (paket TIDAK bersih):")
        for t in temuan:
            print(f"  - {t}")
        return 1
    print("verifikasi paket: BERSIH (tanpa .env/data/rahasia)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
