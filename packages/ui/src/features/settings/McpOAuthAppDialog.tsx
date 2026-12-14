/**
 * The way in with the user's own OAuth client: the authorization server does not register BINDER
 * by itself, as Google's Workspace MCP servers do not, so Connect shows the plain setup guide and
 * the credential form first, and only then leaves for the provider's consent page.
 *
 * The secret goes once to the host, which keeps it sealed with the server's sign-in record. It is
 * never written into the row, and a saved secret never comes back to this side: the form only
 * learns that one is saved.
 */

import type { McpServerConfig } from "@openbot/contracts/ipc";
import type { McpOAuthAppFlow } from "@openbot/contracts/mcp-connect-flows";
import { Button, ExternalLink, Field, Input, ShieldCheck, Text } from "@openbot/ui";
import { createSignal, createStore, onSettled, Show } from "solid-js";
import { useText } from "../../text";
import { createConnectRun, type McpConnectBaseProps, McpConnectShell } from "./McpConnectShell";

/** What the host already holds for this server's sign-in app, without the secret. */
export interface McpOAuthAppSaved {
  clientId: string;
  secretSaved: boolean;
}

export interface McpOAuthAppDialogProps extends McpConnectBaseProps {
  flow: McpOAuthAppFlow;
  /** Reads the saved client, saving the row first when the host needs one to hold it. */
  onPrepare: (config: McpServerConfig) => Promise<McpOAuthAppSaved | null>;
  /**
   * Saves the typed client sealed on the host. `clientSecret` null keeps the saved secret. The
   * sign-in itself is `onTest`, which runs after the save.
   */
  onSaveClient: (
    config: McpServerConfig,
    flow: McpOAuthAppFlow,
    clientId: string,
    clientSecret: string | null,
  ) => Promise<void>;
  onOpenUrl?: ((url: string) => void) | undefined;
  hostName?: string | undefined;
  onCancelSignIn?: (() => void) | undefined;
}

export function McpOAuthAppDialog(props: McpOAuthAppDialogProps) {
  const { t: translate } = useText();
  // The guide words differ by provider; the dialog shape is the same.
  const text =
    props.flow.provider === "google"
      ? {
          description: (name: string, host: string) => translate("mcp.google.description", { name, host }),
          guideTitle: () => translate("mcp.google.guideTitle"),
          step1: () => translate("mcp.google.step1"),
          step2: () => translate("mcp.google.step2"),
          step3: (apis: string) => translate("mcp.google.step3", { apis }),
          step4: () => translate("mcp.google.step4"),
          clientId: () => translate("mcp.google.clientId"),
          clientSecret: () => translate("mcp.google.clientSecret"),
          secretSaved: () => translate("mcp.google.secretSaved"),
          openGuide: () => translate("mcp.google.openGuide"),
          saveAndSignIn: () => translate("mcp.google.saveAndSignIn"),
          signInSaved: () => translate("mcp.google.signInSaved"),
          savedClient: (name: string) => translate("mcp.google.savedClient", { name }),
          editClient: () => translate("mcp.google.editClient"),
          checking: () => translate("mcp.google.checking"),
        }
      : props.flow.provider === "meta"
        ? {
            description: (name: string, host: string) => translate("mcp.meta.description", { name, host }),
            guideTitle: () => translate("mcp.meta.guideTitle"),
            step1: () => translate("mcp.meta.step1"),
            step2: () => translate("mcp.meta.step2"),
            step3: (_apis: string) => translate("mcp.meta.step3"),
            step4: () => translate("mcp.meta.step4"),
            clientId: () => translate("mcp.meta.clientId"),
            clientSecret: () => translate("mcp.meta.clientSecret"),
            secretSaved: () => translate("mcp.meta.secretSaved"),
            openGuide: () => translate("mcp.meta.openGuide"),
            saveAndSignIn: () => translate("mcp.meta.saveAndSignIn"),
            signInSaved: () => translate("mcp.meta.signInSaved"),
            savedClient: (name: string) => translate("mcp.meta.savedClient", { name }),
            editClient: () => translate("mcp.meta.editClient"),
            checking: () => translate("mcp.meta.checking"),
          }
        : {
            description: (name: string, host: string) => translate("mcp.customClient.description", { name, host }),
            guideTitle: () => translate("mcp.customClient.guideTitle"),
            step1: () => translate("mcp.customClient.step1"),
            step2: () => translate("mcp.customClient.step2"),
            step3: (_apis: string) => translate("mcp.customClient.step3"),
            step4: () => translate("mcp.customClient.step4"),
            clientId: () => translate("mcp.customClient.clientId"),
            clientSecret: () => translate("mcp.customClient.clientSecret"),
            secretSaved: () => translate("mcp.customClient.secretSaved"),
            openGuide: () => translate("mcp.customClient.openGuide"),
            saveAndSignIn: () => translate("mcp.customClient.saveAndSignIn"),
            signInSaved: () => translate("mcp.customClient.signInSaved"),
            savedClient: (name: string) => translate("mcp.customClient.savedClient", { name }),
            editClient: () => translate("mcp.customClient.editClient"),
            checking: () => translate("mcp.customClient.checking"),
          };
  const { state, busy, forget, attempt } = createConnectRun(props);
  const [form, setForm] = createStore({ clientId: "", clientSecret: "", touched: false });
  const [saved, setSaved] = createSignal<McpOAuthAppSaved | null>(null);
  const [editing, setEditing] = createSignal(false);
  const [checking, setChecking] = createSignal(true);
  const showForm = () => !checking() && (saved() === null || editing());
  const secretRequired = () => !(saved()?.secretSaved && form.clientId.trim() === saved()?.clientId);
  const complete = () => form.clientId.trim().length > 0 && (!secretRequired() || form.clientSecret.length > 0);

  function signIn() {
    void attempt(async () => props.subject.config);
  }

  function submit() {
    if (!showForm()) return signIn();
    setForm((current) => {
      current.touched = true;
    });
    if (!complete()) return;
    void attempt(async () => {
      await props.onSaveClient(
        props.subject.config,
        props.flow,
        form.clientId.trim(),
        form.clientSecret ? form.clientSecret : null,
      );
      return props.subject.config;
    });
  }

  onSettled(() => {
    void props
      .onPrepare(props.subject.config)
      .then((held) => {
        setSaved(held);
        if (held) {
          setForm((current) => {
            current.clientId = held.clientId;
          });
          // The Connect click already asked to connect, and the client is saved: sign in at once.
          signIn();
        }
      })
      .catch(() => setSaved(null))
      .finally(() => setChecking(false));
  });

  const guide = () =>
    props.flow.docsUrl && props.onOpenUrl ? (
      <Button type="button" variant="outline" onClick={() => props.onOpenUrl?.(props.flow.docsUrl ?? "")}>
        {text.openGuide()}
        <ExternalLink aria-hidden="true" />
      </Button>
    ) : null;

  return (
    <McpConnectShell
      {...props}
      state={state}
      busy={busy}
      onCancelBusy={props.onCancelSignIn}
      description={text.description(props.subject.name, props.hostName ?? translate("mcp.connect.thisComputer"))}
      onSubmit={submit}
      action={
        <Button
          type="submit"
          size="sm"
          loading={busy() || checking()}
          loadingLabel={checking() ? text.checking() : translate("mcp.signIn.waiting")}
          disabled={showForm() && form.touched && !complete()}
        >
          {showForm() ? text.saveAndSignIn() : text.signInSaved()}
        </Button>
      }
    >
      <Show when={checking()}>
        <Text tone="muted">{text.checking()}</Text>
      </Show>
      <Show when={!checking() && saved() && !editing()}>
        <div class="mcp-connect-card">
          <p class="mcp-connect-row">
            <Text as="span">{text.savedClient(props.subject.name)}</Text>
          </p>
          <div class="mcp-connect-row">
            {guide()}
            <Button
              type="button"
              variant="outline"
              disabled={busy()}
              onClick={() => {
                setEditing(true);
                forget();
              }}
            >
              {text.editClient()}
            </Button>
          </div>
        </div>
      </Show>
      <Show when={showForm()}>
        <div class="mcp-connect-card">
          <div class="mcp-connect-row">
            <h3 class="mcp-local-heading">{text.guideTitle()}</h3>
            <ol class="mcp-local-steps">
              <li>{text.step1()}</li>
              <li>{text.step2()}</li>
              <li>{text.step3(props.flow.apis.join(", "))}</li>
              <li>{text.step4()}</li>
            </ol>
            {guide()}
          </div>
          <div class="mcp-connect-row">
            <Field
              label={text.clientId()}
              required
              error={form.touched && !form.clientId.trim() ? translate("mcp.connect.required") : undefined}
            >
              <Input
                type="text"
                autocomplete="off"
                spellcheck={false}
                value={form.clientId}
                disabled={busy()}
                onValueChange={(value) => {
                  setForm((current) => {
                    current.clientId = value;
                  });
                  forget();
                }}
              />
            </Field>
          </div>
          <div class="mcp-connect-row">
            <Field
              label={text.clientSecret()}
              description={saved()?.secretSaved ? text.secretSaved() : undefined}
              required={secretRequired()}
              error={
                form.touched && secretRequired() && !form.clientSecret ? translate("mcp.connect.required") : undefined
              }
            >
              <Input
                type="password"
                autocomplete="off"
                spellcheck={false}
                value={form.clientSecret}
                disabled={busy()}
                onValueChange={(value) => {
                  setForm((current) => {
                    current.clientSecret = value;
                  });
                  forget();
                }}
              />
            </Field>
          </div>
          <p class="mcp-connect-row mcp-connect-privacy">
            <ShieldCheck aria-hidden="true" />
            <Text as="span" tone="muted">
              {translate("mcp.connect.keptOn", { host: props.hostName ?? translate("mcp.connect.thisComputer") })}
            </Text>
          </p>
        </div>
      </Show>
    </McpConnectShell>
  );
}
