import type {
  CrmMigrationCounts,
  CrmMigrationReason,
  CrmMigrationState,
  CrmMigrationStatus,
} from "@openbot/contracts/ipc";

export type { CrmMigrationCounts, CrmMigrationReason, CrmMigrationState, CrmMigrationStatus };

export interface MigrationPort {
  // Reads the current migration status.
  getStatus(): Promise<CrmMigrationStatus>;
  // The main process opens the file picker. The renderer sends no path.
  importDump(): Promise<CrmMigrationStatus>;
  // The main process restores its own snapshot. The renderer sends no path.
  restorePrevious(): Promise<CrmMigrationStatus>;
}

export interface CrmMigrationText {
  title: string;
  description: string;
  statusHeading: string;
  loading: string;
  statusLabel: Record<CrmMigrationState, string>;
  statusDescription: Record<CrmMigrationState, string>;
  noBackup: string;
  backupReady: string;
  countsHeading: string;
  countLabel: {
    leads: string;
    segments: string;
    leadSegments: string;
    sent: string;
    pilotCoordinates: string;
    held: string;
    tables: string;
  };
  actionLabel: {
    import: string;
    restore: string;
    busy: string;
    confirmImport: string;
    confirmRestore: string;
    cancel: string;
  };
  confirmImportTitle: string;
  confirmImportBody: string;
  confirmRestoreTitle: string;
  confirmRestoreBody: string;
  reasonText: Record<CrmMigrationReason, string>;
  recoveryText: Record<CrmMigrationReason, string>;
}
