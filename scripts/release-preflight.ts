import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import { createOpenBotLogger } from "@openbot/logging";
import { roleIdProblems } from "./discord-announcement";
import { ANNOUNCEMENT_FILE, announcementProblems, ROLE_VARIABLE } from "./discord-release-announcement";
import { forkSectionProblems } from "./release-notes";
import { whatsNewTranslationProblems } from "./whats-new-translations";

const logger = createOpenBotLogger("release-preflight");

const packageJson = JSON.parse(await readFile("package.json", "utf8"));
if (!isDynamicRecord(packageJson) || !isString(packageJson.version)) {
  throw new Error("package.json has no valid version.");
}
const changelog = await readFile("CHANGELOG.md", "utf8");
const failures: string[] = [];

if (!/^\d+\.\d+\.\d+$/.test(packageJson.version)) failures.push("package version is not semver");
failures.push(...forkSectionProblems(changelog, packageJson.version));
failures.push(...announcementProblems(await readFile(ANNOUNCEMENT_FILE, "utf8"), packageJson.version));
// A release can have no What's new entry when it has nothing to show. That choice
// must be explicit: pass --allow-missing-whats-new, or the missing entry fails here.
const allowMissingWhatsNew = process.argv.includes("--allow-missing-whats-new");
failures.push(...whatsNewTranslationProblems(packageJson.version, { allowMissing: allowMissingWhatsNew }));
try {
  if (run("git", ["status", "--porcelain"])) failures.push("working tree is not clean");
} catch {
  failures.push("The working tree could not be inspected");
}
try {
  if (run("git", ["rev-list", "--left-right", "--count", "origin/binder...HEAD"]) !== "0\t0") {
    failures.push("binder is not synchronized with origin/binder");
  }
} catch {
  failures.push("The branch could not be compared with origin/binder");
}
try {
  if (run("git", ["tag", "--list", `v${packageJson.version}`])) {
    failures.push(`tag v${packageJson.version} already exists`);
  }
} catch {
  failures.push(`The local tag v${packageJson.version} could not be inspected`);
}
try {
  if (run("git", ["ls-remote", "--tags", "origin", `v${packageJson.version}`])) {
    failures.push(`tag v${packageJson.version} already exists on origin`);
  }
} catch {
  failures.push(`The origin tag v${packageJson.version} could not be inspected`);
}

let releaseSecrets = "";
let releaseSecretsChecked = false;
try {
  releaseSecrets = run("gh", ["secret", "list", "--env", "release"]);
  releaseSecretsChecked = true;
} catch {
  failures.push("GitHub release secrets could not be inspected");
}
// An inspection failure leaves `releaseSecrets` empty, and an empty list must not read as
// "every secret is missing": report the missing secrets only when the list was read.
if (releaseSecretsChecked) {
  for (const name of [
    "CSC_LINK",
    "CSC_KEY_PASSWORD",
    "CSC_INSTALLER_LINK",
    "CSC_INSTALLER_KEY_PASSWORD",
    "APPLE_ID",
    "APPLE_APP_SPECIFIC_PASSWORD",
    "APPLE_TEAM_ID",
    "MAC_PROVISIONING_PROFILE",
    "DISCORD_RELEASE_WEBHOOK_URL",
  ]) {
    if (!releaseSecrets.split("\n").some((line) => line.startsWith(`${name}\t`))) {
      failures.push(`GitHub release secret ${name} is missing`);
    }
  }
}
// The Discord post mentions this role. Without it, the post job fails after the release.
try {
  const roleId = run("gh", [
    "variable",
    "list",
    "--json",
    "name,value",
    "--jq",
    `.[] | select(.name == "${ROLE_VARIABLE}") | .value`,
  ]);
  failures.push(...roleIdProblems(`GitHub repository variable ${ROLE_VARIABLE}`, roleId, true));
} catch {
  failures.push(`GitHub repository variable ${ROLE_VARIABLE} could not be inspected`);
}

try {
  const productionSecrets = run("gh", ["secret", "list", "--env", "cloudflare-production"]);
  for (const name of ["BOAT_TEMPLATE_API_KEY", "CLOUDFLARE_PRODUCTION_DEPLOY_TOKEN"]) {
    if (!productionSecrets.split("\n").some((line) => line.startsWith(`${name}\t`))) {
      failures.push(`GitHub cloudflare-production secret ${name} is missing`);
    }
  }
  if (!run("gh", ["variable", "get", "CLOUDFLARE_ACCOUNT_ID", "--env", "cloudflare-production"])) {
    failures.push("GitHub cloudflare-production variable CLOUDFLARE_ACCOUNT_ID is missing");
  }
  // Production previously admitted only main. The hosted release also needs stable tags.
  const environment = JSON.parse(run("gh", ["api", "repos/{owner}/{repo}/environments/cloudflare-production"]));
  if (!isDynamicRecord(environment)) throw new Error("Invalid production environment response.");
  const policy = environment.deployment_branch_policy;
  if (isDynamicRecord(policy) && policy.custom_branch_policies === true) {
    const tags = run("gh", [
      "api",
      "repos/{owner}/{repo}/environments/cloudflare-production/deployment-branch-policies",
      "--paginate",
      "--jq",
      '.branch_policies[] | select(.type == "tag") | .name',
    ]).split("\n");
    if (!tags.includes("v*.*.*")) failures.push("Allow tag pattern v*.*.* in cloudflare-production.");
  } else if (isDynamicRecord(policy) && policy.protected_branches === true) {
    failures.push("Use main and tag pattern v*.*.* deployment rules in cloudflare-production.");
  }
} catch {
  failures.push("The hosted release environment settings could not be verified.");
}

if (failures.length > 0) {
  logger.error("BINDER release preflight failed:\n");
  for (const failure of failures) logger.error(`- ${failure}`);
  logger.error("\nNo release tag was created.");
  process.exitCode = 1;
} else {
  logger.info(`BINDER v${packageJson.version} release preflight passed.`);
}

function run(command: string, args: string[]): string {
  return execFileSync(command, args, { encoding: "utf8" }).trim();
}
