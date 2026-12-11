---
name: CRM Segment
description: "Mengelompokkan lead menurut jenis usaha, memberi tag tier dan skor, lalu menghitung skor tiap lead untuk memilih segmen campaign."
---

# Skill: Segmentasi Lead (crm-segment)

## Kapan dipakai

Dipakai ketika agen perlu mengelompokkan lead sebelum memilih campaign:
sesudah lead baru masuk dari scrape atau impor, sebelum campaign dinaikkan,
atau ketika Patria meminta daftar lead untuk satu jenis usaha atau satu
kelompok minat.

## Yang dilakukan skill ini

- Mengelompokkan lead menurut jenis usaha dari kata kunci nama
  (kopi dan kedai, seafood, masakan Indonesia, Jepang, steak dan barat,
  atau restoran umum bila tidak ada kata kunci yang cocok).
- Memberi tag pada tiap lead: tier rating (unggulan, baik, berkembang),
  tier ulasan (ramai atau sepi), dan kesiapan digital (sudah punya website
  atau masih butuh).
- Menghitung skor lead dari rating, jumlah ulasan, dan kelengkapan data
  (website dan email menambah skor; balasan positif menambah skor).
- Memakai kelompok kemiripan dari embedding bila tersedia: lead yang
  profilnya mirip dikelompokkan bersama, dan lead paling mirip dengan satu
  lead bisa dicari untuk melihat contoh pendekatan yang berhasil.

## Aturan

- Satu lead punya satu kelompok utama (jenis usaha terkuat); minat lain
  tercatat sebagai tag, bukan kelompok kedua.
- Skor selalu bisa diaudit: rumusnya tercatat di dokumen desain Fase 2.
- Segmentasi tidak pernah mengubah isi lead, hanya kelompok, tag, dan skor.
- Kelompok kemiripan dari embedding adalah sinyal tambahan, bukan
  satu-satunya dasar memilih campaign — kelompok aturan dan skor yang
  memutuskan.
- Semua perubahan tercatat dengan waktu WIB.

## Keluaran

Daftar segmen beserta jumlah lead tiap segmen, skor tiap lead, dan daftar
lead paling mirip bila diminta. Daftar ini yang dipakai untuk memilih
segmen campaign berikutnya.
