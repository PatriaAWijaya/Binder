@echo off
rem install-crm-studio.bat — Instalasi 1 klik CRM Studio di Windows (WSL2).
rem Klik dua kali file ini (di samping install.sh dalam paket).
rem Vonis Patria 10 Des 2026: Windows WSL2 saja; Windows native TIDAK dibangun.
rem Skrip ini hanya memanggil install-crm-studio.ps1; semua logika ada di sana.
setlocal
set "SCRIPT_DIR=%~dp0"
where powershell >nul 2>&1
if errorlevel 1 (
    echo PowerShell tidak ditemukan — butuh Windows 10 / 11.
    pause
    exit /b 1
)
powershell -NoProfile -ExecutionPolicy Bypass -File "%SCRIPT_DIR%install-crm-studio.ps1" %*
if errorlevel 1 (
    echo.
    echo Instalasi BELUM selesai (lihat pesan di atas).
    pause
    exit /b 1
)
endlocal
