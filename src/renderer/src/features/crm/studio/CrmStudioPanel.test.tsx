// Narrow DOM proof for the Studio panel. Behavior assertions only.

import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { expect, it, vi } from "vitest";
import { CrmStudioPanel } from "./CrmStudioPanel";
import {
  ACTIVE_OVERVIEW,
  CAMPAIGN_ID,
  createFakeStudioPort,
  INACTIVE_OVERVIEW,
  LEAD_COLD,
  LEAD_WARM,
  studioFixtureText,
} from "./studio-fixtures";

async function scenario(body: () => Promise<void>): Promise<void> {
  try {
    await body();
  } finally {
    cleanup();
  }
}

const text = studioFixtureText;

it("inactive CRM shows the honest state and no table", () =>
  scenario(async () => {
    const port = createFakeStudioPort(INACTIVE_OVERVIEW);
    render(() => <CrmStudioPanel port={port} text={text} />);
    expect(await screen.findByText(text.inactiveTitle)).toBeTruthy();
    expect(await screen.findByText(text.inactiveBody)).toBeTruthy();
    expect(screen.queryByRole("table")).toBeNull();
    const refresh = await screen.findByRole("button", { name: text.refresh });
    refresh.click();
    expect(await screen.findByText(text.inactiveTitle)).toBeTruthy();
    expect(port.calls.overview).toBe(2);
  }));

it("active CRM shows funnel, leads, segment, campaign, and draft", () =>
  scenario(async () => {
    const port = createFakeStudioPort();
    render(() => <CrmStudioPanel port={port} text={text} initialOverview={ACTIVE_OVERVIEW} />);
    expect(await screen.findByText(text.funnelHeading)).toBeTruthy();
    expect(await screen.findByText(LEAD_COLD.name)).toBeTruthy();
    expect(await screen.findByText(LEAD_WARM.name)).toBeTruthy();
    expect(screen.getAllByText("Segmen Sintetis").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Campaign Sintetis").length).toBeGreaterThan(0);
    expect(await screen.findByText(text.draftFor(LEAD_COLD.name))).toBeTruthy();
    expect(await screen.findByText("Halo, draf sintetis yang belum terkirim.")).toBeTruthy();
    expect(screen.getAllByText(text.invalidPhone).length).toBeGreaterThan(0);
  }));

it("stage and campaign filters reload the lead table", () =>
  scenario(async () => {
    const port = createFakeStudioPort();
    render(() => <CrmStudioPanel port={port} text={text} initialOverview={ACTIVE_OVERVIEW} />);
    expect(await screen.findByText(LEAD_COLD.name)).toBeTruthy();

    const stageTrigger = await screen.findByRole("button", { name: /Semua tahapan/ });
    stageTrigger.focus();
    fireEvent.keyDown(stageTrigger, { key: "ArrowDown" });
    const warmOption = await screen.findByRole("option", { name: text.stageLabel.warm });
    fireEvent.click(warmOption);
    expect(await screen.findByText(LEAD_WARM.name)).toBeTruthy();
    await vi.waitFor(() => expect(screen.queryByText(LEAD_COLD.name)).toBeNull());
    expect(port.calls.leads.at(-1)).toEqual({ stage: "warm", campaignId: null });

    const campaignTrigger = await screen.findByRole("button", { name: /Semua campaign/ });
    campaignTrigger.focus();
    fireEvent.keyDown(campaignTrigger, { key: "ArrowDown" });
    const campaignOption = await screen.findByRole("option", { name: "Campaign Sintetis" });
    fireEvent.click(campaignOption);
    expect(await screen.findByText(text.emptyLeads)).toBeTruthy();
    expect(port.calls.leads.at(-1)).toEqual({ stage: "warm", campaignId: CAMPAIGN_ID });
  }));

it("lead detail opens with fields and messages, then closes", () =>
  scenario(async () => {
    const port = createFakeStudioPort();
    render(() => <CrmStudioPanel port={port} text={text} initialOverview={ACTIVE_OVERVIEW} />);
    expect(await screen.findByText(LEAD_COLD.name)).toBeTruthy();
    const detailButtons = await screen.findAllByRole("button", { name: text.viewDetail });
    detailButtons[0]?.click();
    expect(await screen.findByText("Alasan sintetis")).toBeTruthy();
    expect(await screen.findByText("Balasan sintetis dari lead.")).toBeTruthy();
    expect(port.calls.lead).toEqual([LEAD_COLD.id]);
    const close = await screen.findByRole("button", { name: text.closeDetail });
    close.click();
    await vi.waitFor(() => expect(screen.queryByText("Alasan sintetis")).toBeNull());
  }));
