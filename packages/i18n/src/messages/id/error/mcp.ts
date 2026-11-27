import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/mcp";

export const messages = {
  "error.mcp.redirectByName": "Alamat ini tidak dapat dijangkau dengan nama.",
  "error.mcp.redirectNotSignIn": "Alamat ini bukan bagian dari masuk.",
  "error.mcp.redirectRefused": "Masuk ditolak. Kembali ke BINDER lalu coba lagi.",
  "error.mcp.redirectNoSignIn": "Tidak ada masuk yang menunggu ini. Masuk mungkin sudah berakhir.",
  "error.mcp.redirectSignedIn": "BINDER sudah masuk. Anda dapat menutup jendela ini.",
  "error.mcp.signInFileUnreadable": "Berkas masuk MCP tidak dapat dibaca.",
  "error.mcp.signInFileTooLarge": "Berkas masuk MCP terlalu besar.",
  "error.mcp.unsupported": "Server MCP tidak didukung oleh company ini.",
  "error.mcp.signInOnHost": "Masuk ke server MCP hanya berlaku di BINDER di komputer host.",
  "error.mcp.signInPageOnServer":
    "Halaman masuk ini hanya terbuka di server. Minta pemilik atau admin server untuk masuk.",
  "error.mcp.signInPageOnServerSwitch":
    "Halaman masuk ini hanya terbuka di server. Pindah ke server ini, lalu pilih Masuk lagi.",
  "error.mcp.signInAppUnsupported": "Server ini tidak mendukung aplikasi masuk. Perbarui BINDER di host.",
  "error.mcp.redirectRelayed": "BINDER mengirim masuk ke server. Anda dapat menutup jendela ini.",
  "error.mcp.relayEnded": "Masuk ini berakhir. Mulai lagi.",
  "error.mcp.relayNoState":
    "Halaman masuk server tidak melindungi alamat kembalinya, jadi BINDER tidak membukanya di komputer ini.",
  "error.mcp.relayAddressInvalid": "Ini bukan alamat di akhir masuk ini. Salin alamat lengkap dari browser.",
} as const satisfies PartialTranslation<typeof source>;
