import { describe, expect, test } from "bun:test";
import { museSignInFailureMessage } from "./muse-login";

describe("museSignInFailureMessage", () => {
  test("keychain save failure gives the plain reopen step and hides the raw path", () => {
    const message = museSignInFailureMessage(
      "login succeeded but saving failed: failed to write credential file at /Users/x/.config/muse/auth.json: keychain unavailable and the meta slot is keychain-referenced (FM-008)",
    );
    expect(message).toContain("keychain");
    expect(message).toContain("Dock");
    expect(message).not.toContain("auth.json");
    expect(message).not.toContain("FM-008");
  });

  test("other reasons keep their own words", () => {
    expect(museSignInFailureMessage("account has no payment method")).toContain("payment method");
  });

  test("no reason gives the plain failure", () => {
    expect(museSignInFailureMessage(null).length).toBeGreaterThan(0);
    expect(museSignInFailureMessage(null)).not.toContain("keychain");
  });
});
