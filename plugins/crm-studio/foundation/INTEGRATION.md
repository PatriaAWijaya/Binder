# CRM foundation integration interface

Status: integrated into the Electron main process on branch `binder` after the OpenBot v0.88.0 rebase merge. The runtime, database gateway, IPC contract, preload decoding, i18n panel, licence gate, redacted child logs, and PGlite packaging configuration are wired. Installer compilation, live Postgres data migration, Mac clean install gates, Python runtime packaging, the full three column Studio, six Python MCP skill servers, and the WhatsApp gateway remain held for their own stages.

## Modules

| Module | Path | Owns |
|---|---|---|
| Database | `plugins/crm-studio/foundation/database/` | One PGlite instance, one serial queue, 18 CRM tables, vector extension, migrations, dump and restore, health |
| Supervisor | `plugins/crm-studio/foundation/supervisor/` | Service order, health checks, bounded restart, rollback, honest aggregate status |
| Activation frame | `src/renderer/src/features/crm/activation/` | Four status states, one primary action, plain recovery reasons, injected port and text |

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
  whatsapp/          gateway session data, added in Tahap 3
```

The database lock file sits beside `database/` as `database.lock`. Only one app instance may own it. A stale lock from a dead process may be taken over. A live owner returns a structured locked failure.

## Service graph

Register services in this order. Dependents start only after dependency health passes.

1. `crm-database`
2. `crm-worker`
3. `crm-gateway`
4. `crm-studio-ui`
5. `crm-mcp`

The database service may run in the main process through `createCrmDatabase`. The supervisor still owns its lifecycle through an adapter. Other services run as child processes. Each child that needs a port receives a dynamic loopback port through `BINDER_SERVICE_PORT`. No service binds a public interface.

Health checks are real requests or real database queries. A process that only exists is not active. The aggregate status is active only when every required service is active.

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

Add a status change event after the first snapshot. Validate every payload in preload. Keep sender validation and navigation policy unchanged.

## Licence gate

Activation checks the annual channel licence before any service starts. The owner account is exempt. A missing or expired licence returns `license-expired` and starts nothing. Licence secrets stay in the existing secure store. Status payloads never carry licence keys, account handles, or tokens.

## Renderer connection

The activation port is built from the IPC commands in `CrmActivationSection.tsx`. It maps the IPC snapshot to `ActivationState` without renaming reason codes and supplies `CrmActivationText` from i18n keys under `crm.activation.*` in English and Indonesian. Other locales are recorded in `packages/i18n/untranslated.json`. `activation.css` is imported by the renderer style cascade. The panel replaces the old launch status on the local CRM Studio page only. Joined servers and web clients keep the previous surface. One story exists per status. The machine smoke lives at `scripts/crm-activation-smoke.ts`. The DOM panel test remains beside the panel as a narrow proof, and `scripts/crm-studio-activation-e2e.ts` proves the integrated runtime on synthetic data.

The panel keeps one primary action. Inactive shows activate. Starting shows a busy action and blocks a second press. Active shows open. Failed shows the one recovery action for the reason.

## Failure and rollback

A failed start stops services that already started, in reverse order. The database keeps its data and its pre migration backup. A failed migration leaves the previous schema version recorded and the backup available. The user sees one plain reason and one recovery action. Technical detail goes to redacted logs.

Restart is bounded. A service that keeps failing ends in failed state. The supervisor does not restart forever. A dependent service stops with `dependency_failed` when its dependency cannot stay active.

## Packaging points

PGlite and pgvector are in the app dependency graph. `electron-builder.yml` unpacks the service host and the PGlite packages so WASM and data assets keep real paths. No installer was compiled in this integration step, so installer size and packaged asset loading still need their own measured gate. Python runtime packaging remains a later stage. The current Studio UI child serves a local counts page, the worker polls queue counts and sends nothing, and the MCP child serves read only health and counts tools.

## Integration state

1. Database and supervisor construction is in the main process behind a local only gate.
2. The versioned authenticated loopback database gateway serves worker, Studio UI, and MCP children. They do not open PGlite files.
3. IPC contract, preload decoding, status event, renderer port, i18n, and local panel are wired.
4. The five service graph is registered in dependency order with reverse stop and partial rollback.
5. Clean install and upgrade gates on Mac still wait for Patria to activate the Mac.
6. Windows user experience remains unproven without a real Windows machine.

## Deliberately held

Installer compilation and measurement, version bump, live Postgres data migration, Mac steps, WhatsApp gateway session handling, Python runtime packaging, the full three column Studio UI, six Python MCP skill servers and agent registration, channel dispatch, and a licence code entry screen. A plain licence provisioning file is sealed with the existing secure store cipher and removed when that cipher can persist. Each held item waits for its own stage or verdict.
