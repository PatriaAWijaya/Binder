import { cleanup, render, screen } from "@solidjs/testing-library";
import { expect, it } from "vitest";
import { CrmMigrationPanel } from "./CrmMigrationPanel";
import {
  createFakeMigrationPort,
  DONE,
  FAILED_INVALID,
  IDLE_NO_BACKUP,
  IDLE_WITH_BACKUP,
  migrationFixtureText,
} from "./migration-fixtures";

const text = migrationFixtureText;

async function scenario(run: () => Promise<void> | void) {
  try {
    await run();
  } finally {
    cleanup();
  }
}

const button = (name: string) => screen.getByRole("button", { name });

it("no backup is reported honestly", () =>
  scenario(async () => {
    const port = createFakeMigrationPort({ status: IDLE_NO_BACKUP });
    render(() => <CrmMigrationPanel port={port} text={text} initialStatus={IDLE_NO_BACKUP} />);

    expect(await screen.findByText(text.statusLabel.idle)).toBeTruthy();
    expect(await screen.findByText(text.noBackup)).toBeTruthy();
    expect(button(text.actionLabel.import).hasAttribute("disabled")).toBe(false);
    expect(button(text.actionLabel.restore).hasAttribute("disabled")).toBe(true);
  }));

it("import requires confirmation", () =>
  scenario(async () => {
    const port = createFakeMigrationPort({ status: IDLE_WITH_BACKUP });
    render(() => <CrmMigrationPanel port={port} text={text} initialStatus={IDLE_WITH_BACKUP} />);

    button(text.actionLabel.import).click();
    expect(await screen.findByText(text.confirmImportTitle)).toBeTruthy();
    expect(port.calls.importDump).toBe(0);

    button(text.actionLabel.confirmImport).click();
    expect(await screen.findByText(text.statusLabel.done)).toBeTruthy();
    expect(await screen.findByText("183")).toBeTruthy();
    expect((await screen.findAllByText("18")).length).toBeGreaterThanOrEqual(2);
    expect(await screen.findByText(text.countLabel.held)).toBeTruthy();
    expect(port.calls.importDump).toBe(1);
  }));

it("cancelling confirmation does nothing", () =>
  scenario(async () => {
    const port = createFakeMigrationPort({ status: IDLE_WITH_BACKUP });
    render(() => <CrmMigrationPanel port={port} text={text} initialStatus={IDLE_WITH_BACKUP} />);

    button(text.actionLabel.restore).click();
    expect(await screen.findByText(text.confirmRestoreTitle)).toBeTruthy();

    button(text.actionLabel.cancel).click();
    await Promise.resolve();
    expect(screen.queryByText(text.confirmRestoreTitle)).toBeNull();
    expect(port.calls.restorePrevious).toBe(0);
  }));

it("restore happens after confirmation", () =>
  scenario(async () => {
    const port = createFakeMigrationPort({ status: DONE, restoreOutcome: IDLE_WITH_BACKUP });
    render(() => <CrmMigrationPanel port={port} text={text} initialStatus={DONE} />);

    button(text.actionLabel.restore).click();
    await screen.findByText(text.confirmRestoreTitle);
    button(text.actionLabel.confirmRestore).click();

    expect(await screen.findByText(text.statusLabel.idle)).toBeTruthy();
    expect(port.calls.restorePrevious).toBe(1);
  }));

it("failed state shows reason and recovery", () =>
  scenario(async () => {
    const port = createFakeMigrationPort({ status: FAILED_INVALID });
    render(() => <CrmMigrationPanel port={port} text={text} initialStatus={FAILED_INVALID} />);

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain(text.reasonText["invalid-dump"]);
    expect(alert.textContent).toContain(text.recoveryText["invalid-dump"]);
  }));
