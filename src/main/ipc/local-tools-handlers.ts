// The local video tools (ffmpeg, Remotion) that BINDER installs on this computer. Local only: the
// renderer names the tool, main installs it and answers with the MCP server that runs it. No
// remote server takes part: the tools run on this computer, so a joined server never installs one.

import { decodeLocalToolInstallInput } from "@openbot/contracts/ipc";
import { runCauseEffect } from "../../backend/effect-boundary";
import { installLocalTool } from "../local-tools/local-tools-installer";
import { type IpcGroupHandlers, payloadHandler } from "./define-ipc-group";

export interface LocalToolsIpcDependencies {
  /** The folder the tools are installed into. */
  root: string;
  /** The folder the app resources (wrappers, GPL text) are read from. */
  resourcesRoot: string;
  /** The managed Bun, or null when it is not ready yet. */
  bunExecutable: () => string | null;
}

export function localToolsIpcHandlers({
  root,
  resourcesRoot,
  bunExecutable,
}: LocalToolsIpcDependencies): Pick<IpcGroupHandlers, "localTools"> {
  return {
    localTools: {
      install: payloadHandler(decodeLocalToolInstallInput, (input) =>
        runCauseEffect(
          installLocalTool({
            tool: input.tool,
            root,
            resourcesRoot,
            bunExecutable,
            // The install has no cancel button in the UI; the controller exists so the installer
            // keeps its own timeouts and a future caller can cancel it.
            signal: new AbortController().signal,
          }),
        ),
      ),
    },
  };
}
