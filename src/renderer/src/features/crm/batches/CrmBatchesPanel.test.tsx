// Narrow DOM proof for the campaign batch panel. Behavior assertions only.

import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { expect, it } from "vitest";
import { ACTIVE_BATCHES, batchesFixtureText, createFakeBatchesPort } from "./batches-fixtures";
import { CrmBatchesPanel } from "./CrmBatchesPanel";

async function scenario(body: () => Promise<void>): Promise<void> {
  try {
    await body();
  } finally {
    cleanup();
  }
}

const text = batchesFixtureText;

it("batch rows show honest states, reasons, and sent zero", () =>
  scenario(async () => {
    render(() => <CrmBatchesPanel port={createFakeBatchesPort()} text={text} initialStatus={ACTIVE_BATCHES} />);
    expect(await screen.findByText(text.title)).toBeTruthy();
    expect(await screen.findByText(text.stateLabel["menunggu-approval"])).toBeTruthy();
    expect(await screen.findByText(text.reasonLabel.batch_awaiting_approval)).toBeTruthy();
    expect(await screen.findByText(text.countsLine(0, 1, 1, 1, 0))).toBeTruthy();
    expect(await screen.findByLabelText(text.campaignLabel)).toBeTruthy();
    expect(await screen.findByLabelText(text.batchSizeLabel)).toBeTruthy();
  }));

it("plan and approve buttons report done", () =>
  scenario(async () => {
    render(() => <CrmBatchesPanel port={createFakeBatchesPort()} text={text} initialStatus={ACTIVE_BATCHES} />);
    fireEvent.click(await screen.findByRole("button", { name: text.planButton }));
    expect(await screen.findByText(text.planDone(2, 4, 1, 1, 1))).toBeTruthy();
    fireEvent.click(await screen.findByRole("button", { name: text.approveButton }));
    expect(await screen.findByText(text.approveDone)).toBeTruthy();
    fireEvent.click(await screen.findByRole("button", { name: text.killOnButton }));
    expect(await screen.findByText(text.killDone)).toBeTruthy();
  }));
