import { describe, expect, it } from "vitest";
import { keychainArguments, sandboxArguments } from "./local-servers";

// A server on this computer is never less sandboxed than the desktop app that starts it (#10585).
describe("sandboxArguments", () => {
  it("keeps the sandbox of a child when this process has it", () => {
    expect(sandboxArguments([])).toEqual([]);
    expect(sandboxArguments(["--ozone-platform=x11", "binder://open"])).toEqual([]);
  });

  it("gives the child --no-sandbox only when this process started with it", () => {
    expect(sandboxArguments(["--no-sandbox", "--ozone-platform=wayland"])).toEqual(["--no-sandbox"]);
  });

  it("does not take a value after -- as a switch", () => {
    expect(sandboxArguments(["--", "--no-sandbox"])).toEqual([]);
  });

  it("does not take a similar switch as --no-sandbox", () => {
    expect(sandboxArguments(["--no-sandbox-extra", "--disable-gpu-sandbox"])).toEqual([]);
  });
});

// A local server child uses the same keychain mode as the desktop app that starts it.
describe("keychainArguments", () => {
  it("returns nothing when this process has no keychain switch", () => {
    expect(keychainArguments([])).toEqual([]);
    expect(keychainArguments(["--ozone-platform=x11", "binder://open"])).toEqual([]);
  });

  it("gives the child each keychain switch that this process started with", () => {
    expect(keychainArguments(["--use-mock-keychain"])).toEqual(["--use-mock-keychain"]);
    expect(keychainArguments(["--password-store=basic"])).toEqual(["--password-store=basic"]);
    expect(keychainArguments(["--use-mock-keychain", "--password-store=basic"])).toEqual([
      "--use-mock-keychain",
      "--password-store=basic",
    ]);
  });

  it("does not take a value after -- as a switch", () => {
    expect(keychainArguments(["--", "--use-mock-keychain", "--password-store=basic"])).toEqual([]);
  });

  it("does not take a similar switch as a keychain switch", () => {
    expect(keychainArguments(["--use-mock-keychain-extra", "--password-store=kwallet"])).toEqual([]);
    expect(keychainArguments(["--password-store", "basic"])).toEqual([]);
  });
});
