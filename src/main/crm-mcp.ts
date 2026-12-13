import { join } from "node:path";
import type { McpServerConfig } from "@openbot/contracts/ipc";
import type { CrmWorkerRuntime } from "./crm-worker";

// The six MCP plugins hosted by the CRM sidecar, in registration order.
export const CRM_MCP_PLUGIN_IDS = [
  "crm-scrape",
  "crm-segment",
  "crm-followup",
  "crm-channels",
  "crm-memory",
  "crm-dashboard",
] as const;

export type CrmMcpPluginId = (typeof CRM_MCP_PLUGIN_IDS)[number];

export const CRM_MCP_PLUGINS: readonly { id: CrmMcpPluginId; toolCount: number }[] = [
  { id: "crm-scrape", toolCount: 23 },
  { id: "crm-segment", toolCount: 3 },
  { id: "crm-followup", toolCount: 3 },
  { id: "crm-channels", toolCount: 4 },
  { id: "crm-memory", toolCount: 2 },
  { id: "crm-dashboard", toolCount: 4 },
];

export const CRM_MCP_TOOLS_TOTAL = 39;

const HEALTH_TIMEOUT_MS = 2000;

export interface CrmMcpPluginStatus {
  id: CrmMcpPluginId;
  state: "inactive" | "starting" | "active" | "failed";
  reason: string | null;
  toolCount: number;
}

export interface CrmMcpHealth {
  ok: boolean;
  service: string;
  gateway: string;
  runtime: string | null;
  python: string;
  toolsTotal: number;
  plugins: Array<{ id: string; toolCount: number }>;
  calls: { done: number; refused: number };
}

type ServiceState = CrmMcpPluginStatus["state"];

// Bundled builds ship the entry under the bundle root; dev uses the source path.
export function crmMcpEntryPath(runtime: CrmWorkerRuntime, devEntryPath: string): string {
  if (runtime.bundleRoot !== null) {
    return join(runtime.bundleRoot, "mcp", "crm_mcp.py");
  }
  return devEntryPath;
}

// Registration is derived: same ids and names on every activation.
// The token is only placed in the Authorization header of the config.
export function crmMcpServerConfigs(input: { port: number; controlToken: string }): McpServerConfig[] {
  const { port, controlToken } = input;
  if (!(port > 0) || controlToken.length === 0) return [];

  return CRM_MCP_PLUGINS.map(
    (plugin): McpServerConfig => ({
      id: `binder-${plugin.id}`,
      name: plugin.id,
      transport: "http",
      enabled: true,
      command: "",
      args: [],
      env: [],
      envPassthrough: [],
      workingDirectory: "",
      url: `http://127.0.0.1:${port}/mcp/${plugin.id}`,
      headers: [{ key: "Authorization", value: `Bearer ${controlToken}` }],
    }),
  );
}

// Build one status per plugin. Never reports active without matching health.
export function crmMcpPluginStatus(input: {
  serviceState: ServiceState;
  serviceReason: string | null;
  health: CrmMcpHealth | null;
}): CrmMcpPluginStatus[] {
  const { serviceState, serviceReason, health } = input;

  const all = (state: ServiceState, reason: string | null): CrmMcpPluginStatus[] =>
    CRM_MCP_PLUGINS.map((plugin) => ({
      id: plugin.id,
      state,
      reason,
      toolCount: plugin.toolCount,
    }));

  if (serviceState !== "active") {
    return all(serviceState, serviceState === "failed" ? serviceReason : null);
  }

  if (health === null) return all("failed", "health-mismatch");
  if (health.gateway !== "connected") return all("failed", "gateway-disconnected");
  if (health.toolsTotal !== CRM_MCP_TOOLS_TOTAL) return all("failed", "health-mismatch");

  return CRM_MCP_PLUGINS.map((plugin): CrmMcpPluginStatus => {
    const reported = health.plugins.find((entry) => entry.id === plugin.id);
    const matches = reported !== undefined && reported.toolCount === plugin.toolCount;
    return {
      id: plugin.id,
      state: matches ? "active" : "failed",
      reason: matches ? null : "health-mismatch",
      toolCount: plugin.toolCount,
    };
  });
}

interface JsonRecord {
  readonly [key: string]: unknown;
}

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// Numbers default to 0 when missing or not finite.
function readNumber(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function readString(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

// Parse untrusted health JSON. Returns null when the shape is not usable.
function parseHealth(raw: unknown): CrmMcpHealth | null {
  if (!isRecord(raw)) return null;

  const service = readString(raw.service);
  const gateway = readString(raw.gateway);
  if (service === null || gateway === null) return null;
  if (!Array.isArray(raw.plugins)) return null;

  const plugins: Array<{ id: string; toolCount: number }> = [];
  for (const entry of raw.plugins) {
    if (!isRecord(entry)) continue;
    const id = readString(entry.id);
    if (id === null) continue;
    plugins.push({ id, toolCount: readNumber(entry.toolCount) });
  }

  const calls = isRecord(raw.calls) ? raw.calls : {};

  return {
    ok: raw.ok === true,
    service,
    gateway,
    runtime: readString(raw.runtime),
    python: readString(raw.python) ?? "",
    toolsTotal: readNumber(raw.toolsTotal),
    plugins,
    calls: { done: readNumber(calls.done), refused: readNumber(calls.refused) },
  };
}

// Read the sidecar health endpoint. Never throws; null on any failure.
export async function readCrmMcpHealth(port: number): Promise<CrmMcpHealth | null> {
  if (!Number.isInteger(port) || port <= 0 || port > 65535) return null;

  try {
    const response = await fetch(`http://127.0.0.1:${port}/health`, {
      method: "GET",
      signal: AbortSignal.timeout(HEALTH_TIMEOUT_MS),
    });
    if (!response.ok) return null;
    const body = await response.json();
    return parseHealth(body);
  } catch {
    return null;
  }
}
