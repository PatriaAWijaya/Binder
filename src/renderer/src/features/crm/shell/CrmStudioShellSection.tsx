// CRM Studio shell on the plugin page: rail Dashboard, Database, Campaign,
// Chat, and Setting at the bottom of the rail with the eight existing tabs.
// Activation and owner status stay visible under the header. Local only,
// like every CRM Studio surface: joined servers and the web client never
// show it. No dummy data is seeded; empty reads stay empty.

import { Button } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import type { JSX } from "@solidjs/web";
import { createSignal, For, Show } from "solid-js";
import { appPort } from "../../../app-port";
import { CrmActivationSection } from "../activation/CrmActivationSection";
import { CrmBatchesSection } from "../batches/CrmBatchesSection";
import { CrmJobsSection } from "../jobs/CrmJobsSection";
import { CrmLicenceSection } from "../licence/CrmLicenceSection";
import { CrmMcpPluginsSection } from "../mcp-plugins/CrmMcpPluginsSection";
import { CrmMigrationSection } from "../migration/CrmMigrationSection";
import { CrmPaymentSection } from "../payment/CrmPaymentSection";
import { CrmPostingSection } from "../posting/CrmPostingSection";
import { CrmScrapeSection } from "../scrape/CrmScrapeSection";
import { CrmStudioSection } from "../studio/CrmStudioSection";
import { CrmTundaSweepSection } from "../tunda-sweep/CrmTundaSweepSection";
import { CrmWhatsappSection } from "../whatsapp/CrmWhatsappSection";
import { type CrmShellText, CrmStudioShellPanel } from "./CrmStudioShellPanel";
import type { ShellPort } from "./shell-port";

function createShellPort(): ShellPort {
  const port = appPort();
  return {
    getOverview: () => port.getCrmStudioOverview(),
    getWhatsapp: () => port.getCrmWhatsappLink(),
    getLicence: () => port.getCrmLicence(),
    getBatches: () => port.getCrmBatches(),
    scrapeAll: () => port.scrapeAllCrmJobs(),
    planBatches: (campaignId, batchSize) => port.planCrmBatches({ campaignId, batchSize }),
    approveBatches: (campaignId) => port.approveCrmBatches({ campaignId }),
    setKillSwitch: (campaignId, on) => port.setCrmKillSwitch({ campaignId, on }),
    getLead: (leadId) => port.getCrmStudioLead({ leadId }),
    approveDraft: (draftId) => port.approveCrmStudioDraft({ draftId }),
    rejectDraft: (draftId) => port.rejectCrmStudioDraft({ draftId }),
  };
}

function SettingTabs(): JSX.Element {
  const { t } = useText();
  const tabs = [
    { id: "whatsapp", label: t("crm.localTabs.whatsapp") },
    { id: "data", label: t("crm.localTabs.data") },
    { id: "scrape", label: t("crm.localTabs.scrape") },
    { id: "queue", label: t("crm.localTabs.queue") },
    { id: "posting", label: t("crm.localTabs.posting") },
    { id: "licence", label: t("crm.localTabs.licence") },
    { id: "plugins", label: t("crm.localTabs.plugins") },
    { id: "migration", label: t("crm.localTabs.migration") },
  ] as const;
  const [tab, setTab] = createSignal<(typeof tabs)[number]["id"]>("whatsapp");
  return (
    <div class="crm-local-panels">
      <nav class="crm-local-tabs" aria-label={t("crm.localTabs.label")}>
        <For each={tabs}>
          {(item) => (
            <Button
              size="lg"
              variant={tab() === item.id ? "default" : "outline"}
              aria-pressed={tab() === item.id ? "true" : "false"}
              onClick={() => setTab(item.id)}
            >
              {item.label}
            </Button>
          )}
        </For>
      </nav>
      <Show when={tab() === "whatsapp"}>
        <CrmWhatsappSection />
      </Show>
      <Show when={tab() === "data"}>
        <CrmStudioSection />
      </Show>
      <Show when={tab() === "scrape"}>
        <CrmScrapeSection />
      </Show>
      <Show when={tab() === "queue"}>
        <CrmJobsSection />
        <CrmBatchesSection />
        <CrmTundaSweepSection />
      </Show>
      <Show when={tab() === "posting"}>
        <CrmPostingSection />
      </Show>
      <Show when={tab() === "licence"}>
        <CrmLicenceSection />
        <CrmPaymentSection />
      </Show>
      <Show when={tab() === "plugins"}>
        <CrmMcpPluginsSection />
      </Show>
      <Show when={tab() === "migration"}>
        <CrmMigrationSection />
      </Show>
    </div>
  );
}

export function CrmStudioShellSection(): JSX.Element {
  const { t, format } = useText();
  const text: CrmShellText = {
    title: t("crm.shell.title"),
    railLabel: t("crm.shell.railLabel"),
    dashboard: t("crm.shell.dashboard"),
    database: t("crm.shell.database"),
    campaign: t("crm.shell.campaign"),
    chat: t("crm.shell.chat"),
    setting: t("crm.shell.setting"),
    connectedAccounts: t("crm.shell.connectedAccounts"),
    projects: t("crm.shell.projects"),
    databaseByProject: t("crm.shell.databaseByProject"),
    inboxList: t("crm.shell.inboxList"),
    accountName: t("crm.shell.accountName"),
    projectName: t("crm.shell.projectName"),
    databaseName: t("crm.shell.databaseName"),
    databaseSource: t("crm.shell.databaseSource"),
    scrapeData: t("crm.shell.scrapeData"),
    sourceChannel: t("crm.shell.sourceChannel"),
    groupChannel: t("crm.shell.groupChannel"),
    scrapeCommand: t("crm.shell.scrapeCommand"),
    scrape: t("crm.shell.scrape"),
    campaignName: t("crm.shell.campaignName"),
    channelName: t("crm.shell.channelName"),
    campaignCommand: t("crm.shell.campaignCommand"),
    attachMedia: t("crm.shell.attachMedia"),
    link: t("crm.shell.link"),
    runCampaign: t("crm.shell.runCampaign"),
    inbox: t("crm.shell.inbox"),
    funnelStatus: t("crm.shell.funnelStatus"),
    inboxPerFunnel: t("crm.shell.inboxPerFunnel"),
    allProjects: t("crm.shell.allProjects"),
    allDatabases: t("crm.shell.allDatabases"),
    allSources: t("crm.shell.allSources"),
    allCampaigns: t("crm.studio.allCampaigns"),
    noAccount: t("crm.shell.noAccount"),
    connectWhatsapp: t("crm.shell.connectWhatsapp"),
    emptyProjects: t("crm.shell.emptyProjects"),
    emptyDatabases: t("crm.shell.emptyDatabases"),
    emptyInbox: t("crm.shell.emptyInbox"),
    goDatabase: t("crm.shell.goDatabase"),
    goCampaign: t("crm.shell.goCampaign"),
    goChat: t("crm.shell.goChat"),
    leadCount: (count) => t("crm.shell.leadCount", { count }),
    draftWaiting: t("crm.shell.draftWaiting"),
    queued: t("crm.shell.queued"),
    localNote: t("crm.shell.localNote"),
    scrapeNote: t("crm.shell.scrapeNote"),
    scrapeQueued: (queued, targets) => t("crm.shell.scrapeQueued", { queued, targets }),
    scrapeNone: t("crm.shell.scrapeNone"),
    scrapeFailed: t("crm.shell.scrapeFailed"),
    notConnectedBackend: t("crm.shell.notConnectedBackend"),
    mediaLinkNote: t("crm.shell.mediaLinkNote"),
    runNote: t("crm.shell.runNote"),
    runDone: (batches, eligible) => t("crm.shell.runDone", { batches, eligible }),
    runFailed: t("crm.shell.runFailed"),
    batchResults: t("crm.shell.batchResults"),
    emptyBatches: t("crm.shell.emptyBatches"),
    killSwitch: t("crm.shell.killSwitch"),
    killOn: t("crm.shell.killOn"),
    killOff: t("crm.shell.killOff"),
    killDone: t("crm.shell.killDone"),
    approveFirstBatch: t("crm.shell.approveFirstBatch"),
    approveDone: t("crm.shell.approveDone"),
    chatEmpty: t("crm.shell.chatEmpty"),
    guardrailNote: t("crm.shell.guardrailNote"),
    loading: t("crm.shell.loading"),
    inactive: t("crm.shell.inactive"),
    failed: t("crm.shell.failed"),
    refresh: t("crm.shell.refresh"),
    whatsappLabel: t("crm.studio.channel.whatsapp"),
    whatsappStatus: {
      unlinked: t("crm.whatsapp.status.unlinked"),
      "waiting-scan": t("crm.whatsapp.status.waitingScan"),
      connected: t("crm.whatsapp.status.connected"),
      disconnected: t("crm.whatsapp.status.disconnected"),
      failed: t("crm.whatsapp.status.failed"),
    },
    licenceStatus: {
      owner: t("crm.licence.status.owner"),
      none: t("crm.licence.status.none"),
      active: t("crm.licence.status.active"),
      expired: t("crm.licence.status.expired"),
      invalid: t("crm.licence.status.invalid"),
    },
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
    channelLabel: (value) => {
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
    },
    campaignStatusLabel: (value) => {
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
    },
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
    batchStateLabel: {
      antre: t("crm.batches.stateQueued"),
      "menunggu-approval": t("crm.batches.stateWaitingApproval"),
      berjalan: t("crm.batches.stateRunning"),
      selesai: t("crm.batches.stateDone"),
      ditahan: t("crm.batches.stateHeld"),
      gagal: t("crm.batches.stateFailed"),
    },
    approveDraft: t("crm.studio.action.approveDraft"),
    rejectDraft: t("crm.studio.action.rejectDraft"),
    noMessages: t("crm.studio.noMessages"),
    directionLabel: (value) =>
      value === "keluar" ? t("crm.studio.direction.out") : value === "masuk" ? t("crm.studio.direction.in") : value,
    messageStatusLabel: (value) => {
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
    },
  };
  return (
    <CrmStudioShellPanel
      port={createShellPort()}
      text={text}
      activation={<CrmActivationSection />}
      databaseArea={<CrmStudioSection view="database" />}
      campaignArea={<CrmStudioSection view="campaigns" />}
      settingArea={<SettingTabs />}
      formatDateTime={(iso) => format.date(new Date(iso), { dateStyle: "medium", timeStyle: "short" })}
    />
  );
}
