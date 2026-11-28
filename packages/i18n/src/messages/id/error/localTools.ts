import { defineMessages } from "../../../message";

export const messages = defineMessages("error.localTools", {
  // A local video tool (ffmpeg, Remotion) that BINDER installs on this computer.
  "error.localTools.installFailed":
    "BINDER tidak dapat memasang perkakas lokal. Periksa koneksi internet, lalu coba lagi.",
  "error.localTools.ffmpegUnavailable":
    "BINDER tidak menemukan ffmpeg versi 7 atau lebih baru di komputer ini. Pasang ffmpeg, lalu hubungkan lagi.",
  "error.localTools.bunNotReady":
    "BINDER belum dapat memasang perkakas lokal: runtime Bun yang dikelola belum siap. Coba lagi sebentar lagi.",
});
