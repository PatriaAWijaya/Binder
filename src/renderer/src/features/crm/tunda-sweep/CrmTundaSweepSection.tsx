// The 14 day Tunda sweep on the local CRM Studio page. The sweep runs on
// this computer, so joined servers and the web client never show this
// section. Counts and the last sweep state only.

import { useText } from "@openbot/ui/text";
import type { JSX } from "@solidjs/web";
import { appPort } from "../../../app-port";
import { CrmTundaSweepPanel } from "./CrmTundaSweepPanel";
import type { CrmTundaSweepText, TundaSweepPort } from "./tunda-sweep-port";

function createCrmTundaSweepPort(): TundaSweepPort {
  const port = appPort();
  return {
    getSweep: () => port.getCrmTundaSweep(),
    runSweep: () => port.runCrmTundaSweep(),
  };
}

export function CrmTundaSweepSection(): JSX.Element {
  const { t } = useText();
  const text: CrmTundaSweepText = {
    title: t("crm.tundaSweep.title"),
    intro: t("crm.tundaSweep.intro"),
    loading: t("crm.tundaSweep.loading"),
    runButton: t("crm.tundaSweep.runButton"),
    refreshButton: t("crm.tundaSweep.refreshButton"),
    inactive: t("crm.tundaSweep.inactive"),
    failed: t("crm.tundaSweep.failed"),
    scheduleNote: t("crm.tundaSweep.scheduleNote"),
    sentNote: t("crm.tundaSweep.sentNote"),
    actionFailed: t("crm.tundaSweep.actionFailed"),
    queuedDone: t("crm.tundaSweep.queuedDone"),
    alreadyQueued: t("crm.tundaSweep.alreadyQueued"),
    neverRun: t("crm.tundaSweep.neverRun"),
    lastSweepLabel: t("crm.tundaSweep.lastSweepLabel"),
    countsLine: (notDue, due, drafted, held, blocked, optout, sent) =>
      t("crm.tundaSweep.countsLine", { notDue, due, drafted, held, blocked, optout, sent }),
    stateLabel: {
      antre: t("crm.tundaSweep.stateQueued"),
      berjalan: t("crm.tundaSweep.stateRunning"),
      jeda: t("crm.tundaSweep.statePaused"),
      selesai: t("crm.tundaSweep.stateDone"),
      gagal: t("crm.tundaSweep.stateFailed"),
      dibatalkan: t("crm.tundaSweep.stateCancelled"),
    },
  };
  return <CrmTundaSweepPanel port={createCrmTundaSweepPort()} text={text} />;
}
