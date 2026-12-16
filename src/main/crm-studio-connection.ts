// BINDER <-> CRM Studio connection. CRM Studio has its own standalone UI;
// nothing of its Dashboard, Database, Campaign, Chat, Setting, WhatsApp,
// scrape, posting, licence or migration runs inside BINDER. This module is
// the whole BINDER side: it reads the standalone daemon status and the
// entitlement from the shared data folder, registers the six MCP plugins
// for BINDER agents while the daemon serves them, opens the standalone app,
// and reports honest install guidance when it is absent.

import { access, readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import type { CrmMcpPluginsStatus, CrmStudioStatus, McpServerConfig } from "@openbot/contracts/ipc";
import { Option, Schema } from "effect";
import { crmCoreDataDir, verifyCoreEntitlement } from "./crm-licence";
import { readCrmStudioCoreState } from "./crm-management";
import { crmMcpServerConfigs } from "./crm-mcp";

export interface CrmStudioConnectionStatus {
  /** Standalone app found on this computer. */
  installed: boolean;
  /** Daemon answered its health route. */
  daemonRunning: boolean;
  /** Entitlement state from core state: active, grace, expired, none. */
  entitlement: "active" | "grace" | "expired" | "none" | "owner";
  /** Six MCP plugins registered for agents (daemon serves them). */
  mcpConnected: boolean;
  mcpPluginIds: string[];
}

const MCP_PLUGIN_IDS = [
  "crm-scrape",
  "crm-segment",
  "crm-followup",
  "crm-channels",
  "crm-memory",
  "crm-dashboard",
] as const;

interface DaemonInfo {
  port: number;
  token?: string;
  mcpPort?: number;
  mcpToken?: string;
}

const DaemonInfoSchema = Schema.Struct({
  port: Schema.Number,
  token: Schema.optionalKey(Schema.String),
  mcpPort: Schema.optionalKey(Schema.Number),
  mcpToken: Schema.optionalKey(Schema.String),
});
const decodeDaemonInfo = Schema.decodeUnknownOption(DaemonInfoSchema);
const decodeDaemonHealth = Schema.decodeUnknownOption(
  Schema.Struct({ entitlement: Schema.optionalKey(Schema.String) }),
);

async function readDaemonInfo(dataDir: string): Promise<DaemonInfo | null> {
  try {
    const decoded = decodeDaemonInfo(JSON.parse(await readFile(join(dataDir, "daemon.json"), "utf8")));
    return Option.isSome(decoded) ? decoded.value : null;
  } catch {
    return null;
  }
}

/** Where the standalone CRM Studio app lives per platform. */
function crmStudioStandaloneCandidates(
  platform: NodeJS.Platform = process.platform,
  home: string = homedir(),
  env: NodeJS.ProcessEnv = process.env,
): string[] {
  if (platform === "darwin") return ["/Applications/CRM Studio.app", join(home, "Applications", "CRM Studio.app")];
  if (platform === "win32") {
    const local = env.LOCALAPPDATA ?? join(home, "AppData", "Local");
    const programFiles = env.ProgramFiles ?? "C:\\Program Files";
    return [
      join(local, "Programs", "CRM Studio", "CRM Studio.exe"),
      join(programFiles, "CRM Studio", "CRM Studio.exe"),
    ];
  }
  return [
    join(home, ".local", "share", "applications", "crm-studio.desktop"),
    "/usr/share/applications/crm-studio.desktop",
  ];
}

async function crmStudioStandalonePath(): Promise<string | null> {
  for (const candidate of crmStudioStandaloneCandidates()) {
    try {
      await access(candidate);
      return candidate;
    } catch {
      // Next candidate.
    }
  }
  return null;
}

export class CrmStudioConnection {
  readonly #dataDir: string;
  readonly #ownerAllowed: () => boolean;
  readonly #accountEmail: () => string | null;
  readonly #ownerProof: (() => Promise<{ email: string } | null>) | null;
  #mcpServers: McpServerConfig[] = [];
  #ownerActivatedAt = 0;
  #ownerActivating: Promise<boolean> | null = null;

  constructor(options: {
    dataDir?: string;
    ownerAllowed: () => boolean;
    accountEmail?: () => string | null;
    /**
     * Fresh owner identity proof (session validated against the account
     * service now). When it answers, BINDER asserts the owner to the
     * daemon so owner entitlement, runtime, and the six MCP plugins turn
     * on automatically: no registration, payment, or code for the owner.
     */
    ownerProof?: () => Promise<{ email: string } | null>;
  }) {
    this.#dataDir = options.dataDir ?? crmCoreDataDir();
    this.#ownerAllowed = options.ownerAllowed;
    this.#accountEmail = options.accountEmail ?? (() => null);
    this.#ownerProof = options.ownerProof ?? null;
    // Keep the agent MCP configs current without waiting for the panel:
    // the daemon may start or stop after BINDER. Poll is loopback + file
    // reads only, and failures leave the last honest state in place.
    const timer = setInterval(() => void this.status().catch(() => {}), 15_000);
    timer.unref?.();
    void this.status().catch(() => {});
  }

  /** Six MCP configs for agents, only while the daemon serves them. */
  mcpServers(): McpServerConfig[] {
    return this.#mcpServers;
  }

  /**
   * Asserts the verified owner to the daemon (local admin token from the
   * shared data folder; the BINDER session token never leaves BINDER).
   * At most one fresh proof every five minutes, so the 15 second status
   * poll does not hammer the account service. The daemon lease lasts
   * 30 days and renews on each assertion.
   */
  async #activateOwner(info: DaemonInfo): Promise<boolean> {
    if (!this.#ownerProof || !this.#ownerAllowed()) return false;
    if (Date.now() - this.#ownerActivatedAt < 5 * 60 * 1000) return true;
    this.#ownerActivating ??= (async () => {
      try {
        const proof = await this.#ownerProof?.();
        if (!proof) return false;
        const adminToken = (await readFile(join(this.#dataDir, "admin-token"), "utf8")).trim();
        if (!adminToken) return false;
        const response = await fetch(`http://127.0.0.1:${info.port}/v1/admin/owner-activate`, {
          method: "POST",
          headers: { "content-type": "application/json", "x-admin-token": adminToken },
          body: JSON.stringify({ email: proof.email, verifiedAt: Date.now() }),
          signal: AbortSignal.timeout(5000),
        });
        if (!response.ok) return false;
        this.#ownerActivatedAt = Date.now();
        return true;
      } catch {
        return false;
      } finally {
        this.#ownerActivating = null;
      }
    })();
    return this.#ownerActivating;
  }

  async status(now: Date = new Date()): Promise<CrmStudioConnectionStatus> {
    const [installedPath, info, state] = await Promise.all([
      crmStudioStandalonePath(),
      readDaemonInfo(this.#dataDir),
      readCrmStudioCoreState(this.#dataDir),
    ]);
    let daemonRunning = false;
    let daemonEntitlement: string | null = null;
    const readHealth = async () => {
      if (!info) return;
      try {
        const response = await fetch(`http://127.0.0.1:${info.port}/health`, {
          headers: info.token ? { authorization: `Bearer ${info.token}` } : {},
          signal: AbortSignal.timeout(2000),
        });
        daemonRunning = response.ok;
        if (response.ok) {
          const health = decodeDaemonHealth(await response.json().catch(() => null));
          daemonEntitlement = Option.isSome(health) ? (health.value.entitlement ?? null) : null;
        }
      } catch {
        daemonRunning = false;
      }
    };
    await readHealth();
    // Owner signed in to BINDER: turn owner entitlement on in the daemon
    // automatically, then read the daemon truth back for the panel.
    if (daemonRunning && info && daemonEntitlement !== "owner" && (await this.#activateOwner(info))) {
      await readHealth();
    } else if (daemonRunning && info && daemonEntitlement === "owner") {
      // Renew the lease in the background while the owner is signed in.
      void this.#activateOwner(info).catch(() => {});
    }
    // Daemon truth wins while it runs: owner only when the daemon itself
    // holds owner entitlement, so MCP registration never claims tools
    // the daemon would refuse. Daemon stopped: the signed-in owner still
    // reads owner, and opening the app activates it there.
    const entitlement: CrmStudioConnectionStatus["entitlement"] = daemonRunning
      ? daemonEntitlement === "owner" || daemonEntitlement === "active" || daemonEntitlement === "grace"
        ? daemonEntitlement
        : daemonEntitlement === "expired"
          ? "expired"
          : verifyCoreEntitlement(state, this.#accountEmail(), now.getTime())
      : this.#ownerAllowed()
        ? "owner"
        : verifyCoreEntitlement(state, this.#accountEmail(), now.getTime());
    // MCP tools register only when the standalone daemon itself serves the
    // six plugins and entitlement allows runtime. BINDER never hosts them.
    const entitled = entitlement === "owner" || entitlement === "active" || entitlement === "grace";
    this.#mcpServers =
      daemonRunning && entitled && info?.mcpPort && info.mcpToken
        ? crmMcpServerConfigs({ port: info.mcpPort, controlToken: info.mcpToken })
        : [];
    return {
      installed: installedPath !== null,
      daemonRunning,
      entitlement,
      mcpConnected: this.#mcpServers.length === MCP_PLUGIN_IDS.length,
      mcpPluginIds: [...MCP_PLUGIN_IDS],
    };
  }

  /** IPC snapshot: connection state only, never a Studio surface. */
  async snapshot(): Promise<CrmStudioStatus> {
    const connection = await this.status();
    return {
      state: connection.daemonRunning ? "active" : "inactive",
      reason: connection.daemonRunning ? null : "unreachable",
      connection,
    };
  }

  /** Opens the standalone app. Absent app: returns status for install guidance. */
  async openStandalone(openPath: (path: string) => Promise<string>): Promise<CrmStudioStatus> {
    // Activate the owner first when the daemon already runs, so the
    // standalone window opens straight into the menus.
    await this.status().catch(() => {});
    const path = await crmStudioStandalonePath();
    if (path) {
      // Electron shell.openPath resolves with an error string, empty on
      // success. Surface it: a Connect click must never fail silently.
      const failure = await openPath(path);
      if (failure) throw new Error(failure);
    }
    // The app starts its daemon after opening; wait briefly so the
    // returned snapshot already carries daemon, owner entitlement, and
    // MCP state instead of a stale not-connected read.
    let snapshot = await this.snapshot();
    for (let attempt = 0; attempt < 12 && !snapshot.connection?.mcpConnected; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      snapshot = await this.snapshot();
    }
    return snapshot;
  }

  /**
   * CRM Studio Manager suspend. Fresh owner proof first; the daemon core
   * stays the single truth and refuses the owner account itself.
   */
  async setSuspend(email: string, suspended: boolean): Promise<{ email: string; suspended: boolean }> {
    if (!this.#ownerAllowed() || !this.#ownerProof)
      throw new Error("CRM Studio Manager is only for the owner account.");
    const proof = await this.#ownerProof();
    if (!proof) throw new Error("CRM Studio Manager is only for the owner account.");
    const info = await readDaemonInfo(this.#dataDir);
    if (!info) throw new Error("CRM Studio is not running. Open CRM Studio first.");
    const adminToken = (await readFile(join(this.#dataDir, "admin-token"), "utf8")).trim();
    const response = await fetch(`http://127.0.0.1:${info.port}/v1/admin/accounts/suspend`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-admin-token": adminToken },
      body: JSON.stringify({ email, suspended }),
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw new Error("CRM Studio refused the suspend change.");
    return { email: email.trim().toLowerCase(), suspended };
  }

  /** Six MCP plugins: active only while the daemon serves them. */
  async mcpPluginsStatus(): Promise<CrmMcpPluginsStatus> {
    const connection = await this.status();
    const toolCounts: Record<string, number> = {
      "crm-scrape": 6,
      "crm-segment": 4,
      "crm-followup": 4,
      "crm-channels": 5,
      "crm-memory": 4,
      "crm-dashboard": 7,
    };
    const plugins = MCP_PLUGIN_IDS.map((id) => ({
      id,
      state: connection.mcpConnected ? ("active" as const) : ("inactive" as const),
      reason: null,
      toolCount: toolCounts[id] ?? 0,
    }));
    return {
      plugins,
      totalTools: connection.mcpConnected ? plugins.reduce((sum, plugin) => sum + plugin.toolCount, 0) : 0,
    };
  }
}
