// BINDER to CRM Studio provider sync mapping. This runs only in the main
// process: the renderer never receives a provider key. BINDER sends the
// mapped provider and model of the first CRM-enabled agent to the local
// CRM Studio daemon through its admin-token route. OAuth-only sign-ins are
// reported plainly; their tokens are never extracted or copied.

import { type AgentProviderId, type CrmStudioAgentRow, isAgentProvider } from "@openbot/contracts/ipc";
import type { CustomProviderConfig } from "../backend/opencode-config";

export type CrmBinderProviderSyncState = "synced" | "unsupported" | "key_missing" | "oauth_only" | "inactive";

export interface CrmBinderProviderSyncPayload {
  state: CrmBinderProviderSyncState;
  agentId: string;
  agentName: string;
  binderProvider: string;
  binderModel: string;
  provider?: string;
  model?: string;
  baseUrl?: string;
  apiKey?: string;
  brokerUrl?: string;
  brokerToken?: string;
  label?: string;
}

export interface CrmProviderSyncAgent {
  id: string;
  name: string;
  provider: string;
  model: string;
  providerAccountId?: string;
}

export interface CrmProviderSyncCredentials {
  get(provider: AgentProviderId): string | null;
  accountKey(provider: AgentProviderId, accountId: string): string | null;
}

function keyFor(
  credentials: CrmProviderSyncCredentials,
  provider: string,
  accountId: string | undefined,
): string | null {
  if (!isAgentProvider(provider)) return null;
  const id: AgentProviderId = provider;
  try {
    if (accountId && accountId !== "default") {
      const account = credentials.accountKey(id, accountId);
      if (account) return account;
    }
    return credentials.get(id);
  } catch {
    return null;
  }
}

function base(agent: CrmProviderSyncAgent): CrmBinderProviderSyncPayload {
  return {
    state: "unsupported",
    agentId: agent.id,
    agentName: agent.name,
    binderProvider: agent.provider,
    binderModel: agent.model,
  };
}

function synced(
  agent: CrmProviderSyncAgent,
  provider: string,
  model: string,
  apiKey: string | null,
  baseUrl = "",
): CrmBinderProviderSyncPayload {
  return {
    ...base(agent),
    state: "synced",
    provider,
    model,
    ...(baseUrl ? { baseUrl } : {}),
    ...(apiKey ? { apiKey } : {}),
  };
}

function blocked(
  agent: CrmProviderSyncAgent,
  state: CrmBinderProviderSyncState,
  provider: string,
  model: string,
  label: string,
  baseUrl = "",
): CrmBinderProviderSyncPayload {
  return {
    ...base(agent),
    state,
    provider,
    model,
    ...(baseUrl ? { baseUrl } : {}),
    label,
  };
}

function customEndpointPayload(
  agent: CrmProviderSyncAgent,
  customProviders: readonly CustomProviderConfig[],
): CrmBinderProviderSyncPayload | null {
  const separator = agent.model.indexOf("/");
  if (separator <= 0) return null;
  const endpointId = agent.model.slice(0, separator);
  const model = agent.model.slice(separator + 1);
  const endpoint = customProviders.find((row) => row.id === endpointId);
  if (!endpoint || !model) return null;
  if (endpoint.headers.length > 0)
    return blocked(
      agent,
      "unsupported",
      "custom",
      model,
      "Provider BINDER memakai header khusus yang belum didukung CRM Studio.",
      endpoint.baseUrl,
    );
  if (endpoint.format === "openai-responses")
    return blocked(
      agent,
      "unsupported",
      "custom",
      model,
      "Provider BINDER memakai OpenAI Responses yang belum didukung CRM Studio.",
      endpoint.baseUrl,
    );
  if (endpoint.format === "anthropic-messages")
    return synced(agent, "anthropic", model, endpoint.apiKey, endpoint.baseUrl);
  if (endpoint.authMode === "x-api-key")
    return blocked(
      agent,
      "unsupported",
      "custom",
      model,
      "Provider BINDER memakai x-api-key yang belum didukung CRM Studio.",
      endpoint.baseUrl,
    );
  return synced(agent, "custom", model, endpoint.authMode === "none" ? null : endpoint.apiKey, endpoint.baseUrl);
}

const OAUTH_LABEL =
  "Provider BINDER memakai login akun, API key tidak bisa disinkronkan. Pilih agen provider API key atau model lokal.";
const KEY_LABEL = "API key provider BINDER belum tersimpan.";

/** Maps one BINDER agent to the CRM Studio provider catalogue. */
export function mapBinderAgentProvider(
  agent: CrmProviderSyncAgent,
  credentials: CrmProviderSyncCredentials,
  customProviders: readonly CustomProviderConfig[] = [],
): CrmBinderProviderSyncPayload {
  const custom = customEndpointPayload(agent, customProviders);
  if (custom) return custom;

  const model = agent.model.trim();
  const key = (provider: string) => keyFor(credentials, provider, agent.providerAccountId);

  switch (agent.provider) {
    case "codex": {
      const apiKey = key("codex");
      return apiKey
        ? synced(agent, "openai", model, apiKey)
        : blocked(agent, "oauth_only", "openai", model, OAUTH_LABEL);
    }
    case "claude": {
      const apiKey = key("claude");
      return apiKey
        ? synced(agent, "anthropic", model, apiKey)
        : blocked(agent, "oauth_only", "anthropic", model, OAUTH_LABEL);
    }
    case "antigravity": {
      const apiKey = key("antigravity");
      return apiKey
        ? synced(agent, "gemini", model, apiKey)
        : blocked(agent, "oauth_only", "gemini", model, OAUTH_LABEL);
    }
    case "openrouter": {
      const apiKey = key("openrouter");
      return apiKey
        ? synced(agent, "openrouter", model, apiKey)
        : blocked(agent, "key_missing", "openrouter", model, KEY_LABEL);
    }
    case "opencode":
      return synced(agent, "opencode", model || "opencode/beam-free", null);
    case "deepseek": {
      const apiKey = key("deepseek");
      return apiKey
        ? synced(agent, "custom", model, apiKey, "https://api.deepseek.com/v1")
        : blocked(agent, "key_missing", "custom", model, KEY_LABEL, "https://api.deepseek.com/v1");
    }
    case "inception": {
      const apiKey = key("inception");
      return apiKey
        ? synced(agent, "custom", model, apiKey, "https://api.inceptionlabs.ai/v1")
        : blocked(agent, "key_missing", "custom", model, KEY_LABEL, "https://api.inceptionlabs.ai/v1");
    }
    case "mistral": {
      const apiKey = key("mistral");
      return apiKey
        ? synced(agent, "custom", model, apiKey, "https://api.mistral.ai/v1")
        : blocked(agent, "key_missing", "custom", model, KEY_LABEL, "https://api.mistral.ai/v1");
    }
    case "grok": {
      const apiKey = key("grok");
      return apiKey
        ? synced(agent, "custom", model, apiKey, "https://api.x.ai/v1")
        : blocked(agent, "oauth_only", "custom", model, OAUTH_LABEL, "https://api.x.ai/v1");
    }
    case "kimi": {
      const apiKey = key("kimi");
      return apiKey
        ? synced(agent, "custom", model, apiKey, "https://api.moonshot.ai/v1")
        : blocked(agent, "oauth_only", "custom", model, OAUTH_LABEL, "https://api.moonshot.ai/v1");
    }
    case "pi": {
      const separator = model.indexOf("/");
      if (separator <= 0)
        return blocked(agent, "unsupported", "custom", model, "Model Pi BINDER belum didukung CRM Studio.");
      const vendor = model.slice(0, separator);
      const rest = model.slice(separator + 1);
      const apiKey = key("pi") ?? key(vendor);
      const cloud = (provider: string, mappedModel: string, baseUrl = ""): CrmBinderProviderSyncPayload =>
        apiKey
          ? synced(agent, provider, mappedModel, apiKey, baseUrl)
          : blocked(agent, "oauth_only", provider, mappedModel, OAUTH_LABEL, baseUrl);
      switch (vendor) {
        case "anthropic":
          return cloud("anthropic", rest);
        case "openai":
          return cloud("openai", rest);
        case "google":
          return cloud("gemini", rest);
        case "openrouter":
          return cloud("openrouter", rest);
        case "opencode":
          return synced(agent, "opencode", model, null);
        case "ollama":
          return synced(agent, "ollama", rest, null);
        case "deepseek":
          return cloud("custom", rest, "https://api.deepseek.com/v1");
        case "mistral":
          return cloud("custom", rest, "https://api.mistral.ai/v1");
        case "xai":
          return cloud("custom", rest, "https://api.x.ai/v1");
        default:
          return blocked(agent, "unsupported", "custom", model, "Model Pi BINDER belum didukung CRM Studio.");
      }
    }
    default:
      return {
        ...base(agent),
        state: "unsupported",
        label: "Provider BINDER belum didukung CRM Studio. Pilih agen provider API key atau model lokal.",
      };
  }
}

/**
 * The selected agent is the first CRM-enabled, non-hidden agent in the
 * connection list. The built-in Workflow builder is a system agent for
 * workflow authoring, not the user's CRM agent: it is only selected when
 * no other enabled agent exists. Its name is shown in CRM Studio, so the
 * choice is never silent when several enabled agents use different
 * providers.
 */
export function selectCrmAgentRow(rows: readonly CrmStudioAgentRow[]): CrmStudioAgentRow | undefined {
  const enabled = rows.filter((row) => row.enabled && row.status !== "hidden");
  return enabled.find((row) => row.agentId !== "openbot-workflow-builder") ?? enabled[0];
}
export function binderProviderSyncPayload(
  rows: readonly CrmStudioAgentRow[],
  agents: readonly CrmProviderSyncAgent[],
  credentials: CrmProviderSyncCredentials,
  customProviders: readonly CustomProviderConfig[] = [],
): CrmBinderProviderSyncPayload {
  const selectedRow = selectCrmAgentRow(rows);
  if (!selectedRow)
    return {
      state: "inactive",
      agentId: "",
      agentName: "",
      binderProvider: "",
      binderModel: "",
      label: "Tidak ada agen BINDER aktif untuk CRM Studio.",
    };
  const agent = agents.find((row) => row.id === selectedRow.agentId) ?? {
    id: selectedRow.agentId,
    name: selectedRow.name,
    provider: selectedRow.provider,
    model: selectedRow.model,
  };
  return mapBinderAgentProvider(agent, credentials, customProviders);
}
