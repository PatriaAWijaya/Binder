// Shell proof: rail navigation, honest empty charts, filled synthetic
// charts, and real actions through the fake port. Synthetic data stays in
// this test. The shipped build seeds nothing.

import { cleanup, render, screen } from "@solidjs/testing-library";
import { expect, it } from "vitest";
import { CrmStudioShellPanel } from "./CrmStudioShellPanel";
import { createFakeShellPort, EMPTY_OVERVIEW, FILLED_OVERVIEW, shellFixtureText } from "./shell-fixtures";

async function scenario(body: () => Promise<void>): Promise<void> {
  try {
    await body();
  } finally {
    cleanup();
  }
}

const text = shellFixtureText;
const areas = {
  activation: <p>Aktivasi sintetis</p>,
  databaseArea: <p>Area database sintetis</p>,
  campaignArea: <p>Area campaign sintetis</p>,
  settingArea: <p>Area setting sintetis</p>,
};

it("empty dashboard shows zero charts and next actions, no dummy rows", () =>
  scenario(async () => {
    const port = createFakeShellPort(false);
    render(() => (
      <CrmStudioShellPanel
        port={port}
        text={text}
        {...areas}
        initialOverview={EMPTY_OVERVIEW}
        initialWhatsapp={{ state: "unlinked", reason: null, qr: null }}
        initialLicence={{ state: "owner", tier: null, accounts: null, expiresAt: null, reason: null }}
        initialBatches={{ state: "active", campaigns: [], batches: [] }}
      />
    ));
    expect(await screen.findByText(text.connectedAccounts)).toBeTruthy();
    expect(await screen.findByText("1/2")).toBeTruthy();
    expect(await screen.findByText(text.emptyProjects)).toBeTruthy();
    expect(await screen.findByText(text.emptyDatabases)).toBeTruthy();
    expect(await screen.findByText(text.emptyInbox)).toBeTruthy();
    expect(screen.queryByText("Project Sintetis")).toBeNull();
    expect(screen.queryByText("Lead Sintetis")).toBeNull();
  }));

it("filled dashboard charts real synthetic counts and rail pages work", () =>
  scenario(async () => {
    const port = createFakeShellPort(true);
    render(() => (
      <CrmStudioShellPanel
        port={port}
        text={text}
        {...areas}
        initialOverview={FILLED_OVERVIEW}
        initialWhatsapp={{ state: "unlinked", reason: null, qr: null }}
        initialLicence={{ state: "owner", tier: null, accounts: null, expiresAt: null, reason: null }}
        initialBatches={{ state: "active", campaigns: [], batches: [] }}
      />
    ));
    expect(await screen.findByText("Project Sintetis")).toBeTruthy();
    expect(await screen.findByText(/Cold 2/)).toBeTruthy();
    expect(screen.getAllByText(/Database Sintetis/).length).toBeGreaterThan(0);
    expect(await screen.findByText("Lead Sintetis")).toBeTruthy();

    (await screen.findByRole("button", { name: text.database })).click();
    expect(await screen.findByText("Area database sintetis")).toBeTruthy();
    expect(await screen.findByText(text.scrapeData)).toBeTruthy();
    (await screen.findByRole("button", { name: text.scrape })).click();
    expect(await screen.findByText(text.scrapeQueued(1, 1))).toBeTruthy();
    expect(port.calls).toContain("scrapeAll");

    (await screen.findByRole("button", { name: text.campaign })).click();
    expect(await screen.findByText("Area campaign sintetis")).toBeTruthy();
    expect(await screen.findByText(text.mediaLinkNote)).toBeTruthy();
    (await screen.findByRole("button", { name: text.runCampaign })).click();
    expect(await screen.findByText(text.runDone(1, 4))).toBeTruthy();
    expect(port.calls).toContain("planBatches");

    (await screen.findByRole("button", { name: text.chat })).click();
    expect(await screen.findByText(text.inboxPerFunnel)).toBeTruthy();
    (await screen.findByRole("button", { name: /Lead Sintetis/ })).click();
    expect(await screen.findByText(text.guardrailNote)).toBeTruthy();
    (await screen.findByRole("button", { name: text.approveDraft })).click();
    expect(port.calls).toContain("approveDraft");

    (await screen.findByRole("button", { name: text.setting })).click();
    expect(await screen.findByText("Area setting sintetis")).toBeTruthy();

    (await screen.findByRole("button", { name: text.dashboard })).click();
    expect(await screen.findByText(text.connectedAccounts)).toBeTruthy();
  }));
