import { spawnSync } from "node:child_process";
import { createOpenBotLogger } from "@openbot/logging";

const logger = createOpenBotLogger("install-git-hooks");

const repositoryRoot = runGit(["rev-parse", "--show-toplevel"], false);
if (repositoryRoot === undefined) {
  logger.info("Skipping Git hook setup because this directory is not a Git repository.");
  process.exit(0);
}

const result = spawnSync("git", ["config", "core.hooksPath", ".githooks"], {
  cwd: repositoryRoot,
  stdio: "inherit",
});

if (result.status !== 0) {
  process.exit(result.status ?? 1);
}

// The write above can be silent but ineffective: a Git wrapper can inject
// `core.hooksPath=/dev/null` on each call, or scrub the key from the config, so the hooks
// would never run while this script claimed they were enabled. Read the effective value
// back and warn loudly when it is not `.githooks`. This stays exit 0 so `bun install`
// does not fail on a machine where the wrapper cannot be changed; run
// `git -c core.hooksPath=.githooks commit` there instead.
const effectiveHooksPath = runGit(["config", "--get", "core.hooksPath"], false);
if (effectiveHooksPath !== ".githooks") {
  logger.warn(
    `Git hooks are NOT enabled: core.hooksPath is ${effectiveHooksPath === undefined ? "unset" : JSON.stringify(effectiveHooksPath)}, not ".githooks". ` +
      `The pre-commit hook will not run. Commit with "git -c core.hooksPath=.githooks commit" instead.`,
  );
} else {
  logger.info("Git hooks enabled from .githooks.");
}

function runGit(args: string[], inheritOutput: boolean): string | undefined {
  const result = spawnSync("git", args, {
    encoding: "utf8",
    stdio: inheritOutput ? "inherit" : ["ignore", "pipe", "ignore"],
  });
  if (result.status !== 0) return undefined;
  return result.stdout?.trim() || undefined;
}
