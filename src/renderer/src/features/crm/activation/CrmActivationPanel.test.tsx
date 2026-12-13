// Narrow DOM proof for the standalone frame. Behavior assertions only.
// The repo prefers E2E smoke scripts.
// Delete this file or fold it into the integration E2E when a page wires the panel.

import { cleanup, render, screen } from "@solidjs/testing-library";
import { expect, it } from "vitest";
import { activationFixtureText, createFakeActivationPort } from "./activation-fixtures";
import type { ActivationState } from "./activation-machine";
import { INACTIVE_ACTIVATION, transitionActivation } from "./activation-machine";
import { CrmActivationPanel } from "./CrmActivationPanel";

// Seed states built with the real machine.
const startingState: ActivationState = transitionActivation(INACTIVE_ACTIVATION, { type: "activate" });
const activeState: ActivationState = transitionActivation(startingState, { type: "succeeded" });
const failedStorageState: ActivationState = transitionActivation(startingState, {
  type: "failed",
  reason: "storage-full",
});

interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
}

function deferred<T>(): Deferred<T> {
  let resolve: (value: T) => void = () => undefined;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

// Always clean the DOM, also when an assertion fails.
async function scenario(body: () => Promise<void>): Promise<void> {
  try {
    await body();
  } finally {
    cleanup();
  }
}

const label = activationFixtureText.actionLabel;
const storageText = activationFixtureText.reasonText["storage-full"];

it("shows the inactive status and the activate button", () =>
  scenario(async () => {
    const port = createFakeActivationPort();
    render(() => <CrmActivationPanel port={port} text={activationFixtureText} initialState={INACTIVE_ACTIVATION} />);
    expect(await screen.findByText(activationFixtureText.statusLabel.inactive)).toBeTruthy();
    expect(await screen.findByRole("button", { name: label.activate })).toBeTruthy();
  }));

it("shows the starting status and a disabled busy button", () =>
  scenario(async () => {
    const port = createFakeActivationPort();
    render(() => <CrmActivationPanel port={port} text={activationFixtureText} initialState={startingState} />);
    expect(await screen.findByText(activationFixtureText.statusLabel.starting)).toBeTruthy();
    const button = await screen.findByRole("button", { name: label.starting });
    expect(button.getAttribute("aria-disabled")).toBe("true");
  }));

it("shows the active status and the open button", () =>
  scenario(async () => {
    const port = createFakeActivationPort();
    render(() => <CrmActivationPanel port={port} text={activationFixtureText} initialState={activeState} />);
    expect(await screen.findByText(activationFixtureText.statusLabel.active)).toBeTruthy();
    expect(await screen.findByRole("button", { name: label.open })).toBeTruthy();
  }));

it("shows the failed status, the reason message and the recovery button", () =>
  scenario(async () => {
    const port = createFakeActivationPort();
    render(() => <CrmActivationPanel port={port} text={activationFixtureText} initialState={failedStorageState} />);
    expect(await screen.findByText(activationFixtureText.statusLabel.failed)).toBeTruthy();
    expect(await screen.findByText(storageText.message)).toBeTruthy();
    expect(await screen.findByRole("button", { name: storageText.recoveryLabel })).toBeTruthy();
  }));

it("calls activate once for two clicks and shows active after resolve", () =>
  scenario(async () => {
    const gate = deferred<ActivationState>();
    const port = createFakeActivationPort({ activateOutcome: gate.promise });
    render(() => <CrmActivationPanel port={port} text={activationFixtureText} initialState={INACTIVE_ACTIVATION} />);
    const button = await screen.findByRole("button", { name: label.activate });
    button.click();
    button.click();
    expect(await screen.findByRole("button", { name: label.starting })).toBeTruthy();
    expect(port.calls.activate).toBe(1);
    gate.resolve(activeState);
    expect(await screen.findByText(activationFixtureText.statusLabel.active)).toBeTruthy();
    expect(await screen.findByRole("button", { name: label.open })).toBeTruthy();
  }));

it("recovers from storage-full with recover and not retry", () =>
  scenario(async () => {
    const port = createFakeActivationPort({ recoverOutcome: activeState });
    render(() => <CrmActivationPanel port={port} text={activationFixtureText} initialState={failedStorageState} />);
    const button = await screen.findByRole("button", { name: storageText.recoveryLabel });
    button.click();
    expect(await screen.findByText(activationFixtureText.statusLabel.active)).toBeTruthy();
    expect(port.calls.recover).toEqual(["storage-full"]);
    expect(port.calls.retry).toBe(0);
  }));
