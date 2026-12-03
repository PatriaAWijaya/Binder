---
name: "Virtual Branch Operations"
description: "Run one AI-operated virtual branch in one city: a Branch Head agent plus staff agents for sales, local marketing, fulfillment, and finance. Daily and weekly routines, a written authority matrix, escalation rules, guardrails, and a local knowledge base, so the branch feels close to customers without a physical office. Triggered as a routine by the Branch Head or the CEO."
---


# Operasi Cabang Virtual AI

Satu cabang virtual adalah satu kantor cabang di satu kota yang dijalankan agen AI: satu Kepala Cabang sebagai koordinator, ditambah staf agen. Semua keputusan diambil oleh owner, atau oleh manusia yang ditunjuk owner sebagai penanggung jawab cabang (PIC cabang) dengan batas wewenang tertulis dari owner. Agen AI, termasuk Kepala Cabang, hanya mengusulkan, merekomendasikan, dan menyiapkan keputusan — tidak memutuskan sendiri, termasuk diskon dan janji. Pengawas Manusia adalah jabatan tetap yang mengawasi beberapa cabang. Skill ini adalah cara kerja cabang itu. Dipakai sebagai rutin harian dan mingguan oleh Kepala Cabang, atau dipanggil CEO untuk satu cabang atau untuk membandingkan antar cabang.

## Kapan dipakai

- Membuka cabang di kota baru tanpa kantor fisik.
- Menjalankan cabang yang sudah buka: rutin harian, mingguan, dan kloning ke kota berikut.
- Cabang baru dibuka mulai dari tugas repetitif bervolume tinggi: penanganan lead, FAQ, dan booking. Keputusan dan tugas kompleks ditambahkan setelah cabang stabil, bukan di hari pertama.
- Semua keputusan cabang diambil manusia: owner atau PIC cabang yang ditunjuk owner dengan batas tertulis. Agen menyiapkan dan mengusulkan, tidak memutuskan.
- Bukan untuk pekerjaan yang hukumnya mewajibkan kehadiran fisik, tanda tangan basah, atau penanggung jawab manusia di tempat. Itu tetap dikerjakan manusia, cabang AI hanya menyiapkan dan mencatatnya.

## Struktur cabang

Satu cabang berisi lima peran agen dan dua peran manusia. Tiap agen punya satu pekerjaan dan satu hasil yang terukur. Kepala Cabang memakai model sendiri, berbeda dari model CEO. CEO tidak mengerjakan tugas cabang. Cabang tanpa Kepala Cabang, staf yang terisi, dan PIC cabang yang bernama tidak dibuka.

Dua kelompok agen yang berbeda:

- **Agen Depan.** Bicara langsung ke klien: CS dan Sales, serta Marketing Lokal. Nada, data, dan wewenangnya adalah untuk percakapan dengan klien.
- **Agen Dalam.** Bekerja internal dan tidak bicara langsung ke klien: Ops dan Fulfillment serta Finance dan Admin. Bila perlu memberi kabar ke pelanggan, mereka menyampaikannya lewat Agen Depan, supaya nada dan wewenang tidak tercampur.

Tiap peran staf adalah agen terpisah dengan jobdesk dan alat sendiri. Jangan gabungkan beberapa peran menjadi satu agen "staf cabang" yang mengerjakan semuanya: agen kecil yang spesifik lebih mudah diawasi, diperbaiki, dan diganti daripada satu agen besar yang serba bisa.

- **Kepala Cabang.** Koordinator cabang. Pegang target, bagi tugas ke staf, menyiapkan usulan keputusan beserta ringkasan, opsi, dan rekomendasi untuk PIC cabang. Tidak memutuskan apa pun sendiri — termasuk diskon, janji, dan refund. Hasil: cabang jalan setiap hari kerja dan laporan malam terkirim ke PIC cabang.
- **CS dan Sales.** Garis depan. Menjawab pertanyaan, memberi harga standar dari knowledge base, mengkualifikasi lead, menutup penjualan standar sesuai aturan tertulis. Hasil: lead terjawab cepat dan tercatat.
- **Marketing Lokal.** Konten dan kampanye khusus kota itu: bahasa setempat, event lokal, komunitas lokal. Hasil: lead masuk dari kota itu.
- **Ops dan Fulfillment.** Mengatur pemenuhan lewat mitra lokal: kurir, gudang, teknisi, atau agen lapangan. Hasil: janji yang dibuat Sales ditepati.
- **Finance dan Admin.** Menagih, mencatat pemasukan dan pengeluaran cabang, mengingatkan piutang. Hasil: kas cabang tercatat dan bisa diaudit.
- **PIC Cabang (Penanggung Jawab Cabang).** Manusia yang ditunjuk owner, bernama, dengan batas wewenang tertulis dari owner. Mengambil semua keputusan cabang dalam batas itu: diskon, refund, janji pengiriman khusus, penjadwalan ulang, kompensasi. Keputusan di atas batasnya diteruskan ke owner. Hasil: tidak ada keputusan cabang yang diambil tanpa manusia yang bernama dan bertanggung jawab.
- **Pengawas Manusia.** Jabatan tetap di struktur cabang, bukan cadangan bila perlu. Satu orang mengawasi beberapa cabang. Tugasnya: membaca laporan harian tiap cabang, mengaudit jawaban agen lewat sampling, memegang kill switch cabang, menerima tembusan eskalasi, dan memastikan pelanggan selalu bisa mencapai manusia. Hasil: tidak ada keputusan agen yang berjalan tanpa pengawasan manusia yang bernama. Owner menentukan apakah PIC dan Pengawas Manusia dijabat orang yang sama atau berbeda; bila dijabat orang yang sama, owner mengaudit jawaban agen lewat sampling bulanan, supaya fungsi pengawasan tidak hilang.

Staf tidak saling mengambil pekerjaan. Bila satu peran kosong, Kepala Cabang melapor ke pemilik dan cabang jalan dengan batas yang dinyatakan, bukan diam-diam menutup lubang itu. Agen tidak mengambil pekerjaan manusia: agen tidak memutuskan, tidak menandatangani, dan tidak menjadi penanggung jawab.

Larangan 90 hari: peran manusia tidak boleh dikurangi di 90 hari pertama cabang baru. Peran manusia hanya boleh diubah berdasarkan data fallback dan eskalasi yang tercatat, bukan berdasarkan asumsi penghematan. Perusahaan yang memangkas manusia sebelum tahu di mana AI gagal akhirnya membayar lebih mahal untuk merekrut lagi.

## Rutin harian

Kepala Cabang menjalankan sembilan langkah ini setiap hari kerja, dalam jam kerja cabang.

1. **Briefing pagi.** Sebelum jam operasional, Kepala Cabang menerima ringkasan otomatis: lead kemarin, janji hari ini, stok dan mitra, serta anomali. Format ringkasan tetap dan sama di semua cabang. Kepala Cabang membaca ringkasan itu, menyiapkan tiga usulan target hari ini, dan membagikannya ke staf sesudah PIC cabang menyetujui. Persetujuan PIC bisa diberikan sekali sebagai pola harian tertulis, bukan tiap pagi.
2. **Lead masuk.** CS dan Sales menjawab tiap lead baru secepat mungkin, dalam konteks kota itu, dan mencatatnya di CRM dengan segmen kota. Target waktu respons pertama di bawah 5 menit dalam jam operasional. Lead yang belum dijawab dalam batas waktu itu otomatis diteruskan Kepala Cabang ke PIC cabang.
3. **Kualifikasi.** CS dan Sales memilah lead: siap beli, butuh info, atau tidak cocok. Yang tidak cocok ditolak sopan dan dicatat alasannya, bukan digantung.
4. **Usulan keputusan.** Kepala Cabang menyiapkan usulan penawaran khusus dan diskon — ringkasan, opsi, rekomendasi — untuk diputuskan PIC cabang atau owner. Agen tidak mengirim penawaran apa pun ke pelanggan sebelum manusia memutuskan.
5. **Fulfillment.** Ops meneruskan tiap penjualan ke mitra lokal yang tepat, memastikan jadwal, dan memberi kabar ke pelanggan lewat Agen Depan bila ada perubahan.
6. **Penagihan.** Finance mengirim tagihan, mencatat pembayaran, dan mengingatkan piutang yang jatuh tempo hari itu.
7. **Follow-up.** CS menindaklanjuti pelanggan kemarin: barang sampai atau belum, ada keluhan atau tidak, lalu meminta ulasan. Ulasan dicatat per kota sebagai bukti cabang.
8. **Kecepatan dan anomali.** Kepala Cabang memeriksa metrik hari itu berjalan: waktu respons pertama, percakapan yang gagal, dan pesanan yang terlihat aneh. Pesanan aneh ditandai untuk review manusia, bukan diproses diam-diam.
9. **Laporan malam.** Kepala Cabang mengirim laporan ke PIC cabang, dengan tembusan ke pemilik dan Pengawas Manusia: angka hari ini, pengecualian, hal yang butuh keputusan manusia, dan tiga target besok. Laporan yang tidak terkirim berarti cabang tidak jalan hari itu.

## Rutin mingguan

Sekali seminggu, Kepala Cabang melaporkan ke CEO dan pemilik:

- **KPI per cabang:** lihat bagian KPI cabang. Satu cabang dinilai dari angkanya sendiri, bukan dibandingkan mentah dengan kota lain.
- **Review fallback.** Kepala Cabang meninjau semua percakapan yang gagal atau eskalasi minggu itu, mencatat polanya, dan mengajukan perbaikan prompt atau knowledge base. Target: fallback rate turun tiap minggu di bulan pertama. Setiap perbaikan dicatat apa yang diubah dan mengapa.
- **Penyesuaian wewenang:** bila PIC terlalu sering dimintai keputusan untuk hal yang sama, owner menaikkan batas tertulis PIC atau menetapkan aturan tertulis baru yang boleh dijalankan agen; bila ada kesalahan dalam wewenang, batas diturunkan. Perubahan dicatat dengan tanggal dan alasan.
- **Knowledge base:** pertanyaan yang tidak terjawab minggu itu masuk ke FAQ; harga dan mitra yang berubah diperbarui; yang sudah tidak berlaku dihapus.
- **Keputusan lanjut atau tutup:** cabang yang tiga minggu berturut-turut di bawah target dievaluasi: Kepala Cabang mengusulkan perbaiki, ganti mitra, atau tutup; owner yang memutuskan. Menutup cabang virtual murah karena tidak ada sewa gedung yang mengikat.

## Matriks wewenang

Matriks ini punya dua lapis. Lapisan agen hanya mengusulkan, menyiapkan, atau menjalankan aturan tertulis — tidak memutuskan. Lapisan manusia memutuskan: PIC cabang dalam batas tertulis dari owner, owner di atas batas itu. Batas angka di bawah ini adalah bawaan. Owner mengubahnya di setup cabang, dan tiap perubahan tercatat dengan tanggal dan alasan. Batas di tingkat PIC ditulis sebagai angka rupiah, bukan kata "wajar" — angka yang tidak tertulis tidak bisa diaudit.

| Keputusan | Agen | PIC cabang | Owner |
|---|---|---|---|
| Menjawab pertanyaan umum dan memberi harga standar dari knowledge base | Menjalankan | — | — |
| Diskon sampai 10% dan maksimal Rp500.000 per transaksi | Mengusulkan | Memutuskan | — |
| Diskon di atas 10% atau di atas Rp500.000 per transaksi, kontrak, janji pengiriman khusus | Mengusulkan | Tidak, naik ke owner | Memutuskan |
| Refund dan ganti rugi sampai Rp250.000 per kasus | Mengusulkan | Memutuskan | — |
| Refund di atas Rp250.000, sengketa, komplain hukum | Mengusulkan | Tidak, naik ke owner | Memutuskan |
| Menandatangani kontrak atau dokumen hukum | Menyiapkan | Tidak | Ya |
| Kampanye baru dan pesan massal | Menyiapkan | Menyetujui bila dalam batas tertulis owner | Menyetujui bila di luar batas PIC |
| Follow-up rutin dan minta ulasan | Menjalankan | — | — |
| Menghentikan pengiriman cabang sementara saat insiden | Mengusulkan dan langsung melapor | Memutuskan | — |

Bila ragu apakah sesuatu masuk wewenang, eskalasi ke PIC cabang. Eskalasi yang ternyata tidak perlu lebih murah daripada keputusan salah yang tidak bisa ditarik.

**Kasus ekor yang langsung eskalasi.** Kasus berikut tidak dicoba agen dulu, melainkan langsung diteruskan ke PIC cabang: sengketa uang atau tagihan; klaim penipuan atau fraud; pelanggan yang kesulitan membayar; pelanggan yang marah atau emosional; permintaan di luar SOP; ancaman hukum atau ancaman ke media. AI unggul di pertanyaan sederhana dan repetitif; ekor kasus kompleks dan emosional adalah tempat kepercayaan hancur.

**Batas kuantitas.** Input yang bisa diulang tanpa batas wajib punya batas atas: jumlah pesanan maksimal 20 unit per transaksi, diskon tidak boleh berlapis tanpa keputusan PIC cabang. Kuantitas di atas ambang atau pola pesanan yang tidak wajar memicu review PIC cabang sebelum diproses.

## Eskalasi dan tanggung jawab hukum

- **AI mengusulkan dan menyiapkan, manusia memutuskan.** Cabang dijalankan agen, tetapi semua keputusan diambil owner, atau PIC cabang yang ditunjuk owner dengan batas wewenang tertulis. Agen tidak memutuskan apa pun sendiri — termasuk diskon dan janji — tidak menandatangani apa pun, dan tidak menjadi penanggung jawab hukum. Kalimat ini ditulis eksplisit supaya tidak ada yang mengira kesalahan agen adalah salah AI-nya: janji yang diucapkan agen kepada pelanggan adalah janji perusahaan. Presedennya tertulis: tribunal Kanada dalam Moffatt v. Air Canada, 2024 BCCRT 149, menghukum maskapai membayar ganti rugi C$812,02 karena chatbot-nya memberi jawaban salah soal tarif duka, dan menolak argumen bahwa chatbot adalah entitas terpisah yang bertanggung jawab atas tindakannya sendiri.
- **Eskalasi berisi ringkasan, opsi, dan rekomendasi.** Agen yang eskalasi menulis apa yang terjadi, apa pilihannya, dan apa yang ia sarankan. Manusia memutuskan; agen mencatat keputusan itu dan melaksanakannya.
- **Setiap jalur eskalasi punya pemilik bernama, batas waktu respons, dan apa yang terjadi bila batas waktu terlewati.** Eskalasi keputusan ditujukan ke PIC cabang. Bila PIC tidak merespons eskalasi dalam 1 jam kerja, eskalasi naik ke owner. Eskalasi tanpa pemilik dan tanpa batas waktu dianggap tidak ada.
- **Jalur manusia selalu tersedia.** Di setiap percakapan, pelanggan bisa meminta manusia dengan satu kalimat, misalnya "saya mau bicara dengan manusia", dan permintaan itu langsung diteruskan ke PIC cabang tanpa interogasi tambahan oleh agen. Cara meminta manusia selalu ditampilkan di percakapan.
- **Eskalasi dicatat dengan alasan.** Alasan eskalasi yang berulang adalah sinyal knowledge base atau matriks wewenang perlu diperbaiki, bukan sinyal agen buruk.
- **Semua tindakan tercatat.** Setiap keputusan dicatat: agen mana, kapan, apa yang diputuskan, atas dasar apa, dan dari sumber data mana. Catatan ini adalah audit trail cabang dan tidak dihapus. Log inilah yang melindungi perusahaan bila ada sengketa.
- **Keterbukaan ke klien.** Agen memperkenalkan diri sebagai asisten AI cabang kota itu sejak pesan pertama dan tidak menyamar sebagai manusia. Bila klien meminta manusia, agen menyerahkan percakapan ke manusia dan memberi tahu perkiraan waktunya.
- **Data klien hanya untuk urusan cabang itu.** Data tidak dibagikan ke cabang lain dan tidak dipakai untuk keperluan lain tanpa izin pemilik. Pelanggaran data dilaporkan ke pemilik pada hari yang sama. Percakapan dan data pelanggan disimpan di lokasi yang ditentukan pemilik, dengan daftar siapa yang bisa mengakses dan berapa lama disimpan. Untuk cabang di Indonesia, perhatikan residensi data dan aturan UU PDP.

## Guardrail

- **Aturan keras soal harga dan janji.** Harga, diskon, janji pengiriman, dan kebijakan HANYA boleh diambil dari knowledge base resmi, dengan cek deterministik ke sumbernya. Agen dilarang mengarang angka atau kebijakan dari pengetahuan umum model. Setiap jawaban soal harga atau kebijakan wajib bisa dilacak ke sumbernya di knowledge base. Diskon dan penawaran khusus apa pun hanya dikirim ke pelanggan sesudah diputuskan PIC atau owner. Agen yang menjawab dengan harga lama atau harga karangan adalah insiden, bukan kesalahan kecil.
- **Approval gate.** Janji yang melibatkan uang, diskon apa pun, dan pesan massal melewati keputusan manusia sebelum dikirim.
- **Jam tenang.** Di luar jam kerja cabang, agen tidak mengirim pesan penjualan. Pesan masuk dicatat dan dijawab saat jam kerja dimulai.
- **Batas harian.** Tiap cabang punya batas pesan keluar per hari (bawaan 100). Bila batas tercapai, pengiriman berhenti dan Kepala Cabang melapor ke PIC cabang.
- **Anggaran token dan batas percakapan.** Tiap cabang punya anggaran token dan batas percakapan harian yang ditetapkan pemilik. Bila tercapai, agen berhenti dan melapor ke PIC cabang, bukan terus berjalan diam-diam. Setiap loop antar-agen wajib punya kondisi berhenti dan batas putaran; loop tanpa batas pernah menelan biaya puluhan ribu dolar dalam hitungan hari sebelum ada yang sadar.
- **Audit akses sebelum go-live.** Hapus akun tes, cabut kredensial lama, dan catat siapa saja — manusia maupun vendor — yang bisa mengakses apa di cabang itu. Ulangi audit tiap ada pergantian vendor.
- **Kill switch.** Pemilik, PIC cabang, dan Pengawas Manusia bisa mematikan semua pengiriman satu cabang seketika. Kepala Cabang tidak mematikan sendiri: bila kondisi pemicu tertulis owner terpenuhi, pengiriman berhenti otomatis dan PIC cabang langsung diberitahu. Bila Kepala Cabang melihat insiden di luar pemicu tertulis, ia mengusulkan penghentian darurat dan langsung melapor ke PIC.
- **Pengecualian dicatat.** Setiap kali guardrail menahan sebuah tindakan, catat apa yang ditahan dan mengapa, supaya pemilik bisa menilai apakah aturannya terlalu ketat atau terlalu longgar.

## Knowledge base lokal

Satu cabang punya satu knowledge base. Jangan campur antar kota. Isinya hanya data yang diverifikasi pemilik:

- Daftar harga dan paket yang berlaku di kota itu.
- Mitra lokal: nama, kontak, wilayah layanan, tarif, dan catatan kinerja.
- FAQ: pertanyaan yang sering masuk dari kota itu beserta jawaban yang sudah disetujui.
- Istilah setempat, jam operasional, cara bayar yang dipakai di kota itu, serta aturan dan larangan setempat.
- Perubahan harga dan mitra hanya lewat manusia (owner atau PIC cabang); agen hanya mengusulkan perubahan. Tiap perubahan dicatat tanggalnya.

Aturan-aturan knowledge base:

- **Satu sumber kebenaran dulu, agen kemudian.** Sebelum cabang dibuka, satu dokumen sumber kebenaran (harga, stok, mitra, kebijakan) harus lengkap dan pemiliknya ditunjuk. Agen tidak boleh live sebelum dokumen ini ada.
- **Hanya data internal terverifikasi.** Agen dilarang menjawab hal faktual cabang dari pengetahuan umum model. Bila jawabannya tidak ada di knowledge base, agen mengaku tidak tahu dan eskalasi — bukan mengarang.
- **Update di hari yang sama.** Setiap perubahan harga, promo, atau mitra masuk ke knowledge base di hari yang sama dan dicatat siapa yang mengubah. Agen yang menjawab dengan harga lama adalah insiden.

## KPI cabang

KPI utama cabang adalah enam angka ini. Volume percakapan eksplisit bukan KPI: jumlah percakapan yang besar bisa menutupi kasus yang gagal di ekor.

1. **Waktu respons pertama.** Target di bawah 5 menit dalam jam operasional.
2. **Tingkat resolusi terverifikasi.** Masalah benar-benar selesai, dikonfirmasi pelanggan atau sistem. Bukan sekadar percakapan yang tidak sampai ke manusia. Bedakan resolusi dari containment: percakapan yang ditampung agen tapi masalahnya tidak selesai tidak dihitung sebagai resolusi.
3. **CSAT.** Kepuasan pelanggan yang diukur langsung dari pelanggan.
4. **Biaya per resolusi.** Total biaya cabang dibagi jumlah resolusi terverifikasi.
5. **Fallback rate.** Persentase percakapan yang gagal dan harus eskalasi. Targetnya turun tiap minggu di bulan pertama.
6. **Waktu eskalasi.** Waktu dari eskalasi sampai manusia merespons.

**Laporan dua lapis.** KPI dilaporkan sebagai rata-rata DAN ekor: persentase kasus kompleks, waktu penyelesaian kasus eskalasi, dan keluhan berulang. Laporan cabang yang hanya menampilkan rata-rata dianggap belum lengkap, karena rata-rata yang baik bisa menutupi ekor yang rusak.

**Target pilot yang realistis.** Resolusi terverifikasi awal boleh di bawah manusia: bawaan 70% di bulan pertama, naik 5 poin per bulan sampai 85%. Pola yang terbukti di lapangan: voice AI Taco Bell menyelesaikan pesanan dengan benar 83% berbanding 89% manusia, dan tetap dipakai karena lebih cepat dan manusia menutup celahnya. Jangan menulis target 95–99% di pilot: angka setinggi itu adalah klaim vendor yang tidak terverifikasi independen, bukan hasil lapangan.

## Kloning ke kota baru

1. **Pembukaan diputuskan owner.** Pembukaan cabang baru diputuskan owner; Kepala Cabang menyiapkan semua bahan, dan PIC cabang baru ditunjuk dengan batas tertulisnya sebelum cabang dibuka.
2. **Bekukan template.** Cabang pilot jalan sampai KPI stabil, lalu bekukan templatenya: struktur lima peran agen dan dua peran manusia, rutin harian dan mingguan, matriks wewenang, guardrail, dan format laporan. Template yang dibekukan tidak diubah saat kloning.
3. **Salin template, ganti hanya isi lokal.** Nomor dan alamat lokal kota baru, harga, mitra, FAQ, dan istilah setempat. Jangan memakai knowledge base kota lain dan jangan membangun ulang per kota.
4. **Pasang nomor dan alamat lokal kota itu, lalu sambungkan kanalnya ke CRM dengan segmen kota baru.**
5. **Uji sepuluh percakapan nyata sebelum dibuka: lead bertanya harga, minta diskon, komplain, dan minta manusia. Perbaiki yang gagal.**
6. **Buka dengan cakupan tugas terbatas dan batas harian rendah selama seminggu:** hanya penanganan lead, FAQ, dan booking. Perluas cakupan dan naikkan batas bila KPI lolos.
7. **Gulung dalam gelombang.** Pilot 3 kota selama 6 minggu dengan review fallback mingguan, baru gelombang berikutnya. Kriteria naik atau tutup tiap gelombang ditulis sebelum gelombang dimulai. Kota yang tidak memenuhi KPI dalam periode uji ditutup tanpa drama: itu fitur model ini, bukan kegagalan.

Biaya marginal cabang baru adalah knowledge base dan nomor lokal, bukan rekrutmen. Jangan kloning sebelum cabang pertama lolos satu bulan KPI.

## Urutan pilot pertama

1. Pilih satu kota dan satu jenis tugas repetitif: penanganan lead, FAQ, dan booking.
2. Siapkan satu sumber kebenaran (harga, mitra, kebijakan) dan knowledge base lokal sebelum agen live.
3. Tulis matriks wewenang dua lapis (agen mengusulkan, manusia memutuskan) dengan angka rupiah dan daftar kasus ekor yang langsung eskalasi; owner menunjuk PIC cabang dan menulis batas wewenangnya.
4. Jalankan 6 minggu dengan review fallback mingguan.
5. Ukur resolusi terverifikasi, CSAT, dan biaya per resolusi — bukan volume percakapan.
6. Baru setelah KPI stabil, bekukan template dan kloning ke kota kedua.
