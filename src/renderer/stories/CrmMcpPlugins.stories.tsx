import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { CrmMcpPluginsPanel } from "../src/features/crm/mcp-plugins/CrmMcpPluginsPanel";
import {
  ACTIVE_PLUGINS,
  createFakeMcpPluginsPort,
  INACTIVE_PLUGINS,
  mcpPluginsFixtureText,
} from "../src/features/crm/mcp-plugins/mcp-plugins-fixtures";
import type { CrmMcpPluginsStatus } from "../src/features/crm/mcp-plugins/mcp-plugins-port";

const meta = {
  title: "CRM/MCP Plugins",
  component: CrmMcpPluginsPanel,
  parameters: { layout: "padded" },
} satisfies Meta<typeof CrmMcpPluginsPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

function storyFor(status: CrmMcpPluginsStatus): Story {
  return {
    render: () => (
      <CrmMcpPluginsPanel port={createFakeMcpPluginsPort(status)} text={mcpPluginsFixtureText} initialStatus={status} />
    ),
  };
}

export const Active: Story = storyFor(ACTIVE_PLUGINS);
export const Inactive: Story = storyFor(INACTIVE_PLUGINS);
export const Failed: Story = storyFor({
  plugins: ACTIVE_PLUGINS.plugins.map((plugin) => ({
    ...plugin,
    state: "failed" as const,
    reason: "component-missing" as const,
  })),
  totalTools: 0,
});
