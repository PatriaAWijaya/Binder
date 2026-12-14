// Narrow DOM proof for the licence panel. Behavior assertions only.

import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { expect, it } from "vitest";
import { CrmLicencePanel } from "./CrmLicencePanel";
import {
  ACTIVE,
  createFakeLicencePort,
  EXPIRED,
  FAKE_CODE,
  INVALID,
  licenceFixtureText,
  NONE,
  OWNER,
} from "./licence-fixtures";

async function scenario(body: () => Promise<void>): Promise<void> {
  try {
    await body();
  } finally {
    cleanup();
  }
}

const text = licenceFixtureText;

async function typeCode(code: string): Promise<void> {
  const field = await screen.findByLabelText(text.codeLabel);
  fireEvent.input(field, { target: { value: code } });
}

it("owner needs no code and sees no field", () =>
  scenario(async () => {
    const port = createFakeLicencePort({ status: OWNER });
    render(() => <CrmLicencePanel port={port} text={text} initialStatus={OWNER} />);
    expect(await screen.findByText(text.statusLabel.owner)).toBeTruthy();
    expect(await screen.findByText(text.statusDescription.owner)).toBeTruthy();
    expect(screen.queryByLabelText(text.codeLabel)).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  }));

it("loads owner status when no initial status is given", () =>
  scenario(async () => {
    const port = createFakeLicencePort({ status: OWNER });
    render(() => <CrmLicencePanel port={port} text={text} />);
    expect(await screen.findByText(text.statusLabel.owner)).toBeTruthy();
    expect(screen.queryByLabelText(text.codeLabel)).toBeNull();
  }));

it("no licence shows prices and the field, and a misshapen code never reaches the port", () =>
  scenario(async () => {
    const port = createFakeLicencePort({ status: NONE });
    render(() => <CrmLicencePanel port={port} text={text} initialStatus={NONE} />);
    expect(await screen.findByText(text.statusLabel.none)).toBeTruthy();
    expect(await screen.findByText(text.priceLine.basic)).toBeTruthy();
    expect(await screen.findByText(text.priceLine.business)).toBeTruthy();
    expect(await screen.findByText(text.priceLine.premium)).toBeTruthy();
    await typeCode("bukan kode");
    const button = await screen.findByRole("button", { name: text.actionLabel.save });
    button.click();
    expect(await screen.findByText(text.refusalText.format)).toBeTruthy();
    expect(port.calls.saveCode).toBe(0);
  }));

it("a saved code can turn CRM Studio on from the same screen", () =>
  scenario(async () => {
    const port = createFakeLicencePort({ status: NONE });
    render(() => <CrmLicencePanel port={port} text={text} initialStatus={NONE} />);
    await typeCode(FAKE_CODE);
    const save = await screen.findByRole("button", { name: text.actionLabel.save });
    save.click();
    expect(await screen.findByText(text.savedText)).toBeTruthy();
    expect(await screen.findByText(text.statusLabel.active)).toBeTruthy();
    expect(port.calls.saveCode).toBe(1);
    expect(screen.queryByLabelText(text.codeLabel)).toBeNull();
    const activate = await screen.findByRole("button", { name: text.actionLabel.activate });
    activate.click();
    expect(await screen.findByText(text.activationActiveText)).toBeTruthy();
    expect(port.calls.activate).toBe(1);
  }));

it("a refused code keeps the active licence on screen", () =>
  scenario(async () => {
    const port = createFakeLicencePort({
      status: ACTIVE,
      saveOutcome: { saved: false, refusal: "forged", status: ACTIVE },
    });
    render(() => <CrmLicencePanel port={port} text={text} initialStatus={ACTIVE} formatDate={() => "13 Des 2027"} />);
    expect(await screen.findByText(text.activeDetail("Business", 5, "13 Des 2027"))).toBeTruthy();
    await typeCode(FAKE_CODE);
    const save = await screen.findByRole("button", { name: text.actionLabel.saveNew });
    save.click();
    expect(await screen.findByText(text.refusalText.forged)).toBeTruthy();
    expect(await screen.findByText(text.statusLabel.active)).toBeTruthy();
  }));

it("expired and invalid states read honestly", () =>
  scenario(async () => {
    const port = createFakeLicencePort({ status: EXPIRED });
    render(() => <CrmLicencePanel port={port} text={text} initialStatus={EXPIRED} formatDate={() => "1 Jan 2026"} />);
    expect(await screen.findByText(text.statusLabel.expired)).toBeTruthy();
    expect(await screen.findByText(text.expiredDetail("Basic", 1, "1 Jan 2026"))).toBeTruthy();
    cleanup();
    render(() => <CrmLicencePanel port={port} text={text} initialStatus={INVALID} />);
    expect(await screen.findByText(text.statusLabel.invalid)).toBeTruthy();
    expect(await screen.findByText(text.reasonText.forged)).toBeTruthy();
  }));
