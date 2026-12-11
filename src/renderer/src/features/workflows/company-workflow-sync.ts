import type { CompanyOrg } from "@openbot/contracts/ipc";
import { sourceText as englishSourceText } from "@openbot/i18n/source";
import { createSignal } from "solid-js";
import { type CompanyWorkflowDeps, companyAgentNodeId, ensureCompanyWorkflow } from "./company-workflow";

export type { CompanyWorkflowDeps } from "./company-workflow";

/**
 * The background sync of the company workflow (W1, R5): the renderer subscribes to the
 * organisation events the service already emits (`company-changed`, `division-changed`) and
 * runs `ensureCompanyWorkflow` after each one, with a short debounce, even while the
 * Workflows page is closed. A sync that arrives while a sync runs is scheduled again
 * after the running one ends instead of being dropped, so a burst of events still
 * converges. A failed sync never fails the organisation event that caused
 * it; it writes a warning to the log and marks the server `failed`, so the Workflows page
 * can show the "sync pending" marker instead of failing silently (R5.4).
 *
 * One workflow per company (K1 option A): the T1 workflow that `ensureCompanyWorkflow`
 * finds or makes. No workflow is made while no CEO is contracted (R1.4): the setup writes
 * the CEO agent and its membership before the contract, so "an agent exists" is not
 * enough — the org must name a contracted CEO.
 */

/** Whether the company workflow of one server is in sync with its org. */
export type CompanyWorkflowSyncStatus = "unknown" | "ok" | "pending" | "failed";

/** The pause after an org event before the sync runs. */
const SYNC_DEBOUNCE_MS = 500;

/** How long after the last canvas edit the user still counts as editing (K8). */
export const COMPANY_WORKFLOW_EDITING_GRACE_MS = 2000;

interface ServerSyncState {
  status: CompanyWorkflowSyncStatus;
  /** True while a sync waits for the user to stop editing the canvas (K8). */
  deferred: boolean;
  /** The contracted CEO of the last sync that read the org, for the starting-point mark. */
  ceoAgentId: string | undefined;
}

const [syncState, setSyncState] = createSignal<Record<string, ServerSyncState>>({});

const stateOf = (serverId: string): ServerSyncState =>
  syncState()[serverId] ?? { status: "unknown", deferred: false, ceoAgentId: undefined };

const setState = (serverId: string, change: Partial<ServerSyncState>) =>
  setSyncState((states) => ({ ...states, [serverId]: { ...stateOf(serverId), ...change } }));

/** The sync status of one server, for the "sync pending" marker on the Workflows page. */
export const companyWorkflowSyncStatus = (serverId: string): CompanyWorkflowSyncStatus => stateOf(serverId).status;

/** True while a sync of one server waits for the user to stop editing (K8). */
export const companyWorkflowSyncDeferred = (serverId: string): boolean => stateOf(serverId).deferred;

/** The contracted CEO of one server, as the last sync read it. */
export const companyWorkflowCeoAgentId = (serverId: string): string | undefined => stateOf(serverId).ceoAgentId;

/** The node id of the contracted CEO of one server, for the starting-point mark (R1). */
export const companyWorkflowCeoNodeId = (serverId: string): string | undefined => {
  const ceoAgentId = stateOf(serverId).ceoAgentId;
  return ceoAgentId === undefined ? undefined : companyAgentNodeId(ceoAgentId);
};

/** The agent id of the contracted CEO of an org, or undefined while none is contracted. */
export function contractedCeoAgentId(org: CompanyOrg): string | undefined {
  return org.agents.find((agent) => agent.isContractedCeo && agent.status !== "terminated")?.agentId;
}

const timers = new Map<string, ReturnType<typeof setTimeout>>();
const editing = new Set<string>();
const running = new Set<string>();
/** The servers with a sync that arrived while a sync ran and still waits for its turn. */
const resyncRequested = new Set<string>();
/** The deps of the last schedule or run of each server, so an edit that ends can reschedule. */
const lastDeps = new Map<string, CompanyWorkflowDeps>();

/**
 * Runs one sync now: reads the org, skips when no CEO is contracted yet (R1.4), else
 * makes and syncs the company workflow. Answers true when the workflow is in sync or
 * there is nothing to sync; false when the sync failed.
 */
export async function runCompanyWorkflowSync(serverId: string, deps: CompanyWorkflowDeps): Promise<boolean> {
  lastDeps.set(serverId, deps);
  if (running.has(serverId)) {
    // A sync is already running: ask for one more run after it ends instead of
    // dropping this one, so a burst of org events still converges (W1 wart: the
    // guard used to drop the late sync with no reschedule).
    resyncRequested.add(serverId);
    return stateOf(serverId).status !== "failed";
  }
  running.add(serverId);
  try {
    const org = await deps.readOrg();
    const ceoAgentId = contractedCeoAgentId(org);
    if (ceoAgentId === undefined) {
      // No contracted CEO yet: no company workflow and no fake node (R1.4). A read that
      // fails because the company does not exist yet is the same nothing-to-sync.
      setState(serverId, { status: "ok", deferred: false, ceoAgentId: undefined });
      return true;
    }
    await ensureCompanyWorkflow(deps);
    setState(serverId, { status: "ok", deferred: false, ceoAgentId });
    return true;
  } catch (error) {
    // A missing company reads as "no company yet", not as a failed sync: the org read
    // refuses before any company exists, and there is nothing to sync then. The refusal
    // carries the English source text of its key, whatever the locale is.
    if (error instanceof Error && error.message.includes(englishSourceText("error.team.companyNoCompany"))) {
      setState(serverId, { status: "ok", deferred: false, ceoAgentId: undefined });
      return true;
    }
    // The renderer has no other log channel (the `@openbot/logging` logger writes to
    // process stdout/stderr, which the sandboxed renderer does not have), and R5.4
    // requires a warning in the log when a sync fails, next to the page marker.
    // biome-ignore lint/suspicious/noConsole: the design requires this warning (R5.4).
    console.warn(`Company workflow sync failed for server ${serverId}`, error);
    setState(serverId, { status: "failed", deferred: false });
    return false;
  } finally {
    running.delete(serverId);
    if (resyncRequested.has(serverId)) {
      // A sync arrived while this one ran: schedule it again (with the usual
      // debounce) instead of leaving the org change unsynced. The flag is
      // cleared before the schedule, so the new run does not loop by itself.
      resyncRequested.delete(serverId);
      const nextDeps = lastDeps.get(serverId);
      if (nextDeps !== undefined) scheduleCompanyWorkflowSync(serverId, nextDeps);
    }
  }
}

/**
 * Schedules a sync after the debounce. While the user edits the canvas of this server
 * the sync waits (K8) and the server reads `pending` until the edit ends.
 */
export function scheduleCompanyWorkflowSync(serverId: string, deps: CompanyWorkflowDeps): void {
  lastDeps.set(serverId, deps);
  clearTimeout(timers.get(serverId));
  if (editing.has(serverId)) {
    setState(serverId, { status: "pending", deferred: true });
    return;
  }
  setState(serverId, { status: "pending", deferred: false });
  timers.set(
    serverId,
    setTimeout(() => {
      timers.delete(serverId);
      void runCompanyWorkflowSync(serverId, deps);
    }, SYNC_DEBOUNCE_MS),
  );
}

/**
 * Marks whether the user edits the workflow canvas of one server (K8). When editing ends
 * and a sync waited, the sync runs now, with the deps of the last schedule or run.
 */
export function setCompanyWorkflowEditing(serverId: string, isEditing: boolean): void {
  if (isEditing) {
    editing.add(serverId);
    clearTimeout(timers.get(serverId));
    return;
  }
  if (!editing.has(serverId)) return;
  editing.delete(serverId);
  const deps = lastDeps.get(serverId);
  if (stateOf(serverId).deferred && deps !== undefined) scheduleCompanyWorkflowSync(serverId, deps);
}
