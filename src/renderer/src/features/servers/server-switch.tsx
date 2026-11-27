import type { DynamicIslandAction } from "@openbot/contracts/ipc";
import { createSignal } from "solid-js";
import { createSimpleContext } from "../../simple-context";

/**
 * The handful of things that describe a *transition* between two server scopes,
 * and therefore cannot live in either of them.
 *
 * Everything per-server hangs under a subtree keyed by the active server id, so
 * it is created and disposed by the switch. That leaves three values with the
 * opposite lifetime - they are written by the scope being left and read by the
 * scope being entered - and this is where they live:
 *
 * - `browserVisibilitySuspended` hides the native browser view for the length of
 *   a switch. It used to sit in `browser-tabs.tsx`, where it happened to survive
 *   because nothing was ever torn down; under a keyed scope it would be cleared
 *   by the very unmount it exists to cover.
 * - `pendingAgentSelection` carries "select this agent once you are on that
 *   server" across the remount, for an agent opened from the marketplace.
 *   `serverId` names the server the agent belongs to: the scope of another
 *   server leaves the selection for the scope the switch lands in, so a scope
 *   never selects an agent of a server it does not serve. `markSession` says
 *   whether the choice is the user's own: a CEO override (from the Companies
 *   page) opens the CEO without marking the session, so the
 *   CEO stays the default on the next entry too (B3, D11). The Contract sets
 *   no override (B7fix): after Contract the dashboard opens.
 * - `pendingChannelSelection` does the same for a channel opened from a notification.
 * - `pendingThreadSelection` does the same for the conversation thread of a notification, so that a
 *   side thread's notification opens that thread's tab.
 * - `pendingIslandAction` does the same for a Dynamic Island action, which
 *   arrives for *any* server and so may have to switch before it can act. The
 *   whole action is republished rather than a fragment of it, so the scope that
 *   lands runs the identical handler with its own domains.
 * - `previousServerId` is the server a switch left, so the provider step of a
 *   new server can go back to it.
 * - `sessionAgentServers` is the set of servers whose agent the user picked in
 *   this session (B3, D11). It lives here, above the scope, because the choice
 *   must survive a switch but not a restart: localStorage cannot tell a choice
 *   made now from one made in an earlier session, and every `setActiveAgentId`
 *   writes localStorage at once.
 *
 * Deliberately dependency-free, so it can be mounted anywhere above the scope.
 */
/**
 * The Dynamic Island actions that name a server, and so may have to wait for one
 * to be mounted. The three that do not - opening the app, answering a prompt and
 * responding to an approval - resolve against the coordinator wherever the user
 * happens to be, so they are never handed across a switch.
 */
type ServerScopedIslandAction = Extract<DynamicIslandAction, { serverId: string }>;

const ServerSwitch = createSimpleContext({
  name: "Server switch",
  init: () => {
    const [browserVisibilitySuspended, setBrowserVisibilitySuspended] = createSignal(false);
    const [pendingAgentSelection, setPendingAgentSelection] = createSignal<{
      agentId: string;
      /** The server the agent belongs to: only its scope consumes the selection. */
      serverId: string;
      /** Whether opening this agent marks the user's session choice (D11). */
      markSession: boolean;
    } | null>(null);
    const [sessionAgentServers, setSessionAgentServers] = createSignal<ReadonlySet<string>>(new Set());
    /** Marks that the user picked an agent on `serverId` in this session (B3, D11). */
    function markSessionAgent(serverId: string): void {
      setSessionAgentServers((current) => (current.has(serverId) ? current : new Set(current).add(serverId)));
    }
    /** Whether the user picked an agent on `serverId` in this session (B3, D11). */
    function sessionAgentChosen(serverId: string): boolean {
      return sessionAgentServers().has(serverId);
    }
    const [pendingChannelSelection, setPendingChannelSelection] = createSignal<string | null>(null);
    const [pendingThreadSelection, setPendingThreadSelection] = createSignal<{
      agentId: string;
      threadId: string;
    } | null>(null);
    const [pendingIslandAction, setPendingIslandAction] = createSignal<ServerScopedIslandAction | null>(null);
    const [previousServerId, setPreviousServerId] = createSignal<string | null>(null);
    return {
      browserVisibilitySuspended,
      setBrowserVisibilitySuspended,
      pendingAgentSelection,
      setPendingAgentSelection,
      markSessionAgent,
      sessionAgentChosen,
      pendingChannelSelection,
      setPendingChannelSelection,
      pendingThreadSelection,
      setPendingThreadSelection,
      pendingIslandAction,
      setPendingIslandAction,
      previousServerId,
      setPreviousServerId,
    };
  },
});

export const ServerSwitchProvider = ServerSwitch.provider;
export const useServerSwitch = ServerSwitch.use;
