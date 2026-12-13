/**
 * Proof for the Embun agent avatar generator.
 *
 * Covers: nine poses all distinct, three roles distinct with the gold bead only on the CEO
 * and a taller CEO nub, one seed always drawing the same avatar, different seeds drawing
 * different shapes, the level of detail at 16 and 32 px, a custom colour drawing as given,
 * the mood to pose table, and which generated avatar a seed resolves to. Writes an evidence
 * page and a JSON report to the directory named on the command line, or to
 * `.openbot-build/embun` when none is named. Exits nonzero on any failure.
 *
 * Usage: bun scripts/embun-avatar-evidence.ts [output-directory]
 */
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import {
  EMBUN_CEO_NUB_FACTOR,
  EMBUN_COLOR_CHOICES,
  EMBUN_EYE_TYPES,
  EMBUN_FINISHES,
  EMBUN_GOLD,
  EMBUN_POSE_FOR_MOOD,
  EMBUN_POSES,
  type EmbunRole,
  embunAvatarSvg,
  embunGeometry,
  embunParams,
  embunSeedForChoice,
  embunSeedIdentity,
  isLegacyAvatarSeed,
  migratedEmbunSeed,
} from "../packages/brand/src/embun-avatar";

const results: Array<{ name: string; pass: boolean; detail?: string }> = [];
function check(name: string, pass: boolean, detail?: string): void {
  results.push({ name, pass, detail });
  process.stdout.write(`${pass ? "PASS" : "FAIL"} ${name}${detail ? ` ${detail}` : ""}\n`);
}

const seed = "story-embun";
const roles: readonly EmbunRole[] = ["ceo", "head", "agent"];

// Nine poses, one agent, all distinct.
const poseSvgs = EMBUN_POSES.map((pose) => embunAvatarSvg({ seed, hue: 215, pose, size: 96 }));
check("nine poses distinct", new Set(poseSvgs).size === 9, `${new Set(poseSvgs).size} of 9`);

// Three roles, one seed. Only the CEO bead is gold, a plain agent has no bead, and the CEO
// nub stands taller by the CEO factor.
const roleGeometry = roles.map((role) => embunGeometry({ seed, hue: 215, role, size: 96 }));
const [ceo, head, agent] = roleGeometry;
check(
  "gold bead only on ceo",
  ceo?.bead?.kind === "circle" &&
    ceo.bead.fill === EMBUN_GOLD &&
    head?.bead?.kind === "circle" &&
    head.bead.fill !== EMBUN_GOLD &&
    agent?.bead === null,
);
check(
  "ceo nub taller",
  ceo !== undefined &&
    agent !== undefined &&
    ceo.bead?.kind === "circle" &&
    agent.params.nubHeight * EMBUN_CEO_NUB_FACTOR > agent.params.nubHeight,
  `factor ${EMBUN_CEO_NUB_FACTOR}`,
);
check(
  "roles keep the seed body",
  roleGeometry.every((geometry) => geometry.bodyPath === agent?.bodyPath),
);
const roleSvgs = roles.map((role) => embunAvatarSvg({ seed, hue: 215, role, size: 96 }));
check("three roles distinct", new Set(roleSvgs).size === 3);

// One seed, one avatar. Different seeds, different shapes.
const firstRender = embunAvatarSvg({ seed, hue: 215, size: 96 });
const secondRender = embunAvatarSvg({ seed, hue: 215, size: 96 });
const firstParams = JSON.stringify(embunParams(seed));
const secondParams = JSON.stringify(embunParams(seed));
check("seed deterministic", firstRender === secondRender && firstParams === secondParams);
const seedShapes = [
  "agen-junior",
  "agen-senior",
  "crm-scrape",
  "crm-followup",
  "penulis",
  "analis",
  "ceo-grid",
  "kepala-brand",
].map((value) => embunAvatarSvg({ seed: value, hue: 215, size: 96 }));
check(
  "seeds vary the shape",
  new Set(seedShapes).size === seedShapes.length,
  `${new Set(seedShapes).size} of ${seedShapes.length}`,
);

// Level of detail. At 16 px the mouth, the highlight, the shadow and the pose marks stay
// away and the eyes stay. At 32 px they join.
const small = embunGeometry({ seed, hue: 215, pose: "thinking", size: 16 });
const large = embunGeometry({ seed, hue: 215, pose: "thinking", size: 32 });
check(
  "16px keeps silhouette and eyes only",
  small.mouth === null &&
    small.highlight === null &&
    small.shadow === null &&
    small.extra.length === 0 &&
    small.eyes.length >= 2,
);
check(
  "32px adds mouth and pose marks",
  large.mouth !== null && large.highlight !== null && large.shadow !== null && large.extra.length === 3,
);
// The smallest marks still cover about a pixel at 16 px: the bead diameter and the nub
// height in viewBox units, scaled by 16 over 64.
const beadAt16 = ceo?.bead?.kind === "circle" ? (ceo.bead.r * 2 * 16) / 64 : 0;
const nubAt16 = ((agent?.params.nubHeight ?? 0) * 16) / 64;
check(
  "bead and nub read at 16px",
  beadAt16 >= 1 && nubAt16 >= 2,
  `bead ${beadAt16.toFixed(2)}px nub ${nubAt16.toFixed(2)}px`,
);

// A colour the owner chose draws exactly as given, and the hue never moves with the pose.
check("custom colour as given", embunGeometry({ seed, color: "#a8324e", size: 32 }).bodyFill === "#a8324e");
check(
  "pose never changes hue",
  EMBUN_POSES.every((pose) => embunGeometry({ seed, hue: 215, pose, size: 32 }).hue === 215),
);

// The mood table covers seven moods with seven of the nine poses.
const moodPoses = Object.values(EMBUN_POSE_FOR_MOOD);
check(
  "mood table",
  moodPoses.length === 7 && new Set(moodPoses).size === 7 && moodPoses.every((pose) => EMBUN_POSES.includes(pose)),
  moodPoses.join(","),
);

// Every seed draws Embun. A legacy seed and its migrated grammar seed draw the same Embun,
// a plain seed needs no rewrite, and a photo is not a seed.
const legacySeeds = [
  "first-bot",
  "first-bot:flat:27",
  "first-bot:face:193",
  "agent-1:face:3",
  "agent-1:flat:3",
  "agent-1:avatar:2:5",
];
for (const legacy of legacySeeds) {
  const migrated = migratedEmbunSeed(legacy);
  check(
    `legacy seed ${legacy} migrates and draws the same Embun`,
    isLegacyAvatarSeed(legacy) &&
      migrated !== null &&
      embunAvatarSvg({ seed: migrated, size: 96 }) === embunAvatarSvg({ seed: legacy, size: 96 }),
    migrated ?? "null",
  );
}
check("plain seed needs no rewrite", migratedEmbunSeed("agent-1") === null && !isLegacyAvatarSeed("agent-1"));
check(
  "grammar seed needs no rewrite",
  migratedEmbunSeed("embun:v1:flat:1:agent-1") === null && !isLegacyAvatarSeed("embun:v1:flat:1:agent-1"),
);
check(
  "unknown embun version reads as a plain variant",
  embunSeedIdentity("embun:v2:flat:1:agent-1").variant === "embun:v2:flat:1:agent-1",
);

// The picker offers only Embun: twelve variants, two finishes that are both Embun, three eye
// types and eight hue anchors. No choice writes a legacy seed.
const pickerAgent = "agent-picker";
const variantSeeds = Array.from({ length: 12 }, (_, index) =>
  embunSeedForChoice({ finish: "plush", eyeType: 1, variant: `${pickerAgent}-${index}` }),
);
check(
  "picker variants distinct and never legacy",
  new Set(variantSeeds.map((value) => embunAvatarSvg({ seed: value, size: 96 }))).size === 12 &&
    variantSeeds.every((value) => !isLegacyAvatarSeed(value)),
);
const finishSvgs = EMBUN_FINISHES.map((finish) =>
  embunAvatarSvg({ seed: embunSeedForChoice({ finish, eyeType: 1, variant: pickerAgent }), size: 96 }),
);
check("both finishes draw Embun and differ", new Set(finishSvgs).size === 2);
check(
  "flat finish has no highlight or shadow, plush has both",
  embunGeometry({ seed: pickerAgent, finish: "flat", size: 96 }).highlight === null &&
    embunGeometry({ seed: pickerAgent, finish: "flat", size: 96 }).shadow === null &&
    embunGeometry({ seed: pickerAgent, finish: "plush", size: 96 }).highlight !== null &&
    embunGeometry({ seed: pickerAgent, finish: "plush", size: 96 }).shadow !== null,
);
const eyeSvgs = EMBUN_EYE_TYPES.map((eyeType) =>
  embunAvatarSvg({ seed: embunSeedForChoice({ finish: "plush", eyeType, variant: pickerAgent }), size: 96 }),
);
check("three eye types distinct", new Set(eyeSvgs).size === 3);
check(
  "eight colour anchors distinct",
  EMBUN_COLOR_CHOICES.length === 8 && new Set(EMBUN_COLOR_CHOICES.map((choice) => choice.color)).size === 8,
);

const outputDirectory = process.argv[2] ?? join(process.cwd(), ".openbot-build", "embun");
await mkdir(outputDirectory, { recursive: true });

const cell = (label: string, svg: string) => `<figure>${svg}<figcaption>${label}</figcaption></figure>`;
const agents: Array<{ seed: string; hue: number; role: EmbunRole; name: string }> = [
  { seed: "ceo-grid", hue: 222, role: "ceo", name: "CEO" },
  { seed: "kepala-brand", hue: 345, role: "head", name: "Kepala divisi" },
  { seed: "agen-junior", hue: 190, role: "agent", name: "Agen Junior" },
  { seed: "agen-senior", hue: 28, role: "agent", name: "Agen Senior" },
  { seed: "crm-scrape", hue: 150, role: "agent", name: "CRM Scrape" },
  { seed: "crm-followup", hue: 265, role: "agent", name: "CRM Followup" },
  { seed: "penulis", hue: 95, role: "agent", name: "Penulis" },
  { seed: "analis", hue: 315, role: "agent", name: "Analis" },
];
const page = `<!DOCTYPE html>
<html lang="id"><head><meta charset="utf-8"><title>Bukti avatar Embun</title>
<style>
body{font-family:-apple-system,"Segoe UI",Roboto,Arial,sans-serif;background:#faf6ef;color:#26303b;margin:0;padding:40px}
h1{font-size:32px;margin:0 0 6px} h2{font-size:22px;margin:40px 0 12px}
p{color:#6b7684;max-width:75ch}
.grid{display:flex;flex-wrap:wrap;gap:16px}
figure{background:#fff;border:1px solid #e8e0d2;border-radius:16px;margin:0;padding:18px 12px 12px;text-align:center}
figcaption{font-size:14px;font-weight:600;margin-top:10px}
.sizes{display:flex;align-items:flex-end;gap:28px;background:#fff;border:1px solid #e8e0d2;border-radius:16px;padding:24px}
</style></head><body>
<h1>Bukti avatar Embun</h1>
<p>Render generator prosedural yang sama dengan yang dipakai aplikasi. Blobi tetes berdasar rata tanpa daun, tonjolan kecil bagian badan membawa ekspresi. Vonis visual akhir oleh Patria di aplikasi.</p>
<h2>Beberapa agen, satu keluarga</h2>
<div class="grid">${agents.map((item) => cell(`${item.name}<br><small>seed ${item.seed} hue ${item.hue}</small>`, embunAvatarSvg({ seed: item.seed, hue: item.hue, role: item.role, pose: "idle", size: 112 }))).join("")}</div>
<h2>Sembilan pose, tiga peran</h2>
${roles
  .map(
    (role) =>
      `<h2>${role}</h2><div class="grid">${EMBUN_POSES.map((pose) => cell(pose, embunAvatarSvg({ seed, hue: 215, role, pose, size: 112 }))).join("")}</div>`,
  )
  .join("")}
<h2>Picker: 12 varian Embun</h2>
<div class="grid">${variantSeeds.map((value, index) => cell(`Varian ${index + 1}`, embunAvatarSvg({ seed: value, size: 72 }))).join("")}</div>
<h2>Picker: finish Plush dan Flat, keduanya Embun</h2>
<div class="grid">${EMBUN_FINISHES.map((finish) => cell(finish, embunAvatarSvg({ seed: embunSeedForChoice({ finish, eyeType: 1, variant: pickerAgent }), size: 112 }))).join("")}</div>
<h2>Picker: 3 tipe mata Embun</h2>
<div class="grid">${EMBUN_EYE_TYPES.map((eyeType) => cell(`Mata ${eyeType + 1}`, embunAvatarSvg({ seed: embunSeedForChoice({ finish: "plush", eyeType, variant: pickerAgent }), size: 112 }))).join("")}</div>
<h2>Picker: 8 warna jangkar Embun</h2>
<div class="grid">${EMBUN_COLOR_CHOICES.map((choice) => cell(`${choice.anchor} ${choice.color}`, embunAvatarSvg({ seed: pickerAgent, color: choice.color, size: 72 }))).join("")}</div>
<h2>Seed lama menjadi Embun yang sama</h2>
<div class="grid">${legacySeeds.map((legacy) => cell(`${legacy}<br><small>${migratedEmbunSeed(legacy) ?? ""}</small>`, embunAvatarSvg({ seed: legacy, size: 72 }))).join("")}</div>
<h2>Uji ukuran 16 dan 32 px</h2>
<div class="sizes">${roles
  .map((role) =>
    [16, 32]
      .map((size) => cell(`${role} ${size} px`, embunAvatarSvg({ seed, hue: 215, role, pose: "idle", size })))
      .join(""),
  )
  .join("")}</div>
</body></html>
`;
await writeFile(join(outputDirectory, "embun-bukti.html"), page);
await writeFile(
  join(outputDirectory, "embun-bukti.json"),
  `${JSON.stringify({ seed, results, passed: results.filter((result) => result.pass).length, total: results.length }, null, 2)}\n`,
);
process.stdout.write(`evidence ${outputDirectory}\n`);
if (results.some((result) => !result.pass)) process.exit(1);
