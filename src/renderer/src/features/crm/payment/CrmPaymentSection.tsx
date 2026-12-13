// Payment applications on the local CRM Studio page. The list lives on
// this computer and only the owner account opens it, so joined servers
// and the web client never show this section.

import { useText } from "@openbot/ui/text";
import type { JSX } from "@solidjs/web";
import { appPort } from "../../../app-port";
import { CrmPaymentPanel } from "./CrmPaymentPanel";
import type { CrmPaymentText, PaymentPort } from "./payment-port";

function createPaymentPort(): PaymentPort {
  const port = appPort();
  return {
    getApplications: () => port.getCrmPaymentApplications(),
  };
}

export function CrmPaymentSection(): JSX.Element {
  const { t } = useText();
  const text: CrmPaymentText = {
    title: t("crm.payment.title"),
    description: t("crm.payment.description"),
    readOnlyNote: t("crm.payment.readOnlyNote"),
    loading: t("crm.payment.loading"),
    loadFailed: t("crm.payment.loadFailed"),
    refresh: t("crm.payment.refresh"),
    inactive: t("crm.payment.inactive"),
    empty: t("crm.payment.empty"),
    denied: {
      not_configured: t("crm.payment.deniedNotConfigured"),
      session_invalid: t("crm.payment.deniedSessionInvalid"),
      not_owner: t("crm.payment.deniedNotOwner"),
      email_unverified: t("crm.payment.deniedEmailUnverified"),
    },
    refLabel: t("crm.payment.refLabel"),
    tierLabel: t("crm.payment.tierLabel"),
    kontakLabel: t("crm.payment.kontakLabel"),
    pesanLabel: t("crm.payment.pesanLabel"),
    statusLabel: t("crm.payment.statusLabel"),
    createdLabel: t("crm.payment.createdLabel"),
    decidedLabel: t("crm.payment.decidedLabel"),
    notDecided: t("crm.payment.notDecided"),
    noMessage: t("crm.payment.noMessage"),
    statusLabelByStatus: {
      menunggu: t("crm.payment.statusMenunggu"),
      terverifikasi: t("crm.payment.statusTerverifikasi"),
      ditolak: t("crm.payment.statusDitolak"),
    },
  };
  return <CrmPaymentPanel port={createPaymentPort()} text={text} />;
}
