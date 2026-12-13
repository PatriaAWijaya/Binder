# Database CRM Studio (PGlite, pintu tunggal)

Modul mandiri Tahap 2 fondasi bundling BINDER. Layanan database satu pintu
di atas PGlite 0.6.3 + pgvector (`@electric-sql/pglite-pgvector` 0.1.3,
ekstensi vector 0.8.7). Skema 18 tabel aplikasi dari
`plugins/crm-studio/code/sql/001` sampai `013`, disalin ke
`src/migrations.ts` sebagai migrasi berversi 1 sampai 13.

Modul ini belum tersambung ke proses utama Electron, renderer, worker
Python, atau plugin MCP. Integrasi itu pekerjaan tahap berikutnya, sesudah
keputusan urutan rebase upstream.

## Kenapa pintu tunggal

PGlite melayani satu koneksi dalam satu proses. Semua pemakai lain
(worker, plugin MCP, Studio UI) wajib lewat layanan ini, tidak boleh
membuka berkas data sendiri. Semua operasi masuk satu antrean serial FIFO
yang adil, jadi tulisan dan query konkuren dari banyak klien tidak saling
merusak. Satu operasi gagal tidak merusak antrean berikutnya.

## API

```ts
import { createCrmDatabase } from './src/index';

const db = createCrmDatabase({
  dataDir,          // wajib, dari pemanggil (folder data pengguna aplikasi)
  backupDir,        // opsional, default folder backups di samping dataDir
  restoreFrom,      // opsional, bytes dump untuk dataDir yang masih kosong
  logger,           // opsional, (message: string) => void
});

await db.start();                 // kunci, ekstensi, migrasi, cek integritas
await db.health();                // { status, schemaVersion, appTableCount,
                                  //   vectorVersion, queueDepth, uptimeMs, ... }
await db.query<T>(sql, params);   // terparameter, lewat antrean
await db.execute(sql, params);    // sama, untuk tulisan
await db.transaction(async (tx) => {
  await tx.execute(sql, params);  // di dalam fn pakai tx, bukan db
});
await db.schemaVersion();         // versi migrasi tertinggi terpasang
const bytes = await db.dump();    // Uint8Array tar.gz seluruh dataDir
await db.stop();                  // tunggu antrean kosong, tutup, lepas kunci

const worker = db.client('worker');       // handle klien simulasi
const segment = db.client('crm-segment'); // antrean yang sama
await worker.query(sql, params);
```

Error dibungkus `CrmDatabaseError` dengan `code`: `already_running`,
`locked`, `restore_target_not_empty`, `backup_failed`, `migration_failed`,
`integrity_failed`, `query_failed`, `not_running`, `start_failed`,
`stop_failed`. Pesan asli query tersimpan di `cause`.

## Perilaku start

1. Kunci instansi tunggal: registry in-process plus file kunci
   `<dataDir>.lock` berisi pid. Kunci basi dari proses mati diambil alih.
   Instansi kedua pada dataDir yang sama ditolak.
2. `CREATE EXTENSION IF NOT EXISTS vector`, lalu tabel metadata
   `crm_schema_migrations` (bukan tabel aplikasi, tidak dihitung ke 18).
3. Migrasi pending diterapkan berurutan, satu transaksi per migrasi,
   idempoten. Bila data lama ada (atau hasil restore) dan ada migrasi
   pending, dump cadangan ditulis dulu ke `backupDir` sebagai
   `pre-migration-v{dari}-ke-v{ke}-{waktu}.tar.gz`. Cadangan gagal berarti
   migrasi batal.
4. Pemeriksaan integritas: tepat 18 tabel aplikasi ada, ekstensi vector
   aktif, versi skema sama dengan versi terbaru. Gagal berarti start
   gagal dan kunci dilepas.

Satu pengecualian dari skema sumber: seed `akun_operator` di migrasi 008
(handle dan id eksternal akun operator nyata) tidak disertakan. Instalasi
baru mulai tanpa akun operator. Seed preset enrichment 007 ikut karena
generik.

## Batasan

- Satu koneksi, satu proses pemilik. Klien di proses lain (worker Python,
  MCP) belum bisa menyambung langsung; mereka butuh saluran IPC atau
  socket lokal yang disediakan proses utama. `db.client(name)` saat ini
  handle dalam proses yang sama, untuk membuktikan pola antrean bersama.
- Antrean serial berarti tulisan besar memblokir pembaca di belakangnya.
  Tulisan batch dalam satu transaksi adalah pola yang dianjurkan.
- Di dalam `transaction(fn)` jangan memanggil `db.query` dan kawan
  kawannya, itu deadlock antrean. Pakai `tx`.
- Pemeriksaan integritas bersifat struktural (tabel, ekstensi, versi).
  PGlite tidak menyediakan pemeriksaan checksum halaman seperti
  `pg_checksums`, jadi kerusakan bit di berkas data belum terdeteksi di
  sini.
- `restoreFrom` hanya untuk dataDir kosong. Pemulihan menimpa data yang
  ada sengaja tidak disediakan.

## Menjalankan uji

```sh
cd plugins/crm-studio/foundation/database
bun install   # lokal di folder ini, node_modules tidak masuk git
bun run e2e   # atau: bun scripts/e2e.ts
```

Uji E2E memakai data sintetis dan direktori sementara, menulis laporan
`.e2e-report.json`, dan keluar nonzero bila ada yang gagal. Bukti yang
diperiksa: tepat 18 tabel aplikasi, vector aktif, 183 lead berembedding
384, HNSW top 10 cocok exact scan dan benar benar memakai indeks,
tulisan dan query konkuren 5 klien plus 1 klien rusak, transaksi
konkuren, kunci instansi tunggal, health, dump lalu restore ke instansi
baru, restart dataDir sama, migrasi ulang idempoten, dan cadangan
sebelum migrasi.

## Titik sambung integrasi (belum dikerjakan)

1. Proses utama Electron: buat instansi dengan `dataDir` di folder data
   pengguna aplikasi, `start()` saat aktivasi satu tombol, `stop()` pada
   jalur keluar aplikasi, `health()` untuk mesin status empat nilai.
2. Saluran untuk proses lain: IPC untuk renderer dan Studio UI, socket
   lokal atau stdio untuk worker Python dan 6 plugin MCP. Semua tetap
   berakhir di antrean layanan ini.
3. Pengemasan: dependensi dinyatakan lokal di `package.json` modul ini,
   root `package.json` dan `bun.lock` belum diubah. Saat bundling,
   paket PGlite sekitar 27 MB harus ikut installer dan jalur aset WASM
   diverifikasi di aplikasi terpaket, tiga platform.
4. Migrasi data live Postgres 16 ke PGlite adalah pekerjaan tahap
   aktivasi, bukan modul ini. Modul ini hanya menyediakan dump dan
   restore dataDir PGlite.
