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
  #mcpServers: McpServerConfig[] = [];

  constructor(options: { dataDir?: string; ownerAllowed: () => boolean; accountEmail?: () => string | null }) {
    this.#dataDir = options.dataDir ?? crmCoreDataDir();
    this.#ownerAllowed = options.ownerAllowed;
    this.#accountEmail = options.accountEmail ?? (() => null);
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

  async status(now: Date = new Date()): Promise<CrmStudioConnectionStatus> {
    const [installedPath, info, state] = await Promise.all([
      crmStudioStandalonePath(),
      readDaemonInfo(this.#dataDir),
      readCrmStudioCoreState(this.#dataDir),
    ]);
    let daemonRunning = false;
    if (info) {
      try {
        const response = await fetch(`http://127.0.0.1:${info.port}/health`, {
          headers: info.token ? { authorization: `Bearer ${info.token}` } : {},
          signal: AbortSignal.timeout(2000),
        });
        daemonRunning = response.ok;
      } catch {
        daemonRunning = false;
      }
    }
    const entitlement: CrmStudioConnectionStatus["entitlement"] = this.#ownerAllowed()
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
    const path = await crmStudioStandalonePath();
    if (path) {
      // Electron shell.openPath resolves with an error string, empty on
      // success. Surface it: a Connect click must never fail silently.
      const failure = await openPath(path);
      if (failure) throw new Error(failure);
    }
    return this.snapshot();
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
