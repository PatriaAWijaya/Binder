import type { ServerConnectionState, ServerSummary, TeamRole } from "@openbot/contracts/ipc";
import type { AppTextKey } from "@openbot/i18n";
import { Button, Plus } from "@openbot/ui";
import { ServerMark, serverHostedSleep } from "@openbot/ui/features/servers/ServerRail";
import { PageHeader } from "@openbot/ui/features/window/PageHeader";
import { useText } from "@openbot/ui/text";
import { createMemo, createSignal, For, Show } from "solid-js";
import { desktopCompanyOrgPort } from "../servers/company-org-port";
import { useServerActions } from "../servers/server-actions";
import { serverRoleCanAdminister } from "../servers/server-capabilities";
import { useServers } from "../servers/servers-context";
import { createPageHeaderFrame } from "../window/page-header-frame";
import { useWindowPage } from "../window/window-page-context";
import { CompanyDeleteDialog } from "./CompanyDeleteDialog";
import { CompanyDetailDialog } from "./CompanyDetailDialog";
import { deriveCompanyPrefix, useCompany } from "./company-context";
import { isUserCompanyServer } from "./company-predicates";
import { useCompanySwitch } from "./company-switch";

const ROLE_LABELS = {
  owner: "server.role.owner",
  admin: "server.role.admin",
  member: "server.role.member",
} as const satisfies Record<TeamRole, AppTextKey>;

const CONNECTION_STATE_LABELS = {
  online: "server.state.online",
  connecting: "server.state.connecting",
  offline: "server.state.offline",
  error: "server.state.error",
  incompatible: "server.state.incompatible",
} as const satisfies Record<ServerConnectionState, AppTextKey>;

/**
 * The Companies page (D4): one card per server, where one server is one company. The card shows
 * the server logo, the server name as the company name, the derived display prefix (D6), the
 * access role of the user, and the connection state. The actions reuse what already exists:
 * select switches the server, rename opens Company Settings on General (the rename there saves
 * through `saveServerIdentity`), and leave or remove go through the server actions, with
 * the same confirmations as the server menu. Deleting the company is different: it opens the
 * D32 dialog (archive only, or deep clean permanently) and calls the company service, not the
 * server delete action. An archived company (D26) shows an Archived badge and a Restore button
 * for its owner, and stays on this page while it disappears from the sidebar switcher. No
 * budget, no agent or task statistics: there is no endpoint for them. Members, invites, join
 * requests and the org chart are tahap 2 and are not on this page.
 */
export function CompaniesPage() {
  const { t, errorMessage } = useText();
  const windowPage = useWindowPage();
  const {
    companies,
    createCompany,
    companyStatus,
    companyReadFailed,
    companyReadError,
    companyUnsupported,
    refreshCompanyStatuses,
    retryCompanyRead,
  } = useCompany();
  const companySwitch = useCompanySwitch();
  const { serversLoaded, localServerHidden, setLocalServerHidden } = useServers();
  const { callbacks, joinServer } = useServerActions();
  const headerFrame = createPageHeaderFrame();
  const [deleteTarget, setDeleteTarget] = createSignal<ServerSummary | null>(null);
  const [detailTarget, setDetailTarget] = createSignal<ServerSummary | null>(null);
  const [unarchiveError, setUnarchiveError] = createSignal<string | null>(null);
  const [unarchiveBusy, setUnarchiveBusy] = createSignal<string | null>(null);

  /**
   * The companies this page lists: every server with a company, including an archived one
   * (it stays here with its Restore button while it disappears from the switcher). A bare
   * host has no company — the id alone does not say so, so the capability negotiation
   * decides: a host that negotiated without `company-v1` is not listed. A server whose
   * read failed, or whose capabilities have not answered yet, stays listed with its
   * warning, because hiding it would look like a vanished company.
   */
  const listedCompanies = createMemo(() =>
    companies().filter((server) => isUserCompanyServer(server) && !companyUnsupported(server.id)),
  );

  /** Restores an archived company (D26). The failure, if any, is shown on the page. */
  async function unarchiveCompany(server: ServerSummary): Promise<void> {
    setUnarchiveError(null);
    setUnarchiveBusy(server.id);
    try {
      await desktopCompanyOrgPort(server.id).unarchive();
      refreshCompanyStatuses();
    } catch (caught) {
      setUnarchiveError(errorMessage(caught, t("company.page.unarchiveFailed")));
    } finally {
      setUnarchiveBusy(null);
    }
  }

  /**
   * Opens a company through the switch gate (B7, D18, section 15.5.3): the company reads
   * first, and a read that fails leaves the user on this page, where the card shows the
   * honest reason and a retry that really reconnects, instead of entering a company that
   * cannot be read ("Bintang Fajar", 15.5.5). A company whose setup is not complete opens
   * its wizard, which returns to the dashboard after Contract.
   */
  async function openCompany(server: ServerSummary): Promise<void> {
    await companySwitch.switchCompany(server);
  }

  /** The role word of a card, or the fallback while the server gives no role. */
  function roleLabel(role: TeamRole | null): string {
    return role ? t(ROLE_LABELS[role]) : t("company.page.roleUnknown");
  }

  /** The connection word of a card: the hosted sleep word replaces the state while it sleeps or wakes. */
  function statusLabel(server: Pick<ServerSummary, "hostedSleep" | "state">): string {
    const sleep = serverHostedSleep(server);
    if (sleep === "sleeping") return t("server.state.sleeping");
    if (sleep === "waking") return t("server.state.waking");
    return t(CONNECTION_STATE_LABELS[server.state]);
  }

  // The same gates as the server menu (`ServerActionItems`): the owner cannot leave, a hosted
  // server is deleted rather than removed, and a server on this computer is left through the
  // same confirmation, which deletes it in that case. Deleting the *company* is different: it
  // opens the D32 dialog (archive or deep clean) and is open to the owner of any server, local
  // or remote, because the company service, not the server action, answers it.
  const canLeave = (server: ServerSummary) =>
    Boolean(callbacks.onLeave) && server.kind === "remote" && server.role !== "owner";
  // No delete button while the company status is unknown (F5) is the old rule, and it hid
  // the button for good after one failed read. R1 drops it on purpose: the delete button
  // depends on the server record alone (the owner), never on whether a company read has
  // answered yet. A host with no company answers the delete with an honest failure in
  // the dialog, instead of the button hiding and leaving no way to delete at all.
  const canDeleteCompany = (server: ServerSummary) => server.role === "owner";
  const canRemove = (server: ServerSummary) =>
    Boolean(callbacks.onRemove) &&
    server.kind === "remote" &&
    server.role === "owner" &&
    Boolean(callbacks.canRemove?.(server.id));

  /**
   * The notice that the company on this computer hides, with the button that shows it again
   * (D36): the host hides by default, so a user who wonders where it went finds it here.
   */
  const hiddenHostNotice = () => (
    <p class="companies-hidden-host">
      {t("company.page.emptyHiddenHost")}{" "}
      <Button type="button" size="sm" variant="ghost" onClick={() => setLocalServerHidden(false)}>
        {t("company.page.showHiddenHost")}
      </Button>
    </p>
  );

  return (
    <section class="companies-page" aria-label={t("company.page.title")}>
      <PageHeader title={t("company.page.title")} onBack={() => windowPage.showAgents()} frame={headerFrame()}>
        <Button type="button" size="sm" onClick={() => createCompany()}>
          <Plus aria-hidden="true" />
          {t("company.page.newCompany")}
        </Button>
        <Show when={joinServer !== undefined}>
          <Button type="button" size="sm" variant="ghost" onClick={() => joinServer?.()}>
            {t("company.page.joinCompany")}
          </Button>
        </Show>
      </PageHeader>
      <p class="companies-description">{t("company.page.description")}</p>
      <Show when={localServerHidden() && companies().length > 0}>{hiddenHostNotice()}</Show>
      <Show when={unarchiveError()}>
        {(message) => (
          <p class="companies-error" role="alert">
            {message()}
          </p>
        )}
      </Show>
      <Show when={serversLoaded()} fallback={<p class="companies-empty">{t("common.loading")}</p>}>
        <Show
          when={listedCompanies().length > 0}
          fallback={
            <Show when={localServerHidden()} fallback={<p class="companies-empty">{t("company.page.empty")}</p>}>
              {hiddenHostNotice()}
            </Show>
          }
        >
          <ul class="companies-grid">
            <For each={listedCompanies()} keyed={(server) => server.id}>
              {(server) => (
                <li>
                  {/* The whole safe area of the card opens the company detail, including the
                      Current company. Buttons inside the card keep their own action and do
                      not open the detail. The identity header is the keyboard target. */}
                  <article
                    class="company-card company-card-open"
                    data-current={server().active ? "" : undefined}
                    {...{
                      role: "button" as const,
                      tabIndex: 0,
                      "aria-label": t("company.page.openDetail", { name: server().name }),
                      onClick: (event: MouseEvent) => {
                        if (
                          event.target instanceof HTMLElement &&
                          event.target.closest("button, a, input, textarea, select")
                        )
                          return;
                        setDetailTarget(server());
                      },
                      onKeyDown: (event: KeyboardEvent) => {
                        if (event.key !== "Enter" && event.key !== " ") return;
                        if (
                          event.target instanceof HTMLElement &&
                          event.target.closest("button, a, input, textarea, select")
                        )
                          return;
                        event.preventDefault();
                        setDetailTarget(server());
                      },
                    }}
                  >
                    <header class="company-card-identity">
                      <ServerMark server={server()} />
                      <div class="company-card-names">
                        <h2 class="company-card-name" dir="auto">
                          {server().name}
                        </h2>
                        <p class="company-card-meta">
                          <span class="company-card-prefix">{deriveCompanyPrefix(server().name)}</span>
                          <span>{roleLabel(server().role)}</span>
                          <span>{statusLabel(server())}</span>
                        </p>
                      </div>
                      <Show when={server().active}>
                        <span class="company-card-current">{t("company.page.current")}</span>
                      </Show>
                      <Show when={companyStatus(server().id) === "archived"}>
                        <span class="company-card-archived">{t("company.page.archived")}</span>
                      </Show>
                      <Show when={companyUnsupported(server().id)}>
                        <span class="company-card-unsupported">{t("company.page.unsupported")}</span>
                      </Show>
                    </header>
                    <div class="company-card-actions">
                      <Show when={!server().active}>
                        <Button type="button" size="sm" onClick={() => void openCompany(server())}>
                          {t("company.page.select")}
                        </Button>
                      </Show>
                      <Show when={serverRoleCanAdminister(server())}>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => windowPage.openCompanySettings(server().id, "general", "companies")}
                        >
                          {t("company.page.rename")}
                        </Button>
                      </Show>
                      <Show when={canLeave(server())}>
                        <Button
                          type="button"
                          size="sm"
                          variant="destructive-ghost"
                          onClick={(event) => callbacks.onLeave?.(server().id, event.currentTarget)}
                        >
                          {t("company.page.leave")}
                        </Button>
                      </Show>
                      <Show when={canRemove(server())}>
                        <Button
                          type="button"
                          size="sm"
                          variant="destructive-ghost"
                          onClick={(event) => callbacks.onRemove?.(server().id, event.currentTarget)}
                        >
                          {t("company.page.remove")}
                        </Button>
                      </Show>
                      <Show when={companyStatus(server().id) === "archived" && server().role === "owner"}>
                        <Button
                          type="button"
                          size="sm"
                          disabled={unarchiveBusy() === server().id}
                          onClick={() => void unarchiveCompany(server())}
                        >
                          {t("company.page.unarchive")}
                        </Button>
                      </Show>
                      <Show when={companyReadFailed(server().id) && companyStatus(server().id) === undefined}>
                        <span class="company-card-read-failed">{t("company.page.readFailed")}</span>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => void retryCompanyRead(server().id)}
                        >
                          {t("common.retry")}
                        </Button>
                        <Show when={companyReadError(server().id)}>
                          {(message) => <p class="company-card-read-reason">{message()}</p>}
                        </Show>
                      </Show>
                      <Show when={canDeleteCompany(server())}>
                        <Button
                          type="button"
                          size="sm"
                          variant="destructive-ghost"
                          onClick={() => setDeleteTarget(server())}
                        >
                          {t("company.page.delete")}
                        </Button>
                      </Show>
                    </div>
                  </article>
                </li>
              )}
            </For>
          </ul>
        </Show>
      </Show>
      <Show when={detailTarget()}>
        {(target) => (
          <CompanyDetailDialog
            server={target()}
            roleLabel={roleLabel(target().role)}
            statusLabel={statusLabel(target())}
            canAdminister={serverRoleCanAdminister(target())}
            canDelete={canDeleteCompany(target())}
            onClose={() => setDetailTarget(null)}
            onOpenWorkspace={() => {
              const server = target();
              setDetailTarget(null);
              void openCompany(server);
            }}
            onRename={() => {
              const server = target();
              setDetailTarget(null);
              windowPage.openCompanySettings(server.id, "general", "companies");
            }}
            onDelete={() => {
              const server = target();
              setDetailTarget(null);
              setDeleteTarget(server);
            }}
          />
        )}
      </Show>
      <Show when={deleteTarget()}>
        {(target) => (
          <CompanyDeleteDialog
            server={target()}
            onClose={() => setDeleteTarget(null)}
            onDeleted={() => refreshCompanyStatuses()}
          />
        )}
      </Show>
    </section>
  );
}
