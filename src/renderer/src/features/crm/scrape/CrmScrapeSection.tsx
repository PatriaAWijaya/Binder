// Scrape settings on the local CRM Studio page. Settings and credentials
// live on this computer, so joined servers and the web client never show
// this section. Status booleans only, a secret never comes back.
import { useText } from "@openbot/ui/text";
import type { JSX } from "@solidjs/web";
import { appPort } from "../../../app-port";
import { CrmScrapePanel } from "./CrmScrapePanel";
import type { CrmScrapeText, ScrapePort } from "./scrape-port";

function createScrapePort(): ScrapePort {
  const port = appPort();
  return {
    getSettings: () => port.getCrmScrapeSettings(),
    setSettings: (input) => port.setCrmScrapeSettings(input),
    getCredentials: () => port.getCrmScrapeCredentials(),
    saveCredential: (input) => port.saveCrmScrapeCredential(input),
    deleteCredential: (input) => port.deleteCrmScrapeCredential(input),
    testCredential: (input) => port.testCrmScrapeCredential(input),
  };
}

export function CrmScrapeSection(): JSX.Element {
  const { t } = useText();
  const text: CrmScrapeText = {
    title: t("crm.scrapePanel.title"),
    description: t("crm.scrapePanel.description"),
    loading: t("crm.scrapePanel.loading"),
    loadFailed: t("crm.scrapePanel.loadFailed"),
    refresh: t("crm.scrapePanel.refresh"),
    inactive: t("crm.scrapePanel.inactive"),
    routeHeading: t("crm.scrapePanel.routeHeading"),
    routeOfficialConnected: t("crm.scrapePanel.routeOfficialConnected"),
    routeOfficialNotConnected: t("crm.scrapePanel.routeOfficialNotConnected"),
    routeOfficialNotAvailable: t("crm.scrapePanel.routeOfficialNotAvailable"),
    routeApifyConnected: t("crm.scrapePanel.routeApifyConnected"),
    routeApifyNotConnected: t("crm.scrapePanel.routeApifyNotConnected"),
    routeActorSet: t("crm.scrapePanel.routeActorSet"),
    routeActorNotSet: t("crm.scrapePanel.routeActorNotSet"),
    routeDirectOn: t("crm.scrapePanel.routeDirectOn"),
    routeDirectOff: t("crm.scrapePanel.routeDirectOff"),
    credentialsTitle: t("crm.scrapeCredentials.title"),
    sourcePickerLabel: t("crm.scrapeCredentials.sourcePickerLabel"),
    credentialsDescription: t("crm.scrapeCredentials.description"),
    connected: t("crm.scrapeCredentials.connected"),
    notConnected: t("crm.scrapeCredentials.notConnected"),
    noOfficialApi: t("crm.scrapeCredentials.noOfficialApi"),
    apify: t("crm.scrapeCredentials.apify"),
    secretLabel: t("crm.scrapeCredentials.secretLabel"),
    accountLabel: t("crm.scrapeCredentials.accountLabel"),
    actorLabel: (source) => `${t("crm.scrapeCredentials.actorLabel")}: ${source}`,
    save: t("crm.scrapeCredentials.save"),
    saved: t("crm.scrapeCredentials.saved"),
    saveFailed: t("crm.scrapeCredentials.saveFailed"),
    remove: t("crm.scrapeCredentials.remove"),
    removed: t("crm.scrapeCredentials.removed"),
    test: t("crm.scrapeCredentials.test"),
    testOk: t("crm.scrapeCredentials.testOk"),
    testReason: {
      not_connected: t("crm.scrapeCredentials.testNotConnected"),
      unauthorized: t("crm.scrapeCredentials.testUnauthorized"),
      forbidden: t("crm.scrapeCredentials.testForbidden"),
      rate_limited: t("crm.scrapeCredentials.testRateLimited"),
      timeout: t("crm.scrapeCredentials.testTimeout"),
      network: t("crm.scrapeCredentials.testNetwork"),
      http_error: t("crm.scrapeCredentials.testHttpError"),
      bad_response: t("crm.scrapeCredentials.testBadResponse"),
    },
    formSealed: t("crm.scrapePanel.formSealed"),
    formInstagramAccount: t("crm.scrapePanel.formInstagramAccount"),
    formActorHelp: t("crm.scrapePanel.formActorHelp"),
    formSecretRequired: t("crm.scrapePanel.formSecretRequired"),
    formAccountRequired: t("crm.scrapePanel.formAccountRequired"),
    removeConfirm: t("crm.scrapePanel.removeConfirm"),
    removeConfirmYes: t("crm.scrapePanel.removeConfirmYes"),
    goBack: t("crm.scrapePanel.goBack"),
    forceHeading: t("crm.scrapePanel.forceHeading"),
    forceWarning: t("crm.scrapePanel.forceWarning"),
    forceTurnOn: t("crm.scrapePanel.forceTurnOn"),
    forceTurnOff: t("crm.scrapePanel.forceTurnOff"),
    forceConfirmTitle: t("crm.scrapePanel.forceConfirmTitle"),
    forceConfirmBody: t("crm.scrapePanel.forceConfirmBody"),
    forceConfirmYes: t("crm.scrapePanel.forceConfirmYes"),
    forceStatusOn: (date) => t("crm.scrapePanel.forceStatusOn", { date }),
    forceStatusOnNoDate: t("crm.scrapePanel.forceStatusOnNoDate"),
    forceStatusOff: t("crm.scrapePanel.forceStatusOff"),
    forceParked: t("crm.scrapePanel.forceParked"),
    forceSaved: t("crm.scrapePanel.forceSaved"),
    forceFailed: t("crm.scrapePanel.forceFailed"),
    intervalHeading: t("crm.scrapePanel.intervalHeading"),
    intervalLabel: t("crm.scrapePanel.intervalLabel"),
    intervalHelp: t("crm.scrapePanel.intervalHelp"),
    intervalInvalid: t("crm.scrapePanel.intervalInvalid"),
    intervalSave: t("crm.scrapePanel.intervalSave"),
    intervalClear: t("crm.scrapePanel.intervalClear"),
    intervalCurrentManual: (ms) => t("crm.scrapePanel.intervalCurrentManual", { ms }),
    intervalCurrentRandom: t("crm.scrapePanel.intervalCurrentRandom"),
    intervalSaved: t("crm.scrapePanel.intervalSaved"),
    intervalFailed: t("crm.scrapePanel.intervalFailed"),
    sourceLabel: {
      maps: t("crm.jobs.source.maps"),
      wa_group: t("crm.jobs.source.waGroup"),
      fb_group: t("crm.jobs.source.fbGroup"),
      tg_group: t("crm.jobs.source.tgGroup"),
      telegram: t("crm.jobs.source.telegram"),
      instagram: t("crm.jobs.source.instagram"),
      threads: t("crm.jobs.source.threads"),
      tiktok: t("crm.jobs.source.tiktok"),
      facebook: t("crm.jobs.source.facebook"),
    },
  };
  return <CrmScrapePanel port={createScrapePort()} text={text} />;
}
