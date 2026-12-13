// Narrow DOM proof for the scrape settings panel. Behavior assertions only.
import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { expect, it } from "vitest";
import { CrmScrapePanel } from "./CrmScrapePanel";
import { createFakeScrapePort, freshFakeState, scrapeFixtureText } from "./scrape-fixtures";

async function scenario(body: () => Promise<void>): Promise<void> {
  try {
    await body();
  } finally {
    cleanup();
  }
}

const text = scrapeFixtureText;

function asInput(element: Element | undefined): HTMLInputElement {
  if (!(element instanceof HTMLInputElement)) throw new Error("input missing");
  return element;
}
function asButton(element: Element | undefined): HTMLElement {
  if (!(element instanceof HTMLElement)) throw new Error("button missing");
  return element;
}
const SECRET = "fixture-secret-value-123";

function mount() {
  const state = freshFakeState();
  render(() => (
    <CrmScrapePanel
      port={createFakeScrapePort(state)}
      text={text}
      initialSettings={state.settings}
      initialCredentials={state.credentials}
    />
  ));
  return state;
}

it("shows honest not connected route status per source and force off parked note", () =>
  scenario(async () => {
    mount();
    expect(await screen.findByText(text.title)).toBeTruthy();
    expect(screen.getAllByText(text.routeOfficialNotConnected).length).toBeGreaterThanOrEqual(4);
    expect(screen.getAllByText(text.routeOfficialNotAvailable).length).toBe(4);
    expect(screen.getAllByText(text.routeDirectOff).length).toBeGreaterThanOrEqual(9);
    expect(await screen.findByText(text.forceParked)).toBeTruthy();
    expect(await screen.findByText(text.intervalCurrentRandom)).toBeTruthy();
  }));

it("saves a credential, clears the field, and the secret leaves the DOM", () =>
  scenario(async () => {
    const state = mount();
    const fields = await screen.findAllByLabelText(text.secretLabel);
    const first = asInput(fields[0]);
    fireEvent.input(first, { target: { value: SECRET } });
    const saves = await screen.findAllByRole("button", { name: text.save });
    fireEvent.click(asButton(saves[0]));
    expect(await screen.findByText(text.saved)).toBeTruthy();
    const after = asInput((await screen.findAllByLabelText(text.secretLabel))[0]);
    expect(after.value).toBe("");
    expect(document.contains(first)).toBe(false);
    expect(document.body.innerHTML.includes(SECRET)).toBe(false);
    expect(JSON.stringify(state.credentials).includes(SECRET)).toBe(false);
    expect(screen.getAllByText(text.routeOfficialConnected).length).toBe(1);
  }));

it("refuses an empty secret honestly and saves nothing", () =>
  scenario(async () => {
    const state = mount();
    const saves = await screen.findAllByRole("button", { name: text.save });
    fireEvent.click(asButton(saves[0]));
    expect(await screen.findByText(text.formSecretRequired)).toBeTruthy();
    expect(state.savedInputs.length).toBe(0);
  }));

it("tests a connection with honest success and failure", () =>
  scenario(async () => {
    const state = mount();
    const tests = await screen.findAllByRole("button", { name: text.test });
    fireEvent.click(asButton(tests[0]));
    expect(await screen.findByText(text.testOk)).toBeTruthy();
    state.testOk = false;
    fireEvent.click(asButton(tests[0]));
    expect(await screen.findByText(text.testReason.unauthorized)).toBeTruthy();
  }));

it("turns force on only after inline confirmation and off again", () =>
  scenario(async () => {
    const state = mount();
    fireEvent.click(await screen.findByRole("button", { name: text.forceTurnOn }));
    expect(await screen.findByText(text.forceConfirmTitle)).toBeTruthy();
    expect(state.settings.forceEnabled).toBe(false);
    fireEvent.click(await screen.findByRole("button", { name: text.forceConfirmYes }));
    expect(await screen.findByText(text.forceSaved)).toBeTruthy();
    expect(state.settings.forceEnabled).toBe(true);
    fireEvent.click(await screen.findByRole("button", { name: text.forceTurnOff }));
    expect(await screen.findByText(text.forceStatusOff)).toBeTruthy();
    expect(state.settings.forceEnabled).toBe(false);
  }));

it("saves a manual interval, refuses an aggressive one, and clears to random", () =>
  scenario(async () => {
    const state = mount();
    const field = asInput(await screen.findByLabelText(text.intervalLabel));
    fireEvent.input(field, { target: { value: "500" } });
    fireEvent.click(await screen.findByRole("button", { name: text.intervalSave }));
    expect(await screen.findByText(text.intervalInvalid)).toBeTruthy();
    expect(state.settings.intervalMs).toBeNull();
    fireEvent.input(field, { target: { value: "3000" } });
    fireEvent.click(await screen.findByRole("button", { name: text.intervalSave }));
    expect(await screen.findByText(text.intervalCurrentManual(3000))).toBeTruthy();
    expect(state.settings.intervalMs).toBe(3000);
    fireEvent.click(await screen.findByRole("button", { name: text.intervalClear }));
    expect(await screen.findByText(text.intervalCurrentRandom)).toBeTruthy();
    expect(state.settings.intervalMs).toBeNull();
  }));

it("removes a credential after inline confirmation", () =>
  scenario(async () => {
    const state = mount();
    const fields = await screen.findAllByLabelText(text.secretLabel);
    fireEvent.input(asButton(fields[0]), { target: { value: SECRET } });
    const saves = await screen.findAllByRole("button", { name: text.save });
    fireEvent.click(asButton(saves[0]));
    expect(await screen.findByText(text.saved)).toBeTruthy();
    fireEvent.click(await screen.findByRole("button", { name: text.remove }));
    expect(await screen.findByText(text.removeConfirm)).toBeTruthy();
    fireEvent.click(await screen.findByRole("button", { name: text.removeConfirmYes }));
    expect(await screen.findByText(text.removed)).toBeTruthy();
    expect(state.credentials.sources[0]?.connected).toBe(false);
  }));
