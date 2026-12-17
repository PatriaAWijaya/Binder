// BINDER <-> CRM Studio connection. CRM Studio has its own standalone UI;
// nothing of its Dashboard, Database, Campaign, Chat, Setting, WhatsApp,
// scrape, posting, licence or migration runs inside BINDER. This module is
// the whole BINDER side: it reads the standalone daemon status and the
// entitlement from the shared data folder, registers the six MCP plugins
// for BINDER agents while the daemon serves them, opens the standalone app,
// and reports honest install guidance when it is absent.

import { createHash } from "node:crypto";
import { access, readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import {
  CRM_MCP_PLUGIN_NAMES,
  type CrmMcpPluginsStatus,
  type CrmStudioAgentRow,
  type CrmStudioEntitlement,
  type CrmStudioStatus,
  type McpServerConfig,
  type SetCrmStudioAgentAccessInput,
} from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect, Option, Schema } from "effect";
import type { CrmAgentAccessStore } from "./crm-agent-access-store";
import { crmCoreDataDir, verifyCoreEntitlement } from "./crm-licence";
import { readCrmStudioCoreState } from "./crm-management";
import { crmMcpServerConfigs } from "./crm-mcp";
import type { CrmBinderProviderSyncPayload } from "./crm-provider-sync";

export interface CrmStudioConnectionStatus {
  /** Standalone app found on this computer. */
  installed: boolean;
  /** Daemon answered its health route. */
  daemonRunning: boolean;
  /** Entitlement state from core state: active, grace, expired, none. */
  entitlement: CrmStudioEntitlement;
  /** Six MCP plugins registered for agents (daemon serves them). */
  mcpConnected: boolean;
  mcpPluginIds: string[];
  /** The real agents of this computer, each with its CRM Studio MCP choice. */
  agents: CrmStudioAgentRow[];
}

/**
 * Who may set the per-agent CRM Studio MCP choice, and whose agents get the
 * tools: the owner, or a paid licence in its active or grace period. A
 * non-owner with no licence or an expired one is refused in main, whatever
 * the panel shows.
 */
export function crmEntitlementAllowsAgentAccess(entitlement: CrmStudioEntitlement): boolean {
  return entitlement === "owner" || entitlement === "active" || entitlement === "grace";
}

const MCP_PLUGIN_IDS = CRM_MCP_PLUGIN_NAMES;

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
  Schema.Struct({
    entitlement: Schema.optionalKey(Schema.String),
    // Tool counts per plugin, when the daemon reports them. The fallback
    // table below covers a daemon that does not.
    toolCounts: Schema.optionalKey(Schema.Record(Schema.String, Schema.Number)),
    tools: Schema.optionalKey(Schema.Record(Schema.String, Schema.Number)),
    plugins: Schema.optionalKey(
      Schema.Array(Schema.Struct({ id: Schema.String, toolCount: Schema.optionalKey(Schema.Number) })),
    ),
  }),
);

/** Fallback tool counts of the six plugins, matching the daemon. */
const CRM_TOOL_COUNTS: Record<string, number> = {
  "crm-scrape": 10,
  "crm-segment": 4,
  "crm-followup": 4,
  "crm-channels": 6,
  "crm-memory": 4,
  "crm-dashboard": 7,
};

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
  readonly #agents: () => Omit<CrmStudioAgentRow, "enabled">[];
  readonly #agentAccess: CrmAgentAccessStore | null;
  readonly #onAgentAccessChanged: (() => Promise<void>) | null;
  readonly #providerSync: ((agents: CrmStudioAgentRow[]) => CrmBinderProviderSyncPayload | null) | null;
  #providerSyncHash = "";
  #providerSyncChain: Promise<void> = Promise.resolve();
  #mcpServers: McpServerConfig[] = [];
  #toolCounts: Record<string, number> = { ...CRM_TOOL_COUNTS };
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
    /** The real agents of this computer, read at each snapshot. */
    agents?: () => Omit<CrmStudioAgentRow, "enabled">[];
    /** The saved per-agent CRM Studio MCP choice. */
    agentAccess?: CrmAgentAccessStore;
    /**
     * A choice changed: give each agent a fresh provider session now, so its
     * MCP tools change at once and not at the next restart.
     */
    onAgentAccessChanged?: () => Promise<void>;
    /**
     * Provider and model of the selected CRM-enabled agent, read in main
     * only. The payload may carry an exportable API key; it goes only to
     * the loopback CRM daemon admin route and never to the renderer.
     */
    providerSync?: (agents: CrmStudioAgentRow[]) => CrmBinderProviderSyncPayload | null;
  }) {
    this.#dataDir = options.dataDir ?? crmCoreDataDir();
    this.#ownerAllowed = options.ownerAllowed;
    this.#accountEmail = options.accountEmail ?? (() => null);
    this.#ownerProof = options.ownerProof ?? null;
    this.#agents = options.agents ?? (() => []);
    this.#agentAccess = options.agentAccess ?? null;
    this.#onAgentAccessChanged = options.onAgentAccessChanged ?? null;
    this.#providerSync = options.providerSync ?? null;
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

  /**
   * Sends the selected agent provider and model to the CRM daemon. The
   * 15 second status poll makes BINDER provider, model, key, and Agent
   * choice changes appear in CRM Studio without a manual step. Identical
   * payloads are sent once; the hash stays in memory and no key is logged.
   * Without entitlement only an inactive notice without a key is sent, so
   * a stale BINDER key is disabled in the daemon.
   */
  async #syncProvider(info: DaemonInfo, agents: CrmStudioAgentRow[], entitled: boolean): Promise<void> {
    if (!this.#providerSync) return;
    // Serialize syncs so a toggle during an in-flight sync is not lost:
    // each call queues its own latest agent list after the previous one.
    const run = async () => {
      try {
        const selected = this.#providerSync?.(agents);
        if (!selected) return;
        const payload: CrmBinderProviderSyncPayload = entitled
          ? selected
          : {
              state: "inactive",
              agentId: selected.agentId,
              agentName: selected.agentName,
              binderProvider: selected.binderProvider,
              binderModel: selected.binderModel,
              label: "Lisensi CRM Studio belum aktif.",
            };
        const hash = createHash("sha256").update(JSON.stringify(payload)).digest("hex");
        if (hash === this.#providerSyncHash) return;
        const adminToken = (await readFile(join(this.#dataDir, "admin-token"), "utf8")).trim();
        if (!adminToken) return;
        const response = await fetch(`http://127.0.0.1:${info.port}/v1/admin/provider-sync`, {
          method: "POST",
          headers: { "content-type": "application/json", "x-admin-token": adminToken },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(5000),
        });
        if (response.ok) this.#providerSyncHash = hash;
      } catch {
        // Daemon stopped or sync refused. The next poll retries; CRM keeps
        // its last honest provider state meanwhile.
      }
    };
    this.#providerSyncChain = this.#providerSyncChain.then(run, run);
    return this.#providerSyncChain;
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
          if (Option.isSome(health)) {
            const reported: Record<string, number> = {
              ...(health.value.tools ?? {}),
              ...(health.value.toolCounts ?? {}),
            };
            for (const plugin of health.value.plugins ?? [])
              if (plugin.toolCount !== undefined) reported[plugin.id] = plugin.toolCount;
            // Only sane counts for known plugins replace the fallback.
            for (const id of MCP_PLUGIN_IDS) {
              const count = reported[id];
              if (count !== undefined && Number.isSafeInteger(count) && count >= 0 && count <= 1000)
                this.#toolCounts[id] = count;
            }
          }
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
    const entitled = crmEntitlementAllowsAgentAccess(entitlement);
    this.#mcpServers =
      daemonRunning && entitled && info?.mcpPort && info.mcpToken
        ? crmMcpServerConfigs({ port: info.mcpPort, controlToken: info.mcpToken })
        : [];
    const agents = this.#agents().map((agent) => ({
      ...agent,
      enabled: this.#agentAccess ? this.#agentAccess.allows(agent.agentId) : true,
    }));
    if (daemonRunning && info) await this.#syncProvider(info, agents, entitled);
    return {
      installed: installedPath !== null,
      daemonRunning,
      entitlement,
      mcpConnected: this.#mcpServers.length === MCP_PLUGIN_IDS.length,
      mcpPluginIds: [...MCP_PLUGIN_IDS],
      agents,
    };
  }

  /**
   * Saves one agent's CRM Studio MCP choice and applies it at once. The
   * entitlement is read fresh here: owner, active, and grace may set it; a
   * non-owner with no licence or an expired one is refused, and nothing is
   * saved. The daemon need not run: the choice is BINDER's, and the tools
   * follow it when the daemon serves them.
   */
  async setAgentAccess(input: SetCrmStudioAgentAccessInput): Promise<CrmStudioStatus> {
    const connection = await this.status();
    if (!crmEntitlementAllowsAgentAccess(connection.entitlement))
      throw new Error(sourceText("error.crm.agentAccessNotEntitled"));
    if (!connection.agents.some((agent) => agent.agentId === input.agentId))
      throw new Error(sourceText("error.agent.gone"));
    if (!this.#agentAccess) throw new Error(sourceText("error.crm.agentAccessNotEntitled"));
    await Effect.runPromise(
      this.#agentAccess.set(
        input.agentId,
        input.enabled,
        connection.agents.map((agent) => agent.agentId),
      ),
    );
    await this.#onAgentAccessChanged?.();
    return this.snapshot();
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
    const plugins = MCP_PLUGIN_IDS.map((id) => ({
      id,
      state: connection.mcpConnected ? ("active" as const) : ("inactive" as const),
      reason: null,
      toolCount: this.#toolCounts[id] ?? CRM_TOOL_COUNTS[id] ?? 0,
    }));
    return {
      plugins,
      totalTools: connection.mcpConnected ? plugins.reduce((sum, plugin) => sum + plugin.toolCount, 0) : 0,
    };
  }
}
