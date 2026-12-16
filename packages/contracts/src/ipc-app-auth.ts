import type { InstallerProviderId, ManagedProviderId, ManagedToolRuntimeId } from "./agent-providers";
import type { AboveAppsSupport } from "./ipc-agent-dock";
import type { AgentModelId, AvatarColor } from "./ipc-agent-identity";
import type { AgentProviderId } from "./ipc-agent-status";
import { integerInRange, isFiniteNumber, isIdentifier } from "./ipc-bounded-values";
import { decodeRecord, nullableNumber, requiredBoolean, requiredNumber, requiredString } from "./ipc-decoding";
import { isDynamicRecord, isString } from "./runtime-values";

export type DesktopPlatform = "darwin" | "win32" | "linux";
export type AppVariant = "production" | "dev" | "preview";
/** A 12-hour clock with AM and PM, or a 24-hour clock. */
export type HourCycle = "h12" | "h23";

export interface AppInfo {
  name: string;
  version: string;
  platform: DesktopPlatform;
  variant: AppVariant;
  /** Set only in an unpackaged build that a local analytics capture server reads. */
  analyticsCaptureUrl?: string;
  /** The random analytics ID of this install, for events that do not go with the account. */
  analyticsInstallId?: string;
  /**
   * True when Chromium draws the windows on the CPU: hardware acceleration is off, or the GPU is
   * blocked or missing, as on a server, a remote desktop or a computer whose GPU failed.
   */
  softwareRendering?: boolean;
  /**
   * The clock that the macOS "24-hour time" setting selects. Chromium does not read it, so times
   * follow it only through this value. Not set when the language's own clock applies.
   */
  hourCycle?: HourCycle;
  /** Set when the agent dock and the Dynamic Island cannot show above other apps now: on Linux with Wayland windows. */
  aboveAppsSupport?: AboveAppsSupport;
}

/** The phase list is the source of truth: `UpdatePhase` is derived from it. */
export const UPDATE_PHASES = [
  "idle",
  "checking",
  "available",
  "downloading",
  "ready",
  "installing",
  "up-to-date",
  "error",
  "unsupported",
] as const;

export type UpdatePhase = (typeof UPDATE_PHASES)[number];

/**
 * Phases where the user is waiting on work already under way. Every one of these must be bounded by
 * a timeout in the main-process updater, otherwise the UI renders a spinner that can never resolve.
 */
export const UPDATE_BUSY_PHASES = ["checking", "downloading", "installing"] as const satisfies readonly UpdatePhase[];

export type UpdateBusyPhase = (typeof UPDATE_BUSY_PHASES)[number];

/** Phases where an update is in play, which is what makes the update UI visible. */
export const UPDATE_ACTIVE_PHASES = [
  "available",
  "downloading",
  "ready",
  "installing",
] as const satisfies readonly UpdatePhase[];

const BUSY_PHASES = new Set<UpdatePhase>(UPDATE_BUSY_PHASES);
const ACTIVE_PHASES = new Set<UpdatePhase>(UPDATE_ACTIVE_PHASES);

export function isUpdateBusyPhase(phase: UpdatePhase): phase is UpdateBusyPhase {
  return BUSY_PHASES.has(phase);
}

export function isUpdateActivePhase(phase: UpdatePhase): boolean {
  return ACTIVE_PHASES.has(phase);
}

export interface UpdateStatus {
  phase: UpdatePhase;
  currentVersion: string;
  availableVersion: string | null;
  progress: number | null;
  checkedAt: string | null;
  message: string | null;
  errorCode: UpdateFailureCode | null;
  /**
   * True on a Mac whose host manages updates for every tenant. The tenant UI hides its own
   * install, download and check actions but keeps showing the status; absent means unmanaged.
   */
  managedByHost?: boolean;
  /** A restart that an admin of a joined server asked for. Absent when none waits. */
  scheduledRestart?: ScheduledUpdateRestart;
  /** A restart that the user of this computer asked for. Absent when none waits. */
  idleRestart?: IdleRestart;
  /**
   * A newer release that is in its staged rollout and that this install does not get yet. Only with
   * phase `up-to-date`. A check that a person asks for gets this release. Absent when none waits.
   */
  stagedVersion?: string;
  /**
   * The supported minimum, while this version is below it: the app shows "Update required". Absent
   * when the version is supported or no check succeeded.
   */
  requiredVersion?: string;
}

/** `relaunch` starts BINDER again; `update` installs the downloaded update. */
export const IDLE_RESTART_TARGETS = ["relaunch", "update"] as const;
export type IdleRestartTarget = (typeof IDLE_RESTART_TARGETS)[number];

/**
 * A restart that waits until no work runs. New routine runs wait for it, so a busy schedule does not
 * stop it; they run after the restart, or after a cancel.
 */
export interface IdleRestart {
  target: IdleRestartTarget;
  /** The restart blockers that still run, such as `agent-turn`. Empty when none. */
  waitingFor: string[];
  /** Why the restart did not start. Nothing waits then, and the routines run again. */
  error?: string;
}

export const UPDATE_FAILURE_CODES = ["check_failed", "download_failed", "install_failed"] as const;
export type UpdateFailureCode = (typeof UPDATE_FAILURE_CODES)[number];

export interface UpdatePreference {
  autoDownload: boolean;
  /**
   * True when this computer takes early access updates. Absent when the sender does not say: a
   * preference file from before this field, or a host that does not offer it.
   */
  earlyAccess?: boolean;
  /** Owners and admins of a joined server can start an update of this computer. */
  allowRemoteUpdates: boolean;
  /** Restart into a downloaded update when no work runs, without a request. */
  autoInstall: boolean;
}

/** The fields to change. An absent field keeps its stored value. */
export type UpdatePreferenceChange = Partial<UpdatePreference>;

/** `now` restarts as soon as the update is ready; `when-idle` waits until no work runs. */
export const UPDATE_RESTART_MODES = ["when-idle", "now"] as const;
export type UpdateRestartMode = (typeof UPDATE_RESTART_MODES)[number];

export interface ScheduledUpdateRestart {
  /** The name of the member who asked, or null when this computer installs updates automatically. */
  requestedBy: string | null;
  mode: UpdateRestartMode;
  /** The restart blockers that still run, such as `agent-turn`. Empty when none. */
  waitingFor: string[];
}

/** `managed`: a Host Manager controls the updates of this host. */
export const REMOTE_UPDATES_STATES = ["allowed", "disabled", "managed"] as const;
export type RemoteUpdatesState = (typeof REMOTE_UPDATES_STATES)[number];

/** The app update of a joined server's host, as `host-update-v1` reports it. */
export interface HostUpdateStatus {
  phase: UpdatePhase;
  currentVersion: string;
  availableVersion: string | null;
  /** An integer from 0 to 100, or null. */
  progress: number | null;
  errorCode: UpdateFailureCode | null;
  remoteUpdates: RemoteUpdatesState;
  autoDownload: boolean;
  autoInstall: boolean;
  restart: ScheduledUpdateRestart | null;
}

/** The host's update switches that an admin sets. An absent field keeps its stored value. */
export type HostUpdateSettingsChange = Partial<Pick<UpdatePreference, "autoDownload" | "autoInstall">>;

export type ProviderRuntimePhase = "not-downloaded" | "downloading" | "finishing" | "ready" | "download-error";

export interface ProviderRuntimeStatus {
  /**
   * The newer version an update installs, when an older install exists: the latest upstream release
   * the last check found, or the version this BINDER release carries, whichever is newer.
   */
  availableVersion?: string | null;
  phase: ProviderRuntimePhase;
  progress: number | null;
  message: string | null;
  version: string | null;
}

export interface ProviderRuntimeSnapshot {
  revision: number;
  /**
   * Only the providers whose CLI BINDER downloads and pins itself. A provider that ships without a
   * managed runtime is absent from `ManagedProviderId`, so it needs no fake entry here, and every
   * provider that is in the tuple has a real status.
   */
  providers: Record<ManagedProviderId, ProviderRuntimeStatus> & InstallerRuntimeStatuses;
  /**
   * The tool runtimes, in a field of their own rather than mixed in above.
   *
   * These are downloaded for the MCP servers, not for an agent: nothing signs in to one, nothing
   * picks a model on one, and the provider cards must not grow an entry for one. Required, so a
   * reader that needs the status of a managed tool cannot silently read `undefined` instead.
   */
  toolRuntimes: Record<ManagedToolRuntimeId, ProviderRuntimeStatus>;
}

/**
 * The status of a provider that BINDER installs with the provider's own installer: `ready` where
 * its CLI is found, so that a server's row offers Connect. Absent where the CLI is missing and this
 * computer cannot run the installer, and on a host before the installer: the row then shows the
 * install guide, not Download.
 */
export type InstallerRuntimeStatuses = { [Provider in InstallerProviderId]?: ProviderRuntimeStatus };

export interface ExportResult {
  saved: boolean;
}

export interface AppSetupState {
  completed: boolean;
  preferredProvider: AgentProviderId | null;
  /**
   * The model setup chose beside the provider, and `null` when the user took the provider's own
   * default. A new agent starts on it while that provider still lists it, which is how a custom
   * endpoint becomes the default: the provider is the CLI that runs it, and only the model names it.
   */
  preferredModel: AgentModelId | null;
}

export interface SaveSetupInput {
  preferredProvider: AgentProviderId;
  preferredModel: AgentModelId | null;
}

/**
 * The default provider of a joined server's host (`provider-default-v1`). A provider that this build
 * does not know reads as none.
 */
export type HostDefaultProvider = Pick<AppSetupState, "preferredProvider" | "preferredModel">;

export interface AnalyticsPreference {
  enabled: boolean;
}

/**
 * Renderer timing for host analytics: counts and milliseconds only. The renderer sends it at most
 * once a minute, and once when the main window's workspace finished its first load.
 */
/** The bounds of one renderer timing report. The renderer keeps to them and main rejects a report outside them. */
export const RENDERER_TIMING_LIMITS = {
  longTasks: 10_000,
  inputs: 100_000,
  /** Timed inputs in one report. Inputs past this count are left out of `inputs` too. */
  inputDelays: 64,
  inputDelayMs: 600_000,
} as const;

export interface RendererTimingReport {
  /** The main window's workspace finished its first load. Main times it on its own clock. */
  workspaceReady?: true;
  /** Renderer tasks of more than 200 ms since the last report. */
  longTasks: number;
  /** Key presses and pointer presses since the last report. */
  inputs: number;
  /** The input delay of each of those inputs that the browser timed (16 ms or more of handling), in ms. */
  inputDelaysMs: number[];
}

export interface SetAnalyticsPreferenceInput {
  enabled: boolean;
  /** True when the user chose this value. Only a choice is sent to the account; a default is not. */
  chosen?: boolean;
}

export interface CentralAuthUser {
  id: string;
  email: string;
  name: string | null;
  avatarUrl: string | null;
  /**
   * The latest product analytics answer of the account, from any device. Null or missing: the user
   * never answered, or the account service is older.
   */
  analyticsEnabled?: boolean | null;
  /**
   * The tint of the user's own chat bubbles, which members of each server of the user see. Null or
   * missing: no chat color, or the account service is older.
   */
  chatColor?: AvatarColor | null;
  /**
   * True when the account service states the email is verified. Missing:
   * an older account service sends no claim. Sign in only happens through
   * a code sent to that email or a company provider that refuses an
   * unverified email, so a fresh validated session still proves control
   * of the email. A present false always refuses owner only surfaces.
   */
  emailVerified?: boolean;
}

export interface CentralAuthIssue {
  code: string;
  message: string;
  suggestion?: string;
  retryAfterSeconds?: number;
  /** A short code a user can copy into a report, such as `auth/timeout`. */
  reference?: string;
}

export type CentralAuthSignedOutReason = "keyring_changed";

export type CentralAuthState =
  | { status: "loading" }
  /**
   * `keyring_changed`: the Linux keyring did not open the saved sign-in, so BINDER now keeps its
   * secrets in its own key file and the user signs in one more time.
   */
  | { status: "signed_out"; reason?: CentralAuthSignedOutReason }
  | { status: "signing_in" }
  | {
      status: "code_sent";
      challengeId: string;
      email: string;
      expiresAt: number;
      resendAvailableAt: number;
      developmentCode?: string;
      issue?: CentralAuthIssue | undefined;
    }
  /** The email signs in with the company's provider. The browser has the sign-in page. */
  | { status: "company_sign_in"; email: string; issue?: CentralAuthIssue | undefined }
  | { status: "signed_in"; user: CentralAuthUser }
  | { status: "error"; issue: CentralAuthIssue };

/** The company provider (OpenID Connect) that a server owner connected. */
export interface CompanySignInConnection {
  issuer: string;
  clientId: string;
  domains: string[];
  /** True: email codes are refused for the domains, and people sign in with the provider. */
  enabled: boolean;
  testedAt: number;
  /** When the SCIM token was made, or null when the server has none. */
  scimTokenCreatedAt: number | null;
}

export interface CompanySignInSettings {
  /** The address to add to the app at the provider. */
  redirectUri: string;
  /** The SCIM base address for user sync. */
  scimUrl: string;
  /** The DNS TXT record that proves a domain: `<name>.<domain>` holds `value`. */
  domainRecord: { name: string; value: string };
  /** False on a development account service, which does not read DNS. */
  domainCheck: boolean;
  connection: CompanySignInConnection | null;
}

/** The values of the setup dialog. An empty client secret keeps the saved one. */
export interface TestCompanySignInInput {
  serverId: string;
  issuer: string;
  clientId: string;
  clientSecret: string;
  domains: string[];
}

/** A test that passed saved the values. `email` is the account that signed in at the provider. */
export interface TestCompanySignInResult {
  email: string;
}

export interface SetCompanySignInEnabledInput {
  serverId: string;
  enabled: boolean;
}

/** Shown once. The account service keeps only its hash. */
export interface CompanySignInScimToken {
  token: string;
  createdAt: number;
}

/** Decodes the settings that the account service answers, and that main sends the renderer. */
export function decodeCompanySignInSettings(value: unknown): CompanySignInSettings {
  const settings = decodeRecord(value, "company sign-in settings");
  const record = decodeRecord(settings.domainRecord, "company sign-in domain record");
  return {
    redirectUri: requiredString(settings, "redirectUri"),
    scimUrl: requiredString(settings, "scimUrl"),
    domainRecord: { name: requiredString(record, "name"), value: requiredString(record, "value") },
    domainCheck: requiredBoolean(settings, "domainCheck"),
    connection: settings.connection === null ? null : decodeCompanySignInConnection(settings.connection),
  };
}

function decodeCompanySignInConnection(value: unknown): CompanySignInConnection {
  const connection = decodeRecord(value, "company sign-in connection");
  const { domains } = connection;
  if (!Array.isArray(domains) || !domains.every(isString)) throw new Error("Invalid company sign-in domains.");
  return {
    issuer: requiredString(connection, "issuer"),
    clientId: requiredString(connection, "clientId"),
    domains,
    enabled: requiredBoolean(connection, "enabled"),
    testedAt: requiredNumber(connection, "testedAt"),
    scimTokenCreatedAt: nullableNumber(connection, "scimTokenCreatedAt"),
  };
}

export function decodeCompanySignInScimToken(value: unknown): CompanySignInScimToken {
  const token = decodeRecord(value, "SCIM token");
  return { token: requiredString(token, "token"), createdAt: requiredNumber(token, "createdAt") };
}

export function decodeTestCompanySignInResult(value: unknown): TestCompanySignInResult {
  return { email: requiredString(decodeRecord(value, "company sign-in test"), "email") };
}

/** The sign-in code the user typed, with the challenge `requestEmailCode` answered. */
export interface VerifyEmailCodeInput {
  challengeId: string;
  code: string;
}

export type MacPermissionId = "screen-recording" | "accessibility";

/**
 * The Apple apps an MCP server may drive through AppleScript. macOS asks once for each, under
 * Privacy & Security › Automation, and keeps the answer for BINDER.
 */
export const MAC_AUTOMATION_TARGETS = [
  "calendar",
  "contacts",
  "mail",
  "notes",
  "reminders",
  "messages",
  "safari",
] as const;

export type MacAutomationTarget = (typeof MAC_AUTOMATION_TARGETS)[number];

export const MAC_AUTOMATION_STATUSES = ["granted", "denied", "failed"] as const;

/**
 * The answer for one app. `denied` is the user's refusal, now or earlier: macOS does not ask again,
 * and only System Settings can change it. `failed` is anything else, such as an app that is not there.
 */
export interface MacAutomationResult {
  target: MacAutomationTarget;
  status: (typeof MAC_AUTOMATION_STATUSES)[number];
}

/**
 * A program that an agent started and left running after its tool call, such as a dev server that
 * `nohup ... &` started. The system adopted it, so no provider process of BINDER holds it now.
 */
export interface BackgroundProcess {
  /** The pid and the start time: a pid is reused. Stop takes it. */
  id: string;
  pid: number;
  /** The command line with secrets redacted. */
  command: string;
  /** Milliseconds since the epoch. */
  startedAt: number;
  /** The TCP ports that the process or its children listen on. */
  ports: number[];
  /** The agent whose workspace holds the working folder of the process, or null when none does. */
  agentId: string | null;
}

export function isBackgroundProcess(value: unknown): value is BackgroundProcess {
  return (
    isDynamicRecord(value) &&
    isIdentifier(value.id) &&
    integerInRange(value.pid, 1, Number.MAX_SAFE_INTEGER) &&
    isString(value.command) &&
    isFiniteNumber(value.startedAt) &&
    Array.isArray(value.ports) &&
    value.ports.every((port) => integerInRange(port, 1, 65_535)) &&
    (value.agentId === null || isIdentifier(value.agentId))
  );
}

/**
 * How far Computer Use is from working, as one value the panel switches on.
 *
 * `permissions-required` is the only one the user can act on, by opening System Settings.
 * `driver-missing` says the build carries no driver, which every release does, and `error` says the
 * driver is there and answered with something else. Both are faults rather than steps, and they
 * stay apart because a report that only said "not ready" would hide which one happened.
 */
export const COMPUTER_USE_STATUSES = [
  "unsupported",
  "driver-missing",
  "permissions-required",
  "ready",
  "error",
] as const;

export type ComputerUseStatus = (typeof COMPUTER_USE_STATUSES)[number];

export interface ComputerUsePermission {
  id: MacPermissionId;
  granted: boolean;
}

/**
 * What the Computer Use panel draws.
 *
 * The permissions are a list rather than two fields so the panel can render them in one loop, and
 * so a driver that gains a third grant needs no new shape here.
 */
export interface ComputerUseState {
  status: ComputerUseStatus;
  permissions: readonly ComputerUsePermission[];
  message: string | null;
}

/**
 * The application the user drags into a System Settings list, as the help window draws it.
 *
 * macOS grants a permission to an application bundle, and the list in System Settings does not
 * always offer the one that asked. Dragging the bundle in is the way past that, so the window has
 * to show the user the same name and icon the list will show - which in a development build is
 * Electron, not BINDER. `null` where there is no bundle to drag: every system that is not macOS,
 * and a build that runs from a directory rather than an application.
 */
export interface ComputerUsePermissionApp {
  name: string;
  iconDataUrl: string | null;
}

/**
 * Where the rim is drawn inside the overlay window, and what it is drawn around.
 *
 * The overlay covers the whole desktop and never moves, so the rectangle here - in the overlay's
 * own pixels, from its top-left corner - is the only thing that follows the window an agent works
 * in. Sending it costs a repaint, where moving the overlay would cost a window move on every
 * frame the user drags the target.
 */
export interface ComputerUseHighlightPlacement {
  /**
   * The agent that works in the window, when the sender knows it. Absent when it does not: the
   * driver lease that holds the desktop names no agent.
   */
  id?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  /** The corner radius of the window under the rim, so the rim follows that window's shape. */
  cornerRadius: number;
  /** Which application window the agent works in, for the screen reader. Never logged. */
  windowTitle: string;
  /**
   * Where BINDER draws the agent cursor, or `null` when it draws none.
   *
   * The driver draws a cursor of its own, and two cursors for one agent say two places. So this
   * carries a point only while the driver draws nothing, and only while the agent's last action is
   * recent enough to still say where it works.
   */
  cursor: ComputerUseCursorPoint | null;
  /**
   * The parts of the rim that a window in front of the marked one covers, which are cut out of it.
   *
   * The overlay floats over every window, because macOS keeps no window of one application between
   * two windows of another. Drawn as it is, the rim would lie over whatever covers the window it
   * marks and read as a rim around that other window instead. These rectangles say where the rim
   * has to give way, and they never overlap each other, so cutting them out takes one rule.
   */
  covered: readonly ComputerUseCoveredArea[];
}

/** A rectangle of the rim another window covers, in the overlay's own pixels. */
export interface ComputerUseCoveredArea {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** A point in the overlay's own pixels, from its top-left corner, like the rim above. */
export interface ComputerUseCursorPoint {
  x: number;
  y: number;
}

/**
 * One chat that is open in its own window as well as in the main window (#2964). The main window
 * keeps the chat; closing the extra window closes only the window.
 */
export interface ChatWindowTarget {
  serverId: string;
  agentId: string;
}

/**
 * The messages that the user sent to agents on this computer, from the database. The social toast
 * reads it, so a user who used BINDER before the toast shipped gets it on time.
 */
export interface SentMessageStats {
  /** When the first message was written, as ISO 8601 text, or null before the first message. */
  firstSentAt: string | null;
  sentCount: number;
}

/**
 * Whether the CRM Studio web UI answers on this computer, as the main process read it. The
 * renderer cannot fetch localhost under its CSP, so the launch button asks main first and only
 * opens the page when Studio is really there.
 */
export type CrmStudioState = "inactive" | "starting" | "active" | "failed";

/** Plain failure reasons for CRM Studio activation. The first three are the released launch codes. */
export type CrmStudioReason =
  | "unreachable"
  | "wrong-service"
  | "timeout"
  | "port-in-use"
  | "storage-full"
  | "data-unreadable"
  | "license-expired"
  | "component-missing"
  | "unknown";

export interface CrmStudioServiceStatus {
  id: string;
  state: CrmStudioState;
  /** A stable failure code for this service, or null. Never a message, path, or secret. */
  reason: string | null;
}

export interface CrmStudioStatus {
  state: CrmStudioState;
  /** Why it is not active. Null when active. */
  reason: CrmStudioReason | null;
  /** Present on activation snapshots. Absent on the older launch check. */
  services?: CrmStudioServiceStatus[];
}

/**
 * The WhatsApp link state on this computer, as the main process read it from
 * the bundled gateway. Linking is local only: the gateway and its session
 * store run on this computer, so a joined server never answers these.
 */
export type CrmWhatsappLinkState = "unlinked" | "waiting-scan" | "connected" | "disconnected" | "failed";

/** Plain failure reasons for the WhatsApp link. Each one has one recovery action in the panel. */
export type CrmWhatsappLinkReason =
  | "gateway-inactive"
  | "gateway-unreachable"
  | "session-failed"
  | "passkey-required"
  | "unlink-incomplete"
  | "unknown";

export interface CrmWhatsappLinkStatus {
  state: CrmWhatsappLinkState;
  /** Why linking failed. Non-null only in the failed state. Never a message, path, or secret. */
  reason: CrmWhatsappLinkReason | null;
  /**
   * The raw QR text to draw, only while waiting for a scan. The QR is itself
   * a pairing credential, so it goes only to the window that asked. The
   * status change event always carries null here.
   */
  qr: string | null;
}

/**
 * The CRM Studio licence state on this computer, for the licence screen. The
 * licence code itself never crosses IPC. Tier, account limit, and expiry are
 * present only when the stored code passed its signature check.
 */
export type CrmLicenceState = "owner" | "none" | "active" | "expired" | "invalid";

export type CrmLicenceTierName = "basic" | "business" | "premium";

/** Why a stored licence cannot be used. A plain code, never a message. */
export type CrmLicenceInvalidReason = "format" | "forged" | "revoked" | "unreadable";

export interface CrmLicenceStatus {
  state: CrmLicenceState;
  tier: CrmLicenceTierName | null;
  /** The account limit of the tier: Basic 1, Business 5, Premium 10. */
  accounts: number | null;
  /** When the licence ends, as ISO 8601 text. Null when it has no end date. */
  expiresAt: string | null;
  /** Non-null only in the invalid state. */
  reason: CrmLicenceInvalidReason | null;
}

/** Why a typed licence code was not saved. The old licence stays in place. */
export type CrmLicenceSaveRefusal = "format" | "forged" | "revoked" | "expired" | "storage";

export interface CrmLicenceSaveResult {
  saved: boolean;
  /**
   * Null when the code was saved, and when the owner account needs no code.
   * The typed code is never part of this payload.
   */
  refusal: CrmLicenceSaveRefusal | null;
  status: CrmLicenceStatus;
}

/**
 * The CRM Studio surface inside the app, read from the database on this
 * computer. Local only, like activation. The renderer names a stage filter
 * and a campaign id. SQL never crosses IPC, and no payload carries a token,
 * a licence code, or a data path. While CRM Studio is not active the state
 * says so and every list is empty, so the panel never shows stale data as
 * live data.
 */
export type CrmStudioStage = "cold" | "warm" | "hot" | "tunda" | "blokir";

/** The stage filter of the lead table. `invalid` is the phone validity axis. */
export type CrmStudioStageFilter = "all" | CrmStudioStage | "invalid";

/** Whether Studio data could be read. `inactive` covers starting and stopped. */
export type CrmStudioDataState = "active" | "inactive" | "failed";

export interface CrmStudioFunnel {
  cold: number;
  warm: number;
  hot: number;
  tunda: number;
  blokir: number;
  /** Leads whose phone is empty or outside the valid number rule. */
  invalid: number;
  total: number;
}

export interface CrmStudioSegmentRow {
  id: string;
  name: string;
  leadCount: number;
}

export interface CrmStudioCampaignRow {
  id: string;
  name: string;
  channel: string;
  status: string;
  segmentName: string | null;
  /** Leads this campaign handles, from `lead_stages.campaign_id`. */
  leadCount: number;
  /** Handled leads in each funnel stage, from the same `lead_stages` rows. */
  cold: number;
  warm: number;
  hot: number;
}

export interface CrmStudioDraftRow {
  id: string;
  leadId: string;
  leadName: string;
  /** Held leads never enter the send queue. */
  held: boolean;
  /** Stage of the lead, so a blocked draft is plain before approval. */
  stage: CrmStudioStage | null;
  campaignName: string | null;
  channel: string;
  body: string;
  /** ISO 8601 text. */
  createdAt: string;
  /** Approved into the queue. The queue is not sent, dispatch is locked. */
  queued: boolean;
  /** Plain hold note, for quiet hours or a full cap. Null when none. */
  queueNote: string | null;
}

export interface CrmStudioOverview {
  state: CrmStudioDataState;
  funnel: CrmStudioFunnel;
  segments: CrmStudioSegmentRow[];
  campaigns: CrmStudioCampaignRow[];
  /** Follow up drafts that wait for a person. Nothing here was sent. */
  drafts: CrmStudioDraftRow[];
}

export interface CrmStudioLeadRow {
  id: string;
  name: string;
  phone: string | null;
  otherPhone: string | null;
  email: string | null;
  website: string | null;
  /** One summary line of the social accounts, or null. */
  social: string | null;
  address: string | null;
  city: string | null;
  category: string | null;
  score: number;
  source: string;
  /** Null when the lead has no stage row yet. */
  stage: CrmStudioStage | null;
  /** The campaign that handles the lead, from `lead_stages.campaign_id`. */
  campaignId: string | null;
  campaignName: string | null;
  validPhone: boolean;
  /** Held leads never enter the send queue. */
  held: boolean;
}

export interface CrmStudioLeadsInput {
  stage: CrmStudioStageFilter;
  /** Only leads handled by this campaign. Null reads every campaign. */
  campaignId: string | null;
}

export interface CrmStudioLeads {
  state: CrmStudioDataState;
  /** Leads that match the filter, before the row limit. */
  total: number;
  leads: CrmStudioLeadRow[];
}

export interface CrmStudioLeadMessage {
  id: string;
  direction: string;
  channel: string;
  status: string;
  body: string;
  /** ISO 8601 text. */
  at: string;
}

export interface CrmStudioLead extends CrmStudioLeadRow {
  reason: string | null;
  cta: string | null;
  conversationStep: number;
  segments: string[];
  /** Segment ids in the same order as the names, for add and remove actions. */
  segmentIds: string[];
  messages: CrmStudioLeadMessage[];
  /** ISO 8601 text, or null when the lead has no stage row yet. */
  updatedAt: string | null;
}

export interface CrmStudioLeadInput {
  leadId: string;
}

export interface CrmStudioLeadDetail {
  state: CrmStudioDataState;
  /** Null when the lead is gone, and while CRM Studio is not active. */
  lead: CrmStudioLead | null;
}

/**
 * Moving old lead data into the bundled database on this computer. Local
 * only, like activation. The main process picks the dump file with its own
 * dialog. The renderer sends no path and receives no path. Counts are the
 * verified result of the last import or restore.
 */
export type CrmMigrationState = "idle" | "running" | "done" | "failed";

/** Plain failure reasons for the data move. Each one has one recovery action. */
export type CrmMigrationReason =
  | "invalid-dump"
  | "unsupported-dump"
  | "verification-failed"
  | "database-unavailable"
  | "no-backup"
  | "storage-full"
  | "file-unreadable"
  | "unknown";

export interface CrmMigrationCounts {
  leads: number;
  segments: number;
  leadSegments: number;
  /** Outgoing messages already sent. The move never sends a message. */
  sent: number;
  /** Pilot leads with map coordinates. */
  pilotCoordinates: number;
  /** Leads held back from every send until Patria orders a release. */
  held: number;
  /** Application tables present after the move. */
  tables: number;
}

export interface CrmMigrationStatus {
  state: CrmMigrationState;
  /** A snapshot of the data before the last import can be restored. */
  hasBackup: boolean;
  /** Verified counts. Present only in the done state. */
  counts: CrmMigrationCounts | null;
  /** Non-null only in the failed state. Never a message, path, or secret. */
  reason: CrmMigrationReason | null;
}

/**
 * Write actions on the Studio surface. The renderer sends ids and choices
 * from fixed lists only. SQL stays in the main process. Approving a draft
 * moves it to the queue. It never sends a message.
 */
export type CrmStudioStageReason =
  | "asked-to-stop"
  | "wrong-number"
  | "not-interested"
  | "asked-later"
  | "busy-now"
  | "waiting-decision"
  | "other";

export type CrmStudioActionReason =
  | "inactive"
  | "invalid-input"
  | "lead-not-found"
  | "segment-not-found"
  | "draft-not-found"
  | "reason-required"
  | "lead-held"
  | "lead-blocked"
  | "lead-optout"
  | "kill-switch"
  | "rule-changed"
  | "draft-not-pending"
  | "already-in-segment"
  | "not-in-segment"
  | "unknown";

export interface CrmStudioActionResult {
  done: boolean;
  /** Null when the action is done. A plain code, never a message or path. */
  reason: CrmStudioActionReason | null;
}

export interface CrmStudioSetStageInput {
  leadId: string;
  stage: CrmStudioStage;
  /** Required for tunda and blokir. A choice from the fixed list. */
  reason: CrmStudioStageReason | null;
}

export interface CrmStudioLeadSegmentInput {
  leadId: string;
  segmentId: string;
}

export interface CrmStudioDraftInput {
  draftId: string;
}

/**
 * The six CRM MCP plugins on this computer. Local only, like activation.
 * No token, no path, and no loopback address crosses IPC.
 */
export type CrmMcpPluginId =
  | "crm-scrape"
  | "crm-segment"
  | "crm-followup"
  | "crm-channels"
  | "crm-memory"
  | "crm-dashboard";

export type CrmMcpPluginState = "inactive" | "starting" | "active" | "failed";

export type CrmMcpPluginReason =
  | "component-missing"
  | "gateway-disconnected"
  | "health-mismatch"
  | "license-expired"
  | "unknown";

export interface CrmMcpPluginRow {
  id: CrmMcpPluginId;
  state: CrmMcpPluginState;
  /** Non-null only in the failed state. */
  reason: CrmMcpPluginReason | null;
  toolCount: number;
}

export interface CrmMcpPluginsStatus {
  plugins: CrmMcpPluginRow[];
  /** Tools ready now, from active plugins only. It is 39 when all are active. */
  totalTools: number;
}

/**
 * The CRM job queue on this computer. Local only, like activation. Jobs run
 * one by one in the worker. Drafts stop at drafts and nothing is sent.
 * Scrape jobs park in jeda until the scrape path is decided. No token, no
 * path, and no loopback address crosses IPC. The job payload never crosses.
 */
export type CrmJobKind =
  | "segment"
  | "score-tag"
  | "draft-followup"
  | "campaign-run"
  | "campaign-batch"
  | "tunda-sweep"
  | "import-csv"
  | "scrape-contract"
  | "whatsapp-dispatch"
  | "scrape"
  | "enrichment"
  | "posting";

/** Queue states, in the words the database stores. */
export type CrmJobState = "antre" | "berjalan" | "jeda" | "selesai" | "gagal" | "dibatalkan";

/** Stable reason codes. Each one has one plain sentence in the panel. */
export type CrmJobReason =
  | "scrape_awaiting_verdict"
  | "scrape_reset"
  | "enrichment_awaiting_verdict"
  | "scrape_consent_required"
  | "scrape_force_required"
  | "scrape_robots_disallowed"
  | "scrape_not_html"
  | "scrape_host_cooldown"
  | "scrape_rate_limited"
  | "scrape_blocked"
  | "scrape_no_target"
  | "scrape_http_error"
  | "scrape_fetch_failed"
  | "scrape_linkedin_manual_only"
  | "scrape_response_too_large"
  | "enrichment_no_website"
  | "enrichment_not_implemented"
  | "dispatch_refused_empty_allowlist"
  | "dispatch_via_main_only"
  | "lead_held"
  | "lead_blocked"
  | "lead_not_found"
  | "campaign_not_found"
  | "campaign_has_no_segment"
  | "batch_awaiting_approval"
  | "batch_kill_switch"
  | "batch_quiet_hours"
  | "batch_waiting_previous"
  | "batch_previous_failed"
  | "batch_global_kill_switch"
  | "lead_optout"
  | "use_campaign_batch"
  | "posting_not_connected"
  | "posting_kill_switch"
  | "posting_cap_reached"
  | "posting_retry"
  | "posting_outside_window"
  | "posting_missed"
  | "posting_failed"
  | "invalid_input"
  | "invalid_csv"
  | "too_many"
  | "unknown_source"
  | "unknown_job"
  | "job_timeout"
  | "job_claim_lost"
  | "worker_interrupted"
  | "gateway_unavailable"
  | "internal_error"
  | "unknown";

/** Scrape sources the scrape all action can queue. Fixed list, no free text. */
export type CrmScrapeSource =
  | "maps"
  | "wa_group"
  | "fb_group"
  | "tg_group"
  | "telegram"
  | "instagram"
  | "threads"
  | "tiktok"
  | "facebook";

/** Route a scrape job used. Fixed list, no free text. */
export type CrmScrapeRoute = "official_api" | "apify" | "direct";

/** Why an earlier route did not run. Plain codes only, never a message. */
export type CrmScrapeRouteReason =
  | "official_api_not_available"
  | "official_api_not_connected"
  | "official_api_connected"
  | "official_api_not_applicable"
  | "official_api_no_target"
  | "official_api_unauthorized"
  | "official_api_forbidden"
  | "official_api_rate_limited"
  | "official_api_timeout"
  | "official_api_network"
  | "official_api_http_error"
  | "official_api_bad_response"
  | "apify_not_connected"
  | "apify_connected"
  | "apify_not_applicable"
  | "apify_actor_not_configured"
  | "apify_unauthorized"
  | "apify_forbidden"
  | "apify_rate_limited"
  | "apify_timeout"
  | "apify_network"
  | "apify_http_error"
  | "apify_bad_response"
  | "apify_run_failed";

/**
 * The plain result of one scrape job for the local page. Route used, why an
 * earlier route was passed over, the wait between requests, and counts.
 * No URL, host, path, token, or payload crosses.
 */
export interface CrmJobScrapeResult {
  route: CrmScrapeRoute;
  fallbacks: { route: CrmScrapeRoute; reason: CrmScrapeRouteReason }[];
  intervalMode: "manual" | "random" | null;
  intervalMs: number | null;
  intervalsUsed: number[];
  found: number;
  inserted: number;
  duplicates: number;
  failed: number;
}

export interface CrmJobRow {
  id: string;
  kind: CrmJobKind;
  /** Registered source of a scrape job. Null for every other kind. */
  source: CrmScrapeSource | null;
  /** Registered group name of a scrape job, at most 120 chars. Null when none. */
  group: string | null;
  state: CrmJobState;
  /** A plain code, never a message, path, or payload. */
  reason: CrmJobReason | null;
  /** How many times the runner claimed this job. */
  attempts: number;
  createdAt: string;
  finishedAt: string | null;
  /** Plain scrape result. Null for other kinds and jobs without a result. */
  result: CrmJobScrapeResult | null;
}

export interface CrmJobCounts {
  antre: number;
  berjalan: number;
  jeda: number;
  selesai: number;
  gagal: number;
  dibatalkan: number;
  total: number;
}

export interface CrmJobsStatus {
  state: CrmStudioDataState;
  /** The newest jobs first, at most 20. Empty outside the active state. */
  jobs: CrmJobRow[];
  counts: CrmJobCounts;
  /** Runner health. Consecutive poll failures back off in bounded stages
   * and stay visible here instead of retrying silently. */
  runner: {
    health: "ok" | "degraded" | "down" | "unknown";
    pollFailures: number;
    backoffMs: number;
  };
}

/**
 * One press of scrape all. One job is queued per registered source or group
 * found in local leads, at most 20 new jobs per press. An active duplicate
 * in antre, berjalan, or jeda is skipped and counted. Targets past the cap
 * stay for a later press. Queued scrape jobs run through the route plan.
 * A job with no target address fails honestly and takes no data.
 */
export interface CrmScrapeAllResult {
  done: boolean;
  reason: "inactive" | "unknown" | null;
  /** Registered sources or groups found in local leads. */
  targets: number;
  /** New jobs queued by this press. */
  queued: number;
  /** Targets skipped because an active job already exists. */
  duplicates: number;
  /** Targets left for a later press because of the cap. */
  overLimit: number;
}

/** One queued job to cancel. A job id only. */
export interface CrmCancelJobInput {
  jobId: string;
}

/** Cancel result. Only an antre job can cancel. */
export interface CrmCancelJobResult {
  done: boolean;
  reason: "inactive" | "not-found" | "not-queued" | "unknown" | null;
}

/**
 * The group scrape state on this computer, for the reset confirmation.
 * Queued and paused scrape jobs are what a reset cancels. A running scrape
 * job is counted and never cancelled by reset. History is the finished
 * scrape jobs that stay readable. Counts only. No payload crosses.
 */
export interface CrmScrapeResetStatus {
  state: CrmStudioDataState;
  /** Scrape jobs waiting in antre. Reset cancels these. */
  queued: number;
  /** Scrape jobs parked in jeda. Reset cancels these. */
  paused: number;
  /** Scrape jobs running now. Reset never cancels these. */
  running: number;
  /** Finished scrape jobs in selesai, gagal, or dibatalkan. Kept as history. */
  history: number;
}

/**
 * One group scrape reset. Queued and paused scrape jobs become dibatalkan
 * with the scrape_reset reason, so their targets are free for scrape all
 * again and finished history stays readable. Leads, segments, campaigns,
 * drafts, and the WhatsApp session are never touched. Nothing is sent.
 * History counts the finished scrape jobs after the reset.
 */
export interface CrmResetScrapeResult {
  done: boolean;
  reason: "inactive" | "nothing-to-reset" | "running-only" | "unknown" | null;
  cancelledQueued: number;
  cancelledPaused: number;
  /** Scrape jobs still running after the reset. Never cancelled by reset. */
  running: number;
  /** Finished scrape jobs after the reset, kept as history. */
  history: number;
}

/**
 * The recorded force scrape choice and interval on this computer.
 * Force scrape is the explicit user choice to scrape directly when the
 * official API and Apify are not connected. It can be turned off at any
 * time. While it is off a job that falls to direct scrape parks and
 * takes no data. The manual interval is in milliseconds. Null means a
 * random interval per request inside the polite range. No token crosses.
 */
export interface CrmScrapeSettingsStatus {
  state: CrmStudioDataState;
  /** True only when the user turned force scrape on. */
  forceEnabled: boolean;
  /** True only after a fresh explicit confirmation in the panel. A legacy
   * granted choice never confirms itself. Direct scrape needs both. */
  forceConfirmed: boolean;
  /** When the force choice last changed, or null when never chosen. */
  forceChangedAt: string | null;
  /** Manual interval in milliseconds, or null for random per request. */
  intervalMs: number | null;
}

/** One force scrape change from the local page. No token. */
export interface CrmScrapeSettingsInput {
  forceEnabled: boolean;
  /** The explicit confirmation that comes with turning force on. */
  forceConfirmed: boolean;
  /** Null for random, else a polite manual interval in milliseconds. */
  intervalMs: number | null;
}

/**
 * Official API and Apify credentials for scrape routes. The user types a
 * credential in the app form and the main process seals it with the same
 * secure store cipher as the licence. The secret itself never comes back.
 * Status carries only the source name, whether a credential is connected,
 * and when it last changed. An agent can never read or write a credential.
 * Sources with no official lead API say so honestly and take no form.
 */
export type CrmScrapeCredentialSource = "maps" | "telegram" | "facebook" | "instagram" | "apify";

export interface CrmScrapeCredentialRow {
  source: CrmScrapeSource;
  /** True only when an official API route exists for this source. */
  hasOfficialApi: boolean;
  /** True only when a sealed credential for this source is stored. */
  connected: boolean;
  /** When the credential last changed, or null when never stored. */
  updatedAt: string | null;
}

export interface CrmScrapeCredentialsStatus {
  sources: CrmScrapeCredentialRow[];
  apify: {
    connected: boolean;
    /** Sources with a configured Apify actor. Names only, never actor ids. */
    actorSources: CrmScrapeSource[];
    updatedAt: string | null;
  };
}

/** One credential save from the local form. The secret goes one way only. */
export interface CrmScrapeCredentialInput {
  source: CrmScrapeCredentialSource;
  secret: string;
  /** Own account id where the official API needs one, else null. */
  accountId: string | null;
  /** Apify actor per source, only for the apify entry, else null. */
  actors: Partial<Record<CrmScrapeSource, string>> | null;
}

export interface CrmScrapeCredentialSaveResult {
  saved: boolean;
  reason: "storage" | "invalid" | null;
  status: CrmScrapeCredentialsStatus;
}

/** One credential delete from the local form. A source name only. */
export interface CrmScrapeCredentialDeleteInput {
  source: CrmScrapeCredentialSource;
}

export interface CrmScrapeCredentialDeleteResult {
  deleted: boolean;
  status: CrmScrapeCredentialsStatus;
}

/** Why a connection test failed. A plain code, never a message or URL. */
export type CrmScrapeCredentialTestReason =
  | "not_connected"
  | "unauthorized"
  | "forbidden"
  | "rate_limited"
  | "timeout"
  | "network"
  | "http_error"
  | "bad_response";

export interface CrmScrapeCredentialTestResult {
  ok: boolean;
  reason: CrmScrapeCredentialTestReason | null;
}

/**
 * Campaign batches on this computer. One batch is one queued job. Batches
 * run in order with the recorded batch size. The first batch needs explicit
 * approval in Studio. Later batches follow the recorded rule without new
 * approval while the rule stays the same. The kill switch holds the next
 * batches. Quiet hours hold a batch until the next window. Test mode sends
 * nothing, so sent stays 0. Held, blocked, and opt out leads never enter a
 * batch. Counts and plain states only. No payload crosses.
 */
export type CrmBatchState = "antre" | "menunggu-approval" | "berjalan" | "selesai" | "ditahan" | "gagal";
export type CrmBatchReason =
  | "batch_awaiting_approval"
  | "batch_kill_switch"
  | "batch_quiet_hours"
  | "batch_waiting_previous"
  | "batch_previous_failed"
  | "batch_global_kill_switch"
  | "unknown"
  | null;

export interface CrmBatchCampaign {
  id: string;
  name: string;
  batchSize: number;
  killSwitch: boolean;
  approved: boolean;
}

export interface CrmBatchRow {
  campaignId: string;
  campaignName: string;
  batchNo: number;
  batchSize: number;
  state: CrmBatchState;
  reason: CrmBatchReason;
  drafted: number;
  refusedHeld: number;
  refusedBlocked: number;
  refusedOptout: number;
  sent: number;
}

export interface CrmBatchesStatus {
  state: CrmStudioDataState;
  campaigns: CrmBatchCampaign[];
  batches: CrmBatchRow[];
}

export interface CrmPlanBatchesInput {
  campaignId: string;
  batchSize: number;
}

export interface CrmPlanBatchesResult {
  done: boolean;
  reason: "inactive" | "not-found" | "no-segment" | "invalid" | "unknown" | null;
  batches: number;
  eligible: number;
  refusedHeld: number;
  refusedBlocked: number;
  refusedOptout: number;
}

export interface CrmBatchActionInput {
  campaignId: string;
}

export interface CrmKillSwitchInput {
  campaignId: string;
  on: boolean;
}

export interface CrmBatchActionResult {
  done: boolean;
  reason: "inactive" | "not-found" | "unknown" | null;
}

/**
 * The 14 day Tunda sweep on this computer. A lead in the Tunda stage for
 * 14 days or more returns to Cold with the attention flag and one follow
 * up draft that stops at draft. The sweep runs on a schedule in the job
 * runner and by hand from this panel. Held, blocked, and opt out leads
 * are skipped and counted. Test mode sends nothing, so sent stays 0.
 * Counts and the last sweep state only. No payload crosses.
 */
export interface CrmTundaSweepStatus {
  state: CrmStudioDataState;
  /** Tunda leads that have not reached 14 days yet. */
  notDue: number;
  /** Tunda leads due now that can return with a draft. */
  due: number;
  /** Drafts the last finished sweep made. */
  drafted: number;
  /** Due leads skipped because they are held. */
  skippedHeld: number;
  /** Blocked leads past 14 days that stay blocked. */
  skippedBlocked: number;
  /** Due leads skipped because they opted out. */
  skippedOptout: number;
  sent: number;
  /** State of the newest sweep job. Null when no sweep ran yet. */
  lastState: CrmJobState | null;
}

/** One press of run sweep now. At most one sweep waits or runs at a time. */
export interface CrmRunTundaSweepResult {
  done: boolean;
  reason: "inactive" | "already-queued" | "unknown" | null;
}

/** Why the payment dashboard gate refused. Plain codes only. */
export type CrmPaymentGateReason = "not_configured" | "session_invalid" | "not_owner" | "email_unverified";

export type CrmPaymentApplicationStatus = "menunggu" | "terverifikasi" | "ditolak";

/**
 * One licence payment application. Reference, tier, contact, message,
 * status, and times only. No bank account data, no licence code, and
 * no proof file ever crosses.
 */
export interface CrmPaymentApplication {
  ref: string;
  tier: string;
  kontak: string;
  pesan: string | null;
  status: CrmPaymentApplicationStatus;
  createdAt: string;
  decidedAt: string | null;
}

/**
 * The payment dashboard list on this computer. The main process runs
 * the full owner gate on every call: a fresh account session from the
 * account service, an exact owner email match, and the verified claim
 * rule. Denied carries no list and no count. Inactive means CRM Studio
 * is not active. The owner email never crosses.
 */
export interface CrmPaymentApplications {
  state: "allowed" | "denied" | "inactive";
  reason: CrmPaymentGateReason | null;
  applications: CrmPaymentApplication[];
}

/**
 * Scheduled posting on this computer. Phase 1 channels are Threads,
 * Telegram, and WhatsApp groups. Facebook, Instagram, LinkedIn, and
 * TikTok are not built and read as not available. A draft never
 * publishes. Approval is explicit and separate from batch rule approval
 * and draft message approval. The posting window is 09.00 to 20.00 WIB,
 * an extra window inside the batch active hours 08.00 to 21.00 WIB.
 * One shared send gate holds the global kill switch and the daily cap
 * per channel. No platform token crosses IPC.
 */
export type CrmPostingChannel = "threads" | "telegram" | "whatsapp";
export type CrmPostingUnavailableChannel = "facebook" | "instagram" | "linkedin" | "tiktok";
export type CrmPostingState = "draf" | "menunggu" | "menerbitkan" | "terbit" | "gagal" | "dibatalkan" | "terlewat";

export interface CrmPostingRow {
  id: string;
  channel: CrmPostingChannel;
  target: string;
  body: string;
  mediaName: string | null;
  publishAt: string;
  state: CrmPostingState;
  postId: string | null;
  postUrl: string | null;
  publishedAt: string | null;
  late: boolean;
  attempts: number;
  error: string | null;
}

export interface CrmPostingChannelStatus {
  channel: CrmPostingChannel | CrmPostingUnavailableChannel;
  available: boolean;
  connected: boolean;
  capUsedToday: number;
}

export interface CrmPostingStatus {
  state: CrmStudioDataState;
  channels: CrmPostingChannelStatus[];
  schedules: CrmPostingRow[];
  gate: { killSwitch: boolean; capHarian: number };
}

export interface CrmPostingInput {
  channel: CrmPostingChannel;
  target: string;
  body: string;
  mediaName: string | null;
  publishAt: string;
  approve: boolean;
}

export interface CrmPostingUpdateInput {
  id: string;
  target: string;
  body: string;
  mediaName: string | null;
  publishAt: string;
}

export interface CrmPostingIdInput {
  id: string;
}

export interface CrmPostingResult {
  done: boolean;
  reason:
    | "inactive"
    | "invalid"
    | "duplicate"
    | "not-found"
    | "not-draft"
    | "outside-window"
    | "media-not-allowed"
    | "unknown"
    | null;
  id: string | null;
}

export interface CrmSendGateInput {
  killSwitch: boolean;
  capHarian: number;
}

export type ExternalDestination =
  | "opencode-install"
  | "opencode-auth"
  | "agent-setup"
  | "claude-install"
  | "feedback"
  // The GitHub bug report form, from the Help menu, with the version and the system filled in.
  | "report-problem"
  | "message"
  // The release notes, the guides and the Discord community of BINDER, from the Help menu of the window rail.
  // The community card of the sidebar also opens Discord.
  | "changelog"
  | "guides"
  | "discord"
  // The BINDER repository, from the toast that asks for a GitHub star.
  | "github"
  // The BINDER account on X, from the community card of the sidebar and the social toast.
  | "x"
  // The BINDER profiles and community that the social toast asks the user to follow or join.
  | "threads"
  | "instagram"
  | "tiktok"
  | "facebook"
  | "linkedin"
  | "reddit"
  // The pages that start a post about BINDER, from the social toast. Main writes the first post
  // in the app language.
  | "x-post"
  | "threads-post"
  | "linkedin-post"
  | "reddit-post"
  | "facebook-post"
  | "instagram-post"
  | "tiktok-post"
  // The x.ai marketplace listing of the Grok Bot agent that exports agents for BINDER.
  | "grok-bot-export"
  // The email for a hosted server plan that the add server dialog does not have, such as a Mac.
  | "hosted-server-contact"
  // The download page, from "Update required" when this install cannot update itself.
  | "download"
  // Not a page: the macOS pane that grants BINDER screen recording. It is here rather than behind
  // its own endpoint because the destination is still a fixed address the renderer only names.
  | "mac-screen-recording";

export interface EmailWindowTarget {
  serverId: string;
}

export interface HostUpdateEarlyAccess {
  earlyAccess: boolean;
  stagedRollout: boolean;
}
