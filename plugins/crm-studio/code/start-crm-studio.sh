#!/usr/bin/env bash
# start-crm-studio.sh — Wrapper kompatibilitas (Fase A lintas platform).
# Nama lama dipertahankan karena dipakai unit systemd crm-studio, docs,
# dan install.sh. Implementasi Linux kini di start-linux.sh (flag
# --tanpa-suara didukung); Mac memakai start-macos.sh, WSL2 start-wsl.sh.
set -u
exec "$(dirname "$0")/start-linux.sh" "$@"
