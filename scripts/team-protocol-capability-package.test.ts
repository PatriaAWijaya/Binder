import { readFileSync } from "node:fs";
import { IncomingMessage } from "node:http";
import { Socket } from "node:net";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { TEAM_PROTOCOL_CAPABILITY_LIMITS } from "../packages/contracts/src/team-protocol/capability-limits";
import {
  decodeTeamProtocolSupportExpanded,
  encodeTeamCapabilitiesV10,
  expandTeamCapabilitiesV10,
  TEAM_PROTOCOL_V10_BASELINE_CAPABILITIES,
  TEAM_WEBRTC_CLIENT_PROTOCOL,
  teamCapabilitiesForProtocol,
  teamCapabilityHeaders,
  teamCapabilityLists,
} from "../packages/contracts/src/team-protocol/current";
import { highestCommonTeamProtocol } from "../packages/contracts/src/team-protocol/v1";
import { decodeTeamProtocolSupportV9, teamProtocolSupportV9WireForm } from "../packages/contracts/src/team-protocol/v9";
import { requestCapabilities } from "../src/main/team-api/request-helpers";

// The protocol package of 13 Dec 2026: the six BINDER capabilities move from
// protocol 9 to protocol 10, and the desktop host, the local client, and the
// WebRTC client raise their maximum to 10. A protocol 9 peer still connects
// and works without the six features. Two new builds negotiate protocol 10
// and see all six. These checks prove the lists and the expansion both ways.
const SIX = [
  "company-v1",
  "company-contract-v1",
  "company-decide-model-v1",
  "agent-runs",
  "agent-profile-create-v1",
  "custom-provider-edit-v2",
] as const;

function request(headers: Record<string, string>): IncomingMessage {
  const message = new IncomingMessage(new Socket());
  message.headers = headers;
  return message;
}

describe("protocol capability package", () => {
  it("keeps the protocol 9 list inside the released 256 limit", () => {
    const v9 = teamCapabilitiesForProtocol(9);
    expect(v9).toHaveLength(256);
    expect(TEAM_PROTOCOL_CAPABILITY_LIMITS[9]).toBe(256);
    for (const capability of SIX) expect(v9).not.toContain(capability);
    const wire = teamProtocolSupportV9WireForm({
      appVersion: "0.1.5",
      protocol: { minimum: 1, maximum: 10 },
      capabilities: [...v9],
    });
    expect(wire.capabilities).toHaveLength(254);
    expect(decodeTeamProtocolSupportV9(wire).capabilities).toHaveLength(256);
  });

  it("matches the released v10 baseline fixture exactly", () => {
    const fixtureText = readFileSync(
      join(
        resolve(import.meta.dirname, ".."),
        "packages/contracts/src/team-protocol/fixtures/v10/baseline-capabilities.json",
      ),
      "utf8",
    );
    const fixture = [...fixtureText.matchAll(/"([a-z][a-z0-9-]*)"/gu)].map((match) => match[1]);
    expect(new Set(TEAM_PROTOCOL_V10_BASELINE_CAPABILITIES)).toEqual(new Set(fixture));
  });

  it("shows all six capabilities at protocol 10 within both list limits", () => {
    const v10 = teamCapabilitiesForProtocol(10);
    for (const capability of SIX) expect(v10).toContain(capability);
    const lists = encodeTeamCapabilitiesV10(v10);
    expect(lists.capabilities.length).toBeLessThanOrEqual(TEAM_PROTOCOL_CAPABILITY_LIMITS[10]);
    expect(lists.absent.length).toBeLessThanOrEqual(TEAM_PROTOCOL_CAPABILITY_LIMITS[9]);
    for (const capability of SIX) expect(lists.capabilities).toContain(capability);
    expect(new Set(expandTeamCapabilitiesV10(lists))).toEqual(new Set(v10));
    const support = decodeTeamProtocolSupportExpanded({
      appVersion: "0.1.5",
      protocol: { minimum: 1, maximum: 10 },
      capabilities: lists.capabilities,
      absent: lists.absent,
    });
    expect(new Set(support.capabilities)).toEqual(new Set(v10));
  });

  it("negotiates 9 with an old peer and 10 with a new peer", () => {
    expect(TEAM_WEBRTC_CLIENT_PROTOCOL.maximum).toBe(10);
    expect(highestCommonTeamProtocol(TEAM_WEBRTC_CLIENT_PROTOCOL, { minimum: 1, maximum: 9 })).toBe(9);
    expect(highestCommonTeamProtocol(TEAM_WEBRTC_CLIENT_PROTOCOL, { minimum: 1, maximum: 10 })).toBe(10);
  });

  it("expands a protocol 10 request header pair on the host", () => {
    const headers = teamCapabilityHeaders(10, teamCapabilitiesForProtocol(10));
    const capabilities = requestCapabilities(
      request({
        "binder-protocol-version": "10",
        ...Object.fromEntries(Object.entries(headers).map(([name, value]) => [name.toLowerCase(), value])),
      }),
    );
    for (const capability of SIX) expect(capabilities.has(capability)).toBe(true);
    expect(capabilities.size).toBe(teamCapabilitiesForProtocol(10).length);
  });

  it("reads a protocol 9 request without the six capabilities", () => {
    const capabilities = requestCapabilities(
      request({
        "binder-protocol-version": "9",
        "binder-capabilities": teamCapabilitiesForProtocol(9).join(","),
      }),
    );
    expect(capabilities.size).toBe(256);
    for (const capability of SIX) expect(capabilities.has(capability)).toBe(false);
  });

  it("refuses an over-limit protocol 9 list as no capabilities", () => {
    const capabilities = requestCapabilities(
      request({
        "binder-protocol-version": "9",
        "binder-capabilities": [...teamCapabilitiesForProtocol(9), ...SIX].join(","),
      }),
    );
    expect(capabilities.size).toBe(0);
  });

  it("does not grant the baseline to a marker-less protocol 10 request", () => {
    const capabilities = requestCapabilities(
      request({
        "binder-protocol-version": "10",
        "binder-capabilities": "company-v1",
      }),
    );
    expect([...capabilities]).toEqual(["company-v1"]);
  });

  it("keeps WebRTC frame lists inside the released limit both ways", () => {
    const lists10 = teamCapabilityLists(10, teamCapabilitiesForProtocol(10));
    expect(lists10.capabilities.length).toBeLessThanOrEqual(256);
    expect((lists10.absent ?? []).length).toBeLessThanOrEqual(256);
    const lists9 = teamCapabilityLists(9, teamCapabilitiesForProtocol(9));
    expect(lists9.capabilities).toHaveLength(256);
    expect(lists9.absent).toBeUndefined();
  });
});
