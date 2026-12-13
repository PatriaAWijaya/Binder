// Campaign batches on the local CRM Studio page. Batches run on this
// computer, so joined servers and the web client never show this section.
// Batch rows, honest states, and counts only.

import { useText } from "@openbot/ui/text";
import type { JSX } from "@solidjs/web";
import { appPort } from "../../../app-port";
import type { BatchesPort, CrmBatchesText } from "./batches-port";
import { CrmBatchesPanel } from "./CrmBatchesPanel";

function createCrmBatchesPort(): BatchesPort {
  const port = appPort();
  return {
    getBatches: () => port.getCrmBatches(),
    planBatches: (campaignId, batchSize) => port.planCrmBatches({ campaignId, batchSize }),
    approveBatches: (campaignId) => port.approveCrmBatches({ campaignId }),
    setKillSwitch: (campaignId, on) => port.setCrmKillSwitch({ campaignId, on }),
  };
}

export function CrmBatchesSection(): JSX.Element {
  const { t } = useText();
  const text: CrmBatchesText = {
    title: t("crm.batches.title"),
    intro: t("crm.batches.intro"),
    loading: t("crm.batches.loading"),
    campaignLabel: t("crm.batches.campaignLabel"),
    batchSizeLabel: t("crm.batches.batchSizeLabel"),
    planButton: t("crm.batches.planButton"),
    approveButton: t("crm.batches.approveButton"),
    killOnButton: t("crm.batches.killOnButton"),
    killOffButton: t("crm.batches.killOffButton"),
    refreshButton: t("crm.batches.refreshButton"),
    empty: t("crm.batches.empty"),
    inactive: t("crm.batches.inactive"),
    failed: t("crm.batches.failed"),
    approvalNote: t("crm.batches.approvalNote"),
    quietNote: t("crm.batches.quietNote"),
    killNote: t("crm.batches.killNote"),
    sentNote: t("crm.batches.sentNote"),
    postingLink: t("crm.batches.postingLink"),
    actionFailed: t("crm.batches.actionFailed"),
    approveDone: t("crm.batches.approveDone"),
    killDone: t("crm.batches.killDone"),
    killOffDone: t("crm.batches.killOffDone"),
    planDone: (batches, eligible, held, blocked, optout) =>
      t("crm.batches.planDone", { batches, eligible, held, blocked, optout }),
    batchLabel: (batch, size) => t("crm.batches.batchLabel", { batch, size }),
    countsLine: (drafted, held, blocked, optout, sent) =>
      t("crm.batches.countsLine", { drafted, held, blocked, optout, sent }),
    stateLabel: {
      antre: t("crm.batches.stateQueued"),
      "menunggu-approval": t("crm.batches.stateWaitingApproval"),
      berjalan: t("crm.batches.stateRunning"),
      selesai: t("crm.batches.stateDone"),
      ditahan: t("crm.batches.stateHeld"),
      gagal: t("crm.batches.stateFailed"),
    },
    reasonLabel: {
      batch_awaiting_approval: t("crm.batches.reasonApproval"),
      batch_kill_switch: t("crm.batches.reasonKill"),
      batch_quiet_hours: t("crm.batches.reasonQuiet"),
      batch_waiting_previous: t("crm.batches.reasonPrevious"),
      batch_previous_failed: t("crm.batches.reasonPreviousFailed"),
      batch_global_kill_switch: t("crm.batches.reasonGlobalKill"),
      unknown: t("crm.batches.reasonUnknown"),
    },
  };
  return <CrmBatchesPanel port={createCrmBatchesPort()} text={text} />;
}
