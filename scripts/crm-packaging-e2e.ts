/**
 * Synthetic proof for the CRM packaging gate. It builds a fake bundle tree
 * in a temporary folder and runs scripts/check-crm-packaging.ts against it.
 * No installer is compiled and no real bundle is touched.
 */
import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { z } from "zod";

const repoRoot = join(import.meta.dir, "..");
let passed = 0;
let failed = 0;

function check(name: string, ok: boolean): void {
  if (ok) passed += 1;
  else failed += 1;
  process.stdout.write(`${ok ? "ok" : "FAIL"} ${name}\n`);
}

async function write(root: string, rel: string, text: string): Promise<void> {
  const path = join(root, rel);
  await mkdir(join(path, ".."), { recursive: true });
  await writeFile(path, text);
}

async function fixture(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "crm-packaging-"));
  await write(
    root,
    "electron-builder.yml",
    [
      "extraResources:",
      "  - from: resources/waha",
      "  - from: resources/crm-worker",
      "asarUnpack:",
      "  - out/main/crm-service-host.js",
      "  - out/main/crm-whatsapp-launcher.js",
      "  - node_modules/@electric-sql/pglite/**/*",
      "",
    ].join("\n"),
  );
  await write(root, "resources/waha/dist/main.js", "// fake\n");
  await write(root, "resources/waha/LICENSE", "Apache License\nVersion 2.0\n");
  await write(root, "resources/waha/NOTICE", "WAHA notice\n");
  await write(
    root,
    "resources/waha/bundle-manifest.json",
    JSON.stringify({ engine: "NOWEB", platform: "linux", arch: "x64", missing: [], totalBytes: 100 }),
  );
  await write(root, "resources/crm-worker/bin/python3", "fake\n");
  await write(root, "resources/crm-worker/worker/crm_worker.py", "# fake\n");
  await write(root, "resources/crm-worker/mcp/crm_mcp.py", "# fake\n");
  await write(root, "resources/crm-worker/LICENSE", "Python Software Foundation License Version 2\n");
  await write(
    root,
    "resources/crm-worker/bundle-manifest.json",
    JSON.stringify({
      platform: "linux",
      arch: "x64",
      licenceFound: true,
      totalBytes: 100,
      components: { mcp: 10 },
    }),
  );
  return root;
}

function runGate(root: string, platform: string, arch: string): { code: number; out: string } {
  try {
    const out = execFileSync(
      "bun",
      [join(repoRoot, "scripts/check-crm-packaging.ts"), "--platform", platform, "--arch", arch, "--root", root],
      { encoding: "utf8" },
    );
    return { code: 0, out };
  } catch (error) {
    const shape = z
      .looseObject({ status: z.number().optional(), stdout: z.string().optional(), stderr: z.string().optional() })
      .safeParse(error);
    const e = shape.success ? shape.data : {};
    return { code: e.status ?? 1, out: `${e.stdout ?? ""}${e.stderr ?? ""}` };
  }
}

const root = await fixture();
try {
  const ok = runGate(root, "linux", "x64");
  check("matching linux x64 bundles pass", ok.code === 0 && ok.out.includes("OK linux x64"));

  const wrongArch = runGate(root, "linux", "arm64");
  check("x64 bundle in an arm64 installer fails", wrongArch.code === 1 && wrongArch.out.includes("arch"));

  const wrongPlatform = runGate(root, "darwin", "x64");
  check("linux bundle in a macOS installer fails", wrongPlatform.code === 1 && wrongPlatform.out.includes("platform"));

  await write(root, "resources/waha/install.sh", "#!/bin/sh\n");
  const installScript = runGate(root, "linux", "x64");
  check("install script in a bundle fails", installScript.code === 1 && installScript.out.includes("install.sh"));
  await rm(join(root, "resources/waha/install.sh"));

  await write(root, "resources/crm-worker/LICENSE", "licence must travel with this runtime\n");
  const placeholder = runGate(root, "linux", "x64");
  check("placeholder Python licence fails", placeholder.code === 1 && placeholder.out.includes("LICENSE"));
  await write(root, "resources/crm-worker/LICENSE", "Python Software Foundation License Version 2\n");

  await rm(join(root, "resources/waha"), { recursive: true });
  const missingWaha = runGate(root, "linux", "x64");
  check(
    "missing WAHA bundle fails instead of a silent skip",
    missingWaha.code === 1 && missingWaha.out.includes("waha"),
  );
} finally {
  await rm(root, { recursive: true, force: true });
}

process.stdout.write(`crm-packaging-e2e: ${passed}/${passed + failed}\n`);
if (failed > 0) process.exit(1);
