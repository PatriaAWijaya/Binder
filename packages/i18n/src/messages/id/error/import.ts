import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/import";

export const messages = {
  "error.import.manifestNotJson": "{manifest} bukan JSON yang valid.",
  "error.import.notAgentExport": "{manifest} bukan ekspor agen BINDER.",
  "error.import.newerExportSkill":
    "Ekspor ini dibuat oleh skill ekspor yang lebih baru. Perbarui BINDER lalu coba lagi.",
  "error.import.noAgents": "Ekspor ini tidak berisi agen.",
  "error.import.tooManyAgents": "Ekspor ini berisi lebih dari {limit} agen.",
  "error.import.tooManyChannels": "Ekspor ini berisi lebih dari {limit} kanal.",
  "error.import.channelSkipped": "{name}: kanal dilewati karena tidak satu pun agennya ada di ekspor.",
  "error.import.membersLeftOut": "{name}: anggota yang bukan agen dalam ekspor ini ditinggalkan.",
  "error.import.leadNotMember": "{name}: lead bukan anggota, jadi kanal tidak punya lead.",
  "error.import.routineLimit": "{name}: hanya {limit} rutinitas pertama yang diimpor.",
  "error.import.routineInvalid":
    '{name}: rutinitas "{routine}" dilewati karena nama, teks, atau jadwalnya tidak valid.',
  "error.import.memoriesSkipped": "{name}: {skipped} memori dilewati karena kosong atau lebih dari {limit} karakter.",
  "error.import.memoryLimit": "{name}: hanya {limit} memori pertama yang diimpor.",
  "error.import.manifestMissing": "Ekspor harus berisi {manifest}.",
  "error.import.skillFolderMissing": "{name}: folder skill {skill} tidak punya SKILL.md.",
  "error.import.avatarSkipped": "{name}: avatar dilewati karena bukan PNG, JPEG, atau WebP di bawah 512 KB.",
  "error.import.exportClosed": "Ekspor tidak lagi terbuka. Pilih lagi.",
  "error.import.agentNotInExport": "Pilihan menyebut agen yang tidak ada di ekspor.",
  "error.import.channelNotInExport": "Pilihan menyebut kanal yang tidak ada di ekspor.",
  "error.import.serverAgentLimit": "Server dapat memiliki paling banyak {limit} agen.",
  "error.import.exportChanged": "Ekspor berubah sesudah diperiksa. Pilih lagi.",
  "error.import.noMembersImported": "Tidak satu pun agennya yang diimpor.",
  "error.import.leadNotImported": "{name}: leadnya tidak diimpor, jadi tidak punya lead.",
  "error.import.routineSkipped": '{name}: rutinitas "{routine}" dilewati. {reason}',
  "error.import.fileRenamed": "{name}: {file} sudah ada, jadi salinan ini disimpan sebagai {saved}.",
  "error.import.fileSkipped": "{name}: berkas {file} dilewati. {reason}",
  "error.import.chooseZip": "Pilih berkas .zip.",
  "error.import.unsafeFile": "Ekspor berisi berkas yang tidak aman: {name}",
  "error.import.tooManyFiles": "Ekspor harus berisi {limit} berkas atau kurang.",
  "error.import.diskSpace":
    "{name}: berkasnya butuh {size} GB ruang disk kosong, dan yang kosong {free} GB. Kosongkan ruang, lalu impor agen lagi.",
  "error.import.remoteExpandedTooLarge": "Ekspor harus mengembang di bawah 500 MB dan {limit} berkas.",
  "error.import.zipInvalid":
    "Berkas yang dipilih bukan .zip yang valid. Bila Grok Bot masih menyimpannya, tunggu lalu pilih lagi.",
  "error.import.entryDamaged": "Berkas rusak di dalam ekspor.",
  "error.import.foldersSkipped":
    "{number} berkas dalam folder .git dan node_modules ditinggalkan. Alat dapat membuatnya lagi.",
  "error.import.empty": "Ekspor kosong.",
  "error.import.remoteZipTooLarge":
    "Untuk mengimpor ke server yang bergabung, ekspor harus berupa .zip di bawah 100 MB.",
  "error.import.hostBusy": "Server sedang membaca ekspor lain. Coba lagi dalam beberapa menit.",
  "error.import.uploadDiskSpace":
    "Ekspor butuh {size} GB ruang disk kosong di server, dan yang kosong {free} GB. Kosongkan ruang di server, lalu pilih ekspor lagi.",
  "error.import.remoteZipTooLargeOldHost":
    "Server ini menerima ekspor sampai 100 MB. Perbarui BINDER di server untuk mengimpor ekspor yang lebih besar.",
  "error.import.skillKept":
    '{name}: server sudah punya skill "{skill}", jadi agen memakai skill itu. Minta admin memperbaruinya.',
  "error.import.skillRenamed":
    '{name}: nama skill "{skill}" terlalu mirip dengan nama skill lain, jadi disimpan sebagai "{renamed}".',
  "error.import.transferRemoteTooLarge":
    "Berkas transfer untuk server yang bergabung harus di bawah 100 MB. Matikan berkas ruang kerja, atau ekspor lebih sedikit agen.",
  "error.import.transferNotFile": "Berkas ini bukan berkas transfer BINDER.",
  "error.import.transferNewer": "BINDER versi yang lebih baru membuat berkas ini. Perbarui BINDER lalu coba lagi.",
  "error.import.transferEmpty": "Berkas tidak berisi agen dan pengaturan.",
  "error.import.transferTooLarge":
    "Berkas transfer harus di bawah 2 GB dan 50.000 berkas. Matikan berkas ruang kerja, atau ekspor lebih sedikit agen.",
  "error.import.transferAgentInvalid": "Agen {number} dalam berkas tidak valid, jadi dilewati.",
  "error.import.transferSettingsInvalid": "Pengaturan aplikasi dalam berkas tidak valid, jadi tidak diimpor.",
  "error.import.transferModelMissing":
    '{name}: model "{model}" belum tersedia di sini, jadi agen memakai model default. Pilih model lagi saat penyedianya siap.',
  "error.import.transferAgentSettingSkipped": "{name}: pengaturan agen tidak diterapkan. {reason}",
  "error.import.transferChannelInstructionsCut":
    "{name}: hanya {limit} karakter pertama instruksi kanal yang ada di berkas, karena kanal baru dapat memiliki {limit}.",
  "error.import.transferSettingSkipped": "{name} tidak diimpor. {reason}",
  "error.import.transferRunsSkipped": "{name}: riwayat run rutinitas “{routine}” tidak diimpor.",
  "error.import.transferSharedSkillsSkipped": "Skill bersama tidak dapat dibaca, jadi tidak ada di berkas.",
  "error.import.transferSharedSkillsNotAdded": "Skill bersama dalam berkas tidak dapat ditambahkan ke server ini.",
  "error.import.transferMemberPreferencesSkipped": {
    one: "Pilihan {count} anggota tidak dapat disimpan.",
    other: "Pilihan {count} anggota tidak dapat disimpan.",
  },
  "error.import.transferSharedSkillExists": "Skill bersama dengan nama ini dan berkas lain sudah ada di server ini.",
  "error.import.transferServerPreferencesSkipped": {
    one: "{count} preferensi server dalam berkas tidak valid di sini, jadi tidak diimpor.",
    other: "{count} preferensi server dalam berkas tidak valid di sini, jadi tidak diimpor.",
  },
  "error.import.transferRoutineFlowSkipped": "Impor melewatkan alur rutinitas. {reason}",
  "error.import.transferCustomAgentCommand":
    '{name}: agen custom tidak diimpor, karena menjalankan perintah. Periksa perintah "{command}" lalu tambah agen lagi di Pengaturan.',
  "error.import.transferSkillLimit":
    "{name}: hanya {limit} pertama dari {total} skillnya yang ada di berkas, karena agen dapat memiliki {limit} skill.",
  "error.import.transferFilesGone": "{number} berkas dihapus saat ekspor berjalan, jadi tidak ada di berkas.",
  "error.import.transferProviderKey": "{name}: masukkan lagi kunci API-nya di Pengaturan.",
  "error.import.transferAgentEnv": "{name}: masukkan lagi nilai {names} di Pengaturan.",
  "error.import.transferMcpValues":
    "{name}: server MCP ditambahkan dalam keadaan mati. Periksa perintahnya, masukkan lagi nilai dan alamat lengkapnya, lalu nyalakan di Marketplace, Apps.",
  "error.import.transferValuesCleared":
    "{name}: nilai yang dapat berisi rahasia dihapus dari argumen atau alamatnya. Masukkan lagi di Pengaturan.",
  "error.import.transferSharedKept":
    "{number} berkas dalam folder Shared sudah ada di sini, jadi dibiarkan apa adanya.",
  "error.import.transferChannelInvalid": "Kanal {number} dalam berkas tidak valid, jadi dilewati.",
  "error.import.transferChannelLimit": "Hanya {limit} kanal pertama yang ada di berkas.",
  "error.import.transferWorkflowInvalid": "Alur kerja dalam berkas tidak valid, jadi dilewati.",
  "error.import.transferRoutineWebhook":
    "{name}: rutinitas “{routine}” punya alamat webhook baru. Buka, buat rahasia baru, lalu berikan keduanya ke pengirim.",
  "error.import.transferWorkflowWebhook":
    "{name}: alur kerja butuh alamat webhook baru. Buka, buat lagi alamatnya, lalu berikan ke pengirim.",
  "error.import.transferWorkflowConnection":
    "{name}: pilih lagi koneksi Slack, Discord, atau Telegram alur kerja sesudah Anda menghubungkannya di sini.",
  "error.import.transferHistorySkipped": "{name}: riwayat chat dalam berkas tidak valid, jadi tidak diimpor.",
  "error.import.transferChatsSkipped": {
    one: "{name}: {count} chat tidak diimpor.",
    other: "{name}: {count} chat tidak diimpor.",
  },
  "error.import.transferLocalScripts":
    "{name}: “Local scripts” aktif untuk agen ini. Nyalakan lagi di pengaturannya bila Anda percaya berkas itu.",
  "error.import.transferAgentNewChats":
    "{name}: “Agent starts new chats” aktif untuk agen ini. Nyalakan lagi di pengaturannya bila Anda percaya berkas itu.",
  "error.import.transferAlwaysAllow":
    "{name}: Anda selalu mengizinkan agen ini di komputer lain. Di sini ia bertanya dulu sampai Anda mengizinkannya lagi.",
  "error.import.transferFolders":
    "{name}: ia memakai {number} folder di luar ruang kerjanya. Tambahkan lagi di pengaturannya, di Folders.",
  "error.import.transferPartsClosed": "Transfer dengan server berhenti. Coba lagi.",
  "error.import.transferPartInvalid": "Sebagian berkas transfer tidak sampai dengan benar. Coba lagi.",
  "error.import.transferStepFailed": "Server ini tidak menyimpannya.",
  "error.import.transferNoSpace": "Ruang disk kosong di server tidak cukup untuk berkas transfer ini.",
} as const satisfies PartialTranslation<typeof source>;
