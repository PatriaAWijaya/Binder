// What the account API's `/v2/remote/*` responses mean, for every client that connects through it.
//
// `apps/auth-api` serves them and two independent clients read them: `src/main/central-auth-manager.ts`
// on the desktop and `packages/team-client/src/remote-directory.ts` on mobile. Each carried its own
// copy of these shapes, including the Signal URL scheme check - a security rule that decides whether
// a ticket may be carried over an unencrypted socket, and the one thing two implementations of the
// same response must never disagree about.
//
// Decoding only. The request plumbing stays with each client because it genuinely differs: the
// desktop reads its session token per call, times out at ten seconds and raises an `AuthApiError`
// that carries the API's own error code to the renderer; the shared client holds a fixed bearer
// token and raises a `RemoteDirectoryError`. What they share is what the bytes mean.
//
// Guards rather than zod, like the rest of this package: it is in the graph of a Cloudflare Worker,
// an Expo app and an Electron renderer, and there is no runtime dependency to spend.

import { decodeRecord } from "./ipc-decoding";
import { isMobileConnectDevelopmentHost } from "./mobile-connect";
import { isNumber, isString } from "./runtime-values";

// The account-scoped session a client opens before it may ask for a ticket. `expiresAt` is
// milliseconds - the ticket's own `sessionExpiresAt` claim is the same instant in seconds.
export interface RemoteSession {
  sessionId: string;
  hostId: string;
  expiresAt: number;
}

// One ticket and where to spend it. The host half of the API answers the same shape from
// `/v2/remote/hosts/:hostId/ticket`, which is why this is not named for the session.
export interface RemoteSessionTicket {
  ticket: string;
  expiresAt: number;
  signalUrl: string;
}

export function decodeRemoteSession(value: unknown): RemoteSession {
  const record = decodeRecord(value, "remote session");
  return {
    sessionId: text(record.sessionId, "sessionId"),
    hostId: text(record.hostId, "hostId"),
    expiresAt: timestamp(record.expiresAt, "remote session expiration"),
  };
}

export function decodeRemoteSessionTicket(value: unknown): RemoteSessionTicket {
  const record = decodeRecord(value, "remote connection bootstrap");
  const signalUrl = text(record.signalUrl, "signalUrl");
  const signal = new URL(signalUrl);
  // `ws:` is allowed only against a development host, because the ticket is a bearer credential and
  // this is the last place that can refuse to put it on the wire in the clear.
  if (signal.protocol !== "wss:" && !(signal.protocol === "ws:" && isMobileConnectDevelopmentHost(signal.hostname))) {
    throw new Error("Invalid Remote Signal URL.");
  }
  return {
    ticket: text(record.ticket, "ticket"),
    expiresAt: timestamp(record.expiresAt, "remote ticket expiration"),
    signalUrl,
  };
}

function text(value: unknown, field: string): string {
  if (!isString(value)) throw new Error(`Invalid ${field}.`);
  return value;
}

function timestamp(value: unknown, label: string): number {
  if (!isNumber(value) || !Number.isSafeInteger(value)) throw new Error(`Invalid ${label}.`);
  return value;
}

export const INGRESS_HOME_REQUESTS = ["place", "entry", "keep"] as const;

export const INGRESS_TICKET_ROUTES = ["slack", "discord", "telegram", "webhook"] as const;

export type IngressHomeRequest = (typeof INGRESS_HOME_REQUESTS)[number];

export interface IngressRouteFailure {
  error: string;
}

export type IngressRouteResult = IngressRouteTicket | IngressRouteFailure;

export interface IngressRouteTicket {
  ticket: string;
  ids: readonly string[] | null;
}

export type IngressTicketRoute = (typeof INGRESS_TICKET_ROUTES)[number];

export interface IngressTickets extends RemoteSessionTicket {
  routes: Partial<Record<IngressTicketRoute, IngressRouteResult>>;
}

export interface RemoteSessionStart extends RemoteSession {
  ticket: RemoteSessionTicket | null;
}

export function decodeIngressTickets(value: unknown, wanted: readonly IngressTicketRoute[]): IngressTickets {
  const bootstrap = decodeRemoteSessionTicket(value);
  const record = decodeRecord(value, "ingress tickets");
  const routes = decodeRecord(record.routes, "ingress routes");
  const decoded: Partial<Record<IngressTicketRoute, IngressRouteResult>> = {};
  for (const route of wanted) decoded[route] = ingressRouteResult(routes[route], route);
  return { ...bootstrap, routes: decoded };
}

export function decodeRemoteSessionStart(value: unknown): RemoteSessionStart {
  const session = decodeRemoteSession(value);
  const sessionTicket = decodeRecord(value, "remote session").sessionTicket;
  if (sessionTicket === undefined) return { ...session, ticket: null };
  try {
    return { ...session, ticket: decodeRemoteSessionTicket(sessionTicket) };
  } catch {
    return { ...session, ticket: null };
  }
}

export function parseIngressHomeRequest(value: unknown): IngressHomeRequest | null {
  return INGRESS_HOME_REQUESTS.find((known) => known === value) ?? null;
}

export function parseIngressTicketRoutes(value: unknown): ReadonlySet<IngressTicketRoute> | null {
  if (!Array.isArray(value) || value.length > INGRESS_TICKET_ROUTES.length) return null;
  const wanted = new Set<IngressTicketRoute>();
  for (const entry of value) {
    const route = INGRESS_TICKET_ROUTES.find((known) => known === entry);
    if (!route) return null;
    wanted.add(route);
  }
  return wanted;
}

function ingressRouteResult(value: unknown, route: IngressTicketRoute): IngressRouteResult {
  const record = decodeRecord(value, `${route} route`);
  if (isString(record.error)) return { error: record.error };
  const field = INGRESS_ROUTE_ID_FIELDS[route];
  const ids = field === null ? undefined : record[field];
  return {
    ticket: text(record.ticket, `${route} route ticket`),
    ids: Array.isArray(ids) && ids.every(isString) ? ids : null,
  };
}

const INGRESS_ROUTE_ID_FIELDS: Record<IngressTicketRoute, string | null> = {
  slack: "teams",
  discord: null,
  telegram: "chats",
  webhook: "routes",
};
