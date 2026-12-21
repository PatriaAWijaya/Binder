import { describe, expect, it } from "vitest";
import { selectCrmAgentRow } from "./crm-provider-sync";

const row = (agentId: string, enabled = true, status: "idle" | "working" | "hidden" = "idle") => ({
  agentId,
  name: agentId,
  provider: "muse",
  model: "muse-spark-1.3",
  status,
  enabled,
});

describe("selectCrmAgentRow", () => {
  it("skips the built-in Workflow builder when another agent is enabled", () => {
    expect(selectCrmAgentRow([row("openbot-workflow-builder"), row("edison")])?.agentId).toBe("edison");
  });

  it("falls back to the Workflow builder when it is the only enabled agent", () => {
    expect(selectCrmAgentRow([row("openbot-workflow-builder")])?.agentId).toBe("openbot-workflow-builder");
  });

  it("ignores disabled and hidden agents", () => {
    expect(selectCrmAgentRow([row("edison", false), row("sinta", true, "hidden"), row("bima")])?.agentId).toBe("bima");
    expect(selectCrmAgentRow([row("edison", false)])).toBeUndefined();
  });
});
