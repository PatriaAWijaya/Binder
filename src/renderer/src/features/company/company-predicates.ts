import { LOCAL_SERVER_ID, type ServerSummary } from "@openbot/contracts/ipc";

/**
 * A company the user made (Q1-(b), Q7-(b)): any server except the host on this computer.
 * The host is the default server `LOCAL_SERVER_ID` ("local"); it is never a company. A server
 * the user created on this computer and a server they joined or host elsewhere both count.
 * This lives here, not in `company-context.tsx`, so `window-page-context.tsx` can use it
 * without an import cycle, and `ServerMenu` mirrors this one line because shared UI cannot
 * import the renderer.
 */
export function isUserCompanyServer(server: Pick<ServerSummary, "id">): boolean {
  return server.id !== LOCAL_SERVER_ID;
}

/** Whether the list holds at least one company the user made (Q1-(b), Q7-(b)). */
export function hasUserCompany(servers: readonly Pick<ServerSummary, "id">[]): boolean {
  return servers.some(isUserCompanyServer);
}
