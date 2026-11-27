import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/dialog";

export const messages = {
  "dialog.chooseSiteDirectory": "Pilih direktori situs statis",
  "dialog.chooseAgentFolder": "Pilih folder untuk {agent}",
  "dialog.chooseAgentExclusion": "Pilih folder yang tidak boleh diubah {agent}",
  "dialog.chooseSkill": "Pilih folder skill atau ZIP",
  "dialog.filter.skillPackages": "Paket skill",
  "dialog.filter.images": "Gambar",
  "dialog.filter.supportedFiles": "Berkas yang didukung",
  "dialog.filter.attachment": "Lampiran",
  "dialog.filter.zipArchive": "Arsip ZIP",
  "dialog.filter.jsonDocument": "Dokumen JSON",
  "dialog.chooseAgentExport": "Pilih ekspor agen",
  "dialog.filter.agentExports": "Ekspor agen",
  "dialog.chooseVaultCsv": "Pilih ekspor kata sandi",
  "dialog.filter.csv": "Berkas CSV",
  "dialog.saveExportSkill": "Simpan skill ekspor",
  "dialog.saveTransfer": "Simpan berkas transfer",
  "dialog.chooseTransfer": "Pilih berkas transfer",
  "dialog.filter.transfer": "Berkas transfer BINDER",
  "dialog.chooseExternalLinkApp": "Pilih browser",
  "dialog.filter.applications": "Aplikasi",
} as const satisfies PartialTranslation<typeof source>;
