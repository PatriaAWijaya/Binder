// What main answers for a local tool install: the tool, whether it was already there, its version,
// and the MCP server that runs it. The answer holds paths only; a tool install takes no secret.

import { decodeLocalToolInstallResult, type LocalToolInstallResult } from "@openbot/contracts/ipc";

/** One install answer from main. Throws when a field is missing or has the wrong shape. */
export function decodeLocalToolInstallResponse(value: unknown): LocalToolInstallResult {
  return decodeLocalToolInstallResult(value);
}
