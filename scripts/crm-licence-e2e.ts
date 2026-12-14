/**
 * End to end proof for the CRM Studio licence screen path, on synthetic
 * data only. A throwaway Ed25519 key pair builds codes in the real format.
 *
 * Covers: no licence, a misshapen code refused before any write, a valid
 * code typed in lower case sealed and read back, forged and expired codes
 * refused without touching the licence that still works, the owner account
 * exempt with no field and no save, expired and invalid stored states, an
 * unreadable sealed file replaced by a valid save, a cipher that cannot
 * persist refused as storage with nothing in plain text, and status
 * payloads that carry no code.
 *
 * Usage: bun scripts/crm-licence-e2e.ts
 */
import { generateKeyPairSync, sign } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkCrmLicence, readStoredLicenceCode } from "../src/main/crm-licence";
import { CrmStudioRuntime, createNodeChildSpawner } from "../src/main/crm-studio-runtime";
import { decodeCrmLicenceSaveResult, decodeCrmLicenceStatus } from "../src/preload/app-decoding";

const results: Array<{ name: string; pass: boolean; detail?: string }> = [];
function check(name: string, pass: boolean, detail?: string): void {
  results.push({ name, pass, detail });
  process.stdout.write(`${pass ? "PASS" : "FAIL"} ${name}${detail ? ` ${detail}` : ""}\n`);
}

const { publicKey, privateKey } = generateKeyPairSync("ed25519");
const publicKeyHex = publicKey.export({ format: "der", type: "spki" }).subarray(-32).toString("hex");
const BASE32 = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function base32Encode(data: Buffer): string {
  let bits = 0;
  let bitCount = 0;
  let out = "";
  for (const byte of data) {
    bits = (bits << 8) | byte;
    bitCount += 8;
    while (bitCount >= 5) {
      bitCount -= 5;
      out += BASE32[(bits >> bitCount) & 31];
    }
  }
  if (bitCount > 0) out += BASE32[(bits << (5 - bitCount)) & 31];
  return out;
}
function licenceCode(tier: string, expiresAtSeconds: number): string {
  const client = Buffer.from("e2e-client", "utf8");
  const issued = Buffer.alloc(4);
  issued.writeUInt32BE(Math.floor(Date.now() / 1000) - 86_400);
  const expiry = Buffer.alloc(4);
  expiry.writeUInt32BE(expiresAtSeconds);
  const payload = Buffer.concat([
    Buffer.from([1]),
    Buffer.from(tier, "ascii"),
    Buffer.from([client.length]),
    client,
    issued,
    expiry,
    Buffer.alloc(16, 7),
  ]);
  const token = Buffer.concat([payload, sign(null, payload, privateKey)]);
  const blocks = base32Encode(token).match(/.{1,4}/gu) ?? [];
  return `CRM-${tier}-${blocks.join("-")}`;
}

// A reversible stand in for the secure store cipher shape. The sealed bytes
// carry no plain code, which is the property under test here.
const fakeCipher = {
  canPersist: () => true,
  encrypt: (value: string) => Buffer.from([...Buffer.from(value, "utf8")].map((byte) => byte ^ 0x5a)),
  decrypt: (value: Buffer) => Buffer.from([...value].map((byte) => byte ^ 0x5a)).toString("utf8"),
};

const studioText = () => ({
  title: "CRM Studio",
  description: "Local database",
  leads: "Leads",
  campaigns: "Campaigns",
  waiting: "Waiting replies",
  empty: "Not answering",
});

function runtimeFor(rootDir: string, account: string, cipher = fakeCipher): CrmStudioRuntime {
  return new CrmStudioRuntime({
    rootDir,
    accountEmail: () => account,
    ownerEmailHashes: ["dce48b669367a23853e58731db6525a7efadeb1e245f4967bfea3b5125aa1582"],
    spawnChild: createNodeChildSpawner(join(import.meta.dir, "..", "src", "main", "crm-service-host.ts")),
    studioText,
    licencePublicKeyHex: publicKeyHex,
    licenceCipher: cipher,
    whatsappEntryPath: null,
  });
}

const nowSeconds = Math.floor(Date.now() / 1000);
const validCode = licenceCode("B", nowSeconds + 86_400 * 365);
const expiredCode = licenceCode("C", nowSeconds - 3_600);
const forgedCode = `${validCode.slice(0, -1)}${validCode.endsWith("A") ? "B" : "A"}`;
const roots: string[] = [];
async function freshRoot(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "crm-licence-e2e-"));
  roots.push(root);
  return root;
}

try {
  // 1. No licence, then a misshapen code refused before any write.
  const root = await freshRoot();
  const runtime = runtimeFor(root, "client@example.com");
  const none = await runtime.licenceStatus();
  check("no licence reads as none", none.state === "none" && none.tier === null, JSON.stringify(none));
  const misshapen = await runtime.saveLicence("bukan kode lisensi");
  check(
    "misshapen code refused as format",
    !misshapen.saved && misshapen.refusal === "format" && misshapen.status.state === "none",
  );
  check("misshapen code wrote nothing", !existsSync(join(root, "licence.enc")) && !existsSync(join(root, "licence")));

  // 2. A valid code typed in lower case is sealed and read back.
  const saved = await runtime.saveLicence(`  ${validCode.toLowerCase()}  `);
  check(
    "valid code saved as active business",
    saved.saved &&
      saved.refusal === null &&
      saved.status.state === "active" &&
      saved.status.tier === "business" &&
      saved.status.accounts === 5 &&
      saved.status.expiresAt !== null,
    JSON.stringify(saved.status),
  );
  const sealedText = await readFile(join(root, "licence.enc"), "utf8");
  check("sealed file carries no plain code", !sealedText.includes("CRM-B-") && !sealedText.includes(validCode));
  check("sealed code reads back canonical", (await readStoredLicenceCode(root, fakeCipher)) === validCode);
  const gate = await checkCrmLicence({
    rootDir: root,
    accountEmail: () => "client@example.com",
    publicKeyHex,
    cipher: fakeCipher,
  });
  check("activation gate allows the saved code", gate.allowed && gate.via === "licence");

  // 3. Forged and expired codes never replace the licence that works.
  const forged = await runtime.saveLicence(forgedCode);
  check("forged code refused", !forged.saved && forged.refusal === "forged" && forged.status.state === "active");
  const expiredSave = await runtime.saveLicence(expiredCode);
  check(
    "expired code refused",
    !expiredSave.saved && expiredSave.refusal === "expired" && expiredSave.status.state === "active",
  );
  check(
    "old licence untouched after refusals",
    (await readFile(join(root, "licence.enc"), "utf8")) === sealedText &&
      (await readStoredLicenceCode(root, fakeCipher)) === validCode,
  );

  // 4. Payloads carry no code and pass the strict preload decoder.
  const payloadText = JSON.stringify([none, saved, forged, expiredSave]);
  check("status payloads carry no code", !payloadText.includes(validCode) && !payloadText.includes("CRM-B-"));
  check(
    "decoder accepts the real payloads",
    decodeCrmLicenceStatus(saved.status).state === "active" && decodeCrmLicenceSaveResult(forged).refusal === "forged",
  );
  let decoderRefused = false;
  try {
    decodeCrmLicenceStatus({ ...saved.status, code: validCode });
  } catch {
    decoderRefused = true;
  }
  check("decoder refuses a payload with a code field", decoderRefused);

  // 5. The owner account is exempt. No code is asked for or saved.
  // Only the authenticated owner email counts, matched by embedded hash
  // in production and by the synthetic hash here. A display name, an
  // email local part, and an environment value never grant owner.
  const localPart = runtimeFor(await freshRoot(), "patria@contoh.com");
  check("patria@contoh.com is not owner", (await localPart.licenceStatus()).state === "none");
  process.env.CRM_OWNER_EMAIL = "client@example.com";
  const envNamed = runtimeFor(await freshRoot(), "client@example.com");
  check("environment cannot name an owner", (await envNamed.licenceStatus()).state === "none");
  delete process.env.CRM_OWNER_EMAIL;
  const displayName = runtimeFor(await freshRoot(), "patria");
  check("display name patria is not owner", (await displayName.licenceStatus()).state === "none");
  const ownerRoot = await freshRoot();
  const owner = runtimeFor(ownerRoot, " Owner@Example.com ");
  const ownerStatus = await owner.licenceStatus();
  check("owner reads as owner", ownerStatus.state === "owner" && ownerStatus.tier === null);
  const ownerSave = await owner.saveLicence(validCode);
  check("owner save is a no op", !ownerSave.saved && ownerSave.refusal === null && ownerSave.status.state === "owner");
  check("owner save wrote nothing", !existsSync(join(ownerRoot, "licence.enc")));

  // 6. Expired and invalid stored states read honestly.
  const expiredRoot = await freshRoot();
  await writeFile(join(expiredRoot, "licence"), `CRM_LICENCE_CODE=${expiredCode}\n`, { mode: 0o600 });
  const expiredStatus = await runtimeFor(expiredRoot, "client@example.com").licenceStatus();
  check(
    "expired stored licence reads expired with tier and date",
    expiredStatus.state === "expired" &&
      expiredStatus.tier === "basic" &&
      expiredStatus.accounts === 1 &&
      expiredStatus.expiresAt !== null,
    JSON.stringify(expiredStatus),
  );
  const invalidRoot = await freshRoot();
  await writeFile(join(invalidRoot, "licence"), `CRM_LICENCE_CODE=${forgedCode}\n`, { mode: 0o600 });
  const invalidStatus = await runtimeFor(invalidRoot, "client@example.com").licenceStatus();
  check("forged stored licence reads invalid", invalidStatus.state === "invalid" && invalidStatus.reason === "forged");

  // 7. An unreadable sealed file reads invalid and a valid save replaces it.
  const unreadableRoot = await freshRoot();
  await writeFile(join(unreadableRoot, "licence.enc"), "bukan-segel\n", { mode: 0o600 });
  const unreadableRuntime = runtimeFor(unreadableRoot, "client@example.com");
  const unreadable = await unreadableRuntime.licenceStatus();
  check(
    "unreadable sealed licence reads invalid",
    unreadable.state === "invalid" && unreadable.reason === "unreadable",
  );
  const replaced = await unreadableRuntime.saveLicence(validCode);
  check("valid save replaces the unreadable file", replaced.saved && replaced.status.state === "active");

  // 8. A cipher that cannot persist refuses as storage, nothing in plain text.
  const storageRoot = await freshRoot();
  const storageRuntime = runtimeFor(storageRoot, "client@example.com", {
    ...fakeCipher,
    canPersist: () => false,
  });
  const storage = await storageRuntime.saveLicence(validCode);
  check(
    "cipher that cannot persist refused as storage",
    !storage.saved && storage.refusal === "storage" && storage.status.state === "none",
  );
  check(
    "storage refusal wrote nothing plain",
    !existsSync(join(storageRoot, "licence.enc")) && !existsSync(join(storageRoot, "licence")),
  );
} finally {
  for (const root of roots) await rm(root, { recursive: true, force: true });
}

const passed = results.filter((result) => result.pass).length;
process.stdout.write(`crm licence e2e: ${passed}/${results.length}\n`);
if (passed !== results.length) process.exit(1);
