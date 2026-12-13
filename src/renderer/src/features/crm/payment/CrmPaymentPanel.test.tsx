// Narrow DOM proof for the payment panel. Behavior assertions only.

import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { expect, it } from "vitest";
import { CrmPaymentPanel } from "./CrmPaymentPanel";
import { ALLOWED_PAYMENTS, createFakePaymentPort, paymentFixtureText } from "./payment-fixtures";

async function scenario(body: () => Promise<void>): Promise<void> {
  try {
    await body();
  } finally {
    cleanup();
  }
}

const text = paymentFixtureText;

it("allowed list shows the application as text only", () =>
  scenario(async () => {
    render(() => <CrmPaymentPanel port={createFakePaymentPort()} text={text} initialResult={ALLOWED_PAYMENTS} />);
    expect(await screen.findByText(text.title)).toBeTruthy();
    expect(await screen.findByText("PB-20261213-AB12")).toBeTruthy();
    expect(await screen.findByText("6281200000001")).toBeTruthy();
    // The message renders as text, never as markup.
    expect(await screen.findByText("<b>Sudah transfer</b>")).toBeTruthy();
    expect(await screen.findByText(text.statusLabelByStatus.menunggu)).toBeTruthy();
    expect(await screen.findByText(text.notDecided)).toBeTruthy();
  }));

it("denied shows plain words and no application", () =>
  scenario(async () => {
    render(() => (
      <CrmPaymentPanel
        port={createFakePaymentPort({ state: "denied", reason: "not_owner", applications: [] })}
        text={text}
        initialResult={{ state: "denied", reason: "not_owner", applications: [] }}
      />
    ));
    expect(await screen.findByText(text.denied.not_owner)).toBeTruthy();
    expect(screen.queryByText("PB-20261213-AB12")).toBeNull();
  }));

it("inactive and empty states read honestly", () =>
  scenario(async () => {
    render(() => (
      <CrmPaymentPanel
        port={createFakePaymentPort({ state: "inactive", reason: null, applications: [] })}
        text={text}
        initialResult={{ state: "inactive", reason: null, applications: [] }}
      />
    ));
    expect(await screen.findByText(text.inactive)).toBeTruthy();
    cleanup();
    render(() => (
      <CrmPaymentPanel
        port={createFakePaymentPort({ state: "allowed", reason: null, applications: [] })}
        text={text}
        initialResult={{ state: "allowed", reason: null, applications: [] }}
      />
    ));
    expect(await screen.findByText(text.empty)).toBeTruthy();
  }));

it("refresh loads again through the port", () =>
  scenario(async () => {
    let calls = 0;
    const port = {
      getApplications: async () => {
        calls += 1;
        return ALLOWED_PAYMENTS;
      },
    };
    render(() => (
      <CrmPaymentPanel
        port={port}
        text={text}
        initialResult={{ state: "denied", reason: "session_invalid", applications: [] }}
      />
    ));
    fireEvent.click(await screen.findByRole("button", { name: text.refresh }));
    expect(await screen.findByText("PB-20261213-AB12")).toBeTruthy();
    expect(calls).toBe(1);
  }));
