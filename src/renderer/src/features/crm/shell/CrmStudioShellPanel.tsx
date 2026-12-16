// CRM Studio shell from the owner sketch: header, left rail with Dashboard,
// Database, Campaign, Chat, and Setting at the bottom of the rail. Every
// list and field shows real work results from the port. An empty read shows
// an honest empty chart frame or empty text with the next action. No dummy
// data is seeded anywhere. Dashboard leads with pastel charts, each with its
// real number beside it. Text and the port come from props. The Database and
// Campaign right areas and the Setting content come from the section, which
// reuses the existing panels, so this file owns only the shell pages.

import {
  Button,
  Field,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
} from "@openbot/ui";
import type { JSX } from "@solidjs/web";
import { createStore, For, onSettled, Show } from "solid-js";
import type {
  CrmBatchesStatus,
  CrmLicenceStatus,
  CrmShellText,
  CrmStudioLeadDetail,
  CrmStudioOverview,
  CrmWhatsappLinkStatus,
  ShellPage,
  ShellPort,
} from "./shell-port";

export type { CrmShellText } from "./shell-port";

interface ShellProps {
  port: ShellPort;
  text: CrmShellText;
  /** Activation and owner status, always visible under the header. */
  activation: JSX.Element;
  /** Database right area: the lead table with stage and campaign filters. */
  databaseArea: JSX.Element;
  /** Campaign right area top: the campaign list. Batch results render below it. */
  campaignArea: JSX.Element;
  /** Setting page content: the eight existing tabs. */
  settingArea: JSX.Element;
  initialOverview?: CrmStudioOverview;
  initialWhatsapp?: CrmWhatsappLinkStatus;
  initialLicence?: CrmLicenceStatus;
  initialBatches?: CrmBatchesStatus;
  formatDateTime?: (iso: string) => string;
}

interface ShellState {
  page: ShellPage;
  overview: CrmStudioOverview | null;
  whatsapp: CrmWhatsappLinkStatus | null;
  licence: CrmLicenceStatus | null;
  batches: CrmBatchesStatus | null;
  busy: boolean;
  message: string;
  projectId: string;
  databaseId: string;
  source: string;
  scrapeSource: string;
  groupChannel: string;
  scrapeCommand: string;
  campaignCommand: string;
  chatCampaign: string;
  chatStage: string;
  leadId: string | null;
  lead: CrmStudioLeadDetail | null;
}

const STAGES = ["cold", "warm", "hot", "tunda", "blokir", "invalid"] as const;
const SOURCES = ["maps", "wa_group", "fb_group", "tg_group", "telegram", "instagram", "threads", "tiktok", "facebook"];
const ALL = "__all__";

function note(key: string): string {
  try {
    return localStorage.getItem(`crm-shell-note-${key}`) ?? "";
  } catch {
    return "";
  }
}
function saveNote(key: string, value: string): void {
  try {
    localStorage.setItem(`crm-shell-note-${key}`, value);
  } catch {
    // A blocked store keeps the note for this session only.
  }
}

export function CrmStudioShellPanel(props: ShellProps): JSX.Element {
  const [state, setState] = createStore<ShellState>({
    page: "dashboard",
    overview: props.initialOverview ?? null,
    whatsapp: props.initialWhatsapp ?? null,
    licence: props.initialLicence ?? null,
    batches: props.initialBatches ?? null,
    busy: !props.initialOverview,
    message: "",
    projectId: "",
    databaseId: "",
    source: "",
    scrapeSource: "maps",
    groupChannel: "",
    scrapeCommand: note("scrape"),
    campaignCommand: note("campaign"),
    chatCampaign: "",
    chatStage: "all",
    leadId: null,
    lead: null,
  });
  let disposed = false;
  const text = () => props.text;
  const overview = () => state.overview;
  const campaigns = () => overview()?.campaigns ?? [];
  const segments = () => overview()?.segments ?? [];
  const drafts = () => overview()?.drafts ?? [];
  const project = () => campaigns().find((c) => c.id === state.projectId) ?? campaigns()[0] ?? null;
  const fmt = (iso: string): string => props.formatDateTime?.(iso) ?? iso;

  const load = async (): Promise<void> => {
    setState((s) => {
      s.busy = true;
    });
    const [ov, wa, lic, bat] = await Promise.allSettled([
      props.port.getOverview(),
      props.port.getWhatsapp(),
      props.port.getLicence(),
      props.port.getBatches(),
    ]);
    if (disposed) return;
    setState((s) => {
      s.overview =
        ov.status === "fulfilled"
          ? ov.value
          : {
              state: "failed",
              funnel: { cold: 0, warm: 0, hot: 0, tunda: 0, blokir: 0, invalid: 0, total: 0 },
              segments: [],
              campaigns: [],
              drafts: [],
            };
      if (wa.status === "fulfilled") s.whatsapp = wa.value;
      if (lic.status === "fulfilled") s.licence = lic.value;
      if (bat.status === "fulfilled") s.batches = bat.value;
      s.busy = false;
    });
  };
  onSettled(() => {
    if (!props.initialOverview) void load();
    return () => {
      disposed = true;
    };
  });

  const go = (page: ShellPage): void =>
    setState((s) => {
      s.page = page;
      s.message = "";
    });

  const openLead = async (leadId: string): Promise<void> => {
    setState((s) => {
      s.page = "chat";
      s.leadId = leadId;
      s.lead = null;
    });
    try {
      const lead = await props.port.getLead(leadId);
      if (!disposed)
        setState((s) => {
          s.lead = lead;
        });
    } catch {
      if (!disposed)
        setState((s) => {
          s.lead = { state: "failed", lead: null };
        });
    }
  };

  const say = (message: string): void =>
    setState((s) => {
      s.message = message;
    });

  const runScrape = async (): Promise<void> => {
    try {
      const r = await props.port.scrapeAll();
      say(r.queued > 0 ? text().scrapeQueued(r.queued, r.targets) : text().scrapeNone);
    } catch {
      say(text().scrapeFailed);
    }
    void load();
  };

  const runCampaign = async (): Promise<void> => {
    const target = project();
    if (!target) return;
    try {
      const r = await props.port.planBatches(target.id, 20);
      say(r.done ? text().runDone(r.batches, r.eligible) : text().runFailed);
    } catch {
      say(text().runFailed);
    }
    void load();
  };

  const approveFirst = async (): Promise<void> => {
    const target = project();
    if (!target) return;
    try {
      const r = await props.port.approveBatches(target.id);
      say(r.done ? text().approveDone : text().runFailed);
    } catch {
      say(text().runFailed);
    }
    void load();
  };

  const killCampaign = () => state.batches?.campaigns.find((c) => c.id === project()?.id) ?? null;
  const toggleKill = async (): Promise<void> => {
    const target = project();
    if (!target) return;
    try {
      await props.port.setKillSwitch(target.id, !(killCampaign()?.killSwitch ?? false));
      say(text().killDone);
    } catch {
      say(text().runFailed);
    }
    void load();
  };

  const draftForLead = () => drafts().find((d) => d.leadId === state.leadId) ?? null;
  const actDraft = async (approve: boolean): Promise<void> => {
    const draft = draftForLead();
    if (!draft) return;
    try {
      if (approve) await props.port.approveDraft(draft.id);
      else await props.port.rejectDraft(draft.id);
    } catch {
      say(text().failed);
    }
    void load();
    if (state.leadId) void openLead(state.leadId);
  };

  // Connected accounts are the real WhatsApp link and the real licence or
  // owner state. The ring counts only those two, with labels beside it.
  const accounts = () => [
    {
      name: text().whatsappLabel,
      status: state.whatsapp ? (text().whatsappStatus[state.whatsapp.state] ?? state.whatsapp.state) : text().loading,
      connected: state.whatsapp?.state === "connected",
    },
    {
      name: state.licence ? (text().licenceStatus[state.licence.state] ?? state.licence.state) : text().loading,
      status:
        state.licence?.state === "owner" || state.licence?.state === "active"
          ? (text().whatsappStatus.connected ?? "")
          : text().noAccount,
      connected: state.licence?.state === "owner" || state.licence?.state === "active",
    },
  ];
  const connectedCount = () => accounts().filter((a) => a.connected).length;
  const ringDash = () => {
    const total = accounts().length;
    const frac = total === 0 ? 0 : connectedCount() / total;
    return `${(frac * 251.2).toFixed(1)} 251.2`;
  };
  const inboxByStage = (stage: string): number => drafts().filter((d) => (d.stage ?? "invalid") === stage).length;
  const inboxMax = () => Math.max(1, ...STAGES.map((s) => inboxByStage(s)));
  const segmentMax = () => Math.max(1, ...segments().map((s) => s.leadCount));
  const projectMax = () => Math.max(1, ...campaigns().map((c) => c.cold + c.warm + c.hot));
  const chatDrafts = () =>
    drafts().filter(
      (d) =>
        (state.chatCampaign === "" || d.campaignName === campaigns().find((c) => c.id === state.chatCampaign)?.name) &&
        (state.chatStage === "all" || (d.stage ?? "invalid") === state.chatStage),
    );

  const selectField = (
    label: string,
    value: string,
    options: { value: string; label: string }[],
    onChange: (value: string) => void,
  ): JSX.Element => (
    <Field label={label}>
      <Select<string>
        options={options.map((o) => o.value)}
        value={value}
        onChange={(v) => {
          if (v !== null && v !== undefined) onChange(v);
        }}
        itemComponent={(item) => (
          <SelectItem item={item.item}>
            {options.find((o) => o.value === item.item.rawValue)?.label ?? item.item.rawValue}
          </SelectItem>
        )}
      >
        <SelectTrigger aria-label={label}>
          <SelectValue<string>>{(v) => options.find((o) => o.value === v.selectedOption())?.label ?? ""}</SelectValue>
        </SelectTrigger>
        <SelectContent />
      </Select>
    </Field>
  );

  const contextPanel = (tabLabel: string, extra: JSX.Element): JSX.Element => (
    <div class="crm-shell-panel">
      {selectField(
        text().accountName,
        "whatsapp",
        [{ value: "whatsapp", label: `${text().whatsappLabel} (${accounts()[0]?.status ?? ""})` }],
        () => {},
      )}
      {selectField(
        text().projectName,
        project()?.id ?? ALL,
        campaigns().length > 0
          ? campaigns().map((c) => ({ value: c.id, label: c.name }))
          : [{ value: ALL, label: text().emptyProjects }],
        (v) =>
          setState((s) => {
            s.projectId = v === ALL ? "" : v;
          }),
      )}
      {selectField(
        text().databaseName,
        state.databaseId || ALL,
        [
          { value: ALL, label: text().allDatabases },
          ...segments().map((s) => ({ value: s.id, label: `${s.name} (${text().leadCount(s.leadCount)})` })),
        ],
        (v) =>
          setState((s) => {
            s.databaseId = v === ALL ? "" : v;
          }),
      )}
      {selectField(
        text().databaseSource,
        state.source || ALL,
        [
          { value: ALL, label: text().allSources },
          ...SOURCES.map((s) => ({ value: s, label: text().sourceLabel[s] ?? s })),
        ],
        (v) =>
          setState((s) => {
            s.source = v === ALL ? "" : v;
          }),
      )}
      <p class="crm-shell-tab">
        <span>{tabLabel}</span>
      </p>
      {extra}
    </div>
  );

  const bar = (label: string, value: number, max: number, stage: string): JSX.Element => (
    <div class="crm-shell-bar-row">
      <span class="crm-shell-bar-label">{label}</span>
      <span class="crm-shell-bar-track" aria-hidden="true">
        <span class="crm-shell-bar-fill" data-stage={stage} style={{ width: `${Math.round((value / max) * 100)}%` }} />
      </span>
      <strong>{value}</strong>
    </div>
  );

  const emptyBox = (message: string, actionLabel: string, page: ShellPage): JSX.Element => (
    <div class="crm-shell-empty" role="status">
      <p>{message}</p>
      <Button variant="outline" size="lg" onClick={() => go(page)}>
        {actionLabel}
      </Button>
    </div>
  );

  const dashboard = (): JSX.Element => (
    <div class="crm-shell-page">
      <div class="crm-shell-grid2">
        <section>
          <h3>{text().connectedAccounts}</h3>
          <div class="crm-shell-card crm-shell-accounts">
            <svg
              class="crm-shell-ring"
              viewBox="0 0 100 100"
              role="img"
              aria-label={`${connectedCount()}/${accounts().length}`}
            >
              <circle cx="50" cy="50" r="40" class="crm-shell-ring-track" />
              <circle cx="50" cy="50" r="40" class="crm-shell-ring-value" stroke-dasharray={ringDash()} />
              <text x="50" y="56" text-anchor="middle">
                {connectedCount()}/{accounts().length}
              </text>
            </svg>
            <div class="crm-shell-account-list">
              <For each={accounts()} keyed={(a) => a.name}>
                {(account) => (
                  <p>
                    <strong>{account().name}</strong>
                    <span>{account().status}</span>
                  </p>
                )}
              </For>
              <Show when={!accounts()[0]?.connected}>
                <Button variant="outline" size="lg" onClick={() => go("setting")}>
                  {text().connectWhatsapp}
                </Button>
              </Show>
            </div>
          </div>
        </section>
        <section>
          <h3>{text().inboxList}</h3>
          <div class="crm-shell-card">
            <For each={[...STAGES]} keyed={(s) => s}>
              {(stage) => bar(text().stageLabel[stage()] ?? stage(), inboxByStage(stage()), inboxMax(), stage())}
            </For>
            <Show when={drafts().length === 0}>{emptyBox(text().emptyInbox, text().goCampaign, "campaign")}</Show>
            <Show when={drafts().length > 0}>
              <ul class="crm-shell-list">
                <For each={drafts().slice(0, 5)} keyed={(d) => d.id}>
                  {(draft) => (
                    <li>
                      <Button
                        type="button"
                        variant="outline"
                        size="lg"
                        class="crm-shell-row-button"
                        onClick={() => void openLead(draft().leadId)}
                      >
                        <span>{draft().leadName}</span>
                        <span>{draft().queued ? text().queued : text().draftWaiting}</span>
                      </Button>
                    </li>
                  )}
                </For>
              </ul>
            </Show>
          </div>
        </section>
      </div>
      <section>
        <h3>{text().projects}</h3>
        <div class="crm-shell-card">
          <Show when={campaigns().length > 0} fallback={emptyBox(text().emptyProjects, text().goCampaign, "campaign")}>
            <div class="crm-shell-projects">
              <For each={campaigns()} keyed={(c) => c.id}>
                {(campaign) => (
                  <div class="crm-shell-project">
                    <strong>{campaign().name}</strong>
                    <div class="crm-shell-stack" aria-hidden="true">
                      <span data-stage="cold" style={{ height: `${(campaign().cold / projectMax()) * 100}%` }} />
                      <span data-stage="warm" style={{ height: `${(campaign().warm / projectMax()) * 100}%` }} />
                      <span data-stage="hot" style={{ height: `${(campaign().hot / projectMax()) * 100}%` }} />
                    </div>
                    <p>
                      {text().stageLabel.cold} {campaign().cold} · {text().stageLabel.warm} {campaign().warm} ·{" "}
                      {text().stageLabel.hot} {campaign().hot}
                    </p>
                  </div>
                )}
              </For>
            </div>
          </Show>
        </div>
      </section>
      <section>
        <h3>{text().databaseByProject}</h3>
        <div class="crm-shell-card">
          <Show when={segments().length > 0} fallback={emptyBox(text().emptyDatabases, text().goDatabase, "database")}>
            <For each={segments()} keyed={(s) => s.id}>
              {(segment) => (
                <>
                  {bar(
                    `${segment().name}${
                      campaigns().filter((c) => c.segmentName === segment().name).length > 0
                        ? ` · ${campaigns()
                            .filter((c) => c.segmentName === segment().name)
                            .map((c) => c.name)
                            .join(", ")}`
                        : ""
                    }`,
                    segment().leadCount,
                    segmentMax(),
                    "cold",
                  )}
                </>
              )}
            </For>
          </Show>
        </div>
      </section>
    </div>
  );

  const database = (): JSX.Element => (
    <div class="crm-shell-split">
      {contextPanel(
        text().scrapeData,
        <>
          {selectField(
            text().sourceChannel,
            state.scrapeSource,
            SOURCES.map((s) => ({ value: s, label: text().sourceLabel[s] ?? s })),
            (v) =>
              setState((s) => {
                s.scrapeSource = v;
              }),
          )}
          <Field label={text().groupChannel}>
            <Input
              size="lg"
              value={state.groupChannel}
              onValueChange={(v) =>
                setState((s) => {
                  s.groupChannel = v;
                })
              }
            />
          </Field>
          <Field label={text().scrapeCommand} description={text().localNote}>
            <Textarea
              value={state.scrapeCommand}
              onValueChange={(v) => {
                setState((s) => {
                  s.scrapeCommand = v;
                });
                saveNote("scrape", v);
              }}
            />
          </Field>
          <p class="crm-shell-note">{text().scrapeNote}</p>
          <Button size="lg" class="crm-shell-primary" onClick={() => void runScrape()}>
            {text().scrape}
          </Button>
        </>,
      )}
      <div class="crm-shell-area">{props.databaseArea}</div>
    </div>
  );

  const campaign = (): JSX.Element => (
    <div class="crm-shell-split">
      {contextPanel(
        text().campaign,
        <>
          {selectField(
            text().campaignName,
            project()?.id ?? ALL,
            campaigns().length > 0
              ? campaigns().map((c) => ({ value: c.id, label: c.name }))
              : [{ value: ALL, label: text().emptyProjects }],
            (v) =>
              setState((s) => {
                s.projectId = v === ALL ? "" : v;
              }),
          )}
          <Field label={text().channelName}>
            <Input size="lg" value={project() ? text().channelLabel(project()?.channel ?? "") : ""} disabled />
          </Field>
          <Field label={text().campaignCommand} description={text().localNote}>
            <Textarea
              value={state.campaignCommand}
              onValueChange={(v) => {
                setState((s) => {
                  s.campaignCommand = v;
                });
                saveNote("campaign", v);
              }}
            />
          </Field>
          <Field label={text().attachMedia}>
            <Input size="lg" value={text().notConnectedBackend} disabled />
          </Field>
          <Field label={text().link}>
            <Input size="lg" value={text().notConnectedBackend} disabled />
          </Field>
          <p class="crm-shell-note">{text().mediaLinkNote}</p>
          <p class="crm-shell-note">{text().runNote}</p>
          <Button size="lg" class="crm-shell-primary" disabled={!project()} onClick={() => void runCampaign()}>
            {text().runCampaign}
          </Button>
        </>,
      )}
      <div class="crm-shell-area">
        {props.campaignArea}
        <section>
          <h3>{text().batchResults}</h3>
          <div class="crm-shell-card">
            <Show
              when={(state.batches?.batches.length ?? 0) > 0}
              fallback={<p class="crm-shell-note">{text().emptyBatches}</p>}
            >
              <ul class="crm-shell-list">
                <For each={state.batches?.batches ?? []} keyed={(b) => `${b.campaignId}-${b.batchNo}`}>
                  {(batch) => (
                    <li>
                      <span>
                        {batch().campaignName} · #{batch().batchNo}
                      </span>
                      <span>{text().batchStateLabel[batch().state] ?? batch().state}</span>
                    </li>
                  )}
                </For>
              </ul>
            </Show>
            <div class="crm-shell-actions">
              <Button variant="outline" size="lg" disabled={!project()} onClick={() => void approveFirst()}>
                {text().approveFirstBatch}
              </Button>
              <Button variant="outline" size="lg" disabled={!project()} onClick={() => void toggleKill()}>
                {killCampaign()?.killSwitch ? text().killOff : text().killOn}
              </Button>
            </div>
            <p class="crm-shell-note">
              {text().killSwitch}: {killCampaign()?.killSwitch ? text().killOn : text().killOff}
            </p>
          </div>
        </section>
      </div>
    </div>
  );

  const chat = (): JSX.Element => (
    <div class="crm-shell-split">
      {contextPanel(
        text().inbox,
        <>
          {selectField(
            text().campaignName,
            state.chatCampaign || ALL,
            [{ value: ALL, label: text().allCampaigns }, ...campaigns().map((c) => ({ value: c.id, label: c.name }))],
            (v) =>
              setState((s) => {
                s.chatCampaign = v === ALL ? "" : v;
              }),
          )}
          {selectField(
            text().funnelStatus,
            state.chatStage,
            [
              { value: "all", label: text().stageLabel.all ?? "all" },
              ...STAGES.map((s): { value: string; label: string } => ({ value: s, label: text().stageLabel[s] ?? s })),
            ],
            (v) =>
              setState((s) => {
                s.chatStage = v;
              }),
          )}
          <h4>{text().inboxPerFunnel}</h4>
          <For each={[...STAGES]} keyed={(s) => s}>
            {(stage) => bar(text().stageLabel[stage()] ?? stage(), inboxByStage(stage()), inboxMax(), stage())}
          </For>
          <h4>{text().inbox}</h4>
          <Show when={chatDrafts().length > 0} fallback={<p class="crm-shell-note">{text().emptyInbox}</p>}>
            <ul class="crm-shell-list">
              <For each={chatDrafts()} keyed={(d) => d.id}>
                {(draft) => (
                  <li>
                    <Button
                      type="button"
                      variant="outline"
                      size="lg"
                      class="crm-shell-row-button"
                      onClick={() => void openLead(draft().leadId)}
                    >
                      <span>{draft().leadName}</span>
                      <span>{text().stageLabel[draft().stage ?? "invalid"] ?? ""}</span>
                    </Button>
                  </li>
                )}
              </For>
            </ul>
          </Show>
        </>,
      )}
      <div class="crm-shell-area">
        <Show
          when={state.lead?.lead}
          fallback={
            <div class="crm-shell-card">
              <p class="crm-shell-note">{text().chatEmpty}</p>
            </div>
          }
        >
          {(lead) => (
            <div class="crm-shell-card">
              <h3>{lead().name}</h3>
              <p class="crm-shell-note">
                {lead().phone ?? ""} · {text().stageLabel[lead().stage ?? "none"] ?? ""} · {lead().campaignName ?? ""}
              </p>
              <Show when={lead().messages.length > 0} fallback={<p class="crm-shell-note">{text().noMessages}</p>}>
                <For each={[...lead().messages].reverse()} keyed={(m) => m.id}>
                  {(message) => (
                    <div class="crm-shell-message" data-direction={message().direction}>
                      <p class="crm-shell-note">
                        {text().directionLabel(message().direction)} · {text().channelLabel(message().channel)} ·{" "}
                        {text().messageStatusLabel(message().status)} · {fmt(message().at)}
                      </p>
                      <p>{message().body}</p>
                    </div>
                  )}
                </For>
              </Show>
              <Show when={draftForLead()}>
                {(draft) => (
                  <div class="crm-shell-message" data-direction="keluar">
                    <p class="crm-shell-note">{draft().queued ? text().queued : text().draftWaiting}</p>
                    <p>{draft().body}</p>
                  </div>
                )}
              </Show>
              <p class="crm-shell-note">{text().guardrailNote}</p>
              <div class="crm-shell-actions">
                <Button
                  size="lg"
                  disabled={!draftForLead() || draftForLead()?.queued}
                  onClick={() => void actDraft(true)}
                >
                  {text().approveDraft}
                </Button>
                <Button
                  variant="outline"
                  size="lg"
                  disabled={!draftForLead() || draftForLead()?.queued}
                  onClick={() => void actDraft(false)}
                >
                  {text().rejectDraft}
                </Button>
              </div>
            </div>
          )}
        </Show>
      </div>
    </div>
  );

  const railButton = (page: ShellPage, label: string): JSX.Element => (
    <Button
      type="button"
      size="lg"
      variant={state.page === page ? "default" : "outline"}
      class="crm-shell-rail-button"
      aria-pressed={state.page === page ? "true" : "false"}
      onClick={() => go(page)}
    >
      {label}
    </Button>
  );

  return (
    <section class="crm-shell" aria-label={text().title}>
      <header class="crm-shell-header">
        <h2 class="crm-shell-title">{text().title}</h2>
        <Button variant="outline" size="lg" disabled={state.busy} onClick={() => void load()}>
          {text().refresh}
        </Button>
      </header>
      {props.activation}
      <Show when={state.message}>
        <p class="crm-shell-message-line" role="status">
          {state.message}
        </p>
      </Show>
      <Show when={!overview() && state.busy}>
        <p class="crm-shell-note">{text().loading}</p>
      </Show>
      <Show when={overview()?.state === "inactive"}>
        <p class="crm-shell-note" role="status">
          {text().inactive}
        </p>
      </Show>
      <Show when={overview()?.state === "failed"}>
        <p class="crm-shell-note" role="alert">
          {text().failed}
        </p>
      </Show>
      <div class="crm-shell-body">
        <nav class="crm-shell-rail" aria-label={text().railLabel}>
          {railButton("dashboard", text().dashboard)}
          {railButton("database", text().database)}
          {railButton("campaign", text().campaign)}
          {railButton("chat", text().chat)}
          <span class="crm-shell-rail-spacer" />
          {railButton("setting", text().setting)}
        </nav>
        <div class="crm-shell-content">
          <Show when={state.page === "dashboard"}>{dashboard()}</Show>
          <Show when={state.page === "database"}>{database()}</Show>
          <Show when={state.page === "campaign"}>{campaign()}</Show>
          <Show when={state.page === "chat"}>{chat()}</Show>
          <Show when={state.page === "setting"}>
            <div class="crm-shell-page">{props.settingArea}</div>
          </Show>
        </div>
      </div>
    </section>
  );
}
