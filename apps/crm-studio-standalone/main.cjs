// CRM Studio standalone shell (Mac + Windows).
// Thin shell only: it starts or attaches to the one core daemon in the
// shared data folder and shows the daemon UI. All business logic, the
// entitlement gate, and the runtime supervisor live in the core
// (plugins/crm-studio/core). The same data folder is used by the BINDER
// plugin, so a licence bought in one shell works in the other.
//
// Signing status: unsigned test build until Patria provides Apple
// Developer and Windows code-signing credentials. Auto-update stays off
// while unsigned; the app says so instead of pretending.

const { app, BrowserWindow, dialog, shell } = require("electron");
const { spawn } = require("node:child_process");
const { existsSync, readFileSync } = require("node:fs");
const { homedir } = require("node:os");
const { join } = require("node:path");

function dataDir() {
  if (process.env.CRM_STUDIO_DATA) return process.env.CRM_STUDIO_DATA;
  if (process.platform === "darwin") {
    return join(homedir(), "Library", "Application Support", "CRM Studio");
  }
  if (process.platform === "win32") {
    return join(process.env.APPDATA || join(homedir(), "AppData", "Roaming"), "CRM Studio");
  }
  return join(homedir(), ".local", "share", "crm-studio");
}

function coreDaemonPath() {
  const packaged = join(process.resourcesPath || "", "crm-core", "bin", "crm-studio-daemon.mjs");
  if (app.isPackaged && existsSync(packaged)) return packaged;
  return join(__dirname, "..", "..", "plugins", "crm-studio", "core", "bin", "crm-studio-daemon.mjs");
}

async function daemonUrl() {
  const dir = dataDir();
  const infoPath = join(dir, "daemon.json");
  const readInfo = () => {
    try {
      const info = JSON.parse(readFileSync(infoPath, "utf8"));
      return info.port ? `http://127.0.0.1:${info.port}` : null;
    } catch {
      return null;
    }
  };
  const existing = readInfo();
  if (existing) {
    try {
      const res = await fetch(`${existing}/health`);
      if (res.ok) return existing; // attach: one daemon, one data owner
    } catch {
      // Stale info; start a fresh daemon below.
    }
  }
  const child = spawn(process.execPath, [coreDaemonPath()], {
    env: { ...process.env, CRM_STUDIO_DATA: dir, ELECTRON_RUN_AS_NODE: "1" },
    stdio: "ignore",
    detached: false,
  });
  child.unref();
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const url = readInfo();
    if (url) {
      try {
        const res = await fetch(`${url}/health`);
        if (res.ok) return url;
      } catch {
        // Keep waiting for the daemon to bind.
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error("CRM Studio daemon did not start");
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.whenReady().then(async () => {
    const window = new BrowserWindow({
      width: 1180,
      height: 800,
      minWidth: 960,
      title: "CRM Studio",
      icon: join(__dirname, "build", "icon.png"),
      webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false },
    });
    window.webContents.setWindowOpenHandler(({ url }) => {
      shell.openExternal(url);
      return { action: "deny" };
    });
    try {
      const url = await daemonUrl();
      await window.loadURL(`${url}/?v=${Date.now()}`);
      // Owner full access without registration or payment: when owner
      // entitlement is live (asserted by BINDER or a previous owner
      // sign-in), exchange the local admin token for a normal UI
      // session and hand only that session to the page. Poll briefly
      // because BINDER may activate the owner just after this app
      // opens. The admin token never reaches the renderer or a log.
      const injectOwnerSession = async () => {
        try {
          const adminToken = readFileSync(join(dataDir(), "admin-token"), "utf8").trim();
          const res = await fetch(`${url}/v1/admin/owner-session`, {
            method: "POST",
            headers: { "content-type": "application/json", "x-admin-token": adminToken },
            body: "{}",
          });
          if (!res.ok) return false;
          const body = await res.json();
          if (!body.token) return false;
          const changed = await window.webContents.executeJavaScript(
            `(() => { const next = ${JSON.stringify(body.token)}; if (localStorage.getItem("crmToken") === next) return false; localStorage.setItem("crmToken", next); return true; })()`,
          );
          if (changed) await window.loadURL(`${url}/?v=${Date.now()}`);
          return true;
        } catch {
          return false;
        }
      };
      if (!(await injectOwnerSession())) {
        let attempts = 0;
        const timer = setInterval(async () => {
          attempts += 1;
          if ((await injectOwnerSession()) || attempts >= 40 || window.isDestroyed()) clearInterval(timer);
        }, 3000);
        timer.unref?.();
      }
    } catch (error) {
      dialog.showErrorBox("CRM Studio", `Daemon tidak bisa dimulai. ${String(error?.message ?? error)}`);
    }
  });
  app.on("window-all-closed", () => app.quit());
}
