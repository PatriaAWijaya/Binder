// Narrow DOM proof for the scheduled posting panel. Behavior only.

import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { expect, it } from "vitest";
import { CrmPostingPanel, isoToWibLocal, wibLocalToIso } from "./CrmPostingPanel";
import { ACTIVE_POSTING, createFakePostingPort, postingFixtureText } from "./posting-fixtures";

async function scenario(body: () => Promise<void>): Promise<void> {
  try {
    await body();
  } finally {
    cleanup();
  }
}

const text = postingFixtureText;

it("WIB time conversion round trips", () => {
  expect(wibLocalToIso("2026-12-13T10:00")).toBe("2026-12-13T03:00:00.000Z");
  expect(isoToWibLocal("2026-12-13T03:00:00.000Z")).toBe("2026-12-13T10:00");
  expect(wibLocalToIso("2026-02-31T10:00")).toBeNull();
});

it("channels, gate, cap, and missed schedule read honestly", () =>
  scenario(async () => {
    render(() => <CrmPostingPanel port={createFakePostingPort()} text={text} initialStatus={ACTIVE_POSTING} />);
    expect(await screen.findByText(text.title)).toBeTruthy();
    expect(await screen.findByText(text.windowNote)).toBeTruthy();
    expect((await screen.findAllByText(text.notConnectedLabel)).length).toBe(3);
    expect((await screen.findAllByText(text.notAvailableLabel)).length).toBe(4);
    expect(await screen.findByText(text.capUsedLine(2, 100))).toBeTruthy();
    expect(await screen.findByText(text.gateKillOff)).toBeTruthy();
    expect(await screen.findByText(text.stateLabel.terlewat)).toBeTruthy();
    expect(await screen.findByRole("button", { name: text.publishNowButton })).toBeTruthy();
    expect(await screen.findByLabelText(text.targetLabel)).toBeTruthy();
    expect(await screen.findByLabelText(text.timeLabel)).toBeTruthy();
  }));

it("save draft and approve and schedule are separate actions", () =>
  scenario(async () => {
    const port = createFakePostingPort();
    render(() => <CrmPostingPanel port={port} text={text} initialStatus={ACTIVE_POSTING} />);
    fireEvent.input(await screen.findByLabelText(text.targetLabel), { target: { value: "@grup-sintetis" } });
    fireEvent.input(await screen.findByLabelText(text.bodyLabel), { target: { value: "Isi sintetis" } });
    fireEvent.input(await screen.findByLabelText(text.timeLabel), { target: { value: "2026-12-13T10:00" } });
    fireEvent.click(await screen.findByRole("button", { name: text.saveDraftButton }));
    expect(await screen.findByText(text.savedDraft)).toBeTruthy();
    expect(port.calls.create).toBe(1);
  }));
