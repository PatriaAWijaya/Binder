import { VAULT_API_KEY_LIMIT, type VaultItemKind, type VaultSaveInput } from "@openbot/contracts/ipc";
import {
  UI_API_KEY_SCOPE_FIELD_ID,
  type UiBlockStatus,
  type UiBlockValue,
  type UiVaultSavedItem,
} from "@openbot/contracts/ui-blocks";
import type { AppTextKey } from "@openbot/i18n";
import { Button, CreditCard, Field, KeyRound, NativeSelect, UserRound } from "@openbot/ui";
import { createEffect, createSignal, createUniqueId, For, Match, onCleanup, Show, Switch, untrack } from "solid-js";
import { useText } from "../../text";
import { bindSecretFieldFocus } from "../conversation/ui-blocks/secret-field-focus";
import { UiBlockCard } from "../conversation/ui-blocks/UiBlockCard";
import {
  VAULT_BRAND_NAME,
  VaultCardLogo,
  VaultContactLogo,
  VaultRequestDialog,
  type VaultRequestScope,
  VaultSecretInput,
  VaultSiteLogo,
} from "./VaultPanel";

export interface VaultRequestCardProps {
  /** A `request_vault_item` kind, or `apiKey` for `request_api_key`. */
  kind: VaultItemKind;
  /** What the agent asks for, in its own words. */
  title: string;
  /** The agent that asks. Absent when the app does not know it. */
  agentName?: string | undefined;
  /** The fields that the agent filled in. A secret field is never one of them. An API key has its `name`. */
  prefill: Readonly<Record<string, string>>;
  /** Only for an API key: who can use it. */
  scope?: VaultRequestScope | undefined;
  /** Only for an API key: the agent's hint for the key, such as sk-…. */
  keyPlaceholder?: string | undefined;
  /** The label of the inline API key form's submit button. Absent means Save. */
  submitLabel?: string | undefined;
  status: UiBlockStatus;
  /** The item that the user saved. */
  saved?: UiVaultSavedItem | undefined;
  /** Why a closed request closed, such as a new chat message. Without it, the card says that nobody answered. */
  closedOutcome?: string | undefined;
  /** The values of the saved item that are not secret, for its summary line. */
  values?: Readonly<Record<string, UiBlockValue>> | undefined;
  /** Why the last answer failed, such as a skip that did not go through. */
  error?: string | undefined;
  /** The answer is on its way. */
  busy?: boolean | undefined;
  /**
   * Saves the item, with the chosen option of `scope` for an API key. A failure stays in the dialog, so
   * the user can correct a value. Absent in the history.
   */
  onSave?: ((input: VaultSaveInput, scope?: string) => Promise<void>) | undefined;
  /** Closes the request with nothing saved. */
  onSkip?: (() => void) | undefined;
  /** Reports a save for a typed but unsaved API key, so leaving the chat can offer to save it first. */
  onUnsavedKeyChange?: ((save: (() => Promise<boolean>) | undefined) => void) | undefined;
  elementRef?: ((element: HTMLElement | undefined) => void) | undefined;
}

const ADD_LABEL = {
  login: "vault.request.addLogin",
  card: "vault.request.addCard",
  contact: "vault.request.addContact",
} as const satisfies Record<Exclude<VaultItemKind, "apiKey">, AppTextKey>;

const text = (values: Readonly<Record<string, UiBlockValue>> | undefined, key: string) => {
  const value = values?.[key];
  return typeof value === "string" ? value.trim() : "";
};

function KindTile(props: { kind: VaultItemKind }) {
  return (
    <span class="vault-logo integration-logo-tile" aria-hidden="true">
      <Switch>
        <Match when={props.kind === "card"}>
          <CreditCard />
        </Match>
        <Match when={props.kind === "contact"}>
          <UserRound />
        </Match>
        <Match when={props.kind === "login" || props.kind === "apiKey"}>
          <KeyRound />
        </Match>
      </Switch>
    </span>
  );
}

function SavedLogo(props: { kind: VaultItemKind; saved: UiVaultSavedItem; values: VaultRequestCardProps["values"] }) {
  return (
    <Switch>
      <Match when={props.kind === "card"}>
        <VaultCardLogo brand={props.saved.brand ?? null} />
      </Match>
      <Match when={props.kind === "contact"}>
        <VaultContactLogo name={text(props.values, "fullName") || props.saved.name} />
      </Match>
      <Match when={props.kind === "login"}>
        <VaultSiteLogo website={text(props.values, "website") || props.saved.name} />
      </Match>
      <Match when={props.kind === "apiKey"}>
        <KindTile kind="apiKey" />
      </Match>
    </Switch>
  );
}

/** The inline form of an API key request: the key itself and, when the agent asks, who can use it. */
function ApiKeyRequestForm(props: {
  formId: string;
  name: string;
  placeholder?: string | undefined;
  scope?: VaultRequestScope | undefined;
  apiKey: string;
  scopeChoice: string;
  onKeyChange: (key: string) => void;
  onScopeChange: (scope: string) => void;
  onSubmit: () => void;
}) {
  const { sourceText } = useText();
  return (
    <form
      id={props.formId}
      class="ui-block-form-fields"
      novalidate
      onSubmit={(event) => {
        event.preventDefault();
        props.onSubmit();
      }}
    >
      <Field label={props.name}>
        <VaultSecretInput
          field="key"
          saved={false}
          value={props.apiKey}
          maxlength={VAULT_API_KEY_LIMIT}
          placeholder={props.placeholder}
          onChange={props.onKeyChange}
          onReveal={() => Promise.resolve("")}
          onRevealFailed={() => undefined}
        />
      </Field>
      <Show when={props.scope}>
        {(choice) => (
          <Field label={sourceText(choice().label)}>
            <NativeSelect
              value={props.scopeChoice}
              onChange={(event) => props.onScopeChange(event.currentTarget.value)}
            >
              <For each={choice().options}>{(option) => <option value={option}>{sourceText(option)}</option>}</For>
            </NativeSelect>
          </Field>
        )}
      </Show>
    </form>
  );
}

/**
 * The chat card of an agent's request for a Vault item or an API key. An API key is typed in the card
 * itself; the other kinds open the Vault dialog with the fields that the agent filled in. The user
 * types the secrets, which go to the Vault and never into the chat. Once saved, the card shows the item.
 */
export function VaultRequestCard(props: VaultRequestCardProps) {
  const { t, errorMessage, sourceText } = useText();
  const [dialogOpen, setDialogOpen] = createSignal(false);
  const formId = createUniqueId();
  const [apiKey, setApiKey] = createSignal("");
  const [scopeChoice, setScopeChoice] = createSignal(untrack(() => props.scope?.value ?? ""));
  const [saveFailure, setSaveFailure] = createSignal<string>();
  const [cardElement, setCardElement] = createSignal<HTMLElement>();
  onCleanup(() => {
    props.elementRef?.(undefined);
    props.onUnsavedKeyChange?.(undefined);
  });
  const pending = () => props.status === "pending";
  const keyForm = () => props.kind === "apiKey" && pending();

  createEffect(
    () => keyForm() && Boolean(props.onSave) && apiKey().trim() !== "",
    (unsaved) => props.onUnsavedKeyChange?.(unsaved ? saveApiKey : undefined),
  );

  createEffect(
    () => (keyForm() && props.onSave ? cardElement() : undefined),
    (card) => {
      if (!card) return;
      return bindSecretFieldFocus(card, () => document.getElementById(formId)?.querySelector("input"));
    },
  );

  async function saveApiKey(): Promise<boolean> {
    const save = props.onSave;
    if (!save || !keyForm() || props.busy || apiKey().trim() === "") return false;
    setSaveFailure(undefined);
    try {
      await save(
        { kind: "apiKey", id: null, name: props.prefill.name ?? "", notes: "", key: apiKey() },
        props.scope ? scopeChoice() : undefined,
      );
      setApiKey("");
      return true;
    } catch (cause) {
      setSaveFailure(errorMessage(cause, t("vault.failed")));
      return false;
    }
  }

  // The host saves an API key before the request closes, but keeps no item in the block for it.
  const saved = () => props.status === "answered" && (props.saved !== undefined || props.kind === "apiKey");

  /** The summary line of the saved item: for an API key, its name and who can use it. */
  const savedDetail = (saved: UiVaultSavedItem | undefined) => {
    switch (props.kind) {
      case "apiKey": {
        const scope = text(props.values, UI_API_KEY_SCOPE_FIELD_ID);
        return [props.prefill.name, scope && sourceText(scope)].filter(Boolean).join(" · ");
      }
      case "card": {
        if (!saved) return "";
        const masked =
          saved.last4 === undefined
            ? ""
            : t("vault.maskedCard", {
                brand: saved.brand ? VAULT_BRAND_NAME[saved.brand] : t("vault.kind.card"),
                last4: saved.last4,
              });
        return [masked, text(props.values, "expiry")].filter(Boolean).join(" · ");
      }
      case "login":
        return text(props.values, "username") || text(props.values, "website");
      case "contact":
        return (
          [text(props.values, "address"), text(props.values, "city"), text(props.values, "postalCode")]
            .filter(Boolean)
            .join(", ") ||
          text(props.values, "email") ||
          text(props.values, "phone")
        );
    }
  };

  const subtitle = () => {
    // The agent reads an API key from a file, so the card does not say that the agent never sees it.
    if (pending() && props.kind === "apiKey") return t("vault.request.apiKeyPrivate");
    if (pending())
      return props.agentName
        ? t("vault.request.private", { agent: props.agentName })
        : t("vault.request.privateUnnamed");
    return saved() ? savedDetail(props.saved) || undefined : undefined;
  };

  return (
    <UiBlockCard
      elementRef={(element) => {
        setCardElement(element);
        props.elementRef?.(element);
      }}
      class="vault-request"
      status={props.status}
      title={props.saved?.name || props.title}
      subtitle={subtitle()}
      icon={
        <span class="ui-block-icon vault-request-logo" aria-hidden="true">
          <Show when={props.saved} fallback={<KindTile kind={props.kind} />}>
            {(saved) => <SavedLogo kind={props.kind} saved={saved()} values={props.values} />}
          </Show>
        </span>
      }
      outcome={saved() ? t("vault.request.saved") : props.status === "closed" ? props.closedOutcome : undefined}
      outcomeBadge
      inlineActions={!keyForm()}
      busy={props.busy}
      error={props.error ?? saveFailure()}
      onSkip={props.onSkip}
      actions={
        <Show
          when={props.kind !== "apiKey" ? props.kind : undefined}
          fallback={
            <Button
              type="submit"
              size="sm"
              form={formId}
              disabled={!props.onSave || props.busy || apiKey().trim() === ""}
            >
              {props.submitLabel ?? t("common.save")}
            </Button>
          }
        >
          {(kind) => (
            <Button size="sm" disabled={!props.onSave || props.busy} onClick={() => setDialogOpen(true)}>
              {t(ADD_LABEL[kind()])}
            </Button>
          )}
        </Show>
      }
    >
      <Show when={keyForm()}>
        <ApiKeyRequestForm
          formId={formId}
          name={props.prefill.name ?? ""}
          placeholder={props.keyPlaceholder}
          scope={props.scope}
          apiKey={apiKey()}
          scopeChoice={scopeChoice()}
          onKeyChange={setApiKey}
          onScopeChange={setScopeChoice}
          onSubmit={() => void saveApiKey()}
        />
      </Show>
      <Show when={dialogOpen() && pending() ? props.onSave : undefined}>
        {(save) => (
          <VaultRequestDialog
            kind={props.kind}
            title={props.title}
            prefill={props.prefill}
            onSave={(input) => save()(input)}
            onClose={() => setDialogOpen(false)}
          />
        )}
      </Show>
    </UiBlockCard>
  );
}
