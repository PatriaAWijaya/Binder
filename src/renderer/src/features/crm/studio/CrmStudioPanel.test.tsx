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

it("approving a draft asks first, then queues through the port", () =>
  scenario(async () => {
    const port = createFakeStudioPort();
    render(() => <CrmStudioPanel port={port} text={text} initialOverview={ACTIVE_OVERVIEW} />);
    const approve = await screen.findByRole("button", { name: text.action.approveDraft });
    approve.click();
    expect(await screen.findByText(text.action.confirmApproveTitle)).toBeTruthy();
    expect(port.calls.approveDraft).toEqual([]);
    const confirm = await screen.findByRole("button", { name: text.action.confirmApprove });
    confirm.click();
    expect(await screen.findByText(text.action.done.draftApproved)).toBeTruthy();
    expect(port.calls.approveDraft).toEqual([ACTIVE_OVERVIEW.drafts[0]?.id]);
  }));

it("rejecting a draft runs at once through the port", () =>
  scenario(async () => {
    const port = createFakeStudioPort();
    render(() => <CrmStudioPanel port={port} text={text} initialOverview={ACTIVE_OVERVIEW} />);
    const reject = await screen.findByRole("button", { name: text.action.rejectDraft });
    reject.click();
    expect(await screen.findByText(text.action.done.draftRejected)).toBeTruthy();
    expect(port.calls.rejectDraft).toEqual([ACTIVE_OVERVIEW.drafts[0]?.id]);
  }));

it("lead detail shows stage and segment actions and removes a segment", () =>
  scenario(async () => {
    const port = createFakeStudioPort();
    render(() => <CrmStudioPanel port={port} text={text} initialOverview={ACTIVE_OVERVIEW} />);
    const detailButtons = await screen.findAllByRole("button", { name: text.viewDetail });
    detailButtons[0]?.click();
    expect(await screen.findByText(text.action.stageHeading)).toBeTruthy();
    expect(await screen.findByRole("heading", { name: text.action.segmentHeading })).toBeTruthy();
    const remove = await screen.findByRole("button", { name: text.action.removeNamedSegment("Segmen Sintetis") });
    remove.click();
    expect(await screen.findByText(text.action.done.segmentRemoved)).toBeTruthy();
    expect(port.calls.removeSegment).toEqual([
      { leadId: LEAD_COLD.id, segmentId: "22222222-2222-4222-8222-222222222222" },
    ]);
  }));

it("clean install shows honest empty state with scrape action, not a blank page", () =>
  scenario(async () => {
    const emptyOverview = {
      state: "active" as const,
      funnel: { cold: 0, warm: 0, hot: 0, tunda: 0, blokir: 0, invalid: 0, total: 0 },
      segments: [],
      campaigns: [],
      drafts: [],
    };
    const port = createFakeStudioPort(emptyOverview);
    render(() => (
      <CrmStudioPanel
        port={port}
        text={text}
        initialOverview={emptyOverview}
        initialLeads={{ state: "active", total: 0, leads: [] }}
      />
    ));
    expect(await screen.findByText(text.funnelHeading)).toBeTruthy();
    expect(await screen.findByText(text.emptyAllLeads)).toBeTruthy();
    expect(await screen.findByText(text.emptyAllLeadsAction)).toBeTruthy();
    expect(await screen.findByText(text.emptySegments)).toBeTruthy();
    expect(await screen.findByText(text.emptyCampaigns)).toBeTruthy();
    expect(await screen.findByText(text.emptyDrafts)).toBeTruthy();
  }));
