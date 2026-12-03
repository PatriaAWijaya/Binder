import { ProviderLogo } from "@openbot/brand";
import {
  type AgentModelId,
  type AgentProviderId,
  type AgentProviderRef,
  agentProviderDescriptor,
  agentProviderName,
  type ClientAgentSummary,
  type CompanyMemberRow,
  type CompanyOrg,
  type CompanyRow,
  CUSTOM_PROVIDER_HARNESSES,
  type CustomProviderRestart,
  type CustomProviderSummary,
  customProviderOfModel,
  DEFAULT_CUSTOM_PROVIDER_AUTH_MODE,
  DEFAULT_CUSTOM_PROVIDER_FORMAT,
  DEFAULT_CUSTOM_PROVIDER_HARNESS,
  GATEWAY_CUSTOM_PROVIDER_ID,
  isKnownAgentProvider,
  LOCAL_SERVER_ID,
  type ProviderApiKeyStatus,
  type SaveCustomProviderInput,
  type UpdateCustomProviderInput,
} from "@openbot/contracts/ipc";
import { sourceText as englishSourceText } from "@openbot/i18n/source";
import { Button, Check, Dialog, IconButton, Input, Plus, SlidersHorizontal, X } from "@openbot/ui";
import { MoreProvidersDialog } from "@openbot/ui/components/MoreProvidersDialog";
import type { ProviderPickerOption } from "@openbot/ui/components/ProviderPicker";
import { type PickerModel, pickerModels } from "@openbot/ui/components/provider-model-options";
import { createProviderRow, servesCustomProvider } from "@openbot/ui/components/provider-row";
import { createFirstAgentDraft } from "@openbot/ui/features/agents/FirstAgentSetup";
import {
  CustomProviderDialog,
  type CustomProviderHarnessChoice,
} from "@openbot/ui/features/custom-providers/CustomProviderDialog";
import {
  type CustomProviderDraft,
  customProviderUpdate,
  savedGatewayDraft,
} from "@openbot/ui/features/custom-providers/custom-provider-form";
import {
  isKeyDialogProvider,
  type KeyDialogProvider,
  OpenCodeKeyDialog,
  type ProviderKeyApi,
} from "@openbot/ui/features/settings/OpenCodeKeyDialog";
import { useText } from "@openbot/ui/text";
import { createEffect, createMemo, createSignal, createStore, For, onSettled, Show } from "solid-js";
import { ProviderSignInDialogs } from "../../components/ProviderSignInDialogs";
import { useProviders } from "../../providers";
import { providersPort } from "../../providers-port";
import { useAgents } from "../agents/agents-context";
import { agentsPort } from "../agents/agents-port";
import { createCustomProviderHostState } from "../custom-providers/custom-provider-host-state";
import { useCustomProviders } from "../custom-providers/custom-providers-context";
import { type CustomProvidersEndpointApi, hostCustomProvidersApi } from "../custom-providers/custom-providers-port";
import { useProviderDetection } from "../custom-providers/provider-detection-context";
import { createCustomProvidersStore } from "../custom-providers/stores/custom-providers-store";
import { onboardingProviderRows } from "../onboarding/onboarding-provider-rows";
import { desktopCompanyOrgPort } from "../servers/company-org-port";
import { useServerSettings } from "../servers/server-settings";
import { useServers } from "../servers/servers-context";
import { hostProviderKeyApi, providerKeyApi } from "../settings/provider-key-api";
import { createSettingsGeneralStore } from "../settings/stores/general-store";
import { CustomGatewayDialog } from "./CustomGatewayDialog";
import { isCeoContractedElsewhere } from "./ceo-contract-check";
import { withCeoInstructions } from "./ceo-first-direction-instructions";
import { countConnectedProviders, providerConnectionState } from "./provider-connection-status";

export type CompanySetupStep = "connect" | "hire-ceo" | "contract";

/**
 * The key API of this computer (B3): the wizard reads its keys locally, so the button shows the
 * same in every wizard (B3, finding B2b). The local host reads the Claude and Codex keys, as the
 * local branch of the providers' `providerKeys` memo does; a joined host only reads them with
 * its capability. The SAVE is the exception since F5: a child wizard also saves to its child
 * server, because the picker reads the child's models (see `wizardKeyApi`).
 */
const localKeyApi: ProviderKeyApi = { ...providerKeyApi, readsClaudeKey: true, readsCodexKey: true };

/** Whether the local key API reads a key for `provider` (B3): the wizard's key shortcut gate. */
function localKeyOffered(provider: AgentProviderId): boolean {
  return (
    isKeyDialogProvider(provider) &&
    (provider !== "claude" || localKeyApi.readsClaudeKey === true) &&
    (provider !== "codex" || localKeyApi.readsCodexKey === true)
  );
}

export interface CompanySetupWizardProps {
  serverId: string;
  serverName: string;
  /** Closes the wizard and returns to the Companies page. Never enters the workspace. */
  onClose: () => void;
  /**
   * "setup" hires the first CEO; "replace" (B3, D13) hires the next one under the old contract,
   * starting at step 1 with the old CEO as information. The old contract stays in force until the
   * new one is recorded, so closing a replace wizard changes nothing.
   */
  mode?: "setup" | "replace";
  /** Called with the contracted CEO after a contract records, instead of `onClose`. */
  onContracted?: (ceoAgentId: string) => void;
}

/**
 * The company setup wizard (B1, B2, B3; B4 reorders it): step 1 hires the CEO, new or
 * promoted, or keeps the CEO the company already has, step 2 connects models and chooses one
 * model for the CEO, and step 3 records the contract. The CEO agent is created only on the
 * step 2 to 3 transition, so closing the wizard on step 1 or 2 creates nothing. It is a
 * large dialog over the Companies page, so closing it (X, Escape, or Back on step 1) returns to
 * Companies without entering the workspace.
 *
 * The provider status is this computer's: the sign-in status from the agent status, and the key
 * status from the key store. A saved key reads as "saved", never as tested: there is no Test
 * Connection. The wizard opens only for a server on this computer; a joined server opens
 * straight into its workspace (its providers are connected on its host, in Server Settings).
 *
 * The agents and the model list are read for this wizard's server by id, never from the active
 * server: the wizard opens from the Companies page, where the server is not selected yet. The
 * provider status and the model options are the active server's, as in step 1; for a server on
 * this computer that is the same host. The key dialog reads through the local key API, so the
 * button shows the same in every wizard (B3, finding B2b); its save also goes to the wizard's
 * server when that server is a child, because the picker reads the child's models (F5).
 */
export function CompanySetupWizard(props: CompanySetupWizardProps) {
  const { t, format, errorMessage } = useText();
  const providers = useProviders();
  const agents = useAgents();
  const servers = useServers();
  /**
   * Whether this wizard's server is a child server on this computer (B5 fix): its agents run on
   * its own host process with its own user data, so an endpoint saved only on this computer
   * never reaches it, and hiring a CEO on its model fails in `createAgentProfile`. The Local
   * server is this computer's own host, so its endpoints need no sync.
   *
   * Guard (b), verdict Patria 22 Nov 2026 16:15 WIB: the wizard reads the child server's own
   * endpoint list, so a gateway saved for another company never reads as saved here.
   */
  const isChildServer = props.serverId !== LOCAL_SERVER_ID;

  /**
   * The key API the dialog saves through (F5, 23 Nov 2026): a child server on this computer runs
   * its own host process with its own user data, so a key saved only on this computer never
   * reaches it, and its catalogue never lists the provider's models — the wizard's picker reads
   * the child, so the rows never appear. Lab F3 proved it: the host catalogue gained Mercury and
   * the F2 emission fired twice with phase ready, yet no listModels ever ran after the save and
   * the child catalogue stayed at opencode only. The Local server is this computer's own host,
   * so its keys need no sync. The save goes to this computer first, then to the child, as the
   * gateway sync does (B5 fix); a child save that fails rejects, so the dialog shows the save
   * error instead of "saved". The renderer never holds a saved key after a save, so the sync has
   * to happen here, while the form value still carries the key. The reads stay local: the host
   * copy exists, so the card state and the key statuses read as before. Removing a key clears
   * the child first, so a failure leaves the key fully in place instead of half removed.
   */
  const wizardKeyApi: ProviderKeyApi = isChildServer
    ? {
        ...localKeyApi,
        setProviderApiKey: async (input) => {
          await localKeyApi.setProviderApiKey(input);
          await hostProviderKeyApi(() => providersPort().providerAdmin, props.serverId).setProviderApiKey(input);
        },
        clearProviderApiKey: async (provider, vendor) => {
          await hostProviderKeyApi(() => providersPort().providerAdmin, props.serverId).clearProviderApiKey(
            provider,
            vendor,
          );
          await localKeyApi.clearProviderApiKey(provider, vendor);
        },
      }
    : localKeyApi;

  /** The wizard server's host endpoints, for a child server; undefined for the Local server. */
  function childHostCustomProviders(): CustomProvidersEndpointApi | undefined {
    if (!isChildServer) return undefined;
    return hostCustomProvidersApi(() => providersPort().providerAdmin, props.serverId);
  }

  /**
   * The custom endpoints this wizard reads (guard (b)): Local reads the main list on this
   * computer, a child reads the child server's own list through its host API, locked to this
   * wizard's server id, never to the active server. The child store is built per wizard
   * instance, so one opening never shows another company's list. Every memo below reads this
   * one binding, so swapping it swaps the gateway card, the D6 count, the CEO model picker,
   * and the step 2 gate together, with no change to those memos.
   */
  const localCustomProviders = useCustomProviders();
  const childCustomProviders = createCustomProvidersStore(() => childHostCustomProviders());
  const customProviders = isChildServer ? childCustomProviders : localCustomProviders;
  const detection = useProviderDetection();
  const { openServerSettings } = useServerSettings();
  /** Replace mode never leaves step 1 for an earlier step, and never jumps on load (B3, D13). */
  const isReplace = props.mode === "replace";
  /** Step 1 (B4, D15): Hire CEO comes first; the model is connected and chosen on step 2. */
  const [step, setStep] = createSignal<CompanySetupStep>("hire-ceo");
  /** The resume may only fire before the user acts: Lanjut or Back disarms it (B3, finding B2a). */
  const [resumeArmed, setResumeArmed] = createSignal(true);
  /** Providers chosen from More that stay as cards, as in the onboarding picker. */
  const [kept, setKept] = createSignal<AgentProviderId[]>([]);
  const [moreOpen, setMoreOpen] = createSignal(false);
  const [keyProvider, setKeyProvider] = createSignal<KeyDialogProvider | null>(null);
  /** The three key states change together on one refresh, so they are one record. */
  const [keyStatuses, setKeyStatuses] = createStore<{
    openCode: ProviderApiKeyStatus | undefined;
    claude: ProviderApiKeyStatus | undefined;
    codex: ProviderApiKeyStatus | undefined;
  }>({ openCode: undefined, claude: undefined, codex: undefined });

  /** The key states, read from this computer: only the status crosses IPC. */
  async function readKeyStatus(provider: AgentProviderId): Promise<ProviderApiKeyStatus | undefined> {
    try {
      return (await localKeyApi.getProviderApiKeyState(provider)).status;
    } catch {
      return undefined;
    }
  }
  async function refreshKeyStatuses(): Promise<void> {
    const [openCode, claude, codex] = await Promise.all([
      readKeyStatus("opencode"),
      localKeyApi.readsClaudeKey ? readKeyStatus("claude") : undefined,
      localKeyApi.readsCodexKey ? readKeyStatus("codex") : undefined,
    ]);
    setKeyStatuses((state) => {
      state.openCode = openCode;
      state.claude = claude;
      state.codex = codex;
    });
  }
  onSettled(() => {
    void loadSetup();
  });

  const store = createSettingsGeneralStore({
    get agentStatus() {
      return agents.agentStatus();
    },
    get providerRuntimeStatuses() {
      return providers.providerRuntimeStatuses();
    },
    get providerAvailableVersions() {
      return providers.providerAvailableVersions();
    },
    openCodeKeyStatus: () => keyStatuses.openCode,
    claudeKeyStatus: () => keyStatuses.claude,
    codexKeyStatus: () => keyStatuses.codex,
  });
  const options = () => store.providerOptions();

  const cardIds = createMemo<AgentProviderId[]>(() => [
    "claude",
    "codex",
    ...kept().filter((id) => id !== "claude" && id !== "codex"),
  ]);
  const cardOptions = createMemo<ProviderPickerOption[]>(() =>
    cardIds().flatMap((id) => {
      const option = options().find((candidate) => candidate.id === id);
      return option ? [option] : [];
    }),
  );

  /** The More list, from the same rows as onboarding: every provider except the two cards. */
  const moreEntries = createMemo(() => {
    const rows = onboardingProviderRows(options(), kept());
    const listed = rows.listed.filter((option) => option.id !== "claude" && option.id !== "codex");
    return [...rows.hidden, ...listed].map((option) => ({
      id: option.id,
      name: option.name,
      description: option.description ?? null,
    }));
  });

  const stepNumber = () => (step() === "hire-ceo" ? 1 : step() === "connect" ? 2 : 3);

  /**
   * Step 2 (B2): the company, its members, its org chart names, and its agents, all read for this
   * wizard's server by id. The company read also carries the contract columns, so the resume
   * rule below can tell a CEO chosen in an earlier run from a company with no CEO yet.
   */
  const orgPort = desktopCompanyOrgPort(props.serverId);
  const [setup, setSetup] = createStore<{
    loaded: boolean;
    loadError: string | null;
    company: CompanyRow | null;
    members: CompanyMemberRow[];
    org: CompanyOrg | null;
    agents: ClientAgentSummary[];
  }>({ loaded: false, loadError: null, company: null, members: [], org: null, agents: [] });

  /** The hire form: one draft per path, so a half filled path never leaks into the other. */
  const [hire, setHire] = createStore<{
    name: string;
    /** Step 2 (B4): the one model chosen for the CEO, whichever hire path step 1 settled on. */
    ceoModel: { provider: AgentProviderId; model: AgentModelId } | null;
    promoteAgentId: string | null;
    existingCeoId: string | null;
    /** Step 3 (B3): the CEO and model the transition just settled on, for the Contract. */
    contractAgentId: string | null;
    contractModel: { provider: AgentProviderId; model: AgentModelId } | null;
    /** "" when idle, "creating" while the step 2 to 3 transition creates or promotes the CEO. */
    busy: "" | "creating";
    error: string | null;
  }>({
    name: "",
    ceoModel: null,
    promoteAgentId: null,
    existingCeoId: null,
    contractAgentId: null,
    contractModel: null,
    busy: "",
    error: null,
  });

  /** Step 3 (B3): the Contract itself, one attempt at a time. */
  const [contract, setContract] = createStore<{ busy: boolean; error: string | null }>({
    busy: false,
    error: null,
  });

  /** The providers that count as connected (D6): every connected provider, not only the cards. */
  const connectedIds = createMemo<AgentProviderId[]>(() => {
    const ids = options()
      .filter((option) => providerConnectionState(option) !== "not-connected")
      .map((option) => option.id);
    // A saved custom endpoint runs on the OpenCode harness and counts as a provider of its own,
    // so its models are offered even when OpenCode itself is not connected.
    if (customProviders.customProviders().length > 0 && !ids.includes("opencode")) ids.push("opencode");
    return ids;
  });

  /**
   * The model choice (B2 decision): the shared `ProviderModelPicker` shows every provider on its
   * rail and takes one provider, so it cannot show only the connected ones. The list below is
   * built from the same model data the picker reads (`pickerModels`), filtered to the connected
   * providers, one row per model with the provider logo, the model name, and the provider name.
   */
  const modelRows = createMemo<PickerModel[]>(() =>
    pickerModels(agents.modelOptions(), customProviders.customProviders()).filter((row) =>
      connectedIds().includes(row.provider),
    ),
  );
  /**
   * Step 2 (Assign Model to Role): the connected models not chosen for the CEO.
   * These stay available for divisions; the CEO model is reserved (D29).
   */
  const otherModels = createMemo<PickerModel[]>(() => {
    const chosen = hire.ceoModel;
    if (!chosen) return modelRows();
    return modelRows().filter((row) => !(row.provider === chosen.provider && row.id === chosen.model));
  });
  /**
   * The model list goes stale after a key save (23 Nov 2026, lab T2): the key path refreshes the
   * provider status, so the card flips, but it never re-lists the models, so a newly available
   * provider's models never reach this picker — or the agent picker, which reads the same list —
   * until the scope reloads. Re-list whenever the connected providers change, following the agent
   * event bridge, which re-lists on a ready or blocked status event. The generation guard keeps a
   * slow earlier list from overwriting a newer one, and the list is never read back into this
   * effect, so it cannot loop.
   */
  let modelRefreshGeneration = 0;
  let lastConnectedIds = "";
  createEffect(
    // Track the connected providers, so a key save that flips one to connected re-lists the models.
    () => connectedIds().slice().sort().join(","),
    (ids) => {
      if (ids === lastConnectedIds || ids === "") return;
      lastConnectedIds = ids;
      const request = ++modelRefreshGeneration;
      void agentsPort()
        .agent.listModels()
        .then((models) => {
          if (request === modelRefreshGeneration) agents.setModelOptions(models);
        })
        .catch(() => undefined);
    },
  );
  const modelName = (choice: { provider: AgentProviderId; model: AgentModelId } | null): string => {
    if (!choice) return "";
    return modelRows().find((row) => row.provider === choice.provider && row.id === choice.model)?.name ?? choice.model;
  };

  const activeCeos = createMemo(() =>
    setup.members.filter((member) => member.orgRole === "ceo" && member.status === "active"),
  );
  const agentCeos = createMemo(() => activeCeos().filter((member) => member.principalType === "agent"));
  const humanCeos = createMemo(() => activeCeos().filter((member) => member.principalType === "user"));
  const agentById = createMemo(() => new Map(setup.agents.map((agent) => [agent.id, agent])));
  const humanNameById = createMemo(
    () => new Map((setup.org?.humans ?? []).map((human) => [human.memberId, human.name])),
  );
  /** The name of a CEO member: the agent name, the human name from the org chart, or the id. */
  const ceoName = (member: CompanyMemberRow): string => {
    if (member.principalType === "agent") return agentById().get(member.principalId)?.name ?? member.principalId;
    return humanNameById().get(member.principalId) ?? member.principalId;
  };
  /** The single human CEO's name, when the company has one; empty when it has none. */
  const firstHumanCeoName = () => {
    const first = humanCeos()[0];
    return first ? ceoName(first) : "";
  };
  /** The single agent CEO's name, when the company has one; empty when it has none. */
  const firstAgentCeoName = () => {
    const first = agentCeos()[0];
    return first ? ceoName(first) : "";
  };
  /** The agent CEO the existing path uses: the chosen one, or the first when none is chosen. */
  const existingCeoId = () => hire.existingCeoId ?? agentCeos()[0]?.principalId ?? null;
  /** The provider name on a row: OpenAI for Codex, as on the step 1 card, else the catalog name. */
  const providerLabel = (provider: AgentProviderId): string =>
    provider === "codex" ? t("company.setup.openaiName") : agentProviderName(provider);
  /** The provider name of an agent: a foreign provider shows the id the host sent. */
  const agentProviderLabel = (provider: AgentProviderRef): string =>
    provider === "codex"
      ? t("company.setup.openaiName")
      : isKnownAgentProvider(provider)
        ? agentProviderName(provider)
        : provider;

  /**
   * The resume (R9, B4 table): no active agent CEO member opens step 1; a CEO whose model is
   * not chosen yet, or whose model provider is no longer connected, or with fewer than 2
   * providers connected, opens step 2; a CEO with a model on a connected provider and at
   * least 2 providers opens step 3. A company whose contract is complete never opens the
   * wizard at all: the Companies page keeps it out before this runs. The jump only moves
   * forward from step 1, never back, and never in replace mode, where the wizard starts at
   * step 1 on purpose. It runs once from `loadSetup` and again from the effect below, because
   * a provider refresh that lands after `loadSetup` (its early return, or a sign-in that
   * finishes late) must still resume the wizard (B3, finding B2a).
   */
  function maybeResume(): void {
    if (isReplace || !resumeArmed() || step() !== "hire-ceo") return;
    if (agentCeos().length === 0) return;
    const choice = contractChoice();
    const modelAvailable = choice?.model != null && connectedIds().includes(choice.model.provider);
    if (!modelAvailable || connectedIds().length < 2) {
      setStep("connect");
      return;
    }
    setStep("contract");
  }
  createEffect(
    // Track the setup load and the connected list, so a refresh that lands after `loadSetup`
    // still resumes the wizard.
    () => ({ loaded: setup.loaded, connected: connectedIds().length }),
    ({ loaded, connected }) => {
      if (!loaded) return;
      void connected;
      maybeResume();
    },
  );

  /**
   * Reads the setup state, then resumes (R9). The key statuses and the provider list are
   * refreshed first, so the count is read after they answer.
   */
  async function loadSetup(): Promise<void> {
    try {
      await refreshKeyStatuses();
      await providers.refreshAgentProviders().catch(() => undefined);
      if (isChildServer) {
        try {
          await childCustomProviders.refreshCustomProviders();
        } catch {
          // Guard (b): the child list is this wizard's source of truth, so a failed read is
          // unknown, never empty and never the main list. The wizard shows this error and
          // loads nothing else, so no gateway card and no D6 count is ever computed from a
          // list that did not arrive. The sentence is the key itself, not `errorMessage`:
          // an HTTP failure would otherwise replace it with a generic service sentence
          // that never says the child provider list could not be read.
          setSetup((state) => {
            state.loaded = true;
            state.loadError = t("company.setup.customProviders.childListFailed");
          });
          return;
        }
      }
      const [company, members, org, agents] = await Promise.all([
        orgPort.read(),
        orgPort.members(),
        orgPort.org(),
        agentsPort().agent.listAgents(props.serverId),
      ]);
      setSetup((state) => {
        state.loaded = true;
        state.loadError = null;
        state.company = company;
        state.members = members.members;
        state.org = org;
        state.agents = agents;
      });
      maybeResume();
    } catch (caught) {
      setSetup((state) => {
        state.loaded = true;
        state.loadError = errorMessage(caught, t("company.setup.hireCeo.failed"));
      });
    }
  }

  /**
   * Re-reads the company, members, org chart and agents for this wizard's server, without
   * touching the key statuses or the provider list and without resuming. The step 2 to 3
   * transition and the CEO mutations below call this, because the lists `loadSetup` read
   * predate a CEO created in this wizard run: without the re-read, `agentCeos()` stays
   * empty in the session, so a Back-then-Lanjut retry creates a second CEO agent before
   * the singleton wall stops it (24 Nov 2026, live wizard bugs 1 and 2). A failed re-read
   * leaves the last known state: the transition still guards on it, and the mutation
   * itself surfaces its own error.
   */
  async function refreshSetupState(): Promise<void> {
    try {
      const [company, members, org, agents] = await Promise.all([
        orgPort.read(),
        orgPort.members(),
        orgPort.org(),
        agentsPort().agent.listAgents(props.serverId),
      ]);
      setSetup((state) => {
        state.company = company;
        state.members = members.members;
        state.org = org;
        state.agents = agents;
      });
    } catch {
      // Keep the last known state; the caller reports its own failure.
    }
  }

  /**
   * Step 3 (B3): the CEO and model the Contract records. From the hire just finished in the
   * step 2 to 3 transition, or from the resume: the agent CEO the company already has, with the
   * model it runs now. The resume path carries no model when the CEO runs a provider this build
   * does not know, so the Contract stays disabled until a model is applied.
   */
  const contractChoice = createMemo(
    (): {
      agentId: string;
      model: { provider: AgentProviderId; model: AgentModelId } | null;
    } | null => {
      if (hire.contractAgentId && hire.contractModel)
        return { agentId: hire.contractAgentId, model: hire.contractModel };
      const ceo = agentCeos()[0];
      if (!ceo) return null;
      const agent = agentById().get(ceo.principalId);
      if (!agent) return null;
      return {
        agentId: ceo.principalId,
        model: isKnownAgentProvider(agent.provider) ? { provider: agent.provider, model: agent.model } : null,
      };
    },
  );
  /**
   * The name of the CEO the Contract records, from the agent list, else its id. The summary
   * template already says "CEO {name}", so a name that itself starts with "CEO " (the create
   * path names the agent "CEO {name}") loses that prefix here: "CEO CEO …" otherwise.
   */
  const contractCeoName = (): string => {
    const choice = contractChoice();
    if (!choice) return "";
    const name = agentById().get(choice.agentId)?.name;
    if (name) return name.startsWith("CEO ") ? name.slice("CEO ".length) : name;
    // The agent list has not caught up with the agent the transition just created: use the
    // name typed on step 1, never the raw id (24 Nov 2026, live wizard bug 3).
    const draft = hire.name.trim();
    if (draft) return draft.startsWith("CEO ") ? draft.slice("CEO ".length) : draft;
    return t("company.settings.ceoTitle");
  };
  /** The saved gateway (D16, B5): the one custom endpoint whose id is `gateway`. */
  const gateway = createMemo(() =>
    customProviders.customProviders().find((provider) => provider.id === GATEWAY_CUSTOM_PROVIDER_ID),
  );
  /**
   * Whether a gateway model is chosen (D16, B5): the CEO model, or the Contract's model, is a
   * gateway model. The count reads this, not a saved flag: a saved gateway with no model chosen
   * counts nothing. The gateway must still be saved: a model chosen before its gateway was
   * deleted does not count.
   */
  const gatewayModelChosen = createMemo(() => {
    const chosen = hire.ceoModel ?? contractChoice()?.model ?? null;
    if (chosen?.provider !== "opencode") return false;
    if (customProviderOfModel(chosen.model, customProviders.customProviders())?.id !== GATEWAY_CUSTOM_PROVIDER_ID)
      return false;
    return gateway() !== undefined;
  });
  /**
   * How many providers count toward the 2-provider minimum (D6): the custom side counts at most
   * one, and the gateway only through `gatewayModelChosen`, never through the saved endpoint
   * rule. This memo sits after `contractChoice` because it reads it, and Solid 2.0 memos run
   * eager when created.
   */
  const connectedCount = createMemo(() =>
    countConnectedProviders(
      options(),
      customProviders.customProviders().some((provider) => provider.id !== GATEWAY_CUSTOM_PROVIDER_ID),
      gatewayModelChosen(),
    ),
  );
  const canContinue = () => connectedCount() >= 2;
  /** The contracted CEO a replace wizard replaces: the contract column, else the first agent CEO. */
  const oldCeoName = (): string => {
    const id = setup.company?.ceoAgentId ?? agentCeos()[0]?.principalId ?? null;
    if (!id) return "";
    // Never the raw id on screen: the generic title when the agent record is gone.
    return agentById().get(id)?.name ?? t("company.settings.ceoTitle");
  };
  /** Why the Contract is disabled, or null when it can be pressed (B3). */
  const contractBlockedReason = createMemo((): string | null => {
    if (connectedIds().length < 2) return t("company.setup.contract.blockedProviders");
    const choice = contractChoice();
    if (!choice) return t("company.setup.contract.blockedCeo");
    if (!choice.model) return t("company.setup.contract.blockedModel");
    if (!connectedIds().includes(choice.model.provider))
      return t("company.setup.contract.blockedModelDisconnected", { model: choice.model.model });
    return null;
  });
  /**
   * The reason the footer shows: the specific one once the setup data is in, the generic one
   * while it loads, when no specific reason applies yet.
   */
  const contractReason = createMemo((): string | null => {
    if (!setup.loaded) return t("company.setup.contractBlocked");
    return contractBlockedReason();
  });

  /** Step 3 (B3): the D14 guard first, then the contract, then the caller takes over. */
  async function contractCeo(): Promise<void> {
    const choice = contractChoice();
    if (!choice?.model || contract.busy || contractBlockedReason()) return;
    setContract((state) => {
      state.busy = true;
      state.error = null;
    });
    try {
      if (
        await isCeoContractedElsewhere(choice.agentId, {
          serverId: props.serverId,
          servers: servers.servers(),
          readCompany: (serverId) => desktopCompanyOrgPort(serverId).read(),
        })
      )
        throw contractedElsewhereError();
      await orgPort.contractCeo({
        ceoAgentId: choice.agentId,
        provider: choice.model.provider,
        model: choice.model.model,
      });
      setContract((state) => {
        state.busy = false;
      });
      if (props.onContracted) props.onContracted(choice.agentId);
      else props.onClose();
    } catch (caught) {
      setContract((state) => {
        state.busy = false;
        state.error = errorMessage(caught, t("company.setup.contract.failed"));
      });
    }
  }

  /** The D14 refusal, as a shown error: the agent is the contracted CEO of another company. */
  function contractedElsewhereError(): Error {
    return new Error(englishSourceText("error.team.companyCeoContractedElsewhere"));
  }

  /**
   * Path A: creates the CEO agent without an initial message, then writes its membership. In
   * setup mode that is the CEO row; in replace mode only a member row, because the singleton
   * validation (R11) refuses a second CEO while the old one is still active, and the demotion
   * happens in `contractCeo` when the Contract is pressed (B3, D13). Runs only on the step 2
   * to 3 transition (B4): closing the wizard on step 1 or 2 creates nothing.
   */
  async function createCeo(): Promise<void> {
    const name = hire.name.trim();
    const model = hire.ceoModel;
    if (!name || !model || hire.busy !== "") return;
    setHire((state) => {
      state.busy = "creating";
      state.error = null;
    });
    try {
      // The avatar is a fresh first-agent face; the name is only ever the typed name (D12).
      const draft = createFirstAgentDraft();
      // The description carries the fixed first-direction block (D17, desain §15.3.9):
      // an empty description is rejected by the agent profile validator, and the block is
      // the CEO's standing remit. B6 reuses `withCeoInstructions` on the promote and
      // existing-CEO paths, where an old description is kept in front of the block.
      const agent = await agentsPort().agent.createAgentProfile(
        {
          name,
          description: withCeoInstructions(""),
          avatarSeed: draft.avatarSeed,
          avatarHue: draft.avatarHue,
          provider: model.provider,
          model: model.model,
        },
        props.serverId,
      );
      // A new agent cannot be contracted elsewhere yet: it has no id before this call. The
      // singleton validation in `updateMember` (R11) still refuses when a CEO is already active.
      await orgPort.memberUpdate({
        principalType: "agent",
        principalId: agent.id,
        orgRole: isReplace ? "member" : "ceo",
        reportsToMemberId: null,
        status: "active",
      });
      // The new CEO is now in the company, so the in-wizard lists must catch up before
      // step 3 renders: without this, the summary falls back to the raw agent id, and a
      // Back-then-Lanjut retry reads a stale empty CEO list and creates a second agent
      // (24 Nov 2026, live wizard bugs 1 and 3).
      await refreshSetupState();
      setHire((state) => {
        state.busy = "";
        state.contractAgentId = agent.id;
        state.contractModel = model;
      });
      // The first-agent sheet opened when the roster was empty; the CEO now exists, so
      // it must not cover the dashboard after the contract (T3 follow-up 1).
      agents.setAgentSetupOpen(false);
      setStep("contract");
    } catch (caught) {
      // A failed creation still leaves a CEO in the company when another run created one
      // first (the singleton wall): refresh, so the retry takes the existing-CEO path
      // instead of hitting the same wall again (bug 2).
      await refreshSetupState();
      setHire((state) => {
        state.busy = "";
        state.error = errorMessage(caught, t("company.setup.hireCeo.failed"));
      });
    }
  }

  /**
   * Path B: changes the agent to the chosen model, clears its manager, then writes its
   * membership: the CEO row in setup mode, only a member row in replace mode (D13, as in path A).
   * Runs only on the step 2 to 3 transition (B4): the D14 guard below still runs before any
   * mutation, as it did when this path had its own button.
   */
  async function promoteCeo(): Promise<void> {
    const agentId = hire.promoteAgentId;
    const model = hire.ceoModel;
    if (!agentId || !model || hire.busy !== "") return;
    setHire((state) => {
      state.busy = "creating";
      state.error = null;
    });
    try {
      if (
        await isCeoContractedElsewhere(agentId, {
          serverId: props.serverId,
          servers: servers.servers(),
          readCompany: (serverId) => desktopCompanyOrgPort(serverId).read(),
        })
      )
        throw contractedElsewhereError();
      const agent = agentById().get(agentId);
      await agentsPort().agent.updateAgent(
        {
          agentId,
          provider: model.provider,
          model: model.model,
          // B6 (D17): a promoted CEO gets the same first-direction remit a created CEO gets
          // (`createCeo`), appended to the description it already has. `withCeoInstructions`
          // leaves the description untouched when the marker is already there.
          description: withCeoInstructions(agent?.description ?? ""),
          // The CEO is the root: a manager it reported to is cleared with the model change.
          ...(agent?.reportsToAgentId ? { reportsToAgentId: null } : {}),
        },
        props.serverId,
      );
      await orgPort.memberUpdate({
        principalType: "agent",
        principalId: agentId,
        orgRole: isReplace ? "member" : "ceo",
        reportsToMemberId: null,
        status: "active",
      });
      // As in `createCeo`: the lists must catch up before step 3 renders (bugs 1 and 3).
      await refreshSetupState();
      setHire((state) => {
        state.busy = "";
        state.contractAgentId = agentId;
        state.contractModel = model;
      });
      setStep("contract");
    } catch (caught) {
      // As in `createCeo`: a singleton failure still leaves the other CEO in place, so
      // refresh and let the retry take the existing-CEO path (bug 2).
      await refreshSetupState();
      setHire((state) => {
        state.busy = "";
        state.error = errorMessage(caught, t("company.setup.hireCeo.failed"));
      });
    }
  }

  /**
   * The existing CEO path: applies the chosen connected model to the CEO the company already has
   * and reasserts it as the root, then continues. The other CEO rows stay in the data; only the
   * chosen one is contracted (B3 records it). This path only runs in setup mode; replace mode
   * hides it, because the old CEO is replaced, not reused. Runs only on the step 2 to 3
   * transition (B4): the D14 guard below still runs before any mutation.
   */
  async function useExistingCeo(): Promise<void> {
    const agentId = existingCeoId();
    const model = hire.ceoModel;
    if (!agentId || !model || hire.busy !== "") return;
    setHire((state) => {
      state.busy = "creating";
      state.error = null;
    });
    try {
      if (
        await isCeoContractedElsewhere(agentId, {
          serverId: props.serverId,
          servers: servers.servers(),
          readCompany: (serverId) => desktopCompanyOrgPort(serverId).read(),
        })
      )
        throw contractedElsewhereError();
      const agent = agentById().get(agentId);
      await agentsPort().agent.updateAgent(
        {
          agentId,
          provider: model.provider,
          model: model.model,
          // B6 (D17): as in `promoteCeo`, the existing CEO gets the first-direction remit
          // appended to the description it already has.
          description: withCeoInstructions(agent?.description ?? ""),
        },
        props.serverId,
      );
      await orgPort.memberUpdate({
        principalType: "agent",
        principalId: agentId,
        orgRole: "ceo",
        reportsToMemberId: null,
        status: "active",
      });
      // As in `createCeo`: the lists must catch up before step 3 renders (bugs 1 and 3).
      await refreshSetupState();
      setHire((state) => {
        state.busy = "";
        state.contractAgentId = agentId;
        state.contractModel = model;
      });
      setStep("contract");
    } catch (caught) {
      await refreshSetupState();
      setHire((state) => {
        state.busy = "";
        state.error = errorMessage(caught, t("company.setup.hireCeo.failed"));
      });
    }
  }

  /**
   * Step 1 (B4): whether step 1 settled on a CEO candidate. The existing-CEO branch shows
   * instead of the create and promote sections, so its candidate is the chosen CEO; the
   * human-CEO-only branch has no candidate at all, so Lanjut stays disabled there.
   */
  const hasHireCandidate = (): boolean => {
    if (!isReplace && agentCeos().length > 0) return existingCeoId() !== null;
    if (!isReplace && humanCeos().length > 0) return false;
    return hire.name.trim() !== "" || hire.promoteAgentId !== null;
  };

  /**
   * The name the step 2 model picker is for: the step 1 draft, the promoted agent, or the CEO
   * the company already has. The plain "CEO" word is only a fallback for a step 2 reached
   * without a candidate, which the step 1 Lanjut gate normally prevents.
   */
  const ceoCandidateName = (): string => {
    const draft = hire.name.trim();
    if (draft) return draft;
    const promoted = hire.promoteAgentId ? agentById().get(hire.promoteAgentId)?.name : undefined;
    if (promoted) return promoted;
    if (!isReplace) {
      const existingId = existingCeoId();
      const existing = existingId ? agentById().get(existingId)?.name : undefined;
      if (existing) return existing;
    }
    return t("company.settings.ceoTitle");
  };

  /**
   * Step 2 (B4): why Lanjut to step 3 is disabled, or null when it can be pressed. The reasons
   * are checked provider first, then model: the provider reason reuses the Contract wording
   * (`contract.blockedProviders`), so D6 has one source of words at both enforcement points.
   */
  const step2GateReason = createMemo((): string | null => {
    // Guard (b): the gate never counts a list that has not arrived yet. While the child
    // list is still loading, Lanjut stays locked with the generic blocked words, not with
    // the D6 words, which would claim too few models are connected.
    if (!customProviders.customProvidersLoaded()) return t("company.setup.contractBlocked");
    if (!canContinue()) return t("company.setup.contract.blockedProviders");
    if (!hire.ceoModel) return t("company.setup.ceoModel.gateModel", { name: ceoCandidateName() });
    if (!hasHireCandidate()) return t("company.setup.contract.blockedCeo");
    return null;
  });

  /**
   * The step 2 to 3 transition (B4): the one place that creates or promotes the CEO, so
   * closing the wizard on step 1 or 2 leaves nothing behind. The existing-CEO branch is
   * exclusive with the create and promote sections, so it is checked first; when both a typed
   * name and a selected agent are present, the typed name wins: the create path is the main
   * path (D3) and its section comes first. The company is re-read first (24 Nov 2026, live
   * wizard bug 1): the lists from `loadSetup` predate a CEO created in this wizard run, so
   * without the fresh read a Back-then-Lanjut retry would create a second agent before the
   * singleton wall stops it; the fresh read also guards across sessions, when the wizard
   * was opened before another run created the CEO.
   */
  async function proceedToContract(): Promise<void> {
    if (hire.busy !== "" || step2GateReason()) return;
    await refreshSetupState();
    if (!isReplace && agentCeos().length > 0) {
      await useExistingCeo();
      return;
    }
    if (hire.name.trim()) {
      await createCeo();
      return;
    }
    if (hire.promoteAgentId) await promoteCeo();
  }

  function keepProvider(provider: AgentProviderId): void {
    setKept((current) => (current.includes(provider) ? current : [...current, provider]));
  }

  /** Opens the key dialog for a provider that takes a pasted key, as the Providers section does. */
  function openKeyDialog(provider: AgentProviderId): void {
    if (
      isKeyDialogProvider(provider) &&
      (provider !== "claude" || localKeyApi.readsClaudeKey) &&
      (provider !== "codex" || localKeyApi.readsCodexKey)
    ) {
      setKeyProvider(provider);
    }
  }
  function closeKeyDialog(): void {
    setKeyProvider(null);
    void refreshKeyStatuses();
    void providers.refreshAgentProviders().catch(() => undefined);
  }

  /**
   * Saves the endpoint on the wizard server's host as well as on this computer (B5 fix, option
   * A). The host goes first, so a host failure saves nothing anywhere and the dialog keeps the
   * form with the error; a retry then updates the host copy instead of saving it twice. The
   * renderer never holds a saved key after a save, so the sync has to happen here, while the
   * form value still carries the key — a hire-time sync could not send it.
   *
   * Guard (b), verdict Patria 22 Nov 2026 16:54 WIB: the wrappers below call this only for the
   * Local server, where it is a no-op and the main list is written after it. A child wizard
   * writes once to its child store instead (see `saveChildCustomProvider`), so a child save
   * no longer leaks into the main list the Local company reads.
   *
   * Only the released wire fields cross: id, name, base URL, key, headers, models by id and
   * name, and the harness. The v1 codec drops `format` and `authMode` (and the model
   * settings), so a host without v2 runs the endpoint on the defaults, Chat Completions with a
   * Bearer token; a host with `custom-provider-edit-v2` carries them.
   */
  async function syncNewCustomProviderToHost(value: SaveCustomProviderInput): Promise<void> {
    const host = childHostCustomProviders();
    if (!host) return;
    const hosted = await host.list();
    if (hosted.some((provider) => provider.id === value.id)) {
      await host.update(customProviderUpdate(value));
      return;
    }
    await host.save(value);
  }

  /**
   * As `syncNewCustomProviderToHost`, for an edit (B5 fix). An edit that keeps the key can only
   * update a host copy that already has it: when the host has no copy, there is no key to send —
   * the renderer never holds the saved one — so the save refuses with a sentence that says to
   * type the key again, instead of writing a keyless endpoint to the host. The same holds for
   * kept headers, which the host has nothing to keep from.
   */
  async function syncEditedCustomProviderToHost(input: UpdateCustomProviderInput): Promise<void> {
    const host = childHostCustomProviders();
    if (!host) return;
    const hosted = await host.list();
    if (hosted.some((provider) => provider.id === input.id)) {
      await host.update(input);
      return;
    }
    if (
      input.apiKey === undefined ||
      input.headers === undefined ||
      input.headers.some((header) => header.value === null)
    ) {
      throw new Error(englishSourceText("error.team.customProviderKeyNotSynced"));
    }
    await host.save({
      id: input.id,
      name: input.name,
      baseUrl: input.baseUrl,
      apiKey: input.apiKey,
      models: input.models,
      headers: input.headers.map((header) => ({ name: header.name, value: header.value ?? "" })),
      ...(input.harness ? { harness: input.harness } : {}),
      ...(input.format ? { format: input.format } : {}),
      ...(input.authMode ? { authMode: input.authMode } : {}),
    });
  }

  /**
   * Removes the endpoint from the wizard server's host as well (B5 fix): a delete that only
   * removes the local copy would leave the endpoint serving the child company's agents.
   */
  async function syncRemovedCustomProviderToHost(id: string): Promise<void> {
    const host = childHostCustomProviders();
    if (!host) return;
    await host.delete({ id });
  }

  /**
   * The child-only save (guard (b), verdict Patria 22 Nov 2026 16:54 WIB): the wizard store IS
   * the child store, so one write to it is the whole save, and the main list is never written.
   * The save-or-update decision still reads the host list fresh first, because the store list
   * may be stale since the wizard opened; writing a save for an id the child already has
   * would fail as a duplicate, so that case updates instead, as `syncNewCustomProviderToHost`
   * did before the switch.
   */
  async function saveChildCustomProvider(value: SaveCustomProviderInput): Promise<CustomProviderRestart> {
    await childCustomProviders.refreshCustomProviders();
    if (childCustomProviders.customProviders().some((provider) => provider.id === value.id)) {
      return childCustomProviders.updateCustomProvider(customProviderUpdate(value));
    }
    return childCustomProviders.saveCustomProvider(value);
  }

  /**
   * The child-only edit (guard (b)): one write to the child store, never to the main list.
   * The kept-key guard of `syncEditedCustomProviderToHost` moves here as a read check before
   * that one write: when the child has no copy of the id, there is no key to keep, so an
   * edit that keeps the key refuses with the same sentence, and an edit that carries a key
   * saves the endpoint whole instead of updating a copy that does not exist.
   */
  async function updateChildCustomProvider(input: UpdateCustomProviderInput): Promise<CustomProviderRestart> {
    await childCustomProviders.refreshCustomProviders();
    if (childCustomProviders.customProviders().some((provider) => provider.id === input.id)) {
      return childCustomProviders.updateCustomProvider(input);
    }
    if (
      input.apiKey === undefined ||
      input.headers === undefined ||
      input.headers.some((header) => header.value === null)
    ) {
      throw new Error(englishSourceText("error.team.customProviderKeyNotSynced"));
    }
    return childCustomProviders.saveCustomProvider({
      id: input.id,
      name: input.name,
      baseUrl: input.baseUrl,
      apiKey: input.apiKey,
      models: input.models,
      headers: input.headers.map((header) => ({ name: header.name, value: header.value ?? "" })),
      ...(input.harness ? { harness: input.harness } : {}),
      ...(input.format ? { format: input.format } : {}),
      ...(input.authMode ? { authMode: input.authMode } : {}),
    });
  }

  /**
   * The child-only removal (guard (b)): one write to the child store, never to the main list.
   * A main copy left by an earlier child save stays orphaned; it is not deleted here, and it
   * is recorded as known debt in the changelog and TASKS.
   */
  async function deleteChildCustomProvider(id: string): Promise<CustomProviderRestart> {
    return childCustomProviders.deleteCustomProvider(id);
  }

  /** A save of an endpoint in this wizard: one write to the child store in a child company (guard (b)), else the B5 fix sync, a no-op locally, then the main list. */
  async function saveCustomProvider(value: SaveCustomProviderInput): Promise<CustomProviderRestart> {
    if (isChildServer) return saveChildCustomProvider(value);
    await syncNewCustomProviderToHost(value);
    return customProviders.saveCustomProvider(value);
  }

  /** An edit of an endpoint in this wizard: one write to the child store in a child company (guard (b)), else the B5 fix sync, a no-op locally, then the main list. */
  async function updateCustomProvider(input: UpdateCustomProviderInput): Promise<CustomProviderRestart> {
    if (isChildServer) return updateChildCustomProvider(input);
    await syncEditedCustomProviderToHost(input);
    return customProviders.updateCustomProvider(input);
  }

  /** A removal of an endpoint in this wizard: one write to the child store in a child company (guard (b)), else the B5 fix sync, a no-op locally, then the main list. */
  async function deleteCustomProvider(id: string): Promise<CustomProviderRestart> {
    if (isChildServer) return deleteChildCustomProvider(id);
    await syncRemovedCustomProviderToHost(id);
    return customProviders.deleteCustomProvider(id);
  }

  /** The custom endpoint form, as the Providers section hosts it. */
  const customHost = createCustomProviderHostState({
    onAdd: (value) => saveCustomProvider(value),
    onDelete: (id) => deleteCustomProvider(id),
    onUpdate: (input) => updateCustomProvider(input),
    discoverModels: () => detection.api?.discoverModels,
  });
  const harnesses = createMemo((): CustomProviderHarnessChoice[] =>
    CUSTOM_PROVIDER_HARNESSES.map((id) => {
      const option = options().find((item) => item.id === id);
      return { id, ready: servesCustomProvider(option), runtime: option?.runtimeStatus };
    }),
  );
  function customHarness() {
    return harnesses().find((choice) => choice.ready)?.id ?? DEFAULT_CUSTOM_PROVIDER_HARNESS;
  }
  /** The download that "Runs on" starts. The dialog shows its error, and the choice stays. */
  const [harnessError, setHarnessError] = createSignal("");
  /**
   * The gateway and custom-endpoint buttons' own error (23 Nov 2026): a harness that is not
   * ready yet is said out loud, never a silent return. `gatewayBusy` is true while the button
   * downloads the harness first, so a second press cannot start it twice.
   */
  const [gatewayError, setGatewayError] = createSignal("");
  const [gatewayBusy, setGatewayBusy] = createSignal(false);
  async function downloadHarness(harness: AgentProviderId): Promise<void> {
    setHarnessError("");
    try {
      await providers.downloadProviderRuntime(harness);
    } catch {
      setHarnessError(t("onboarding.error.download", { provider: agentProviderName(harness) }));
    }
  }
  /**
   * Opens the custom form only when a provider can run the endpoint, as onboarding does. As
   * `openGateway` below, a harness that is not ready yet downloads first, and only a failure
   * leaves an honest sentence, never a silent return.
   */
  async function chooseCustom(): Promise<void> {
    if (servesCustomProvider(options().find((option) => option.id === customHarness()))) {
      customHost.openForm();
      return;
    }
    if (gatewayBusy()) return;
    setGatewayBusy(true);
    setGatewayError("");
    try {
      await providers.downloadProviderRuntime(customHarness());
      await providers.refreshAgentProviders().catch(() => undefined);
      if (servesCustomProvider(options().find((option) => option.id === customHarness()))) {
        customHost.openForm();
      } else {
        setGatewayError(
          t("company.setup.gateway.customHarnessNotReady", { provider: agentProviderName(customHarness()) }),
        );
      }
    } catch {
      setGatewayError(t("onboarding.error.download", { provider: agentProviderName(customHarness()) }));
    } finally {
      setGatewayBusy(false);
    }
  }

  /** The gateway form, as the Providers section hosts the custom form: one host per dialog. */
  const gatewayHost = createCustomProviderHostState({
    onAdd: (value) => saveCustomProvider(value),
    onDelete: (id) => deleteCustomProvider(id),
    onUpdate: (input) => updateCustomProvider(input),
    discoverModels: () => detection.api?.discoverModels,
  });
  /**
   * Opens the gateway form only when a provider can run the endpoint: edit when a gateway is
   * saved, else a new one. Deleting stays in Settings > Providers.
   *
   * No harness ready yet is not a silent return (23 Nov 2026, Patria's acceptance rule: no
   * extra step): BINDER downloads the default harness first, then opens the form. Only a
   * download that fails, or a harness that stays not ready, leaves an honest sentence.
   */
  async function openGateway(): Promise<void> {
    if (servesCustomProvider(options().find((option) => option.id === customHarness()))) {
      setGatewayError("");
      const saved = gateway();
      if (saved) gatewayHost.openEdit(saved);
      else gatewayHost.openForm();
      return;
    }
    if (gatewayBusy()) return;
    setGatewayBusy(true);
    setGatewayError("");
    try {
      await providers.downloadProviderRuntime(customHarness());
      await providers.refreshAgentProviders().catch(() => undefined);
      if (servesCustomProvider(options().find((option) => option.id === customHarness()))) {
        const saved = gateway();
        if (saved) gatewayHost.openEdit(saved);
        else gatewayHost.openForm();
      } else {
        setGatewayError(t("company.setup.gateway.harnessNotReady", { provider: agentProviderName(customHarness()) }));
      }
    } catch {
      setGatewayError(t("onboarding.error.download", { provider: agentProviderName(customHarness()) }));
    } finally {
      setGatewayBusy(false);
    }
  }
  /** A new gateway form: the fixed id, the default name, Chat Completions, Bearer token. */
  function newGatewayDraft(): CustomProviderDraft {
    return {
      providerId: GATEWAY_CUSTOM_PROVIDER_ID,
      displayName: t("company.setup.gateway.defaultName"),
      baseUrl: "",
      apiKey: "",
      models: [{ id: "", name: "" }],
      headers: [],
      format: DEFAULT_CUSTOM_PROVIDER_FORMAT,
      authMode: DEFAULT_CUSTOM_PROVIDER_AUTH_MODE,
    };
  }

  /** "Change model" opens the Providers tab of Server Settings; the wizard closes first. */
  function openProvidersSettings(): void {
    props.onClose();
    openServerSettings(props.serverId, null, "providers");
  }

  /** Back: from step 3 to step 2; from step 2 to step 1; from step 1 out (D13, as before). */
  function goBack(): void {
    if (step() === "contract") setStep("connect");
    else if (step() === "connect") setStep("hire-ceo");
    else props.onClose();
  }

  return (
    <Dialog.Root
      open={true}
      onOpenChange={(open) => {
        if (!open) props.onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay class="company-setup-backdrop">
          <Dialog.Content class="company-setup-dialog" as="section">
            <header class="company-setup-header">
              <div>
                <Dialog.Title class="company-setup-title">{t("company.setup.title")}</Dialog.Title>
                <p class="company-setup-company" dir="auto">
                  {props.serverName}
                </p>
                <p class="company-setup-step">{t("company.setup.stepCount", { current: stepNumber(), total: 3 })}</p>
              </div>
              <IconButton type="button" variant="ghost" label={t("common.close")} onClick={props.onClose}>
                <X aria-hidden="true" />
              </IconButton>
            </header>

            <div class="company-setup-body">
              <Show when={step() === "connect"}>
                <h2 class="company-setup-step-title">{t("company.setup.step1Title")}</h2>
                <div class="company-setup-cards">
                  <For each={cardOptions()}>
                    {(option) => (
                      <SetupProviderCard
                        option={() => option}
                        onOpenKeyDialog={openKeyDialog}
                        onChangeModel={openProvidersSettings}
                      />
                    )}
                  </For>
                  <Show when={gateway()}>
                    {(saved) => (
                      <GatewayCard
                        gateway={saved}
                        modelChosen={gatewayModelChosen}
                        onEdit={() => gatewayHost.openEdit(saved())}
                      />
                    )}
                  </Show>
                  <Button
                    type="button"
                    variant="ghost"
                    class="company-setup-more-card"
                    onClick={() => setMoreOpen(true)}
                  >
                    <Plus aria-hidden="true" />
                    <span>{t("onboarding.provider.more")}</span>
                  </Button>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  loading={gatewayBusy()}
                  loadingLabel={t("onboarding.next.downloading", {
                    provider: agentProviderName(customHarness()),
                  })}
                  onClick={() => void openGateway()}
                >
                  <Plus aria-hidden="true" />
                  {t("company.setup.gateway.button")}
                </Button>
                <Show when={gatewayError()}>
                  {(message) => (
                    <p class="company-setup-card-error" role="alert">
                      {message()}
                    </p>
                  )}
                </Show>
                <p class="company-setup-billing">{t("company.setup.billingNote")}</p>
                <section class="company-setup-hire" aria-labelledby="company-setup-ceo-model">
                  <h3 class="company-setup-hire-title" id="company-setup-ceo-model">
                    {t("company.setup.ceoModel.title", { name: ceoCandidateName() })}
                  </h3>
                  <Show
                    when={modelRows().length > 0}
                    fallback={<p class="company-setup-description">{t("company.setup.ceoModel.empty")}</p>}
                  >
                    <HireCeoModelList
                      rows={modelRows}
                      value={() => hire.ceoModel}
                      onSelect={(choice) =>
                        setHire((state) => {
                          state.ceoModel = choice;
                        })
                      }
                      disabled={() => hire.busy !== ""}
                      providerLabel={providerLabel}
                    />
                  </Show>
                  <Show when={hire.ceoModel}>
                    <p class="company-setup-description">
                      {t("company.setup.ceoModel.reservedNote", { name: ceoCandidateName() })}
                    </p>
                    <Show when={otherModels().length > 0}>
                      <p class="company-setup-description">
                        {`${t("company.setup.ceoModel.availableForDivisions")}: ${otherModels()
                          .map((row) => row.name)
                          .join(", ")}`}
                      </p>
                    </Show>
                  </Show>
                </section>
                <Show when={hire.error}>
                  {(message) => (
                    <p class="company-setup-card-error" role="alert">
                      {message()}
                    </p>
                  )}
                </Show>
                <p class="company-setup-description">{t("company.setup.hireCeo.noCreateOnClose")}</p>
              </Show>

              <Show when={step() === "hire-ceo"}>
                <h2 class="company-setup-step-title">{t("company.setup.step2Title")}</h2>
                <Show when={!setup.loaded}>
                  <p class="company-setup-description" role="status">
                    {t("common.loading")}
                  </p>
                </Show>
                <Show when={setup.loadError}>
                  {(message) => (
                    <p class="company-setup-card-error" role="alert">
                      {message()}
                    </p>
                  )}
                </Show>
                <Show when={setup.loaded && !setup.loadError}>
                  <Show
                    when={!isReplace && agentCeos().length > 0}
                    fallback={
                      <>
                        <Show when={isReplace && oldCeoName()}>
                          <section class="company-setup-hire" aria-labelledby="company-setup-hire-old">
                            <h3 class="company-setup-hire-title" id="company-setup-hire-old">
                              {t("company.setup.hireCeo.existingTitle")}
                            </h3>
                            <p class="company-setup-description">
                              {t("company.setup.hireCeo.existingInfo", { name: oldCeoName() })}
                            </p>
                          </section>
                        </Show>
                        <Show
                          when={!isReplace && humanCeos().length > 0}
                          fallback={
                            <>
                              <section class="company-setup-hire">
                                <label class="company-setup-field-label" for="company-setup-ceo-name">
                                  {t("company.setup.hireCeo.nameLabel")}
                                </label>
                                <Input
                                  id="company-setup-ceo-name"
                                  size="md"
                                  maxlength={80}
                                  placeholder={t("company.setup.hireCeo.namePlaceholder")}
                                  value={hire.name}
                                  onValueChange={(value) =>
                                    setHire((state) => {
                                      state.name = value;
                                    })
                                  }
                                />
                              </section>
                              <Show when={setup.agents.length > 0}>
                                <section class="company-setup-hire" aria-labelledby="company-setup-hire-promote">
                                  <h3 class="company-setup-hire-title" id="company-setup-hire-promote">
                                    {t("company.setup.hireCeo.promoteTitle")}
                                  </h3>
                                  <p class="company-setup-description">
                                    {t("company.setup.hireCeo.promoteDescription")}
                                  </p>
                                  <p class="company-setup-field-label">{t("company.setup.hireCeo.selectAgent")}</p>
                                  <ul class="company-setup-model-list">
                                    <For each={setup.agents}>
                                      {(agent) => {
                                        const selected = () => hire.promoteAgentId === agent.id;
                                        return (
                                          <li>
                                            <Button
                                              type="button"
                                              variant="ghost"
                                              class="company-setup-model-row"
                                              data-selected={selected() ? "" : undefined}
                                              aria-pressed={selected() ? "true" : "false"}
                                              disabled={hire.busy !== ""}
                                              onClick={() =>
                                                setHire((state) => {
                                                  state.promoteAgentId = agent.id;
                                                })
                                              }
                                            >
                                              <span class="company-setup-model-names">
                                                <span class="company-setup-model-name" dir="auto">
                                                  {agent.name}
                                                </span>
                                                <span class="company-setup-model-provider">
                                                  {t("company.setup.hireCeo.agentModel", {
                                                    model: agent.model,
                                                    provider: agentProviderLabel(agent.provider),
                                                  })}
                                                </span>
                                              </span>
                                            </Button>
                                          </li>
                                        );
                                      }}
                                    </For>
                                  </ul>
                                </section>
                              </Show>
                            </>
                          }
                        >
                          <section class="company-setup-hire" aria-labelledby="company-setup-hire-human">
                            <h3 class="company-setup-hire-title" id="company-setup-hire-human">
                              {t("company.setup.hireCeo.existingTitle")}
                            </h3>
                            <For each={humanCeos()}>
                              {(member) => (
                                <p class="company-setup-description">
                                  {t("company.setup.hireCeo.existingInfo", { name: ceoName(member) })}
                                </p>
                              )}
                            </For>
                            <p class="company-setup-description">
                              {t("company.setup.hireCeo.humanCeoOnly", { name: firstHumanCeoName() })}
                            </p>
                          </section>
                        </Show>
                      </>
                    }
                  >
                    <section class="company-setup-hire" aria-labelledby="company-setup-hire-existing">
                      <h3 class="company-setup-hire-title" id="company-setup-hire-existing">
                        {t("company.setup.hireCeo.existingTitle")}
                      </h3>
                      <Show
                        when={agentCeos().length > 1}
                        fallback={
                          <p class="company-setup-description">
                            {t("company.setup.hireCeo.existingInfo", { name: firstAgentCeoName() })}
                          </p>
                        }
                      >
                        <p class="company-setup-description">{t("company.setup.hireCeo.chooseCeo")}</p>
                        <ul class="company-setup-model-list">
                          <For each={agentCeos()}>
                            {(member) => {
                              const selected = () => existingCeoId() === member.principalId;
                              const agent = () => agentById().get(member.principalId);
                              return (
                                <li>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    class="company-setup-model-row"
                                    data-selected={selected() ? "" : undefined}
                                    aria-pressed={selected() ? "true" : "false"}
                                    disabled={hire.busy !== ""}
                                    onClick={() =>
                                      setHire((state) => {
                                        state.existingCeoId = member.principalId;
                                      })
                                    }
                                  >
                                    <span class="company-setup-model-names">
                                      <span class="company-setup-model-name" dir="auto">
                                        {ceoName(member)}
                                      </span>
                                      <Show when={agent()}>
                                        {(current) => (
                                          <span class="company-setup-model-provider">
                                            {t("company.setup.hireCeo.agentModel", {
                                              model: current().model,
                                              provider: agentProviderLabel(current().provider),
                                            })}
                                          </span>
                                        )}
                                      </Show>
                                    </span>
                                  </Button>
                                </li>
                              );
                            }}
                          </For>
                        </ul>
                      </Show>
                      <Show when={humanCeos().length > 0}>
                        <For each={humanCeos()}>
                          {(member) => (
                            <p class="company-setup-description">
                              {t("company.setup.hireCeo.existingInfo", { name: ceoName(member) })}
                              {` ${t("company.setup.hireCeo.humanCeoNote")}`}
                            </p>
                          )}
                        </For>
                      </Show>
                    </section>
                  </Show>
                </Show>
              </Show>

              <Show when={step() === "contract"}>
                <h2 class="company-setup-step-title">{t("company.setup.step3Title")}</h2>
                <p class="company-setup-description">{t("company.setup.step3Description")}</p>
                <Show when={isReplace && oldCeoName()}>
                  <p class="company-setup-description">
                    {t("company.setup.contract.replaceNote", { name: oldCeoName() })}
                  </p>
                </Show>
                <Show when={contractChoice()?.model}>
                  {(model) => (
                    <p class="company-setup-summary">
                      {t("company.setup.hireCeo.summary", {
                        name: contractCeoName(),
                        model: modelName(model()),
                        provider: providerLabel(model().provider),
                      })}
                    </p>
                  )}
                </Show>
                <Show when={contract.error}>
                  {(message) => (
                    <p class="company-setup-card-error" role="alert">
                      {message()}
                    </p>
                  )}
                </Show>
              </Show>
            </div>

            <footer class="company-setup-footer">
              <Show
                when={step() === "hire-ceo"}
                fallback={
                  <Button type="button" variant="outline" onClick={goBack}>
                    {t("common.back")}
                  </Button>
                }
              >
                <Button type="button" variant="outline" onClick={props.onClose}>
                  {t("common.back")}
                </Button>
              </Show>
              <Show when={step() === "hire-ceo"}>
                <div class="company-setup-next">
                  <Button
                    type="button"
                    variant="default"
                    disabled={!hasHireCandidate()}
                    onClick={() => {
                      setResumeArmed(false);
                      setStep("connect");
                    }}
                  >
                    {t("company.setup.next")}
                  </Button>
                </div>
              </Show>
              <Show when={step() === "connect"}>
                <div class="company-setup-next">
                  <Button
                    type="button"
                    variant="default"
                    disabled={step2GateReason() !== null || hire.busy !== ""}
                    aria-describedby={step2GateReason() ? "company-setup-next-reason" : undefined}
                    onClick={() => void proceedToContract()}
                  >
                    {t("company.setup.next")}
                  </Button>
                  <Show when={step2GateReason()}>
                    {(reason) => (
                      <p class="company-setup-next-reason" id="company-setup-next-reason">
                        {reason()}
                      </p>
                    )}
                  </Show>
                </div>
              </Show>
              <Show when={step() === "contract"}>
                <div class="company-setup-next">
                  <Button
                    type="button"
                    variant="default"
                    disabled={contractReason() !== null || contract.busy}
                    aria-describedby={contractReason() ? "company-setup-next-reason" : undefined}
                    onClick={() => void contractCeo()}
                  >
                    {t("company.setup.contract")}
                  </Button>
                  <Show when={contractReason()}>
                    {(reason) => (
                      <p class="company-setup-next-reason" id="company-setup-next-reason">
                        {reason()}
                      </p>
                    )}
                  </Show>
                </div>
              </Show>
            </footer>
          </Dialog.Content>
        </Dialog.Overlay>
      </Dialog.Portal>

      <MoreProvidersDialog
        open={moreOpen()}
        onOpenChange={setMoreOpen}
        providers={moreEntries()}
        custom={true}
        onChoose={(provider) => keepProvider(provider)}
        onChooseCustom={chooseCustom}
      />

      <Show when={keyProvider()} keyed>
        {(provider) => (
          <OpenCodeKeyDialog
            api={wizardKeyApi}
            provider={provider}
            onClose={closeKeyDialog}
            onReconnect={
              providers.connection.connectKind(provider) === "browser"
                ? () => providers.connection.connect(provider)
                : undefined
            }
          />
        )}
      </Show>

      <CustomProviderDialog
        open={customHost.state.open}
        contextWindows={true}
        harnesses={harnesses()}
        onDownloadHarness={(harness) => void downloadHarness(harness)}
        harnessError={harnessError()}
        discovery={customHost.discovery()}
        onDiscoverModels={customHost.discover()}
        busy={customHost.state.saving}
        submitError={customHost.state.submitError}
        takenProviderIds={customProviders.customProviders().map((provider) => provider.id)}
        onSubmit={(value) => void customHost.submit(value)}
        onCancel={customHost.closeForm}
      />

      <CustomGatewayDialog
        open={gatewayHost.state.open}
        draft={gatewayHost.state.editing ? savedGatewayDraft(gatewayHost.state.editing, format) : newGatewayDraft()}
        editing={gatewayHost.state.editing !== null}
        apiKeyKept={gatewayHost.state.editing?.hasApiKey ?? false}
        harnesses={harnesses()}
        discovery={gatewayHost.discovery()}
        onDiscoverModels={gatewayHost.discover()}
        busy={gatewayHost.state.saving}
        submitError={gatewayHost.state.submitError}
        onSubmit={(value) => void gatewayHost.submit(value)}
        onCancel={gatewayHost.closeForm}
      />

      <ProviderSignInDialogs api={providers.connection} />
    </Dialog.Root>
  );
}

/**
 * The saved gateway card (D16, B5): its name, whether a model is chosen for it, and the edit
 * action. A gateway with no model chosen reads "Saved — choose a model": it counts toward the
 * 2-provider minimum only when a model is chosen. Deleting stays in Settings > Providers.
 */
function GatewayCard(props: { gateway: () => CustomProviderSummary; modelChosen: () => boolean; onEdit: () => void }) {
  const { t } = useText();
  return (
    <article class="company-setup-card" data-connected="">
      <header class="company-setup-card-identity">
        <span class="company-setup-logo company-setup-gateway-logo" aria-hidden="true">
          <SlidersHorizontal />
        </span>
        <div class="company-setup-card-names">
          <h3 class="company-setup-card-name">{props.gateway().name}</h3>
        </div>
      </header>
      <p class="company-setup-card-status" role="status">
        {props.modelChosen() ? t("company.setup.keySaved") : t("company.setup.gateway.savedNeedsModel")}
      </p>
      <div class="company-setup-card-actions">
        <Button type="button" variant="ghost" onClick={props.onEdit}>
          {t("company.setup.gateway.edit")}
        </Button>
      </div>
    </article>
  );
}

/**
 * One provider card: logo, name, connection state, the default model when connected or saved,
 * and the action that connects it. The action reuses the provider row: a key-only provider opens
 * the key dialog, any other opens its sign-in. A provider with a readable saved key also offers
 * the key dialog beside Connect, as the Providers section does.
 */
function SetupProviderCard(props: {
  option: () => ProviderPickerOption;
  onOpenKeyDialog: (provider: AgentProviderId) => void;
  onChangeModel: () => void;
}) {
  const { t, format } = useText();
  const providers = useProviders();
  const row = createProviderRow(props.option, {
    connection: providers.connection,
    onSignInProvider: (provider) => props.onOpenKeyDialog(provider),
    onDownloadProvider: (provider) => providers.downloadProviderRuntime(provider),
  });
  const state = () => providerConnectionState(props.option());
  const runtime = () => props.option().runtimeStatus;
  /** A download outranks the connection words, as on a provider row: the card reports progress until it ends. */
  const downloading = () =>
    runtime()?.phase === "downloading"
      ? t("provider.picker.downloading", { percent: format.percent(Math.round(runtime()?.progress ?? 0) / 100) })
      : null;
  const isCodex = () => props.option().id === "codex";
  const name = () => (isCodex() ? t("company.setup.openaiName") : agentProviderName(props.option().id));
  const defaultModel = () => agentProviderDescriptor(props.option().id).defaultModel;
  const actionLabel = () =>
    state() === "not-connected" ? t("provider.action.connect") : t("provider.action.reconnect");
  return (
    <article class="company-setup-card" data-connected={state() !== "not-connected" ? "" : undefined}>
      <header class="company-setup-card-identity">
        <ProviderLogo provider={props.option().id} class="company-setup-logo" />
        <div class="company-setup-card-names">
          <h3 class="company-setup-card-name">{name()}</h3>
          <Show when={isCodex()}>
            <p class="company-setup-card-subtext">{t("company.setup.openaiSubtext")}</p>
          </Show>
        </div>
      </header>
      <p class="company-setup-card-status" role="status">
        <Show
          when={downloading()}
          fallback={
            <Show
              when={runtime()?.phase === "finishing"}
              fallback={
                <Show
                  when={state() === "connected"}
                  fallback={
                    <Show when={state() === "saved"} fallback={t("company.setup.notConnected")}>
                      {t("company.setup.keySaved")}
                    </Show>
                  }
                >
                  <Check aria-hidden="true" />
                  {t("company.setup.connected")}
                </Show>
              }
            >
              {t("provider.status.settingUp")}
            </Show>
          }
        >
          {(text) => text()}
        </Show>
      </p>
      <Show when={state() !== "not-connected"}>
        <p class="company-setup-card-model">{t("company.setup.defaultModel", { model: defaultModel() })}</p>
        <Button type="button" variant="link" class="company-setup-change-model" onClick={props.onChangeModel}>
          {t("company.setup.changeModel")}
        </Button>
      </Show>
      <Show when={isCodex()}>
        <p class="company-setup-card-note">{t("company.setup.codexNote")}</p>
      </Show>
      <div class="company-setup-card-actions">
        {/* The key is the way in for Claude, Codex, Gemini, Muse, Grok, Cline, GitHub Copilot,
            Cursor, Kimi, Devin, Mistral and Pi
            (23 Nov 2026, Patria's acceptance rule: an API key alone must connect the model): the key is the primary action
            and the browser or device-code sign-in stays as the secondary one, never removed.
            Key-only providers keep their row, because their Connect already opens the key dialog,
            and OpenCode keeps its row, because its free models need no key. */}
        <Show
          when={
            localKeyOffered(props.option().id) &&
            (props.option().id === "claude" ||
              props.option().id === "codex" ||
              props.option().id === "antigravity" ||
              props.option().id === "muse" ||
              props.option().id === "grok" ||
              props.option().id === "cline" ||
              props.option().id === "copilot" ||
              props.option().id === "cursor" ||
              props.option().id === "kimi" ||
              props.option().id === "devin" ||
              props.option().id === "mistral" ||
              props.option().id === "pi")
          }
          fallback={
            <>
              <Button
                type="button"
                variant={state() === "not-connected" ? "default" : "outline"}
                onClick={() => row.connect()}
              >
                {actionLabel()}
              </Button>
              {/* The key shortcut reads the local key API (B3, finding B2b), never the row, whose gate
                  reads the active server's scope and hides the button under a joined server. */}
              <Show when={localKeyOffered(props.option().id)}>
                <Button type="button" variant="ghost" onClick={() => props.onOpenKeyDialog(props.option().id)}>
                  {t("provider.action.apiKey")}
                </Button>
              </Show>
            </>
          }
        >
          <Button
            type="button"
            variant={state() === "not-connected" ? "default" : "outline"}
            onClick={() => props.onOpenKeyDialog(props.option().id)}
          >
            {t("provider.action.apiKey")}
          </Button>
          <Button type="button" variant="ghost" onClick={() => row.connect()}>
            {actionLabel()}
          </Button>
        </Show>
      </div>
      <Show when={row.connectError()}>
        {(message) => (
          <p class="company-setup-card-error" role="alert">
            {message()}
          </p>
        )}
      </Show>
    </article>
  );
}

/**
 * The step 2 model list: one row per model from a connected provider, with the provider logo,
 * the model name, and the provider name. The selected row is marked, and the list is disabled
 * while the step 2 to 3 transition runs.
 */
function HireCeoModelList(props: {
  rows: () => PickerModel[];
  value: () => { provider: AgentProviderId; model: AgentModelId } | null;
  onSelect: (choice: { provider: AgentProviderId; model: AgentModelId }) => void;
  disabled: () => boolean;
  providerLabel: (provider: AgentProviderId) => string;
}) {
  return (
    <ul class="company-setup-model-list">
      <For each={props.rows()}>
        {(row) => {
          const selected = () => props.value()?.provider === row.provider && props.value()?.model === row.id;
          return (
            <li>
              <Button
                type="button"
                variant="ghost"
                class="company-setup-model-row"
                data-selected={selected() ? "" : undefined}
                aria-pressed={selected() ? "true" : "false"}
                disabled={props.disabled()}
                onClick={() => props.onSelect({ provider: row.provider, model: row.id })}
              >
                <ProviderLogo provider={row.provider} class="company-setup-model-logo" />
                <span class="company-setup-model-names">
                  <span class="company-setup-model-name" dir="auto">
                    {row.name}
                  </span>
                  <span class="company-setup-model-provider">{props.providerLabel(row.provider)}</span>
                </span>
              </Button>
            </li>
          );
        }}
      </For>
    </ul>
  );
}
