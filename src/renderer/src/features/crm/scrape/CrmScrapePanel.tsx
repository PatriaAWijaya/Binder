// Scrape settings on the local CRM Studio page. Route status per source,
// sealed credential forms, the recorded direct scrape choice with its risk
// warning, and the wait between requests. A secret is typed, saved, and
// cleared from the field at once. It is never shown again.
import { Button, Field, Input } from "@openbot/ui";
import type { JSX } from "@solidjs/web";
import { createStore, createUniqueId, For, onSettled, Show } from "solid-js";
import type {
  CrmScrapeCredentialSource,
  CrmScrapeCredentialsStatus,
  CrmScrapeSettingsStatus,
  CrmScrapeSource,
  CrmScrapeText,
  ScrapePort,
} from "./scrape-port";

const CREDENTIAL_SOURCES: readonly Exclude<CrmScrapeCredentialSource, "apify">[] = [
  "maps",
  "telegram",
  "facebook",
  "instagram",
];
const ALL_SOURCES: readonly CrmScrapeSource[] = [
  "maps",
  "wa_group",
  "fb_group",
  "tg_group",
  "telegram",
  "instagram",
  "threads",
  "tiktok",
  "facebook",
];

interface Notice {
  text: string;
  failed: boolean;
}

export function CrmScrapePanel(props: {
  port: ScrapePort;
  text: CrmScrapeText;
  initialSettings?: CrmScrapeSettingsStatus;
  initialCredentials?: CrmScrapeCredentialsStatus;
}): JSX.Element {
  const [state, setState] = createStore<{
    settings: CrmScrapeSettingsStatus | null;
    credentials: CrmScrapeCredentialsStatus | null;
    failed: boolean;
    busy: string | null;
    secrets: Record<string, string>;
    accountId: string;
    actors: Record<string, string>;
    notices: Record<string, Notice>;
    confirmingForce: boolean;
    confirmingRemove: string | null;
    interval: string;
    formEpoch: number;
    selectedCredential: CrmScrapeCredentialSource;
  }>({
    settings: props.initialSettings ?? null,
    credentials: props.initialCredentials ?? null,
    failed: false,
    busy: null,
    secrets: {},
    accountId: "",
    actors: {},
    notices: {},
    confirmingForce: false,
    confirmingRemove: null,
    interval: props.initialSettings?.intervalMs != null ? String(props.initialSettings.intervalMs) : "",
    formEpoch: 0,
    selectedCredential: "maps",
  });

  const notice = (key: string, text: string, failed = false) =>
    setState((d) => {
      d.notices = { ...d.notices, [key]: { text, failed } };
    });

  const load = async (): Promise<void> => {
    setState((d) => {
      d.busy = "load";
    });
    try {
      const [settings, credentials] = await Promise.all([props.port.getSettings(), props.port.getCredentials()]);
      setState((d) => {
        d.settings = settings;
        d.credentials = credentials;
        d.failed = false;
        d.interval = settings.intervalMs != null ? String(settings.intervalMs) : "";
      });
    } catch {
      setState((d) => {
        d.failed = true;
      });
    } finally {
      setState((d) => {
        d.busy = null;
      });
    }
  };

  onSettled(() => {
    if (!props.initialSettings || !props.initialCredentials) void load();
  });

  const saveCredential = async (source: CrmScrapeCredentialSource): Promise<void> => {
    const secret = (state.secrets[source] ?? "").trim();
    if (!secret) return notice(source, props.text.formSecretRequired, true);
    if (source === "instagram" && !state.accountId.trim()) return notice(source, props.text.formAccountRequired, true);
    setState((d) => {
      d.busy = source;
    });
    try {
      const actors =
        source === "apify"
          ? Object.fromEntries(
              ALL_SOURCES.filter((s) => (state.actors[s] ?? "").trim()).map((s) => [s, (state.actors[s] ?? "").trim()]),
            )
          : null;
      const result = await props.port.saveCredential({
        source,
        secret,
        accountId: source === "instagram" ? state.accountId.trim() : null,
        actors,
      });
      setState((d) => {
        d.credentials = result.status;
        d.secrets = { ...d.secrets, [source]: "" };
        if (source === "instagram") d.accountId = "";
        if (source === "apify") d.actors = {};
        d.formEpoch += 1;
      });
      notice(source, result.saved ? props.text.saved : props.text.saveFailed, !result.saved);
    } catch {
      setState((d) => {
        d.secrets = { ...d.secrets, [source]: "" };
        d.formEpoch += 1;
      });
      notice(source, props.text.saveFailed, true);
    } finally {
      setState((d) => {
        d.busy = null;
      });
    }
  };

  const testCredential = async (source: CrmScrapeCredentialSource): Promise<void> => {
    setState((d) => {
      d.busy = `test:${source}`;
    });
    try {
      const result = await props.port.testCredential({ source });
      notice(source, result.ok ? props.text.testOk : props.text.testReason[result.reason ?? "network"], !result.ok);
    } catch {
      notice(source, props.text.testReason.network, true);
    } finally {
      setState((d) => {
        d.busy = null;
      });
    }
  };

  const removeCredential = async (source: CrmScrapeCredentialSource): Promise<void> => {
    setState((d) => {
      d.busy = `remove:${source}`;
      d.confirmingRemove = null;
    });
    try {
      const result = await props.port.deleteCredential({ source });
      setState((d) => {
        d.credentials = result.status;
      });
      notice(source, result.deleted ? props.text.removed : props.text.saveFailed, !result.deleted);
    } catch {
      notice(source, props.text.saveFailed, true);
    } finally {
      setState((d) => {
        d.busy = null;
      });
    }
  };

  const setForce = async (forceEnabled: boolean): Promise<void> => {
    const current = state.settings;
    if (!current) return;
    setState((d) => {
      d.busy = "force";
      d.confirmingForce = false;
    });
    try {
      const next = await props.port.setSettings({
        forceEnabled,
        forceConfirmed: forceEnabled,
        intervalMs: current.intervalMs,
      });
      setState((d) => {
        d.settings = next;
      });
      notice(
        "force",
        next.state === "active" && next.forceEnabled === forceEnabled ? props.text.forceSaved : props.text.forceFailed,
        !(next.state === "active" && next.forceEnabled === forceEnabled),
      );
    } catch {
      notice("force", props.text.forceFailed, true);
    } finally {
      setState((d) => {
        d.busy = null;
      });
    }
  };

  const saveInterval = async (raw: string): Promise<void> => {
    const current = state.settings;
    if (!current) return;
    const trimmed = raw.trim();
    const intervalMs = trimmed === "" ? null : Number(trimmed);
    if (intervalMs !== null && (!Number.isInteger(intervalMs) || intervalMs < 2000 || intervalMs > 60000)) {
      return notice("interval", props.text.intervalInvalid, true);
    }
    setState((d) => {
      d.busy = "interval";
    });
    try {
      const next = await props.port.setSettings({
        forceEnabled: current.forceEnabled,
        forceConfirmed: current.forceConfirmed,
        intervalMs,
      });
      setState((d) => {
        d.settings = next;
        d.interval = next.intervalMs != null ? String(next.intervalMs) : "";
        d.formEpoch += 1;
      });
      notice(
        "interval",
        next.state === "active" ? props.text.intervalSaved : props.text.intervalFailed,
        next.state !== "active",
      );
    } catch {
      notice("interval", props.text.intervalFailed, true);
    } finally {
      setState((d) => {
        d.busy = null;
      });
    }
  };

  const titleId = createUniqueId();
  const noticeView = (key: string) => (
    <Show when={state.notices[key]}>
      {(n) => (
        <p
          class="crm-scrape-status"
          role={n().failed ? "alert" : "status"}
          aria-live={n().failed ? "assertive" : "polite"}
        >
          {n().text}
        </p>
      )}
    </Show>
  );

  const credentialForm = (source: CrmScrapeCredentialSource, connected: boolean) => (
    <div class="crm-scrape-form">
      <Field label={props.text.secretLabel} description={props.text.formSealed}>
        <Input
          size="lg"
          type="password"
          autocomplete="off"
          spellcheck={false}
          value={state.secrets[source] ?? ""}
          onValueChange={(value) =>
            setState((d) => {
              d.secrets = { ...d.secrets, [source]: value };
            })
          }
        />
      </Field>
      <Show when={source === "instagram"}>
        <Field label={props.text.accountLabel} description={props.text.formInstagramAccount}>
          <Input
            size="lg"
            type="text"
            autocomplete="off"
            spellcheck={false}
            value={state.accountId}
            onValueChange={(value) =>
              setState((d) => {
                d.accountId = value;
              })
            }
          />
        </Field>
      </Show>
      <Show when={source === "apify"}>
        <p class="crm-scrape-description">{props.text.formActorHelp}</p>
        <For each={ALL_SOURCES}>
          {(actorSource) => (
            <Field label={props.text.actorLabel(props.text.sourceLabel[actorSource])}>
              <Input
                size="lg"
                type="text"
                autocomplete="off"
                spellcheck={false}
                value={state.actors[actorSource] ?? ""}
                onValueChange={(value) =>
                  setState((d) => {
                    d.actors = { ...d.actors, [actorSource]: value };
                  })
                }
              />
            </Field>
          )}
        </For>
      </Show>
      <div class="crm-scrape-actions">
        <Button size="lg" disabled={state.busy !== null} onClick={() => void saveCredential(source)}>
          {props.text.save}
        </Button>
        <Button variant="outline" size="lg" disabled={state.busy !== null} onClick={() => void testCredential(source)}>
          {props.text.test}
        </Button>
        <Show when={connected}>
          <Button
            variant="outline"
            size="lg"
            disabled={state.busy !== null}
            onClick={() =>
              setState((d) => {
                d.confirmingRemove = source;
              })
            }
          >
            {props.text.remove}
          </Button>
        </Show>
      </div>
      <Show when={state.confirmingRemove === source}>
        <fieldset class="crm-scrape-confirm">
          <legend>{props.text.removeConfirm}</legend>
          <div class="crm-scrape-actions">
            <Button size="lg" disabled={state.busy !== null} onClick={() => void removeCredential(source)}>
              {props.text.removeConfirmYes}
            </Button>
            <Button
              variant="outline"
              size="lg"
              onClick={() =>
                setState((d) => {
                  d.confirmingRemove = null;
                })
              }
            >
              {props.text.goBack}
            </Button>
          </div>
        </fieldset>
      </Show>
      {noticeView(source)}
    </div>
  );

  return (
    <section class="crm-scrape" aria-labelledby={titleId}>
      <div class="crm-scrape-header">
        <h2 id={titleId} class="crm-scrape-title">
          {props.text.title}
        </h2>
        <Button variant="outline" size="lg" disabled={state.busy !== null} onClick={() => void load()}>
          {props.text.refresh}
        </Button>
      </div>
      <p class="crm-scrape-description">{props.text.description}</p>
      <Show when={state.failed}>
        <p class="crm-scrape-status" role="alert">
          {props.text.loadFailed}
        </p>
      </Show>
      <Show
        when={state.settings && state.credentials}
        fallback={<p class="crm-scrape-description">{props.text.loading}</p>}
      >
        <Show when={state.settings?.state !== "active"}>
          <p class="crm-scrape-status" role="status">
            {props.text.inactive}
          </p>
        </Show>

        <div class="crm-scrape-block">
          <h3 class="crm-scrape-heading">{props.text.routeHeading}</h3>
          <table class="crm-scrape-table">
            <tbody>
              <For each={state.credentials?.sources ?? []} keyed={(row) => row.source}>
                {(row) => (
                  <tr>
                    <th scope="row">{props.text.sourceLabel[row().source]}</th>
                    <td>
                      {!row().hasOfficialApi
                        ? props.text.routeOfficialNotAvailable
                        : row().connected
                          ? props.text.routeOfficialConnected
                          : props.text.routeOfficialNotConnected}
                    </td>
                    <td>
                      {state.credentials?.apify.connected
                        ? props.text.routeApifyConnected
                        : props.text.routeApifyNotConnected}
                      {". "}
                      {state.credentials?.apify.actorSources.includes(row().source)
                        ? props.text.routeActorSet
                        : props.text.routeActorNotSet}
                    </td>
                    <td>{state.settings?.forceEnabled ? props.text.routeDirectOn : props.text.routeDirectOff}</td>
                  </tr>
                )}
              </For>
            </tbody>
          </table>
        </div>

        <div class="crm-scrape-block">
          <h3 class="crm-scrape-heading">{props.text.credentialsTitle}</h3>
          <p class="crm-scrape-description">{props.text.credentialsDescription}</p>
          <fieldset class="crm-scrape-source-picker">
            <legend>{props.text.sourcePickerLabel}</legend>
            <For each={[...CREDENTIAL_SOURCES, "apify" as const]}>
              {(source) => {
                const connected = () =>
                  source === "apify"
                    ? (state.credentials?.apify.connected ?? false)
                    : (state.credentials?.sources.find((entry) => entry.source === source)?.connected ?? false);
                return (
                  <Button
                    size="lg"
                    variant={state.selectedCredential === source ? "default" : "outline"}
                    aria-pressed={state.selectedCredential === source ? "true" : "false"}
                    onClick={() =>
                      setState((d) => {
                        // An unsaved secret never lingers for another source.
                        d.secrets = {};
                        d.accountId = "";
                        d.confirmingRemove = null;
                        d.selectedCredential = source;
                        d.formEpoch += 1;
                      })
                    }
                  >
                    {source === "apify" ? props.text.apify : props.text.sourceLabel[source]}
                    {" · "}
                    {connected() ? props.text.connected : props.text.notConnected}
                  </Button>
                );
              }}
            </For>
          </fieldset>
          <div class="crm-scrape-source">
            <For each={[`${state.selectedCredential}:${state.formEpoch}`]}>
              {() =>
                credentialForm(
                  state.selectedCredential,
                  state.selectedCredential === "apify"
                    ? (state.credentials?.apify.connected ?? false)
                    : (state.credentials?.sources.find((entry) => entry.source === state.selectedCredential)
                        ?.connected ?? false),
                )
              }
            </For>
          </div>
        </div>

        <div class="crm-scrape-block">
          <h3 class="crm-scrape-heading">{props.text.forceHeading}</h3>
          <p class="crm-scrape-description">{props.text.forceWarning}</p>
          <p class="crm-scrape-status" role="status">
            {state.settings?.forceEnabled
              ? state.settings.forceChangedAt
                ? props.text.forceStatusOn(new Date(state.settings.forceChangedAt).toLocaleDateString())
                : props.text.forceStatusOnNoDate
              : props.text.forceStatusOff}
          </p>
          <Show when={!state.settings?.forceEnabled}>
            <p class="crm-scrape-description">{props.text.forceParked}</p>
          </Show>
          <Show
            when={state.confirmingForce}
            fallback={
              <Button
                size="lg"
                disabled={state.busy !== null || state.settings?.state !== "active"}
                onClick={() =>
                  state.settings?.forceEnabled
                    ? void setForce(false)
                    : setState((d) => {
                        d.confirmingForce = true;
                      })
                }
              >
                {state.settings?.forceEnabled ? props.text.forceTurnOff : props.text.forceTurnOn}
              </Button>
            }
          >
            <fieldset class="crm-scrape-confirm">
              <legend>{props.text.forceConfirmTitle}</legend>
              <p>{props.text.forceConfirmBody}</p>
              <div class="crm-scrape-actions">
                <Button size="lg" disabled={state.busy !== null} onClick={() => void setForce(true)}>
                  {props.text.forceConfirmYes}
                </Button>
                <Button
                  variant="outline"
                  size="lg"
                  onClick={() =>
                    setState((d) => {
                      d.confirmingForce = false;
                    })
                  }
                >
                  {props.text.goBack}
                </Button>
              </div>
            </fieldset>
          </Show>
          {noticeView("force")}
        </div>

        <div class="crm-scrape-block">
          <h3 class="crm-scrape-heading">{props.text.intervalHeading}</h3>
          <p class="crm-scrape-status" role="status">
            {state.settings?.intervalMs != null
              ? props.text.intervalCurrentManual(state.settings.intervalMs)
              : props.text.intervalCurrentRandom}
          </p>
          <For each={[state.formEpoch]}>
            {() => (
              <Field label={props.text.intervalLabel} description={props.text.intervalHelp}>
                <Input
                  size="lg"
                  type="number"
                  inputmode="numeric"
                  autocomplete="off"
                  value={state.interval}
                  onValueChange={(value) =>
                    setState((d) => {
                      d.interval = value;
                    })
                  }
                />
              </Field>
            )}
          </For>
          <div class="crm-scrape-actions">
            <Button
              size="lg"
              disabled={state.busy !== null || state.settings?.state !== "active"}
              onClick={() => void saveInterval(state.interval)}
            >
              {props.text.intervalSave}
            </Button>
            <Button
              variant="outline"
              size="lg"
              disabled={state.busy !== null || state.settings?.state !== "active"}
              onClick={() => void saveInterval("")}
            >
              {props.text.intervalClear}
            </Button>
          </div>
          {noticeView("interval")}
        </div>
      </Show>
    </section>
  );
}
