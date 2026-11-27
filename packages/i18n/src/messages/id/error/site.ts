import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/site";

export const messages = {
  "error.site.absolutePath": "Pilih path direktori situs absolut.",
  "error.site.rootSymlink": "Symlink tidak diizinkan di situs yang dihosting.",
  "error.site.notDirectory": "Sumber situs harus berupa direktori.",
  "error.site.outsideWorkspace": "Situs harus berada di dalam ruang kerja agen ini atau BINDER Shared.",
  "error.site.packageJsonInvalid": "package.json situs tidak valid.",
  "error.site.astroServerOutput": "Astro harus memakai output statis.",
  "error.site.astroAdapter": "Adapter server Astro dan integrasi React tidak diizinkan.",
  "error.site.astroApiRoutes": "Rute API Astro dan aksi server tidak diizinkan.",
  "error.site.astroMiddleware": "Middleware Astro dan sumber server tidak diizinkan.",
  "error.site.astroNotBuilt": "Build dulu proyek Astro. Direktori dist/ yang ada diperlukan.",
  "error.site.astroDistNotDirectory": "dist/ Astro harus berupa direktori nyata.",
  "error.site.astroDistOutside": "dist/ Astro harus tetap di dalam direktori proyek.",
  "error.site.directoryOutsideRoot": "Direktori situs harus tetap di dalam root sumber.",
  "error.site.siteTooLarge": "Situs melebihi batas 2 MB.",
  "error.site.missingIndex": "Root situs harus berisi index.html.",
  "error.site.symlink": "Symlink tidak diizinkan: {name}",
  "error.site.unsupportedEntry": "Entri situs tidak didukung: {name}",
  "error.site.tooManyFiles": "Situs dapat berisi paling banyak {limit} berkas.",
  "error.site.hiddenFile": "Berkas tersembunyi tidak diizinkan: {path}",
  "error.site.unsafePath": "Path berkas ini tidak diizinkan: {path}",
  "error.site.secretFile": "Kredensial, kunci privat, dan sumber server tidak diizinkan: {path}",
  "error.site.fileType": "Jenis berkas ini tidak diizinkan: {path}",
  "error.site.fileOutsideRoot": "Berkas situs harus tetap di dalam root sumber: {path}",
  "error.site.fileTooLarge": "Berkas melebihi batas 1 MB: {path}",
  "error.site.serverLimit": {
    one: "Server ini sudah di batas {count} situs aktif. Untuk menerbitkan situs lain, hapus situs atau pakai server cloud dengan paket yang punya lebih banyak situs.",
    other:
      "Server ini sudah di batas {count} situs aktif. Untuk menerbitkan situs lain, hapus situs atau pakai server cloud dengan paket yang punya lebih banyak situs.",
  },
  "error.site.sharedLimit":
    "Server akun Anda tanpa paket berbagi situs aktifnya, dan semuanya sedang dipakai. Untuk menerbitkan situs di sini, hapus situs di salah satu server ini, tambah pengguna ke lisensi Anda, atau pakai server cloud dengan paket yang punya lebih banyak situs.",
  "error.site.accountLimit":
    "Akun Anda sudah punya jumlah situs aktif maksimum di semua companynya: {count}. Untuk menerbitkan situs lain, hapus situs.",
  "error.site.unlinkedLimit": {
    one: "Komputer ini bukan server, dan akunnya sudah di batas {count} situs aktif. Untuk menerbitkan situs lain, hapus situs atau pakai server cloud dengan paket yang punya lebih banyak situs.",
    other:
      "Komputer ini bukan server, dan akunnya sudah di batas {count} situs aktif. Untuk menerbitkan situs lain, hapus situs atau pakai server cloud dengan paket yang punya lebih banyak situs.",
  },
} as const satisfies PartialTranslation<typeof source>;
