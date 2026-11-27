import { defineMessages } from "../../../message";

export const messages = defineMessages("error.localTools", {
  // A local video tool (ffmpeg, Remotion) that BINDER installs on this computer.
  "error.localTools.installFailed": "BINDER 无法安装本地工具。请检查网络连接，然后重试。",
  "error.localTools.ffmpegUnavailable": "BINDER 在此电脑上找不到 ffmpeg 7 或更高版本。请安装 ffmpeg，然后重新连接。",
  "error.localTools.bunNotReady": "BINDER 暂时无法安装本地工具：托管的 Bun 运行时尚未就绪。请稍后再试。",
});
