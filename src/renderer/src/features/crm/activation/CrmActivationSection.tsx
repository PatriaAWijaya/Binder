// The local CRM Studio activation section on the plugin page. It builds the
// real activation port from the IPC commands and the panel text from the i18n
// catalog. Activation is local to this computer because the bundled services
// run on this computer. The marketplace model only offers this section on the
// local surface, never for a joined server.

import type { CrmStudioStatus } from "@openbot/contracts/ipc";
import { useText } from "@openbot/ui/text";
import type { JSX } from "@solidjs/web";
import { appPort } from "../../../app-port";
import type { ActivationState } from "./activation-machine";
import type { ActivationPort } from "./activation-port";
import { CrmActivationPanel, type CrmActivationText } from "./CrmActivationPanel";

function toActivationState(status: CrmStudioStatus): ActivationState {
  return {
    status: status.state,
    reason: status.state === "failed" ? (status.reason ?? "unknown") : null,
  };
}

function createCrmActivationPort(): ActivationPort {
  const port = appPort();
  return {
    getStatus: async () => toActivationState(await port.getCrmActivation()),
    activate: async () => toActivationState(await port.activateCrm()),
    retry: async () => toActivationState(await port.retryCrmActivation()),
    recover: async (reason) => toActivationState(await port.recoverCrmActivation(reason)),
    open: async () => {
      await port.openCrmStudio();
    },
    subscribe: (listener) => port.onCrmActivationStatus((status) => listener(toActivationState(status))),
  };
}

export function CrmActivationSection(): JSX.Element {
  const { t } = useText();
  const text: CrmActivationText = {
    title: t("crm.activation.title"),
    description: t("crm.activation.description"),
    statusHeading: t("crm.activation.statusHeading"),
    statusLabel: {
      inactive: t("crm.activation.status.inactive"),
      starting: t("crm.activation.status.starting"),
      active: t("crm.activation.status.active"),
      failed: t("crm.activation.status.failed"),
    },
    statusDescription: {
      inactive: t("crm.activation.statusDescription.inactive"),
      starting: t("crm.activation.statusDescription.starting"),
      active: t("crm.activation.statusDescription.active"),
      failed: t("crm.activation.statusDescription.failed"),
    },
    actionLabel: {
      activate: t("crm.activation.action.activate"),
      starting: t("crm.activation.action.starting"),
      open: t("crm.activation.action.open"),
    },
    reasonText: {
      unreachable: {
        message: t("crm.activation.reason.unreachable"),
        recoveryLabel: t("crm.activation.recovery.unreachable"),
      },
      "wrong-service": {
        message: t("crm.activation.reason.wrongService"),
        recoveryLabel: t("crm.activation.recovery.wrongService"),
      },
      timeout: {
        message: t("crm.activation.reason.timeout"),
        recoveryLabel: t("crm.activation.recovery.timeout"),
      },
      "port-in-use": {
        message: t("crm.activation.reason.portInUse"),
        recoveryLabel: t("crm.activation.recovery.portInUse"),
      },
      "storage-full": {
        message: t("crm.activation.reason.storageFull"),
        recoveryLabel: t("crm.activation.recovery.storageFull"),
      },
      "data-unreadable": {
        message: t("crm.activation.reason.dataUnreadable"),
        recoveryLabel: t("crm.activation.recovery.dataUnreadable"),
      },
      "license-expired": {
        message: t("crm.activation.reason.licenseExpired"),
        recoveryLabel: t("crm.activation.recovery.licenseExpired"),
      },
      "component-missing": {
        message: t("crm.activation.reason.componentMissing"),
        recoveryLabel: t("crm.activation.recovery.componentMissing"),
      },
      unknown: {
        message: t("crm.activation.reason.unknown"),
        recoveryLabel: t("crm.activation.recovery.unknown"),
      },
    },
  };
  return <CrmActivationPanel port={createCrmActivationPort()} text={text} />;
}
