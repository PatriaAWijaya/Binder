#!/usr/bin/env node
// CRM Studio core daemon entry. One daemon per computer, shared by the
// standalone shell and the BINDER plugin through one data folder.
// Data folder: CRM_STUDIO_DATA or the OS app-data default below.
import { homedir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { createDaemon } from "../src/daemon.mjs";
import { readDaemonInfo } from "../src/store.mjs";

export function defaultDataDir() {
  if (process.env.CRM_STUDIO_DATA) return process.env.CRM_STUDIO_DATA;
  if (process.platform === "darwin") {
    return join(homedir(), "Library", "Application Support", "CRM Studio");
  }
  if (process.platform === "win32") {
    return join(process.env.APPDATA ?? join(homedir(), "AppData", "Roaming"), "CRM Studio");
  }
  return join(homedir(), ".local", "share", "crm-studio");
}

// pathToFileURL: the installed app path contains a space ("CRM Studio.app"),
// so a hand-built file:// string never matches and the daemon never starts.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dataDir = defaultDataDir();
  const daemon = await createDaemon({ dataDir });
  if (daemon.alreadyRunning) {
    const info = await readDaemonInfo(dataDir);
    console.log(JSON.stringify({ alreadyRunning: true, port: info?.port ?? null }));
    process.exit(0);
  }
  console.log(JSON.stringify({ url: daemon.url, port: daemon.port }));
  const shutdown = async () => {
    await daemon.close();
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}
