# Supervisor Proses CRM Studio

Modul TypeScript mandiri untuk Tahap 2 fondasi bundling BINDER. Supervisor menyalakan, memantau, menyalakan ulang, dan mematikan layanan anak seperti database, gateway WhatsApp, Studio UI, worker, dan plugin MCP. Modul ini belum disambungkan ke proses utama Electron dan belum mengubah perilaku rilis apa pun. Tanpa dependensi eksternal baru, hanya memakai modul bawaan Node.

## Berkas

| Berkas | Isi |
| --- | --- |
| `types.ts` | Definisi layanan, status, alasan gagal, adapter proses |
| `supervisor.ts` | Kelas `Supervisor` dan `SupervisorError` |
| `lifecycle.ts` | Menyalakan satu layanan, menunggu sehat, mematikan proses |
| `node-adapter.ts` | Adapter `child_process` dan alokasi port loopback |
| `index.ts` | Ekspor publik modul |
| `supervisor-e2e.ts` | Uji E2E dengan proses dummy nyata |

## API

```ts
import { Supervisor } from "./index";

const supervisor = new Supervisor([
  {
    id: "database",
    command: { file: "/path/runtime", args: ["database.js"] },
    needsPort: true,
    healthCheck: async ({ port }) => {
      const res = await fetch(`http://127.0.0.1:${port}/health`);
      return res.ok;
    },
    startTimeoutMs: 30000,
    healthIntervalMs: 5000,
    healthFailureThreshold: 3,
    restart: { maxRestarts: 3, baseDelayMs: 1000, maxDelayMs: 15000, stableMs: 60000 },
  },
  {
    id: "studio-ui",
    dependsOn: ["database"],
    command: { file: "/path/runtime", args: ["studio.js"] },
    needsPort: true,
  },
]);

const lepas = supervisor.subscribe((event) => {
  // event: { serviceId, status, reason?, at }
});

await supervisor.start(); // reject SupervisorError bila satu layanan gagal, layanan sebelumnya dirollback
supervisor.getSnapshot(); // { status, services: [{ id, status, pid?, port?, restartCount, reason? }] }
supervisor.getService("database");
await supervisor.stop(); // urutan terbalik, aman dipanggil berulang
await supervisor.dispose(); // stop lalu supervisor tidak bisa start lagi
supervisor.killAllSync(); // SIGTERM sinkron ke semua anak, untuk jalur keluar proses utama
lepas();
```

### Definisi layanan

| Kolom | Arti |
| --- | --- |
| `id` | Nama unik layanan |
| `dependsOn` | Layanan yang wajib aktif lebih dulu |
| `command` | `file`, `args`, `cwd`, `env` untuk adapter Node bawaan |
| `adapter` | Adapter proses injeksi pengganti `command`, untuk uji atau runtime khusus |
| `needsPort` | Minta port dinamis hanya di 127.0.0.1, diteruskan lewat env `BINDER_SERVICE_PORT` dan konteks spawn |
| `healthCheck` | Fungsi async menerima `{ serviceId, port, pid }`, benar berarti sehat |
| `startTimeoutMs` | Batas menunggu sehat saat menyala, bawaan 30000 |
| `healthPollMs` | Jeda polling health saat menyala, bawaan 100 |
| `healthIntervalMs` | Jeda pemeriksaan health berkala, bawaan 5000 |
| `healthFailureThreshold` | Kegagalan health beruntun sebelum restart, bawaan 3 |
| `stopTimeoutMs` | Tunggu sesudah SIGTERM sebelum SIGKILL, bawaan 5000 |
| `restart` | `maxRestarts`, `baseDelayMs`, `maxDelayMs`, `stableMs` opsional |

Tepat satu dari `command` atau `adapter` wajib ada. Adapter default bisa diberikan lewat `new Supervisor(definitions, { adapter })`. Tanpa `command` dan tanpa adapter mana pun, definisi ditolak.

Tanpa `healthCheck`, layanan dianggap aktif sesudah jendela singkat 50 milidetik untuk menangkap proses yang langsung keluar dan galat spawn asinkron. Layanan penting sebaiknya selalu punya `healthCheck` nyata.

## Mesin status

Status per layanan dan agregat memakai empat nilai yang sama: `inactive`, `starting`, `active`, `failed`. Dalam bahasa tampilan: belum aktif, menyalakan, aktif, gagal.

```text
inactive --start--> starting --sehat--> active
starting --gagal start--> failed        (layanan aktif sebelumnya dirollback ke inactive)
active   --mati atau health gagal--> starting   (restart terbatas dengan jeda bertahap)
starting --jatah restart habis--> failed
active   --dependensi gagal permanen--> failed  (kode dependency_failed)
active/starting/failed --stop--> inactive       (yang failed tetap failed beserta alasannya)
```

Aturan agregat: ada `failed` berarti agregat `failed`. Semua `active` berarti `active`. Ada `starting` berarti `starting`. Selain itu `inactive`.

Perilaku penting:

1. Start berurutan topologis dan stabil mengikuti urutan definisi. Stop urutan terbalik persis.
2. Gagal start awal memicu rollback parsial. Layanan yang sudah aktif dimatikan urutan terbalik dan kembali `inactive`. Layanan yang belum sempat start tetap `inactive`. `start()` reject `SupervisorError` berisi `reason` dan `snapshot` akhir.
3. Proses mati sendiri atau health gagal beruntun memicu restart terbatas. Jeda bertahap `baseDelayMs` dikali dua pangkat percobaan dan dibatasi `maxDelayMs`. Percobaan restart yang gagal menyala menghabiskan jatah. Jatah habis berarti `failed` dengan kode `restart_limit_reached`.
4. `restartCount` kembali nol sesudah layanan aktif terus selama `stableMs`, bawaan 30000.
5. Kegagalan permanen mematikan layanan yang bergantung padanya, langsung maupun tidak langsung, dengan kode `dependency_failed`. Layanan lain tetap jalan.
6. Stop membatalkan timer health dan jeda restart. Hanya proses yang dimulai supervisor ini yang dimatikan, lewat handle dan PID miliknya sendiri. Tidak ada pembunuhan berdasarkan pola nama.
7. `start()` saat sudah aktif atau sedang menyala tidak membuat proses ganda. Sesudah `stop()`, `start()` boleh dipanggil lagi dan hitungan restart direset. Sesudah `dispose()`, `start()` reject kode `supervisor_disposed`.
8. Event status dikirim tiap perubahan. Listener yang melempar galat tidak merusak supervisor.

## Katalog alasan gagal

`reason` berbentuk `{ code, message, detail? }`. `code` stabil untuk logika program. `message` bahasa Indonesia awam untuk pengguna. `detail` teknis singkat untuk log dan tidak untuk ditampilkan mentah ke pengguna.

| Kode | Pesan awam | Kapan terjadi |
| --- | --- | --- |
| `invalid_definition` | Pengaturan layanan tidak valid. Periksa kembali pengaturannya. | Id kosong atau duplikat, dependensi tak dikenal, command dan adapter bentrok, angka negatif |
| `dependency_cycle` | Layanan saling menunggu satu sama lain sehingga tidak bisa menyala. Periksa urutan layanan. | Dependensi membentuk siklus |
| `dependency_failed` | Layanan yang dibutuhkan gagal menyala. Coba lagi sebentar lagi. | Layanan di bawahnya gagal permanen |
| `spawn_failed` | Layanan gagal menyala. Coba lagi sebentar lagi. | Adapter gagal membuat proses |
| `start_timeout` | Layanan terlalu lama untuk menyala. Coba lagi sebentar lagi. | Health tidak lolos dalam `startTimeoutMs`, proses dimatikan |
| `health_check_failed` | Layanan tidak merespons dengan baik. Coba lagi sebentar lagi. | Health berkala gagal mencapai ambang, sebab awal restart |
| `process_exited` | Layanan berhenti sendiri. Coba lagi sebentar lagi. | Proses keluar sebelum sehat atau sesudah aktif tanpa jatah restart |
| `restart_limit_reached` | Layanan sudah dicoba menyala ulang berulang kali tetapi tetap gagal. Hubungi bantuan bila masih terjadi. | Jatah restart habis, detail menyebut sebab terakhir |
| `port_unavailable` | Layanan tidak mendapat jalur sambungan yang kosong. Coba lagi sebentar lagi. | Alokasi port loopback gagal |
| `supervisor_disposed` | Pengelola layanan sudah dimatikan. Nyalakan ulang aplikasi untuk memulai lagi. | Start sesudah dispose |

## Cara uji

Uji E2E memakai proses dummy nyata yang dibuat script di folder sementara, bukan mock. Script membuktikan urutan dependensi, health lolos, port dinamis loopback, rollback saat gagal start, restart terbatas lalu gagal sesudah batas, health gagal terdeteksi, stop urutan terbalik tanpa proses dummy tersisa, pembersihan saat dispose, dan penolakan siklus dependensi.

```bash
cd plugins/crm-studio/foundation/supervisor
bun run supervisor-e2e.ts
```

Keluar dengan kode 0 dan enam baris `PASS` bila semua lolos, ditambah laporan JSON. Pemeriksaan sempit lain:

```bash
./node_modules/.bin/biome check --write plugins/crm-studio/foundation/supervisor/
./node_modules/.bin/tsc --ignoreConfig --noEmit --strict --target es2022 --module esnext --moduleResolution bundler --types node plugins/crm-studio/foundation/supervisor/index.ts plugins/crm-studio/foundation/supervisor/supervisor-e2e.ts
```

## Titik sambung integrasi proses utama yang belum dikerjakan

Bagian ini sengaja belum dikerjakan pada sesi modul mandiri dan menunggu urutan rebase upstream diputuskan.

1. Proses utama Electron membuat satu `Supervisor` dengan definisi database, gateway WhatsApp, Studio UI, worker, dan plugin MCP, memakai runtime terbundle sebagai `command.file`.
2. Tombol aktivasi satu klik memanggil `start()`, tombol matikan memanggil `stop()`, dan status agregat serta per layanan diteruskan ke renderer lewat IPC yang tervalidasi. Teks tampilan memakai `reason.message`, bukan `detail`.
3. Jalur keluar aplikasi memanggil `dispose()` pada `before-quit` dan `killAllSync()` sebagai pengaman terakhir pada `process.on("exit")`.
4. Port dari snapshot diteruskan ke klien internal. Tidak ada alamat port tetap di kode klien.
5. Log proses anak belum ditangkap modul ini. Adapter Node memakai `stdio: "ignore"` agar anak tidak tersumbat pipa. Integrasi perlu adapter atau opsi log yang menulis ke berkas log aplikasi dengan redaksi rahasia.
6. Health check nyata per layanan belum ditulis. Database perlu kueri ringan, gateway perlu endpoint sesi, Studio UI perlu penanda identitas, worker dan MCP perlu pemeriksaan kesiapan tool.

## Keputusan desain dan risiko

1. Port dinamis dialokasikan dengan membuka server 127.0.0.1 port 0 lalu menutupnya sebelum layanan memakai port itu. Ada celah waktu kecil di mana proses lain bisa mengambil port yang sama. Layanan yang gagal karena port terpakai akan terlihat sebagai gagal start atau health gagal dan masuk jalur restart. Alternatif meneruskan socket yang sudah terbuka tidak portabel untuk semua runtime anak.
2. Hanya PID anak langsung yang dimatikan. Cucu proses yang dibuat layanan sendiri, misalnya Chromium dari gateway, belum dibersihkan modul ini. Integrasi gateway perlu memastikan anaknya ikut mati atau adapter khusus per platform.
3. Di Windows, SIGTERM dan SIGKILL tidak sekuat di Unix dan `child.kill` pada dasarnya mengakhiri proses. Perilaku stop anggun di Windows belum terbukti dan perlu smoke CI headless sesuai rencana Tahap 2.
4. Restart tidak menghidupkan ulang layanan yang bergantung. Dependensi yang gagal permanen mematikan turunannya, dan pemulihan penuh dilakukan dengan `stop()` lalu `start()` dari tombol pengguna atau proses utama.
5. `start()` ulang sesudah kegagalan parsial mematikan sisa proses lama lebih dulu lalu menyalakan semua dari awal. Sederhana dan jujur, tetapi bukan start inkremental per layanan.
