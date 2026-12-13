// How the packaged app starts a bundled CRM child service. Electron
// utilityProcess, for the same reason as the database host: the app ships the
// `runAsNode: false` fuse, so `process.execPath` cannot run as Node, and that
// fuse is part of the trust boundary.

import { spawn } from "node:child_process";
import { join } from "node:path";
import { utilityProcess } from "electron";
import { attachLineReader, type CrmChildSpawner } from "./crm-studio-runtime";

export function createElectronChildSpawner(): CrmChildSpawner {
  return (input) => {
    if (input.kind === "process") {
      // The Python worker is a plain child process. Its config, with the
      // gateway and control tokens, travels on stdin, never in the
      // environment. Stop is SIGTERM first, as the supervisor asks.
      const child = spawn(input.execPath ?? "python3", input.args ?? [], {
        cwd: input.cwd,
        env: { ...process.env, ...input.env, BINDER_SERVICE_PORT: String(input.port) },
        stdio: ["pipe", "pipe", "pipe"],
        windowsHide: true,
      });
      if (child.stdout) attachLineReader(child.stdout, (line) => input.onLine("stdout", line));
      if (child.stderr) attachLineReader(child.stderr, (line) => input.onLine("stderr", line));
      if (input.configLine !== null) child.stdin?.write(`${input.configLine}\n`);
      else child.stdin?.end();
      const exited = new Promise<{ code: number | null; signal: string | null }>((resolve) => {
        child.on("exit", (code, signal) => resolve({ code, signal }));
        child.on("error", () => resolve({ code: null, signal: null }));
      });
      return {
        pid: child.pid ?? -1,
        exited,
        kill: (signal = "SIGTERM") => {
          try {
            child.kill(signal);
          } catch {
            // Already gone.
          }
        },
      };
    }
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
