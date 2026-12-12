# CRM foundation integration interface

Status: standalone Tahap 2 modules. Nothing in this document is wired into the released app yet. The rebase position still waits for Patria. Integration after that verdict connects these contracts. It does not rewrite the modules.

## Modules

| Module | Path | Owns |
|---|---|---|
| Database | `plugins/crm-studio/foundation/database/` | One PGlite instance, one serial queue, 18 CRM tables, vector extension, migrations, dump and restore, health |
| Supervisor | `plugins/crm-studio/foundation/supervisor/` | Service order, health checks, bounded restart, rollback, honest aggregate status |
| Activation frame | `src/renderer/src/features/crm/activation/` | Four status states, one primary action, plain recovery reasons, injected port and text |

## Ownership after integration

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

Python workers, MCP servers, and Studio UI must not open the PGlite files. The main process exposes one local database gateway after integration. The gateway accepts a small versioned request shape and forwards it to `database.client(name)`.

```ts
type CrmDatabaseRequest =
  | { version: 1; kind: "health" }
  | { version: 1; kind: "query"; sql: string; params: unknown[] }
  | { version: 1; kind: "execute"; sql: string; params: unknown[] }
  | { version: 1; kind: "transaction"; statements: Array<{ sql: string; params: unknown[] }> };
```

The gateway transport is a local socket or an authenticated loopback endpoint chosen during integration. It must reject remote callers. It must cap request size and statement count. It must redact parameters from logs. SQL text is trusted only from bundled CRM code, never from renderer input.

Dump and restore stay main process operations. The renderer may request them through narrow commands. It never receives a file path that it can choose freely.

## IPC contract to add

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

Build the real activation port from the IPC commands. Map the IPC snapshot to `ActivationState` without renaming reason codes. Supply `CrmActivationText` from i18n keys under `crm.activation.*`. Move `activation.css` into the renderer style cascade. Add the panel to the local CRM surface and replace the old information text. Add one story per status from the existing fixtures. Move the machine smoke to `scripts/` and merge the DOM test into the integration E2E, as the activation README records.

The panel keeps one primary action. Inactive shows activate. Starting shows a busy action and blocks a second press. Active shows open. Failed shows the one recovery action for the reason.

## Failure and rollback

A failed start stops services that already started, in reverse order. The database keeps its data and its pre migration backup. A failed migration leaves the previous schema version recorded and the backup available. The user sees one plain reason and one recovery action. Technical detail goes to redacted logs.

Restart is bounded. A service that keeps failing ends in failed state. The supervisor does not restart forever. A dependent service stops with `dependency_failed` when its dependency cannot stay active.

## Packaging points

Add the PGlite and pgvector packages to the app dependency graph only during integration. Unpack WASM assets where Electron packaging requires it. Measure the installer again after that change. Bundle the Python runtime, gateway, Studio UI, and MCP servers in their own stages. The foundation modules have no installer side effect today.

## Integration sequence after the rebase verdict

1. Reapply or merge these standalone folders first. They have no main process edits.
2. Add database and supervisor construction to the main process behind a local only gate.
3. Add the database gateway for bundled workers and MCP servers.
4. Add IPC contract, preload decoding, and renderer port.
5. Add i18n keys and the panel to the local CRM surface.
6. Register gateway, Studio UI, worker, and MCP services as their stages land.
7. Run clean install and upgrade gates on Mac after Patria activates the Mac.
8. Run Windows CI smoke. Record plainly that Windows user experience remains unproven without a real Windows machine.

## Deliberately held

Main process wiring, IPC contract changes, preload decoding, i18n catalog keys, page placement, licence enforcement, database gateway transport, child log capture with redaction, gateway session handling, Studio UI serving, Python runtime packaging, data migration from the live Postgres stack, and installer packaging. Each item waits for the rebase order or its own stage.
