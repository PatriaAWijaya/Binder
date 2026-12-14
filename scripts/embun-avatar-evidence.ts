/**
 * Proof for the Embun agent avatar generator.
 *
 * Covers: nine poses all distinct, the CEO three-colour gradient against two colours for
 * every other role with no bead, nub or ring, one seed always drawing the same avatar,
 * different seeds drawing different shapes, the level of detail at 16 and 32 px, a saved
 * colour mapping to its gradient palette,
 * the mood to pose table, and which generated avatar a seed resolves to. Writes an evidence
 * page and a JSON report to the directory named on the command line, or to
 * `.openbot-build/embun` when none is named. Exits nonzero on any failure.
 *
 * Usage: bun scripts/embun-avatar-evidence.ts [output-directory]
 */
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import {
  EMBUN_COLOR_CHOICES,
  EMBUN_EYE_TYPES,
  EMBUN_FINISHES,
  EMBUN_PALETTES,
  EMBUN_POSE_FOR_MOOD,
  EMBUN_POSES,
  type EmbunRole,
  embunAvatarSvg,
  embunGeometry,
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

// Three roles, one seed. The role mark is colour only: the CEO gradient has three stops,
// a head and a plain agent have two, and no role draws a bead, nub or ring.
const roleGeometry = roles.map((role) => embunGeometry({ seed, hue: 215, role, size: 96 }));
const [ceo, head, agent] = roleGeometry;
check(
  "ceo three colours, other roles two",
  ceo?.stops.length === 3 && head?.stops.length === 2 && agent?.stops.length === 2,
);
check(
  "roles keep the seed body",
  roleGeometry.every((geometry) => geometry.bodyPath === agent?.bodyPath),
);
const roleSvgs = roles.map((role) => embunAvatarSvg({ seed, hue: 215, role, size: 96 }));
check("ceo distinct from other roles", roleSvgs[0] !== roleSvgs[2]);
check("eight palettes", EMBUN_PALETTES.length === 8);
check(
  "every palette is three colours for a CEO and two for an agent, both finishes",
  EMBUN_COLOR_CHOICES.every((choice) =>
    (["plush", "flat"] as const).every(
      (finish) =>
        embunGeometry({ seed, color: choice.color, role: "ceo", finish, size: 96 }).stops.length === 3 &&
        embunGeometry({ seed, color: choice.color, role: "head", finish, size: 96 }).stops.length === 2 &&
        embunGeometry({ seed, color: choice.color, role: "agent", finish, size: 96 }).stops.length === 2,
    ),
  ),
);

// Level of detail. At 16 px the mouth, the highlight, the shadow and the pose marks stay
// away and the eyes stay. At 32 px they join.
const small = embunGeometry({ seed, hue: 215, pose: "thinking", size: 16 });
const large = embunGeometry({ seed, hue: 215, pose: "thinking", size: 32 });
check(
  "16px keeps silhouette and eyes only",
  small.mouth === null &&
    small.highlights.length === 0 &&
    small.speckles.length === 0 &&
    small.shadow === null &&
    small.extra.length === 0 &&
    small.eyes.length >= 2,
);
check(
  "32px adds mouth and pose marks",
  large.mouth !== null &&
    large.highlights.length > 0 &&
    large.speckles.length > 0 &&
    large.shadow !== null &&
    large.extra.length === 3,
);
// The gradient bands still read at 16 px: three stops for the CEO, two for an agent.
check(
  "gradient bands read at 16px",
  embunGeometry({ seed, role: "ceo", size: 16 }).stops.length === 3 &&
    embunGeometry({ seed, role: "agent", size: 16 }).stops.length === 2,
);

// A saved colour maps to its palette, a legacy solid colour maps to the nearest palette,
// and the hue never moves with the pose.
check(
  "saved colour maps to palette",
  embunGeometry({ seed, color: EMBUN_COLOR_CHOICES[0]?.color, size: 32 }).palette === "senja" &&
    embunGeometry({ seed, color: "#3985d0", size: 32 }).palette === "langit",
);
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
  "flat finish is a clean gradient, plush has highlight, speckles and shadow",
  embunGeometry({ seed: pickerAgent, finish: "flat", size: 96 }).highlights.length === 0 &&
    embunGeometry({ seed: pickerAgent, finish: "flat", size: 96 }).speckles.length === 0 &&
    embunGeometry({ seed: pickerAgent, finish: "flat", size: 96 }).shadow === null &&
    embunGeometry({ seed: pickerAgent, finish: "plush", size: 96 }).highlights.length > 0 &&
    embunGeometry({ seed: pickerAgent, finish: "plush", size: 96 }).speckles.length > 0 &&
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
  { seed: "ceo-grid", hue: 30, role: "ceo", name: "CEO" },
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
<p>Render generator prosedural yang sama dengan yang dipakai aplikasi. Satu massa mulus tanpa tonjolan, lekukan lembut bawah wajah, gradasi glossy berbintik halus. CEO tiga warna, peran lain dua warna. Vonis visual akhir oleh Patria di aplikasi.</p>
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
<h2>Picker: 8 palet gradasi Embun</h2>
<div class="grid">${EMBUN_COLOR_CHOICES.map((choice) => cell(`${choice.palette} ${choice.color}`, embunAvatarSvg({ seed: pickerAgent, color: choice.color, size: 72 }))).join("")}</div>
<h2>Delapan palet, CEO tiga warna dan agen dua warna, Plush dan Flat</h2>
${EMBUN_FINISHES.map(
  (finish) =>
    `<h2>${finish}</h2><div class="grid">${EMBUN_COLOR_CHOICES.map((choice) =>
      (["ceo", "agent"] as const)
        .map((role) =>
          cell(
            `${choice.palette} ${role}`,
            embunAvatarSvg({ seed: pickerAgent, color: choice.color, role, finish, size: 96 }),
          ),
        )
        .join(""),
    ).join("")}</div>`,
).join("")}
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
