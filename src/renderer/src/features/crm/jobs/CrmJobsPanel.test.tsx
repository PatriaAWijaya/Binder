// Narrow DOM proof for the job queue panel. Behavior assertions only.

import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { expect, it } from "vitest";
import { CrmJobsPanel } from "./CrmJobsPanel";
import { ACTIVE_JOBS, createFakeJobsPort, INACTIVE_JOBS, jobsFixtureText } from "./jobs-fixtures";

async function scenario(body: () => Promise<void>): Promise<void> {
  try {
    await body();
  } finally {
    cleanup();
  }
}

const text = jobsFixtureText;

it("inactive queue shows the honest state and no table", () =>
  scenario(async () => {
    render(() => <CrmJobsPanel port={createFakeJobsPort(INACTIVE_JOBS)} text={text} initialStatus={INACTIVE_JOBS} />);
    expect(await screen.findByText(text.title)).toBeTruthy();
    expect(await screen.findByText(text.inactive)).toBeTruthy();
    expect(screen.queryByText(text.column.job)).toBeNull();
  }));

it("active queue shows kinds, states, reasons, and counts", () =>
  scenario(async () => {
    render(() => <CrmJobsPanel port={createFakeJobsPort()} text={text} initialStatus={ACTIVE_JOBS} />);
    expect(await screen.findByText(text.kindLabel.scrape)).toBeTruthy();
    expect(await screen.findByText(text.reasonLabel.scrape_awaiting_verdict)).toBeTruthy();
    expect(await screen.findByText(text.reasonLabel.dispatch_refused_empty_allowlist)).toBeTruthy();
    expect(screen.getAllByText(text.stateLabel.jeda).length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText("1").length).toBeGreaterThanOrEqual(3);
  }));

it("empty active queue shows the empty sentence", () =>
  scenario(async () => {
    const empty = { ...INACTIVE_JOBS, state: "active" as const };
    render(() => <CrmJobsPanel port={createFakeJobsPort(empty)} text={text} initialStatus={empty} />);
    expect(await screen.findByText(text.empty)).toBeTruthy();
    expect(await screen.findByText(text.countsHeading)).toBeTruthy();
  }));

it("scrape all press shows the honest counts", () =>
  scenario(async () => {
    render(() => <CrmJobsPanel port={createFakeJobsPort()} text={text} initialStatus={ACTIVE_JOBS} />);
    const button = await screen.findByRole("button", { name: text.scrapeAll });
    fireEvent.click(button);
    expect(await screen.findByText(text.scrapeAllResult(2, 3, 1, 0))).toBeTruthy();
  }));

it("cancel button shows only on a queued job and reports done", () =>
  scenario(async () => {
    const queued = {
      ...ACTIVE_JOBS,
      jobs: ACTIVE_JOBS.jobs.map((job, index) =>
        index === 0 ? { ...job, state: "antre" as const, reason: null, attempts: 0, finishedAt: null } : job,
      ),
      counts: { antre: 1, berjalan: 0, jeda: 0, selesai: 1, gagal: 1, dibatalkan: 0, total: 3 },
    };
    render(() => <CrmJobsPanel port={createFakeJobsPort(queued)} text={text} initialStatus={queued} />);
    const buttons = await screen.findAllByRole("button", { name: text.cancel });
    expect(buttons.length).toBe(1);
    expect(await screen.findByText("Grup Sintetis Satu")).toBeTruthy();
    const first = buttons[0];
    if (!first) throw new Error("cancel button missing");
    fireEvent.click(first);
    expect(await screen.findByText(text.cancelDone)).toBeTruthy();
  }));

it("reset asks inline confirmation with the summary before it runs", () =>
  scenario(async () => {
    render(() => <CrmJobsPanel port={createFakeJobsPort()} text={text} initialStatus={ACTIVE_JOBS} />);
    const open = await screen.findByRole("button", { name: text.resetButton });
    fireEvent.click(open);
    expect(await screen.findByText(text.resetConfirmTitle)).toBeTruthy();
    expect(await screen.findByText(text.resetConfirmSummary(2, 1, 3))).toBeTruthy();
    expect(await screen.findByText(text.resetConfirmUntouched)).toBeTruthy();
    const confirm = await screen.findByRole("button", { name: text.resetConfirmButton });
    fireEvent.click(confirm);
    expect(await screen.findByText(text.resetDone(2, 1, 6))).toBeTruthy();
  }));

it("reset with nothing queued or paused answers honestly", () =>
  scenario(async () => {
    const port = {
      ...createFakeJobsPort(),
      getScrapeReset: async () => ({ state: "active" as const, queued: 0, paused: 0, running: 0, history: 6 }),
      resetScrape: async () => ({
        done: false,
        reason: "nothing-to-reset" as const,
        cancelledQueued: 0,
        cancelledPaused: 0,
        running: 0,
        history: 6,
      }),
    };
    render(() => <CrmJobsPanel port={port} text={text} initialStatus={ACTIVE_JOBS} />);
    const open = await screen.findByRole("button", { name: text.resetButton });
    fireEvent.click(open);
    expect(await screen.findByText(text.resetConfirmSummary(0, 0, 6))).toBeTruthy();
    const confirm = await screen.findByRole("button", { name: text.resetConfirmButton });
    fireEvent.click(confirm);
    expect(await screen.findByText(text.resetNothing)).toBeTruthy();
  }));

it("shows the scrape result route, fallback reasons, interval, and counts", () =>
  scenario(async () => {
    render(() => <CrmJobsPanel port={createFakeJobsPort()} text={text} initialStatus={ACTIVE_JOBS} />);
    expect(await screen.findByText(text.resultRoute.direct)).toBeTruthy();
    expect(await screen.findByText(text.resultFallback(text.routeReasonLabel.official_api_not_connected))).toBeTruthy();
    expect(await screen.findByText(text.resultFallback(text.routeReasonLabel.apify_not_connected))).toBeTruthy();
    expect(await screen.findByText(text.resultIntervalRandom("2410, 5873"))).toBeTruthy();
    expect(await screen.findByText(text.resultCounts(5, 1, 1, 0))).toBeTruthy();
  }));
