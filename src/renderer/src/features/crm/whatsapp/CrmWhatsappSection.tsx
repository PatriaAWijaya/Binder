// The local WhatsApp link section on the CRM Studio plugin page, below the
// activation panel. It builds the real port from the IPC commands and the
// panel text from the i18n catalog. Linking is local to this computer
// because the gateway and its session store run on this computer. The
// marketplace model only offers this section on the local surface, never for
// a joined server or the web client, which keep the previous CRM surface.

import { useText } from "@openbot/ui/text";
import type { JSX } from "@solidjs/web";
import { appPort } from "../../../app-port";
import { CrmWhatsappPanel, type CrmWhatsappText } from "./CrmWhatsappPanel";
import type { WhatsappLinkPort } from "./whatsapp-port";

function createCrmWhatsappPort(): WhatsappLinkPort {
  const port = appPort();
  return {
    getStatus: () => port.getCrmWhatsappLink(),
    startLink: () => port.startCrmWhatsappLink(),
    getQr: () => port.getCrmWhatsappQr(),
    disconnect: () => port.disconnectCrmWhatsappLink(),
    subscribe: (listener) => port.onCrmWhatsappLinkStatus(listener),
  };
}

export function CrmWhatsappSection(): JSX.Element {
  const { t } = useText();
  const text: CrmWhatsappText = {
    title: t("crm.whatsapp.title"),
    description: t("crm.whatsapp.description"),
    statusHeading: t("crm.whatsapp.statusHeading"),
    statusLabel: {
      unlinked: t("crm.whatsapp.status.unlinked"),
      "waiting-scan": t("crm.whatsapp.status.waitingScan"),
      connected: t("crm.whatsapp.status.connected"),
      disconnected: t("crm.whatsapp.status.disconnected"),
      failed: t("crm.whatsapp.status.failed"),
    },
    statusDescription: {
      unlinked: t("crm.whatsapp.statusDescription.unlinked"),
      "waiting-scan": t("crm.whatsapp.statusDescription.waitingScan"),
      connected: t("crm.whatsapp.statusDescription.connected"),
      disconnected: t("crm.whatsapp.statusDescription.disconnected"),
      failed: t("crm.whatsapp.statusDescription.failed"),
    },
    waitingPreparing: t("crm.whatsapp.waitingPreparing"),
    checkingLabel: t("crm.whatsapp.status.checking"),
    checkingDescription: t("crm.whatsapp.statusDescription.checking"),
    stepsHeading: t("crm.whatsapp.stepsHeading"),
    stepOpen: t("crm.whatsapp.step.open"),
    stepLinked: t("crm.whatsapp.step.linked"),
    stepScan: t("crm.whatsapp.step.scan"),
    qrLabel: t("crm.whatsapp.qrLabel"),
    qrPreparing: t("crm.whatsapp.qrPreparing"),
    qrExpired: t("crm.whatsapp.qrExpired"),
    actionLabel: {
      link: t("crm.whatsapp.action.link"),
      reconnect: t("crm.whatsapp.action.reconnect"),
      refreshQr: t("crm.whatsapp.action.refreshQr"),
      unlink: t("crm.whatsapp.action.unlink"),
      confirmUnlink: t("crm.whatsapp.action.confirmUnlink"),
      cancel: t("crm.whatsapp.action.cancel"),
      cancelLinking: t("crm.whatsapp.action.cancelLinking"),
      busy: t("crm.whatsapp.action.busy"),
    },
    confirmUnlinkText: t("crm.whatsapp.confirmUnlink"),
    reasonText: {
      "gateway-inactive": {
        message: t("crm.whatsapp.reason.gatewayInactive"),
        recoveryLabel: t("crm.whatsapp.recovery.gatewayInactive"),
      },
      "gateway-unreachable": {
        message: t("crm.whatsapp.reason.gatewayUnreachable"),
        recoveryLabel: t("crm.whatsapp.recovery.gatewayUnreachable"),
      },
      "session-failed": {
        message: t("crm.whatsapp.reason.sessionFailed"),
        recoveryLabel: t("crm.whatsapp.recovery.sessionFailed"),
      },
      "passkey-required": {
        message: t("crm.whatsapp.reason.passkeyRequired"),
        recoveryLabel: t("crm.whatsapp.recovery.passkeyRequired"),
      },
      "unlink-incomplete": {
        message: t("crm.whatsapp.reason.unlinkIncomplete"),
        recoveryLabel: t("crm.whatsapp.recovery.unlinkIncomplete"),
      },
      unknown: {
        message: t("crm.whatsapp.reason.unknown"),
        recoveryLabel: t("crm.whatsapp.recovery.unknown"),
      },
    },
  };
  return <CrmWhatsappPanel port={createCrmWhatsappPort()} text={text} />;
}
