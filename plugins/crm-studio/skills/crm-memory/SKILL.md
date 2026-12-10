---
name: CRM Memory
description: "Mencatat setiap balasan lead, mendeteksi maksudnya, dan memindahkan lead ke tahap funnel Cold, Warm, Hot, atau Blokir."
---

# Skill: Memori Lead (crm-memory)

## Kapan dipakai

Dipakai setiap kali ada balasan masuk dari lead, setiap kali agen perlu
mengingat percakapan sebelumnya sebelum menulis follow-up, dan setiap kali
Patria meminta riwayat satu lead atau ringkasan percakapannya.

## Yang dilakukan skill ini

- Mencatat setiap balasan masuk apa adanya: isi pesan, kanal, waktu WIB,
  dan campaign yang sedang berjalan untuk lead itu.
- Mendeteksi maksud balasan dalam Bahasa Indonesia: tertarik, tanya harga,
  tanya cara join, tanya nomor rekening, sudah transaksi, menolak,
  minta berhenti, komentar negatif, atau tidak jelas.
- Memindahkan lead ke tahap funnel yang sesuai dengan maksud balasannya:
  Cold, Warm, Hot, atau Daftar Blokir — lengkap dengan alasan, tahap
  percakapan, durasi, jam, campaign, dan CTA yang dipakai.
- Menyimpan ringkasan percakapan tiap lead: berapa pesan keluar dan masuk,
  pesan terakhir kedua arah, tahap sekarang, dan CTA terakhir.
- Menyiapkan riwayat lengkap satu lead (profil, semua pesan, tahap, dan
  memori) sebagai bahan menyusun follow-up berikutnya.
- Mengekspor seluruh memori ke berkas harian untuk ingatan jangka panjang.

## Aturan

- Kata berhenti atau minta berhenti bersifat mutlak: lead langsung berhenti
  dan tidak pernah dihubungi lagi oleh campaign itu.
- Lead yang jelas menolak masuk Daftar Blokir; entri blokir tidak pernah
  dihapus diam-diam. Menghubungi lagi hanya lewat akun atau nomor baru,
  dan membuat lead Cold baru yang tertaut ke riwayat blokir lama.
- Lead Warm yang tidak membalas melewati jeda campaign kembali ke Cold
  dengan flag atensi: campaign berikutnya harus memakai interest berbeda,
  dan interest yang sudah dicoba tercatat supaya tidak diulang.
- Setiap perubahan tahap selalu disertai alasan yang bisa dibaca manusia.
- Semua tercatat dengan waktu WIB; tanpa catatan, dianggap tidak terjadi.

## Keluaran

Riwayat lead, ringkasan thread, dan tahap funnel terbaru — selalu dari
satu sumber kebenaran yang sama dengan modul lain.
