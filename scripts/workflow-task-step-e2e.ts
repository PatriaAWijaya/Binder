// Checks task steps of workflows on the real SQLite, the real workflow service and a stand-in
// task list. No provider, app, account or network is started: the stand-in task is idle, then
// runs, then ends, and the service reads it through the task dependencies; the agent step after
// it answers at once through a stand-in delivery. A task step starts the mirrored task's next
// turn and waits for its outcome, so the nodes after it only start when the task is done; a
// failed task fails the step with the task's error; a closed task settles at once from its
// outcome without a new message; a missing task fails the step; a host without the task
// dependencies fails the step with the unsupported reason; a restart sends no second message;
// and stopping the run stops the message the step sent.
//
// Run: bun scripts/workflow-task-step-e2e.ts
// Writes .openbot-build/workflow-task-step-e2e/report.json and exits non-zero on a failure.
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { AgentTask, WorkflowGraph, WorkflowRunDetail } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { WorkflowGitHubStore } from "../src/backend/workflows/workflow-github-store";
import { WorkflowRunStore } from "../src/backend/workflows/workflow-run-store";
import { WorkflowStore } from "../src/backend/workflows/workflow-store";
import { workflowScheduleDueAt } from "../src/backend/workflows/workflow-triggers";
import { createWorkflows, type WorkflowsHandle } from "../src/backend/workflows/workflows";

const OUT = resolve(import.meta.dirname, "../.openbot-build/workflow-task-step-e2e");
const WAIT_MS = 5_000;

interface Report {
  checks: string[];
  sends: { agentId: string; taskId: string; text: string; idempotencyKey: string }[];
  handoffs: { agentId: string; deliveryId: string; text: string }[];
  stopped: { agentId: string; deliveryId: string }[];
  passed: boolean;
  failure?: string;
}

const report: Report = { checks: [], sends: [], handoffs: [], stopped: [], passed: false };
const check = (name: string, ok: boolean, detail?: unknown) => {
  assert.ok(ok, `${name}${detail === undefined ? "" : `: ${JSON.stringify(detail)}`}`);
  report.checks.push(name);
};

/** The task the stand-in list holds, by id. A test moves it through its states by hand. */
const fakeTasks = new Map<string, AgentTask>();
/** The deliveries the stand-in sent, by id: their status follows the task by hand. */
const fakeDeliveries = new Map<
  string,
  {
    status: "queued" | "running" | "completed" | "failed" | "interrupted" | "cancelled";
    turnId: string | null;
    error: string | null;
  }
>();

const fakeTask = (overrides: Partial<AgentTask> & { id: string; agentId: string }): AgentTask => ({
  threadId: `thread-${overrides.id}`,
  origin: "user",
  title: "Write the note.",
  state: "idle",
  outcome: null,
  hold: null,
  activeTurnId: null,
  progress: null,
  error: null,
  queuedMessages: [],
  createdAt: new Date("2026-12-10T00:00:00.000Z").toISOString(),
  updatedAt: new Date("2026-12-10T00:00:00.000Z").toISOString(),
  closedAt: null,
  ...overrides,
});

/** A task node, then an agent node that only starts when the task is done. A prompt node takes
 * no input (`WORKFLOW_PORTS`), so the step after the task is an agent, not a prompt. */
const taskGraph = (agentId: string, taskId = "task-1"): WorkflowGraph => ({
  nodes: [
    {
      id: "task",
      kind: "task",
      at: { x: 0, y: 0 },
      fields: { taskId, agentId, title: "Write the note." },
    },
    { id: "agent", kind: "agent", at: { x: 300, y: 0 }, fields: { agentId: "agent-2", task: "Summarise it." } },
  ],
  edges: [{ id: "edge", from: "task", to: "agent", type: "text" }],
  strokes: [],
});

const directory = await mkdtemp(join(tmpdir(), "openbot-workflow-task-step-"));
let database = new OpenBotDatabase(directory);
let service: WorkflowsHandle | null = null;

async function open(withTasks: boolean) {
  await Effect.runPromise(database.initialize());
  const runs = new WorkflowRunStore({ database });
  const workflows = await Effect.runPromise(
    createWorkflows({
      store: new WorkflowStore({ database, nextDueAt: workflowScheduleDueAt(() => "UTC") }),
      runs,
      github: new WorkflowGitHubStore({ database }),
      githubApp: () => null,
      delivery: (deliveryId) => {
        const found = fakeDeliveries.get(deliveryId);
        return found ? { status: found.status, turnId: found.turnId, error: found.error } : null;
      },
      turnAnswer: (_agentId, turnId) =>
        turnId === "turn-1" ? "The task answer." : turnId === "turn-agent" ? "The agent answer." : null,
      ...(withTasks
        ? {
            readTask: (agentId: string, taskId: string) => {
              const task = fakeTasks.get(taskId);
              return task && task.agentId === agentId ? task : null;
            },
            sendTaskMessage: (agentId: string, taskId: string, text: string, idempotencyKey: string) =>
              Effect.sync(() => {
                const deliveryId = `delivery-${report.sends.length + 1}`;
                report.sends.push({ agentId, taskId, text, idempotencyKey });
                fakeDeliveries.set(deliveryId, { status: "queued", turnId: null, error: null });
                return deliveryId;
              }),
          }
        : {}),
      // The agent step after the task answers at once: its delivery is already completed.
      sendHandoff: (input) =>
        Effect.sync(() => {
          const deliveryId = `delivery-agent-${report.handoffs.length + 1}`;
          report.handoffs.push({ agentId: input.agentId, deliveryId, text: input.text });
          fakeDeliveries.set(deliveryId, { status: "completed", turnId: "turn-agent", error: null });
          return deliveryId;
        }),
      stopDelivery: (agentId, deliveryId) =>
        Effect.sync(() => {
          report.stopped.push({ agentId, deliveryId });
        }),
      generateText: () => Effect.fail({ message: "No model step runs in this test." }),
      notify: () => {},
      connectionOn: () => false,
      post: () => Effect.die(new Error("No output step runs in this test.")),
      changed: () => {},
      rearm: () => {},
      timezone: () => "UTC",
    }),
  );
  service = workflows;
  return { workflows, runs };
}

async function close() {
  if (service) await Effect.runPromise(service.close());
  service = null;
  database.close();
}

/** Waits for a run to reach a state; a sweep runs before each read, so a step that waits on a
 * delivery or a task settles without a separate sweep call. */
async function runUntil(
  workflows: WorkflowsHandle,
  runId: string,
  until: (detail: WorkflowRunDetail) => boolean,
): Promise<WorkflowRunDetail> {
  const deadline = Date.now() + WAIT_MS;
  for (;;) {
    await Effect.runPromise(workflows.sweep());
    const detail = await runCauseEffect(workflows.run(runId));
    if (until(detail)) return detail;
    if (Date.now() > deadline) throw new Error(`The run did not reach the state: ${JSON.stringify(detail)}`);
    await new Promise((done) => setImmediate(done));
  }
}
const taskStep = (detail: WorkflowRunDetail) => detail.steps.find((step) => step.nodeId === "task");
const agentStep = (detail: WorkflowRunDetail) => detail.steps.find((step) => step.nodeId === "agent");

async function startRun(workflows: WorkflowsHandle, title: string, agentId: string, taskId = "task-1") {
  const created = await runCauseEffect(workflows.create({ title }));
  const saved = await runCauseEffect(
    workflows.saveGraph({
      workflowId: created.summary.id,
      baseRevision: created.revision,
      graph: taskGraph(agentId, taskId),
    }),
  );
  assert.ok(saved.ok);
  const started = await runCauseEffect(
    workflows.startRun({ workflowId: created.summary.id, requestId: crypto.randomUUID() }),
  );
  return { workflowId: created.summary.id, revision: saved.revision, runId: started.run.id };
}

/** Moves the stand-in task to running with a turn, then sweeps: the step still runs. */
async function runTaskTurn(workflows: WorkflowsHandle, runId: string) {
  const task = fakeTasks.get("task-1");
  assert.ok(task);
  fakeTasks.set("task-1", { ...task, state: "running", activeTurnId: "turn-1" });
  const deliveryId = `delivery-${report.sends.length}`;
  fakeDeliveries.set(deliveryId, { status: "running", turnId: "turn-1", error: null });
  await Effect.runPromise(workflows.sweep());
  const running = await runCauseEffect(workflows.run(runId));
  check("the task step still runs while its turn runs", taskStep(running)?.status === "running", taskStep(running));
  check("the agent step does not start before the task is done", agentStep(running) === undefined, agentStep(running));
}

/** Ends the stand-in task's turn with an outcome, then sweeps. */
async function endTaskTurn(
  workflows: WorkflowsHandle,
  outcome: "completed" | "failed" | "interrupted",
  error: string | null = null,
) {
  const task = fakeTasks.get("task-1");
  assert.ok(task);
  fakeTasks.set("task-1", {
    ...task,
    state: "idle",
    outcome,
    activeTurnId: null,
    error,
    updatedAt: new Date("2026-12-10T00:01:00.000Z").toISOString(),
  });
  const deliveryId = `delivery-${report.sends.length}`;
  fakeDeliveries.set(deliveryId, { status: "completed", turnId: "turn-1", error: null });
  await Effect.runPromise(workflows.sweep());
}

try {
  let { workflows, runs } = await open(true);

  // 1. An idle task starts its turn, and the agent only starts when the task is done.
  fakeTasks.set("task-1", fakeTask({ id: "task-1", agentId: "agent-1" }));
  const first = await startRun(workflows, "Task then agent", "agent-1");
  await runUntil(workflows, first.runId, (detail) => taskStep(detail)?.status === "running");
  check(
    "the task step sends the task title as its message",
    report.sends.some(
      (send) => send.agentId === "agent-1" && send.taskId === "task-1" && send.text === "Write the note.",
    ),
    report.sends,
  );
  const firstStep = (await runCauseEffect(workflows.run(first.runId))).steps.find((step) => step.nodeId === "task");
  check(
    "the send carries the step idempotency key",
    report.sends.some((send) => send.idempotencyKey === `workflow-task-step:${firstStep?.id}`),
    report.sends,
  );
  await runTaskTurn(workflows, first.runId);
  await endTaskTurn(workflows, "completed");
  const done = await runUntil(workflows, first.runId, (detail) => detail.run.status !== "running");
  check(
    "the task step ends done with the turn's answer",
    taskStep(done)?.status === "done" && taskStep(done)?.output === "The task answer.",
    taskStep(done),
  );
  check("the run ends done", done.run.status === "done", done.run);
  check("the agent step runs after the task", agentStep(done)?.status === "done", agentStep(done));
  check(
    "the agent step gets the task's answer as its input",
    report.handoffs.some((handoff) => handoff.agentId === "agent-2" && handoff.text.includes("The task answer.")),
    report.handoffs,
  );
  check(
    "the task gets one message only",
    report.sends.filter((send) => send.taskId === "task-1").length === 1,
    report.sends,
  );

  // 2. A failed task fails the step with the task's error, and the run fails.
  fakeTasks.set("task-1", fakeTask({ id: "task-1", agentId: "agent-1" }));
  const second = await startRun(workflows, "Failing task", "agent-1");
  await runUntil(workflows, second.runId, (detail) => taskStep(detail)?.status === "running");
  await runTaskTurn(workflows, second.runId);
  await endTaskTurn(workflows, "failed", "The provider refused.");
  const failed = await runUntil(workflows, second.runId, (detail) => detail.run.status !== "running");
  check(
    "the failed task fails the step with its error",
    taskStep(failed)?.status === "failed" && taskStep(failed)?.error === "The provider refused.",
    taskStep(failed),
  );
  check("the run fails", failed.run.status === "failed", failed.run);
  check("the agent step never runs, only skips", agentStep(failed)?.status === "skipped", agentStep(failed));

  // 3. A closed task settles at once from its outcome, with no new message.
  fakeTasks.set(
    "task-1",
    fakeTask({
      id: "task-1",
      agentId: "agent-1",
      state: "closed",
      outcome: "completed",
      closedAt: "2026-12-10T00:00:00.000Z",
    }),
  );
  const sendsBefore = report.sends.length;
  const third = await startRun(workflows, "Closed task", "agent-1");
  const closed = await runUntil(workflows, third.runId, (detail) => detail.run.status !== "running");
  check(
    "the closed task ends done with its title",
    taskStep(closed)?.status === "done" && taskStep(closed)?.output === "Write the note.",
    taskStep(closed),
  );
  check("the closed task gets no message", report.sends.length === sendsBefore, report.sends);

  // 4. A missing task fails the step, with no message.
  fakeTasks.delete("task-1");
  const fourth = await startRun(workflows, "Missing task", "agent-1");
  const missing = await runUntil(workflows, fourth.runId, (detail) => detail.run.status !== "running");
  check(
    "the missing task fails the step with the missing-task reason",
    taskStep(missing)?.status === "failed" && taskStep(missing)?.error === sourceText("error.workflow.taskMissing"),
    taskStep(missing),
  );

  // 5. A restart sends no second message: the step waits on the turn it already started.
  fakeTasks.set("task-1", fakeTask({ id: "task-1", agentId: "agent-1" }));
  const fifth = await startRun(workflows, "Restarted task run", "agent-1");
  await runUntil(workflows, fifth.runId, (detail) => taskStep(detail)?.status === "running");
  await runTaskTurn(workflows, fifth.runId);
  const sendsBeforeRestart = report.sends.length;
  await close();
  database = new OpenBotDatabase(directory);
  ({ workflows, runs } = await open(true));
  await Effect.runPromise(workflows.sweep());
  const afterRestart = await runCauseEffect(workflows.run(fifth.runId));
  check(
    "after the restart the task step still runs",
    taskStep(afterRestart)?.status === "running",
    taskStep(afterRestart),
  );
  check("the restart sends no second message", report.sends.length === sendsBeforeRestart, report.sends);
  await endTaskTurn(workflows, "completed");
  const restarted = await runUntil(workflows, fifth.runId, (detail) => detail.run.status !== "running");
  check(
    "after the restart the step ends done with the turn's answer",
    taskStep(restarted)?.status === "done" && taskStep(restarted)?.output === "The task answer.",
    taskStep(restarted),
  );

  // 6. Stopping the run stops the message the step sent.
  fakeTasks.set("task-1", fakeTask({ id: "task-1", agentId: "agent-1" }));
  const sixth = await startRun(workflows, "Stopped task run", "agent-1");
  await runUntil(workflows, sixth.runId, (detail) => taskStep(detail)?.status === "running");
  await runTaskTurn(workflows, sixth.runId);
  const sixthDelivery = `delivery-${report.sends.length}`;
  assert.ok(runs.setRunStatus(sixth.runId, "stopping", null));
  await Effect.runPromise(workflows.sweep());
  const stopped = await runUntil(workflows, sixth.runId, (detail) => detail.run.status !== "stopping");
  check("the stopped run ends stopped", stopped.run.status === "stopped", stopped.run);
  check("its task step is stopped", taskStep(stopped)?.status === "stopped", taskStep(stopped));
  check(
    "the sweep stops the step's delivery with the task's agent",
    report.stopped.some((stop) => stop.agentId === "agent-1" && stop.deliveryId === sixthDelivery),
    report.stopped,
  );

  // 7. A host without the task dependencies fails the step with the unsupported reason.
  await close();
  database = new OpenBotDatabase(directory);
  ({ workflows, runs } = await open(false));
  fakeTasks.set("task-1", fakeTask({ id: "task-1", agentId: "agent-1" }));
  const seventh = await startRun(workflows, "Task without support", "agent-1");
  const unsupported = await runUntil(workflows, seventh.runId, (detail) => detail.run.status !== "running");
  check(
    "the unsupported host fails the step with the unsupported reason",
    taskStep(unsupported)?.status === "failed" &&
      taskStep(unsupported)?.error === sourceText("error.workflow.taskUnsupported"),
    taskStep(unsupported),
  );

  report.passed = true;
} catch (error) {
  report.failure = error instanceof Error ? error.message : String(error);
} finally {
  await close().catch(() => {});
  await rm(directory, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${report.passed ? "passed" : "FAILED"}: ${report.checks.length} checks; ${OUT}/report.json\n`);
  if (report.failure) process.stderr.write(`${report.failure}\n`);
  process.exitCode = report.passed ? 0 : 1;
}
