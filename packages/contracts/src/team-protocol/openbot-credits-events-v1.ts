import { isDynamicRecord } from "../runtime-values";

export const OPENBOT_CREDITS_EVENTS_CAPABILITY = "openbot-credits-events-v1";

export type BINDERCreditsEvent = { type: "openbot-credits-changed" };

/** Released name; the wire value is unchanged. */
export type OpenBotCreditsEvent = BINDERCreditsEvent;

export function openBotCreditsEvent(value: unknown): BINDERCreditsEvent | null {
  if (!isDynamicRecord(value) || value.type !== "openbot-credits-changed") return null;
  return { type: "openbot-credits-changed" };
}
