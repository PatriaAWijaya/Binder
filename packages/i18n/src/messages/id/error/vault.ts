import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/vault";

export const messages = {
  "error.vault.unavailable": "Komputer ini tidak punya penyimpanan rahasia, jadi Vault tidak dapat menyimpan item.",
  "error.vault.unreadable": "Berkas Vault tidak dapat dibaca. Reset Vault untuk memakainya lagi.",
  "error.vault.tooLarge": "Vault penuh. Hapus sebagian item, lalu coba lagi.",
  "error.vault.itemMissing": "Item ini tidak lagi ada di Vault.",
  "error.vault.valueTooLong": "Nilai terlalu panjang.",
  "error.vault.websiteInvalid": "Masukkan alamat situs HTTPS.",
  "error.vault.passwordRequired": "Masukkan kata sandi.",
  "error.vault.twoStepKeyInvalid":
    "Ini bukan kunci dua langkah. Masukkan kunci penyiapan atau tautan otpauth:// situs.",
  "error.vault.cardNumberInvalid": "Masukkan nomor kartu yang valid.",
  "error.vault.securityCodeInvalid": "Masukkan kode keamanan 3 atau 4 digit.",
  "error.vault.expiryInvalid": "Masukkan bulan dan tahun kedaluwarsa yang valid.",
  "error.vault.contactEmpty": "Masukkan nama, alamat, nomor telepon, atau alamat email.",
  "error.vault.contactMissing": "Kontak penagihan tidak lagi ada di Vault.",
  "error.vault.apiKeyRequired": "Masukkan kunci API.",
  "error.vault.apiKeyNameInvalid":
    "Masukkan nama variabel dengan huruf kapital A–Z, angka, dan _, yang diawali huruf, seperti OPENAI_API_KEY.",
  "error.vault.apiKeyNameTaken": "Vault sudah punya kunci API dengan nama variabel ini.",
  "error.vault.apiKeyAgentTaken": "Agen yang Anda pilih sudah punya kunci API dengan nama variabel ini.",
  "error.vault.agentsRequired": "Pilih setidaknya satu agen.",
  "error.vault.csvInvalid": "Berkas ini bukan ekspor kata sandi dalam format CSV.",
  "error.vault.csvTooLarge": "Berkas CSV terlalu besar.",
} as const satisfies PartialTranslation<typeof source>;
