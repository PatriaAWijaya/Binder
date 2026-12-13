import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { activationFixtureText, createFakeActivationPort } from "../src/features/crm/activation/activation-fixtures";
import type { ActivationState } from "../src/features/crm/activation/activation-machine";
import { CrmActivationPanel } from "../src/features/crm/activation/CrmActivationPanel";

const meta = {
  title: "CRM/Activation",
  component: CrmActivationPanel,
  parameters: { layout: "padded" },
} satisfies Meta<typeof CrmActivationPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

function storyFor(state: ActivationState): Story {
  return {
    render: () => (
      <CrmActivationPanel
        port={createFakeActivationPort({ status: state })}
        text={activationFixtureText}
        initialState={state}
      />
    ),
  };
}

export const Inactive: Story = storyFor({ status: "inactive", reason: null });
export const Starting: Story = storyFor({ status: "starting", reason: null });
export const Active: Story = storyFor({ status: "active", reason: null });
export const Failed: Story = storyFor({ status: "failed", reason: "license-expired" });
