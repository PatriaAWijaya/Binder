---
name: CRM Channels
description: "Mengirim pesan follow-up lewat WhatsApp, Telegram, dan Messenger dari satu tempat, lengkap dengan inbox terpadu lintas channel."
---

# Skill: Kirim Multi-channel (crm-channels)

## Kapan dipakai

Dipakai ketika agen perlu mengirim pesan follow-up lewat channel selain
WhatsApp, atau ketika satu campaign harus jalan di dua channel sekaligus:
sesudah draf follow-up disusun dari riwayat lead, sebelum pesan dikirim,
atau ketika Patria meminta balasan masuk dari semua channel dalam satu
tempat.

## Yang dilakukan skill ini

- Mengirim pesan lewat WhatsApp, Telegram, atau Messenger, dari satu
  tempat yang sama — agen tidak perlu tahu detail tiap channel, cukup
  nama lead dan isi pesannya.
- Memilih channel yang tepat untuk tiap lead: lead yang punya nomor
  WhatsApp dikirimi lewat WhatsApp, lead yang punya identitas Telegram
  lewat Telegram, lead yang punya identitas Messenger lewat Messenger.
  Lead yang tidak punya identitas untuk channel campaign dilewati dengan
  alasan tercatat, bukan dikirim asal-asalan.
- Menjaga semua aturan pengiriman: hanya di jam aktif, hanya bila
  campaign sedang berjalan, tidak pernah ke lead yang sudah menolak,
  tidak pernah mengirim pesan yang sama beruntun, dan tidak pernah
  mengirim dua kali ke lead yang sama dalam satu campaign.
- Mencatat setiap pesan keluar — terkirim, gagal, ditolak, atau draf —
  lengkap dengan channel dan waktunya, supaya bisa diaudit.
- Menampilkan inbox terpadu: balasan masuk dari WhatsApp, Telegram, dan
  Messenger untuk lead yang sama tampil dalam satu thread, urut waktu,
  lengkap dengan stage dan intent balasannya.

## Aturan

- Latihan dulu sebelum kirim nyata: kirim baru benar-benar jalan bila
  agen secara eksplisit memintanya dan semua pengaman lolos; bila ragu,
  hasilkan draf saja.
- Batch pertama tiap campaign wajib disetujui Patria sebelum pengiriman
  otomatis jalan — tanpa persetujuan itu, tidak ada pesan yang keluar.
- Kata berhenti atau penolakan dihormati seketika: lead yang menolak
  tidak pernah dihubungi lagi dari nomor atau akun yang sama.
- Tidak ada kirim di luar jam aktif dan jam tenang; tidak ada kirim ke
  lead yang identitas channel-nya belum terdaftar — lead tidak dikarang.
- Bila kredensial satu channel belum tersedia (token bot Telegram atau
  token halaman Messenger), kirim lewat channel itu ditolak dengan
  alasan yang jelas, bukan dicoba diam-diam atau diganti channel lain
  tanpa sepengetahuan Patria.
- Server inbox pihak ketiga belum dipakai di fase ini; inbox terpadu
  adalah database sendiri ditambah halaman Studio — satu sumber
  kebenaran, bukan dua tempat yang bisa berbeda isinya.

## Keluaran

Status tiap kiriman (terkirim, gagal, ditolak beserta alasan, atau draf),
daftar balasan masuk terbaru lintas channel, dan thread lengkap satu lead
bila diminta. Semua tercatat dengan waktu WIB.
