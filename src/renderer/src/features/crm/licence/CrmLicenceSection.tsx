// The local CRM Studio licence section on the plugin page, beside the
// activation panel. It builds the real port from the IPC commands and the
// panel text from the i18n catalog. The licence is local to this computer
// because the bundled services run on this computer. The marketplace model
// only offers this section on the local surface, never for a joined server
// or the web client, which keep the previous CRM surface.

import { useText } from "@openbot/ui/text";
import type { JSX } from "@solidjs/web";
import { appPort } from "../../../app-port";
import { CrmLicencePanel, type CrmLicenceText } from "./CrmLicencePanel";
import type { LicencePort } from "./licence-port";

function createCrmLicencePort(): LicencePort {
  const port = appPort();
  return {
    getStatus: () => port.getCrmLicence(),
    saveCode: (code) => port.saveCrmLicence(code),
    activate: async () => {
      const current = await port.getCrmActivation();
      if (current.state === "active") return current;
      return port.retryCrmActivation();
    },
  };
}

export function CrmLicenceSection(): JSX.Element {
  const { t, format } = useText();
  const text: CrmLicenceText = {
    title: t("crm.licence.title"),
    description: t("crm.licence.description"),
    statusHeading: t("crm.licence.statusHeading"),
    loading: t("crm.licence.loading"),
    statusLabel: {
      owner: t("crm.licence.status.owner"),
      none: t("crm.licence.status.none"),
      active: t("crm.licence.status.active"),
      expired: t("crm.licence.status.expired"),
      invalid: t("crm.licence.status.invalid"),
    },
    statusDescription: {
      owner: t("crm.licence.statusDescription.owner"),
      none: t("crm.licence.statusDescription.none"),
      active: t("crm.licence.statusDescription.active"),
      expired: t("crm.licence.statusDescription.expired"),
      invalid: t("crm.licence.statusDescription.invalid"),
    },
    tierLabel: {
      basic: t("crm.licence.tier.basic"),
      business: t("crm.licence.tier.business"),
      premium: t("crm.licence.tier.premium"),
    },
    activeDetail: (tier, accounts, date) => t("crm.licence.activeDetail", { tier, accounts, date }),
    activeDetailNoExpiry: (tier, accounts) => t("crm.licence.activeDetailNoExpiry", { tier, accounts }),
    expiredDetail: (tier, accounts, date) => t("crm.licence.expiredDetail", { tier, accounts, date }),
    pricesHeading: t("crm.licence.pricesHeading"),
    priceLine: {
      basic: t("crm.licence.price.basic"),
      business: t("crm.licence.price.business"),
      premium: t("crm.licence.price.premium"),
    },
    codeLabel: t("crm.licence.codeLabel"),
    codePlaceholder: t("crm.licence.codePlaceholder"),
    codeHelp: t("crm.licence.codeHelp"),
    actionLabel: {
      save: t("crm.licence.action.save"),
      saveNew: t("crm.licence.action.saveNew"),
      activate: t("crm.licence.action.activate"),
      retryActivate: t("crm.licence.action.retryActivate"),
      enterAnother: t("crm.licence.action.enterAnother"),
      busy: t("crm.licence.action.busy"),
    },
    savedText: t("crm.licence.saved"),
    activationActiveText: t("crm.licence.activationActive"),
    activationFailedText: t("crm.licence.activationFailed"),
    reasonText: {
      format: t("crm.licence.reason.format"),
      forged: t("crm.licence.reason.forged"),
      revoked: t("crm.licence.reason.revoked"),
      unreadable: t("crm.licence.reason.unreadable"),
    },
    refusalText: {
      format: t("crm.licence.refusal.format"),
      forged: t("crm.licence.refusal.forged"),
      revoked: t("crm.licence.refusal.revoked"),
      expired: t("crm.licence.refusal.expired"),
      storage: t("crm.licence.refusal.storage"),
    },
  };
  return (
    <CrmLicencePanel
      port={createCrmLicencePort()}
      text={text}
      formatDate={(iso) => format.date(new Date(iso), { dateStyle: "long" })}
    />
  );
}
