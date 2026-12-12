# CRM foundation integration interface

Status: integrated into the Electron main process on branch `binder` after the OpenBot v0.88.0 rebase merge. The runtime, database gateway, IPC contract, preload decoding, i18n panel, licence gate, redacted child logs, and PGlite packaging configuration are wired. Tahap 3 Kelompok A adds the WhatsApp gateway service and its main process client, proven against a fake gateway contract and an isolated real WAHA NOWEB instance. Kelompok B adds the in app QR linking surface: link IPC, strict preload decoding, an honest link state machine, and the QR panel on the local CRM Studio page, proven against the fake gateway. No real QR scan or number pairing has happened yet. That gate waits for Patria with a test phone. Installer compilation, live Postgres data migration, Mac clean install gates, Python runtime packaging, the full three column Studio, six Python MCP skill servers, and WAHA bundle packaging remain held for their own stages.

## Modules

| Module | Path | Owns |
|---|---|---|
| Database | `plugins/crm-studio/foundation/database/` | One PGlite instance, one serial queue, 18 CRM tables, vector extension, migrations, dump and restore, health |
| Supervisor | `plugins/crm-studio/foundation/supervisor/` | Service order, health checks, bounded restart, rollback, honest aggregate status |
| Activation frame | `src/renderer/src/features/crm/activation/` | Four status states, one primary action, plain recovery reasons, injected port and text |
| WhatsApp link panel | `src/renderer/src/features/crm/whatsapp/` | Five link states, QR drawn in the app, bounded scan polling, one primary action, plain recovery reasons, injected port and text |

## Ownership

The Electron main process owns one CRM foundation runtime for the local computer. It creates the database service and the supervisor. It registers the supervisor services in dependency order. It stops them in reverse order during app shutdown. It calls the supervisor synchronous child cleanup only on the final exit path.

The renderer never opens the database. The renderer never starts a child process. The renderer receives status through validated IPC. It sends activate, retry, recover, and open commands through the preload bridge.

Activation is local to this computer because the bundled services run on this computer. The page gate must state that reason. Joined servers keep the current CRM surface and do not show local activation as if it controlled the joined host.

## Runtime layout

The main process passes explicit paths. Modules do not guess user data locations.

```text
<userData>/crm-studio/
  database/          PGlite data directory
  backups/           pre migration and manual dumps
  runtime/           sockets, pid records, service state
  logs/              redacted service logs
  whatsapp/          WAHA session store and media files (files/ inside)
```

The database lock file sits beside `database/` as `database.lock`. Only one app instance may own it. A stale lock from a dead process may be taken over. A live owner returns a structured locked failure.

## Service graph

Register services in this order. Dependents start only after dependency health passes.

1. `crm-database`
2. `crm-worker`
3. `crm-gateway`
4. `crm-whatsapp` (depends on `crm-database` and `crm-gateway`)
5. `crm-studio-ui`
6. `crm-mcp`

The database service may run in the main process through `createCrmDatabase`. The supervisor still owns its lifecycle through an adapter. Other services run as child processes. Each child that needs a port receives a dynamic loopback port through `BINDER_SERVICE_PORT`. No service binds a public interface.

Health checks are real requests or real database queries. A process that only exists is not active. The aggregate status is active only when every required service is active.

## WhatsApp gateway

`crm-whatsapp` runs WAHA with the NOWEB engine as a sidecar child through the existing spawner: Electron `utilityProcess` when packaged, system node in development. The supervisor allocates a dynamic loopback port. WAHA itself binds every interface (`app.listen(port)` with no host, and no env sets the bind host), so the child starts through `src/main/crm-whatsapp-launcher.ts`, which forces `127.0.0.1` on every TCP listen, including the string port WAHA passes, before loading the WAHA entry named by `BINDER_WAHA_ENTRY`. The app resolves the entry from `resources/waha/dist/main.js` when packaged, or an explicit development path; without a bundle the service fails honestly and activation reports the failure instead of a gateway that is not there.

Environment is set explicitly: `WHATSAPP_DEFAULT_ENGINE=NOWEB`, `WAHA_API_KEY`, `WHATSAPP_API_PORT`, `WHATSAPP_API_HOSTNAME=127.0.0.1`, `WAHA_BASE_URL` on loopback, `WAHA_LOCAL_STORE_BASE_DIR=<userData>/crm-studio/whatsapp`, `WHATSAPP_FILES_FOLDER` inside it, and dashboard plus Swagger disabled. Health is a real `GET /ping` plus an authenticated `GET /api/sessions`. Restart is bounded by the supervisor; stop is SIGTERM with SIGKILL after the stop timeout.

The API key is random per install. It is sealed with the same secure store cipher as the licence into `whatsapp-api-key.enc`, or stored mode 0600 under `runtime/` when the cipher cannot persist. It travels only in the child environment and main process request headers, is registered with log redaction, and never enters a status payload, the UI, or a log.

Activation starts the gateway process only. It creates no WhatsApp session and pairs no number. WAHA restarts a previously paired session from its own store on boot. The main process client (`src/main/crm-whatsapp.ts`) offers session status, explicit session start with a loopback webhook receiver (per activation secret header, body cap), raw QR payload, guarded text send, group and participant lists for scrape, and polling fallback. The send guard defaults to test mode: only configured test numbers pass, an empty allowlist refuses every send before dispatch, and open mode exists only when a caller configures it explicitly. Nothing in the app configures open mode yet, so lead dispatch stays locked. WAHA persists the webhook URL and secret in its session store, so after a restart the config must be re-applied by an explicit session start; stale posts are rejected by the secret check and polling covers the gap.

Linking is explicit. Activation creates no session. The link state machine in the runtime maps the gateway session to five honest states: `unlinked` (no session), `waiting-scan` (starting or scan QR code, with the raw QR text for display), `connected` (working), `disconnected` (stopped, pairing may still be valid), and `failed` with one reason code per cause (`gateway-inactive`, `gateway-unreachable`, `session-failed`, `passkey-required`, `unlink-incomplete`, `unknown`) and one recovery action per reason in the panel. Starting a stopped session re-applies the webhook config through session create and falls back to the start endpoint. Recovering a failed session logs it out, deletes it, and creates a fresh one, so the QR is new. Unlinking asks for confirmation in the panel, then logs out and deletes the session. CRM data is not touched. When logout fails but delete succeeds, the state is `failed` with `unlink-incomplete`, because the phone may still list the linked device.

The panel polls the status every 2.5 seconds only while waiting for a scan, at most 120 times. A rotated QR and the connected state arrive through that poll. When the bound is reached the QR is hidden and a refresh button continues, so a stale code never looks scannable. Polling stops on any other state and when the panel closes. After the scan, a main process watcher re-reads the session every 15 seconds while waiting or connected, so a phone side unlink or a gateway failure reaches the panel by event. The watcher stops on any other state and when the runtime stops. Stopping the runtime while waiting or connected emits `failed` with `gateway-inactive`. The session itself stays in the gateway store and returns on the next activation.

Proof: `scripts/crm-whatsapp-contract-e2e.ts` runs a fake WAHA gateway through the real runtime, supervisor, and launcher. `scripts/crm-whatsapp-link-e2e.ts` proves the link flow through the same stack: no session from activation, explicit start waiting with a QR, QR rotation, connected, watcher failure with reason, fresh relink, disconnect to unlinked, disconnected then reconnect with pairing kept, payloads with no API key, data path, or webhook secret, and honest `gateway-inactive` while CRM Studio is inactive. `scripts/crm-whatsapp-engine-proof.ts` runs the real WAHA NOWEB entry isolated on a separate port with a temporary store and its own key, creates no session, and verifies ping, authenticated health, empty session list, dashboard and Swagger off, loopback-only listening sockets, and a clean stop.

## Database access for other processes

Python workers, MCP servers, and Studio UI must not open the PGlite files. The main process exposes one local database gateway. The gateway accepts a small versioned request shape and forwards it to `database.client(name)`.

```ts
type CrmDatabaseRequest =
  | { version: 1; kind: "health" }
  | { version: 1; kind: "query"; sql: string; params: unknown[] }
  | { version: 1; kind: "execute"; sql: string; params: unknown[] }
  | { version: 1; kind: "transaction"; statements: Array<{ sql: string; params: unknown[] }> };
```

The gateway transport is a local socket or an authenticated loopback endpoint chosen during integration. It must reject remote callers. It must cap request size and statement count. It must redact parameters from logs. SQL text is trusted only from bundled CRM code, never from renderer input.

Dump and restore stay main process operations. The renderer may request them through narrow commands. It never receives a file path that it can choose freely.

## IPC contract

Extend the released `CrmStudioStatus` instead of creating a second status vocabulary. Keep old reason codes. Add `starting` and the new reason codes from the activation catalog.

```ts
interface CrmActivationStatus {
  state: "inactive" | "starting" | "active" | "failed";
  reason:
    | "unreachable"
    | "wrong-service"
    | "timeout"
    | "port-in-use"
    | "storage-full"
    | "data-unreadable"
    | "license-expired"
    | "unknown"
    | null;
  services: Array<{
    id: string;
    state: "inactive" | "starting" | "active" | "failed";
    reason: string | null;
  }>;
}
```

Commands:

| Command | Main process action |
|---|---|
| `app:get-crm-activation` | Return the current supervisor snapshot |
| `app:activate-crm` | Check licence, then start the service graph once |
| `app:retry-crm-activation` | Restart the failed graph from a clean partial state |
| `app:recover-crm-activation` | Run the named recovery for the current reason |
| `app:open-crm-studio` | Open the in app Studio surface only when active |
| `app:get-crm-whatsapp-link` | Return the WhatsApp link state, with the QR while waiting |
| `app:start-crm-whatsapp-link` | Start linking explicitly, or reconnect or relink by state |
| `app:get-crm-whatsapp-qr` | Return the link state with a fresh QR while waiting |
| `app:disconnect-crm-whatsapp-link` | Log out and delete the WhatsApp session |

Add a status change event after the first snapshot. Validate every payload in preload. Keep sender validation and navigation policy unchanged.

The WhatsApp link payload is `{ state, reason, qr }` and nothing else. The reason is non-null only in the failed state. The QR text is non-null only while waiting for a scan, is at most 4096 characters, and goes only to the window that asked. The `app:crm-whatsapp-link-status` event carries state and reason only, with `qr` always null, because the QR is itself a pairing credential. The preload decoder is strict: an extra field, a wrong state and reason or QR combination, or an oversized QR rejects the whole payload. Link operations are serialized in the main process, so a double press or a start racing a disconnect cannot interleave logout, delete, and create. Every gateway error becomes a reason code. No error text crosses IPC.

## Licence gate

Activation checks the annual channel licence before any service starts. The owner account is exempt. A missing or expired licence returns `license-expired` and starts nothing. Licence secrets stay in the existing secure store. Status payloads never carry licence keys, account handles, or tokens.

## Renderer connection

The activation port is built from the IPC commands in `CrmActivationSection.tsx`. It maps the IPC snapshot to `ActivationState` without renaming reason codes and supplies `CrmActivationText` from i18n keys under `crm.activation.*` in English and Indonesian. Other locales are recorded in `packages/i18n/untranslated.json`. `activation.css` is imported by the renderer style cascade. The panel replaces the old launch status on the local CRM Studio page only. Joined servers and web clients keep the previous surface. One story exists per status. The machine smoke lives at `scripts/crm-activation-smoke.ts`. The DOM panel test remains beside the panel as a narrow proof, and `scripts/crm-studio-activation-e2e.ts` proves the integrated runtime on synthetic data.

The panel keeps one primary action. Inactive shows activate. Starting shows a busy action and blocks a second press. Active shows open. Failed shows the one recovery action for the reason.

The WhatsApp link panel sits below the activation panel on the same local page, behind the same local only gate, with the reason written at the gate in `MarketplaceModal.tsx` and in the marketplace model. Joined servers and the web client keep the previous CRM surface and get no link panel. The panel shows the three plain steps (open WhatsApp on the phone, choose Linked Devices, point the camera), draws the QR with the existing `QrCode` component from `@openbot/ui`, and keeps one primary action per state: link, refresh QR, unlink with an inline confirm, reconnect, or the one recovery action for the failure reason. Text lives under `crm.whatsapp.*` in English and Indonesian, 42 keys per language. Other locales are recorded in `packages/i18n/untranslated.json`. One story exists per link state. The DOM panel test sits beside the panel.

## Failure and rollback

A failed start stops services that already started, in reverse order. The database keeps its data and its pre migration backup. A failed migration leaves the previous schema version recorded and the backup available. The user sees one plain reason and one recovery action. Technical detail goes to redacted logs.

Restart is bounded. A service that keeps failing ends in failed state. The supervisor does not restart forever. A dependent service stops with `dependency_failed` when its dependency cannot stay active.

## Packaging points

PGlite and pgvector are in the app dependency graph. `electron-builder.yml` unpacks the service host and the PGlite packages so WASM and data assets keep real paths. No installer was compiled in this integration step, so installer size and packaged asset loading still need their own measured gate. Python runtime packaging remains a later stage. The current Studio UI child serves a local counts page, the worker polls queue counts and sends nothing, and the MCP child serves read only health and counts tools.

## Integration state

1. Database and supervisor construction is in the main process behind a local only gate.
2. The versioned authenticated loopback database gateway serves worker, Studio UI, and MCP children. They do not open PGlite files.
3. IPC contract, preload decoding, status event, renderer port, i18n, and local panel are wired.
4. The six service graph is registered in dependency order with reverse stop and partial rollback.
5. WhatsApp link IPC, strict preload decoding, the link state machine, the main process watcher, and the QR panel are wired on the local page only.
6. Clean install and upgrade gates on Mac still wait for Patria to activate the Mac.
7. Windows user experience remains unproven without a real Windows machine.

## Deliberately held

Installer compilation and measurement, version bump, live Postgres data migration, Mac steps, WAHA bundle packaging into resources (including native dependency rebuild for the Electron ABI), a real QR scan and number pairing gate with Patria and a test phone, Python runtime packaging, the full three column Studio UI, six Python MCP skill servers and agent registration, channel dispatch beyond the test number guard, and a licence code entry screen. A plain licence provisioning file is sealed with the existing secure store cipher and removed when that cipher can persist. Each held item waits for its own stage or verdict.
