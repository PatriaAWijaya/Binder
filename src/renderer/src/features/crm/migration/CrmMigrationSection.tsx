/*
 * CRM migration section.
 * Local only. The main process picks the dump file.
 * The joined server and the web client never show this section.
 */

import { useText } from "@openbot/ui/text";
import type { JSX } from "@solidjs/web";
import { appPort } from "../../../app-port";
import type { CrmMigrationText } from "./CrmMigrationPanel";
import { CrmMigrationPanel } from "./CrmMigrationPanel";
import type { MigrationPort } from "./migration-port";

export function createCrmMigrationPort(): MigrationPort {
  const port = appPort();
  return {
    getStatus: port.getCrmMigration,
    importDump: port.importCrmMigration,
    restorePrevious: port.restoreCrmMigration,
  };
}

export function CrmMigrationSection(): JSX.Element {
  const { t } = useText();

  const text: CrmMigrationText = {
    title: t("crm.migration.title"),
    description: t("crm.migration.description"),
    statusHeading: t("crm.migration.statusHeading"),
    loading: t("crm.migration.loading"),
    statusLabel: {
      idle: t("crm.migration.status.idle"),
      running: t("crm.migration.status.running"),
      done: t("crm.migration.status.done"),
      failed: t("crm.migration.status.failed"),
    },
    statusDescription: {
      idle: t("crm.migration.statusDescription.idle"),
      running: t("crm.migration.statusDescription.running"),
      done: t("crm.migration.statusDescription.done"),
      failed: t("crm.migration.statusDescription.failed"),
    },
    noBackup: t("crm.migration.noBackup"),
    backupReady: t("crm.migration.backupReady"),
    countsHeading: t("crm.migration.countsHeading"),
    countLabel: {
      leads: t("crm.migration.count.leads"),
      segments: t("crm.migration.count.segments"),
      leadSegments: t("crm.migration.count.leadSegments"),
      sent: t("crm.migration.count.sent"),
      pilotCoordinates: t("crm.migration.count.pilotCoordinates"),
      held: t("crm.migration.count.held"),
      tables: t("crm.migration.count.tables"),
    },
    actionLabel: {
      import: t("crm.migration.action.import"),
      restore: t("crm.migration.action.restore"),
      busy: t("crm.migration.action.busy"),
      confirmImport: t("crm.migration.action.confirmImport"),
      confirmRestore: t("crm.migration.action.confirmRestore"),
      cancel: t("crm.migration.action.cancel"),
    },
    confirmImportTitle: t("crm.migration.confirmImportTitle"),
    confirmImportBody: t("crm.migration.confirmImportBody"),
    confirmRestoreTitle: t("crm.migration.confirmRestoreTitle"),
    confirmRestoreBody: t("crm.migration.confirmRestoreBody"),
    reasonText: {
      "invalid-dump": t("crm.migration.reason.invalidDump"),
      "unsupported-dump": t("crm.migration.reason.unsupportedDump"),
      "verification-failed": t("crm.migration.reason.verificationFailed"),
      "database-unavailable": t("crm.migration.reason.databaseUnavailable"),
      "no-backup": t("crm.migration.reason.noBackup"),
      "storage-full": t("crm.migration.reason.storageFull"),
      "file-unreadable": t("crm.migration.reason.fileUnreadable"),
      unknown: t("crm.migration.reason.unknown"),
    },
    recoveryText: {
      "invalid-dump": t("crm.migration.recovery.invalidDump"),
      "unsupported-dump": t("crm.migration.recovery.unsupportedDump"),
      "verification-failed": t("crm.migration.recovery.verificationFailed"),
      "database-unavailable": t("crm.migration.recovery.databaseUnavailable"),
      "no-backup": t("crm.migration.recovery.noBackup"),
      "storage-full": t("crm.migration.recovery.storageFull"),
      "file-unreadable": t("crm.migration.recovery.fileUnreadable"),
      unknown: t("crm.migration.recovery.unknown"),
    },
  };

  return <CrmMigrationPanel port={createCrmMigrationPort()} text={text} />;
}
