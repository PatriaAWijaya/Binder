---
name: CRM Scrape
description: "Menarik database lead dari Google Maps berdasarkan kata kunci dan kota, atau impor dari berkas CSV, lengkap dengan dedup dan ekspor."
---

# Skill: Tarik Database Lead (crm-scrape)

## Kapan dipakai

Dipakai ketika agen perlu menarik database lead baru dari sumber live —
Google Maps berdasarkan kata kunci + kota, atau impor dari berkas CSV —
sebelum lead itu dikelompokkan dan di-follow-up. Juga dipakai untuk
melihat daftar lead yang sudah ada dan mengekspornya sebagai CSV.

## Yang dilakukan skill ini

- Menarik lead dari Google Maps berdasarkan kata kunci dan kota:
  nama, telepon, website, alamat, kota, kategori, rating, jumlah
  ulasan, dan koordinat bila tersedia. Hasilnya masuk database dengan
  sumber tercatat dan tanggal tarik — lead yang sama dari dua tarikan
  digabung, bukan ganda.
- Mengimpor lead dari berkas CSV dengan format yang sama, lengkap
  dengan dedup berdasarkan nomor telepon dan sumber.
- Menampilkan daftar lead dengan filter kota, kategori, atau sumber,
  dan mengekspornya sebagai CSV dengan kolom lengkap termasuk kategori
  funnel saat ini, campaign terakhir, CTA terakhir, dan flag atensi.

## Aturan

- Lead hanya dari sumber terverifikasi — jangan mengarang nama, nomor,
  atau data lain. Bila satu baris CSV tidak punya nomor telepon,
  baris itu dicatat sebagai tanpa telepon, bukan diisi nomor karangan.
- Scraping mengikuti aturan pemakaian sumbernya; penarikan besar
  dilakukan bertahap dan tercatat, bukan sekaligus tanpa jeda.
- Data pribadi diperlakukan sebagai data pribadi: nomor telepon tidak
  disebar ke luar sistem tanpa keperluan yang jelas.
- Hasil scrape selalu dicek jumlahnya (ditemukan, baru, ganda, tanpa
  telepon) sebelum dipakai campaign — angka yang dilaporkan harus
  dari hitungan nyata, bukan perkiraan.

## Keluaran

Jumlah lead yang ditemukan, baru, ganda, dan tanpa telepon per tarikan;
daftar lead sesuai filter; berkas CSV hasil ekspor. Semua tercatat
dengan waktu WIB.
