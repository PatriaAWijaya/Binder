import type { BINDERDesktopApi } from "@openbot/contracts/ipc";

/**
 * What the Usage audit page reaches in main: the runs, commentary and tasks of a server, its
 * analytics, its audit log, its company row and divisions, and the events that make a tab stale.
 * The company group is spread flat into `window.openbot.agent` (its path is "agent"), so its
 * methods are `agent.read` and friends, not `agent.company.read`.
 */
export interface UsageAuditPort {
  agent: Pick<
    BINDERDesktopApi["agent"],
    | "getHostAnalytics"
    | "listAgents"
    | "listRuns"
    | "listCommentary"
    | "listTasks"
    | "onScopedEvent"
    | "read"
    | "divisions"
    | "divisionMembers"
    | "listBudgetPolicies"
    | "saveBudgetPolicies"
  >;
  hostAdmin: Pick<BINDERDesktopApi["hostAdmin"], "getAuditLog">;
  servers: Pick<BINDERDesktopApi["servers"], "onEvent">;
}

/** Read on each call: tests and stories replace `window.openbot` per case. */
export function usageAuditPort(): UsageAuditPort {
  return window.openbot;
}
