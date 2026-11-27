// The local video tools that BINDER installs on this computer (ffmpeg, Remotion).
// A tool is installed by its own installer in main, never by the renderer: the renderer
// only names the tool, and main answers with the MCP server that runs it.

import { isDynamicRecord, isOneOf, isString } from "./runtime-values";

export const LOCAL_TOOL_IDS = ["ffmpeg", "remotion"] as const;
export type LocalToolId = (typeof LOCAL_TOOL_IDS)[number];

export function isLocalToolId(value: unknown): value is LocalToolId {
  return isOneOf(LOCAL_TOOL_IDS, value);
}

/** What the renderer asks main to install. Main reads no path from the renderer. */
export interface LocalToolInstallInput {
  tool: LocalToolId;
}

export type LocalToolInstallStatus = "installed" | "already-installed";

/**
 * The installed tool, as the MCP server that runs it. `command` is the runtime that runs the
 * wrapper (`bun` on this computer), and `args` starts with the wrapper that the installer wrote
 * into the tools folder, then the absolute paths the wrapper needs.
 */
export interface LocalToolInstallResult {
  tool: LocalToolId;
  status: LocalToolInstallStatus;
  version: string;
  command: string;
  args: string[];
}

function isLocalToolInstallStatus(value: unknown): value is LocalToolInstallStatus {
  return value === "installed" || value === "already-installed";
}

export function decodeLocalToolInstallInput(value: unknown): LocalToolInstallInput {
  if (!isDynamicRecord(value) || !isLocalToolId(value.tool)) throw new Error("Invalid local tool install input.");
  return { tool: value.tool };
}

export function decodeLocalToolInstallResult(value: unknown): LocalToolInstallResult {
  if (!isDynamicRecord(value)) throw new Error("Invalid local tool install result.");
  if (
    !isLocalToolId(value.tool) ||
    !isLocalToolInstallStatus(value.status) ||
    !isString(value.version) ||
    !isString(value.command) ||
    !Array.isArray(value.args) ||
    !value.args.every(isString)
  ) {
    throw new Error("Invalid local tool install result.");
  }
  return {
    tool: value.tool,
    status: value.status,
    version: value.version,
    command: value.command,
    args: [...value.args],
  };
}
