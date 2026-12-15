// Narrow DOM proof for the WhatsApp link panel. Behavior assertions only.

import { cleanup, render, screen } from "@solidjs/testing-library";
import { expect, it, vi } from "vitest";
import { CrmWhatsappPanel } from "./CrmWhatsappPanel";
import {
  CONNECTED,
  createFakeWhatsappPort,
  DISCONNECTED,
  FAILED_SESSION,
  UNLINKED,
  WAITING,
  whatsappFixtureText,
} from "./whatsapp-fixtures";

async function scenario(body: () => Promise<void>): Promise<void> {
  try {
    await body();
  } finally {
    cleanup();
    vi.useRealTimers();
  }
}

const text = whatsappFixtureText;

it("shows unlinked with the three steps and links on press", () =>
  scenario(async () => {
    const port = createFakeWhatsappPort({ startOutcome: WAITING });
    render(() => <CrmWhatsappPanel port={port} text={text} initialStatus={UNLINKED} />);
    expect(await screen.findByText(text.statusLabel.unlinked)).toBeTruthy();
    expect(await screen.findByText(text.stepOpen)).toBeTruthy();
    expect(await screen.findByText(text.stepLinked)).toBeTruthy();
    expect(await screen.findByText(text.stepScan)).toBeTruthy();
    const button = await screen.findByRole("button", { name: text.actionLabel.link });
    button.click();
    expect(await screen.findByText(text.statusLabel["waiting-scan"])).toBeTruthy();
    expect(await screen.findByRole("img", { name: text.qrLabel })).toBeTruthy();
    expect(port.calls.startLink).toBe(1);
  }));

it("polls while waiting, shows the rotated QR, and stops at connected", () =>
  scenario(async () => {
    vi.useFakeTimers();
    const rotated = { state: "waiting-scan", reason: null, qr: "FAKE-QR-2" } as const;
    const port = createFakeWhatsappPort({ statusQueue: [rotated, CONNECTED] });
    render(() => <CrmWhatsappPanel port={port} text={text} initialStatus={WAITING} pollIntervalMs={1000} />);
    const qr = await screen.findByRole("img", { name: text.qrLabel });
    const firstDrawing = qr.innerHTML;
    expect(firstDrawing.length).toBeGreaterThan(0);
    await vi.advanceTimersByTimeAsync(1000);
    const rotatedDrawing = (await screen.findByRole("img", { name: text.qrLabel })).innerHTML;
    expect(rotatedDrawing.length).toBeGreaterThan(0);
    expect(rotatedDrawing).not.toBe(firstDrawing);
    await vi.advanceTimersByTimeAsync(1000);
    expect(await screen.findByText(text.statusLabel.connected)).toBeTruthy();
    const callsAtConnected = port.calls.getStatus;
    await vi.advanceTimersByTimeAsync(5000);
    expect(port.calls.getStatus).toBe(callsAtConnected);
  }));

it("hides the QR when the poll bound is reached and refresh brings it back", () =>
  scenario(async () => {
    vi.useFakeTimers();
    const port = createFakeWhatsappPort({ status: WAITING, qrOutcome: WAITING });
    render(() => (
      <CrmWhatsappPanel port={port} text={text} initialStatus={WAITING} pollIntervalMs={1000} pollLimit={2} />
    ));
    expect(await screen.findByRole("img", { name: text.qrLabel })).toBeTruthy();
    await vi.advanceTimersByTimeAsync(2000);
    expect(await screen.findByText(text.qrExpired)).toBeTruthy();
    expect(screen.queryByRole("img", { name: text.qrLabel })).toBeNull();
    const callsAtBound = port.calls.getStatus;
    await vi.advanceTimersByTimeAsync(3000);
    expect(port.calls.getStatus).toBe(callsAtBound);
    const refresh = await screen.findByRole("button", { name: text.actionLabel.refreshQr });
    refresh.click();
    await vi.advanceTimersByTimeAsync(0);
    expect(await screen.findByRole("img", { name: text.qrLabel })).toBeTruthy();
    expect(port.calls.getQr).toBe(1);
  }));

it("unlinks connected only after the confirm press", () =>
  scenario(async () => {
    const port = createFakeWhatsappPort({ disconnectOutcome: UNLINKED });
    render(() => <CrmWhatsappPanel port={port} text={text} initialStatus={CONNECTED} />);
    expect(await screen.findByText(text.statusLabel.connected)).toBeTruthy();
    const unlink = await screen.findByRole("button", { name: text.actionLabel.unlink });
    unlink.click();
    expect(await screen.findByText(text.confirmUnlinkText)).toBeTruthy();
    expect(port.calls.disconnect).toBe(0);
    const confirm = await screen.findByRole("button", { name: text.actionLabel.confirmUnlink });
    confirm.click();
    expect(await screen.findByText(text.statusLabel.unlinked)).toBeTruthy();
    expect(port.calls.disconnect).toBe(1);
  }));

it("reconnects from disconnected", () =>
  scenario(async () => {
    const port = createFakeWhatsappPort({ startOutcome: CONNECTED });
    render(() => <CrmWhatsappPanel port={port} text={text} initialStatus={DISCONNECTED} />);
    expect(await screen.findByText(text.statusLabel.disconnected)).toBeTruthy();
    const button = await screen.findByRole("button", { name: text.actionLabel.reconnect });
    button.click();
    expect(await screen.findByText(text.statusLabel.connected)).toBeTruthy();
    expect(port.calls.startLink).toBe(1);
  }));

it("shows the failure reason and relinks from its recovery button", () =>
  scenario(async () => {
    const port = createFakeWhatsappPort({ startOutcome: WAITING });
    render(() => <CrmWhatsappPanel port={port} text={text} initialStatus={FAILED_SESSION} />);
    expect(await screen.findByText(text.reasonText["session-failed"].message)).toBeTruthy();
    const button = await screen.findByRole("button", { name: text.reasonText["session-failed"].recoveryLabel });
    button.click();
    expect(await screen.findByText(text.statusLabel["waiting-scan"])).toBeTruthy();
    expect(port.calls.startLink).toBe(1);
    expect(port.calls.getStatus).toBe(0);
  }));

it("checks again instead of linking when the gateway is inactive", () =>
  scenario(async () => {
    const port = createFakeWhatsappPort({ status: UNLINKED });
    render(() => (
      <CrmWhatsappPanel
        port={port}
        text={text}
        initialStatus={{ state: "failed", reason: "gateway-inactive", qr: null }}
      />
    ));
    expect(await screen.findByText(text.reasonText["gateway-inactive"].message)).toBeTruthy();
    const button = await screen.findByRole("button", { name: text.reasonText["gateway-inactive"].recoveryLabel });
    button.click();
    expect(await screen.findByText(text.statusLabel.unlinked)).toBeTruthy();
    expect(port.calls.getStatus).toBe(1);
    expect(port.calls.startLink).toBe(0);
  }));

it("follows a pushed connected event without polling", () =>
  scenario(async () => {
    const port = createFakeWhatsappPort({ status: WAITING });
    render(() => <CrmWhatsappPanel port={port} text={text} initialStatus={WAITING} pollIntervalMs={60_000} />);
    expect(await screen.findByRole("img", { name: text.qrLabel })).toBeTruthy();
    port.emit(CONNECTED);
    expect(await screen.findByText(text.statusLabel.connected)).toBeTruthy();
    expect(screen.queryByRole("img", { name: text.qrLabel })).toBeNull();
  }));

it("shows neutral checking before the first read, never a stale failure", () =>
  scenario(async () => {
    const resolveBox: { resolve: ((status: typeof UNLINKED) => void) | null } = { resolve: null };
    const port = createFakeWhatsappPort();
    port.getStatus = () =>
      new Promise((resolve) => {
        resolveBox.resolve = resolve;
      });
    render(() => <CrmWhatsappPanel port={port} text={text} />);
    expect(await screen.findByText(text.checkingLabel)).toBeTruthy();
    expect(screen.queryByText(text.statusLabel.failed)).toBeNull();
    expect(screen.queryByText(text.reasonText["gateway-inactive"].message)).toBeNull();
    resolveBox.resolve?.(UNLINKED);
    expect(await screen.findByText(text.statusLabel.unlinked)).toBeTruthy();
  }));

it("watchdog ends Working with a recovery button when a read never answers", () =>
  scenario(async () => {
    vi.useFakeTimers();
    const port = createFakeWhatsappPort();
    port.getStatus = () => new Promise(() => undefined);
    render(() => <CrmWhatsappPanel port={port} text={text} actionTimeoutMs={1000} />);
    expect(await screen.findByText(text.checkingLabel)).toBeTruthy();
    await vi.advanceTimersByTimeAsync(1000);
    expect(await screen.findByText(text.statusLabel.failed)).toBeTruthy();
    expect(await screen.findByRole("button", { name: text.reasonText.unknown.recoveryLabel })).toBeTruthy();
  }));

it("activation event replaces a stale gateway-inactive failure without a press", () =>
  scenario(async () => {
    const port = createFakeWhatsappPort({ status: UNLINKED });
    render(() => (
      <CrmWhatsappPanel
        port={port}
        text={text}
        initialStatus={{ state: "failed", reason: "gateway-inactive", qr: null }}
      />
    ));
    expect(await screen.findByText(text.reasonText["gateway-inactive"].message)).toBeTruthy();
    port.emit(UNLINKED);
    expect(await screen.findByText(text.statusLabel.unlinked)).toBeTruthy();
    expect(screen.queryByText(text.reasonText["gateway-inactive"].message)).toBeNull();
  }));
