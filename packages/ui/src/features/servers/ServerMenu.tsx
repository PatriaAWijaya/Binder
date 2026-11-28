import { LOCAL_SERVER_ID, type ServerSummary } from "@openbot/contracts/ipc";
import type { AppTextKey } from "@openbot/i18n";
import {
  AppWindow,
  BellOff,
  Button,
  buttonVariants,
  Check,
  ChevronRight,
  ChevronsUpDown,
  ContextMenu,
  DropdownMenu,
  Eye,
  GripVertical,
  Link2,
  LogOut,
  Moon,
  MotionTooltip,
  PanelLeft,
  Plus,
  Server,
  TriangleAlert,
  UserRoundPlus,
} from "@openbot/ui";
import { HIDE_COMMERCIAL_AND_LEGACY_MENUS } from "@openbot/ui/commercial-visibility";
import { SwapLabel } from "@openbot/ui/components/SwapLabel";
import { createEffect, createSignal, For, Show, untrack } from "solid-js";
import { useText } from "../../text";
import { type ServerActionCallbacks, ServerActionItems } from "./ServerActionItems";
import {
  addServerLabel,
  type HiddenLocalServer,
  ServerMark,
  ServerSleepDot,
  serverHostedSleep,
  serverStatusLabels,
} from "./ServerRail";

/** Where the desktop app lists servers: the rail beside the sidebar, or the menu on the server name. */
export type ServerView = "rail" | "menu";

const SERVER_VIEWS: readonly ServerView[] = ["rail", "menu"];

const SERVER_VIEW_LABELS = {
  rail: "company.menu.layoutRail",
  menu: "company.menu.layoutMenu",
} as const satisfies Record<ServerView, AppTextKey>;

// The rail is a strip at the left edge. The menu opens from the server name, as a switcher does.
const SERVER_VIEW_ICONS = { rail: PanelLeft, menu: ChevronsUpDown } as const satisfies Record<
  ServerView,
  typeof PanelLeft
>;

export interface ServerMenuProps extends ServerActionCallbacks {
  servers: ServerSummary[];
  serverName: string;
  /**
   * The layout choice (rail or menu) and its setter. Both stay optional: the desktop no longer
   * offers the choice (O1 §5.2 removed the company rail), so its company switcher omits them
   * and the layout submenu stays hidden; the web client still provides both.
   */
  view?: ServerView | undefined;
  onViewChange?: ((view: ServerView) => void) | undefined;
  onSelect: (serverId: string) => void;
  onAdd?: () => void;
  /** True when `onAdd` opens the hosted server plans, where the user can also join with an invite. */
  addCreatesServer?: boolean | undefined;
  /** Opens the dialog that creates a server on this computer. Without it, the menu does not show the item. */
  onCreateLocal?: (() => void) | undefined;
  /** Opens the dialog with the command that installs a server on another computer. Without it, the menu does not show the item. */
  onInstallServer?: (() => void) | undefined;
  /** The server on this computer while the user hides it. Without it, the menu does not show the item. */
  hiddenLocal?: HiddenLocalServer | undefined;
  /** Opens the dialog that joins a server with an invite. Without it, the menu does not show the item. */
  onJoin?: (() => void) | undefined;
  /** The compact sidebar hides the server name. The rail stays visible then. */
  compact?: boolean;
  /**
   * The company switcher (B7, D18): the Paperclip Organizations menu, in BINDER words. When
   * true the menu lists the companies with their prefixes and read warnings, an Edit mode
   * that reorders them, and the create, invite and sign-out items, instead of the
   * per-server action submenus. The rail Company icon renders it. BINDER-only items (add
   * server, install server, join company, show local computer, server actions, layout) live
   * in the app settings or the Setting Company page, never in this menu (Q14-(a)).
   */
  companyMode?: boolean;
  /**
   * Whether a server has a company. Without it the menu falls back to the id check
   * (any server except the host on this computer counts), which is what the web client
   * uses. The desktop passes the capability answer with it: a bare host that negotiated
   * without `company-v1` has no company, even when it rides along in `servers` to feed
   * the trigger mark while it is active.
   */
  isCompany?: ((serverId: string) => boolean) | undefined;
  /** The display prefix of a company name (D6), or nothing when rows show no prefix. */
  prefixFor?: ((name: string) => string) | undefined;
  /** Whether the last company read of a server failed: its row warns, it is not hidden. */
  readFailed?: ((serverId: string) => boolean) | undefined;
  /** The last company read failure message of a server, or nothing. */
  readError?: ((serverId: string) => string | undefined) | undefined;
  /** Opens the Members settings of a server, for its invites. */
  onInvite?: ((serverId: string, trigger: HTMLElement | null) => void) | undefined;
  /** Signs the account out. The label says "(account)" so it never reads as leaving a company. */
  onSignOut?: (() => void) | undefined;
  /** Saves a reordered server list, from Edit mode. Only the remote servers reorder: the local ones always come first. */
  onReorder?: ((serverIds: string[]) => void) | undefined;
  /** The company a switch is reading now, or null. Its row shows the switch running. */
  switchingId?: string | null | undefined;
  /** The last switch failure, shown at the top of the menu with a retry. */
  switchError?: { serverId: string; name: string; message: string } | null | undefined;
  /** Runs the last failed switch again. */
  onRetrySwitch?: (() => void) | undefined;
  /**
   * The form for the page rail: the trigger is the logo of the open server, with the name as a
   * tooltip, and the menu opens beside it. The value must not change while the menu is mounted.
   */
  rail?: boolean;
}

function isContextMenuKey(event: KeyboardEvent): boolean {
  return event.key === "ContextMenu" || (event.shiftKey && event.key === "F10");
}

function CheckCircle(props: { checked: boolean }) {
  return (
    <span class="ui-menu-check" data-checked={props.checked ? "" : undefined} aria-hidden="true">
      <Show when={props.checked}>
        <Check />
      </Show>
    </span>
  );
}

// The app mounts a new sidebar title when the active server changes. The last shown server lets
// the new title animate from the old name and logo.
let lastShown: { id: string | undefined; name: string } | undefined;

/**
 * The server name on the sidebar title, or the server logo in the page rail. In the menu view, it also
 * lists the servers and the actions of the active server. A click or Enter on a server
 * row selects that server. Hover or the arrow key on a row opens all actions of that server.
 */
export function ServerMenu(props: ServerMenuProps) {
  const { t } = useText();
  const [menuOpen, setMenuOpen] = createSignal(false);
  /** Edit mode of the company switcher: rows reorder instead of switching. */
  const [editing, setEditing] = createSignal(false);
  /** The row a reorder drag carries, and the row it hovers, or null. */
  const [draggedId, setDraggedId] = createSignal<string | null>(null);
  const [dragOverId, setDragOverId] = createSignal<string | null>(null);
  const rail = untrack(() => props.rail === true);
  /** The layout choice, only when the caller provides both the value and its setter. */
  const layoutChoice = () =>
    props.view !== undefined && props.onViewChange !== undefined
      ? { view: props.view, onViewChange: props.onViewChange }
      : undefined;
  // The context menu of the server name opens from this hidden anchor.
  let anchor: HTMLElement | undefined;
  let trigger: HTMLElement | undefined;
  const activeServer = () => props.servers.find((server) => server.active);
  /**
   * Whether a server is a company the user made. The id check alone is the fallback for
   * callers without the capability answer (the web client); the desktop passes
   * `isCompany`, which also excludes a bare host that negotiated without `company-v1`.
   */
  const isCompany = (server: ServerSummary): boolean =>
    props.isCompany ? props.isCompany(server.id) : server.id !== LOCAL_SERVER_ID;
  /**
   * The company Invite points at (Q7, Tahap 1): the active company when it is one the user
   * made, else the first company they made. The host on this computer is never a company
   * (Q1-(b)), so Invite does not show while the user made no company at all. This says the
   * same as `isUserCompanyServer` in the renderer `company-predicates.ts`, written here because
   * shared UI cannot import the renderer.
   */
  const inviteTarget = () => {
    const made = props.servers.filter((server) => isCompany(server));
    if (made.length === 0) return undefined;
    const active = activeServer();
    return active && isCompany(active) ? active : made[0];
  };
  const activeServers = () => props.servers.filter((server) => server.active);
  /**
   * The companies the switcher lists (Q14-(a)): only the companies the user made. The host on
   * this computer is never a company (Q1-(b)), so it never appears in the list, even while it
   * is the active server. The web per-server menu below keeps its own list unchanged.
   */
  const userCompanies = () => props.servers.filter((server) => isCompany(server));
  const activeSleep = () => {
    const server = activeServer();
    return server ? serverHostedSleep(server) : null;
  };
  /** The name, or why the server does not answer while it sleeps or wakes. */
  const triggerTitle = () => {
    const sleep = activeSleep();
    if (sleep === "sleeping") return t("server.sleep.tooltipSleeping", { name: props.serverName });
    if (sleep === "waking") return t("server.sleep.tooltipWaking", { name: props.serverName });
    return props.serverName;
  };
  /**
   * The hosted plans are the add item, so they hide while the commercial menus stay hidden and the
   * menu offers a free way to add a server. Without a free way, the item stays: the menu must not
   * lose its only way to add a server.
   */
  const showAddItem = () =>
    !HIDE_COMMERCIAL_AND_LEGACY_MENUS ||
    (props.onCreateLocal === undefined && props.onInstallServer === undefined && props.onJoin === undefined);
  const shownBefore = lastShown;
  let markId = shownBefore?.id;
  createEffect(
    () => ({ id: activeServer()?.id, name: props.serverName }),
    (shown) => {
      lastShown = shown;
    },
  );

  function openActions(clientX: number, clientY: number): void {
    anchor?.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX, clientY }));
  }

  function selectServer(server: ServerSummary): void {
    setMenuOpen(false);
    if (!server.active) props.onSelect(server.id);
  }

  /** The remote servers in menu order: only they reorder, the local ones always come first. */
  function remoteIds(): string[] {
    return props.servers.filter((server) => server.kind === "remote").map((server) => server.id);
  }

  /** Moves a dragged company row before the row it hovers, and saves the new order. */
  function moveCompany(serverId: string, targetId: string): void {
    const ids = remoteIds();
    const from = ids.indexOf(serverId);
    const to = ids.indexOf(targetId);
    if (from < 0 || to < 0 || from === to) return;
    ids.splice(from, 1);
    ids.splice(to, 0, serverId);
    props.onReorder?.(ids);
  }

  function stopCompanyDrag(): void {
    setDraggedId(null);
    setDragOverId(null);
  }

  // A row is a submenu trigger, and Kobalte opens the submenu on Enter and Space. This listener
  // runs before the delegated handlers, so these keys select the server as a click does.
  function selectOnKey(row: HTMLElement, server: () => ServerSummary): void {
    row.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      event.stopPropagation();
      selectServer(server());
    });
  }

  const triggerButton = () => (
    <DropdownMenu.Trigger
      ref={(element) => (trigger = element)}
      class={
        rail
          ? "window-rail-button window-rail-server"
          : buttonVariants({ variant: "ghost", size: "sm", class: "sidebar-server-name no-drag" })
      }
      aria-label={[
        t("company.switcher.open", { name: props.serverName }),
        ...(activeSleep() === "sleeping" ? [t("server.state.sleeping")] : []),
        ...(activeSleep() === "waking" ? [t("server.state.waking")] : []),
      ].join(", ")}
      aria-hidden={props.compact ? "true" : undefined}
      aria-keyshortcuts="Shift+F10"
      tabindex={props.compact ? -1 : 0}
      title={rail ? undefined : triggerTitle()}
      onContextMenu={(event) => {
        event.preventDefault();
        openActions(event.clientX, event.clientY);
      }}
      onKeyDown={(event) => {
        if (!isContextMenuKey(event)) return;
        event.preventDefault();
        const bounds = event.currentTarget.getBoundingClientRect();
        if (rail) openActions(bounds.right, bounds.top);
        else openActions(bounds.left, bounds.bottom);
      }}
    >
      {/* Keyed by server, so the logo of a newly selected server springs in. */}
      <For each={activeServers()} keyed={(server) => server.id}>
        {(server) => {
          const id = untrack(() => server().id);
          const entering = markId !== undefined && markId !== id;
          markId = id;
          return (
            <span
              class="server-menu-mark sidebar-server-name-mark"
              data-entering={entering ? "" : undefined}
              aria-hidden="true"
            >
              <ServerMark server={server()} />
            </span>
          );
        }}
      </For>
      <Show
        when={!rail}
        fallback={
          <Show when={activeSleep()}>
            {(sleep) => (
              <span class="server-menu-sleep window-rail-server-sleep" data-state={sleep()} aria-hidden="true" />
            )}
          </Show>
        }
      >
        <SwapLabel class="sidebar-server-name-label" text={props.serverName} from={shownBefore?.name} dir="auto" />
        <Show when={props.prefixFor}>
          {(prefixFor) => (
            <span class="server-menu-prefix" aria-hidden="true">
              {prefixFor()(props.serverName)}
            </span>
          )}
        </Show>
        <Show when={props.switchingId}>
          <span class="server-menu-switching">{t("common.loading")}</span>
        </Show>
        <Show when={activeSleep()}>
          {(sleep) => <Moon class="sidebar-server-name-sleep" data-state={sleep()} aria-hidden="true" />}
        </Show>
        <ChevronsUpDown class="sidebar-server-name-chevron" aria-hidden="true" />
      </Show>
    </DropdownMenu.Trigger>
  );

  return (
    <>
      <DropdownMenu.Root
        open={menuOpen()}
        onOpenChange={setMenuOpen}
        placement={rail ? "right-end" : "bottom-start"}
        gutter={rail ? 10 : 6}
      >
        <Show when={rail} fallback={triggerButton()}>
          <MotionTooltip content={triggerTitle()} suppressed={menuOpen()}>
            {triggerButton()}
          </MotionTooltip>
        </Show>
        <DropdownMenu.Portal>
          <DropdownMenu.Content class="agent-context-menu server-menu" aria-label={t("company.switcher.label")}>
            <Show
              when={props.companyMode}
              fallback={
                <Show
                  when={(props.view ?? "menu") === "menu"}
                  fallback={
                    <Show when={props.onOpenSettings ? activeServer() : undefined}>
                      {(server) => (
                        <ServerActionItems
                          menu={DropdownMenu}
                          server={server()}
                          trigger={() => trigger ?? null}
                          onOpenSettings={props.onOpenSettings}
                          onLeave={props.onLeave}
                          onDelete={props.onDelete}
                          canDelete={props.canDelete}
                          onRestart={props.onRestart}
                          canRestart={props.canRestart}
                          onRemove={props.onRemove}
                          canRemove={props.canRemove}
                          onHide={props.onHide}
                          canHide={props.canHide}
                        />
                      )}
                    </Show>
                  }
                >
                  {/* A heading only: each row names its server. A menu cannot hold a fieldset. */}
                  <div class="ui-menu-label" aria-hidden="true">
                    {t("company.rail.label")}
                  </div>
                  <For each={props.servers} keyed={(server) => server.id}>
                    {(server) => (
                      <DropdownMenu.Sub>
                        <DropdownMenu.SubTrigger
                          class="server-menu-row"
                          aria-label={[server().name, ...serverStatusLabels(server(), t)].join(", ")}
                          aria-current={server().active ? "true" : undefined}
                          data-cuelume-navigate=""
                          onClick={() => selectServer(server())}
                          ref={(row) => selectOnKey(row, server)}
                        >
                          <CheckCircle checked={server().active} />
                          <span class="server-menu-mark" aria-hidden="true">
                            <ServerMark server={server()} />
                          </span>
                          <span class="server-menu-name">{server().name}</span>
                          <ServerSleepDot server={server()} class="server-menu-sleep" />
                          <Show when={server().notificationsMuted}>
                            <BellOff class="server-menu-muted size-3" aria-hidden="true" />
                          </Show>
                          <ChevronRight class="agent-context-submenu-chevron size-4" aria-hidden="true" />
                        </DropdownMenu.SubTrigger>
                        <DropdownMenu.Portal>
                          <DropdownMenu.SubContent
                            class="ui-action-menu agent-context-menu"
                            aria-label={t("company.rail.actions")}
                          >
                            <div class="ui-menu-label" aria-hidden="true">
                              {server().name}
                            </div>
                            <ServerActionItems
                              menu={DropdownMenu}
                              server={server()}
                              trigger={() => trigger ?? null}
                              onSetMuted={props.onSetMuted}
                              onOpenNotificationSettings={props.onOpenNotificationSettings}
                              onOpenSettings={props.onOpenSettings}
                              onLeave={props.onLeave}
                              onDelete={props.onDelete}
                              canDelete={props.canDelete}
                              onRestart={props.onRestart}
                              canRestart={props.canRestart}
                              onRemove={props.onRemove}
                              canRemove={props.canRemove}
                              onHide={props.onHide}
                              canHide={props.canHide}
                            />
                          </DropdownMenu.SubContent>
                        </DropdownMenu.Portal>
                      </DropdownMenu.Sub>
                    )}
                  </For>
                  <Show when={props.onAdd !== undefined && showAddItem()}>
                    <DropdownMenu.Item class="server-menu-add" onSelect={() => props.onAdd?.()}>
                      <span class="server-menu-add-circle" aria-hidden="true">
                        <Plus />
                      </span>
                      <span>{t(addServerLabel(props))}</span>
                    </DropdownMenu.Item>
                  </Show>
                  <Show when={props.onCreateLocal}>
                    {(onCreateLocal) => (
                      <DropdownMenu.Item class="server-menu-add" onSelect={() => onCreateLocal()()}>
                        <span class="server-menu-add-circle" aria-hidden="true">
                          <Plus />
                        </span>
                        <span>{t("server.local.createTitle")}</span>
                      </DropdownMenu.Item>
                    )}
                  </Show>
                  <Show when={props.onInstallServer}>
                    {(onInstallServer) => (
                      <DropdownMenu.Item class="server-menu-add" onSelect={() => onInstallServer()()}>
                        <span class="server-menu-add-circle" aria-hidden="true">
                          <Server />
                        </span>
                        <span>{t("server.install.title")}</span>
                      </DropdownMenu.Item>
                    )}
                  </Show>
                  <Show when={HIDE_COMMERCIAL_AND_LEGACY_MENUS ? props.onJoin : undefined}>
                    {(onJoin) => (
                      <DropdownMenu.Item class="server-menu-add" onSelect={() => onJoin()()}>
                        <span class="server-menu-add-circle" aria-hidden="true">
                          <Link2 />
                        </span>
                        <span>{t("server.add.join.action")}</span>
                      </DropdownMenu.Item>
                    )}
                  </Show>
                  <Show when={props.hiddenLocal}>
                    {(hiddenLocal) => (
                      <DropdownMenu.Item class="server-menu-add" onSelect={() => hiddenLocal().show()}>
                        <span class="server-menu-add-circle" aria-hidden="true">
                          <Eye />
                        </span>
                        <span>{t("company.rail.showLocalComputer")}</span>
                      </DropdownMenu.Item>
                    )}
                  </Show>
                  <Show when={activeServer()}>
                    {(server) => (
                      <>
                        <DropdownMenu.Separator />
                        {/* Mute and notifications are in the submenu of each server row. The page rail opens
                        Usage and Routines of the active server. */}
                        <ServerActionItems
                          menu={DropdownMenu}
                          server={server()}
                          trigger={() => trigger ?? null}
                          onOpenSettings={props.onOpenSettings}
                          onLeave={props.onLeave}
                          onDelete={props.onDelete}
                          canDelete={props.canDelete}
                          onRestart={props.onRestart}
                          canRestart={props.canRestart}
                          onRemove={props.onRemove}
                          canRemove={props.canRemove}
                          onHide={props.onHide}
                          canHide={props.canHide}
                        />
                      </>
                    )}
                  </Show>
                </Show>
              }
            >
              {/* The company switcher (B7, D18): the Paperclip Organizations menu. A company
                  whose last read failed stays in the list with a warning, so it can still be
                  chosen and fixed; it is never hidden. */}
              <div class="server-menu-company-header">
                <span class="ui-menu-label" aria-hidden="true">
                  {t("company.switcher.header")}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  class="server-menu-edit"
                  onClick={() => setEditing((value) => !value)}
                >
                  {editing() ? t("company.switcher.done") : t("company.switcher.edit")}
                </Button>
              </div>
              <Show when={editing()}>
                <p class="server-menu-reorder-hint">{t("company.switcher.reorderHint")}</p>
              </Show>
              <Show when={props.switchError}>
                {(error) => (
                  <div class="server-menu-switch-error" role="alert">
                    <span>{t("company.switcher.switchFailed", { name: error().name, reason: error().message })}</span>
                    <Button type="button" variant="ghost" size="sm" onClick={() => props.onRetrySwitch?.()}>
                      {t("common.retry")}
                    </Button>
                  </div>
                )}
              </Show>
              <For each={userCompanies()} keyed={(server) => server.id}>
                {(server) => (
                  <Show
                    when={editing()}
                    fallback={
                      <DropdownMenu.Item
                        class="server-menu-row"
                        aria-label={[
                          server().name,
                          ...(props.prefixFor ? [props.prefixFor(server().name)] : []),
                          ...(props.readFailed?.(server().id) ? [t("company.switcher.readFailedBadge")] : []),
                          ...(server().active ? [t("company.page.current")] : []),
                        ].join(", ")}
                        aria-current={server().active ? "true" : undefined}
                        onSelect={() => selectServer(server())}
                      >
                        <CheckCircle checked={server().active} />
                        <span class="server-menu-mark" aria-hidden="true">
                          <ServerMark server={server()} />
                        </span>
                        <Show when={props.prefixFor}>
                          {(prefixFor) => (
                            <span class="server-menu-prefix" aria-hidden="true">
                              {prefixFor()(server().name)}
                            </span>
                          )}
                        </Show>
                        <span class="server-menu-name">{server().name}</span>
                        <Show when={props.readFailed?.(server().id)}>
                          <TriangleAlert class="server-menu-warning size-4" aria-hidden="true" />
                        </Show>
                        <Show when={props.switchingId === server().id}>
                          <span class="server-menu-switching">{t("common.loading")}</span>
                        </Show>
                        <ServerSleepDot server={server()} class="server-menu-sleep" />
                        <Show when={server().notificationsMuted}>
                          <BellOff class="server-menu-muted size-3" aria-hidden="true" />
                        </Show>
                      </DropdownMenu.Item>
                    }
                  >
                    <Button
                      variant="ghost"
                      type="button"
                      role="menuitem"
                      class={`server-menu-row server-menu-row-edit${
                        dragOverId() === server().id ? " server-menu-row-drag-over" : ""
                      }`}
                      draggable={server().kind === "remote" ? "true" : undefined}
                      onDragStart={(event) => {
                        event.dataTransfer?.setData("text/plain", server().id);
                        if (event.dataTransfer) event.dataTransfer.effectAllowed = "move";
                        setDraggedId(server().id);
                        setDragOverId(server().id);
                      }}
                      onDragOver={(event) => {
                        if (!draggedId()) return;
                        event.preventDefault();
                        setDragOverId(server().id);
                      }}
                      onDrop={(event) => {
                        event.preventDefault();
                        const sourceId = draggedId();
                        if (sourceId) moveCompany(sourceId, server().id);
                        stopCompanyDrag();
                      }}
                      onDragEnd={stopCompanyDrag}
                    >
                      <Show
                        when={server().kind === "remote"}
                        fallback={<span class="server-menu-grip" aria-hidden="true" />}
                      >
                        <GripVertical class="server-menu-grip size-4" aria-hidden="true" />
                      </Show>
                      <CheckCircle checked={server().active} />
                      <span class="server-menu-mark" aria-hidden="true">
                        <ServerMark server={server()} />
                      </span>
                      <Show when={props.prefixFor}>
                        {(prefixFor) => (
                          <span class="server-menu-prefix" aria-hidden="true">
                            {prefixFor()(server().name)}
                          </span>
                        )}
                      </Show>
                      <span class="server-menu-name">{server().name}</span>
                      <Show when={props.readFailed?.(server().id)}>
                        <TriangleAlert class="server-menu-warning size-4" aria-hidden="true" />
                      </Show>
                    </Button>
                  </Show>
                )}
              </For>
              <DropdownMenu.Separator />
              <Show when={props.onCreateLocal}>
                {(onCreateLocal) => (
                  <DropdownMenu.Item class="server-menu-add" onSelect={() => onCreateLocal()()}>
                    <span class="server-menu-add-circle" aria-hidden="true">
                      <Plus />
                    </span>
                    <span>{t("company.switcher.createCompany")}</span>
                  </DropdownMenu.Item>
                )}
              </Show>
              <Show when={props.onInvite ? inviteTarget() : undefined}>
                {(server) => (
                  <DropdownMenu.Item
                    class="server-menu-add"
                    onSelect={() => props.onInvite?.(server().id, trigger ?? null)}
                  >
                    <span class="server-menu-add-circle" aria-hidden="true">
                      <UserRoundPlus />
                    </span>
                    <span>{t("company.switcher.inviteTo", { name: server().name })}</span>
                  </DropdownMenu.Item>
                )}
              </Show>
              <Show when={props.onSignOut}>
                <DropdownMenu.Item class="server-menu-add" onSelect={() => props.onSignOut?.()}>
                  <span class="server-menu-add-circle" aria-hidden="true">
                    <LogOut />
                  </span>
                  <span>{t("company.switcher.signOut")}</span>
                </DropdownMenu.Item>
              </Show>
            </Show>
            <Show when={layoutChoice()}>
              {(choice) => (
                <>
                  <DropdownMenu.Separator />
                  <DropdownMenu.Sub>
                    <DropdownMenu.SubTrigger>
                      <AppWindow class="agent-context-icon size-4" aria-hidden="true" />
                      <span>{t("company.menu.layout")}</span>
                      <span class="ui-menu-trailing">{t(SERVER_VIEW_LABELS[choice().view])}</span>
                      <ChevronRight
                        class="agent-context-submenu-chevron server-menu-layout-chevron size-4"
                        aria-hidden="true"
                      />
                    </DropdownMenu.SubTrigger>
                    <DropdownMenu.Portal>
                      <DropdownMenu.SubContent class="ui-action-menu agent-context-menu">
                        <DropdownMenu.RadioGroup
                          aria-label={t("company.menu.layout")}
                          value={choice().view}
                          onChange={(value) => {
                            const view = SERVER_VIEWS.find((candidate) => candidate === value);
                            if (view) choice().onViewChange(view);
                          }}
                        >
                          <For each={SERVER_VIEWS}>
                            {(view) => {
                              const Icon = SERVER_VIEW_ICONS[view];
                              return (
                                <DropdownMenu.RadioItem value={view}>
                                  <CheckCircle checked={choice().view === view} />
                                  <Icon class="agent-context-icon size-4" aria-hidden="true" />
                                  <span>{t(SERVER_VIEW_LABELS[view])}</span>
                                </DropdownMenu.RadioItem>
                              );
                            }}
                          </For>
                        </DropdownMenu.RadioGroup>
                      </DropdownMenu.SubContent>
                    </DropdownMenu.Portal>
                  </DropdownMenu.Sub>
                </>
              )}
            </Show>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
      {/* A sibling, not a parent: inside a menu root, Kobalte makes the dropdown a submenu without a focus trap. */}
      <ContextMenu.Root modal={false}>
        <ContextMenu.Trigger
          hidden
          ref={(element) => (anchor = element)}
          onContextMenu={(event) => {
            if (!activeServer()) event.preventDefault();
          }}
        />
        <ContextMenu.Portal>
          <ContextMenu.Content class="agent-context-menu" aria-label={t("company.rail.actions")}>
            <Show when={activeServer()}>
              {(server) => (
                <ServerActionItems
                  menu={ContextMenu}
                  server={server()}
                  trigger={() => trigger ?? null}
                  onSetMuted={props.onSetMuted}
                  onOpenNotificationSettings={props.onOpenNotificationSettings}
                  onOpenSettings={props.onOpenSettings}
                  onLeave={props.onLeave}
                  onDelete={props.onDelete}
                  canDelete={props.canDelete}
                  onRestart={props.onRestart}
                  canRestart={props.canRestart}
                  onRemove={props.onRemove}
                  canRemove={props.canRemove}
                  onHide={props.onHide}
                  canHide={props.canHide}
                />
              )}
            </Show>
          </ContextMenu.Content>
        </ContextMenu.Portal>
      </ContextMenu.Root>
    </>
  );
}
