import { defineMessages } from "../../message";

export const messages = defineMessages("startup", {
  // The one native error box: the app could not start, so no renderer exists to show it.
  "startup.failedTitle": "BINDER couldn’t start",
  "startup.failedBody":
    "{message}\n\nYour local data was not reset or overwritten. See the troubleshooting guide for recovery steps.",
  // Shown while BINDER runs, when another program changed `app.asar`: the next start would fail with no message.
  "startup.archiveChangedTitle": "BINDER files were changed",
  "startup.archiveChangedBody":
    "Another program changed the BINDER file app.asar. BINDER runs now, but it will not open after you quit it.\n\nTo repair BINDER, install it again. Your local data stays.",
  "startup.archiveChangedDownload": "Download BINDER",
  // The entry of the main process shows this when a program file cannot load, so no BINDER code can run.
  "startup.filesDamagedBody":
    "Some BINDER files are damaged or missing.\n\nTo repair BINDER, install it again. Your local data stays.",
  // An older BINDER started over data that a newer one migrated: it installs the latest release.
  "startup.newerDataUpdatingTitle": "Updating BINDER",
  "startup.newerDataUpdatingBody":
    "A newer version of BINDER saved your data. BINDER installs the latest version and then opens again.\n\nYour local data was not reset or overwritten.",
  "startup.newerDataTitle": "Install the latest BINDER",
  "startup.newerDataBody":
    "A newer version of BINDER saved your data, and this version ({version}) cannot open it. Install the latest version to open your data.\n\nYour local data was not reset or overwritten.",
  "startup.newerDataDownload": "Download BINDER",
  "startup.newerDataGuide": "Open guide",
  "startup.newerDataQuit": "Quit",
  "startup.newerDataLoopTitle": "The latest BINDER did not open",
  "startup.newerDataLoopBody":
    "A newer version of BINDER saved your data, and this version ({version}) cannot open it. BINDER {loopVersion} stopped before it opened several times in a row, so it is not installed again.\n\nInstall a version newer than {loopVersion} when one is available. To get help, open the guide.\n\nYour local data was not reset or overwritten.",
  "startup.newerDataReleases": "Show releases",
  // The recovery window: one version did not finish its start several times in a row. It shows before
  // the next start, from the main process, with no renderer.
  "startup.recoveryWindowTitle": "BINDER recovery",
  "startup.recoveryTitle": "BINDER did not open",
  "startup.recoveryBody": {
    one: "BINDER {version} stopped before it opened, {count} time in a row. Your local data was not reset or overwritten.",
    other:
      "BINDER {version} stopped before it opened, {count} times in a row. Your local data was not reset or overwritten.",
  },
  "startup.recoveryHint":
    "Try again, or install the last version that opened. To get help, export the diagnostics and send the file with your report.",
  "startup.recoveryHintLatest":
    "BINDER found no earlier version that can open your data. Try again, or install the latest version. To get help, export the diagnostics and send the file with your report.",
  "startup.recoveryRetry": "Try again",
  "startup.recoveryPreviousVersion": "Download previous version",
  "startup.recoveryLatestVersion": "Download latest version",
  "startup.recoveryExportDiagnostics": "Export diagnostics",
  "startup.recoveryOpenDataFolder": "Open data folder",
  "startup.recoveryQuit": "Quit",
  "startup.recoveryDiagnosticsSaved": "The diagnostics file is saved.",
  "startup.recoveryActionFailed": "BINDER could not do this action.",
});
