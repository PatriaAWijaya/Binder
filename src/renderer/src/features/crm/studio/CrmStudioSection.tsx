// The local CRM Studio surface on the plugin page, below the activation,
// licence, and WhatsApp panels. It builds the real port from the IPC
// commands and the panel text from the i18n catalog. The data is local to
// this computer because the bundled services run on this computer. The
// marketplace model only offers this section on the local surface, never
// for a joined server or the web client, which keep the previous CRM
// surface.

import { useText } from "@openbot/ui/text";
import type { JSX } from "@solidjs/web";
import { appPort } from "../../../app-port";
import { CrmStudioPanel, type CrmStudioText } from "./CrmStudioPanel";
import type { StudioPort } from "./studio-port";

function createCrmStudioPort(): StudioPort {
  const port = appPort();
  return {
    getOverview: () => port.getCrmStudioOverview(),
    getLeads: (input) => port.getCrmStudioLeads(input),
    getLead: (leadId) => port.getCrmStudioLead({ leadId }),
    setStage: (input) => port.setCrmStudioLeadStage(input),
    addSegment: (input) => port.addCrmStudioLeadSegment(input),
    removeSegment: (input) => port.removeCrmStudioLeadSegment(input),
    approveDraft: (draftId) => port.approveCrmStudioDraft({ draftId }),
    rejectDraft: (draftId) => port.rejectCrmStudioDraft({ draftId }),
  };
}

export function CrmStudioSection(props: { view?: "full" | "database" | "campaigns" } = {}): JSX.Element {
  const { t, format } = useText();
  const channelLabel = (value: string): string => {
    switch (value) {
      case "whatsapp":
        return t("crm.studio.channel.whatsapp");
      case "telegram":
        return t("crm.studio.channel.telegram");
      case "messenger":
        return t("crm.studio.channel.messenger");
      case "instagram":
        return t("crm.studio.channel.instagram");
      default:
        return value;
    }
  };
  const campaignStatusLabel = (value: string): string => {
    switch (value) {
      case "draft":
        return t("crm.studio.campaignStatus.draft");
      case "berjalan":
        return t("crm.studio.campaignStatus.running");
      case "berhenti":
        return t("crm.studio.campaignStatus.stopped");
      case "selesai":
        return t("crm.studio.campaignStatus.done");
      default:
        return value;
    }
  };
  const directionLabel = (value: string): string => {
    if (value === "keluar") return t("crm.studio.direction.out");
    if (value === "masuk") return t("crm.studio.direction.in");
    return value;
  };
  const messageStatusLabel = (value: string): string => {
    switch (value) {
      case "draf":
        return t("crm.studio.messageStatus.draft");
      case "terkirim":
        return t("crm.studio.messageStatus.sent");
      case "dibaca":
        return t("crm.studio.messageStatus.read");
      case "dibalas":
        return t("crm.studio.messageStatus.replied");
      case "gagal":
        return t("crm.studio.messageStatus.failed");
      case "antrean":
        return t("crm.studio.messageStatus.queued");
      case "ditolak":
        return t("crm.studio.messageStatus.rejected");
      default:
        return value;
    }
  };
  const text: CrmStudioText = {
    title: t("crm.studio.title"),
    description: t("crm.studio.description"),
    loading: t("crm.studio.loading"),
    inactiveTitle: t("crm.studio.inactiveTitle"),
    inactiveBody: t("crm.studio.inactiveBody"),
    failedTitle: t("crm.studio.failedTitle"),
    failedBody: t("crm.studio.failedBody"),
    refresh: t("crm.studio.refresh"),
    funnelHeading: t("crm.studio.funnelHeading"),
    totalLeads: t("crm.studio.totalLeads"),
    stageLabel: {
      all: t("crm.studio.stage.all"),
      cold: t("crm.studio.stage.cold"),
      warm: t("crm.studio.stage.warm"),
      hot: t("crm.studio.stage.hot"),
      tunda: t("crm.studio.stage.tunda"),
      blokir: t("crm.studio.stage.blokir"),
      invalid: t("crm.studio.stage.invalid"),
      none: t("crm.studio.stage.none"),
    },
    leadsHeading: t("crm.studio.leadsHeading"),
    stageFilterLabel: t("crm.studio.stageFilterLabel"),
    campaignFilterLabel: t("crm.studio.campaignFilterLabel"),
    allCampaigns: t("crm.studio.allCampaigns"),
    leadCount: (shown, total) => t("crm.studio.leadCount", { shown, total }),
    column: {
      name: t("crm.studio.column.name"),
      stage: t("crm.studio.column.stage"),
      campaign: t("crm.studio.column.campaign"),
      score: t("crm.studio.column.score"),
      phone: t("crm.studio.column.phone"),
      otherPhone: t("crm.studio.column.otherPhone"),
      email: t("crm.studio.column.email"),
      website: t("crm.studio.column.website"),
      social: t("crm.studio.column.social"),
      address: t("crm.studio.column.address"),
      city: t("crm.studio.column.city"),
      category: t("crm.studio.column.category"),
      source: t("crm.studio.column.source"),
      action: t("crm.studio.column.action"),
    },
    viewDetail: t("crm.studio.viewDetail"),
    detailHeading: t("crm.studio.detailHeading"),
    closeDetail: t("crm.studio.closeDetail"),
    detailLoading: t("crm.studio.detailLoading"),
    detailMissing: t("crm.studio.detailMissing"),
    field: {
      phone: t("crm.studio.column.phone"),
      otherPhone: t("crm.studio.column.otherPhone"),
      email: t("crm.studio.column.email"),
      website: t("crm.studio.column.website"),
      social: t("crm.studio.column.social"),
      address: t("crm.studio.column.address"),
      city: t("crm.studio.column.city"),
      category: t("crm.studio.column.category"),
      source: t("crm.studio.column.source"),
      stage: t("crm.studio.column.stage"),
      campaign: t("crm.studio.column.campaign"),
      score: t("crm.studio.column.score"),
      reason: t("crm.studio.field.reason"),
      cta: t("crm.studio.field.cta"),
      conversationStep: t("crm.studio.field.conversationStep"),
      segments: t("crm.studio.field.segments"),
      updatedAt: t("crm.studio.field.updatedAt"),
    },
    validPhone: t("crm.studio.validPhone"),
    invalidPhone: t("crm.studio.invalidPhone"),
    noValue: t("crm.studio.noValue"),
    messagesHeading: t("crm.studio.messagesHeading"),
    noMessages: t("crm.studio.noMessages"),
    directionLabel,
    messageStatusLabel,
    segmentsHeading: t("crm.studio.segmentsHeading"),
    segmentColumn: {
      name: t("crm.studio.segmentColumn.name"),
      leads: t("crm.studio.segmentColumn.leads"),
    },
    emptySegments: t("crm.studio.emptySegments"),
    campaignsHeading: t("crm.studio.campaignsHeading"),
    campaignColumn: {
      name: t("crm.studio.campaignColumn.name"),
      channel: t("crm.studio.campaignColumn.channel"),
      status: t("crm.studio.campaignColumn.status"),
      segment: t("crm.studio.campaignColumn.segment"),
      leads: t("crm.studio.campaignColumn.leads"),
    },
    emptyCampaigns: t("crm.studio.emptyCampaigns"),
    channelLabel,
    campaignStatusLabel,
    held: t("crm.studio.held"),
    action: {
      stageHeading: t("crm.studio.action.stageHeading"),
      newStageLabel: t("crm.studio.action.newStageLabel"),
      reasonLabel: t("crm.studio.action.reasonLabel"),
      chooseReason: t("crm.studio.action.chooseReason"),
      reasonLabelFor: {
        "asked-to-stop": t("crm.studio.action.reason.askedToStop"),
        "wrong-number": t("crm.studio.action.reason.wrongNumber"),
        "not-interested": t("crm.studio.action.reason.notInterested"),
        "asked-later": t("crm.studio.action.reason.askedLater"),
        "busy-now": t("crm.studio.action.reason.busyNow"),
        "waiting-decision": t("crm.studio.action.reason.waitingDecision"),
        other: t("crm.studio.action.reason.other"),
      },
      saveStage: t("crm.studio.action.saveStage"),
      confirmBlockTitle: t("crm.studio.action.confirmBlockTitle"),
      confirmBlockBody: t("crm.studio.action.confirmBlockBody"),
      confirmBlock: t("crm.studio.action.confirmBlock"),
      cancel: t("crm.studio.action.cancel"),
      segmentHeading: t("crm.studio.action.segmentHeading"),
      segmentLabel: t("crm.studio.action.segmentLabel"),
      chooseSegment: t("crm.studio.action.chooseSegment"),
      addToSegment: t("crm.studio.action.addToSegment"),
      removeFromSegment: t("crm.studio.action.removeFromSegment"),
      removeNamedSegment: (name) => t("crm.studio.action.removeNamedSegment", { name }),
      approveDraft: t("crm.studio.action.approveDraft"),
      rejectDraft: t("crm.studio.action.rejectDraft"),
      confirmApproveTitle: t("crm.studio.action.confirmApproveTitle"),
      confirmApproveBody: t("crm.studio.action.confirmApproveBody"),
      confirmApprove: t("crm.studio.action.confirmApprove"),
      working: t("crm.studio.action.working"),
      done: {
        stage: t("crm.studio.action.done.stage"),
        segmentAdded: t("crm.studio.action.done.segmentAdded"),
        segmentRemoved: t("crm.studio.action.done.segmentRemoved"),
        draftApproved: t("crm.studio.action.done.draftApproved"),
        draftRejected: t("crm.studio.action.done.draftRejected"),
      },
      failed: {
        inactive: t("crm.studio.action.failed.inactive"),
        "invalid-input": t("crm.studio.action.failed.invalidInput"),
        "lead-not-found": t("crm.studio.action.failed.leadNotFound"),
        "segment-not-found": t("crm.studio.action.failed.segmentNotFound"),
        "draft-not-found": t("crm.studio.action.failed.draftNotFound"),
        "reason-required": t("crm.studio.action.failed.reasonRequired"),
        "lead-held": t("crm.studio.action.failed.leadHeld"),
        "lead-blocked": t("crm.studio.action.failed.leadBlocked"),
        "lead-optout": t("crm.studio.action.failed.leadOptout"),
        "kill-switch": t("crm.studio.action.failed.killSwitch"),
        "rule-changed": t("crm.studio.action.failed.ruleChanged"),
        "draft-not-pending": t("crm.studio.action.failed.draftNotPending"),
        "already-in-segment": t("crm.studio.action.failed.alreadyInSegment"),
        "not-in-segment": t("crm.studio.action.failed.notInSegment"),
        unknown: t("crm.studio.action.failed.unknown"),
      },
    },
    draftsHeading: t("crm.studio.draftsHeading"),
    queueNote: t("crm.studio.queueNote"),
    queuedLabel: t("crm.studio.queuedLabel"),
    emptyDrafts: t("crm.studio.emptyDrafts"),
    draftFor: (leadName) => t("crm.studio.draftFor", { name: leadName }),
    emptyLeads: t("crm.studio.emptyLeads"),
    emptyAllLeads: t("crm.studio.emptyAllLeads"),
    emptyAllLeadsAction: t("crm.studio.emptyAllLeadsAction"),
  };
  return (
    <CrmStudioPanel
      view={props.view}
      port={createCrmStudioPort()}
      text={text}
      formatDateTime={(iso) => format.date(new Date(iso), { dateStyle: "medium", timeStyle: "short" })}
    />
  );
}
