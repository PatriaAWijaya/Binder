# Audit isolasi core CRM Studio

Tanggal: 16 Desember 2026. Tujuan: membuktikan core standalone tidak menyalin
kode turunan OpenBot, supaya jalur komersil tidak terkunci lisensi
PolyForm Noncommercial 1.0.0 sesudah lisensi Synthetify atau pemisahan core
selesai. Sampai itu ada: build uji saja, jangan jual, jangan klaim komersil.

## Core baru (kode asli sesi ini)

`plugins/crm-studio/core/` dan `apps/crm-studio-standalone/` ditulis baru.
Bukti isolasi mekanis:

- Semua import di `core/src`, `core/bin` hanya `node:*` dan modul relatif
  core sendiri. Nol dependensi npm (`package.json` tanpa dependencies).
- Shell standalone hanya mengimpor `electron` dan `node:*`.
- Tidak ada file yang disalin dari `src/`, `packages/`, atau upstream OpenBot.
  Satu-satunya nilai bersama adalah kunci publik Ed25519 lisensi yang memang
  publik dan sudah tertanam di plugin, plus alamat email owner dan harga
  lisensi yang merupakan keputusan bisnis Patria.

## Bagian lama dan asalnya

| Bagian | Asal | Status komersil |
| --- | --- | --- |
| `plugins/crm-studio/code`, `mcp`, `worker`, `studio` (Python) | Ditulis untuk CRM Studio Patria, bukan upstream OpenBot | Perlu audit per file sebelum dijual |
| `plugins/crm-studio/foundation` (PGlite, supervisor) | Ditulis di repo BINDER untuk CRM Studio | Perlu audit per file |
| `src/main/crm-*.ts`, `src/renderer/src/features/crm`, `packages/ui/src/features/crm` | Ditulis di fork BINDER, di atas kerangka OpenBot (Electron, SolidJS, IPC) | Turunan kerangka OpenBot: terkunci PolyForm sampai lisensi Synthetify ada |
| `src/backend/crm`, migrasi `0063-crm.ts` | Sebagian dari OpenBot upstream | Turunan OpenBot: terkunci |
| WAHA sidecar | Proyek pihak ketiga, lisensinya sendiri | Ikuti lisensi WAHA |

## Kesimpulan

Gerbang uang (registrasi, order, verifikasi, entitlement) sekarang hidup di
core terisolasi. Permukaan data CRM masih menempel kerangka BINDER, jadi
standalone penuh yang bisa dijual masih butuh salah satu dari: lisensi
komersil Synthetify, atau pemindahan permukaan data ke core terisolasi.
Keduanya keputusan Patria, bukan yang bisa diklaim selesai oleh build ini.
