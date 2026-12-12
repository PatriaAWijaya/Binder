/**
 * Smoke for the CRM Studio launch check in the main process. A fake Studio, a wrong service, and
 * a dead port must read as active, failed, and inactive. Writes a JSON report and exits nonzero
 * on any mismatch.
 *
 * Usage: bun scripts/crm-studio-status-smoke.ts
 */
import { mkdir, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { checkCrmStudio } from "../src/main/crm-studio-status";

async function serve(body: string, status = 200): Promise<{ url: string; close: () => Promise<void> }> {
  const server = createServer((_request, response) => {
    response.writeHead(status, { "content-type": "application/json" });
    response.end(body);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (address === null || typeof address === "string") throw new Error("No port.");
  return {
    url: `http://127.0.0.1:${address.port}/health`,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

const studio = await serve(JSON.stringify({ ok: true }));
const wrong = await serve(JSON.stringify({ hello: "world" }));
const dead = await serve(JSON.stringify({ ok: true }));
await dead.close();

const cases = [
  { name: "studio answers", url: studio.url, want: { state: "active", reason: null } },
  { name: "wrong service answers", url: wrong.url, want: { state: "failed", reason: "wrong-service" } },
  { name: "nothing answers", url: dead.url, want: { state: "inactive", reason: "unreachable" } },
] as const;

const results = [];
for (const testCase of cases) {
  const got = await checkCrmStudio(fetch, testCase.url);
  const pass = got.state === testCase.want.state && got.reason === testCase.want.reason;
  results.push({ name: testCase.name, want: testCase.want, got, pass });
}
await studio.close();
await wrong.close();

await mkdir(".openbot-build", { recursive: true });
await writeFile(".openbot-build/crm-studio-status-smoke.json", `${JSON.stringify(results, null, 2)}\n`);
for (const result of results) {
  process.stdout.write(`${result.pass ? "PASS" : "FAIL"} ${result.name}: ${JSON.stringify(result.got)}\n`);
}
if (results.some((result) => !result.pass)) process.exit(1);
