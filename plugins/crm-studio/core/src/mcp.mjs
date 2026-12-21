// Six CRM Studio MCP plugins served by the standalone daemon over loopback
// HTTP JSON-RPC: POST /mcp/{crm-scrape,crm-segment,crm-followup,
// crm-channels,crm-memory,crm-dashboard}. BINDER registers these for its
// agents only while the daemon answers and entitlement allows runtime.
// Every tool acts on the real runtime store. Approval of the first campaign
// batch and draft approval are UI-only and have no MCP tool. Stop Sending can
// be turned on here, never off.
//
// Risk tiers: read tools only look, write tools change local data, human
// tools send, approve, or spend. Human tools never complete from MCP: a
// send becomes a draft a person approves in Chat, paid runs and campaign
// starts after first-batch approval are refused with a plain reason.

const str = { type: "string" };
const num = { type: "number" };
const obj = (properties, required = []) => ({ type: "object", properties, required, additionalProperties: true });
// Database and Chat stay open while the Project plan is a draft.
// Only Campaign mass sending locks, enforced inside the runtime.

export const MCP_PLUGINS = Object.freeze({
  "crm-scrape": {
    description: "Scrape jobs, CSV import, lead database",
    tools: {
      scrape_start: {
        description:
          "Create a Maps/social scrape job. Maps natural query uses Places, Apify, or OpenStreetMap fallback; no fake results.",
        inputSchema: obj({ kind: str, query: str, city: str }),
        run: (runtime, args) => runtime.scrapeStart(args),
      },
      scrape_status: {
        description: "Scrape job status, one job or recent jobs.",
        inputSchema: obj({ jobId: str }),
        run: (runtime, args) => runtime.scrapeStatus(args.jobId ?? null),
      },
      import_csv: {
        description:
          "Import leads from CSV text (name,phone,email,city,category,address,website). Dedupes, invalid rows become Tidak valid.",
        inputSchema: obj({ csv: str }, ["csv"]),
        run: (runtime, args) => runtime.importCsv(String(args.csv ?? "")),
      },
      list_leads: {
        description:
          "List leads with R22 filters: stage (cold/warm/hot/tunda/blokir/tidak_valid), campaignId (handling campaign), search. Max 500.",
        inputSchema: obj({ stage: str, campaignId: str, search: str, limit: num }),
        run: (runtime, args) => runtime.listLeads(args),
      },
      export_leads: {
        description: "Export all leads as CSV text.",
        inputSchema: obj({}),
        run: (runtime) => ({ csv: runtime.exportCsv() }),
      },
      discovery_sources: {
        description:
          "Lead discovery sources Instagram X Google Maps Places web public and social, honest route status and credit usage.",
        inputSchema: obj({}),
        run: (runtime) => runtime.discoverySourcesView(),
      },
      discovery_estimate: {
        description: "Estimate discovery volume, calls, and internal credits before running.",
        inputSchema: obj({ sources: { type: "array", items: str }, volumeTarget: num }),
        run: (runtime, args) => runtime.discoveryEstimate(args),
      },
      discovery_run: {
        description:
          "Run official or manual lead discovery. Apify and force risk acknowledgement are UI-only, never accepted from MCP.",
        inputSchema: obj({
          sources: { type: "array", items: str },
          keyword: str,
          location: str,
          niche: str,
          volumeTarget: num,
          mode: str,
          url: str,
        }),
        run: (runtime, args) => {
          if (["apify", "force"].includes(args.mode)) throw new Error("discovery_risk_ack_ui_only");
          throw humanOnly("Discovery memakai kredit dan harus dijalankan manusia dari aplikasi sesudah melihat estimasi.");
        },
      },
      discovery_commit: {
        description: "Commit kept discovery candidates to database, segment, campaign draft approval, or export.",
        inputSchema: obj({ jobId: str, destination: str, segmentName: str, campaignName: str }, ["jobId"]),
        run: (runtime, args) => {
          if (args.destination === "campaign")
            throw humanOnly("Membuat dan menjalankan campaign dari discovery harus dilakukan manusia di aplikasi.");
          return runtime.discoveryCommit(args);
        },
      },
      capability_list: {
        description:
          "One capability catalog shared by UI, MCP, and CLI: website contacts, company team, store technographic, CSV enrichment, contact validation with per-found credits.",
        inputSchema: obj({}),
        run: (runtime) => runtime.capabilityCatalogView(),
      },
      capability_estimate: {
        description: "Estimate maximum internal credits for a capability job. Only found results use credits.",
        inputSchema: obj(
          { capabilityId: str, urls: { type: "array", items: str }, csv: str, leadIds: { type: "array", items: str } },
          ["capabilityId"],
        ),
        run: (runtime, args) => runtime.capabilityEstimate(args),
      },
      capability_run: {
        description:
          "Start an async capability job that can be left and resumed. Public websites only, robots respected, no personal email guessing.",
        inputSchema: obj(
          {
            capabilityId: str,
            urls: { type: "array", items: str },
            csv: str,
            leadIds: { type: "array", items: str },
            idempotencyKey: str,
          },
          ["capabilityId"],
        ),
        run: () =>
          Promise.reject(
            humanOnly("Pekerjaan berbayar kredit harus dimulai manusia dari aplikasi sesudah melihat estimasi."),
          ),
      },
      capability_job_status: {
        description: "Capability job center: one job with plain verdict and progress, or recent jobs.",
        inputSchema: obj({ jobId: str }),
        run: (runtime, args) =>
          args.jobId ? runtime.capabilityJobGet(args.jobId) : { jobs: runtime.capabilityJobList() },
      },
      capability_job_control: {
        description: "Cancel or resume a capability job. Resume never double charges found items.",
        inputSchema: obj({ jobId: str, action: str }, ["jobId", "action"]),
        run: (runtime, args) => {
          if (args.action === "resume")
            throw humanOnly("Melanjutkan pekerjaan berbayar kredit harus dilakukan manusia dari aplikasi.");
          return runtime.capabilityJobCancel(args.jobId);
        },
      },
      contact_revalidate: {
        description: "Revalidate lead contacts and stamp the check time. Validation is fresh for 30 days.",
        inputSchema: obj({ leadIds: { type: "array", items: str } }),
        run: (runtime, args) => runtime.contactRevalidate(args.leadIds ?? null),
      },
      scrape_validate: {
        description: "Revalidate lead phone/email; invalid leads move to Tidak valid.",
        inputSchema: obj({}),
        run: (runtime) => runtime.scrapeValidate(),
      },
    },
  },
  "crm-segment": {
    description: "Segmentation, tags, scoring",
    tools: {
      segment_leads: {
        description: "Create a segment by rule: stage, city, category, minScore 1-10.",
        inputSchema: obj({ name: str, stage: str, city: str, category: str, minScore: num }, ["name"]),
        run: (runtime, args) => runtime.segmentLeads(args),
      },
      save_leads_to_database: {
        description: "Save selected leads into a named database for a named program. Idempotent, duplicates skipped.",
        inputSchema: obj({ name: str, programName: str, leadIds: { type: "array", items: str } }, [
          "name",
          "programName",
          "leadIds",
        ]),
        run: (runtime, args) => runtime.saveLeadsToDatabase(args),
      },
      list_segments: {
        description: "List segments with member lead ids.",
        inputSchema: obj({}),
        run: (runtime) => ({ segments: runtime.listSegments() }),
      },
      tag_lead: {
        description: "Add a tag to a lead.",
        inputSchema: obj({ leadId: str, tag: str }, ["leadId", "tag"]),
        run: (runtime, args) => runtime.tagLead(args.leadId, args.tag),
      },
      score_lead: {
        description: "Transparent lead score 1-10: fit, contact, decaying activity, plain reasons and missing data.",
        inputSchema: obj({ leadId: str, targetCategory: str, targetCity: str }, ["leadId"]),
        run: (runtime, args) => runtime.scoreLead(args.leadId, args),
      },
      priority_queue: {
        description:
          "Reachable leads ranked by transparent score with plain verdict and reasons. Blocked leads excluded.",
        inputSchema: obj({ limit: num }),
        run: (runtime, args) => ({ queue: runtime.priorityQueue(args.limit ?? 50) }),
      },
      refresh_segments: {
        description: "Recompute scores and dynamic segment membership from current lead data.",
        inputSchema: obj({}),
        run: (runtime) => runtime.refreshSegments(),
      },
    },
  },
  "crm-followup": {
    description: "Follow-up drafts and funnel stages",
    tools: {
      draft_followup: {
        description: "Create a follow-up draft for a lead. Drafts need human approval in the UI before sending.",
        inputSchema: obj({ leadId: str, text: str }, ["leadId"]),
        run: (runtime, args) => runtime.draftFollowup(args.leadId, args.text ?? null),
      },
      list_drafts: {
        description: "List drafts, optionally by state (pending_approval/approved/discarded).",
        inputSchema: obj({ state: str }),
        run: (runtime, args) => ({ drafts: runtime.listDrafts(args.state ?? null) }),
      },
      advance_stage: {
        description: "Move a lead to a funnel stage: cold/warm/hot/tunda/blokir/tidak_valid.",
        inputSchema: obj({ leadId: str, stage: str }, ["leadId", "stage"]),
        run: (runtime, args) => runtime.advanceStage(args.leadId, args.stage),
      },
      list_tasks: {
        description: "Pending follow-up tasks from replies, sequence manual steps, and workflows, earliest due first.",
        inputSchema: obj({ state: str }),
        run: (runtime, args) => ({ tasks: runtime.listTasks(args.state ?? "pending") }),
      },
      complete_task: {
        description: "Complete a follow-up task. Completing a sequence task advances that enrollment. Idempotent.",
        inputSchema: obj({ taskId: str }, ["taskId"]),
        run: (runtime, args) => runtime.completeTask(args.taskId),
      },
      mark_closing: {
        description: "Mark a lead as closing for funnel analytics. Idempotent.",
        inputSchema: obj({ leadId: str }, ["leadId"]),
        run: (runtime, args) => runtime.markClosing(args.leadId),
      },
      summarize_thread: {
        description: "Summarize a lead conversation: counts, last inbound/outbound.",
        inputSchema: obj({ leadId: str }, ["leadId"]),
        run: (runtime, args) => runtime.summarizeThread(args.leadId),
      },
    },
  },
  "crm-channels": {
    description: "WhatsApp Telegram Google Instagram Facebook Threads LinkedIn TikTok channels with guardrails",
    tools: {
      channel_status: {
        description: "Honest channel status: connected, configured_unverified, or disconnected with reason.",
        inputSchema: obj({}),
        run: (runtime) => runtime.channelStatus(),
      },
      send_whatsapp: {
        description:
          "Draft a WhatsApp message for human approval in Chat. MCP never sends directly; a person approves the draft in the app.",
        inputSchema: obj({ leadId: str, text: str }, ["leadId", "text"]),
        run: (runtime, args) => holdSendAsDraft(runtime, "whatsapp", args),
      },
      send_telegram: {
        description: "Draft a Telegram message for human approval in Chat. MCP never sends directly.",
        inputSchema: obj({ leadId: str, text: str }, ["leadId", "text"]),
        run: (runtime, args) => holdSendAsDraft(runtime, "telegram", args),
      },
      send_messenger: {
        description: "Draft a Messenger message for human approval in Chat. MCP never sends directly.",
        inputSchema: obj({ leadId: str, text: str }, ["leadId", "text"]),
        run: (runtime, args) => holdSendAsDraft(runtime, "messenger", args),
      },
      social_status: {
        description:
          "Honest linking status and capabilities for Instagram Facebook Threads LinkedIn TikTok. No secrets.",
        inputSchema: obj({}),
        run: (runtime) =>
          Object.fromEntries(
            ["instagram", "facebook", "threads", "linkedin", "tiktok"].map((platform) => [
              platform,
              runtime.social.status(platform, runtime.channelAccount(platform, `${platform}-1`)?.id ?? `${platform}-1`),
            ]),
          ),
      },

      connected_accounts: {
        description:
          "Connected accounts for every channel with fresh status, package limit, directory capability, last sync counts. No secrets, masked account labels.",
        inputSchema: obj({}),
        run: (runtime, args, entitlement) => runtime.connectedAccounts(entitlement),
      },
      account_sync: {
        description:
          "Sync contacts, groups, and channels of one connected account. Read-only, sends nothing. Unsupported official directories return plain reasons.",
        inputSchema: obj({ channel: str, accountId: str }, ["channel", "accountId"]),
        run: (runtime, args, entitlement) => runtime.syncConnectedAccount(args.channel, args.accountId, entitlement),
      },
      account_directory: {
        description: "Masked searchable contacts, groups, or channels from the last sync of one connected account.",
        inputSchema: obj({ channel: str, accountId: str, kind: str, query: str, limit: { type: "number" } }, [
          "channel",
          "accountId",
          "kind",
        ]),
        run: (runtime, args, entitlement) =>
          runtime.accountDirectoryView(
            args.channel,
            args.accountId,
            args.kind,
            { query: args.query ?? "", limit: args.limit ?? 200 },
            entitlement,
          ),
      },
      inbox: {
        description: "Chat inbox: funnel counts, threads, pending drafts.",
        inputSchema: obj({}),
        run: (runtime) => runtime.inbox(),
      },
    },
  },
  "crm-memory": {
    description: "Lead memory and reply log",
    tools: {
      log_reply: {
        description: "Log an inbound reply: thread update, Cold to Warm, opt-out words block the lead.",
        inputSchema: obj({ leadId: str, text: str, channel: str }, ["leadId", "text"]),
        run: (runtime, args) => runtime.logReply(args.leadId, args.text, args.channel ?? "whatsapp"),
      },
      get_lead_history: {
        description: "Full lead history: threads, memory, drafts, outbox.",
        inputSchema: obj({ leadId: str }, ["leadId"]),
        run: (runtime, args) => runtime.getLeadHistory(args.leadId),
      },
      remember: {
        description: "Store a memory note, optionally for a lead.",
        inputSchema: obj({ text: str, leadId: str }, ["text"]),
        run: (runtime, args) => runtime.remember(args.text, args.leadId ?? null),
      },
      recall: {
        description: "Recall memory notes by query and/or lead.",
        inputSchema: obj({ query: str, leadId: str }),
        run: (runtime, args) => ({ memory: runtime.recall(args.query ?? "", args.leadId ?? null) }),
      },
    },
  },
  "crm-dashboard": {
    description: "Dashboard, campaign control, Stop Sending",
    tools: {
      dashboard_stats: {
        description: "Funnel, totals, campaigns, Stop Sending, quiet hours, channels. Real data only.",
        inputSchema: obj({}),
        run: (runtime) => runtime.dashboard(),
      },
      create_campaign: {
        description:
          "Create a campaign from a segment or lead ids. First batch needs human UI approval before any send.",
        inputSchema: obj(
          {
            name: str,
            segmentId: str,
            channel: str,
            template: str,
            steps: { type: "array", items: { type: "object" } },
            autoSendApproved: { type: "boolean" },
          },
          ["name"],
        ),
        run: (runtime, args) => runtime.createCampaign({ ...args, autoSendApproved: false }),
      },
      start_campaign: {
        description:
          "Run a campaign: first batch becomes approval drafts; after UI approval the rest queues through guardrails.",
        inputSchema: obj({ campaignId: str }, ["campaignId"]),
        run: (runtime, args) => {
          const campaign = runtime.data.campaigns.find((item) => item.id === args.campaignId);
          if (campaign?.firstBatchApproved)
            throw humanOnly(
              "Batch pertama sudah disetujui. Menjalankan kirim massal berikutnya harus dilakukan manusia dari aplikasi.",
            );
          return runtime.runCampaign(args.campaignId);
        },
      },
      pause_campaign: {
        description: "Pause a campaign. Queued messages hold.",
        inputSchema: obj({ campaignId: str }, ["campaignId"]),
        run: (runtime, args) => runtime.setCampaignState(args.campaignId, "paused"),
      },
      stop_campaign: {
        description: "Stop a campaign and hold its queued messages.",
        inputSchema: obj({ campaignId: str }, ["campaignId"]),
        run: (runtime, args) => runtime.setCampaignState(args.campaignId, "stopped"),
      },
      campaign_stats: {
        description: "Campaign recipient/draft/queue/sent/failed/held counts.",
        inputSchema: obj({ campaignId: str }, ["campaignId"]),
        run: (runtime, args) => runtime.campaignStats(args.campaignId),
      },
      workflow_analytics: {
        description:
          "Sequence funnel per campaign and step: entered, sent, replied, interested, closing, stopped, held reasons, A/B verdict.",
        inputSchema: obj({ campaignId: str }),
        run: (runtime, args) => runtime.workflowAnalytics(args.campaignId ?? null),
      },
      create_workflow: {
        description:
          "Create trigger-action workflow: lead_created, reply_minat, score_gte, segment_enter to create_task, draft_followup, add_to_segment, or enroll_campaign (approved rule required).",
        inputSchema: obj(
          {
            name: str,
            trigger: str,
            action: str,
            threshold: num,
            segmentId: str,
            campaignId: str,
            taskTitle: str,
            template: str,
            approved: { type: "boolean" },
          },
          ["name", "trigger", "action"],
        ),
        run: (runtime, args) => {
          if (args.action === "enroll_campaign" && args.approved)
            throw humanOnly("Persetujuan aturan memasukkan lead otomatis hanya bisa diberikan manusia di aplikasi.");
          return runtime.createWorkflow({ ...args, approved: false });
        },
      },
      kill_switch_on: {
        description: "Turn Stop Sending on: all sends hold, running campaigns pause. Turning it off is UI-only.",
        inputSchema: obj({}),
        run: (runtime) => runtime.setKillSwitch(true, { viaUi: false }),
      },
    },
  },
});

function humanOnly(plainMessage) {
  return Object.assign(new Error("mcp_human_only"), { plainMessage });
}

async function holdSendAsDraft(runtime, channel, args) {
  const draft = await runtime.draftFollowup(args.leadId, args.text ?? "", channel);
  return {
    ok: false,
    held: true,
    reason: "human_approval_required",
    plainMessage: "Pesan ditahan sebagai draf. Setujui dan kirim dari menu Chat di aplikasi.",
    draftId: draft.id,
    channel,
  };
}

const READ_TOOLS = new Set([
  "scrape_status",
  "list_leads",
  "export_leads",
  "discovery_sources",
  "discovery_estimate",
  "capability_list",
  "capability_estimate",
  "capability_job_status",
  "list_segments",
  "score_lead",
  "priority_queue",
  "list_drafts",
  "list_tasks",
  "summarize_thread",
  "channel_status",
  "social_status",
  "connected_accounts",
  "account_directory",
  "inbox",
  "get_lead_history",
  "recall",
  "dashboard_stats",
  "campaign_stats",
  "workflow_analytics",
]);
const HUMAN_TOOLS = new Set([
  "send_whatsapp",
  "send_telegram",
  "send_messenger",
  "discovery_run",
  "capability_run",
  "capability_job_control",
  "start_campaign",
  "create_campaign",
  "create_workflow",
  "discovery_commit",
]);

export function mcpToolRisk(name) {
  if (HUMAN_TOOLS.has(name)) return "human";
  if (READ_TOOLS.has(name)) return "read";
  return "write";
}

export const MCP_PLUGIN_IDS = Object.freeze(Object.keys(MCP_PLUGINS));
export const MCP_TOOL_COUNTS = Object.freeze(
  Object.fromEntries(Object.entries(MCP_PLUGINS).map(([id, plugin]) => [id, Object.keys(plugin.tools).length])),
);

/**
 * Handle one MCP JSON-RPC message for a plugin. Returns { status, body }
 * where body null means 202 Accepted (notification).
 */
export async function handleMcp(pluginId, message, runtime, entitlement = null) {
  const plugin = MCP_PLUGINS[pluginId];
  if (!plugin)
    return {
      status: 404,
      body: { jsonrpc: "2.0", id: message?.id ?? null, error: { code: -32601, message: `unknown_plugin:${pluginId}` } },
    };
  const { id = null, method, params = {} } = message ?? {};
  const reply = (result) => ({ status: 200, body: { jsonrpc: "2.0", id, result } });
  const fail = (code, text) => ({ status: 200, body: { jsonrpc: "2.0", id, error: { code, message: text } } });
  if (method === "notifications/initialized" || method === "notifications/cancelled")
    return { status: 202, body: null };
  if (method === "initialize") {
    return reply({
      protocolVersion: params.protocolVersion ?? "2025-03-26",
      capabilities: { tools: {} },
      serverInfo: { name: pluginId, version: "0.2.0" },
    });
  }
  if (method === "ping") return reply({});
  if (method === "tools/list") {
    return reply({
      tools: Object.entries(plugin.tools).map(([name, tool]) => ({
        name,
        description: tool.description,
        inputSchema: tool.inputSchema,
        annotations: { risk: mcpToolRisk(name), requiresHuman: mcpToolRisk(name) === "human" },
      })),
    });
  }
  if (method === "tools/call") {
    const tool = plugin.tools[params.name];
    if (!tool) return fail(-32602, `unknown_tool:${params.name}`);
    try {
      const result = await tool.run(runtime, params.arguments ?? {}, entitlement);
      return reply({ content: [{ type: "text", text: JSON.stringify(result) }], isError: false });
    } catch (error) {
      return reply({
        content: [{ type: "text", text: String(error?.plainMessage ?? error?.message ?? error) }],
        isError: true,
      });
    }
  }
  return fail(-32601, `unknown_method:${method}`);
}
