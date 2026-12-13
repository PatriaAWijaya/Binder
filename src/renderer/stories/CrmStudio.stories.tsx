import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { CrmStudioPanel } from "../src/features/crm/studio/CrmStudioPanel";
import {
  ACTIVE_OVERVIEW,
  createFakeStudioPort,
  INACTIVE_OVERVIEW,
  studioFixtureText,
} from "../src/features/crm/studio/studio-fixtures";
import type { CrmStudioOverview } from "../src/features/crm/studio/studio-port";

const meta = {
  title: "CRM/Studio",
  component: CrmStudioPanel,
  parameters: { layout: "padded" },
} satisfies Meta<typeof CrmStudioPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

function storyFor(overview: CrmStudioOverview): Story {
  return {
    render: () => (
      <CrmStudioPanel port={createFakeStudioPort(overview)} text={studioFixtureText} initialOverview={overview} />
    ),
  };
}

export const Active: Story = storyFor(ACTIVE_OVERVIEW);
export const Inactive: Story = storyFor(INACTIVE_OVERVIEW);
export const Failed: Story = storyFor({ ...INACTIVE_OVERVIEW, state: "failed" });
