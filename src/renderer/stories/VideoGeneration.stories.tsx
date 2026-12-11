import { VideoGeneration, type VideoGenerationProps } from "@openbot/ui/features/conversation/VideoGeneration";
import { fn } from "storybook/test";
import type { Meta, StoryObj } from "storybook-solidjs-vite";

const baseArgs: VideoGenerationProps = {
  status: "generating",
  prompt: "A city skyline at dusk, lights coming on in the windows",
  aspectRatio: "landscape",
  durationSeconds: 6,
  resolution: "720p",
  onOpen: fn(),
  onDownload: fn(),
};

const meta = {
  title: "Conversation/VideoGeneration",
  component: VideoGeneration,
  args: baseArgs,
  parameters: { layout: "centered" },
  render: (storyArgs) => (
    <div style={{ width: "min(480px, 92vw)" }}>
      <VideoGeneration {...storyArgs} />
    </div>
  ),
} satisfies Meta<typeof VideoGeneration>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Generating: Story = {};

export const GeneratingPortrait: Story = {
  args: { aspectRatio: "portrait" },
};

export const Failed: Story = {
  args: { status: "failed", error: "Video generation is not available on this plan." },
};

export const Interrupted: Story = {
  args: { status: "interrupted" },
};

export const LongPrompt: Story = {
  args: {
    prompt:
      "A slow cinematic dolly shot over a mountain valley at dawn, golden light on the peaks, mist in the valley, shallow depth of field, no text",
  },
};
