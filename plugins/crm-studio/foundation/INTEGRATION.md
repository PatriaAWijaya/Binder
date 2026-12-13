# CRM foundation integration interface

Status: integrated into the Electron main process on branch `binder` after the OpenBot v0.88.0 rebase merge. The runtime, database gateway, IPC contract, preload decoding, i18n panel, licence gate, redacted child logs, and PGlite packaging configuration are wired. Tahap 3 Kelompok A adds the WhatsApp gateway service and its main process client, proven against a fake gateway contract and an isolated real WAHA NOWEB instance. Kelompok B adds the in app QR linking surface: link IPC, strict preload decoding, an honest link state machine, and the QR panel on the local CRM Studio page, proven against the fake gateway. Kelompok C adds the licence code entry screen and prepares the WAHA sidecar packaging without compiling an installer. Tahap 4 Kelompok B makes crm-worker a real bundled Python sidecar with segment, score, draft, no send campaign, CSV import, and scrape contract jobs through the gateway write token. Tahap 4 Kelompok C registers the six CRM MCP plugins as a real crm-mcp sidecar with 39 tools. Tahap 4 Kelompok A adds the Studio surface inside the app: funnel summary, the lead table with stage and campaign filters, one lead detail, segments, campaigns, and follow up drafts, read through new local IPC and the version 1 database gateway with the crm-studio-ui read scope token: `scripts/waha-bundle.ts` prunes WAHA to a NOWEB production bundle for `resources/waha`, and `electron-builder.yml` carries it as an extra resource on macOS, Windows, and Linux. No real QR scan or number pairing has happened yet. That gate waits for Patria with a test phone. Installer compilation, live Postgres data migration, Mac clean install gates, the full three column Studio remains held for their own stages.

## Modules

| Module | Path | Owns |
|---|---|---|
| Database | `plugins/crm-studio/foundation/database/` | One PGlite instance, one serial queue, 18 CRM tables, vector extension, migrations, dump and restore, health |
| Supervisor | `plugins/crm-studio/foundation/supervisor/` | Service order, health checks, bounded restart, rollback, honest aggregate status |
| Activation frame | `src/renderer/src/features/crm/activation/` | Four status states, one primary action, plain recovery reasons, injected port and text |
| WhatsApp link panel | `src/renderer/src/features/crm/whatsapp/` | Five link states, QR drawn in the app, bounded scan polling, one primary action, plain recovery reasons, injected port and text |
| Licence panel | `src/renderer/src/features/crm/licence/` | Five licence states, yearly prices, one code field and one primary action, plain refusal reasons, injected port and text |
| Studio surface | `src/renderer/src/features/crm/studio/` | Funnel summary, lead table with stage and campaign filters, lead detail, segments, campaigns, follow up drafts, injected port and text |
| Studio actions | `src/main/crm-studio-actions.ts` | Fixed write SQL for stage, segment, and draft actions through the narrow studio-write token |
| MCP plugin status | `src/renderer/src/features/crm/mcp-plugins/` | Six plugin states, plain reasons, and tool counts, injected port and text |
| Job queue | `src/main/crm-jobs.ts` and `src/renderer/src/features/crm/jobs/` | Queue insert and status read in the main process, newest jobs panel with counts, injected port and text. Scrape all queues one job per registered source or group in local leads, at most 20 new jobs per press, active duplicates in antre, berjalan, or jeda skipped and counted, targets past the cap stay for a later press, queued jobs cancel from the panel, scrape jobs park in jeda with no network |
| Campaign batches | `src/main/crm-batches.ts` and `src/renderer/src/features/crm/batches/` | Sequential campaign-batch jobs with recorded batch size, first batch approval in Studio, later batches follow the recorded rule hash, kill switch and quiet hours 21.00 to 08.00 WIB park batches in jeda with honest reasons, held blocked and opt out leads refused atomically and counted, restart mid batch drafts only the rest, sent stays 0 in test mode |
| Data migration | `src/main/crm-migration.ts` and `src/renderer/src/features/crm/migration/` | Plain pg_dump import into the bundled database, snapshot before replace, one transaction, verified counts, held leads, restore |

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
| `app:get-crm-licence` | Return the licence state, never the code |
| `app:save-crm-licence` | Check a typed code in full, then seal it. A wrong code changes nothing |
| `app:get-crm-studio-overview` | Funnel counts, segments, campaigns, and follow up drafts |
| `app:get-crm-studio-leads` | Lead table for one stage filter and one campaign or all campaigns |
| `app:get-crm-studio-lead` | One lead with its segments and recent messages |
| `app:set-crm-studio-lead-stage` | Set one lead stage with a fixed reason choice |
| `app:add-crm-studio-lead-segment` | Add one lead to one segment |
| `app:remove-crm-studio-lead-segment` | Remove one lead from one segment |
| `app:approve-crm-studio-draft` | Queue one draft. Nothing is sent |
| `app:reject-crm-studio-draft` | Reject one draft |
| `app:get-crm-mcp-plugins` | Six MCP plugin states and tool counts |
| `app:get-crm-jobs` | Newest 20 jobs, states, plain reasons, attempts, and counts |
| `app:get-crm-migration` | Return the data move state, backup flag, verified counts, and reason code |
| `app:import-crm-migration` | Pick one dump file in the main process dialog, then import it |
| `app:restore-crm-migration` | Restore the snapshot from before the last import |

Add a status change event after the first snapshot. Validate every payload in preload. Keep sender validation and navigation policy unchanged.

The WhatsApp link payload is `{ state, reason, qr }` and nothing else. The reason is non-null only in the failed state. The QR text is non-null only while waiting for a scan, is at most 4096 characters, and goes only to the window that asked. The `app:crm-whatsapp-link-status` event carries state and reason only, with `qr` always null, because the QR is itself a pairing credential. The preload decoder is strict: an extra field, a wrong state and reason or QR combination, or an oversized QR rejects the whole payload. Link operations are serialized in the main process, so a double press or a start racing a disconnect cannot interleave logout, delete, and create. Every gateway error becomes a reason code. No error text crosses IPC.

## Licence gate

Activation checks the annual channel licence before any service starts. The owner account is exempt. A missing or expired licence returns `license-expired` and starts nothing. Licence secrets stay in the existing secure store. Status payloads never carry licence keys, account handles, or tokens.

The licence screen sits beside the activation panel on the local page, behind the same local only gate. Prices are unchanged: Basic Rp600.000 per year for one account, Business Rp1.000.000 for five accounts, Premium Rp1.500.000 for ten accounts. The status payload is `{ state, tier, accounts, expiresAt, reason }` with state `owner`, `none`, `active`, `expired`, or `invalid`. Tier, account limit, and expiry appear only when the stored code passed its signature check. A sealed file that cannot be opened reads as `invalid` with reason `unreadable`, not as no licence, and the file is left alone. The owner account reads as `owner`. The panel states that no code is needed and shows no field.

Saving is checked in the main process before anything is written: shape, revocation, signature, and expiry. A misshapen, forged, revoked, or expired code is refused with a plain reason and the stored licence is untouched, so a wrong code never removes a licence that still works. A valid code is canonicalised to the issued `CRM-<tier>-<blocks>` shape and sealed with the same secure store cipher into the same `licence.enc` path as provisioning, with a read back check after the atomic rename. When the cipher cannot persist, the save is refused as `storage` and nothing is written in plain text. The save result is `{ saved, refusal, status }`. The typed code never returns to the renderer, and never enters a log or a status payload. After a valid save, the panel primary action tries activation again from the same screen. The preload decoder is strict: exact fields, tier and account limit must agree, expiry must be an ISO instant, and a reason belongs to the invalid state only.

Proof: `scripts/crm-licence-e2e.ts` runs the real runtime licence path with a throwaway key pair. It covers no licence, a misshapen code refused before any write, a valid code typed in lower case sealed and read back, forged and expired codes refused with the old licence byte identical, payloads with no code, the owner exemption with no save, expired and invalid stored states, an unreadable sealed file replaced by a valid save, and a cipher that cannot persist refused as `storage`. The DOM panel test sits beside the panel.

## Renderer connection

The activation port is built from the IPC commands in `CrmActivationSection.tsx`. It maps the IPC snapshot to `ActivationState` without renaming reason codes and supplies `CrmActivationText` from i18n keys under `crm.activation.*` in English and Indonesian. Other locales are recorded in `packages/i18n/untranslated.json`. `activation.css` is imported by the renderer style cascade. The panel replaces the old launch status on the local CRM Studio page only. Joined servers and web clients keep the previous surface. One story exists per status. The machine smoke lives at `scripts/crm-activation-smoke.ts`. The DOM panel test remains beside the panel as a narrow proof, and `scripts/crm-studio-activation-e2e.ts` proves the integrated runtime on synthetic data.

The panel keeps one primary action. Inactive shows activate. Starting shows a busy action and blocks a second press. Active shows open. Failed shows the one recovery action for the reason.

The WhatsApp link panel sits below the activation panel on the same local page, behind the same local only gate, with the reason written at the gate in `MarketplaceModal.tsx` and in the marketplace model. Joined servers and the web client keep the previous CRM surface and get no link panel. The panel shows the three plain steps (open WhatsApp on the phone, choose Linked Devices, point the camera), draws the QR with the existing `QrCode` component from `@openbot/ui`, and keeps one primary action per state: link, refresh QR, unlink with an inline confirm, reconnect, or the one recovery action for the failure reason. Text lives under `crm.whatsapp.*` in English and Indonesian, 42 keys per language. Other locales are recorded in `packages/i18n/untranslated.json`. One story exists per link state. The DOM panel test sits beside the panel.

## Studio surface

The Studio surface sits below the activation, licence, and WhatsApp panels on the same local page, behind the same local only gate. Joined servers and the web client keep the previous CRM surface and get no Studio panel. The renderer names a stage filter, a campaign id, or a lead id. SQL never crosses IPC. The main process reads through the version 1 database gateway with the `crm-studio-ui` read scope token, the same path the Studio child uses. SQL is fixed in `src/main/crm-studio-data.ts` and every value is a bound parameter. The renderer never opens the PGlite files and never calls a localhost page.

One table shows the complete database. The stage filter holds Semua, Cold, Warm, Hot, Tunda, Blokir, and Tidak valid. Tidak valid is the phone validity axis: the phone is empty or outside the valid number rule, so one lead can be Cold and invalid at the same time. The campaign filter and the campaign column name the campaign that handles the lead, from `lead_stages.campaign_id`, not the campaign that produced it. Columns carry name, stage, campaign, score, phone, other phone, email, website, social media, address, city, category, and source. The table reads at most 500 rows and reports the full match count. Stage status is a word beside its colour: cold `#007cf7`, warm `#ff9412`, hot `#800000`, blokir `#444444`, held as brand tokens. Follow up drafts are outgoing messages with status `draf`. Nothing on this surface sends a message.

While CRM Studio is not active, each payload state is `inactive` or `failed` and every list is empty, so the panel states the honest condition and shows no table. Stale data never reads as live data. The preload decoder is strict: exact fields at every level, bounded text and lists, stage words from the fixed set, and empty lists outside the active state. No payload carries a token, a licence code, or a data path. Text lives under `crm.studio.*` in English and Indonesian, 82 keys per language. Other locales are recorded in `packages/i18n/untranslated.json`. One story exists per data state. The DOM panel test sits beside the panel.

Proof: `scripts/crm-studio-data-e2e.ts` plants synthetic leads, one segment, one campaign, and one draft in a temporary foundation database, then reads funnel, filters, detail, segments, campaigns, and drafts through the same main process methods the IPC handlers call. The live database is never touched.

## Data migration

Tahap 5 Kelompok B adds the tool that moves old lead data into the bundled PGlite database. It is proven on synthetic dumps only. The live Postgres data has not been migrated.

The import reads a plain SQL dump from pg_dump. The parser accepts COPY data and INSERT data for the 18 application tables. It skips known pg_dump boilerplate and DDL because the bundled schema already exists. Any other statement is refused. A dump without a data section for every one of the 18 tables is refused. A column that the bundled schema does not know is refused, so data is never dropped in silence.

The main process picks the file with its own dialog. The renderer sends no path and receives no path. Before the replace, the current data is written to a snapshot file under `backups/` with mode 0600 through an atomic rename. The replace then runs in one database transaction: truncate the 18 tables, insert in foreign key order through `jsonb_populate_recordset`, verify every table count plus the sent count and the embedding count, mark held leads, and read the final counts. A failure rolls the transaction back and the data before the import stays whole. Importing the same dump twice gives the same result because the replace is total. Restore reads the snapshot and runs the same replace and verification inside one transaction, and the counts must equal the snapshot counts before commit.

Held leads carry the `leads.tertahan` flag from schema version 14. The dump marks them through a `tertahan` column, or through a `mode_lead_ai` row with mode `manusia_saja` and a reason that contains the word tertahan, or through a `lead_stages` reason with that word. The import sets the flag and the `manusia_saja` mode. The worker and the MCP sidecar refuse drafts and sends for held leads and leave them out of campaign drafts. Release stays outside this tool and needs an order from Patria. A plain dump with no held mark cannot tell the tool which leads are held, so the mark must be present in the dump data before a live move.

The status payload is `{ state, hasBackup, counts, reason }`. Counts appear only in the done state and hold leads, segments, lead segments, sent, pilot leads with coordinates, held, and tables. A reason code appears only in the failed state. The preload decoder is strict. The panel sits below the Studio surface on the local page only, with one primary action, a confirmation step before import and before restore, an honest no backup state, verified counts after a move, and one recovery sentence per failure reason. Text lives under `crm.migration.*` in English and Indonesian, 50 keys per language. Other locales are recorded in `packages/i18n/untranslated.json`.

Proof: `scripts/crm-migration-e2e.ts` builds a synthetic dump shaped like the live schema with 183 leads, 11 segments, 276 lead segments, 2 sent, 71 pilot leads with coordinates, and 18 held. It proves the import counts, 18 tables, the same vector similarity order before and after, idempotent reimport, a broken dump and an unsupported dump that fail with the data whole, restore to the snapshot, an import while CRM Studio is active, and payloads with no path and no secret. The live database is never touched and no message is sent.

## Studio actions and MCP plugin status

Tahap 5 Kelompok C.

The Studio surface now writes through a narrow IPC layer.

### Actions

* Set stage: cold, warm, hot, tunda, blokir.
* tunda and blokir require a reason from a fixed choice list.
* The reason is stored as a plain Indonesian phrase in `lead_stages.alasan`.
* Add or remove segment membership. The segment count is recomputed.
* Approve draft: draf to antrean.
* Reject draft: draf to ditolak.
* The renderer sends ids and fixed choices only.
* Parsers accept exact fields only. Ids must be UUIDs and choices must be enums.
* SQL is fixed and parameterized in `src/main/crm-studio-actions.ts`.

### Tokens and gateway

* Reads use the `crm-studio-ui` read token.
* Writes use the new `crm-studio-actions` token with gateway scope `studio-write`.
* The gateway allowlist holds only these statements:
  * `INSERT INTO lead_stages`
  * `UPDATE lead_stages`
  * `INSERT INTO lead_segments`
  * `DELETE FROM lead_segments`
  * `UPDATE segments`
  * `UPDATE messages`
* Any other write is refused with 403.
* The token stays in the main process.
* The token never reaches the child UI or any log payload.

### Result shape

Every action returns `{done, reason}`.

Reason codes are stable:

* `inactive`
* `invalid-input`
* `lead-not-found`
* `segment-not-found`
* `draft-not-found`
* `reason-required`
* `lead-held`
* `lead-blocked`
* `draft-not-pending`
* `already-in-segment`
* `not-in-segment`
* `unknown`

Each code has one plain sentence in English and one in Indonesian.

### Approve safety

* Approve is one atomic update.
* It refuses held leads and blokir leads.
* A queued draft sends nothing.
* The dispatch guard is unchanged and test mode stays locked.
* There is no new send path.
* The sent count stays 0 in the proof.
* Inline confirm is required for blokir and for approve.

### Data shape changes

* The lead row and the draft row now carry `held`.
* The draft row also carries `stage`.
* The detail view carries `segmentIds`.

### MCP plugin status panel

The panel sits on the local page below Studio.

It lists six plugins in this order, with fixed tool counts:

| Plugin | Tools |
| --- | --- |
| crm-scrape | 23 |
| crm-segment | 3 |
| crm-followup | 3 |
| crm-channels | 4 |
| crm-memory | 2 |
| crm-dashboard | 4 |

* States: inactive, starting, active, failed.
* A failed or inactive plugin shows a plain reason code:
  * `component-missing`
  * `gateway-disconnected`
  * `health-mismatch`
  * `license-expired`
  * `unknown`
* `totalTools` counts active plugins only. It is 39 when all six are active.
* IPC channel: `app:get-crm-mcp-plugins`.
* The strict preload decoder requires exactly six plugins in the fixed order.
* It checks the fixed counts and that the total matches the active plugins.
* The payload has no token and no path. It carries a loopback URL only.

### Proof

`scripts/crm-studio-actions-e2e.ts` passes 22 of 22 checks on synthetic data:

* inactive refusal
* plugin status before and after
* stage change and funnel
* segment add and remove
* approve to antrean with sent 0
* held and blocked leads refused
* reject
* gateway scope
* clean payload

DOM panel tests and decoder tests are added.

Text is added in EN and ID, 71 keys. Other locales are untranslated.


## Job queue runner

Tahap 5 Kelompok D. The worker now runs a real queue with no outbound
scrape network and no send.

### Queue shape

* `scrape_jobs` is the queue. Schema version 15 widens the `job_jenis`
  check and adds `urutan`, a serial queue order. The table count stays 18.
* Kinds: `segment`, `score-tag`, `draft-followup`, `campaign-run`,
  `import-csv`, `scrape-contract`, `whatsapp-dispatch`, `scrape`,
  `enrichment`.
* `parameter` holds the stored payload. `progres` holds the claim id,
  attempts, heartbeat, runner order, recovery count, and the result
  summary. `galat` holds one stable reason code.
* States stay `antre`, `berjalan`, `jeda`, `selesai`, `gagal`,
  `dibatalkan`.
* The main process queues with `enqueueWorkerJob` through the gateway
  write token `crm-worker`. No IPC endpoint queues a job.
* MCP `scrape_start`, `flow_pasang`, and `enrichment_start` queue rows in
  the same table. Pause, resume, and cancel keep working and are now
  idempotent, so a pause that races the runner still answers honestly.

### Runner rules

* One runner thread in the worker. It claims the oldest `antre` row in one
  atomic UPDATE and runs one job at a time. A second claim of the same row
  cannot happen because the claim needs status `antre`.
* A claim delay of 2 seconds after queueing gives the operator a window to
  pause or cancel before work starts. At most 5 jobs run per cycle.
* Each job has a time limit, 120 seconds by default. The deadline is
  checked at every gateway call, so a job stops at its next call after the
  limit and ends `gagal` with `job_timeout`. One call in flight can still
  finish. A failed job never stops the queue.
* The finish write needs status `berjalan` and the same claim id. A pause
  or cancel during the run keeps its own status. The handler stops at its
  next gateway call after the heartbeat sees the claim is gone.
* Held and blocked leads are refused inside the draft handlers with
  `lead_held` and `lead_blocked`. Campaign drafts skip them too.
* `campaign-run` makes drafts only. Sent is 0. `whatsapp-dispatch` always
  ends `gagal` with a dispatch refusal code and sent 0.
* `scrape`, `scrape-contract`, and `enrichment` make no network call. They
  park in `jeda` with `scrape_awaiting_verdict` or
  `enrichment_awaiting_verdict` and `network` false, until Patria decides
  the scrape path. Resume queues them again and they park again.

### Restart recovery

* At worker start, every `berjalan` row belongs to a dead runner. It goes
  back to `antre` while attempts are under 3, else it ends `gagal` with
  `worker_interrupted`. A stale heartbeat gets the same rule each cycle.
* Handlers are idempotent or deduped. Segment and score reruns change
  nothing twice. Campaign and follow up drafts dedupe. CSV import skips
  rows that already landed. Recovery makes no double draft and no double
  lead.

### Status surface

* IPC `app:get-crm-jobs` returns the newest 20 jobs with kind, state,
  plain reason, attempts, and times, plus counts per state. The payload
  never crosses. Reads use the gateway read scope.
* The strict preload decoder checks exact fields, known kinds, states,
  and reasons, at most 20 jobs, counts that add up, and empty lists
  outside the active state.
* The panel sits on the local page below Studio. Text lives under
  `crm.jobs.*` in English and Indonesian, 47 keys per language.

### Proof

`scripts/crm-job-runner-e2e.ts` queues 8 jobs through the main process and
proves sequential order 1 to 8, honest end states, held and blocked
refusal, campaign drafts with sent 0, import dedup, dispatch refused,
scrape parked with network false, pause and cancel of queued jobs through
MCP, resume, a timeout that fails while the next job finishes, the cycle
bound, and a restart midway through a 500 row import that recovers with
attempts 2 and a reimport that inserts 0 and skips 500. Payloads carry no
token, path, loopback address, or CSV payload.

## Failure and rollback

A failed start stops services that already started, in reverse order. The database keeps its data and its pre migration backup. A failed migration leaves the previous schema version recorded and the backup available. The user sees one plain reason and one recovery action. Technical detail goes to redacted logs.

Restart is bounded. A service that keeps failing ends in failed state. The supervisor does not restart forever. A dependent service stops with `dependency_failed` when its dependency cannot stay active.

## Python worker

The CRM worker is now a bundled Python sidecar. It replaces the Node counting child process.
The worker file is `plugins/crm-studio/worker/crm_worker.py`. It uses only the Python standard
library. It has no third-party dependencies.

### Supervisor

The supervisor starts, stops, and health checks the worker. It restarts the worker a maximum of
3 times. The worker listens on a dynamic loopback port. The supervisor redacts the worker logs.
No orphan process stays after a stop. The proof tests confirm this.

### Configuration

The supervisor sends the configuration to the worker on stdin. The configuration contains the
gateway write token `crm-worker` and a separate control token. Do not put these tokens in
environment variables, logs, or the UI.

### Data and WhatsApp limits

The worker writes to the database only through gateway v1. The worker has no WhatsApp client and
no WAHA key. The worker always refuses the `whatsapp-dispatch` job:

- Empty test allowlist: the result is `dispatch_refused_empty_allowlist`.
- Non-empty test allowlist: the result is `dispatch_via_main_only`.

### Jobs

Only the main process sends jobs. It sends `POST /jobs` to the loopback port with the control
token. The worker does not use IPC. These jobs are available:

- `segment` and `score-tag`.
- `draft-followup`: stops at draft. The worker refuses blocked contacts.
- `campaign-run`: no send. It creates drafts only, sent count is 0, and it removes duplicates.
- `import-csv`: synthetic data only.
- `scrape-contract`: no network access.

### Runtime

A packaged build starts `bin/python3` and `worker/crm_worker.py` from `resources/crm-worker`. It sets
`PYTHONHOME`. A packaged build never uses the system Python. If the bundle is missing, the start
fails with an error. A development build uses the system `python3`. Health labels it `development`.

### Bundle

The script `scripts/crm-worker-bundle.ts` prunes the CPython prefix. It freezes the requirements
(standard library only), writes a manifest with file sizes, and runs a self test. Measured on a
Linux x64 VM on 13 Dec 2026: Python 3.12.3, bin 7.6 MB, stdlib 11.6 MB, worker 0.0 MB, total
19.3 MB (20245376 bytes), 553 files. The self test passed. The bundled runtime was active, the
gateway was connected, and the database was empty.

### Status

- `extraResources` for `crm-worker` is set for macOS, Windows, and Linux. No installer is built.
- The macOS and Windows bundles are unproven.
- The script found no licence file in the `/usr` prefix. The manifest shows `licenceFound: false`.
  Packaging must include the PSF licence from the real prefix.
- Proof results: `crm-worker-e2e` 16/16 (synthetic), studio data 19/19, activation 27/27.

## Six MCP plugins

CRM Studio now has six MCP plugins. They run in one bundled Python sidecar.

### Sidecar

- The sidecar is `plugins/crm-studio/mcp/crm_mcp.py`.
- It uses the Python standard library only.
- It uses the same bundled Python as the worker.
- The bundled copy is `resources/crm-worker/mcp/crm_mcp.py`. The bundle script copies it.
- Measured bundle: 20,304,065 bytes in 554 files. The mcp component is 58,689 bytes.
- It replaces the Node read-only child. That child had two tools.

### Plugins and tools

| Plugin | Tools |
|---|---|
| crm-scrape | 23 |
| crm-segment | 3 |
| crm-followup | 3 |
| crm-channels | 4 |
| crm-memory | 2 |
| crm-dashboard | 4 |
| Total | 39 |

The total of 39 is the old clean-install target.

### Supervisor

- The start order is unchanged.
- crm-mcp depends on crm-database, crm-worker, and crm-gateway.
- Health needs the gateway connected and 39 tools listed.
- No plugin reads active before the database and the worker are ready.

### Registration

- Built-in MCP entries are derived at each read. They exist only while CRM Studio is active.
- The id is `binder-crm-<plugin>`. The name is `crm-<plugin>`.
- The transport is http on loopback at `/mcp/<plugin>`.
- The Authorization header carries the per-activation control token.
- Nothing is stored. The ids and names are the same at each activation. Registration is idempotent.
- If an enabled user row has the same name, the user row wins. The built-in entry stays out.
- Activation and stop refresh the agent sessions.

### Status

- The runtime reports `mcpPluginStatus` for each plugin.
- The values are `inactive`, `starting`, `active`, and `failed` with a reason.
- The payload has no token and no path.

### Gateway token

- The crm-mcp token scope is raised from read to write.
- Drafts, segments, tags, scores, jobs, replies, and campaign state are writes.
- Dispatch stays locked.

### Licence

- The activation gate runs first.
- The sidecar checks the licence expiry again on every `tools/call`.
- `initialize` and `tools/list` stay readable.

### Test mode

- `send_whatsapp`, `send_telegram`, and `send_messenger` default to dry run. A dry run stops at the draft.
- With `dry_run` false, these tools refuse to dispatch if the allowlist is empty. They return `dispatch_refused_empty_allowlist`.
- They also refuse with `dispatch_via_main_only`.
- `start_campaign` with send is refused in the same way.
- A dry-run campaign makes drafts only. The sent count is 0.

### Scrape

- Scrape makes no outbound network call.
- `scrape_maps`, `scrape_social`, and the group previews refuse with `contract_only_no_network`.
- `scrape_start` and `flow_pasang` queue a job row only.
- `import_csv` takes `csv_text`. It does not take a file path.
- Flows are stored in `flows.json` in the runtime directory.

### Proof

- `scripts/crm-mcp-e2e.ts`: 70/70 synthetic checks pass.
- Activation: 29/29.
- Worker: 16/16.
- Studio data: 19/19.

### Catalog

- The catalog is unchanged: 774 skills, version 9.
- The six CRM skill slugs are exact.
- The commercial licence for the six skills is unchanged.

### Held

- Real scrape runners.
- Channel dispatch beyond the main guard.
- Mac and Windows bundle proof.
- Installer compile.

## Packaging points

PGlite and pgvector are in the app dependency graph. `electron-builder.yml` unpacks the service host and the PGlite packages so WASM and data assets keep real paths. No installer was compiled in this integration step, so installer size and packaged asset loading still need their own measured gate. The Studio surface inside the app reads the real database through IPC. The Studio UI child still serves a local counts page for the launch path, and the MCP sidecar serves the six plugins.

The WAHA sidecar bundle is prepared by `scripts/waha-bundle.ts`. It is a build output at `resources/waha`, ignored by git, prepared on the machine that builds each platform installer from a WAHA checkout already built for that platform. The bundle keeps `dist` without the dashboard, tests, source maps, and type declarations, plus the production dependency closure for NOWEB. Chromium, puppeteer, whatsapp-web.js, and the WPP packages are dropped. The WAHA session manager loads every engine module at boot, so the WEBJS, WPP, and GOWS session modules become small stubs that refuse honestly if a session ever asks for them. The app always sets `WHATSAPP_DEFAULT_ENGINE=NOWEB` and disables the dashboard and Swagger, so the pruned dashboard is never served. Native packages for other platforms and architectures are dropped by `--platform` and `--arch`. The Apache 2.0 licence travels as `LICENSE` with a `NOTICE` that names the origin and the changes. `bundle-manifest.json` records the measured size per component.

Measured on this Linux x64 VM on 13 Dec 2026 from the live WAHA build, whose `dist` was 68 MB and `node_modules` 953 MB before pruning. The pruned bundle is 600 packages with no missing dependency. `dist` is 2.6 MB and production `node_modules` is 203.7 MB, for 206.4 MB in total. A gzip tarball of the bundle is 65 MB. Against the v0.1.4 DMG reference of 291 MB, the sidecar alone projects an installer near 356 MB before the other bundled parts, inside the NOWEB projection of 450 to 550 MB. The largest kept components are the canvas native package, the sharp native packages, OpenTelemetry, and NestJS. They stay because NOWEB media and boot paths load them. The pruned bundle was proven isolated on a separate port with a temporary store and no session: ping, authenticated health, empty session list, dashboard and Swagger off, loopback only sockets, and a clean stop, 10 of 10 through `scripts/crm-whatsapp-engine-proof.ts`. That proof found one real pruning bug first. A nested readable-stream copy needs the `process` package, so the closure now traverses nested `node_modules` dependencies too.

`electron-builder.yml` carries `resources/waha` as a root extra resource named `waha`, so the macOS DMG and zip, the Windows NSIS installer, and the Linux AppImage all receive it outside the asar, where the launcher can start `dist/main.js` by path and native addons keep real paths. The launcher itself stays in `asarUnpack`. The bundle content differs per platform because it is prepared on each build machine. Two limits stay honest. Native addons in the bundle are built for the Node ABI of the WAHA build machine. The packaged app runs the sidecar through Electron `utilityProcess`, so the packaging stage must rebuild or verify those addons against the Electron ABI before an installer is claimed. Windows has no real machine proof yet, so the Windows bundle, its native addons, and the QR flow there remain unproven beyond configuration.

## Integration state

1. Database and supervisor construction is in the main process behind a local only gate.
2. The versioned authenticated loopback database gateway serves worker, Studio UI, and MCP children. They do not open PGlite files.
3. IPC contract, preload decoding, status event, renderer port, i18n, and local panel are wired.
4. The six service graph is registered in dependency order with reverse stop and partial rollback.
5. WhatsApp link IPC, strict preload decoding, the link state machine, the main process watcher, and the QR panel are wired on the local page only.
6. Licence status and save IPC, strict preload decoding, and the licence panel are wired on the local page only. The WAHA bundle script and the three platform extra resource configuration are prepared without compiling.
7. The Studio surface is wired on the local page only: funnel, lead table with stage and campaign filters, lead detail, segments, campaigns, and follow up drafts through the gateway read scope.
8. The six MCP plugins are registered as built-in entries while CRM Studio is active, with honest per plugin status.
9. Clean install and upgrade gates on Mac still wait for Patria to activate the Mac.
10. Windows user experience remains unproven without a real Windows machine.

## Deliberately held

Installer compilation and measurement, version bump, live Postgres data migration, Mac steps, native dependency rebuild for the Electron ABI, a real QR scan and number pairing gate with Patria and a test phone, macOS and Windows Python bundle proof, the remaining Studio actions beyond this read surface, real scrape runners, and channel dispatch beyond the test number guard. A plain licence provisioning file is sealed with the existing secure store cipher and removed when that cipher can persist. Each held item waits for its own stage or verdict.

## Packaging audit and installer projection, Tahap 4 Kelompok D

Date of measurement: 13 Dec 2026. Host: Linux x64 VM.

### Audit per platform

The root `electron-builder.yml` puts `resources/waha` and `resources/crm-worker` in `extraResources`. This applies to all targets:

- macOS: DMG and zip.
- Windows: NSIS x64.
- Linux: AppImage x64 and arm64.

`asarUnpack` lists these items, so WASM and data files keep real paths:

- `out/main/crm-service-host.js`
- `out/main/crm-whatsapp-launcher.js`
- `node_modules/@electric-sql/pglite`
- `pglite-pgvector`

The Studio UI is renderer code. It stays inside the asar through `files: out/**`. The CRM renderer, main, and preload source is 298976 bytes.

The app downloads nothing for CRM at runtime. The worker and MCP use only the Python standard library. The WAHA bundle is local. CRM fetches from the main process go to loopback only.

The `install.sh` and `install-crm-studio` scripts in `plugins/crm-studio` are not in `files` or `extraResources`. They do not ship. The `check-bundle-content` gate rejects "run install.sh" text in shipped catalog content.

### Gaps found and fixed

1. electron-builder only warns when an `extraResources` source is missing. It then skips the source. An installer could ship without a sidecar. The new `scripts/check-crm-packaging.ts` gate runs first in every dist script. It fails on these faults: missing bundle, manifest platform or arch mismatch, placeholder license, missing MCP entry, or an install script in a bundle. An x64 bundle cannot ship in the arm64 AppImage. The proof `scripts/crm-packaging-e2e.ts` passes 6 of 6 synthetic cases. On this VM the gate fails with one line: `resources/waha` missing. No built WAHA source is present.
2. The Python bundle script missed the PSF license at `/usr/lib/python3.12/LICENSE.txt`. It shipped a placeholder with `licenceFound` false. It now finds the file. `licenceFound` is true and the bundle holds the real PSF text.
3. The Windows Python bundle copied no DLLs. The script now copies the DLLs folder and the `python3xx.dll` files. This is not proven on Windows.
4. The WAHA bundle script reported missing production packages but still succeeded. It now throws.

Consequence: the dist scripts and the mac-build CI workflow need both bundles on the build machine before compile. This preparation is a held Mac and release stage step.

### Measured sizes

- WAHA NOWEB Linux x64 (measured in Tahap 3, bundle absent now): 206.4 MiB apparent. dist 2.6 MiB, node_modules 203.7 MiB, 600 packages. Gzip tarball: 65 MB.
- CRM Python worker and MCP (measured now): 20317879 bytes in 554 files. bin 8020928, stdlib 12202809, worker 21517, mcp 58689. Gzip tarball: 6122200 bytes.
- PGlite and pgvector: 27032502 bytes apparent. The `files` pattern excludes 6045472 bytes of source maps. Shipped size is about 20987030 bytes. The gzip tarball of the full packages is 9263531 bytes. This is an upper bound.

Total CRM addition: about 258 MB apparent, about 80.5 MB compressed (decimal MB).

### Projection

The basis is v0.1.5: DMG 291 MB, AppImage 274 MB. That release has no CRM or PGlite. The CRM runtime landed after the 0.1.5 version bump on 12 Dec 2026.

Assumption: installer compression is near the gzip tarball ratio.

- DMG: about 372 MB (range 365 to 375).
- AppImage: about 355 MB (range 348 to 358).
- Windows NSIS uses LZMA and may be smaller. This is unproven. No Windows basis size exists.

macOS and Windows bundle sizes are not measured. Linux arm64 bundles are not prepared.

### Honest limits

- WAHA native addons use the Node ABI of the WAHA build machine. The packaged app runs the sidecar through Electron `utilityProcess`. Rebuild or verify against the Electron ABI before any installer claim.
- The PSF license now travels on Linux. macOS and Windows prefix layouts are unproven.
- Real scrape runners do not exist. Scrape jobs only queue.
- Plugin status has no UI surface yet.
- No installer was compiled.
- No Mac step, QR scan, pairing, or live data migration was done.
