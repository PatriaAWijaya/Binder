// The job queue on the local CRM Studio page, below the Studio surface.
// Jobs run on this computer, so joined servers and the web client never
// show this section. States, reasons, and counts only.

import { useText } from "@openbot/ui/text";
import type { JSX } from "@solidjs/web";
import { appPort } from "../../../app-port";
import { CrmJobsPanel } from "./CrmJobsPanel";
import type { CrmJobsText, JobsPort } from "./jobs-port";

function createCrmJobsPort(): JobsPort {
  const port = appPort();
  return {
    getJobs: () => port.getCrmJobs(),
    scrapeAll: () => port.scrapeAllCrmJobs(),
    cancelJob: (jobId) => port.cancelCrmJob({ jobId }),
    getScrapeReset: () => port.getCrmScrapeReset(),
    resetScrape: () => port.resetCrmScrape(),
  };
}

export function CrmJobsSection(): JSX.Element {
  const { t } = useText();
  const text: CrmJobsText = {
    title: t("crm.jobs.title"),
    description: t("crm.jobs.description"),
    loading: t("crm.jobs.loading"),
    refresh: t("crm.jobs.refresh"),
    empty: t("crm.jobs.empty"),
    inactive: t("crm.jobs.inactive"),
    failed: t("crm.jobs.failed"),
    countsHeading: t("crm.jobs.countsHeading"),
    scrapeAll: t("crm.jobs.scrapeAll"),
    scrapeAllHelp: t("crm.jobs.scrapeAllHelp"),
    scrapeAllBusy: t("crm.jobs.scrapeAllBusy"),
    scrapeAllResult: (queued, targets, duplicates, overLimit) =>
      t("crm.jobs.scrapeAllResult", { queued, targets, duplicates, overLimit }),
    scrapeAllNone: t("crm.jobs.scrapeAllNone"),
    scrapeAllFailed: t("crm.jobs.scrapeAllFailed"),
    cancel: t("crm.jobs.cancel"),
    cancelDone: t("crm.jobs.cancelDone"),
    cancelFailed: t("crm.jobs.cancelFailed"),
    resetTitle: t("crm.jobs.resetTitle"),
    resetHelp: t("crm.jobs.resetHelp"),
    resetButton: t("crm.jobs.resetButton"),
    resetConfirmTitle: t("crm.jobs.resetConfirmTitle"),
    resetConfirmSummary: (queued, paused, history) => t("crm.jobs.resetConfirmSummary", { queued, paused, history }),
    resetConfirmUntouched: t("crm.jobs.resetConfirmUntouched"),
    resetRunningNote: (running) => t("crm.jobs.resetRunningNote", { running }),
    resetConfirmButton: t("crm.jobs.resetConfirmButton"),
    resetCancelButton: t("crm.jobs.resetCancelButton"),
    resetBusy: t("crm.jobs.resetBusy"),
    resetDone: (cancelledQueued, cancelledPaused, history) =>
      t("crm.jobs.resetDone", { cancelledQueued, cancelledPaused, history }),
    resetNothing: t("crm.jobs.resetNothing"),
    resetRunningOnly: (running) => t("crm.jobs.resetRunningOnly", { running }),
    resetFailed: t("crm.jobs.resetFailed"),
    column: {
      job: t("crm.jobs.column.job"),
      source: t("crm.jobs.column.source"),
      status: t("crm.jobs.column.status"),
      reason: t("crm.jobs.column.reason"),
      attempts: t("crm.jobs.column.attempts"),
      action: t("crm.jobs.column.action"),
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
    kindLabel: {
      segment: t("crm.jobs.kind.segment"),
      "score-tag": t("crm.jobs.kind.scoreTag"),
      "draft-followup": t("crm.jobs.kind.draftFollowup"),
      "campaign-run": t("crm.jobs.kind.campaignRun"),
      "campaign-batch": t("crm.jobs.kind.campaignBatch"),
      "tunda-sweep": t("crm.jobs.kind.tundaSweep"),
      "import-csv": t("crm.jobs.kind.importCsv"),
      "scrape-contract": t("crm.jobs.kind.scrapeContract"),
      "whatsapp-dispatch": t("crm.jobs.kind.whatsappDispatch"),
      scrape: t("crm.jobs.kind.scrape"),
      enrichment: t("crm.jobs.kind.enrichment"),
    },
    stateLabel: {
      antre: t("crm.jobs.status.antre"),
      berjalan: t("crm.jobs.status.berjalan"),
      jeda: t("crm.jobs.status.jeda"),
      selesai: t("crm.jobs.status.selesai"),
      gagal: t("crm.jobs.status.gagal"),
      dibatalkan: t("crm.jobs.status.dibatalkan"),
    },
    reasonLabel: {
      scrape_awaiting_verdict: t("crm.jobs.reason.scrapeAwaitingVerdict"),
      scrape_reset: t("crm.jobs.reason.scrapeReset"),
      enrichment_awaiting_verdict: t("crm.jobs.reason.enrichmentAwaitingVerdict"),
      scrape_consent_required: t("crm.jobs.reason.scrapeConsentRequired"),
      scrape_force_required: t("crm.jobs.reason.scrapeForceRequired"),
      scrape_robots_disallowed: t("crm.jobs.reason.scrapeRobotsDisallowed"),
      scrape_not_html: t("crm.jobs.reason.scrapeNotHtml"),
      scrape_host_cooldown: t("crm.jobs.reason.scrapeHostCooldown"),
      scrape_rate_limited: t("crm.jobs.reason.scrapeRateLimited"),
      scrape_blocked: t("crm.jobs.reason.scrapeBlocked"),
      scrape_no_target: t("crm.jobs.reason.scrapeNoTarget"),
      scrape_http_error: t("crm.jobs.reason.scrapeHttpError"),
      scrape_fetch_failed: t("crm.jobs.reason.scrapeFetchFailed"),
      scrape_linkedin_manual_only: t("crm.jobs.reason.scrapeLinkedinManualOnly"),
      scrape_response_too_large: t("crm.jobs.reason.scrapeResponseTooLarge"),
      enrichment_no_website: t("crm.jobs.reason.enrichmentNoWebsite"),
      enrichment_not_implemented: t("crm.jobs.reason.enrichmentNotImplemented"),
      dispatch_refused_empty_allowlist: t("crm.jobs.reason.dispatchRefusedEmptyAllowlist"),
      dispatch_via_main_only: t("crm.jobs.reason.dispatchViaMainOnly"),
      lead_held: t("crm.jobs.reason.leadHeld"),
      lead_blocked: t("crm.jobs.reason.leadBlocked"),
      lead_not_found: t("crm.jobs.reason.leadNotFound"),
      campaign_not_found: t("crm.jobs.reason.campaignNotFound"),
      campaign_has_no_segment: t("crm.jobs.reason.campaignHasNoSegment"),
      batch_awaiting_approval: t("crm.batches.reasonApproval"),
      batch_kill_switch: t("crm.batches.reasonKill"),
      batch_quiet_hours: t("crm.batches.reasonQuiet"),
      batch_waiting_previous: t("crm.batches.reasonPrevious"),
      invalid_input: t("crm.jobs.reason.invalidInput"),
      invalid_csv: t("crm.jobs.reason.invalidCsv"),
      too_many: t("crm.jobs.reason.tooMany"),
      unknown_source: t("crm.jobs.reason.unknownSource"),
      unknown_job: t("crm.jobs.reason.unknownJob"),
      job_timeout: t("crm.jobs.reason.jobTimeout"),
      job_claim_lost: t("crm.jobs.reason.jobClaimLost"),
      worker_interrupted: t("crm.jobs.reason.workerInterrupted"),
      gateway_unavailable: t("crm.jobs.reason.gatewayUnavailable"),
      internal_error: t("crm.jobs.reason.internalError"),
      unknown: t("crm.jobs.reason.unknown"),
    },
  };
  return <CrmJobsPanel port={createCrmJobsPort()} text={text} />;
}
