import { Context, Effect, Layer, Schema } from "effect";
import { mailBounceSuppressionCutoff, mailRecipientDayCutoff } from "./mail-guard";

const RATE_LIMIT_WINDOW_MS = 15 * 60_000;
const MAIL_DELIVERY_EVENT_RETENTION_MS = 8 * 24 * 60 * 60_000;

export interface AuthRetentionResult {
  challenges: number;
  sessions: number;
  rateLimits: number;
  teamTickets: number;
  remoteSessions: number;
  remoteInvites: number;
  mobileConnectLinks: number;
  serverClaims: number;
  companySignIn: number;
  mailGuard: number;
}

interface AuthRetentionOperation {
  name: keyof AuthRetentionResult;
  table: string;
  where: string;
  parameters: number[];
}

function expiredBefore(
  name: keyof AuthRetentionResult,
  table: string,
  column: string,
  cutoff: number,
): AuthRetentionOperation {
  return { name, table, where: `${column} <= ?`, parameters: [cutoff] };
}

function markedBefore(
  name: keyof AuthRetentionResult,
  table: string,
  column: string,
  cutoff: number,
): AuthRetentionOperation {
  return { name, table, where: `${column} IS NOT NULL AND ${column} <= ?`, parameters: [cutoff] };
}

export function authRetentionOperations(now: number): AuthRetentionOperation[] {
  return [
    expiredBefore("challenges", "email_login_challenges", "expires_at", now),
    {
      name: "sessions",
      table: "auth_sessions",
      where: "expires_at <= ? OR revoked_at IS NOT NULL",
      parameters: [now],
    },
    expiredBefore("rateLimits", "auth_rate_limits", "window_start", now - RATE_LIMIT_WINDOW_MS),
    {
      name: "teamTickets",
      table: "team_auth_tickets",
      where: "expires_at <= ? OR consumed_at IS NOT NULL",
      parameters: [now],
    },
    expiredBefore("remoteSessions", "remote_sessions", "expires_at", now - 10 * 60_000),
    markedBefore("remoteSessions", "remote_sessions", "ended_at", now - 10 * 60_000),
    expiredBefore("remoteInvites", "remote_invites", "expires_at", now - 24 * 60 * 60_000),
    markedBefore("remoteInvites", "remote_invites", "used_at", now - 24 * 60 * 60_000),
    markedBefore("remoteInvites", "remote_invites", "revoked_at", now - 24 * 60 * 60_000),
    // A revoked link signs in no phone. Revoke finds the phones it signed in by host, not by this row.
    markedBefore("mobileConnectLinks", "mobile_connect_links", "revoked_at", now),
    {
      name: "serverClaims",
      table: "server_claims",
      where: "expires_at <= ? OR redeemed_at IS NOT NULL",
      parameters: [now],
    },
    expiredBefore("companySignIn", "company_sign_in_flows", "expires_at", now),
    {
      name: "companySignIn",
      table: "company_sign_in_codes",
      where: "expires_at <= ? OR redeemed_at IS NOT NULL",
      parameters: [now],
    },
    expiredBefore("mailGuard", "mail_recipient_days", "day", mailRecipientDayCutoff(now)),
    expiredBefore("mailGuard", "mail_delivery_events", "occurred_at", now - MAIL_DELIVERY_EVENT_RETENTION_MS),
    {
      name: "mailGuard",
      table: "mail_suppressions",
      where: "reason = 'bounce' AND updated_at <= ?",
      parameters: [mailBounceSuppressionCutoff(now)],
    },
  ];
}

export function authRetentionSelect(operation: AuthRetentionOperation): string {
  return `SELECT rowid FROM ${operation.table} WHERE ${operation.where} LIMIT ?`;
}

class AuthRetentionDatabase extends Context.Service<AuthRetentionDatabase, D1Database>()(
  "@openbot/auth-api/AuthRetentionDatabase",
) {}

class AuthRetentionError extends Schema.TaggedError<AuthRetentionError>()("AuthRetentionError", {
  message: Schema.String,
}) {}

const prune = Effect.fn("AuthRetention.prune")(function* (now: number) {
  const database = yield* AuthRetentionDatabase;
  const operations = authRetentionOperations(now);
  const results = yield* Effect.tryPromise({
    try: () =>
      database.batch(
        operations.map((operation) =>
          database.prepare(`DELETE FROM ${operation.table} WHERE ${operation.where}`).bind(...operation.parameters),
        ),
      ),
    catch: () => new AuthRetentionError({ message: "Account data retention failed." }),
  });
  const deleted: AuthRetentionResult = {
    challenges: 0,
    sessions: 0,
    rateLimits: 0,
    teamTickets: 0,
    remoteSessions: 0,
    remoteInvites: 0,
    mobileConnectLinks: 0,
    serverClaims: 0,
    companySignIn: 0,
    mailGuard: 0,
  };
  for (const [index, operation] of operations.entries()) {
    deleted[operation.name] += results[index]?.meta.changes ?? 0;
  }
  return deleted;
});

export function pruneExpiredAuthData(database: D1Database, now: number) {
  return prune(now).pipe(Effect.provide(Layer.succeed(AuthRetentionDatabase)(database)));
}
