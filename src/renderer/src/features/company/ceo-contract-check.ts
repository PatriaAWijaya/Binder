import type { CompanyRow } from "@openbot/contracts/ipc";

/**
 * The D14 guard (one agent, one contracted CEO): whether `agentId` is already the contracted CEO
 * of another company this computer knows. One database holds one company, so no store or service
 * can answer this; the desktop reads `company:read` on each known local server and compares
 * `ceoAgentId`. The Contract step (B3) reuses this helper before it records a contract.
 *
 * A read that fails is skipped, never a refusal: a server that cannot answer must not strand the
 * hire. Honest limit: an agent id lives on one server, so the guard only fires when the same
 * agent identity shows up on two servers, which a normal create never produces.
 */
export async function isCeoContractedElsewhere(
  agentId: string,
  options: {
    /** The company the agent is hired for; its own read is not a refusal. */
    serverId: string;
    /** The servers this computer knows, with their kind. Only local ones hold a company here. */
    servers: readonly { id: string; kind: string }[];
    /** The company row of one server, as `company:read` answers it. */
    readCompany: (serverId: string) => Promise<CompanyRow>;
  },
): Promise<boolean> {
  for (const server of options.servers) {
    if (server.kind !== "local" || server.id === options.serverId) continue;
    let company: CompanyRow;
    try {
      company = await options.readCompany(server.id);
    } catch {
      continue;
    }
    if (company.ceoAgentId === agentId) return true;
  }
  return false;
}
