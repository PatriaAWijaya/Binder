import { hmac } from "@noble/hashes/hmac.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { utf8ToBytes } from "@noble/hashes/utils.js";
import { isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import { LIVE_ACTIVITY_SECRET_BYTES, openLiveActivity, sealLiveActivity } from "./live-activity-seal";

/**
 * The host sends an iOS notification through the BINDER relay and Apple, so it seals the agent name
 * and the text with keys that only the phone and the host know. The Notification Service Extension
 * of the app opens it before iOS shows it (`NotificationService.swift` in the mobile app plugins).
 *
 * The seal is the Live Activity seal with keys of their own, made from the same host secret, so a
 * sealed notification does not open as a Live Activity update or the reverse.
 */
export interface PushNotificationKeys {
  seal: Uint8Array;
  tag: Uint8Array;
}

export type PushNotificationKind = "reply" | "failed" | "input" | "approval" | "browser" | "sign-in" | "workflow";

/** What the extension shows, and what the app opens when the user taps the notification. */
export interface PushNotificationContent {
  serverId: string;
  agentId: string;
  threadId: string | null;
  kind: PushNotificationKind;
  title: string;
  body: string;
  messageId?: string;
  createdAt?: string;
  previewText?: string;
  previewTruncated?: boolean;
}

export function pushNotificationKeys(secret: Uint8Array): PushNotificationKeys {
  if (secret.length !== LIVE_ACTIVITY_SECRET_BYTES) throw new Error("The notification secret has a wrong size.");
  const derive = (label: string) => hmac(sha256, secret, utf8ToBytes(`openbot push notification ${label}`));
  return { seal: derive("seal"), tag: derive("tag") };
}

/** Seals `content` for the extension. Use a new random `nonce` for each seal. */
export function sealPushNotification(
  content: PushNotificationContent,
  keys: PushNotificationKeys,
  nonce: Uint8Array,
): string {
  return sealLiveActivity(JSON.stringify(content), keys, nonce);
}

const PUSH_NOTIFICATION_KINDS: readonly PushNotificationKind[] = [
  "reply",
  "failed",
  "input",
  "approval",
  "browser",
  "sign-in",
  "workflow",
];

function isPushNotificationKind(value: unknown): value is PushNotificationKind {
  return isString(value) && PUSH_NOTIFICATION_KINDS.some((kind) => kind === value);
}

export function openPushNotification(
  sealed: string,
  expectedServerId: string,
  keys: PushNotificationKeys,
): PushNotificationContent | null {
  const plain = openLiveActivity(sealed, keys);
  if (plain === null) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(plain);
  } catch {
    return null;
  }
  if (!isDynamicRecord(parsed)) return null;
  if (parsed.serverId !== expectedServerId) return null;
  if (!isString(parsed.agentId) || !isString(parsed.title) || !isString(parsed.body)) return null;
  if (!isPushNotificationKind(parsed.kind)) return null;
  if (parsed.threadId !== null && parsed.threadId !== undefined && !isString(parsed.threadId)) return null;
  const content: PushNotificationContent = {
    serverId: expectedServerId,
    agentId: parsed.agentId,
    threadId: isString(parsed.threadId) ? parsed.threadId : null,
    kind: parsed.kind,
    title: parsed.title,
    body: parsed.body,
  };
  if (isString(parsed.messageId) && parsed.messageId) content.messageId = parsed.messageId;
  if (isString(parsed.createdAt) && parsed.createdAt) content.createdAt = parsed.createdAt;
  if (isString(parsed.previewText) && parsed.previewText) content.previewText = parsed.previewText;
  if (parsed.previewTruncated === true) content.previewTruncated = true;
  return content;
}
