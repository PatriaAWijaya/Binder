import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { CrmLicencePanel } from "../src/features/crm/licence/CrmLicencePanel";
import {
  ACTIVE,
  createFakeLicencePort,
  EXPIRED,
  INVALID,
  licenceFixtureText,
  NONE,
  OWNER,
} from "../src/features/crm/licence/licence-fixtures";
import type { CrmLicenceStatus } from "../src/features/crm/licence/licence-port";

const meta = {
  title: "CRM/Licence",
  component: CrmLicencePanel,
  parameters: { layout: "padded" },
} satisfies Meta<typeof CrmLicencePanel>;

export default meta;
type Story = StoryObj<typeof meta>;

function storyFor(status: CrmLicenceStatus): Story {
  return {
    render: () => (
      <CrmLicencePanel port={createFakeLicencePort({ status })} text={licenceFixtureText} initialStatus={status} />
    ),
  };
}

export const Owner: Story = storyFor(OWNER);
export const None: Story = storyFor(NONE);
export const Active: Story = storyFor(ACTIVE);
export const Expired: Story = storyFor(EXPIRED);
export const Invalid: Story = storyFor(INVALID);
