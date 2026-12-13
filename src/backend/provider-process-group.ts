import { type ChildProcess, spawn } from "node:child_process";

/**
 * Outside Windows, the Claude, Codex and Pi CLIs start as the leaders of process groups of their own
 * (`detached`). Their MCP servers and the processes they start stay in that group. Their shell
 * commands do not: each command runs in a group of its own, so a server that the user started from
 * the agent keeps running. ACP agents do not get a group: each agent runs its own shell commands, and
 * some can leave them in the agent's group, where the group stop would end them.
 *
 * Windows has no process group. `taskkill /T` stops the tree there (`windows-process-tree.ts`).
 */
export const PROVIDER_PROCESS_GROUP = process.platform !== "win32";

/** How long the rest of the group gets after SIGTERM, as `endProcessTree` gives the leader. */
const GROUP_KILL_GRACE_MS = 2_000;

/** Sends a signal to a process group. False when no process of the group is left. */
function signalProcessGroup(leader: number, signal: NodeJS.Signals): boolean {
  try {
    process.kill(-leader, signal);
    return true;
  } catch {
    return false;
  }
}

/**
 * Ends what is left of a provider's process group when the provider exits, for any reason: a stop,
 * the end of its stdin, or a crash. The provider stops its own children first, as before. A child of
 * an MCP server outlived that stop: the CLI ended the server, and the server's child moved to `init`
 * with no owner (measured with Claude Code 2.1.318 on macOS, 5 of 5 runs). SIGKILL follows after the
 * grace when the group is still there.
 *
 * Only for a child spawned with `detached: PROVIDER_PROCESS_GROUP`. Elsewhere the group is BINDER's.
 */
export function endProcessGroupOnExit(child: ChildProcess): void {
  const leader = child.pid;
  if (!PROVIDER_PROCESS_GROUP || leader === undefined) return;
  child.once("exit", () => {
    if (!signalProcessGroup(leader, "SIGTERM")) return;
    setTimeout(() => signalProcessGroup(leader, "SIGKILL"), GROUP_KILL_GRACE_MS).unref();
  });
}
const groupsToEndOnQuit = new Set<number>();

function endGroupsOnQuit(): void {
  for (const leader of groupsToEndOnQuit) signalProcessGroup(leader, "SIGKILL");
}

function endGroupOnQuit(leader: number): () => void {
  if (groupsToEndOnQuit.size === 0) process.once("exit", endGroupsOnQuit);
  groupsToEndOnQuit.add(leader);
  return () => {
    if (!groupsToEndOnQuit.delete(leader) || groupsToEndOnQuit.size > 0) return;
    process.off("exit", endGroupsOnQuit);
  };
}

type GroupReadFailure = Error & { code?: string | number | null; killed?: boolean; signal?: NodeJS.Signals | null };

export function readProcessGroupOutput(
  file: string,
  args: readonly string[],
  options: { env: NodeJS.ProcessEnv; timeout: number; maxBuffer: number; signal: AbortSignal; cwd?: string },
): Promise<{ stdout: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(file, [...args], {
      env: options.env,
      detached: true,
      ...(options.cwd === undefined ? {} : { cwd: options.cwd }),
    });
    const leader = child.pid;
    if (leader === undefined) {
      child.once("error", reject);
      return;
    }
    const forget = endGroupOnQuit(leader);
    const chunks: Buffer[] = [];
    let size = 0;
    let failure: GroupReadFailure | null = null;
    let ending = false;
    let settled = false;
    const endGroup = () => {
      if (ending) return;
      ending = true;
      if (!signalProcessGroup(leader, "SIGTERM")) return forget();
      setTimeout(() => {
        signalProcessGroup(leader, "SIGKILL");
        forget();
      }, GROUP_KILL_GRACE_MS).unref();
    };
    const stop = (error: GroupReadFailure) => {
      failure ??= error;
      child.stdout.destroy();
      child.stderr.destroy();
      endGroup();
    };
    const timer = setTimeout(
      () => stop(Object.assign(new Error(`Command timed out: ${file}`), { killed: true, signal: "SIGTERM" as const })),
      options.timeout,
    );
    const abort = () => stop(Object.assign(new Error("The operation was aborted"), { name: "AbortError" }));
    const settle = (error: GroupReadFailure | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      options.signal.removeEventListener("abort", abort);
      if (error) reject(error);
      else resolve({ stdout: Buffer.concat(chunks).toString("utf8") });
    };
    if (options.signal.aborted) abort();
    else options.signal.addEventListener("abort", abort, { once: true });
    child.stdout.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size <= options.maxBuffer) chunks.push(chunk);
      else stop(Object.assign(new RangeError("stdout maxBuffer length exceeded"), { killed: true }));
    });
    child.stderr.resume();
    child.once("exit", endGroup);
    child.once("error", (error) => {
      stop(error);
      settle(error);
    });
    child.once("close", (code, signal) => {
      if (failure) return settle(failure);
      if (code === 0) return settle(null);
      settle(Object.assign(new Error(`Command failed: ${file}`), { code, signal, killed: false }));
    });
  });
}
