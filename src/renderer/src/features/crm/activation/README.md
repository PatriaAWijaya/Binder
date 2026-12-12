# CRM activation frame (Tahap 2)

One-button activation for CRM Studio: four honest statuses, one primary
action, one recovery action per failure reason. This folder is a standalone
frame. No page imports it yet. Integration waits for the rebase decision, so
this folder touches no released page, no global stylesheet, and no i18n
catalog.

## Files

| File | Role |
| --- | --- |
| `activation-machine.ts` | DOM-free state machine, reason catalog, controller. No `solid-js` import. |
| `activation-port.ts` | The injected boundary to the host (supervisor, IPC, or a fake). |
| `CrmActivationPanel.tsx` | Standalone SolidJS panel. Text and port come from props. |
| `activation.css` | Local styles. Design tokens only, plus the 44px button height. |
| `activation-fixtures.ts` | Story and test fixture. Example Indonesian text and a fake port. |
| `activation-smoke.ts` | Narrow smoke for the machine and controller. Run with bun. |
| `CrmActivationPanel.test.tsx` | Narrow DOM proof. Behavior assertions only. |

## State machine

Statuses: `inactive`, `starting`, `active`, `failed`. A failed state always
carries a reason code. Other states carry `reason: null`.

Legal transitions (`transitionActivation`):

| From | Event | To |
| --- | --- | --- |
| inactive | activate | starting |
| failed | retry | starting |
| starting | succeeded | active |
| starting | failed + reason | failed |
| active | failed + reason | failed (crash after start) |
| active, failed, starting | deactivated | inactive |
| any | synced + state | that state, normalized |

Every other pair returns the same state object. A double activate while
starting is a no-op. A synced `inactive` while starting is ignored, so a
stale read cannot cancel a start in flight. A direct port result of
`inactive` is never stale: the controller ends the start as `inactive`.

Primary action (`primaryActionFor`):

| Status | Action kind | Enabled | Label source |
| --- | --- | --- | --- |
| inactive | activate | yes | `text.actionLabel.activate` |
| starting | starting | no, busy | `text.actionLabel.starting` |
| active | open | yes | `text.actionLabel.open` |
| failed | recover | yes | `text.reasonText[reason].recoveryLabel` |

## Reason catalog

Stable codes in `ACTIVATION_REASONS`. Each code maps to one recovery kind.
The first three codes match the existing `CrmStudioStatus` reason codes in
`packages/contracts`, so the Tahap 1 launch check and this frame agree.

| Code | Recovery kind | Meaning |
| --- | --- | --- |
| `unreachable` | retry | The service does not answer. |
| `wrong-service` | close-other-app | Another service answers on the path. |
| `timeout` | retry | The service answers too slowly. |
| `port-in-use` | close-other-app | Another app holds the port. |
| `storage-full` | free-storage | The disk is almost full. |
| `data-unreadable` | restore-backup | Old data cannot open. A backup exists. |
| `license-expired` | renew-license | The license has ended. |
| `unknown` | retry | No known cause. |

A rejected port call carries the code on `error.code` when known.
`reasonCodeOf` reads it and falls back to `unknown`.

## Port API

```ts
interface ActivationPort {
  getStatus(): Promise<ActivationState>; // a real check, never a stored flag
  activate(): Promise<ActivationState>; // may resolve "starting"; subscribe pushes the end
  retry(): Promise<ActivationState>;
  recover?(reason: ActivationReasonCode): Promise<ActivationState>;
  open?(): void | Promise<void>; // called only in active status
  subscribe?(listener: (state: ActivationState) => void): () => void;
}
```

Controller (`createActivationController(port, initial?)`): `getState`,
`subscribe`, `sync`, `pressPrimary`, `dispose`. `pressPrimary` follows the
primary action table. While a call is in flight, extra presses return the
same promise and do not call the port again. On failure with a recovery kind
other than `retry`, it calls `port.recover(reason)` when present, else
`port.retry()`. After `dispose`, late results change nothing.

## Panel props

```tsx
<CrmActivationPanel port={port} text={text} />
<CrmActivationPanel port={port} text={text} initialState={seed} />
```

`text: CrmActivationText` holds every word: `title`, `description`,
`statusHeading`, `statusLabel` and `statusDescription` per status,
`actionLabel` per action, and `reasonText` per reason code with `message`
and `recoveryLabel`. No user text is a literal in the panel.
`initialState` seeds story and test renders and skips the first `sync`.
Without it, the panel syncs once on settle and then follows the controller.

UI rules in the panel: section title 32px bold (`--openbot-text-display`),
body 15px (`--openbot-text-lg`), status heading as a label above the status
value, one primary button with a full-word label and `min-height: 44px`.
Status reads by word, shape, and color together: outline circle, dim filled
circle, filled circle, filled square. The status row is `role="status"` with
`aria-live="polite"`. The failure reason is `role="alert"`. While starting,
the shared `Button` loading state blocks activation and keeps focus.

## Text map (status to words)

The fixture `activationFixtureText` is the example map in Indonesian. It is
fixture text only. Production words come from the i18n catalog at
integration time, in the shape of `CrmActivationText`:

- `statusLabel`: inactive "Belum aktif", starting "Sedang menyalakan",
  active "Aktif", failed "Gagal menyala".
- `actionLabel`: activate "Nyalakan CRM Studio", starting "Sedang
  Menyalakan", open "Buka CRM Studio".
- `reasonText[code].message`: one plain sentence pair per code. The cause
  first, then what the user does. No technical terms, no terminal steps.
- `reasonText[code].recoveryLabel`: the recovery button word, for example
  "Sudah Dikosongkan, Coba Lagi" for `storage-full`.

## How to test

From the repo root:

```sh
bun src/renderer/src/features/crm/activation/activation-smoke.ts
bun run test:desktop -- src/renderer/src/features/crm/activation/CrmActivationPanel.test.tsx --maxWorkers=1
bun run typecheck:renderer
./node_modules/.bin/biome check --write --max-diagnostics=none src/renderer/src/features/crm/activation/
```

The smoke proves the transition table, the primary action table, the reason
catalog, fail then recover, fail then retry, double press, pushed crash, and
dispose. The DOM test proves the four statuses render with their words, the
failed reason and recovery button show, starting blocks a second click, and
recovery calls `recover` with the reason code.

Repo test policy prefers E2E smoke scripts under `scripts/` and permits
Vitest files only for protected areas. Both test files live in this folder
only while the frame is standalone and the write territory is this folder.
At integration time, move the smoke to `scripts/` and delete the DOM test or
fold it into the integration E2E.

## Integration points (after the rebase decision)

1. Renderer: import `CrmActivationPanel` in the CRM plugin surface that
   replaces the `install.sh` information text. Build the real
   `ActivationPort` next to `crm-port.ts`: `getStatus` from the supervisor
   health check, `activate` and `retry` from the supervisor start call,
   `recover` for backup restore and license renewal, `open` for the Studio
   panel, `subscribe` from supervisor status events.
2. Styles: move the `activation.css` import into `src/renderer/src/styles.css`
   in cascade order and delete the local import in the panel. The local
   import exists only so the standalone frame renders in tests and stories.
3. Story: add a story under `src/renderer/stories/` that renders the panel
   with `activationFixtureText` and `createFakeActivationPort`, one story per
   status. Stories stay in that folder by repo rule.
4. Contracts: when the supervisor lands, add `starting` and the new reason
   codes to the IPC status contract. Keep `unreachable`, `wrong-service`,
   and `timeout` spelled as they are. Map contract values to
   `ActivationState` in the port adapter, not in the panel.
5. Joined servers: activation is local to this computer (bundled services),
   so the panel belongs on the local surface only. State that reason at the
   gate when the page wires it.

## i18n points (after the rebase decision)

This session does not edit the catalogs. At integration time:

1. Add keys to the `crm` area in
   `packages/i18n/src/messages/en/crm.ts`, for example
   `crm.activation.title`, `crm.activation.description`,
   `crm.activation.statusHeading`, `crm.activation.status.inactive`,
   `crm.activation.status.starting`, `crm.activation.status.active`,
   `crm.activation.status.failed`, one `crm.activation.statusDescription.*`
   per status, `crm.activation.action.activate`,
   `crm.activation.action.starting`, `crm.activation.action.open`, and per
   reason code `crm.activation.reason.<code>` plus
   `crm.activation.recovery.<code>`.
2. Build `CrmActivationText` at the call site from `useText()` in
   `@openbot/ui/text`, mapping status and reason codes to keys, not to text.
   The panel keeps receiving plain strings through props, so no panel change
   is needed.
3. Add translations or record the keys in `packages/i18n/untranslated.json`
   per `docs/i18n.md`, then run `bun run i18n:check`.
4. English is the catalog source. The Indonesian fixture sentences are the
   plain-language reference for meaning, not catalog input.
