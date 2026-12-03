// Protocol 9: the protocol 8 wire, with capability lists of up to 256 names. Protocols 7 and 8 read at
// most 128 capabilities, and the current list has more. A host sends more than 128 only to a peer that
// says it reads them: a request with protocol 9, or a WebRTC request with
// `TEAM_LONG_CAPABILITY_LISTS_CAPABILITY`. A capability that only protocol 9 peers get is in
// `TEAM_PROTOCOL_V9_ONLY_CAPABILITIES` (`current.ts`), so the lists of older peers stay as they were.
// Routes, bodies and events are the protocol 8 ones; protocol 8 and older do not change.
import { isDynamicRecord } from "../runtime-values";
import { TEAM_PROTOCOL_CAPABILITY_LIMITS } from "./capability-limits";
import { decodeTeamProtocolSupportProviderAware, type TeamProtocolSupportProviderAware } from "./provider-aware-codec";
import { TEAM_PROTOCOL_V8_CAPABILITIES } from "./v8";

export const TEAM_PROTOCOL_V9 = 9 as const;
/** The most capabilities that a protocol 9 peer reads in one list. */
export const TEAM_PROTOCOL_V9_CAPABILITY_LIMIT = TEAM_PROTOCOL_CAPABILITY_LIMITS[TEAM_PROTOCOL_V9];
/**
 * A peer that reads capability lists of up to 256 names. It marks a protocol 9 peer where no protocol
 * header is sent, as on WebRTC. The bootstrap list has it, so the first compatibility read of a
 * protocol 9 host already gives the full list.
 */
export const TEAM_LONG_CAPABILITY_LISTS_CAPABILITY = "long-capability-lists-v1";
export const TEAM_PROTOCOL_V9_CAPABILITIES = [
  ...TEAM_PROTOCOL_V8_CAPABILITIES,
  TEAM_LONG_CAPABILITY_LISTS_CAPABILITY,
] as const;
export type TeamProtocolV9Capability = (typeof TEAM_PROTOCOL_V9_CAPABILITIES)[number];
export type TeamProtocolSupportV9 = TeamProtocolSupportProviderAware;

/**
 * Capabilities a protocol 9 peer has without them being listed: protocol 9 implies
 * `agent-activity`, the turn-progress event stream, and `agent-profile-generation`, the
 * agent profile generate and save routes. Every release in the support window sends both and
 * serves them (they arrived 2026-09-03 and 2026-09-07, before the window), each host gates
 * them on the capabilities a client sends rather than on its own advertised list, and no
 * client gates anything on seeing either advertised — so a protocol 9 host leaves them out
 * and a protocol 9 reader puts them back. The strings are the same as
 * `TEAM_AGENT_ACTIVITY_CAPABILITY` and the `"agent-profile-generation"` literal in
 * `current.ts`; this file cannot import `current.ts`, which imports this file.
 */
export const TEAM_PROTOCOL_V9_IMPLIED_CAPABILITIES: ReadonlySet<string> = new Set([
  "agent-activity",
  "agent-profile-generation",
]);

/**
 * A compatibility response from any host, read as a protocol 9 peer: up to 256 capabilities on
 * the wire, with the capabilities protocol 9 implies restored. A peer of protocol 9 or newer has
 * each implied capability, so a host that leaves one out still reads as having it.
 *
 * Idempotent: the same value decodes twice to the same view. The input is stripped of the
 * implied capabilities before the wire limit is checked, then they are restored, so decoding
 * an already-decoded view (257 names: 255 on the wire plus 2 implied) passes the same check
 * the wire body passed. That matters because `requestJson` decodes a compatibility response
 * twice — once through the codec, once through the caller-supplied decoder — and the second
 * decode used to reject the restored view. A value that claims an older protocol is not
 * stripped: older peers list every capability they have, implied names included. Non-string
 * entries are left in place so the limit check still rejects a malformed list instead of
 * silently dropping it. A host that lists 258 names on the wire (256 other capabilities
 * plus the 2 implied) decodes to 258 in memory; the wire form
 * (`teamProtocolSupportV9WireForm`) strips them back out before anything is sent.
 */
export function decodeTeamProtocolSupportV9(value: unknown): TeamProtocolSupportV9 {
  let wireValue = value;
  if (isDynamicRecord(value)) {
    const protocol = value.protocol;
    if (
      isDynamicRecord(protocol) &&
      typeof protocol.maximum === "number" &&
      protocol.maximum >= TEAM_PROTOCOL_V9 &&
      Array.isArray(value.capabilities)
    ) {
      wireValue = {
        ...value,
        capabilities: value.capabilities.filter(
          (capability) => typeof capability !== "string" || !TEAM_PROTOCOL_V9_IMPLIED_CAPABILITIES.has(capability),
        ),
      };
    }
  }
  const decoded = decodeTeamProtocolSupportProviderAware(wireValue, TEAM_PROTOCOL_V9_CAPABILITY_LIMIT);
  if (decoded.protocol.maximum < TEAM_PROTOCOL_V9) return decoded;
  const missing = [...TEAM_PROTOCOL_V9_IMPLIED_CAPABILITIES].filter(
    (capability) => !decoded.capabilities.includes(capability),
  );
  if (missing.length === 0) return decoded;
  return { ...decoded, capabilities: [...decoded.capabilities, ...missing] };
}

/**
 * The wire form of a protocol 9 compatibility response: the decoded view without the
 * capabilities protocol 9 implies. An encoder must write this form — the decoded view can hold
 * 258 names, two more than the wire limit, and a peer that reads the wire form restores the
 * implied ones itself.
 */
export function teamProtocolSupportV9WireForm(support: TeamProtocolSupportV9): TeamProtocolSupportV9 {
  if (support.protocol.maximum < TEAM_PROTOCOL_V9) return support;
  return {
    ...support,
    capabilities: support.capabilities.filter((capability) => !TEAM_PROTOCOL_V9_IMPLIED_CAPABILITIES.has(capability)),
  };
}
