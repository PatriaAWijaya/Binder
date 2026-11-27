---
name: reverse-engineer-anything
description: Reverse engineering for shipped binaries, packages, or apps — when the
  answer depends on evidence from the finished artifact, not source code. Native binary
  analysis, Electron/JavaScript apps, firmware packages, Android apps, runtime observation,
  decompilation, version comparison, and verifying claims against actual app behavior.
  Adapted from morluto/rea v6.7.0 (MIT). Use when a question is about what a shipped
  app or binary actually does.
---

# Reverse Engineer Anything (REA)

## Purpose
Pola reusable untuk reverse engineering terhadap **binary, paket, atau aplikasi yang sudah di-ship** — ketika jawaban bergantung pada bukti dari artefak jadi, bukan dari source code. Diadopsi dari `morluto/rea` (MIT, v6.7.0) — pola dan instruksi diadaptasi, kode tidak disalin. Repo referensi: `~/workspace/rea-morluto/`.

Kemampuan: analisis binary native, aplikasi Electron/JavaScript, paket firmware, aplikasi Android, observasi runtime, dekompilasi, perbandingan versi, dan verifikasi klaim terhadap perilaku aktual aplikasi.

## Kapan dipakai
- Ketika pertanyaan bergantung pada **binary/paket yang sudah di-ship**: "fitur ini sebenarnya ngapain?", "apa yang berubah antara v1 dan v2?", "bagaimana aplikasi ini bekerja di level binary?"
- Untuk dekompilasi, inventarisasi fungsi/string/simbol, atau memverifikasi klaim terhadap runtime.
- BUKAN untuk analisis arsitektur repository source biasa — untuk itu pakai tool repository normal, jangan jalankan REA.

## Prasyarat
- Skill ini hanya berisi instruksi; ia **tidak** otomatis meregistrasi MCP server REA atau menginstal engine analisis.
- REA tersedia via MCP (`rea-agents`) atau CLI (`npx -y rea-agents@latest ...`).
- Engine native (Hopper/Ghidra/IDA) hanya dibutuhkan untuk tugas binary native; inspeksi JavaScript statis tidak butuh engine apapun.

## Workflow

### 1. Cek ketersediaan tool
Jika tool REA sudah ada di sesi dan registrasinya tidak basi, langsung ke target. Jangan jalankan diagnostik/setup sebelum setiap investigasi.

Jika tool tidak ada / diblokir / provider tidak tersedia:
- Diagnosa dulu tanpa mengubah konfigurasi: `npx -y rea-agents@latest doctor --json`
- Bedakan penyebabnya: registrasi hilang/rusak (perlu repair konfigurasi), sesi butuh restart/reconnect, atau provider spesifik yang hilang (mis. Hopper hanya untuk binary native).
- Untuk repair: `npx -y rea-agents@latest setup --dry-run --json` dulu, tunjukkan rencana, minta persetujuan — baru apply dengan `--yes`.

### 2. Investigasi
- Gunakan daftar tool aktual dari server yang terkoneksi (skill dari repo main bisa mendeskripsikan kapabilitas yang belum ada di rilis npm lama).
- Untuk artefak JavaScript/ASAR tanpa setup MCP, fallback CLI langsung bisa dipakai:
  ```bash
  npx -y rea-agents@latest analyze-javascript-application /absolute/path/ke/app --json
  ```

### 3. Evidence
- Tool REA mengembalikan **Evidence record** lengkap — baca `normalized_result`, kutip `evidence_id` sebagai referensi stabil.
- Jaga otoritas, limitasi, cakupan, dan hal yang masih belum diketahui (unknowns). Gunakan `record_unknown` untuk pertanyaan yang belum terjawab.
- Untuk klaim kesetaraan/ketiadaan antar versi: pakai `compare_artifacts` / `compare_functions` dengan set data yang kompatibel — jangan klaim dari pencarian parsial.

## Output
Laporan berisi: apa yang ditemukan, dari evidence mana (ID), limitasi analisis, dan apa yang masih belum diketahui + otoritas/lingkungan apa yang dibutuhkan untuk menjawabnya.

## Operating Rules
- Jangan mengulang setup untuk semua jenis blocker — diagnosa dulu, bedakan: approval klien, PATH, registrasi, engine.
- Jika host timeout tanpa hasil REA, jangan ulangi panggilan yang sama tanpa perubahan.
- Jangan fetch bundle/resource hanya untuk membaca hasil yang sudah dikembalikan inline.
- REA setup tidak pernah menginstal Node.js, npm, Homebrew, Java, Ghidra, IDA, JADX, atau Binwalk — gunakan prasyarat yang sudah ada.
- Untuk detail per target, lihat referensi di `~/workspace/rea-morluto/.agents/skills/reverse-engineer-anything/references/`: `native-and-artifacts.md`, `javascript-applications.md`, `android-applications.md`, `runtime-observation.md`, `evidence-workflows.md`, `connection-and-recovery.md`.
