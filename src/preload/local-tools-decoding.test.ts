import { describe, expect, it } from "vitest";
import { decodeLocalToolInstallResponse } from "./local-tools-decoding";

// An install answer holds paths only; a field main did not name is dropped, and a wrong shape is
// refused instead of reaching the renderer.
describe("local tool install decoding", () => {
  const installed = {
    tool: "ffmpeg",
    status: "installed",
    version: "9.0.2",
    command: "bun",
    args: [
      "/wrappers/ffmpeg-mcp-server.mjs",
      "--ffmpeg",
      "/tools/ffmpeg/9.0.2/ffmpeg",
      "--ffprobe",
      "/tools/ffmpeg/9.0.2/ffprobe",
    ],
  };

  it("keeps an install answer unchanged", () => {
    expect(decodeLocalToolInstallResponse(installed)).toEqual(installed);
  });

  it("keeps an already-installed answer unchanged", () => {
    expect(
      decodeLocalToolInstallResponse({
        ...installed,
        tool: "remotion",
        status: "already-installed",
        version: "4.0.547",
      }),
    ).toEqual({
      ...installed,
      tool: "remotion",
      status: "already-installed",
      version: "4.0.547",
    });
  });

  it("drops a field main did not name", () => {
    expect(decodeLocalToolInstallResponse({ ...installed, extra: "no" })).toEqual(installed);
  });

  it.each([
    ["an unknown tool", { ...installed, tool: "handbrake" }],
    ["an unknown status", { ...installed, status: "done" }],
    ["a missing version", { tool: "ffmpeg", status: "installed", command: "bun", args: [] }],
    ["a non-string arg", { ...installed, args: ["/wrappers/ffmpeg-mcp-server.mjs", 7] }],
  ])("refuses %s", (_name, value) => {
    expect(() => decodeLocalToolInstallResponse(value)).toThrow();
  });
});
