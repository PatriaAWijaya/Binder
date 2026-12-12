import type { SettingsPageBack, SettingsPagePlacement } from "@openbot/ui/features/settings/SettingsDialogShell";
import { createEffect, createMemo, createSignal, untrack } from "solid-js";
import { createSimpleContext } from "../../simple-context";
import { hasUserCompany } from "../company/company-predicates";
import { useServerSettings } from "../servers/server-settings";
import { useServers } from "../servers/servers-context";
import { useSettings } from "../settings/settings-context";
import { useUsage } from "../usage/usage-context";

/** The pages of the window rail. Each one fills the card below the top row. */
export type WindowPage =
  | "agents"
  | "tasks"
  | "schedule"
  | "workflows"
  | "org-structure"
  | "usage"
  | "library"
  | "crm"
  | "marketplace"
  | "companies"
  | "dashboard"
  | "approvals"
  | "company-settings"
  | "settings"
  | "server-settings"
  | "pricing";

/** The tabs of the Company Settings page (Q16, Tahap 2, Perintah 9). */
type CompanySettingsTab = "members" | "invites" | "general";

/**
 * How a page sits in the window. The tasks page shows in the middle pane, as the agents do, with the
 * agent list beside it. A settings page starts below the top row. The title of a schedule, workflows
 * or usage page goes in the top row after the buttons of the frame, as does the title of the pricing page.
 */
export type WindowPageKind = "agents" | "settings" | "titled";

export function windowPageKind(page: WindowPage): WindowPageKind {
  if (page === "settings" || page === "server-settings") return "settings";
  return page === "agents" || page === "tasks" ? "agents" : "titled";
}

/**
 * The pricing page of the add-server flow, as a page of the window. The flow owns the page and its state; the
 * window gives it the place in the card and tells it to leave when the user opens another page.
 */
export interface PricingPagePlacement {
  /** The element in the card that the page shows in, or nothing until the card is on screen. */
  mount: () => HTMLElement | undefined;
  /** Shows the page. The window calls `leave` when the user opens another page. */
  open: (leave: () => void) => void;
  close: () => void;
}

/** The settings pages: the settings of the user, or the settings of one server. */
export type SettingsKind = "personal" | "server";

/**
 * The page of the desktop window, from the state that already opens each page: the settings flags,
 * the Marketplace flag and the host pane of `usage-context`. Every opener keeps its call, and this provider joins them.
 *
 * The user settings and the server settings are two pages. An opener of one closes the other. When
 * the user selects another server, the server settings page follows it.
 *
 * It sits above `ServerScopeBoundary`: the boundary rebuilds everything below it on a server switch,
 * so only a provider above it can see the switch.
 */
const context = createSimpleContext({
  name: "WindowPageProvider",
  init: () => {
    const settings = useSettings();
    const serverSettings = useServerSettings();
    const usage = useUsage();
    const { activeServerId, servers, setCreateLocalServerOpen } = useServers();
    /** The elements of the settings page that the settings panel shows in. The page sets them. */
    const [settingsMounts, setSettingsMounts] = createSignal<SettingsPagePlacement | undefined>();
    /** The search of the server settings page. The server settings show only the sections that match it. */
    const [serverSettingsQuery, setServerSettingsQuery] = createSignal("");
    /** Each Enter in the server settings search adds one. The server settings then open the first match. */
    const [openFirstServerSectionRequest, setOpenFirstServerSectionRequest] = createSignal(0);

    /** Set while the pricing page shows: it closes the add-server flow. */
    const [pricingLeave, setPricingLeave] = createSignal<(() => void) | null>(null);
    const [pricingMount, setPricingMount] = createSignal<HTMLElement | undefined>();
    /** True while the Companies page shows. The server settings page covers it while a rename opens. */
    const [companiesOpen, setCompaniesOpen] = createSignal(false);
    /**
     * True while the company dashboard shows (B7, D18). The rail Company button opens it. The
     * dashboard is the first page at every login (Q1-(d)/(e), Tahap 1), so it starts open.
     */
    const [dashboardOpen, setDashboardOpen] = createSignal(true);
    /** True while the Approvals stub page shows (Tahap 1, Perintah 6). The full page is Tahap 2 (6B). */
    const [approvalsOpen, setApprovalsOpen] = createSignal(false);
    /**
     * The Company Settings page (Q16, Tahap 2, Perintah 9): the company it shows, its tab,
     * and where its Back button returns — the dashboard, or the Companies page when a
     * rename there opened it. Null while the page is closed.
     */
    const [companySettings, setCompanySettings] = createSignal<{
      serverId: string;
      tab: CompanySettingsTab;
      returnTo: "dashboard" | "companies";
    } | null>(null);
    /** Closes the Company Settings page. The openers below call it with the page they open. */
    function closeCompanySettings(): void {
      setCompanySettings(null);
    }
    /**
     * True while the agents page was entered from the Agents Enabled card of the dashboard
     * (Q8, Tahap 2, Perintah 3): the agent list opens with no agent auto-selected, and the
     * right area shows its neutral empty state. Any other entry (the rail, a sidebar pick,
     * a search result) clears it, so the last selection returns as before.
     */
    const [agentsNoAutoSelect, setAgentsNoAutoSelect] = createSignal(false);
    /** Set while the company setup wizard shows: the server it sets up, its name, its mode, and the page it returns to. */
    const [companySetup, setCompanySetup] = createSignal<{
      serverId: string;
      serverName: string;
      /** "setup" hires the first CEO; "replace" (B3, D13) hires the next one under the old contract. */
      mode?: "setup" | "replace";
      /** Where closing the wizard returns: the dashboard when the switch opened it, else the Companies page. */
      returnTo?: "dashboard" | "companies";
    } | null>(null);
    /** Closes the pricing page when another page opens. It covers the page below it, so that page stays as it was. */
    function leavePricing() {
      const leave = untrack(pricingLeave);
      if (!leave) return;
      setPricingLeave(null);
      setPricingMount(undefined);
      leave();
    }
    const pricing: PricingPagePlacement = {
      mount: pricingMount,
      open: (leave) => setPricingLeave(() => leave),
      close: () => {
        setPricingLeave(null);
        setPricingMount(undefined);
      },
    };

    /** The page below the pricing page. */
    const basePage = createMemo<WindowPage>(() => {
      if (serverSettings.serverSettingsOpen()) return "server-settings";
      if (settings.appSettingsOpen()) return "settings";
      if (settings.skillsMarketplaceOpen()) return "marketplace";
      if (companiesOpen()) return "companies";
      if (dashboardOpen()) return "dashboard";
      if (approvalsOpen()) return "approvals";
      if (companySettings()) return "company-settings";
      return usage.state.serverId ? usage.state.view : "agents";
    });
    const page = createMemo<WindowPage>(() => (pricingLeave() ? "pricing" : basePage()));

    // Any other page that opens closes the pricing page.
    createEffect(basePage, (_next, previous) => {
      if (previous !== undefined) leavePricing();
    });

    // Opening the user settings closes the server settings, the Marketplace, the Companies page
    // and the host pane.
    createEffect(settings.appSettingsOpenRequest, (request, previous) => {
      if (previous === undefined || request === previous) return;
      leavePricing();
      usage.dismissUsage();
      if (untrack(companiesOpen)) setCompaniesOpen(false);
      if (untrack(dashboardOpen)) setDashboardOpen(false);
      if (untrack(approvalsOpen)) setApprovalsOpen(false);
      closeCompanySettings();
      if (untrack(settings.skillsMarketplaceOpen)) settings.setSkillsMarketplaceOpen(false);
      if (untrack(serverSettings.serverSettingsOpen)) serverSettings.setServerSettingsOpen(false);
    });

    // Opening the server settings closes the user settings, the Marketplace and the host pane.
    createEffect(serverSettings.serverSettingsOpenRequest, (request, previous) => {
      if (previous === undefined || request === previous) return;
      leavePricing();
      usage.dismissUsage();
      if (untrack(settings.skillsMarketplaceOpen)) settings.setSkillsMarketplaceOpen(false);
      if (untrack(settings.appSettingsOpen)) settings.setAppSettingsOpen(false);
    });

    // An open host pane closes the settings pages, the Marketplace and the Companies page, so the
    // rail shows one page.
    createEffect(
      () => usage.state.serverId,
      (serverId) => {
        if (!serverId) return;
        if (untrack(companiesOpen)) setCompaniesOpen(false);
        if (untrack(dashboardOpen)) setDashboardOpen(false);
        if (untrack(approvalsOpen)) setApprovalsOpen(false);
        closeCompanySettings();
        if (untrack(settings.appSettingsOpen)) settings.setAppSettingsOpen(false);
        if (untrack(serverSettings.serverSettingsOpen)) serverSettings.setServerSettingsOpen(false);
        if (untrack(settings.skillsMarketplaceOpen)) settings.setSkillsMarketplaceOpen(false);
      },
    );

    // Opening the Marketplace closes the settings pages, the host pane and the Companies page.
    createEffect(settings.skillsMarketplaceOpen, (open) => {
      if (!open) return;
      usage.dismissUsage();
      if (untrack(companiesOpen)) setCompaniesOpen(false);
      if (untrack(dashboardOpen)) setDashboardOpen(false);
      if (untrack(approvalsOpen)) setApprovalsOpen(false);
      closeCompanySettings();
      if (untrack(settings.appSettingsOpen)) settings.setAppSettingsOpen(false);
      if (untrack(serverSettings.serverSettingsOpen)) serverSettings.setServerSettingsOpen(false);
    });

    // The server settings page follows the server that the user selects.
    createEffect(activeServerId, (serverId, previous) => {
      if (previous === undefined || serverId === previous || !serverId) return;
      // An effect calls this, and the opener reads the state of the server settings.
      if (untrack(serverSettings.serverSettingsOpen)) untrack(() => serverSettings.openServerSettings(serverId, null));
    });

    /** The way back from the open detail page of each settings page. */
    const [personalBack, setPersonalBack] = createSignal<SettingsPageBack | null>(null);
    const [serverBack, setServerBack] = createSignal<SettingsPageBack | null>(null);
    const [marketplaceBack, setMarketplaceBack] = createSignal<SettingsPageBack | null>(null);
    const placementFor = (kind: SettingsKind) =>
      createMemo<SettingsPagePlacement | undefined>(() => {
        const mounts = settingsMounts();
        if (!mounts || page() !== (kind === "personal" ? "settings" : "server-settings")) return undefined;
        return { ...mounts, onBack: (back) => (kind === "personal" ? setPersonalBack(back) : setServerBack(back)) };
      });
    const placements = { personal: placementFor("personal"), server: placementFor("server") };

    /** Where the panel of a settings page shows, or nothing while that page is not on screen. */
    function settingsPlacement(kind: SettingsKind): SettingsPagePlacement | undefined {
      return placements[kind]();
    }

    /** The way back from the detail page that shows, such as Providers › ChatGPT, or nothing. */
    function pageBack(): SettingsPageBack | null {
      if (page() === "settings") return personalBack();
      if (page() === "marketplace") return marketplaceBack();
      return page() === "server-settings" ? serverBack() : null;
    }

    return {
      page,
      /** Whether a page other than the agents covers the conversation. A message there is not seen. */
      conversationCovered: () => page() !== "agents",
      /** True while the agents page was entered from the Agents Enabled card (Q8): no auto-select. */
      agentsNoAutoSelect,
      /** Ends the no-auto-select entry, so the last selection returns (Q8). */
      clearAgentsNoAutoSelect: () => setAgentsNoAutoSelect(false),
      setSettingsMounts,
      settingsPlacement,
      serverSettingsQuery,
      setServerSettingsQuery: (query: string) => setServerSettingsQuery(query),
      openFirstServerSectionRequest,
      openFirstServerSection: () => setOpenFirstServerSectionRequest((request) => request + 1),
      pageBack,
      setMarketplaceBack: (back: SettingsPageBack | null) => setMarketplaceBack(back),
      pricing,
      setPricingMount: (element: HTMLElement | undefined) => setPricingMount(element),
      leavePricing,
      /** Shows the agents and closes the other pages. */
      showAgents(options?: { noAutoSelect?: boolean }) {
        leavePricing();
        setAgentsNoAutoSelect(options?.noAutoSelect === true);
        setCompaniesOpen(false);
        setDashboardOpen(false);
        setApprovalsOpen(false);
        closeCompanySettings();
        settings.setAppSettingsOpen(false);
        serverSettings.setServerSettingsOpen(false);
        settings.setSkillsMarketplaceOpen(false);
        usage.dismissUsage();
      },
      /**
       * Closes the server settings page and returns to the page below it: Companies when a rename
       * opened it there, else the agents workspace. It only closes the server settings, so the
       * page below stays as it was.
       */
      closeServerSettings() {
        serverSettings.setServerSettingsOpen(false);
      },
      /** Shows the Companies page and closes the other pages. A rename opens the server settings above it, and closing them returns here. */
      openCompanies() {
        leavePricing();
        settings.setAppSettingsOpen(false);
        serverSettings.setServerSettingsOpen(false);
        settings.setSkillsMarketplaceOpen(false);
        usage.dismissUsage();
        setDashboardOpen(false);
        setApprovalsOpen(false);
        closeCompanySettings();
        setCompaniesOpen(true);
      },
      /** Shows the dashboard of the active company and closes the other pages (B7, D18). */
      openDashboard() {
        leavePricing();
        settings.setAppSettingsOpen(false);
        serverSettings.setServerSettingsOpen(false);
        settings.setSkillsMarketplaceOpen(false);
        usage.dismissUsage();
        setCompaniesOpen(false);
        if (untrack(approvalsOpen)) setApprovalsOpen(false);
        closeCompanySettings();
        setDashboardOpen(true);
      },
      /**
       * The rail Company button (B7, D18; Tahap 1, Q1): the dashboard when the user made a
       * company, the name dialog that starts the company setup wizard when they did not
       * (Q1-(c)). The host alone is never a company (Q1-(b)), so `activeServerId()` alone
       * cannot answer this: it always names the host. The bodies repeat the openers below
       * on purpose: this is passed as a bare callback, so it must not rely on `this`.
       */
      openCompanyHome() {
        leavePricing();
        settings.setAppSettingsOpen(false);
        serverSettings.setServerSettingsOpen(false);
        settings.setSkillsMarketplaceOpen(false);
        usage.dismissUsage();
        if (hasUserCompany(servers())) {
          setCompaniesOpen(false);
          setDashboardOpen(true);
          setApprovalsOpen(false);
          closeCompanySettings();
        } else {
          setCreateLocalServerOpen(true);
        }
      },
      /** The company the setup wizard shows, or nothing while it is closed. */
      companySetup,
      /** Opens the setup wizard for a server. It is a dialog over the Companies page, or over the dashboard when the switch opened it. */
      openCompanySetup(
        serverId: string,
        serverName: string,
        mode?: "setup" | "replace",
        returnTo?: "dashboard" | "companies",
      ) {
        setCompanySetup({
          serverId,
          serverName,
          ...(mode ? { mode } : {}),
          ...(returnTo ? { returnTo } : {}),
        });
      },
      /** Closes the setup wizard. The caller returns to the page that opened it. */
      closeCompanySetup() {
        setCompanySetup(null);
      },
      /** Shows the Approvals stub page and closes the other pages (Tahap 1, Perintah 6). */
      openApprovals() {
        leavePricing();
        settings.setAppSettingsOpen(false);
        serverSettings.setServerSettingsOpen(false);
        settings.setSkillsMarketplaceOpen(false);
        usage.dismissUsage();
        setCompaniesOpen(false);
        setDashboardOpen(false);
        setApprovalsOpen(true);
        closeCompanySettings();
      },
      /** The Company Settings page (Q16, Tahap 2, Perintah 9), or nothing while it is closed. */
      companySettings,
      /**
       * Shows the Company Settings page of a company and closes the other pages. Without a
       * company it shows the active one. Its tabs are Members, Invites and General company
       * settings; the Members and General sections moved here from the server settings
       * (Q16-(a), Q16-(d)). Back returns to the Companies page when a rename there opened
       * it, else to the dashboard.
       */
      openCompanySettings(
        serverId?: string,
        tab: CompanySettingsTab = "members",
        returnTo: "dashboard" | "companies" = "dashboard",
      ) {
        const target = serverId ?? activeServerId();
        if (!target) return;
        leavePricing();
        settings.setAppSettingsOpen(false);
        serverSettings.setServerSettingsOpen(false);
        settings.setSkillsMarketplaceOpen(false);
        usage.dismissUsage();
        setCompaniesOpen(false);
        setDashboardOpen(false);
        setApprovalsOpen(false);
        setCompanySettings({ serverId: target, tab, returnTo });
      },
      /** Closes the Company Settings page. Back goes through `openDashboard`/`openCompanies` instead. */
      closeCompanySettings,
      /** Moves the Company Settings page to another tab. */
      setCompanySettingsTab(tab: CompanySettingsTab) {
        const current = untrack(companySettings);
        if (current) setCompanySettings({ ...current, tab });
      },
      openTasks(source: HTMLElement | null, taskId?: string) {
        leavePricing();
        setCompaniesOpen(false);
        setDashboardOpen(false);
        setApprovalsOpen(false);
        closeCompanySettings();
        const serverId = activeServerId();
        if (serverId) usage.openTasks(serverId, source, taskId);
      },
      openSchedule(source: HTMLElement | null) {
        leavePricing();
        setCompaniesOpen(false);
        setDashboardOpen(false);
        setApprovalsOpen(false);
        closeCompanySettings();
        const serverId = activeServerId();
        if (serverId) usage.openSchedule(serverId, source);
      },
      /** Opens the workflows page of the active server, or on `workflow` when it is given. */
      openWorkflows(source: HTMLElement | null, workflow?: { serverId: string; workflowId: string }) {
        leavePricing();
        setCompaniesOpen(false);
        setDashboardOpen(false);
        setApprovalsOpen(false);
        closeCompanySettings();
        const serverId = workflow?.serverId ?? activeServerId();
        if (serverId) usage.openWorkflows(serverId, source, workflow?.workflowId);
      },
      /**
       * Opens the organisation structure of the active company (O1), following `openWorkflows`
       * line by line. Without an active company it opens the Companies page instead, as the
       * rail Company button does. `node` selects one node there, such as the agent of a
       * tapped node on the company workflow.
       */
      openOrgStructure(source: HTMLElement | null, node?: { serverId: string; nodeId: string }) {
        leavePricing();
        setCompaniesOpen(false);
        setDashboardOpen(false);
        setApprovalsOpen(false);
        closeCompanySettings();
        const serverId = node?.serverId ?? activeServerId();
        if (serverId) {
          usage.openOrgStructure(serverId, source, node?.nodeId);
        } else {
          setDashboardOpen(false);
          setApprovalsOpen(false);
          closeCompanySettings();
          setCompaniesOpen(true);
        }
      },
      openUsage(source: HTMLElement | null) {
        leavePricing();
        setCompaniesOpen(false);
        setDashboardOpen(false);
        setApprovalsOpen(false);
        closeCompanySettings();
        const serverId = activeServerId();
        if (serverId) usage.openUsage(serverId, source);
      },
      openLibrary(source: HTMLElement | null) {
        leavePricing();
        setCompaniesOpen(false);
        setDashboardOpen(false);
        setApprovalsOpen(false);
        closeCompanySettings();
        const serverId = activeServerId();
        if (serverId) usage.openLibrary(serverId, source);
      },
      openCrm(source: HTMLElement | null, connectors = false) {
        leavePricing();
        setCompaniesOpen(false);
        setDashboardOpen(false);
        setApprovalsOpen(false);
        closeCompanySettings();
        const serverId = activeServerId();
        if (serverId) usage.openCrm(serverId, source, connectors);
      },
      openSettings(source: HTMLElement | null) {
        leavePricing();
        setCompaniesOpen(false);
        setDashboardOpen(false);
        setApprovalsOpen(false);
        closeCompanySettings();
        settings.openAppSettings(source);
      },
    };
  },
});

export const WindowPageProvider = context.provider;
export const useWindowPage = context.use;
