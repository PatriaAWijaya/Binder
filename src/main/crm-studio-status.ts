import type { CrmStudioStatus } from "@openbot/contracts/ipc";

/** The Studio web UI health endpoint on this computer, as the tunnel or the package serves it. */
export const CRM_STUDIO_HEALTH_URL = "http://127.0.0.1:3300/health";

const CHECK_TIMEOUT_MS = 1_500;

/**
 * Reads whether CRM Studio really answers on this computer. The launch button opens the Studio
 * page only on `active`; a refused connection is `inactive` (Studio is not running), and anything
 * else that answers on the port is `failed`, because opening it would show the wrong service.
 */
export async function checkCrmStudio(
  fetchImpl: typeof fetch = fetch,
  url: string = CRM_STUDIO_HEALTH_URL,
): Promise<CrmStudioStatus> {
  let response: Response;
  try {
    response = await fetchImpl(url, { signal: AbortSignal.timeout(CHECK_TIMEOUT_MS) });
  } catch (error) {
    const name = error instanceof Error ? error.name : "";
    const cause = error instanceof Error ? error.cause : undefined;
    const code = cause instanceof Error && "code" in cause ? cause.code : undefined;
    if (name === "TimeoutError" || name === "AbortError") return { state: "failed", reason: "timeout" };
    if (code === "ECONNREFUSED" || code === "ENOTFOUND" || code === "EHOSTUNREACH") {
      return { state: "inactive", reason: "unreachable" };
    }
    return { state: "inactive", reason: "unreachable" };
  }
  if (!response.ok) return { state: "failed", reason: "wrong-service" };
  const body = await response.json().catch(() => null);
  if (body !== null && typeof body === "object" && "ok" in body && body.ok === true) {
    return { state: "active", reason: null };
  }
  return { state: "failed", reason: "wrong-service" };
}
