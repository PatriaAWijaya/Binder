// The Studio surface inside the app: funnel summary, the lead table with
// stage and campaign filters, one lead detail, segments, campaigns, and
// follow up drafts. Text and the port come from props. The stylesheet
// loads from the app stylesheet cascade.
//
// Data shows only while CRM Studio is active. Inactive and failed states
// say so plainly and show no table, so old data never reads as live data.
// Status is a word beside a colour, never colour alone.

import { Button, Field, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@openbot/ui";
import type { JSX } from "@solidjs/web";
import { createStore, createUniqueId, For, onSettled, Show } from "solid-js";
import { CrmDraftActions, CrmLeadActions } from "./CrmStudioActions";
import type {
  CrmStudioLeadDetail,
  CrmStudioLeads,
  CrmStudioOverview,
  CrmStudioStage,
  CrmStudioStageFilter,
  CrmStudioText,
  StudioPort,
} from "./studio-port";

export type { CrmStudioText } from "./studio-port";

interface PanelProps {
  /** Which part of the surface to show. The full panel is the Setting Data tab. */
  view?: "full" | "database" | "campaigns";
  port: StudioPort;
  text: CrmStudioText;
  initialOverview?: CrmStudioOverview;
  initialLeads?: CrmStudioLeads;
  formatDateTime?: (iso: string) => string;
}

interface PanelState {
  overview: CrmStudioOverview | null;
  leads: CrmStudioLeads | null;
  detail: CrmStudioLeadDetail | null;
  detailId: string | null;
  detailBusy: boolean;
  busy: boolean;
  stage: CrmStudioStageFilter;
  campaign: string;
}

const funnelKeys = ["cold", "warm", "hot", "tunda", "blokir", "invalid", "total"] as const;
/** Select value for every campaign. An empty string reads as no selection. */
const ALL_CAMPAIGNS = "__all__";

const stageOptions: CrmStudioStageFilter[] = ["all", "cold", "warm", "hot", "tunda", "blokir", "invalid"];

const failedOverview: CrmStudioOverview = {
  state: "failed",
  funnel: { cold: 0, warm: 0, hot: 0, tunda: 0, blokir: 0, invalid: 0, total: 0 },
  segments: [],
  campaigns: [],
  drafts: [],
};
const failedLeads: CrmStudioLeads = { state: "failed", total: 0, leads: [] };

function parseStage(value: string): CrmStudioStageFilter {
  return stageOptions.find((option) => option === value) ?? "all";
}

export function CrmStudioPanel(props: PanelProps): JSX.Element {
  const titleId = createUniqueId();
  const [state, setState] = createStore<PanelState>({
    overview: props.initialOverview ?? null,
    leads: props.initialOverview ? (props.initialLeads ?? { state: "active", total: 0, leads: [] }) : null,
    detail: null,
    detailId: null,
    detailBusy: false,
    busy: !props.initialOverview,
    stage: "all",
    campaign: "",
  });

  let disposed = false;
  let seq = 0;
  let detailSeq = 0;

  const text = () => props.text;
  const view = () => props.view ?? "full";
  const fmt = (iso: string | null): string => {
    if (iso === null) return props.text.noValue;
    if (props.formatDateTime) return props.formatDateTime(iso);
    const date = new Date(iso);
    return Number.isNaN(date.getTime()) ? iso : date.toLocaleString();
  };
  const val = (value: string | null): string => value || props.text.noValue;
  const funnelLabel = (key: (typeof funnelKeys)[number]): string =>
    key === "total" ? props.text.totalLeads : props.text.stageLabel[key];

  const fetchOverview = async (): Promise<CrmStudioOverview> => {
    try {
      return await props.port.getOverview();
    } catch {
      return failedOverview;
    }
  };
  const fetchLeads = async (stage: CrmStudioStageFilter, campaign: string): Promise<CrmStudioLeads> => {
    try {
      return await props.port.getLeads({ stage, campaignId: campaign || null });
    } catch {
      return failedLeads;
    }
  };

  const loadAll = async (): Promise<void> => {
    const id = ++seq;
    detailSeq += 1;
    setState((s) => {
      s.busy = true;
      s.detail = null;
      s.detailId = null;
      s.detailBusy = false;
    });
    const [overview, leads] = await Promise.all([fetchOverview(), fetchLeads(state.stage, state.campaign)]);
    if (disposed || id !== seq) return;
    setState((s) => {
      s.overview = overview;
      s.leads = leads;
      s.busy = false;
    });
  };

  const loadLeads = async (
    stage: CrmStudioStageFilter = state.stage,
    campaign: string = state.campaign,
  ): Promise<void> => {
    const id = ++seq;
    const leads = await fetchLeads(stage, campaign);
    if (disposed || id !== seq) return;
    setState((s) => {
      s.leads = leads;
    });
  };

  const viewDetail = async (leadId: string): Promise<void> => {
    const id = ++detailSeq;
    setState((s) => {
      s.detailId = leadId;
      s.detail = null;
      s.detailBusy = true;
    });
    let detail: CrmStudioLeadDetail;
    try {
      detail = await props.port.getLead(leadId);
    } catch {
      detail = { state: "failed", lead: null };
    }
    if (disposed || id !== detailSeq) return;
    setState((s) => {
      s.detail = detail;
      s.detailBusy = false;
    });
  };

  const closeDetail = (): void => {
    detailSeq += 1;
    setState((s) => {
      s.detail = null;
      s.detailId = null;
      s.detailBusy = false;
    });
  };

  const refreshAfterAction = (): void => {
    const detailId = state.detailId;
    void (async () => {
      const [overview, leads] = await Promise.all([fetchOverview(), fetchLeads(state.stage, state.campaign)]);
      if (disposed) return;
      setState((s) => {
        s.overview = overview;
        s.leads = leads;
      });
      if (detailId) await viewDetail(detailId);
    })();
  };

  onSettled(() => {
    if (!props.initialOverview) void loadAll();
    else if (!props.initialLeads) void loadLeads();
    return () => {
      disposed = true;
    };
  });

  const stageCell = (stage: CrmStudioStage | null): JSX.Element => (
    <>
      <span class="crm-studio-dot" data-stage={stage ?? "none"} aria-hidden="true" />
      {text().stageLabel[stage ?? "none"]}
    </>
  );

  const row = (label: string, value: JSX.Element): JSX.Element => (
    <>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </>
  );

  const validity = (valid: boolean): JSX.Element => (
    <span class="crm-studio-valid" data-valid={valid ? "yes" : "no"}>
      {valid ? text().validPhone : text().invalidPhone}
    </span>
  );

  return (
    <section class="crm-studio" aria-labelledby={titleId}>
      <Show when={view() === "full"}>
        <div class="crm-studio-header">
          <div class="crm-studio-intro">
            <h2 id={titleId} class="crm-studio-title">
              {text().title}
            </h2>
            <p class="crm-studio-description">{text().description}</p>
          </div>
          <Button type="button" size="lg" disabled={state.busy} onClick={() => void loadAll()}>
            {text().refresh}
          </Button>
        </div>
      </Show>

      <Show when={!state.overview && state.busy}>
        <p class="crm-studio-empty">{text().loading}</p>
      </Show>

      <Show when={state.overview?.state === "inactive"}>
        <div class="crm-studio-status" data-state="inactive" role="status">
          <strong>{text().inactiveTitle}</strong>
          <p>{text().inactiveBody}</p>
        </div>
      </Show>

      <Show when={state.overview?.state === "failed"}>
        <div class="crm-studio-status" data-state="failed" role="alert">
          <strong>{text().failedTitle}</strong>
          <p>{text().failedBody}</p>
        </div>
      </Show>

      <Show when={state.overview?.state === "active" ? state.overview : null}>
        {(overview) => (
          <>
            <Show when={view() === "full"}>
              <section>
                <h3>{text().funnelHeading}</h3>
                <ul class="crm-studio-funnel">
                  <For each={[...funnelKeys]} keyed={(key) => key}>
                    {(key) => (
                      <li>
                        <span class="crm-studio-dot" data-stage={key()} aria-hidden="true" />
                        <span>{funnelLabel(key())}</span>
                        <span class="crm-studio-count">{overview().funnel[key()]}</span>
                      </li>
                    )}
                  </For>
                </ul>
              </section>
            </Show>

            <Show when={view() !== "campaigns"}>
              <section>
                <h3>{text().leadsHeading}</h3>
                <div class="crm-studio-filters">
                  <Field label={text().stageFilterLabel}>
                    <Select<string>
                      options={[...stageOptions]}
                      value={state.stage}
                      onChange={(value) => {
                        if (!value) return;
                        const next = parseStage(value);
                        setState((draft) => {
                          draft.stage = next;
                        });
                        void loadLeads(next, state.campaign);
                      }}
                      itemComponent={(item) => (
                        <SelectItem item={item.item}>{text().stageLabel[parseStage(item.item.rawValue)]}</SelectItem>
                      )}
                    >
                      <SelectTrigger aria-label={text().stageFilterLabel}>
                        <SelectValue<string>>
                          {(value) => text().stageLabel[parseStage(value.selectedOption() ?? "all")]}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent />
                    </Select>
                  </Field>
                  <Field label={text().campaignFilterLabel}>
                    <Select<string>
                      options={[ALL_CAMPAIGNS, ...overview().campaigns.map((campaign) => campaign.id)]}
                      value={state.campaign === "" ? ALL_CAMPAIGNS : state.campaign}
                      onChange={(value) => {
                        if (value === null || value === undefined) return;
                        const campaign = value === ALL_CAMPAIGNS ? "" : value;
                        setState((draft) => {
                          draft.campaign = campaign;
                        });
                        void loadLeads(state.stage, campaign);
                      }}
                      itemComponent={(item) => (
                        <SelectItem item={item.item}>
                          {item.item.rawValue === ALL_CAMPAIGNS
                            ? text().allCampaigns
                            : (overview().campaigns.find((campaign) => campaign.id === item.item.rawValue)?.name ??
                              text().allCampaigns)}
                        </SelectItem>
                      )}
                    >
                      <SelectTrigger aria-label={text().campaignFilterLabel}>
                        <SelectValue<string>>
                          {(value) =>
                            value.selectedOption() && value.selectedOption() !== ALL_CAMPAIGNS
                              ? (overview().campaigns.find((campaign) => campaign.id === value.selectedOption())
                                  ?.name ?? text().allCampaigns)
                              : text().allCampaigns
                          }
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent />
                    </Select>
                  </Field>
                </div>
                <Show when={state.leads}>
                  {(leads) => (
                    <>
                      <p class="crm-studio-meta">{text().leadCount(leads().leads.length, leads().total)}</p>
                      <Show
                        when={leads().leads.length > 0}
                        fallback={
                          overview().funnel.total === 0 ? (
                            <div class="crm-studio-empty" role="status">
                              <p>
                                <strong>{text().emptyAllLeads}</strong>
                              </p>
                              <p>{text().emptyAllLeadsAction}</p>
                            </div>
                          ) : (
                            <p class="crm-studio-empty">{text().emptyLeads}</p>
                          )
                        }
                      >
                        <div class="crm-studio-table-wrap">
                          <table>
                            <thead>
                              <tr>
                                <th>{text().column.name}</th>
                                <th>{text().column.stage}</th>
                                <th>{text().column.campaign}</th>
                                <th class="crm-studio-num">{text().column.score}</th>
                                <th>{text().column.phone}</th>
                                <th>{text().column.otherPhone}</th>
                                <th>{text().column.email}</th>
                                <th>{text().column.website}</th>
                                <th>{text().column.social}</th>
                                <th>{text().column.address}</th>
                                <th>{text().column.city}</th>
                                <th>{text().column.category}</th>
                                <th>{text().column.source}</th>
                                <th>{text().column.action}</th>
                              </tr>
                            </thead>
                            <tbody>
                              <For each={leads().leads} keyed={(lead) => lead.id}>
                                {(lead) => (
                                  <tr>
                                    <td class="crm-studio-wrap">{lead().name}</td>
                                    <td>{stageCell(lead().stage)}</td>
                                    <td>{val(lead().campaignName)}</td>
                                    <td class="crm-studio-num">{lead().score}</td>
                                    <td>
                                      {val(lead().phone)}
                                      {validity(lead().validPhone)}
                                    </td>
                                    <td>{val(lead().otherPhone)}</td>
                                    <td>{val(lead().email)}</td>
                                    <td>{val(lead().website)}</td>
                                    <td>{val(lead().social)}</td>
                                    <td class="crm-studio-wrap">{val(lead().address)}</td>
                                    <td>{val(lead().city)}</td>
                                    <td>{val(lead().category)}</td>
                                    <td>{lead().source}</td>
                                    <td>
                                      <Button variant="outline" onClick={() => void viewDetail(lead().id)}>
                                        {text().viewDetail}
                                      </Button>
                                    </td>
                                  </tr>
                                )}
                              </For>
                            </tbody>
                          </table>
                        </div>
                      </Show>
                    </>
                  )}
                </Show>
              </section>

              <Show when={state.detailId}>
                <section>
                  <h3>
                    {text().detailHeading}
                    <Show when={state.detail?.lead}>{(lead) => <> {lead().name}</>}</Show>
                  </h3>
                  <Show when={state.detailBusy}>
                    <p class="crm-studio-empty">{text().detailLoading}</p>
                  </Show>
                  <Show when={state.detail && !state.detail.lead}>
                    <p class="crm-studio-empty">{text().detailMissing}</p>
                  </Show>
                  <Show when={state.detail?.lead}>
                    {(lead) => (
                      <>
                        <dl class="crm-studio-detail">
                          {row(
                            text().field.phone,
                            <>
                              {val(lead().phone)}
                              {validity(lead().validPhone)}
                            </>,
                          )}
                          {row(text().field.otherPhone, val(lead().otherPhone))}
                          {row(text().field.email, val(lead().email))}
                          {row(text().field.website, val(lead().website))}
                          {row(text().field.social, val(lead().social))}
                          {row(text().field.address, val(lead().address))}
                          {row(text().field.city, val(lead().city))}
                          {row(text().field.category, val(lead().category))}
                          {row(text().field.source, lead().source)}
                          {row(text().field.stage, stageCell(lead().stage))}
                          {row(text().field.campaign, val(lead().campaignName))}
                          {row(text().field.score, lead().score)}
                          {row(text().field.reason, val(lead().reason))}
                          {row(text().field.cta, val(lead().cta))}
                          {row(text().field.conversationStep, lead().conversationStep)}
                          {row(
                            text().field.segments,
                            lead().segments.length > 0 ? lead().segments.join(", ") : text().noValue,
                          )}
                          {row(text().field.updatedAt, fmt(lead().updatedAt))}
                        </dl>
                        <CrmLeadActions
                          port={props.port}
                          text={text()}
                          lead={lead()}
                          segments={overview().segments}
                          onChanged={refreshAfterAction}
                        />
                        <h4>{text().messagesHeading}</h4>
                        <Show
                          when={lead().messages.length > 0}
                          fallback={<p class="crm-studio-empty">{text().noMessages}</p>}
                        >
                          <ul class="crm-studio-list">
                            <For each={lead().messages} keyed={(message) => message.id}>
                              {(message) => (
                                <li>
                                  <p class="crm-studio-meta">
                                    {text().directionLabel(message().direction)}
                                    {" · "}
                                    {text().channelLabel(message().channel)}
                                    {" · "}
                                    {text().messageStatusLabel(message().status)}
                                    {" · "}
                                    {fmt(message().at)}
                                  </p>
                                  <p class="crm-studio-body">{message().body}</p>
                                </li>
                              )}
                            </For>
                          </ul>
                        </Show>
                      </>
                    )}
                  </Show>
                  <Button variant="outline" onClick={closeDetail}>
                    {text().closeDetail}
                  </Button>
                </section>
              </Show>
            </Show>

            <Show when={view() === "full"}>
              <section>
                <h3>{text().segmentsHeading}</h3>
                <Show
                  when={overview().segments.length > 0}
                  fallback={<p class="crm-studio-empty">{text().emptySegments}</p>}
                >
                  <div class="crm-studio-table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>{text().segmentColumn.name}</th>
                          <th class="crm-studio-num">{text().segmentColumn.leads}</th>
                        </tr>
                      </thead>
                      <tbody>
                        <For each={overview().segments} keyed={(segment) => segment.id}>
                          {(segment) => (
                            <tr>
                              <td class="crm-studio-wrap">{segment().name}</td>
                              <td class="crm-studio-num">{segment().leadCount}</td>
                            </tr>
                          )}
                        </For>
                      </tbody>
                    </table>
                  </div>
                </Show>
              </section>
            </Show>

            <Show when={view() !== "database"}>
              <section>
                <h3>{text().campaignsHeading}</h3>
                <Show
                  when={overview().campaigns.length > 0}
                  fallback={<p class="crm-studio-empty">{text().emptyCampaigns}</p>}
                >
                  <div class="crm-studio-table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>{text().campaignColumn.name}</th>
                          <th>{text().campaignColumn.channel}</th>
                          <th>{text().campaignColumn.status}</th>
                          <th>{text().campaignColumn.segment}</th>
                          <th class="crm-studio-num">{text().campaignColumn.leads}</th>
                        </tr>
                      </thead>
                      <tbody>
                        <For each={overview().campaigns} keyed={(campaign) => campaign.id}>
                          {(campaign) => (
                            <tr>
                              <td class="crm-studio-wrap">{campaign().name}</td>
                              <td>{text().channelLabel(campaign().channel)}</td>
                              <td>{text().campaignStatusLabel(campaign().status)}</td>
                              <td>{val(campaign().segmentName)}</td>
                              <td class="crm-studio-num">{campaign().leadCount}</td>
                            </tr>
                          )}
                        </For>
                      </tbody>
                    </table>
                  </div>
                </Show>
              </section>
            </Show>

            <Show when={view() === "full"}>
              <section>
                <h3>{text().draftsHeading}</h3>
                <p class="crm-studio-meta">{text().queueNote}</p>
                <Show
                  when={overview().drafts.length > 0}
                  fallback={<p class="crm-studio-empty">{text().emptyDrafts}</p>}
                >
                  <ul class="crm-studio-list">
                    <For each={overview().drafts} keyed={(draft) => draft.id}>
                      {(draft) => (
                        <li>
                          <p class="crm-studio-meta">
                            <strong>{text().draftFor(draft().leadName)}</strong>
                            {" · "}
                            {val(draft().campaignName)}
                            {" · "}
                            {text().channelLabel(draft().channel)}
                            {" · "}
                            {fmt(draft().createdAt)}
                          </p>
                          <p class="crm-studio-body">{draft().body}</p>
                          <Show when={draft().queued}>
                            <p class="crm-studio-meta">{text().queuedLabel}</p>
                            <Show when={draft().queueNote}>{(note) => <p class="crm-studio-meta">{note()}</p>}</Show>
                          </Show>
                          <Show when={!draft().queued}>
                            <CrmDraftActions
                              port={props.port}
                              text={text()}
                              draft={draft()}
                              onChanged={refreshAfterAction}
                            />
                          </Show>
                        </li>
                      )}
                    </For>
                  </ul>
                </Show>
              </section>
            </Show>
          </>
        )}
      </Show>
    </section>
  );
}
