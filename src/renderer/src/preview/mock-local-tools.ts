import type { BINDERDesktopApi, LocalToolInstallResult } from "@openbot/contracts/ipc";

type LocalToolsApi = BINDERDesktopApi["localTools"];

/**
 * A local tool install that answers at once, with a fake tools folder. No tool is installed: the
 * preview only needs the shape of the answer to show the connect flow.
 */
export function createMockLocalTools(): LocalToolsApi {
  return {
    install: async (input) => {
      const result: LocalToolInstallResult =
        input.tool === "ffmpeg"
          ? {
              tool: "ffmpeg",
              status: "installed",
              version: "9.0.2",
              command: "bun",
              args: [
                "/mock/tools/wrappers/ffmpeg-mcp-server.mjs",
                "--ffmpeg",
                "/mock/tools/ffmpeg/9.0.2/ffmpeg",
                "--ffprobe",
                "/mock/tools/ffmpeg/9.0.2/ffprobe",
              ],
            }
          : {
              tool: "remotion",
              status: "installed",
              version: "4.0.547",
              command: "bun",
              args: [
                "/mock/tools/wrappers/remotion-mcp-server.mjs",
                "--cli",
                "/mock/tools/remotion/4.0.547/node_modules/@remotion/cli/dist/index.js",
                "--runtime",
                "/mock/tools/bun",
              ],
            };
      return result;
    },
  };
}
