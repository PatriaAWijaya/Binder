// Narrow DOM proof for the MCP plugins panel. Behavior assertions only.

import { cleanup, render, screen } from "@solidjs/testing-library";
import { expect, it } from "vitest";
import { CrmMcpPluginsPanel } from "./CrmMcpPluginsPanel";
import {
  ACTIVE_PLUGINS,
  createFakeMcpPluginsPort,
  INACTIVE_PLUGINS,
  mcpPluginsFixtureText,
} from "./mcp-plugins-fixtures";

async function scenario(body: () => Promise<void>): Promise<void> {
  try {
    await body();
  } finally {
    cleanup();
  }
}

const text = mcpPluginsFixtureText;

it("inactive plugins show the honest state and no ready tools", () =>
  scenario(async () => {
    render(() => (
      <CrmMcpPluginsPanel
        port={createFakeMcpPluginsPort(INACTIVE_PLUGINS)}
        text={text}
        initialStatus={INACTIVE_PLUGINS}
      />
    ));
    expect(await screen.findByText(text.title)).toBeTruthy();
    expect(screen.getAllByText(text.stateLabel.inactive)).toHaveLength(6);
    expect(await screen.findByText(text.totalTools(0))).toBeTruthy();
  }));

it("active plugins show each tool count and 39 ready tools", () =>
  scenario(async () => {
    render(() => <CrmMcpPluginsPanel port={createFakeMcpPluginsPort()} text={text} initialStatus={ACTIVE_PLUGINS} />);
    expect(screen.getAllByText(text.stateLabel.active)).toHaveLength(6);
    expect(await screen.findByText("23")).toBeTruthy();
    expect(await screen.findByText(text.totalTools(39))).toBeTruthy();
    for (const label of Object.values(text.pluginLabel)) {
      expect(await screen.findByText(label)).toBeTruthy();
    }
  }));

it("failed plugins show the plain reason", () =>
  scenario(async () => {
    const failed = {
      plugins: ACTIVE_PLUGINS.plugins.map((plugin) => ({
        ...plugin,
        state: "failed" as const,
        reason: "component-missing" as const,
      })),
      totalTools: 0,
    };
    render(() => <CrmMcpPluginsPanel port={createFakeMcpPluginsPort(failed)} text={text} initialStatus={failed} />);
    expect(screen.getAllByText(text.stateLabel.failed)).toHaveLength(6);
    expect(screen.getAllByText(text.reasonLabel["component-missing"])).toHaveLength(6);
  }));
