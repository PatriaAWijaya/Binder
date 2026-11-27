import type { AgentImportResult } from "@openbot/contracts/ipc";
import { AgentImportSources } from "@openbot/ui/features/import/AgentImportSources";
import { AgentImportView } from "@openbot/ui/features/import/AgentImportView";
import type { JSX } from "@solidjs/web";
import { createSignal } from "solid-js";
import { fn } from "storybook/test";
import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { AGENT_IMPORT_PREVIEW, AGENT_IMPORT_SKILL, AGENT_IMPORT_WARNINGS } from "./agent-import-fixtures";
import { FILES_NOW } from "./files-fixtures";
import { STORY_AGENT_SUMMARIES } from "./fixtures";
import { ServerSettingsStory, serverSettingsArgs } from "./server-settings-story";

const meta = {
  title: "Settings/AgentImport",
  parameters: { layout: "fullscreen", a11y: { test: "error" } },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

type ViewArgs = Parameters<typeof AgentImportView>[0];

const viewArgs = (overrides: Partial<ViewArgs> = {}): ViewArgs => ({
  phase: "idle",
  now: FILES_NOW,
  setup: "agent",
  exportSkill: AGENT_IMPORT_SKILL,
  onSetupChange: fn(),
  onOpenExportAgent: fn(),
  onSaveExportSkill: fn(),
  onChoose: fn(),
  onImport: fn(),
  onCancel: fn(),
  onDone: fn(),
  onOpenAgent: fn(),
  ...overrides,
});

const RESULT: AgentImportResult = {
  agents: STORY_AGENT_SUMMARIES.slice(0, 2),
  skipped: [],
  channels: [{ id: "channel-pipeline", name: "Pipeline review" }],
  skippedChannels: [],
  warnings: [],
};

function Stage(props: { args?: ViewArgs; narrow?: boolean; children?: JSX.Element }) {
  return (
    <main class="files-story-stage">
      <div class="files-story-page" data-narrow={props.narrow ? "true" : undefined}>
        {props.args ? <AgentImportView {...props.args} /> : props.children}
      </div>
    </main>
  );
}

export const Intro: Story = {
  name: "Import: Steps",
  render: () => <Stage args={viewArgs()} />,
};

export const SetUpYourself: Story = {
  name: "Import: Set up the skill yourself",
  render: () => {
    const [setup, setSetup] = createSignal<ViewArgs["setup"]>("agent");
    return <Stage args={viewArgs({ setup: setup(), onSetupChange: setSetup })} />;
  },
};

export const Reading: Story = {
  name: "Import: Reading the export",
  render: () => <Stage args={viewArgs({ phase: "reading" })} />,
};

export const OpenFailed: Story = {
  name: "Import: Export could not be opened",
  render: () => (
    <Stage
      args={viewArgs({
        error: "The export contains an unsafe file: agents/research/files/.env",
      })}
    />
  ),
};

export const Review: Story = {
  name: "Import: Review",
  render: () => <Stage args={viewArgs({ phase: "review", preview: AGENT_IMPORT_PREVIEW })} />,
};

export const ReviewWithWarnings: Story = {
  name: "Import: Review with warnings",
  render: () => (
    <Stage
      args={viewArgs({
        phase: "review",
        preview: { ...AGENT_IMPORT_PREVIEW, warnings: AGENT_IMPORT_WARNINGS },
      })}
    />
  ),
};

export const Importing: Story = {
  name: "Import: Importing",
  render: () => <Stage args={viewArgs({ phase: "importing", preview: AGENT_IMPORT_PREVIEW })} />,
};

export const Done: Story = {
  name: "Import: Done",
  render: () => <Stage args={viewArgs({ phase: "done", result: RESULT })} />,
};

export const PartlyDone: Story = {
  name: "Import: Some agents did not import",
  render: () => (
    <Stage
      args={viewArgs({
        phase: "done",
        result: {
          agents: STORY_AGENT_SUMMARIES.slice(0, 1),
          skipped: [{ key: "inbox", name: "Inbox Triage", reason: "SKILL.md must begin with YAML frontmatter." }],
          channels: [],
          skippedChannels: [{ key: "desk", name: "Front desk", reason: "None of its agents were imported." }],
          warnings: ["Research: routine “Hourly price check” is skipped. The schedule runs too often."],
        },
      })}
    />
  ),
};

export const ReviewNarrow: Story = {
  name: "Import: Narrow",
  render: () => <Stage args={viewArgs({ phase: "review", preview: AGENT_IMPORT_PREVIEW })} narrow />,
};

/** Server settings > Import for this computer. The preview reads a Grok Bot export. */
export const InServerSettings: Story = {
  name: "Import: Server settings",
  render: () => (
    <ServerSettingsStory
      settings={{
        ...serverSettingsArgs(),
        agentImport: { onOpenAgent: fn(), onClose: fn() },
        instanceTransfer: { onSignIn: fn() },
        initialSection: "import",
      }}
    />
  ),
};

/** The first screen: Grok Bot, or another BINDER computer. */
export const Sources: Story = {
  name: "Import: Sources",
  render: () => (
    <Stage>
      <AgentImportSources transfer onGrok={fn()} onTransfer={fn()} />
    </Stage>
  ),
};

/** A joined server the user does not administer: no Transfer. */
export const SourcesJoinedServer: Story = {
  name: "Import: Sources on a joined server",
  render: () => (
    <Stage>
      <AgentImportSources transfer={false} onGrok={fn()} onTransfer={fn()} />
    </Stage>
  ),
};
