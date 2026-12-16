import type { AgentSummary, AgentVoices } from "@openbot/contracts/ipc";

export function agentVoicesOf(_agents: readonly AgentSummary[]): AgentVoices {
  return { agents: [] };
}

export function visibleAgentVoices(voices: AgentVoices, hiddenAgentIds: ReadonlySet<string>): AgentVoices {
  return { agents: voices.agents.filter((entry) => !hiddenAgentIds.has(entry.agentId)) };
}
