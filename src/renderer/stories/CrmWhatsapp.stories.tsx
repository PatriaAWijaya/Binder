import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { CrmWhatsappPanel } from "../src/features/crm/whatsapp/CrmWhatsappPanel";
import {
  CONNECTED,
  createFakeWhatsappPort,
  DISCONNECTED,
  FAILED_SESSION,
  UNLINKED,
  WAITING,
  whatsappFixtureText,
} from "../src/features/crm/whatsapp/whatsapp-fixtures";
import type { CrmWhatsappLinkStatus } from "../src/features/crm/whatsapp/whatsapp-port";

const meta = {
  title: "CRM/WhatsApp Link",
  component: CrmWhatsappPanel,
  parameters: { layout: "padded" },
} satisfies Meta<typeof CrmWhatsappPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

function storyFor(status: CrmWhatsappLinkStatus): Story {
  return {
    render: () => (
      <CrmWhatsappPanel port={createFakeWhatsappPort({ status })} text={whatsappFixtureText} initialStatus={status} />
    ),
  };
}

export const Unlinked: Story = storyFor(UNLINKED);
export const WaitingScan: Story = storyFor(WAITING);
export const Connected: Story = storyFor(CONNECTED);
export const Disconnected: Story = storyFor(DISCONNECTED);
export const Failed: Story = storyFor(FAILED_SESSION);
