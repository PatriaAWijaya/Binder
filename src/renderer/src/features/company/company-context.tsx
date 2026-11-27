import { type CompanyStatus, LOCAL_SERVER_ID } from "@openbot/contracts/ipc";
import { useText } from "@openbot/ui/text";
import { createEffect, createMemo, createSignal, createStore } from "solid-js";
import { createSimpleContext } from "../../simple-context";
import { desktopCompanyOrgPort } from "../servers/company-org-port";
import { useServerActions } from "../servers/server-actions";
import { serverSupportsCapability } from "../servers/server-capabilities";
import { useServers } from "../servers/servers-context";
import { serversPort } from "../servers/servers-port";
import { hasUserCompany } from "./company-predicates";

/**
 * The display prefix of a company, derived from its name (D6). Paperclip's
 * `deriveIssuePrefixBase`, with the BINDER fallback `"BDR"`: uppercase, drop
 * every non A-Z character, keep the first three letters. Display only: it is
 * never stored, never unique, changes when the name changes, and is never
 * used as an identifier anywhere (no routing, no issue numbering). A stable
 * unique prefix still needs a schema, which is tahap 2.
 */
export function deriveCompanyPrefix(name: string): string {
  return (
    name
      .toUpperCase()
      .replace(/[^A-Z]/g, "")
      .slice(0, 3) || "BDR"
  );
}

/**
 * One server is one company (tahap 1). A thin adapter over the server state
 * that already exists: `companies` is `orderedServers()`, `selectedCompany`
 * is the active server, `selectCompany` is the server selection, and
 * `createCompany` opens the add-server flow that already exists (create a
 * local server or join one). It adds no persistence - the active selection
 * already persists in the main process - and no IPC. It is the seam for
 * tahap 2, which replaces the derivation with a real company entity without
 * changing the consumers.
 *
 * It sits below the server scope boundary (see `app-providers.tsx`): the
 * selection it wraps lives in the scoped `ServerSelectionProvider`, so it
 * remounts on a switch, which is safe because all of its state derives from
 * the unscoped `Servers` context.
 */
const Company = createSimpleContext({
  name: "Company",
  init: () => {
    const { activeServer } = useServers();
    const { orderedServers, select, add } = useServerActions();
    const text = useText();
    /**
     * The organisation status of each server (D26): only a server whose host speaks
     * `company-v1` has one. A read that fails (a fresh child whose startup seed or
     * transport was not ready yet, a host that went away) leaves the status unknown,
     * and the company is treated as not archived. A failed read stays visible as a
     * retryable failure (R2) instead of vanishing, and a host that negotiated
     * capabilities without `company-v1` is marked unsupported (R3) instead of
     * looking like a read that never answered. Statuses load once per server;
     * `refreshCompanyStatuses` reads them again after an archive, restore, or delete,
     * after a failed server comes online, or when the user retries from a card.
     */
    const [statuses, setStatuses] = createStore<Record<string, CompanyStatus>>({});
    /** Servers whose last company read failed: their card offers a retry (R2). */
    const [readFailed, setReadFailed] = createStore<Record<string, boolean>>({});
    /** The last company read failure message of each server: its card shows the reason (R2). */
    const [readErrorMessages, setReadErrorMessages] = createStore<Record<string, string | undefined>>({});
    /** Servers whose host negotiated capabilities without `company-v1` (R3). */
    const [unsupported, setUnsupported] = createStore<Record<string, boolean>>({});
    const [refreshNonce, setRefreshNonce] = createSignal(0);
    const requested = new Set<string>();
    /**
     * The servers whose last read failed, as plain closure state: the effects below
     * must not subscribe to the reactive `readFailed` store, or a failed read would
     * re-run them. `lastSignature` is the connection signature each effect last saw.
     */
    const failedIds = new Set<string>();
    const lastSignature = new Map<string, string>();
    /** Reads every company status again, after an archive, restore, or delete. */
    function refreshCompanyStatuses(): void {
      requested.clear();
      setRefreshNonce((nonce) => nonce + 1);
    }
    /**
     * Retries a failed company read for one server: connects to it again first (a fresh
     * compatibility negotiation and event-stream restart while it is offline), then reads
     * every company status again. A retry that only reads again would answer from the
     * same broken connection.
     */
    async function retryCompanyRead(serverId: string): Promise<void> {
      await serversPort()
        .servers.retryConnection(serverId)
        .catch(() => undefined);
      refreshCompanyStatuses();
    }
    createEffect(
      () => ({ servers: orderedServers(), nonce: refreshNonce() }),
      ({ servers }) => {
        for (const server of servers) {
          if (!serverSupportsCapability(server, "company-v1")) {
            // A host that negotiated capabilities without `company-v1` (R3): there is
            // no company to read, and no retry will help. A later capability answer
            // that adds it clears this mark.
            setUnsupported((state) => {
              state[server.id] = true;
            });
            setReadFailed((state) => {
              state[server.id] = false;
            });
            failedIds.delete(server.id);
            continue;
          }
          setUnsupported((state) => {
            state[server.id] = false;
          });
          if (requested.has(server.id)) continue;
          requested.add(server.id);
          void desktopCompanyOrgPort(server.id)
            .read()
            .then((company) => {
              failedIds.delete(server.id);
              setReadFailed((state) => {
                state[server.id] = false;
              });
              setReadErrorMessages((state) => {
                state[server.id] = undefined;
              });
              setStatuses((state) => {
                state[server.id] = company.status;
              });
            })
            .catch((caught) => {
              // A failed read frees the id for a later try (R2): the next trigger is
              // a server change, an explicit refresh, or the online transition in the
              // effect below. The failure stays visible until a read answers.
              requested.delete(server.id);
              failedIds.add(server.id);
              setReadFailed((state) => {
                state[server.id] = true;
              });
              setReadErrorMessages((state) => {
                state[server.id] = text.errorMessage(caught, text.t("company.page.readFailed"));
              });
            });
        }
      },
    );
    /**
     * Retries a failed company read once when its server comes online or its
     * capability read finishes (R5): the first read of a fresh child races its
     * startup seed (F5) and its transport, so the status must not stay unknown for
     * the whole session. Only a server whose last read failed refreshes, and only
     * when its connection signature changed since the last look, so an unrelated
     * server change retries nothing and a still failing server is not polled.
     */
    createEffect(
      () =>
        orderedServers().map((server) => ({
          id: server.id,
          state: server.state,
          pending: server.capabilitiesPending === true,
        })),
      (signatures) => {
        let refresh = false;
        for (const signature of signatures) {
          const key = `${signature.state}|${signature.pending ? "pending" : "ready"}`;
          if (lastSignature.get(signature.id) !== key) {
            lastSignature.set(signature.id, key);
            if (failedIds.has(signature.id)) refresh = true;
          }
        }
        if (refresh) refreshCompanyStatuses();
      },
    );
    /** The companies the sidebar switcher shows (D26): every company except an archived one that is not active. */
    const visibleCompanies = createMemo(() =>
      orderedServers().filter((server) => server.active || statuses[server.id] !== "archived"),
    );
    /**
     * The companies the user made (Q1-(b), Q7-(b)): the visible ones minus every bare host.
     * An id check alone does not answer this — a host the user never made a company on
     * also carries a UUID — so the discriminator is the capability negotiation: a host
     * that negotiated without `company-v1` has no company to list. A server whose read
     * failed, or whose capabilities have not answered yet, stays listed with its warning
     * (its `unsupported` mark is false), because hiding it would look like a vanished
     * company instead of a read that has not answered.
     */
    const userCompanies = createMemo(() =>
      visibleCompanies().filter((server) => server.id !== LOCAL_SERVER_ID && unsupported[server.id] !== true),
    );
    return {
      /** The companies, in rail order: the local server first, then the joined servers. */
      companies: orderedServers,
      visibleCompanies,
      /** The companies the user made: the visible ones minus every bare host. */
      userCompanies,
      /** Whether the user made at least one company (Q1-(b)): the host alone does not count. */
      hasUserCompany: createMemo(() => hasUserCompany(userCompanies())),
      /** The organisation status of one server, or undefined while unknown. */
      companyStatus: (serverId: string): CompanyStatus | undefined => statuses[serverId],
      /** Whether the last company read of one server failed and no read has answered since. */
      companyReadFailed: (serverId: string): boolean => readFailed[serverId] === true,
      /** The last company read failure message of one server, or undefined when a read has answered since. */
      companyReadError: (serverId: string): string | undefined => readErrorMessages[serverId],
      /** Whether the host of one server negotiated capabilities without `company-v1`. */
      companyUnsupported: (serverId: string): boolean => unsupported[serverId] === true,
      /** Reads every company status again, after an archive, restore, or delete. */
      refreshCompanyStatuses,
      /** Connects to one server again, then reads every company status again. */
      retryCompanyRead,
      /** The selected company: the active server. */
      selectedCompany: activeServer,
      /** Selects a company: selects its server. */
      selectCompany: select,
      /** Opens the add-server flow that creates a company (create local or join). */
      createCompany: add,
      deriveCompanyPrefix,
    };
  },
});

export const CompanyProvider = Company.provider;
export const useCompany = Company.use;
