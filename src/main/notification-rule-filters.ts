import {
  type AgentEvent,
  MUTE_EXEMPT_NOTIFICATION_KINDS,
  NEEDS_ME_NOTIFICATION_KINDS,
  NOTIFICATION_AWAY_SECONDS,
  NOTIFICATION_KINDS,
  type NotificationDevice,
  type NotificationKind,
  type NotificationRules,
} from "@openbot/contracts/ipc";

export const LONGEST_AWAY_MS = Math.max(...NOTIFICATION_AWAY_SECONDS) * 1_000;

function notificationRulesAllowAnything(
  rules: NotificationRules,
  agentId: string | null,
  device: NotificationDevice,
  now: number,
): boolean {
  return NOTIFICATION_KINDS.some((kind) => notificationAllowed(rules, { kind, agentId, channelId: null }, device, now));
}

export function notificationRulesQuietAgents(
  rules: NotificationRules,
  agentIds: Iterable<string>,
  device: NotificationDevice,
  now: number,
): Set<string> {
  const quiet = new Set<string>();
  for (const agentId of agentIds) {
    if (!notificationRulesAllowAnything(rules, agentId, device, now)) quiet.add(agentId);
  }
  return quiet;
}

export function notificationRulesAwayAfterMs(rules: NotificationRules): number | null {
  return rules.defaults.phoneOnlyWhenAway ? rules.defaults.awayAfterSeconds * 1_000 : null;
}

export interface NotificationTarget {
  kind: NotificationKind;
  agentId: string | null;
  channelId: string | null;
}

export function notificationAllowed(
  rules: NotificationRules,
  target: NotificationTarget,
  device: NotificationDevice,
  now: number,
  userHidden = false,
): boolean {
  if (userHidden && !MUTE_EXEMPT_NOTIFICATION_KINDS.includes(target.kind)) return false;
  const exception =
    rules.exceptions.find((entry) => entry.scope === "agent" && entry.id === target.agentId) ??
    rules.exceptions.find((entry) => entry.scope === "channel" && entry.id === target.channelId) ??
    rules.exceptions.find((entry) => entry.scope === "server");
  if (!exception) return rules.defaults.kinds.includes(target.kind);
  if (!exception.devices[device]) return false;
  if (exception.mute && (exception.mute.until === null || exception.mute.until > now))
    return MUTE_EXEMPT_NOTIFICATION_KINDS.includes(target.kind);
  if (exception.level === "all") return true;
  if (exception.level === "nothing") return false;
  if (exception.level === "needs-me") return NEEDS_ME_NOTIFICATION_KINDS.includes(target.kind);
  if (exception.level === "custom") return exception.kinds.includes(target.kind);
  return rules.defaults.kinds.includes(target.kind);
}

export function notificationRulesAllow(
  rules: NotificationRules,
  target: NotificationTarget,
  device: NotificationDevice,
  now: number,
  userHidden = false,
): boolean {
  return notificationAllowed(rules, target, device, now, userHidden);
}

export function notificationRulesAllowMutableKind(
  rules: NotificationRules,
  agentId: string | null,
  device: NotificationDevice,
  now: number,
): boolean {
  return NOTIFICATION_KINDS.some(
    (kind) =>
      !MUTE_EXEMPT_NOTIFICATION_KINDS.includes(kind) &&
      notificationAllowed(rules, { kind, agentId, channelId: null }, device, now),
  );
}

export function notificationKindForAgentEvent(event: AgentEvent): NotificationKind | null {
  switch (event.type) {
    case "approval":
      return "approval";
    case "prompt":
      return "input";
    case "browser-takeover-requested":
      return "browser";
    case "error":
    case "subagent-failed":
      return "failed";
    case "turn-completed":
      return event.status === "failed" ? "failed" : "reply";
    case "thread-turn-completed":
      return event.turn.status === "failed" ? "failed" : "reply";
    default:
      return null;
  }
}
