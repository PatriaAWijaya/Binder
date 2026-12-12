import { isExtensionSignInSnoozedForever } from "@openbot/contracts/extension-sign-in";
import { Button, Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemTitle } from "@openbot/ui";
import { createEffect, createSignal, Show } from "solid-js";
import { useText } from "../../text";

export interface ExtensionSignInSnoozeCalls {
  snoozedUntil(): Promise<number | null>;
  unsnooze(): Promise<void>;
}

const SNOOZE_TIME_FORMAT: Intl.DateTimeFormatOptions = { weekday: "short", hour: "numeric", minute: "2-digit" };

export function ExtensionSignInSnoozeRow(props: { calls: ExtensionSignInSnoozeCalls; reloadKey?: unknown }) {
  // The extension sign-in text keys are not in the merged catalog yet; sourceText keeps the English.
  const { format, errorMessage, sourceText } = useText();
  const [snoozedUntil, setSnoozedUntil] = createSignal<number | null>(null);
  const [turningOn, setTurningOn] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);

  createEffect(
    () => [props.reloadKey, props.calls] as const,
    ([, calls]) => {
      void calls
        .snoozedUntil()
        .then(setSnoozedUntil)
        .catch(() => undefined);
    },
  );

  createEffect(
    () => snoozedUntil(),
    (until) => {
      if (until === null || isExtensionSignInSnoozedForever(until)) return;
      const timer = setTimeout(() => setSnoozedUntil(null), Math.max(0, until - Date.now()));
      return () => clearTimeout(timer);
    },
  );

  const description = (until: number) =>
    isExtensionSignInSnoozedForever(until)
      ? sourceText("Hidden until you turn them back on.")
      : sourceText(`Hidden until ${format.date(until, SNOOZE_TIME_FORMAT)}.`);

  async function turnOn(): Promise<void> {
    if (turningOn()) return;
    setTurningOn(true);
    setError(null);
    try {
      await props.calls.unsnooze();
      setSnoozedUntil(null);
    } catch (cause) {
      setError(errorMessage(cause, sourceText("Could not turn sign-in requests back on.")));
    } finally {
      setTurningOn(false);
    }
  }

  return (
    <Show when={snoozedUntil()}>
      {(until) => (
        <ItemGroup class="settings-modal-card">
          <Item data-settings-row="settings.profile.extensionSignIn.title">
            <ItemContent>
              <ItemTitle>{sourceText("Extension sign-in requests")}</ItemTitle>
              <ItemDescription>{description(until())}</ItemDescription>
              <Show when={error()}>{(message) => <ItemDescription role="alert">{message()}</ItemDescription>}</Show>
            </ItemContent>
            <ItemActions>
              <Button variant="outline" size="sm" loading={turningOn()} onClick={() => void turnOn()}>
                {sourceText("Turn back on")}
              </Button>
            </ItemActions>
          </Item>
        </ItemGroup>
      )}
    </Show>
  );
}
