# Panduan Klien — Binder CRM Studio

**CRM Studio adalah mesin follow-up otomatis untuk bisnis Anda.**
Ia menyimpan database pelanggan/prospek, mengelompokkannya berdasarkan
minat dan identitas, lalu mengirim follow-up (WhatsApp, Telegram,
Messenger) senatural mungkin — dan mencatat setiap balasan sebagai bahan
follow-up berikutnya, sampai closing. Semua dikendalikan dari satu
layar Studio, dengan 1 klik.

> Harga paket dan perawatan **belum diputuskan** — bagian itu tidak
> menulis harga apa pun. Harga lisensi tahunan ada di §2.

## 1. Aktivasi dari Marketplace

1. Di BINDER, buka **Marketplace** → aktifkan **CRM Studio**.
2. Paket CRM Studio diunduh dan dipasang (instalasi 1 klik, self-host
   di server Anda — data Anda tetap di mesin Anda).
3. Syarat: server dengan Postgres 16 (+ pgvector), WAHA (gateway
   WhatsApp), Python 3.12, dan **nomor WhatsApp khusus untuk pengiriman**
   (jangan pakai nomor pribadi utama — nomor baru perlu masa pemanasan,
   lihat §7).
4. Masuk ke Studio dengan **akun BINDER Anda** (tidak ada akun Studio
   terpisah, tidak ada token yang perlu disalin).
5. Ikuti **onboarding 3 langkah** saat pertama masuk: (1) sambungkan
   WhatsApp dengan scan kode QR di layar (bisa dilewati dulu dengan
   "Nanti saja"), (2) ceritakan usaha Anda (kategori + kota + nama
   usaha + tujuan: cari pelanggan baru / follow-up pelanggan lama /
   isi database), (3) masukkan lead pertama — cari di Google Maps atau
   impor CSV — lalu sistem mengusulkan segmen + campaign pertama Anda
   dengan satu tombol **Buat campaign**.
6. Sambungkan akun lain dari **Pengaturan → Channel** — semuanya
   semudah scan QR atau 1 klik, tanpa mengetik token apa pun:
   WhatsApp (scan kode QR), Telegram (scan kode QR di wizard),
   Messenger + Instagram (tombol **Hubungkan Page Facebook** — akun
   Instagram Business yang tertaut ke Page itu ikut terhubung),
   Threads / LinkedIn / TikTok (tombol **Masuk dengan …** — 1 klik,
   untuk membuktikan kepemilikan akun).

## 2. Lisensi tahunan (aktivasi)

CRM Studio memakai lisensi tahunan — satu lisensi berlaku 1 tahun
untuk satu instalasi Studio.

| Lisensi | Akun operator per channel | Harga / tahun |
|------|---------------|---------------|
| Lisensi Basic (Tier C) | 1 per channel (tanpa menu tambah akun) | Rp 600.000 |
| Lisensi Business (Tier B) | maks 5 per channel | Rp 1.000.000 |
| Lisensi Premium (Tier A) | maks 10 per channel | Rp 1.500.000 |

Batas akun berlaku **per channel**: Lisensi Premium boleh menautkan 10 akun
WhatsApp + 10 akun Telegram + 10 akun tiap channel lainnya, dan
seterusnya sesuai lisensi. Lisensi Basic hanya 1 akun per channel dan tidak ada
menu tambah akun.

Cara aktivasi:

1. Buka Studio — bila belum ada lisensi, layar **Aktivasi Lisensi**
   tampil sendiri (bukan dashboard). Pilih lisensi yang kamu butuhkan.
2. Bayar lewat transfer sesuai harga lisensi ke **Bank BNI, a.n.
   Patria Anggie Wijaya, No. Rek 2101900219** (nomor ini juga tampil
   di layar aktivasi).
3. Sesudah transfer, isi formulir **Konfirmasi Pembayaran** di layar
   yang sama: lampirkan bukti transfer, tulis nomor WhatsApp atau
   email kamu, lalu kirim. Kamu menerima **nomor referensi**
   (mis. `PB-20261206-AB12`) — simpan baik-baik.
4. Sesudah pembayaranmu diverifikasi, buka lagi layar aktivasi →
   **Cek kode lisensi saya**, masukkan nomor referensi + kontakmu →
   kode lisensimu tampil. Tempel kode itu di layar aktivasi → Studio
   langsung aktif. Menekan "Kirim konfirmasi bayar" otomatis
   mengirim notifikasi WhatsApp ke Patria dari akun operator CRM
   (bukan dari WhatsApp kamu) — tidak ada tombol WhatsApp terpisah
   lagi (R42b, 6 Des 2026).

Yang perlu diketahui:

- Tanpa kode yang valid, dashboard tidak bisa dibuka — tempel kode dulu.
- Bila lisensi kedaluwarsa, dashboard tetap bisa dibaca, tapi
  pengiriman (tool kirim, campaign) berhenti sampai lisensi
  diperpanjang. Studio mengingatkan sejak 30 hari sebelum habis.
- Lisensi menentukan berapa akun operator yang bisa ditautkan (mis. Lisensi Basic
  hanya 1 akun — tidak multi-akun). Naik lisensi berarti kode baru.
- Kode lisensi jangan dibagikan — satu kode untuk satu pembelian.
  Pindah instalasi = aktivasi ulang dengan kode yang sama selama
  masih berlaku.

## 3. Layar Studio — tiga kolom

Satu layar, tiga kolom (seperti laporan):

- **KIRI — Database.** Semua prospek Anda. Saring berdasarkan
  **interest** (minat: misalnya kopi, seafood, restoran), tier
  (unggulan/baik/berkembang), kategori, kota, asal grup, dan funnel.
  Klik satu prospek untuk melihat percakapannya di kolom tengah.
- **TENGAH — Window chat.** Percakapan dengan prospek yang dipilih,
  lintas channel (WhatsApp/Telegram/Messenger) dalam satu thread.
  Pesan yang sudah terkirim ditandai "Pesan terkirim".
- **KANAN — Menu campaign.** Materi campaign (arahan/brief), media
  yang akan disebarkan (gambar/video/dokumen), dan panel pengiriman:
  berapa kontak berhasil, berapa gagal, daftar per kontak, dan tombol
  **"Mulai broadcast baru"** + **Berhenti**. Pengirim campaign bisa
  dipilih dari daftar akun Anda (bila Anda menautkan lebih dari satu
  nomor/akun per channel); sistem bisa merotasi pengiriman antar akun
  Anda secara otomatis supaya satu nomor tidak bekerja terlalu keras.

Layar lain di menu kiri: **Cari lead baru** (cari prospek dari Google
Maps/Threads/TikTok atau impor CSV, lalu simpan yang dipilih ke
database), **Segmen** (kelompok prospek + buat segmen baru dengan
memilih jenis usaha + kota + minat dari dropdown — sistem yang
menghitung anggotanya), **Funnel** (tiga tabel Cold/Warm/Hot + Daftar
Blokir + angka konversi), **Pengaturan → Channel** (kartu per channel:
WhatsApp, Telegram, Messenger, DM Instagram, Threads, LinkedIn,
TikTok — status Terhubung/Belum terhubung + tombol Hubungkan; tiap
channel bisa menautkan beberapa akun).

## 4. Campaign pertama Anda

1. **Masukkan database.** Tiga cara: cari lead baru dari Google Maps
   (menu Database → Cari lead baru — tulis kata kunci + kota, centang
   hasil yang cocok, Simpan ke database), impor CSV sendiri (kolom kiri →
   "Tambah database sendiri" — unggah berkas CSV berisi nama, nomor
   telepon, kota, dan lain-lain; baris tanpa nomor telepon dilewati)
   atau minta operator menarik database dari Google Maps.
2. **Tulis Arahan Campaign** (kolom kanan → Materi campaign): brief
   singkat tentang apa yang ditawarkan — ini dipakai untuk menyusun
   draf pesan follow-up.
3. **Setujui batch pertama.** Sebelum pengiriman nyata pertama, Anda
   memeriksa dan menyetujui isi pesan + daftar penerima. Sesudah batch
   pertama disetujui, campaign berikutnya berjalan otomatis.
4. **Mulai broadcast baru.** Pantau di panel pengiriman: "Kontak
   Berhasil / Kontak Gagal" + status tiap kontak. Tombol **Berhenti**
   menghentikan pengiriman seketika (kurang dari satu menit).
5. **Unggah media** (kolom kanan → Media yang akan disebarkan) bila
   campaign memakai gambar/video/dokumen. Catatan jujur: pengiriman
   media otomatis masih dalam pengembangan — saat ini pesan yang
   terkirim adalah teks; media tersimpan dan ditampilkan di campaign.

## 5. Arti funnel (status prospek)

| Status | Artinya |
|---|---|
| **Cold** | Prospek baru, belum merespon. |
| **Warm** | Merespon campaign sesuai minatnya — ada ketertarikan. |
| **Hot** | Bertanya cara bergabung / nomor rekening / sudah pernah transaksi — prospek panas, segera ditindaklanjuti. |
| **Daftar Blokir** | Jelas menolak. Tidak dihubungi lagi dari nomor itu (bisa dihubungi lagi dengan nomor baru bila Anda memutuskan begitu). |
| **Kembali ke Cold** | Tidak merespon / kurang tertarik / respon negatif — kembali Cold dengan catatan "ganti campaign dengan interest berbeda". |

Setiap perubahan status tercatat: kapan, campaign apa, dan CTA
(call-to-action) apa yang memengaruhinya. Semua ini terlihat di
kolom tengah (thread) dan di ringkasan funnel di atas layar.

## 6. Membaca panel pengiriman

- **"Pengiriman Pesan selesai"** — broadcast sudah selesai diproses.
- **"5 Kontak Berhasil / 0 Kontak Gagal"** — dari 5 kontak, 5 berhasil
  menerima pesan, 0 gagal.
- Daftar per kontak menunjukkan nama, nomor, status ("Pesan terkirim"
  + jam) atau "Gagal".
- **"Mulai broadcast baru"** — memulai pengiriman untuk campaign yang
  dipilih.

## 7. Aturan main (melindungi nomor Anda)

- **Nomor baru butuh pemanasan (warm-up):** hari 1–3 maks 5 pesan/hari,
  lalu naik bertahap (10, 20, 50) sampai 100/hari sesudah hari ke-31.
  Ini supaya nomor tidak diblokir WhatsApp.
- **Jam kirim 09:00–20:00 WIB** (jam tenang 21:00–08:00).
- **Batas harian** per nomor dan per campaign.
- **STOP / opt-out dihormati seketika:** prospek yang menolak langsung
  masuk Daftar Blokir dan tidak dihubungi lagi.
- Pesan tidak pernah identik beruntun — setiap pesan ditulis bervariasi.

## 8. Ekspor data Anda

Menu **Unduh CSV** (kolom kiri bawah, atau `/api/export`) mengunduh
database Anda: nama, telepon, kota, kategori, funnel, campaign
terakhir, dan CTA. Data Anda milik Anda — kapan saja bisa diunduh
penuh.

## 9. Yang perlu Anda tahu (jujur)

- Follow-up berjalan lewat **WhatsApp** (utama), Telegram, dan
  Messenger. **Instagram sudah bisa ditautkan** (tombol Hubungkan Page
  Facebook di Pengaturan), tapi **kirim DM Instagram lewat campaign
  belum dibangun** di versi ini — penautannya sudah 1 klik, jalur
  kirimnya menyusul. LinkedIn dan TikTok bisa ditautkan (1 klik, untuk
  identitas), tapi pengiriman lewat keduanya masih manual dulu;
  Threads bisa ditautkan untuk identitas + posting/balasan — Threads
  tidak menyediakan DM lewat API resmi, jadi tidak ada kirim DM
  otomatis di sana.
- Balasan prospek masuk ke satu inbox terpadu di Studio; balasan
  dipakai otomatis sebagai bahan follow-up berikutnya.
- Peta sebaran prospek tersedia bila data Anda punya koordinat
  (dari Google Maps).
- **Custom Scrape (di Cari lead):** Anda bisa meminta scrape untuk
  akun tertentu — berdasarkan niche, liker/komentator sebuah akun,
  pengikut Anda sendiri, atau lingkaran Facebook Anda sendiri. Ada
  filter "hanya yang punya email" / "hanya yang punya nomor WhatsApp"
  — filter ini bekerja SESUDAH enrichment (sistem merayapi website
  profil untuk mencari kontak), karena tidak ada platform yang
  memberikan email/nomor sebagai data langsung. Baris tanpa nomor
  telepon tetap tidak bisa jadi prospek baru. Supaya akun Anda tidak
  diblokir: scrape hanya lewat akun Anda sendiri yang sudah
  ditautkan, dengan jeda antar profil, maks 200 baris per job, volume
  besar wajib Anda konfirmasi dulu, dan hanya jam 08:00–21:00 WIB.
  Bila platform membatasi, job berhenti — bukan diulang membabi buta.
  Daftar follower akun LAIN tidak bisa diambil lewat jalur gratis;
  anggota grup Facebook juga tidak tersedia di mana pun.
- **LinkedIn — cari di LinkedIn, impor satu per satu (di Cari
  lead):** Studio TIDAK PERNAH mengakses LinkedIn. Anda mengisi kata
  kunci di Studio, pencarian dibuka di tab LinkedIn Anda sendiri,
  dan tiap profil masuk karena Anda sendiri yang memilihnya — lewat
  bookmarklet sekali pasang (klik di halaman profil → periksa →
  simpan) atau tempel URL profil secara manual. Tidak ada scrape
  follower LinkedIn — itu melanggar aturan LinkedIn dan berisiko
  akun Anda dibatasi. Profil LinkedIn yang Anda impor boleh jadi
  prospek tanpa nomor telepon (tindak lanjutnya manual di LinkedIn).
- Bila ada yang tidak jalan (misalnya sesi WhatsApp terputus),
  operator Anda akan memulihkannya — biasanya tanpa Anda perlu
  scan ulang QR.
