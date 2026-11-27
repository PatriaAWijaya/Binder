// The custom gateway (D16): one dialog over the custom endpoint form, with the fields Paperclip's
// gateway dialog has and BINDER needs. The provider id is fixed (`gateway`) and never shown, so the
// wizard can tell the gateway from the other endpoints; the format and auth mode are new, and the
// model rows, the kept-key semantics, the discovery, and the URL validation are the custom
// provider form's, unchanged. The old `CustomProviderDialog` is not touched: its callers keep the
// provider id field, the headers, and the "Runs on" picker this dialog does not show.
//
// A format the harness cannot run for this URL is disabled in the list and refused on submit, so
// the dialog never saves a gateway that cannot run (`gatewayFormatAvailability` is the one place
// that decides). There is no Test Connection: the dialog says the connection is tested with the
// chosen model in the agent's execution environment after connecting, and the card reads
// "Tersimpan", never "Teruji".

import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import type {
  CustomProviderAuthMode,
  CustomProviderFormat,
  CustomProviderHarness,
  CustomProviderInputKind,
  CustomProviderReasoningEffort,
  SaveCustomProviderInput,
} from "@openbot/contracts/ipc";
import {
  CUSTOM_PROVIDER_AUTH_MODES,
  CUSTOM_PROVIDER_DEFAULT_INPUTS,
  CUSTOM_PROVIDER_FORMATS,
  CUSTOM_PROVIDER_HARNESS_INPUT_KINDS,
  CUSTOM_PROVIDER_LIMITS,
  CUSTOM_PROVIDER_REASONING_EFFORTS,
  DEFAULT_CUSTOM_PROVIDER_AUTH_MODE,
  DEFAULT_CUSTOM_PROVIDER_FORMAT,
  DEFAULT_CUSTOM_PROVIDER_HARNESS,
  GATEWAY_CUSTOM_PROVIDER_ID,
} from "@openbot/contracts/ipc";
import type { AppTextKey } from "@openbot/i18n";
import {
  Button,
  Dialog,
  Field,
  Heading,
  IconButton,
  Input,
  RefreshCw,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SlidersHorizontal,
  Spinner,
  Text,
  X,
} from "@openbot/ui";
import { createScrollFades } from "@openbot/ui/components/createScrollFades";
import { REASONING_LABEL } from "@openbot/ui/components/ProviderModelPicker";
import type { CustomProviderHarnessChoice } from "@openbot/ui/features/custom-providers/CustomProviderDialog";
import {
  blankModel,
  type CustomProviderDraft,
  type CustomProviderEndpoint,
  type CustomProviderErrors,
  customProviderValue,
  type DiscoveredModel,
  emptyCustomProviderDraft,
  fillFoundValues,
  gatewayFormatAvailability,
  gatewayFormatHintKind,
  hasCustomProviderError,
  holdsFoundValues,
  type ModelDiscovery,
  tokenCountEditText,
  tokenCountRestText,
  tokenCountText,
  validateCustomProvider,
} from "@openbot/ui/features/custom-providers/custom-provider-form";
import { FoundModelPicker } from "@openbot/ui/features/custom-providers/FoundModelPicker";
import { ModelChoiceMenu } from "@openbot/ui/features/custom-providers/ModelChoiceMenu";
import {
  type RepeatableColumn,
  RepeatableRows,
  type RepeatableTable,
} from "@openbot/ui/features/custom-providers/RepeatableRows";
import { useText } from "@openbot/ui/text";
import { createEffect, createSignal, createStore, Match, onSettled, Show, Switch, untrack } from "solid-js";

// Examples of identifiers and addresses. They are not words, so they are the same in each language.
const GATEWAY_URL_PLACEHOLDER = "https://gateway.example.com/v1";
const MODEL_ID_PLACEHOLDER = "model-id";

const INPUT_KIND_LABEL = {
  image: "customProvider.model.inputImage",
  pdf: "customProvider.model.inputPdf",
} as const satisfies Record<CustomProviderInputKind, AppTextKey>;

const FORMAT_LABEL = {
  "chat-completions": "company.setup.gateway.format.chatCompletions",
  "anthropic-messages": "company.setup.gateway.format.anthropicMessages",
  "openai-responses": "company.setup.gateway.format.openaiResponses",
} as const satisfies Record<CustomProviderFormat, AppTextKey>;

const FORMAT_HINT_LABEL = {
  anthropic: "company.setup.gateway.format.hintAnthropic",
  responses: "company.setup.gateway.format.hintResponses",
  pi: "company.setup.gateway.format.hintPi",
  default: "company.setup.gateway.format.hint",
} as const satisfies Record<ReturnType<typeof gatewayFormatHintKind>, AppTextKey>;

const AUTH_LABEL = {
  bearer: "company.setup.gateway.auth.bearer",
  "x-api-key": "company.setup.gateway.auth.apiKey",
  none: "company.setup.gateway.auth.none",
} as const satisfies Record<CustomProviderAuthMode, AppTextKey>;

type ModelRow = CustomProviderDraft["models"][number];

/**
 * Storybook and Solid both hand this object over as a proxy, and `structuredClone` refuses a proxy
 * with a `DataCloneError`, so the two nested lists are copied by hand.
 */
function cloneDraft(draft: CustomProviderDraft): CustomProviderDraft {
  return {
    ...draft,
    models: draft.models.map((model) => ({
      ...model,
      ...(model.reasoningEfforts ? { reasoningEfforts: [...model.reasoningEfforts] } : {}),
      ...(model.inputs ? { inputs: [...model.inputs] } : {}),
    })),
    headers: draft.headers.map((header) => ({ ...header })),
  };
}

interface CustomGatewayDialogProps {
  open: boolean;
  /** Prefilled fields, for editing a saved gateway. Defaults to a blank gateway form. */
  draft?: CustomProviderDraft | undefined;
  /** Set by a story to show the messages without typing into every field first. */
  showErrors?: boolean | undefined;
  busy?: boolean | undefined;
  submitError?: string | null | undefined;
  /** The open form edits a saved gateway, so a blank key field keeps the saved key. */
  editing?: boolean | undefined;
  /** Main holds a key for this gateway. A blank key field keeps it. */
  apiKeyKept?: boolean | undefined;
  /**
   * The providers that can run the gateway. The dialog names the first one that can run it now
   * on submit, as the custom provider dialog does; it shows no "Runs on" picker of its own.
   */
  harnesses?: readonly CustomProviderHarnessChoice[] | undefined;
  /**
   * The last model list request. The host owns it because the request leaves the renderer. Without
   * `onDiscoverModels` the dialog has no find control and only the typed rows.
   */
  discovery?: ModelDiscovery | undefined;
  onDiscoverModels?: ((endpoint: CustomProviderEndpoint) => void) | undefined;
  onSubmit: (value: SaveCustomProviderInput) => void;
  onCancel: () => void;
}

export function CustomGatewayDialog(props: CustomGatewayDialogProps) {
  const { t, format } = useText();
  // The form owns its state from here on: the incoming draft is read once, as a snapshot, so later
  // edits by the caller do not reach in and overwrite what the user is typing.
  const [draft, setDraft] = createStore<CustomProviderDraft>(
    untrack(() => (props.draft ? cloneDraft(props.draft) : emptyCustomProviderDraft())),
  );
  // Nothing is red until the user has asked BINDER to accept the form, so a blank form does not
  // open covered in messages about fields nobody has reached yet.
  const [submitted, setSubmitted] = createSignal(untrack(() => Boolean(props.showErrors)));

  // Set by a Find click: the list that it gets fills the empty fields of the rows (#3946).
  let fillNextList = false;

  /**
   * The host keeps this dialog mounted after a close, and the draft above is a snapshot, so without
   * this a second open reopens the form still holding the last gateway - including its API key.
   * Re-snapshot on the false-to-true edge only, never while the dialog is open.
   *
   * The draft is read in the compute function, not the callback: the call site passes it as a
   * conditional expression, so its getter creates a memo, and a memo created in an effect callback
   * throws `PRIMITIVE_IN_EFFECT_CALLBACK` and halts the UI. Both reads are untracked, so a later
   * change of the draft prop does not re-run the effect or reach the open form.
   */
  createEffect(
    () => ({
      open: props.open,
      draft: untrack(() => props.draft),
      showErrors: untrack(() => Boolean(props.showErrors)),
    }),
    ({ open, draft, showErrors }, previous) => {
      if (!open || previous?.open) return;
      // A snapshot: a later change of the draft prop must not reach the open form.
      setDraft(() => (draft ? cloneDraft(draft) : emptyCustomProviderDraft()));
      setSubmitted(showErrors);
      fillNextList = false;
    },
  );

  const errors = () =>
    validateCustomProvider(draft, { locked: true }, t, format, { apiKeyRequired: keyRequired(), harness: harness() });
  const shown = (): CustomProviderErrors | null => (submitted() ? errors() : null);
  const busy = () => Boolean(props.busy);
  const discovery = (): ModelDiscovery => props.discovery ?? { status: "idle" };
  const [mount, setMount] = createSignal<HTMLElement | undefined>(undefined);
  /** The format the form saves: the draft's, or Chat Completions for a draft without one. */
  const formatChoice = (): CustomProviderFormat => draft.format ?? DEFAULT_CUSTOM_PROVIDER_FORMAT;
  /** The auth mode the form saves: the draft's, or Bearer token for a draft without one. */
  const authMode = (): CustomProviderAuthMode => draft.authMode ?? DEFAULT_CUSTOM_PROVIDER_AUTH_MODE;
  /** Whether the auth mode needs a key typed: a kept key stays when the field is blank. */
  const keyRequired = () => authMode() !== "none" && !props.apiKeyKept;
  /** The saved choice, or the first provider that can run the endpoint now. */
  const harness = (): CustomProviderHarness =>
    draft.harness ?? props.harnesses?.find((choice) => choice.ready)?.id ?? DEFAULT_CUSTOM_PROVIDER_HARNESS;
  /** Which format the harness can run for the URL the user typed. */
  const availability = () => gatewayFormatAvailability(draft.baseUrl, harness());
  /** Why the format list looks the way it does, for the hint under the field. */
  const formatHint = () => t(FORMAT_HINT_LABEL[gatewayFormatHintKind(draft.baseUrl, harness())]);

  // The form itself scrolls, and its own box keeps the same size when a row is added, so the
  // helper's ResizeObserver never fires for new content. Remeasure on what changes the height.
  const fades = createScrollFades();
  onSettled(() => fades.stop);
  createEffect(
    () => ({
      models: draft.models.length,
      errors: shown(),
      discovery: discovery().status,
    }),
    () => fades.remeasure(),
  );

  const modelNameColumns: readonly [RepeatableColumn<ModelRow>, RepeatableColumn<ModelRow>] = [
    {
      label: (number) => t("customProvider.model.id", { number }),
      placeholder: () => MODEL_ID_PLACEHOLDER,
      maxlength: INPUT_LIMITS.modelName,
      identifier: true,
      read: (row) => row.id,
      write: (index, value) =>
        setDraft((state) => {
          const model = state.models[index];
          if (model) model.id = value;
        }),
    },
    {
      label: (number) => t("customProvider.model.name", { number }),
      placeholder: () => t("customProvider.model.namePlaceholder"),
      maxlength: INPUT_LIMITS.modelName,
      read: (row) => row.name,
      write: (index, value) =>
        setDraft((state) => {
          const model = state.models[index];
          if (model) model.name = value;
        }),
    },
  ];

  const contextWindowColumn: RepeatableColumn<ModelRow> = {
    label: (number) => t("customProvider.model.contextWindow", { number }),
    placeholder: () => t("customProvider.model.contextWindowPlaceholder"),
    // `100,000,000` with its separators.
    maxlength: 16,
    identifier: true,
    numeric: true,
    read: (row) => row.contextWindow ?? "",
    editText: tokenCountEditText,
    restText: (value) => tokenCountRestText(value, format),
    write: (index, value) =>
      setDraft((state) => {
        const model = state.models[index];
        if (model) model.contextWindow = value;
      }),
  };
  const maxOutputColumn: RepeatableColumn<ModelRow> = {
    label: (number) => t("customProvider.model.maxOutput", { number }),
    placeholder: () => t("customProvider.model.maxOutputPlaceholder"),
    maxlength: 16,
    identifier: true,
    numeric: true,
    read: (row) => row.maxOutput ?? "",
    editText: tokenCountEditText,
    restText: (value) => tokenCountRestText(value, format),
    write: (index, value) =>
      setDraft((state) => {
        const model = state.models[index];
        if (model) model.maxOutput = value;
      }),
  };
  const modelColumns: readonly RepeatableColumn<ModelRow>[] = [
    { ...modelNameColumns[0], mono: true },
    modelNameColumns[1],
    contextWindowColumn,
    maxOutputColumn,
  ];

  function setEffort(index: number, effort: CustomProviderReasoningEffort, checked: boolean): void {
    setDraft((state) => {
      const model = state.models[index];
      if (!model) return;
      // In place: the store tracks each item, so a new array would re-run every reader of the row.
      model.reasoningEfforts ??= [];
      const at = model.reasoningEfforts.indexOf(effort);
      if (checked && at < 0) model.reasoningEfforts.push(effort);
      if (!checked && at >= 0) model.reasoningEfforts.splice(at, 1);
    });
  }

  const modelEfforts = (row: ModelRow): readonly CustomProviderReasoningEffort[] => row.reasoningEfforts ?? [];
  /** With no effort chosen, the model keeps the efforts of the provider that runs it. */
  const noEfforts = () =>
    harness() === "pi" ? t("customProvider.model.effortsNone") : t("customProvider.model.effortsDefault");

  /** What the model accepts beside text: the saved kinds, or the default of the harness that runs it. */
  const modelInputs = (row: ModelRow): readonly CustomProviderInputKind[] =>
    row.inputs ?? CUSTOM_PROVIDER_DEFAULT_INPUTS[harness()];

  function setInput(index: number, kind: CustomProviderInputKind, checked: boolean): void {
    setDraft((state) => {
      const model = state.models[index];
      if (!model) return;
      // The first change saves the default that the field showed, so the other kinds stay as shown.
      // In place after that, as for the efforts.
      model.inputs ??= [...CUSTOM_PROVIDER_DEFAULT_INPUTS[harness()]];
      const at = model.inputs.indexOf(kind);
      if (checked && at < 0) model.inputs.push(kind);
      if (!checked && at >= 0) model.inputs.splice(at, 1);
    });
  }

  /**
   * The models of this computer are a table: one line for each model, with the efforts and the input
   * kinds as menus. Only the kinds that the harness can send show; a hidden kind stays saved, so a
   * change of harness and back keeps it.
   */
  const modelTable: RepeatableTable<ModelRow> = {
    get header() {
      return [
        t("customProvider.model.idColumn"),
        t("customProvider.field.displayName"),
        t("customProvider.model.contextWindowColumn"),
        t("customProvider.model.maxOutputColumn"),
        t("customProvider.model.effortsLabel"),
        t("customProvider.model.inputsLabel"),
      ];
    },
    cells: (row, index) => (
      <>
        <ModelChoiceMenu
          label={t("customProvider.model.efforts", { number: index() + 1 })}
          empty={noEfforts()}
          choices={CUSTOM_PROVIDER_REASONING_EFFORTS}
          name={(effort) => t(REASONING_LABEL[effort])}
          chosen={modelEfforts(row)}
          busy={busy()}
          mount={mount()}
          onToggle={(effort, on) => setEffort(index(), effort, on)}
        />
        <ModelChoiceMenu
          label={t("customProvider.model.inputs", { number: index() + 1 })}
          empty={t("customProvider.model.inputsNone")}
          choices={CUSTOM_PROVIDER_HARNESS_INPUT_KINDS[harness()]}
          name={(kind) => t(INPUT_KIND_LABEL[kind])}
          chosen={modelInputs(row)}
          busy={busy()}
          mount={mount()}
          onToggle={(kind, on) => setInput(index(), kind, on)}
        />
      </>
    ),
  };

  const discoveryFailed = () => {
    const state = discovery();
    return state.status === "failed" ? state.message : undefined;
  };
  const discovered = () => {
    const state = discovery();
    return state.status === "found" ? state.models : undefined;
  };
  const listed = (id: string) => draft.models.some((model) => model.id.trim() === id);

  /**
   * The list that a Find click gets fills the empty fields of the rows that it names, such as the rows
   * of a saved gateway. A list that the dialog opens with does not: an empty saved field there is the
   * harness default that the user kept.
   */
  createEffect(discovery, (list) => {
    if (list.status === "loading") return;
    const fill = fillNextList;
    fillNextList = false;
    if (!fill || list.status !== "found") return;
    const models = list.models;
    // The user asked for the list, so the list opens.
    if (models.length > 0) setPicking(true);
    setDraft((state) => {
      for (const row of state.models) {
        const found = models.find((model) => model.id === row.id.trim());
        if (found) fillFoundValues(row, found, format);
      }
    });
  });

  const [picking, setPicking] = createSignal(false);
  /** The form holds as many models as one endpoint can have. */
  const full = () => draft.models.filter((row) => !blankModel(row)).length >= CUSTOM_PROVIDER_LIMITS.models;

  /** A found model is a row in the same list the user types into, so submit has one source. */
  function addRow(state: CustomProviderDraft, model: DiscoveredModel): void {
    if (state.models.some((row) => row.id.trim() === model.id)) return;
    const row = {
      id: model.id,
      name: model.name ?? model.id,
      contextWindow: model.contextWindow === undefined ? "" : tokenCountText(model.contextWindow, format),
      maxOutput: model.maxOutput === undefined ? "" : tokenCountText(model.maxOutput, format),
      ...(model.reasoningEfforts ? { reasoningEfforts: [...model.reasoningEfforts] } : {}),
      ...(model.inputs ? { inputs: [...model.inputs] } : {}),
    };
    // The blank row that a new form opens with is a placeholder, not a model the user added.
    const blank = state.models.findIndex(blankModel);
    if (blank >= 0) state.models[blank] = row;
    else state.models.push(row);
  }

  function removeRow(state: CustomProviderDraft, model: DiscoveredModel): void {
    const index = state.models.findIndex((row) => row.id.trim() === model.id);
    if (index >= 0) state.models.splice(index, 1);
    if (state.models.length === 0) state.models.push({ id: "", name: "" });
  }

  function toggleModel(model: DiscoveredModel, checked: boolean): void {
    setDraft((state) => {
      if (checked) addRow(state, model);
      else removeRow(state, model);
    });
  }

  /** Adds or removes each model that the search shows. An endpoint holds a limited number of models. */
  function toggleModels(models: readonly DiscoveredModel[], checked: boolean): void {
    setDraft((state) => {
      for (const model of models) {
        if (!checked) {
          removeRow(state, model);
          continue;
        }
        if (state.models.some((row) => row.id.trim() === model.id)) continue;
        if (state.models.filter((row) => !blankModel(row)).length >= CUSTOM_PROVIDER_LIMITS.models) break;
        addRow(state, model);
      }
    });
  }

  /**
   * The address and credentials that a model list request needs. The probe sends `apiKey` as Bearer,
   * so an `x-api-key` gateway carries its key as a header instead. A blank key in an edit is the kept
   * one: main fills it from the saved gateway when the origin matches, as a Bearer. A kept
   * `x-api-key` key is the one case discovery cannot send as a header, so it may fail and the user
   * types the model IDs instead.
   */
  function gatewayEndpoint(): CustomProviderEndpoint {
    const key = draft.apiKey.trim();
    return {
      baseUrl: draft.baseUrl.trim(),
      apiKey: authMode() === "x-api-key" || authMode() === "none" ? null : key || null,
      headers: authMode() === "x-api-key" && key ? [{ name: "x-api-key", value: key }] : [],
      ...(props.editing ? { savedProviderId: GATEWAY_CUSTOM_PROVIDER_ID } : {}),
    };
  }

  function submit(): void {
    setSubmitted(true);
    if (busy() || hasCustomProviderError(errors())) return;
    const value = customProviderValue(draft);
    props.onSubmit(props.harnesses ? { ...value, harness: harness() } : value);
  }

  return (
    <Dialog.Root open={props.open} onOpenChange={(open) => !open && props.onCancel()}>
      <Dialog.Portal>
        <Dialog.Overlay class="custom-provider-backdrop">
          <Dialog.Content
            as="section"
            class="custom-provider-dialog custom-provider-dialog-wide"
            aria-busy={busy() ? "true" : undefined}
            ref={setMount}
          >
            <Dialog.Title class="sr-only">{t("company.setup.gateway.title")}</Dialog.Title>
            <Dialog.Description class="sr-only">{t("company.setup.gateway.subtitle")}</Dialog.Description>

            <header class="custom-provider-header">
              <span class="custom-provider-mark" aria-hidden="true">
                <SlidersHorizontal />
              </span>
              <div class="custom-provider-title">
                <Heading as="h2" size="md">
                  {t("company.setup.gateway.title")}
                </Heading>
                <Text tone="muted" variant="caption">
                  {t("company.setup.gateway.subtitle")}
                </Text>
              </div>
              <IconButton
                class="custom-provider-close"
                label={t("common.close")}
                variant="ghost"
                disabled={busy()}
                onClick={props.onCancel}
              >
                <X />
              </IconButton>
            </header>

            {/*
             * The fields scroll inside the form rather than the form scrolling itself, so the footer
             * below stays reachable and outside the scroll fade. Submit is a `type="submit"` button,
             * which needs the form as an ancestor - hence the wrapper rather than a sibling footer.
             */}
            <form
              class="custom-provider-body"
              onSubmit={(event) => {
                event.preventDefault();
                submit();
              }}
            >
              <div class={["custom-provider-form", fades.classes()]} ref={fades.bind} onScroll={fades.measure}>
                <div class="custom-provider-fields">
                  <Field label={t("customProvider.field.baseUrl")} error={shown()?.baseUrl} required>
                    <Input
                      value={draft.baseUrl}
                      onValueChange={(value) =>
                        setDraft((state) => {
                          state.baseUrl = value;
                        })
                      }
                      placeholder={GATEWAY_URL_PLACEHOLDER}
                      inputmode="url"
                      autocomplete="off"
                      spellcheck={false}
                      maxlength={CUSTOM_PROVIDER_LIMITS.baseUrl}
                      disabled={busy()}
                    />
                  </Field>

                  <Field
                    label={t("company.setup.gateway.field.format")}
                    description={formatHint()}
                    error={shown()?.format}
                    required
                  >
                    <Select<CustomProviderFormat>
                      options={[...CUSTOM_PROVIDER_FORMATS]}
                      value={formatChoice()}
                      optionDisabled={(format) => !availability()[format]}
                      onChange={(next) => {
                        // A click on the chosen item clears the choice; the choice stays.
                        const chosen = next ?? formatChoice();
                        setDraft((state) => {
                          state.format = chosen;
                        });
                      }}
                      disabled={busy()}
                      placement="bottom-start"
                      itemComponent={(itemProps) => (
                        <SelectItem item={itemProps.item}>{t(FORMAT_LABEL[itemProps.item.rawValue])}</SelectItem>
                      )}
                    >
                      <SelectTrigger size="sm" aria-label={t("company.setup.gateway.field.format")}>
                        <SelectValue<CustomProviderFormat>>
                          {(state) => t(FORMAT_LABEL[state.selectedOption()])}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent mount={mount()} />
                    </Select>
                  </Field>

                  <Field label={t("company.setup.gateway.field.auth")} required>
                    <Select<CustomProviderAuthMode>
                      options={[...CUSTOM_PROVIDER_AUTH_MODES]}
                      value={authMode()}
                      onChange={(next) => {
                        // A click on the chosen item clears the choice; the choice stays.
                        const chosen = next ?? authMode();
                        setDraft((state) => {
                          state.authMode = chosen;
                        });
                      }}
                      disabled={busy()}
                      placement="bottom-start"
                      itemComponent={(itemProps) => (
                        <SelectItem item={itemProps.item}>{t(AUTH_LABEL[itemProps.item.rawValue])}</SelectItem>
                      )}
                    >
                      <SelectTrigger size="sm" aria-label={t("company.setup.gateway.field.auth")}>
                        <SelectValue<CustomProviderAuthMode>>
                          {(state) => t(AUTH_LABEL[state.selectedOption()])}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent mount={mount()} />
                    </Select>
                  </Field>

                  <Show when={authMode() !== "none"}>
                    <Field
                      label={t("customProvider.field.apiKey")}
                      description={
                        props.apiKeyKept
                          ? t("customProvider.field.apiKeyKeptHint")
                          : t("customProvider.field.apiKeyHint")
                      }
                      error={shown()?.apiKey}
                      required={keyRequired()}
                    >
                      <Input
                        type="password"
                        value={draft.apiKey}
                        onValueChange={(value) =>
                          setDraft((state) => {
                            state.apiKey = value;
                          })
                        }
                        autocomplete="off"
                        spellcheck={false}
                        maxlength={CUSTOM_PROVIDER_LIMITS.apiKey}
                        disabled={busy()}
                      />
                    </Field>
                  </Show>

                  <Field label={t("customProvider.field.displayName")} error={shown()?.displayName} required>
                    <Input
                      value={draft.displayName}
                      onValueChange={(value) =>
                        setDraft((state) => {
                          state.displayName = value;
                        })
                      }
                      placeholder={t("company.setup.gateway.defaultName")}
                      maxlength={INPUT_LIMITS.agentName}
                      disabled={busy()}
                    />
                  </Field>

                  <Text tone="muted" variant="caption">
                    {t("company.setup.gateway.ownership")}
                  </Text>
                </div>

                <RepeatableRows
                  label={t("customProvider.models")}
                  removeLabel={(number) => t("customProvider.model.remove", { number })}
                  addLabel={t("customProvider.model.add")}
                  columns={modelColumns}
                  rows={draft.models}
                  limit={CUSTOM_PROVIDER_LIMITS.models}
                  busy={busy()}
                  sectionError={shown()?.models}
                  rowError={(index) => shown()?.modelRows[index]}
                  table={modelTable}
                  onAdd={() =>
                    setDraft((state) => {
                      state.models.push({ id: "", name: "" });
                    })
                  }
                  onRemove={(index) =>
                    setDraft((state) => {
                      state.models.splice(index, 1);
                    })
                  }
                  action={
                    <Show when={props.onDiscoverModels}>
                      {(discover) => (
                        <Button
                          type="button"
                          variant="ghost"
                          size="xs"
                          class="custom-provider-discover"
                          disabled={busy() || !draft.baseUrl.trim() || discovery().status === "loading"}
                          onClick={() => {
                            fillNextList = true;
                            discover()(gatewayEndpoint());
                          }}
                        >
                          <RefreshCw />
                          {discovery().status === "idle"
                            ? t("customProvider.discovery.find")
                            : t("customProvider.discovery.refresh")}
                        </Button>
                      )}
                    </Show>
                  }
                >
                  <Switch>
                    <Match when={discovery().status === "loading"}>
                      <div class="custom-provider-discovery-status" role="status">
                        <Spinner size="sm" />
                        <Text tone="muted" variant="caption">
                          {t("customProvider.discovery.loading", { url: draft.baseUrl.trim() })}
                        </Text>
                      </div>
                    </Match>
                    <Match when={discoveryFailed()}>
                      {(message) => (
                        <Text class="custom-provider-rows-error" tone="danger" variant="caption" role="alert">
                          {message()}
                        </Text>
                      )}
                    </Match>
                    <Match when={discovered()}>
                      {(models) => (
                        <Show
                          when={models().length > 0}
                          fallback={
                            <Text tone="muted" variant="caption" role="status">
                              {t("customProvider.discovery.empty")}
                            </Text>
                          }
                        >
                          <Text tone="muted" variant="caption" role="status">
                            {t("customProvider.discovery.found", { count: models().length })}
                          </Text>
                          <Show
                            when={draft.models.some((row) =>
                              models().some((model) => model.id === row.id.trim() && holdsFoundValues(row, model)),
                            )}
                          >
                            <Text tone="muted" variant="caption">
                              {t("customProvider.model.foundValuesHint")}
                            </Text>
                          </Show>
                          <FoundModelPicker
                            models={models()}
                            listed={listed}
                            full={full()}
                            busy={busy()}
                            open={picking()}
                            mount={mount()}
                            onOpenChange={setPicking}
                            onToggle={toggleModel}
                            onToggleAll={toggleModels}
                          />
                        </Show>
                      )}
                    </Match>
                  </Switch>
                </RepeatableRows>

                <Text tone="muted" variant="caption">
                  {t("company.setup.gateway.testNote")}
                </Text>
              </div>

              <footer class="custom-provider-actions">
                <Show when={props.submitError}>
                  {(message) => (
                    <Text class="custom-provider-submit-error" tone="danger" variant="caption" role="alert">
                      {message()}
                    </Text>
                  )}
                </Show>
                <Button type="submit" variant="default" loading={busy()} loadingLabel={t("common.saving")}>
                  {t("company.setup.gateway.submit")}
                </Button>
              </footer>
            </form>
          </Dialog.Content>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
