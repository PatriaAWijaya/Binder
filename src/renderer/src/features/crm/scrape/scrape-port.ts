// Boundary between the scrape settings panel and the host. The real port is
// built from IPC in CrmScrapeSection. Tests inject a fake. A secret goes one
// way into save and never comes back in any status.
import type {
  CrmScrapeCredentialDeleteInput,
  CrmScrapeCredentialDeleteResult,
  CrmScrapeCredentialInput,
  CrmScrapeCredentialSaveResult,
  CrmScrapeCredentialSource,
  CrmScrapeCredentialsStatus,
  CrmScrapeCredentialTestReason,
  CrmScrapeCredentialTestResult,
  CrmScrapeSettingsInput,
  CrmScrapeSettingsStatus,
  CrmScrapeSource,
} from "@openbot/contracts/ipc";

export type {
  CrmScrapeCredentialSource,
  CrmScrapeCredentialsStatus,
  CrmScrapeCredentialTestReason,
  CrmScrapeSettingsStatus,
  CrmScrapeSource,
};

export interface ScrapePort {
  getSettings(): Promise<CrmScrapeSettingsStatus>;
  setSettings(input: CrmScrapeSettingsInput): Promise<CrmScrapeSettingsStatus>;
  getCredentials(): Promise<CrmScrapeCredentialsStatus>;
  saveCredential(input: CrmScrapeCredentialInput): Promise<CrmScrapeCredentialSaveResult>;
  deleteCredential(input: CrmScrapeCredentialDeleteInput): Promise<CrmScrapeCredentialDeleteResult>;
  testCredential(input: CrmScrapeCredentialDeleteInput): Promise<CrmScrapeCredentialTestResult>;
}

export interface CrmScrapeText {
  title: string;
  description: string;
  loading: string;
  loadFailed: string;
  refresh: string;
  inactive: string;
  routeHeading: string;
  routeOfficialConnected: string;
  routeOfficialNotConnected: string;
  routeOfficialNotAvailable: string;
  routeApifyConnected: string;
  routeApifyNotConnected: string;
  routeActorSet: string;
  routeActorNotSet: string;
  routeDirectOn: string;
  routeDirectOff: string;
  credentialsTitle: string;
  sourcePickerLabel: string;
  credentialsDescription: string;
  connected: string;
  notConnected: string;
  noOfficialApi: string;
  apify: string;
  secretLabel: string;
  accountLabel: string;
  actorLabel: (source: string) => string;
  save: string;
  saved: string;
  saveFailed: string;
  remove: string;
  removed: string;
  test: string;
  testOk: string;
  testReason: Record<CrmScrapeCredentialTestReason, string>;
  formSealed: string;
  formInstagramAccount: string;
  formActorHelp: string;
  formSecretRequired: string;
  formAccountRequired: string;
  removeConfirm: string;
  removeConfirmYes: string;
  goBack: string;
  forceHeading: string;
  forceWarning: string;
  forceTurnOn: string;
  forceTurnOff: string;
  forceConfirmTitle: string;
  forceConfirmBody: string;
  forceConfirmYes: string;
  forceStatusOn: (date: string) => string;
  forceStatusOnNoDate: string;
  forceStatusOff: string;
  forceParked: string;
  forceSaved: string;
  forceFailed: string;
  intervalHeading: string;
  intervalLabel: string;
  intervalHelp: string;
  intervalInvalid: string;
  intervalSave: string;
  intervalClear: string;
  intervalCurrentManual: (ms: number) => string;
  intervalCurrentRandom: string;
  intervalSaved: string;
  intervalFailed: string;
  sourceLabel: Record<CrmScrapeSource, string>;
}
