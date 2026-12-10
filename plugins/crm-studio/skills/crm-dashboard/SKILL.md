---
name: CRM Dashboard
description: "Menjalankan, menjeda, dan menghentikan campaign dengan kendali satu klik, lengkap dengan statistik dan kill switch."
---

# Skill: Kendali Campaign (crm-dashboard)

## Kapan dipakai

Dipakai ketika agen perlu menjalankan, menjeda, menghentikan, atau
melihat statistik satu campaign — dari Studio atau dari perintah chat.
Dipakai sesudah segmen dan draf follow-up siap, sebelum dan selama
campaign berjalan.

## Yang dilakukan skill ini

- Menjalankan campaign sebagai proses latar. Mode latihan (dry-run)
  adalah default: draf tercatat, tidak ada pesan yang keluar.
  Mode kirim nyata hanya jalan bila batch pertama campaign itu sudah
  disetujui Patria; tanpa persetujuan itu, permintaan kirim nyata
  ditolak dengan alasan yang jelas, bukan diam-diam diubah jadi
  latihan.
- Menjeda atau menghentikan campaign yang sedang berjalan. Berhenti
  adalah kill switch: semua kirim yang belum jalan berhenti dalam
  waktu kurang dari 60 detik, dan proses runner dimatikan.
- Menampilkan statistik campaign: berapa pesan terkirim, berapa draf,
  berapa balasan masuk, berapa lead Warm dan Hot — untuk satu campaign
  atau semua campaign sekaligus.

## Aturan

- Tidak ada kirim nyata tanpa approval batch pertama, tanpa
  memperhatikan jam aktif, dan tanpa memperhatikan opt-out. Lead yang
  sudah menolak tidak pernah dihubungi lagi dari nomor atau akun yang
  sama.
- Batas harian per nomor pengirim dan jadwal warm-up nomor baru selalu
  berlaku — campaign yang mencapai cap berhenti dengan alasan tercatat,
  bukan memaksa kirim.
- Setiap aksi kendali (jalankan, jeda, hentikan) tercatat dengan waktu
  WIB, supaya bisa diaudit siapa melakukan apa dan kapan.

## Keluaran

Status campaign sesudah aksi (dimulai, ditolak beserta alasan, berhenti),
PID runner bila ada, dan tabel statistik campaign. Semua tercatat
dengan waktu WIB.
