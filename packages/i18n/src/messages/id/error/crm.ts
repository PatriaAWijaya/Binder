import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/crm";

export const messages = {
  "error.crm.serverTooOld":
    "Server ini tidak mendukung CRM Studio Manager. Perbarui BINDER di komputer yang menjalankannya.",
  "error.crm.tooLargeToSend": "Halaman CRM Studio Manager ini terlalu besar untuk dikirim ke klien ini.",
  "error.crm.customerMissing": "Pelanggan ini tidak ada lagi.",
  "error.crm.planMissing": "Paket ini tidak ada lagi.",
  "error.crm.paymentMissing": "Pembayaran ini tidak ada lagi.",
  "error.crm.tagMissing": "Tag ini tidak ada lagi.",
  "error.crm.statusMissing": "Status ini tidak ada lagi.",
  "error.crm.proposalMissing": "Saran ini tidak ada lagi atau sudah diputuskan.",
  "error.crm.tagExists": "Tag dengan nama ini sudah ada.",
  "error.crm.statusExists": "Status dengan nama ini sudah ada.",
  "error.crm.builtinStatus": "Anda tidak dapat mengganti nama atau menghapus status bawaan.",
  "error.crm.tooManyStatuses": "CRM Studio Manager sudah punya jumlah status maksimum. Hapus dulu satu status.",
  "error.crm.tooManyTags": "CRM Studio Manager sudah punya jumlah tag maksimum. Hapus dulu satu tag.",
  "error.crm.tooManyPlans": "Pelanggan ini sudah punya jumlah paket maksimum. Hapus dulu satu paket.",
  "error.crm.paymentPaid": "Pembayaran ini sudah dibayar. Tandai dulu sebagai belum dibayar.",
  "error.crm.splitTotal": "Bagian-bagiannya harus berjumlah sama dengan jumlah pembayaran.",
  "error.crm.planEndsBeforeStart": "Paket tidak dapat berakhir sebelum dimulai.",
  "error.crm.currencyInUse": "Anda tidak dapat mengubah mata uang pelanggan yang punya paket atau pembayaran.",
  "error.crm.badCursor": "Halaman ini tidak lagi valid. Muat lagi daftarnya.",
  "error.crm.invalidChange": "Perubahan ini tidak valid.",
  "error.crm.agentNotAllowed":
    "Agen ini tidak dapat memakai CRM Studio Manager. Pemilik atau admin dapat mengizinkannya: buka halaman CRM Studio Manager, klik Suggestions, klik tombol dengan jumlah agen, lalu nyalakan agen ini.",
  "error.crm.tooManyProposals": "Terlalu banyak saran yang menunggu keputusan. Tunggu sampai seseorang memutuskannya.",
  "error.crm.amountInvalid": "Tulis jumlah sebagai angka, seperti 129.00.",
  "error.crm.amountDecimals": "Jumlah punya terlalu banyak tempat desimal untuk {currency}.",
  "error.crm.fieldPrivate": "Kolom ini privat. Agen tidak dapat membacanya atau memfilternya.",
  "error.crm.sourceOwned":
    "Stripe menyimpan baris ini. Ubah di Stripe; CRM Studio Manager menerima perubahan pada sinkronisasi berikutnya.",
  "error.crm.sourceConnected": "Stripe sudah terhubung ke CRM Studio Manager ini.",
  "error.crm.sourceMissing": "Koneksi Stripe ini tidak ada lagi.",
  "error.crm.sourceSecretKey":
    "Ini kunci rahasia, yang dapat mengubah akun Stripe Anda. Buat kunci terbatas dengan akses baca saja.",
  "error.crm.sourceInvalidKey": "Stripe tidak menerima kunci ini. Salin lagi kunci terbatasnya.",
  "error.crm.sourcePermission":
    "Kunci ini tidak dapat membaca pelanggan, invoice, langganan, event, dan produk. Beri akses baca ke semuanya.",
  "error.crm.sourceRateLimited": "Stripe menerima terlalu banyak permintaan. Coba lagi dalam satu menit.",
  "error.crm.sourceNetwork": "BINDER tidak dapat terhubung ke Stripe. Periksa koneksi internet.",
  "error.crm.sourceFailed": "Stripe mengirim jawaban yang tidak dapat dibaca BINDER. Coba lagi nanti.",
  "error.crm.sourceKeySaveFailed": "BINDER tidak dapat menyimpan kunci Stripe di komputer ini.",
  "error.crm.managementOwnerOnly": "CRM Studio Manager hanya untuk akun owner.",
  "error.crm.off":
    "Agen belum dapat memakai CRM Studio Manager. Owner dapat menyalakannya di Pengaturan Server > Experimental.",
  "error.crm.settingsSaveFailed": "BINDER tidak dapat menyimpan pengaturan CRM Studio Manager di server ini.",
  "error.crm.agentAccessNotEntitled": "Lisensi CRM Studio belum aktif.",
} as const satisfies PartialTranslation<typeof source>;
