// How the packaged app starts a bundled CRM child service. Electron
// utilityProcess, for the same reason as the database host: the app ships the
// `runAsNode: false` fuse, so `process.execPath` cannot run as Node, and that
// fuse is part of the trust boundary.

import { join } from "node:path";
import { utilityProcess } from "electron";
import { attachLineReader, type CrmChildSpawner } from "./crm-studio-runtime";

export function createElectronChildSpawner(): CrmChildSpawner {
  return (input) => {
    const child = utilityProcess.fork(input.entryPath ?? join(__dirname, "crm-service-host.js"), [], {
      serviceName: `BINDER ${input.serviceId}`,
      stdio: ["ignore", "pipe", "pipe"],
      cwd: input.cwd,
      env: { ...process.env, ...input.env, BINDER_SERVICE_PORT: String(input.port) },
    });
    if (child.stdout) attachLineReader(child.stdout, (line) => input.onLine("stdout", line));
    if (child.stderr) attachLineReader(child.stderr, (line) => input.onLine("stderr", line));
    // The config travels by message, never by environment, so the gateway
    // token stays out of the child environment. The WhatsApp sidecar has no
    // config line; its API key travels in its environment only.
    if (input.configLine !== null) child.postMessage(JSON.parse(input.configLine));
    const exited = new Promise<{ code: number | null; signal: string | null }>((resolve) => {
      child.once("exit", (code) => resolve({ code, signal: null }));
    });
    return {
      pid: child.pid ?? -1,
      exited,
      kill: () => {
        child.kill();
      },
    };
  };
}
