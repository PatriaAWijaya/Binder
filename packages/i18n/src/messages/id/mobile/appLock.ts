import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/mobile/appLock";

export const messages = {
  "mobile.appLock.title": "Kunci aplikasi",
  "mobile.appLock.method.pin": "Kode PIN",
  "mobile.appLock.method.faceId": "Face ID",
  "mobile.appLock.method.touchId": "Touch ID",
  "mobile.appLock.method.phone": "Buka kunci ponsel",
  "mobile.appLock.methods.title": "Buka kunci dengan",
  "mobile.appLock.methods.footer":
    "Nyalakan PIN, {method}, atau keduanya. BINDER lalu terkunci saat Anda meninggalkannya dan meminta salah satunya saat Anda kembali.",
  "mobile.appLock.methods.footerPinOnly":
    "Nyalakan PIN. BINDER lalu terkunci saat Anda meninggalkannya dan meminta PIN saat Anda kembali.",
  "mobile.appLock.changePin": "Ubah PIN",
  "mobile.appLock.lockAfter.title": "Kunci BINDER",
  "mobile.appLock.lockAfter.immediately": "Segera",
  "mobile.appLock.lockAfter.minutes": { one: "Sesudah {count} menit", other: "Sesudah {count} menit" },
  "mobile.appLock.lockAfter.hours": { one: "Sesudah {count} jam", other: "Sesudah {count} jam" },
  "mobile.appLock.lockWithPhone": "Saat ponsel terkunci",
  "mobile.appLock.lockAfter.footer":
    "Waktu mulai saat Anda meninggalkan BINDER. BINDER selalu terkunci saat dimulai lagi.",
  "mobile.appLock.device.turnOnPrompt": "Nyalakan {method} untuk BINDER",
  "mobile.appLock.device.failed": "{method} tidak mengonfirmasi. Coba lagi.",
  "mobile.appLock.device.unavailable": "Atur kode sandi di ponsel Anda dulu.",
  "mobile.appLock.pinSetup.title": "Kode PIN",
  "mobile.appLock.pinSetup.enter": "Masukkan PIN 4 digit baru",
  "mobile.appLock.pinSetup.confirm": "Masukkan PIN lagi",
  "mobile.appLock.pinSetup.mismatch": "PIN tidak sama. Coba lagi.",
  "mobile.appLock.pinSetup.saveFailed": "PIN tidak dapat disimpan. Coba lagi.",
  "mobile.appLock.lock.title": "BINDER terkunci",
  "mobile.appLock.lock.confirmTitle": "Konfirmasi bahwa ini Anda",
  "mobile.appLock.lock.enterPin": "Masukkan PIN Anda",
  "mobile.appLock.lock.unlockPrompt": "Buka kunci BINDER",
  "mobile.appLock.lock.useDevice": "Pakai {method}",
  "mobile.appLock.lock.unlock": "Buka kunci",
  "mobile.appLock.lock.wrongPin": "PIN salah.",
  "mobile.appLock.lock.attemptsLeft": {
    one: "PIN salah. {count} percobaan tersisa sebelum keluar.",
    other: "PIN salah. {count} percobaan tersisa sebelum keluar.",
  },
  "mobile.appLock.lock.waitSeconds": {
    one: "Terlalu banyak percobaan. Coba lagi dalam {count} detik.",
    other: "Terlalu banyak percobaan. Coba lagi dalam {count} detik.",
  },
  "mobile.appLock.lock.waitMinutes": {
    one: "Terlalu banyak percobaan. Coba lagi dalam {count} menit.",
    other: "Terlalu banyak percobaan. Coba lagi dalam {count} menit.",
  },
  "mobile.appLock.lock.checkFailed": "PIN tidak dapat diperiksa. Coba lagi.",
  "mobile.appLock.lock.pinMissing":
    "Ponsel ini tidak punya PIN untuk BINDER. Keluar untuk mengatur ulang kunci aplikasi.",
  "mobile.appLock.lock.loadFailed": "Pengaturan kunci aplikasi tidak dapat dibaca.",
  "mobile.appLock.lock.retry": "Coba lagi",
  "mobile.appLock.lock.forgotPin": "Lupa PIN?",
  "mobile.appLock.lock.signOut": "Keluar",
  "mobile.appLock.lock.signOutTitle": "Keluar dari BINDER?",
  "mobile.appLock.lock.signOutBody":
    "Ini menghapus kunci aplikasi dan mengeluarkan Anda di ponsel ini. Hubungkan lagi dengan memindai kode baru dari BINDER di desktop Anda.",
  "mobile.appLock.lock.signedOut": "Terlalu banyak PIN yang salah. BINDER mengeluarkan Anda di ponsel ini.",
  "mobile.appLock.lock.delete": "Hapus digit",
  "mobile.appLock.lock.progress": { one: "{count} dari 4 digit dimasukkan", other: "{count} dari 4 digit dimasukkan" },
} as const satisfies PartialTranslation<typeof source>;
