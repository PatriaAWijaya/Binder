// Synthetic proof: a real blocker signs its node and acts from there, and a node
// with no blocker renders no empty panel. No live control strip exists to render.

import type { AgentTask, CompanyOrg } from "@openbot/contracts/ipc";
import { NodeBlockers } from "@openbot/ui/features/workflows/WorkflowNodeBlocker";
import { BoardProvider, createBoard, type WorkflowNodeBlocker } from "@openbot/ui/features/workflows/workflow-board";
import type { WorkflowCatalogs } from "@openbot/ui/features/workflows/workflow-model";
import { TextProvider } from "@openbot/ui/text";
import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { expect, it } from "vitest";
import { deriveCompanyLiveStatus } from "./company-workflow-status";

const ORG: CompanyOrg = {
  humans: [],
  agents: [
    {
      agentId: "agent-1",
      name: "Synthetic Agent",
      status: "active",
      reportsToAgentId: null,
      divisionId: null,
      teamId: null,
      unplaced: false,
    },
  ],
};

const FAILED_TASK: AgentTask = {
  id: "task-1",
  agentId: "agent-1",
  threadId: "thread-1",
  origin: "user",
  title: "Synthetic blocked task",
  state: "closed",
  outcome: "failed",
  hold: null,
  activeTurnId: null,
  progress: null,
  error: "Synthetic failure",
  queuedMessages: [],
  createdAt: "2026-12-14T00:00:00.000Z",
  updatedAt: "2026-12-14T01:00:00.000Z",
  closedAt: "2026-12-14T01:00:00.000Z",
};

const CATALOGS: WorkflowCatalogs = {
  agents: [],
  models: [],
  status: {
    phase: "ready",
    cliVersion: null,
    auth: { kind: "unknown" },
    providers: [],
    capabilities: { chat: "ready", browser: "ready", computerUse: "ready" },
    message: null,
    fullAccess: true,
  },
  places: [],
  imageModels: [],
  files: [],
};

function renderBlockers(blockers: readonly WorkflowNodeBlocker[], locale: "en" | "id", opened: string[]): void {
  render(() => {
    const gallery = createBoard({
      catalogs: () => CATALOGS,
      openAgent: (agentId) => opened.push(agentId),
      nodeBlockers: () => blockers,
    });
    return (
      <TextProvider locale={locale}>
        <BoardProvider board={gallery.board}>
          <NodeBlockers id="company-agent-agent-1" />
        </BoardProvider>
      </TextProvider>
    );
  });
}

it("a synthetic failed task derives one blocker on its task node", () => {
  const status = deriveCompanyLiveStatus({
    org: ORG,
    tasksByAgent: new Map([["agent-1", [FAILED_TASK]]]),
    agentStates: {},
    runsByAgent: new Map(),
    waitsByAgent: new Map(),
    now: Date.parse("2026-12-14T02:00:00.000Z"),
  });
  expect(status.blocked).toHaveLength(1);
  expect(status.blocked[0]?.nodeId).toBe("company-task-task-1");
  expect(status.blocked[0]?.agentId).toBe("agent-1");
  expect(status.blocked[0]?.reason.key).toBe("workflow.company.blocked.taskFailed");
  expect(status.workingTaskNodeIds.size).toBe(0);
});

it("an idle agent with no task derives no blocker", () => {
  const status = deriveCompanyLiveStatus({
    org: ORG,
    tasksByAgent: new Map(),
    agentStates: {},
    runsByAgent: new Map(),
    waitsByAgent: new Map(),
    now: Date.parse("2026-12-14T02:00:00.000Z"),
  });
  expect(status.blocked).toHaveLength(0);
  expect(status.agents[0]?.kind).toBe("idle");
});

it("the blocker sign shows what, why, and the View agent action", async () => {
  const opened: string[] = [];
  try {
    renderBlockers(
      [
        {
          what: "Synthetic blocked task",
          reasonKey: "workflow.company.blocked.taskFailed",
          detail: "Synthetic failure",
          since: "2026-12-14T01:00:00.000Z",
          agentId: "agent-1",
        },
      ],
      "en",
      opened,
    );
    expect(await screen.findByText("Needs attention")).toBeTruthy();
    expect(await screen.findByText("Synthetic blocked task")).toBeTruthy();
    expect(screen.queryByText("No blockers")).toBeNull();
    expect(screen.queryByText(/Live control/)).toBeNull();
    fireEvent.click(await screen.findByRole("button", { name: /View agent/ }));
    expect(opened).toEqual(["agent-1"]);
  } finally {
    cleanup();
  }
});

it("the blocker sign reads in Indonesian", async () => {
  const opened: string[] = [];
  try {
    renderBlockers(
      [
        {
          what: "Tugas sintetis",
          reasonKey: "workflow.company.blocked.queuedTooLong",
          since: null,
          agentId: "agent-1",
        },
      ],
      "id",
      opened,
    );
    expect(await screen.findByText("Perlu perhatian")).toBeTruthy();
    expect(await screen.findByText("Antre terlalu lama")).toBeTruthy();
  } finally {
    cleanup();
  }
});

it("no blocker renders no empty panel", () => {
  const opened: string[] = [];
  try {
    const { container } = render(() => {
      const gallery = createBoard({
        catalogs: () => CATALOGS,
        openAgent: (agentId) => opened.push(agentId),
        nodeBlockers: () => [],
      });
      return (
        <TextProvider locale="en">
          <BoardProvider board={gallery.board}>
            <NodeBlockers id="company-agent-agent-1" />
          </BoardProvider>
        </TextProvider>
      );
    });
    expect(container.textContent).toBe("");
    expect(screen.queryByText("No blockers")).toBeNull();
    expect(screen.queryByText("Blocked")).toBeNull();
  } finally {
    cleanup();
  }
});
