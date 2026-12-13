import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/billing";

export const messages = {
  // The Billing tab in Settings and the Billing dialog in the web client.
  "billing.title": "Penagihan",
  "billing.description": "Setiap company punya paketnya sendiri. Stripe menangani pembayaran.",
  "billing.loading": "Memuat penagihan…",
  "billing.unavailable": "Penagihan tidak tersedia di company akun ini.",
  "billing.loadFailed": "Penagihan tidak dapat dimuat.",
  "billing.portalFailed": "Pengelolaan penagihan tidak dapat dibuka.",
  "billing.servers.title": "Paket company",
  "billing.manage": "Metode pembayaran dan faktur",
  "billing.opening": "Membuka…",
  "billing.empty": "Tidak ada company Anda yang punya paket.",
  "billing.paymentFailed": "Ada pembayaran yang gagal. Perbarui metode pembayaran agar paket tetap aktif.",
  "billing.interval.month": "Bulanan",
  "billing.interval.year": "Tahunan",
  "billing.plan.starter": "Starter",
  "billing.plan.standard": "Standard",
  "billing.plan.pro": "Pro",
  "billing.server.unnamed": "Company tanpa nama",
  // For example "Standard · 50 GB".
  "billing.server.summary": "{plan} · {size} GB",
  // {amount} is a formatted price, for example "€40".
  "billing.server.price.month": "{amount} / bulan",
  "billing.server.price.year": "{amount} / tahun",
  "billing.server.renews": "Diperpanjang {date}",
  "billing.server.ends": "Berakhir {date}",
  "billing.status.trialing": "Uji coba",
  "billing.status.paymentFailed": "Pembayaran gagal",
  "billing.status.paused": "Dijeda",
  "billing.otherServers": "Company lain",
  "billing.action.menu": "Tindakan paket untuk {server}",
  "billing.action.addStorage": "Tambah penyimpanan",
  "billing.action.cancel": "Batalkan paket",
  "billing.action.renew": "Perpanjang paket",
  "billing.action.updatePayment": "Perbarui metode pembayaran",
  // "Add storage" in Billing. {server} is the server name.
  "billing.storage.title": "Ruang lebih untuk {server}",
  // The button that buys the chosen storage. {size} is the added storage, for example "50 GB".
  "billing.storage.add": "Tambah {size}",
  "billing.storage.failed": "Penyimpanan tidak dapat ditambah.",
  "billing.lifecycle.cancelRenewal": "Batalkan perpanjangan",
  "billing.lifecycle.cancelTitle": "Batalkan perpanjangan untuk {name}?",
  "billing.lifecycle.cancelDescription":
    "Company ini bekerja sampai akhir periode berbayar. Setelah itu berhenti. Agen, percakapan, dan berkasnya tetap ada. Company lain tidak terpengaruh.",
  "billing.lifecycle.resumeDescription":
    "Perpanjangan otomatis akan berlanjut untuk company ini. Agen, percakapan, dan berkasnya tetap ada.",
  "billing.lifecycle.dataStays": "Perpanjangan mati. Data Anda tetap ada saat paket berakhir.",
  "billing.lifecycle.deleteServer": "Hapus company…",
  "billing.lifecycle.whenDelete": "Kapan company ini harus dihapus?",
  "billing.lifecycle.atPeriodEnd": "Di akhir periode · {date}",
  "billing.lifecycle.planEndsLabel": "Paket berakhir",
  "billing.lifecycle.plansDescription":
    "Kelola setiap company secara terpisah. Membatalkan perpanjangan tidak menghapus datanya.",
  "billing.lifecycle.actions": "Tindakan untuk {name}",
  "billing.lifecycle.serverLabel": "Company",
  "billing.lifecycle.renewalLabel": "Perpanjangan berikutnya",
  "billing.lifecycle.deletionLabel": "Tanggal penghapusan",
  "billing.lifecycle.billingLabel": "Penagihan",
  "billing.lifecycle.immediately": "Segera",
  "billing.lifecycle.automatic": "Perpanjangan otomatis berlanjut",
  "billing.lifecycle.noRefund": "Tidak ada pengembalian dana untuk waktu yang tidak terpakai",
  "billing.lifecycle.noRenewal": "Tidak ada perpanjangan lagi",
  "billing.lifecycle.dateUtc": "{date} UTC",
  "billing.lifecycle.renews": "Perpanjangan otomatis aktif.",
  "billing.lifecycle.schedule": "Hapus di akhir periode",
  "billing.lifecycle.keep": "Pertahankan company",
  "billing.lifecycle.deleteNow": "Hapus sekarang",
  "billing.lifecycle.deletesOn": "Dihapus {date}",
  "billing.lifecycle.scheduledDescription": "Perpanjangan mati. Company dan data Anda akan dihapus.",
  "billing.lifecycle.scheduleDescription":
    "Pakai company Anda sampai akhir periode berbayar. Setelah itu agen, percakapan, dan berkasnya akan dihapus permanen. Anda dapat menghentikan penghapusan dengan Pertahankan company sebelum tanggal itu.",
  "billing.lifecycle.keepTitle": "Pertahankan {name}?",
  "billing.lifecycle.keepDescription":
    "Company dan datanya akan tetap ada. Penghapusan terjadwal akan berhenti dan perpanjangan otomatis akan berlanjut.",
  "billing.lifecycle.deleteTitle": "Hapus {name}?",
  "billing.lifecycle.deleteDescription":
    "Hapus permanen company ini, agen, percakapan, dan berkasnya. Langganan Anda berakhir sekarang. Anda tidak dapat membatalkannya.",
  "billing.lifecycle.saving": "Menyimpan…",
  "billing.lifecycle.failed": "Perubahan tidak dapat dikonfirmasi. Muat ulang Penagihan dan coba lagi.",
  "billing.lifecycle.deleted": "{name} telah dihapus. Langganannya sudah berakhir.",
  "billing.lifecycle.label": "Pratinjau desain · Hanya tindakan contoh",
  "billing.lifecycle.reset": "Atur ulang pratinjau",
  // The commercial license of the account, above the server plans.
  "billing.license.title": "Lisensi",
  "billing.license.description": "Untuk pekerjaan di perusahaan. Tidak termasuk company.",
  "billing.license.loadFailed": "Lisensi tidak dapat dimuat.",
  "billing.license.actionFailed": "Lisensi tidak dapat diubah.",
  "billing.license.contactSales": "Hubungi licenses@openbot.run untuk informasi lebih lanjut.",
  "billing.license.saving": "Menyimpan…",
  "billing.license.personal.title": "Pemakaian pribadi",
  "billing.license.personal.description": "Gratis untuk pemakaian nonkomersial.",
  "billing.license.status.ended": "Berakhir",
  // A badge on the row of what the account has now, above the commercial license offer.
  "billing.license.current": "Saat ini",
  "billing.license.ended": "Lisensi berakhir {date}.",
  "billing.license.buy": "Beli lisensi",
  // The row under the current license row that sells a license. {count} is the smallest Team license.
  "billing.license.offer.title": "Lisensi komersial",
  "billing.license.offer.description": "Starter untuk 1 pengguna, atau Team untuk {count} pengguna atau lebih.",
  "billing.license.buy.description": "Berapa orang memakai BINDER di tempat kerja? Agen AI bukan pengguna.",
  "billing.license.buy.confirm": "Lanjut ke pembayaran",
  "billing.license.trial.until": "Gratis sampai {date}",
  "billing.license.trial.confirm": "Mulai uji coba gratis",
  // {used} people use the license; it is paid for {users}.
  "billing.license.work.used": "{used} dari {users} pengguna",
  "billing.license.tier.starter.title": "Lisensi Starter",
  "billing.license.tier.team.title": "Lisensi Tim",
  "billing.license.starter.inUse": "{used} orang memakai company Anda. Starter hanya untuk 1 pengguna.",
  "billing.license.users.label": "Pengguna",
  "billing.license.line.base": { one: "{count} pengguna pertama", other: "{count} pengguna pertama" },
  // For example "3 more users × €15".
  "billing.license.line.extra": "{extra} lagi × {price}",
  // {currency} is a currency code, for example "EUR".
  "billing.license.total.month": "/ bulan, {currency}",
  "billing.license.total.year": "/ tahun, {currency}",
  "billing.license.contact.action": "Hubungi kami",
  "billing.license.action.menu": "Tindakan lisensi",
  "billing.license.action.users": "Pengguna",
  "billing.license.action.changeUsers": "Ubah pengguna",
  "billing.license.action.changeToTeam": "Ubah ke Tim",
  "billing.license.action.changeToYear": "Ubah ke tahunan",
  "billing.license.action.cancel": "Batalkan lisensi",
  "billing.license.action.renew": "Perpanjang lisensi",
  "billing.license.paymentFailed":
    "Ada pembayaran lisensi yang gagal. Perbarui metode pembayaran agar lisensi tetap aktif.",
  "billing.license.overLimit":
    "{used} orang memakai lisensi, tetapi lisensi ini hanya untuk {users} pengguna. Orang baru tidak dapat bergabung sampai Anda menambah pengguna ke lisensi.",
  "billing.license.overLimitOneUser":
    "{used} orang memakai lisensi, tetapi lisensi ini hanya untuk 1 pengguna. Ubah ke Tim agar orang baru dapat bergabung.",
  "billing.license.covered.title": "Ditanggung lisensi",
  // {owners} is a list of names, for example "Ana and Jan".
  "billing.license.covered.description": "Pekerjaan di company milik {owners} ditanggung lisensi mereka.",
  "billing.license.change.title": "Ubah pengguna",
  "billing.license.change.description": "Sekarang: {users} pengguna, {amount} sebulan. Agen AI bukan pengguna.",
  "billing.license.change.minimum":
    "{used} orang memakai lisensi sekarang. Anda tidak dapat menetapkan pengguna lebih sedikit.",
  "billing.license.change.more": { other: "Lebih dari {count}" },
  "billing.license.change.custom": "Kustom",
  "billing.license.change.customDescription": {
    one: "Untuk lebih dari {count} pengguna, kami menyepakati harga dan syarat dengan Anda.",
    other: "Untuk lebih dari {count} pengguna, kami menyepakati harga dan syarat dengan Anda.",
  },
  "billing.license.change.increase": "Anda membayar pengguna tambahan untuk sisa bulan ini sekarang.",
  "billing.license.change.increaseYear": "Anda membayar pengguna tambahan untuk sisa tahun ini sekarang.",
  "billing.license.plan.teamDescription": "Tim untuk {min} sampai {max} pengguna.",
  "billing.license.plan.yearDescription": "Bayar setahun dan hemat {percent}%.",
  "billing.license.plan.confirm": "Ubah paket",
  "billing.license.plan.charge": "Anda membayar selisihnya untuk sisa periode ini sekarang.",
  "billing.license.change.decrease":
    "Harga yang lebih rendah mulai berlaku pada faktur berikutnya. Tidak ada pengembalian dana.",
  "billing.license.users.title": "Pengguna lisensi",
  "billing.license.users.description": "{used} dari {users} pengguna. Anggota company Anda dihitung. Agen AI tidak.",
  "billing.license.users.owner": "Pemilik",
  "billing.license.cancel.title": "Batalkan lisensi?",
  "billing.license.cancel.description":
    "Lisensi tetap aktif sampai {date}. Setelah itu berakhir. Company Anda tidak terpengaruh.",
  "billing.license.cancel.descriptionNow":
    "Lisensi berakhir di akhir periode berbayar. Company Anda tidak terpengaruh.",
  "billing.license.cancel.keep": "Pertahankan lisensi",
  // The order form: a hosted server and a license in one order. The pricing page and Billing show it.
  "billing.order.billing": "Periode penagihan",
  "billing.order.currency": "Mata uang",
  "billing.order.monthly": "Bulanan",
  "billing.order.yearly": "Tahunan",
  // {percent} is a whole number, such as 20.
  "billing.order.yearlySaving": "−{percent}% per tahun",
  "billing.order.server.title": "Server terkelola",
  "billing.order.server.summary": "Kami menjalankan BINDER untuk tim Anda.",
  "billing.order.server.none": "Tanpa server",
  "billing.order.server.noneDetail": "Jalankan BINDER di komputer Anda sendiri",
  // The free choice of the order form in the app, which already runs on this computer. The web page says "No server".
  "billing.order.server.thisComputer": "Komputer Anda",
  "billing.order.server.bestValue": "Nilai terbaik",
  "billing.order.server.bestFor.starter": "Terbaik untuk satu orang",
  "billing.order.server.bestFor.standard": "Terbaik untuk tim kecil",
  "billing.order.server.bestFor.pro": "Terbaik untuk pekerjaan browser berat",
  // {size} is a whole number of gigabytes.
  "billing.order.server.storage": "Penyimpanan {size} GB",
  // {speed} is how many times faster than the Starter server, such as 2.
  "billing.order.server.speed": "Kecepatan {speed}×",
  "billing.order.license.title": "Lisensi",
  "billing.order.license.summary": "Untuk memakai BINDER di tempat kerja.",
  "billing.order.license.none": "Tanpa lisensi",
  "billing.order.license.noneDetail": "Pemakaian pribadi dan nonkomersial",
  "billing.order.license.starter": "Lisensi Starter",
  "billing.order.license.team": "Lisensi Tim",
  // {percent} is a whole number, such as 20.
  "billing.order.license.bundleSaving": "−{percent}% dengan company Anda",
  // {included} is the number of members in the base price. {price} is the monthly price of one more member.
  "billing.order.license.teamDetail": "{included} termasuk, +{price} untuk setiap tambahan",
  "billing.order.license.serverMembers": {
    one: "Company Anda punya {count} anggota",
    other: "Company Anda punya {count} anggota",
  },
  "billing.order.license.members": "Anggota lisensi Tim",
  "billing.order.license.fewer": "Anggota lebih sedikit",
  "billing.order.license.more": "Anggota lebih banyak",
  "billing.order.memberCount": { one: "{count} anggota", other: "{count} anggota" },
  "billing.order.summary.title": "Paket Anda",
  // {plan} is a server plan name, such as Standard.
  "billing.order.summary.server": {
    one: "Company {plan}, {count} anggota",
    other: "Company {plan}, sampai {count} anggota",
  },
  "billing.order.summary.starterLicense": "Lisensi Starter, 1 anggota",
  "billing.order.summary.license": { one: "Lisensi Tim, {count} anggota", other: "Lisensi Tim, {count} anggota" },
  // {percent} is a whole number, such as 20.
  "billing.order.summary.yearlyDiscount": "Diskon tahunan ({percent}%)",
  "billing.order.summary.bundleDiscount": "Diskon paket",
  "billing.order.summary.personal": "Pemakaian pribadi di komputer Anda sendiri",
  "billing.order.summary.total": "Total",
  "billing.order.unit.month": "sebulan",
  "billing.order.unit.monthBilledYearly": "sebulan, ditagih tahunan",
  // The unit beside the total for a visitor in the EU: the prices do not include VAT.
  "billing.order.unit.monthExclVat": "sebulan, belum termasuk PPN",
  "billing.order.unit.monthBilledYearlyExclVat": "sebulan, ditagih tahunan, belum termasuk PPN",
  "billing.order.unit.free": "selamanya",
  "billing.order.cta.server": "Buat company",
  "billing.order.cta.license": "Beli lisensi",
  "billing.order.cta.download": "Unduh",
  // The button of the order form in the app when the order has no server and no license. It closes the page.
  "billing.order.cta.keepComputer": "Tetap pakai komputer ini",
  // Shown before an invite that makes the license too small.
  "billing.license.invite.title": "Tambah pengguna ke lisensi?",
  "billing.license.invite.description": "Undangan ini menambah 1 pengguna ke lisensi Anda: {price} lebih sebulan.",
  "billing.license.invite.confirm": "Tambah pengguna dan undang",
  "billing.license.invite.oneUser":
    "Lisensi Anda untuk 1 pengguna. Undangan ini mengubahnya ke Tim untuk {users} pengguna: {price} lebih sebulan.",
  "billing.license.invite.confirmTeam": "Ubah ke Tim dan undang",
  "billing.license.invite.max": {
    one: "Lisensi Anda punya {count} pengguna, jumlah maksimum. Hubungi kami untuk lisensi yang lebih besar. Orang baru tidak dapat bergabung ke company Anda.",
    other:
      "Lisensi Anda punya {count} pengguna, jumlah maksimum. Hubungi kami untuk lisensi yang lebih besar. Orang baru tidak dapat bergabung ke company Anda.",
  },
  // The billing country and the EU VAT ID before the payment page. They decide the VAT.
  "billing.details.country": "Negara penagihan",
  "billing.details.countryPlaceholder": "Pilih negara",
  "billing.details.vatId": "ID PPN UE (opsional)",
  "billing.details.vatIdInvalid": "Ini bukan ID PPN negara yang dipilih.",
  "billing.details.countryMissing": "Pilih negara penagihan Anda.",
  "billing.details.saveFailed": "Detail penagihan tidak dapat disimpan",
} as const satisfies PartialTranslation<typeof source>;
