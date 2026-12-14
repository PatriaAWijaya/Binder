import { describe, expect, it } from "vitest";
import { crmLocalSurfaceFor } from "./server-capabilities";

// The activation panel gate in the marketplace controller is
// `crmLocalSurface && calls().crmActivation`, and the desktop calls always
// offer activation. So this flag alone decides who sees the panel.
describe("crmLocalSurfaceFor", () => {
  it("gives the panel to a local server reached as remote (MasterWatch)", () => {
    expect(crmLocalSurfaceFor({ kind: "remote", thisComputer: true })).toBe(true);
  });

  it("withholds the panel from a joined server elsewhere", () => {
    expect(crmLocalSurfaceFor({ kind: "remote" })).toBe(false);
  });

  it("gives the panel to this computer itself", () => {
    expect(crmLocalSurfaceFor({ kind: "local" })).toBe(true);
    expect(crmLocalSurfaceFor(undefined)).toBe(true);
  });
});
