import { defineMessages } from "../../../message";

export const messages = defineMessages("error.localTools", {
  // A local video tool (ffmpeg, Remotion) that BINDER installs on this computer.
  "error.localTools.installFailed":
    "BINDER could not install the local tool. Check the connection to the internet, then try again.",
  "error.localTools.ffmpegUnavailable":
    "BINDER could not find ffmpeg version 7 or newer on this computer. Install ffmpeg, then connect again.",
  "error.localTools.bunNotReady":
    "BINDER cannot install the local tool yet: the managed Bun runtime is not ready. Try again in a moment.",
});
