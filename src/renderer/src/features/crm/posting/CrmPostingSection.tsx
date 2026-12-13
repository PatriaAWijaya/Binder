// Scheduled posting on the local CRM Studio page. Posting runs on this
// computer, so joined servers and the web client never show this
// section. Schedules, channel state, cap used today, and the shared
// send gate only. No platform token crosses.

import { useText } from "@openbot/ui/text";
import type { JSX } from "@solidjs/web";
import { appPort } from "../../../app-port";
import { CrmPostingPanel } from "./CrmPostingPanel";
import type { CrmPostingText, PostingPort } from "./posting-port";

function createCrmPostingPort(): PostingPort {
  const port = appPort();
  return {
    getPosting: () => port.getCrmPosting(),
    createPosting: (input) => port.createCrmPosting(input),
    updatePosting: (input) => port.updateCrmPosting(input),
    approvePosting: (id) => port.approveCrmPosting({ id }),
    cancelPosting: (id) => port.cancelCrmPosting({ id }),
    publishNowPosting: (id) => port.publishNowCrmPosting({ id }),
    setSendGate: (input) => port.setCrmSendGate(input),
  };
}

export function CrmPostingSection(): JSX.Element {
  const { t } = useText();
  const text: CrmPostingText = {
    title: t("crm.posting.title"),
    intro: t("crm.posting.intro"),
    windowNote: t("crm.posting.windowNote"),
    approvalNote: t("crm.posting.approvalNote"),
    mediaNote: t("crm.posting.mediaNote"),
    loading: t("crm.posting.loading"),
    inactive: t("crm.posting.inactive"),
    failed: t("crm.posting.failed"),
    refreshButton: t("crm.posting.refreshButton"),
    channelLabel: t("crm.posting.channelLabel"),
    targetLabel: t("crm.posting.targetLabel"),
    bodyLabel: t("crm.posting.bodyLabel"),
    mediaLabel: t("crm.posting.mediaLabel"),
    timeLabel: t("crm.posting.timeLabel"),
    saveDraftButton: t("crm.posting.saveDraftButton"),
    approveScheduleButton: t("crm.posting.approveScheduleButton"),
    saveEditButton: t("crm.posting.saveEditButton"),
    cancelEditButton: t("crm.posting.cancelEditButton"),
    editButton: t("crm.posting.editButton"),
    approveButton: t("crm.posting.approveButton"),
    cancelButton: t("crm.posting.cancelButton"),
    publishNowButton: t("crm.posting.publishNowButton"),
    empty: t("crm.posting.empty"),
    gateTitle: t("crm.posting.gateTitle"),
    gateKillOn: t("crm.posting.gateKillOn"),
    gateKillOff: t("crm.posting.gateKillOff"),
    gateKillOnButton: t("crm.posting.gateKillOnButton"),
    gateKillOffButton: t("crm.posting.gateKillOffButton"),
    capLabel: t("crm.posting.capLabel"),
    capSaveButton: t("crm.posting.capSaveButton"),
    capUsedLine: (used, cap) => t("crm.posting.capUsedLine", { used, cap }),
    channelName: {
      threads: t("crm.posting.channel.threads"),
      telegram: t("crm.posting.channel.telegram"),
      whatsapp: t("crm.posting.channel.whatsapp"),
      facebook: t("crm.posting.channel.facebook"),
      instagram: t("crm.posting.channel.instagram"),
      linkedin: t("crm.posting.channel.linkedin"),
      tiktok: t("crm.posting.channel.tiktok"),
    },
    connectedLabel: t("crm.posting.connected"),
    notConnectedLabel: t("crm.posting.notConnected"),
    notAvailableLabel: t("crm.posting.notAvailable"),
    stateLabel: {
      draf: t("crm.posting.state.draf"),
      menunggu: t("crm.posting.state.menunggu"),
      menerbitkan: t("crm.posting.state.menerbitkan"),
      terbit: t("crm.posting.state.terbit"),
      gagal: t("crm.posting.state.gagal"),
      dibatalkan: t("crm.posting.state.dibatalkan"),
      terlewat: t("crm.posting.state.terlewat"),
    },
    lateLabel: t("crm.posting.late"),
    attemptsLine: (attempts) => t("crm.posting.attempts", { attempts }),
    actionFailed: t("crm.posting.actionFailed"),
    savedDraft: t("crm.posting.savedDraft"),
    savedApproved: t("crm.posting.savedApproved"),
    savedEdit: t("crm.posting.savedEdit"),
    done: t("crm.posting.done"),
    reasonLabel: {
      inactive: t("crm.posting.reason.inactive"),
      invalid: t("crm.posting.reason.invalid"),
      duplicate: t("crm.posting.reason.duplicate"),
      "not-found": t("crm.posting.reason.notFound"),
      "not-draft": t("crm.posting.reason.notDraft"),
      "outside-window": t("crm.posting.reason.outsideWindow"),
      "media-not-allowed": t("crm.posting.reason.mediaNotAllowed"),
      unknown: t("crm.posting.reason.unknown"),
    },
  };
  return <CrmPostingPanel port={createCrmPostingPort()} text={text} />;
}
