// A keyring probe: this same binary, asked whether `safeStorage` can be reached
// right now. It runs with `--binder-secret-storage-probe=1`, handled in
// `start.ts` before `index.ts` loads, so no service, window, or single-instance
// lock exists in this process. It writes `PROBE_OK` and exits 0 only when a
// round-trip through `safeStorage` succeeds; anything else writes `PROBE_FAIL`
// and exits 1. The parent (`secret-storage-cipher.ts`) kills it at a timeout,
// so a Keychain prompt that cannot show cannot block startup.
//
// The probe is this same binary, so its code signature (and Keychain ACL
// verdict) is the main process's own.
import { mkdtempSync, writeSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { app, safeStorage } from "electron";

export const SECRET_STORAGE_PROBE_FLAG = "--binder-secret-storage-probe=1";
const PROBE_VALUE = "binder-secret-storage-probe";

/** Runs the probe and exits the process. Never returns. */
export async function runSecretStorageProbe(): Promise<never> {
  let ok = false;
  try {
    // A throwaway userData: the probe must not touch the real profile.
    app.setPath("userData", mkdtempSync(join(tmpdir(), "binder-secret-probe-")));
    await app.whenReady();
    if (safeStorage.isEncryptionAvailable()) {
      ok = safeStorage.decryptString(safeStorage.encryptString(PROBE_VALUE)) === PROBE_VALUE;
    }
  } catch {
    ok = false;
  }
  try {
    // Synchronous write: `app.exit` below must not cut it off.
    writeSync(1, ok ? "PROBE_OK\n" : "PROBE_FAIL\n");
  } catch {
    // stdout is gone; the exit code still answers.
  }
  app.exit(ok ? 0 : 1);
  // `app.exit` ends the process, but its type does not say so; the throw is only for the type checker.
  throw new Error("The secret storage probe did not exit.");
}
