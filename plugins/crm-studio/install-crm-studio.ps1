# install-crm-studio.ps1 — Instalasi 1 klik CRM Studio di Windows (WSL2).
#
# Jalur Windows yang direkomendasikan (vonis Patria 10 Des 2026: WSL2 saja;
# Windows native TIDAK dibangun). Dijalankan dari PowerShell atau dengan
# klik dua kali install-crm-studio.bat (di samping install.sh dalam paket).
#
# Yang dilakukan skrip ini, berurutan:
#   1. Periksa WSL2 + distro Ubuntu (pasang bila belum ada — butuh admin,
#      mungkin perlu restart Windows; skrip berhenti dengan pesan jelas).
#   2. Salin paket ke dalam WSL2 (~/crm-studio) — TANPA menimpa berkas
#      kredensial (code/.env*) dan TANPA menyentuh data/ + wsl/ runtime.
#   3. Pasang prasyarat di dalam WSL2 (Postgres 16 + pgvector, Python 3.12,
#      Node, git, curl) + nyalakan Postgres.
#   4. Jalankan install.sh --check lalu install.sh di dalam WSL2.
#
# Yang TIDAK dilakukan skrip ini (langkah berikut, lihat pesan akhir):
# isi kredensial (code/.env dll.), clone + build WAHA, dan nyalakan stack.
# Skrip ini tidak menulis nilai kredensial apa pun dan tidak mengirim
# pesan ke siapa pun. Semua waktu yang dicatat skrip ini dalam WIB.
#
# Pakai: powershell -ExecutionPolicy Bypass -File install-crm-studio.ps1
#        [-Distro Ubuntu] [-InstallDir crm-studio] [-PackagePath <dir-paket>]
param(
    [string]$Distro = "Ubuntu",
    [string]$InstallDir = "crm-studio",
    [string]$PackagePath = ""
)

Set-StrictMode -Version Latest

function Info([string]$Pesan) { Write-Host "[INFO] $Pesan" }
function Peringatan([string]$Pesan) { Write-Host "[PERINGATAN] $Pesan" -ForegroundColor Yellow }
function Gagal([string]$Pesan) {
    Write-Host "[GAGAL] $Pesan" -ForegroundColor Red
    exit 1
}

# 0. Lokasi paket: direktori skrip ini (paket hasil ekstrak, di samping install.sh).
if ($PackagePath -eq "") {
    if ($PSScriptRoot -ne $null -and $PSScriptRoot -ne "") { $PackagePath = $PSScriptRoot }
    else { $PackagePath = (Get-Location).Path }
}
if (-not (Test-Path (Join-Path $PackagePath "install.sh"))) {
    Gagal "install.sh tidak ketemu di $PackagePath — jalankan skrip ini dari direktori paket hasil ekstrak (di samping install.sh)."
}
Info "Paket: $PackagePath"

# Keamanan: paket TIDAK BOLEH membawa berkas kredensial — tolak bila ada.
$berkasTerlarang = @("code\.env", "code\.env.waha", "code\.env.webhook", "code\.env.studio",
    "code\.lisensi_kunci_privat", "code\.lisensi_universal", "code\.env.licence")
foreach ($rel in $berkasTerlarang) {
    if (Test-Path (Join-Path $PackagePath $rel)) {
        Gagal "berkas kredensial ikut paket: $rel — hapus dari paket sebelum instal (paket yang bersih tidak membawa berkas itu)."
    }
}

# 1. WSL2 + distro ------------------------------------------------------------
if (-not (Get-Command wsl -ErrorAction SilentlyContinue)) {
    $admin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
    if (-not $admin) {
        Gagal "WSL belum terpasang. Klik kanan PowerShell -> Run as administrator, lalu jalankan lagi file .bat ini (perintah wsl --install butuh admin)."
    }
    Info "WSL belum terpasang — memasang WSL2 + $Distro (butuh admin; mungkin perlu restart Windows)..."
    wsl --install -d $Distro
    if ($LASTEXITCODE -ne 0) { Gagal "wsl --install gagal (exit $LASTEXITCODE). Bila diminta restart, restart Windows lalu jalankan lagi file .bat ini." }
    $ada = wsl --list --quiet | ForEach-Object { ($_ -replace "`0", "").Trim() } | Where-Object { $_ -eq $Distro }
    if (-not $ada) {
        Gagal "Distro $Distro belum terpasang sesudah wsl --install — kemungkinan perlu restart Windows. Restart, lalu jalankan lagi file .bat ini."
    }
}
else {
    $daftar = wsl --list --quiet | ForEach-Object { ($_ -replace "`0", "").Trim() } | Where-Object { $_ -ne "" }
    if ($daftar -notcontains $Distro) {
        $admin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
        if (-not $admin) {
            Gagal "Distro $Distro belum terpasang. Klik kanan PowerShell -> Run as administrator, lalu jalankan lagi file .bat ini."
        }
        Info "Distro $Distro belum terpasang — memasang (mungkin perlu restart Windows)..."
        wsl --install -d $Distro
        if ($LASTEXITCODE -ne 0) { Gagal "wsl --install gagal (exit $LASTEXITCODE). Bila diminta restart, restart Windows lalu jalankan lagi file .bat ini." }
        $daftar = wsl --list --quiet | ForEach-Object { ($_ -replace "`0", "").Trim() } | Where-Object { $_ -ne "" }
        if ($daftar -notcontains $Distro) {
            Gagal "Distro $Distro belum terpasang sesudah wsl --install — kemungkinan perlu restart Windows. Restart, lalu jalankan lagi file .bat ini."
        }
    }
}
Info "Distro $Distro terpasang."

# WSL2 (bukan WSL1): baca versi dari wsl --list --verbose; bila parsing
# gagal, hanya diperingatkan (bukan digagalkan) — verifikasi akhir tetap
# di start-wsl.sh yang menolak WSL1 dengan pesan jelas.
try {
    $baris = wsl --list --verbose | ForEach-Object { ($_ -replace "`0", "").Trim() } | Where-Object { $_ -ne "" -and $_ -notmatch "^NAME" }
    foreach ($b in $baris) {
        $kolom = ($b -replace "^\*\s*", "") -split "\s+"
        if ($kolom.Count -ge 2 -and $kolom[0] -eq $Distro) {
            if ($kolom[$kolom.Count - 1] -eq "1") {
                Info "Distro $Distro masih WSL1 — menaikkan ke WSL2 (butuh beberapa menit)..."
                wsl --set-version $Distro 2
                if ($LASTEXITCODE -ne 0) { Gagal "wsl --set-version gagal (exit $LASTEXITCODE). Naikkan manual dari PowerShell: wsl --set-version $Distro 2" }
                Info "Distro $Distro kini WSL2."
            }
        }
    }
}
catch {
    Peringatan "tidak bisa membaca versi WSL (lanjut apa adanya — start-wsl.sh akan menolak WSL1 bila itu yang terjadi)."
}

# 2. Salin paket ke dalam WSL2 -------------------------------------------------
$wslUser = (wsl -d $Distro -- whoami) -replace "`0", ""
$wslUser = $wslUser.Trim()
if ($LASTEXITCODE -ne 0 -or $wslUser -eq "") { Gagal "tidak bisa membaca user WSL2 (wsl -d $Distro -- whoami gagal)." }
$wslTarget = "\\wsl$\$Distro\home\$wslUser\$InstallDir"
Info "Menyalin paket ke WSL2: $wslTarget"
Info "  (berkas kredensial code/.env* TIDAK disalin; data/ + waha/ TIDAK disentuh)"
robocopy $PackagePath $wslTarget /E /XF .env .env.waha .env.webhook .env.studio .lisensi_kunci_privat .lisensi_universal .env.licence /XD data waha __pycache__ /R:2 /W:3 /NP | Out-Null
if ($LASTEXITCODE -ge 8) { Gagal "robocopy gagal (exit $LASTEXITCODE). Pastikan distro $Distro sedang jalan, lalu coba lagi." }
# Salinan lewat Windows kehilangan bit +x Linux — kembalikan di dalam WSL2.
wsl -d $Distro -- bash -lc "chmod +x ~/$InstallDir/install.sh ~/$InstallDir/code/*.sh"
if ($LASTEXITCODE -ne 0) { Gagal "chmod +x gagal di dalam WSL2." }
Info "Paket tersalin."

# 3. Prasyarat di dalam WSL2 ---------------------------------------------------
Info "Memasang prasyarat di dalam WSL2 (Postgres 16 + pgvector, Python 3.12, Node, git, curl)..."
Info "  (bila sudo meminta password, isi password user WSL2 Anda)"
wsl -d $Distro -- bash -lc "sudo apt-get update && sudo apt-get install -y postgresql-16 postgresql-16-pgvector python3.12 python3-pip nodejs npm git curl"
if ($LASTEXITCODE -ne 0) {
    Gagal "apt-get install gagal. Periksa koneksi internet di WSL2, lalu jalankan lagi file .bat ini (langkah ini idempotent)."
}
wsl -d $Distro -- bash -lc "pg_isready -q || sudo pg_ctlcluster 16 main start"
if ($LASTEXITCODE -ne 0) { Gagal "Postgres tidak mau jalan. Di dalam WSL2, cek: pg_lsclusters ; sudo pg_ctlcluster 16 main start" }
wsl -d $Distro -- bash -lc "python3 --version; psql --version; node --version; pg_isready"
Info "Prasyarat OK."

# 4. install.sh di dalam WSL2 ---------------------------------------------------
Info "Menjalankan install.sh --check di dalam WSL2..."
wsl -d $Distro -- bash -lc "cd ~/$InstallDir && bash install.sh --check"
if ($LASTEXITCODE -ne 0) {
    Gagal "install.sh --check gagal (lihat pesan di atas). Perbaiki syarat yang disebut, lalu jalankan lagi file .bat ini."
}
$envSebelum = wsl -d $Distro -- bash -lc "test -f ~/$InstallDir/code/.env && echo ADA || echo TIDAK_ADA"
$envSebelum = ($envSebelum -replace "`0", "").Trim()
Info "Menjalankan install.sh (instal penuh)..."
wsl -d $Distro -- bash -lc "cd ~/$InstallDir && bash install.sh"
if ($LASTEXITCODE -ne 0) {
    $envSesudah = wsl -d $Distro -- bash -lc "test -f ~/$InstallDir/code/.env && echo ADA || echo TIDAK_ADA"
    $envSesudah = ($envSesudah -replace "`0", "").Trim()
    if ($envSebelum -eq "TIDAK_ADA" -and $envSesudah -eq "ADA") {
        Write-Host ""
        Write-Host "== INSTALASI BERHENTI DI LANGKAH KREDENSIAL (ini normal pada jalan pertama) ==" -ForegroundColor Yellow
        Write-Host "install.sh baru saja membuat code/.env contoh di dalam WSL2."
        Write-Host "Langkah berikut, di dalam WSL2:"
        Write-Host "  1. nano ~/$InstallDir/code/.env  — isi CRM_DB_PASSWORD dengan password kuat"
        Write-Host "  2. Jalankan lagi file .bat ini (berkas kredensial Anda TIDAK akan tertimpa)."
        exit 0
    }
    Gagal "install.sh gagal (lihat pesan di atas). Perbaiki penyebabnya, lalu jalankan lagi file .bat ini."
}

Write-Host ""
Write-Host "== INSTALASI SELESAI ==" -ForegroundColor Green
Write-Host "Langkah berikut:"
Write-Host "  1. Isi kredensial di dalam WSL2 (lihat docs/OPERATOR.md bagian 9):"
Write-Host "     code/.env.waha, code/.env.webhook, code/.env.studio (di ~/$InstallDir/code/)"
Write-Host "     WAHA_API_KEY dibuat fresh untuk instalasi ini (jangan salin dari instalasi lain)."
Write-Host "  2. Pasang WAHA (engine NOWEB):"
Write-Host "     git clone https://github.com/PatriaAWijaya/WA-CRM.git ~/wacrm-work"
Write-Host "     lalu npm ci + npm run build di dalamnya."
Write-Host "  3. Nyalakan stack (suara JALAN di WSL2 — Asterisk terpasang via apt):"
Write-Host "     cd ~/$InstallDir/code && ./start-wsl.sh"
Write-Host "     (bila host tanpa Asterisk: ./start-wsl.sh --tanpa-suara)"
Write-Host "  4. Buka Studio UI dari Windows: http://localhost:3300"
Write-Host "  5. WAHA NOWEB butuh pairing QR sekali di instalasi pertama — JANGAN pairing nomor produksi untuk uji stack."
Write-Host "Panduan lengkap: docs/PANDUAN-WSL2.md"
