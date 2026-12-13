// Narrow DOM proof for the Tunda sweep panel. Behavior assertions only.

import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { expect, it } from "vitest";
import { CrmTundaSweepPanel } from "./CrmTundaSweepPanel";
import { ACTIVE_TUNDA_SWEEP, createFakeTundaSweepPort, tundaSweepFixtureText } from "./tunda-sweep-fixtures";

async function scenario(body: () => Promise<void>): Promise<void> {
  try {
    await body();
  } finally {
    cleanup();
  }
}

const text = tundaSweepFixtureText;

it("sweep counts show due, skipped reasons, and sent zero", () =>
  scenario(async () => {
    render(() => (
      <CrmTundaSweepPanel port={createFakeTundaSweepPort()} text={text} initialStatus={ACTIVE_TUNDA_SWEEP} />
    ));
    expect(await screen.findByText(text.title)).toBeTruthy();
    expect(await screen.findByText(text.countsLine(1, 2, 3, 1, 1, 1, 0))).toBeTruthy();
    expect(await screen.findByText(`${text.lastSweepLabel} ${text.stateLabel.selesai}`)).toBeTruthy();
  }));

it("run button reports queued", () =>
  scenario(async () => {
    render(() => (
      <CrmTundaSweepPanel port={createFakeTundaSweepPort()} text={text} initialStatus={ACTIVE_TUNDA_SWEEP} />
    ));
    fireEvent.click(await screen.findByRole("button", { name: text.runButton }));
    expect(await screen.findByText(text.queuedDone)).toBeTruthy();
  }));
