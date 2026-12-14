// @vitest-environment node
import { describe, expect, it } from "vitest";
import { optionalRouteCodec } from "../packages/contracts/src/team-protocol/optional-routes";
import { WHATSAPP_AGENT_CONNECTOR_ROUTES } from "../packages/contracts/src/team-protocol/whatsapp-agent-connector-v1";
import { WHATSAPP_CONNECTOR_ROUTES } from "../packages/contracts/src/team-protocol/whatsapp-connector-v1";
import { WHATSAPP_EVERY_MESSAGE_ROUTES } from "../packages/contracts/src/team-protocol/whatsapp-every-message-v1";
import { WHATSAPP_READ_ONLY_ROUTES } from "../packages/contracts/src/team-protocol/whatsapp-read-only-v1";
import { userErrorMessage } from "../packages/user-errors/src/index";

// The Marketplace WhatsApp status read failed with a raw protocol error because three
// WhatsApp codec maps were missing from the optional route registry. Every WhatsApp
// route the client can send must have a registered codec, and a raw protocol error
// must never reach the user.
describe("WhatsApp optional routes", () => {
  it("registers every WhatsApp connector route", () => {
    for (const routes of [
      WHATSAPP_CONNECTOR_ROUTES,
      WHATSAPP_READ_ONLY_ROUTES,
      WHATSAPP_EVERY_MESSAGE_ROUTES,
      WHATSAPP_AGENT_CONNECTOR_ROUTES,
    ]) {
      for (const path of Object.values(routes)) {
        expect(optionalRouteCodec(path), path).toBeDefined();
      }
    }
  });

  it("round trips the read-only and every-message list requests and responses", () => {
    const readOnly = optionalRouteCodec(WHATSAPP_READ_ONLY_ROUTES.list);
    expect(readOnly?.request({})).toEqual({});
    expect(readOnly?.response(200, { numbers: [{ workspaceId: "ws-1", readOnly: ["62812"] }] })).toEqual({
      numbers: [{ workspaceId: "ws-1", readOnly: ["62812"] }],
    });
    const everyMessage = optionalRouteCodec(WHATSAPP_EVERY_MESSAGE_ROUTES.list);
    expect(everyMessage?.request({})).toEqual({});
    expect(everyMessage?.response(200, { numbers: [{ workspaceId: "ws-1", everyMessage: ["group-1"] }] })).toEqual({
      numbers: [{ workspaceId: "ws-1", everyMessage: ["group-1"] }],
    });
  });

  it("never shows a raw protocol error to the user", () => {
    const fallback = "BINDER could not read the WhatsApp connection on this company.";
    expect(userErrorMessage(new Error("Invalid Team protocol v1 HTTP request."), fallback, "en")).toBe(fallback);
    expect(userErrorMessage(new Error("Invalid Team protocol v1 HTTP response."), fallback, "id")).toBe(fallback);
  });
});
