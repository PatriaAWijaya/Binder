import { DEFAULT_CRM_SETTINGS } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Context, Effect, Exit, Layer, ManagedRuntime } from "effect";
import type { OpenBotDatabase } from "../openbot-database";
import { type CrmAgentOperations, CrmAgentView } from "./crm-agent-view";
import { CrmError, type CrmPeopleOperations, type CrmSettingsStore } from "./crm-handle";
import { type CrmSourceDependencies, makeCrmSources } from "./crm-source";
import { CrmStore } from "./crm-store";
import { type CrmStudioCoreState, syncCrmStudioProjection } from "./crm-studio-projection";

export interface CrmDependencies {
  database: OpenBotDatabase;
  /** Called once after each write, so main can send `crm-changed`. */
  changed: () => void;
  now?: () => Date;
  /** The payment sources, such as Stripe. Without them a connect is refused. */
  sources?: CrmSourceDependencies;
  /** The CRM switch. Without it the switch stays off and cannot change. */
  settings?: CrmSettingsStore;
  /**
   * CRM Studio Manager is owner-only: true only while the signed-in
   * account is the verified owner. Without it every operation refuses, so a
   * wiring mistake fails closed instead of opening the feature.
   */
  /** Fresh owner proof per sensitive operation. Without it, refuse. */
  managementAllowed?: () => Promise<boolean>;
  /** Cached visibility for the settings switch read only. */
  managementVisible?: () => boolean;
  /** CRM Studio core state, the single truth projected into Customers/Payments. */
  studioCoreState?: () => Promise<CrmStudioCoreState | null>;
}

type CrmShape = CrmPeopleOperations & CrmAgentOperations;

export type CrmHandle = CrmShape & { close(): Effect.Effect<void> };

/** A `CrmError` is the user's to read; any other failure of the synchronous SQL is a fault. */
function attempt<A>(work: () => A): Effect.Effect<A, CrmError> {
  return Effect.try({ try: work, catch: (cause) => cause }).pipe(
    Effect.catch((cause) => (cause instanceof CrmError ? Effect.fail(cause) : Effect.die(cause))),
  );
}

const NO_SETTINGS: CrmSettingsStore = {
  get: () => DEFAULT_CRM_SETTINGS,
  set: () => Effect.fail(new CrmError({ code: "refused", message: sourceText("error.crm.invalidChange") })),
};

const NO_KEYS: CrmSourceDependencies["keys"] = {
  get: () => null,
  set: () => Effect.fail(new CrmError({ code: "refused", message: sourceText("error.crm.invalidChange") })),
};

class Crm extends Context.Service<Crm, CrmShape>()("openbot/backend/Crm") {
  static layer(dependencies: CrmDependencies) {
    return Layer.effect(
      Crm,
      Effect.gen(function* () {
        const now = () => (dependencies.now ?? (() => new Date()))();
        const store = new CrmStore({ database: dependencies.database, now });
        const settings = dependencies.settings ?? NO_SETTINGS;
        const managementAllowed = async () => (await dependencies.managementAllowed?.().catch(() => false)) === true;
        const managementVisible = () => dependencies.managementVisible?.() === true;
        const sources = yield* makeCrmSources({
          store,
          dependencies: dependencies.sources ?? { adapters: [], keys: NO_KEYS },
          changed: dependencies.changed,
          now,
          enabled: () => managementVisible() && settings.get().enabled,
        });
        const ownerRefusal = () =>
          Effect.fail(new CrmError({ code: "refused", message: sourceText("error.crm.managementOwnerOnly") }));
        /** Rebuild the CRM Studio projection from core state before a read. */
        const project = async () => {
          const state = await dependencies.studioCoreState?.().catch(() => null);
          if (state) syncCrmStudioProjection(dependencies.database, state, now());
        };
        const peopleAttempt = <A>(work: () => A) =>
          Effect.promise(managementAllowed).pipe(
            Effect.flatMap((allowed) =>
              allowed ? Effect.promise(project).pipe(Effect.flatMap(() => attempt(work))) : ownerRefusal(),
            ),
          );
        /** An agent reads and proposes only while Management is on for the owner. */
        const agentAttempt = <A>(work: () => A) =>
          Effect.promise(managementAllowed).pipe(
            Effect.flatMap((allowed) =>
              !allowed
                ? ownerRefusal()
                : settings.get().enabled
                  ? Effect.promise(project).pipe(Effect.flatMap(() => attempt(work)))
                  : Effect.fail(new CrmError({ code: "refused", message: sourceText("error.crm.off") })),
            ),
          );
        const view = new CrmAgentView(store);
        return Crm.of({
          ...sources,
          sourceConnect: (input) =>
            Effect.promise(managementAllowed).pipe(
              Effect.flatMap((allowed) => (allowed ? sources.sourceConnect(input) : ownerRefusal())),
            ),
          sourceDisconnect: (input) =>
            Effect.promise(managementAllowed).pipe(
              Effect.flatMap((allowed) => (allowed ? sources.sourceDisconnect(input) : ownerRefusal())),
            ),
          sourceSync: (input) =>
            Effect.promise(managementAllowed).pipe(
              Effect.flatMap((allowed) => (allowed ? sources.sourceSync(input) : ownerRefusal())),
            ),
          overview: Effect.fn("Crm.overview")(function* () {
            return yield* peopleAttempt(() => store.overview());
          }),
          customers: Effect.fn("Crm.customers")(function* (input) {
            return yield* peopleAttempt(() => store.customers(input));
          }),
          payments: Effect.fn("Crm.payments")(function* (input) {
            return yield* peopleAttempt(() => store.payments(input));
          }),
          activity: Effect.fn("Crm.activity")(function* (input) {
            return yield* peopleAttempt(() => store.activity(input));
          }),
          // `enabled` is owner visibility alone: the Manager rail and page
          // never depend on the Experimental switch or on which userData
          // folder holds its file. The switch (`agentsEnabled`, stored as
          // the preference `enabled`) gates agent tools and source sync.
          settings: () => Effect.sync(() => ({ enabled: managementVisible(), agentsEnabled: settings.get().enabled })),
          setSettings: Effect.fn("Crm.setSettings")(function* (input) {
            if (!(yield* Effect.promise(managementAllowed))) return yield* ownerRefusal();
            const before = settings.get().enabled;
            // A client from before the split sends only `enabled`: that
            // was the switch, so it still sets the switch.
            const next = yield* settings.set({ enabled: input.agentsEnabled ?? input.enabled });
            if (before !== next.enabled) yield* Effect.sync(dependencies.changed);
            return { enabled: managementVisible(), agentsEnabled: next.enabled };
          }),
          apply: Effect.fn("Crm.apply")(function* (change, actor) {
            if (!(yield* Effect.promise(managementAllowed))) return yield* ownerRefusal();
            const result = yield* attempt(() => store.apply(change, actor));
            // A revision conflict wrote nothing.
            if (result.ok) yield* Effect.sync(dependencies.changed);
            return result;
          }),
          agentFind: Effect.fn("Crm.agentFind")(function* (agentId, input) {
            return yield* agentAttempt(() => view.find(agentId, input));
          }),
          agentCustomer: Effect.fn("Crm.agentCustomer")(function* (agentId, customerId) {
            return yield* agentAttempt(() => view.customer(agentId, customerId));
          }),
          agentPayments: Effect.fn("Crm.agentPayments")(function* (agentId, input) {
            return yield* agentAttempt(() => view.payments(agentId, input));
          }),
          agentPropose: Effect.fn("Crm.agentPropose")(function* (agentId, input) {
            const proposalId = yield* agentAttempt(() => view.propose(agentId, input));
            yield* Effect.sync(dependencies.changed);
            return { proposalId };
          }),
        });
      }),
    );
  }
}

/** Starts the CRM service on its own runtime. */
export const createCrm = Effect.fn("createCrm")(function* (dependencies: CrmDependencies) {
  const runtime = ManagedRuntime.make(Crm.layer(dependencies));
  const context = yield* runtime.contextEffect.pipe(
    Effect.onExit((exit) => (Exit.isFailure(exit) ? runtime.disposeEffect : Effect.void)),
  );
  const service = Context.get(context, Crm);
  return { ...service, close: () => runtime.disposeEffect } satisfies CrmHandle;
});
