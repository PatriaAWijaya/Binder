import type { AvatarColor, AvatarHue } from "@openbot/contracts/ipc";
import type { AvatarMood } from "./bloub-avatar-motion";

/**
 * Embun, the BINDER agent avatar (Patria, 12 Dec 2026). One soft drop with a flat base and a
 * small nub that is part of the body itself, with no leaf. The nub carries the expression, so
 * the nine poses read from its angle and squash, the eyes, and the mouth. The seed fixes the
 * body width, the nub height and lean, the base flatness, the eye gap and type, and the glint
 * side, so one agent keeps one face. The hue fixes the colour and a pose never changes it.
 * The role is a mark that can be put on and taken off: a plain agent, a division head with a
 * small dark bead, and a CEO with a taller nub and a gold bead. The body and face stay the
 * seed's in every role.
 *
 * This module is pure geometry. It returns shapes a renderer draws, and a serializer that
 * writes the same geometry as one SVG string for evidence renders and tests.
 */

export type EmbunRole = "agent" | "head" | "ceo";

/**
 * The two Embun finishes the picker offers. `plush` is the soft Embun, with a shoulder
 * highlight and a ground shadow. `flat` is the solid Embun, with neither. Both draw the same
 * drop, nub and face; neither draws a shape from before Embun.
 */
export type EmbunFinish = "plush" | "flat";

export const EMBUN_FINISHES: readonly EmbunFinish[] = ["plush", "flat"];

/** The eye types the picker offers: upright oval, round, wide bean. */
export const EMBUN_EYE_TYPES = [0, 1, 2] as const;
export type EmbunEyeType = (typeof EMBUN_EYE_TYPES)[number];

export type EmbunPose =
  | "rest"
  | "idle"
  | "listening"
  | "thinking"
  | "working"
  | "success"
  | "confused"
  | "sleepy"
  | "loading";

export const EMBUN_POSES: readonly EmbunPose[] = [
  "rest",
  "idle",
  "listening",
  "thinking",
  "working",
  "success",
  "confused",
  "sleepy",
  "loading",
];

/**
 * The pose each agent mood wears. The mood table has seven values and Embun has nine poses,
 * so `rest` and `thinking` show only when a surface asks for that pose by name.
 */
export const EMBUN_POSE_FOR_MOOD: Readonly<Record<AvatarMood, EmbunPose>> = {
  idle: "idle",
  working: "working",
  connecting: "loading",
  waiting: "listening",
  failed: "confused",
  responded: "success",
  asleep: "sleepy",
};

export interface EmbunParams {
  /** Body half width factor, 0.92 to 1.08. */
  belly: number;
  /** Nub height in viewBox units, 9.5 to 15 before the CEO factor. */
  nubHeight: number;
  /** Nub lean in degrees, minus 13 to 13. */
  lean: number;
  /** Base flatness, 0 to 0.18. */
  squash: number;
  /** Half the eye distance in viewBox units. */
  eyeGap: number;
  /** 0 upright oval, 1 round, 2 wide bean. */
  eyeType: EmbunEyeType;
  glintSide: -1 | 1;
}

export type EmbunShape =
  | {
      kind: "path";
      d: string;
      fill: string;
      stroke?: string;
      strokeWidth?: number;
      opacity?: number;
    }
  | {
      kind: "ellipse";
      cx: number;
      cy: number;
      rx: number;
      ry: number;
      fill: string;
      opacity?: number;
      transform?: string;
    }
  | { kind: "circle"; cx: number; cy: number; r: number; fill: string; opacity?: number }
  | {
      kind: "ring";
      cx: number;
      cy: number;
      r: number;
      stroke: string;
      strokeWidth: number;
      dashArray: string;
      opacity: number;
    }
  | { kind: "text"; x: number; y: number; text: string; fontSize: number; fill: string };

export interface EmbunGeometry {
  pose: EmbunPose;
  role: EmbunRole;
  params: EmbunParams;
  /** The hue the body drew from, after the seed chose one when none was given. */
  hue: number;
  bodyFill: string;
  shadeFill: string;
  inkFill: string;
  /** The flat base shadow, from 24 px up. */
  shadow: EmbunShape | null;
  bodyTransform: string;
  bodyPath: string;
  /** The soft shoulder highlight, from 32 px up. */
  highlight: EmbunShape | null;
  nubTransform: string;
  nubOrigin: string;
  nubPath: string;
  /** The role bead on the nub tip. Null for a plain agent. */
  bead: EmbunShape | null;
  eyes: EmbunShape[];
  /** The mouth, from 24 px up. At 16 px the silhouette and the eyes speak. */
  mouth: EmbunShape | null;
  /** Pose marks such as thinking dots, from 32 px up. */
  extra: EmbunShape[];
}

export interface EmbunOptions {
  seed: string;
  /** The stored hue, or null when the seed chooses the colour. */
  hue?: AvatarHue | number | null;
  /** The exact colour the owner chose. It wins over `hue` and draws as given. */
  color?: AvatarColor | null;
  role?: EmbunRole;
  pose?: EmbunPose;
  /** The finish. Without it the seed says: a flat seed draws flat, every other seed plush. */
  finish?: EmbunFinish;
  /** The eye type. Without it the seed says. */
  eyeType?: EmbunEyeType;
  /** The drawn size in pixels. It sets the level of detail, not the geometry scale. */
  size?: number;
}

interface PoseSpec {
  nubRot: number;
  nubScaleY: number;
  bodyRot: number;
  bodyScaleY: number;
  eyes: "half" | "open" | "wide" | "glance" | "focus" | "happy" | "uneven" | "closed";
  mouth: "soft" | "smile" | "o" | "flat" | "open" | "wavy";
  extra?: "dots" | "sparkle" | "zzz" | "orbit";
}

const POSES: Readonly<Record<EmbunPose, PoseSpec>> = {
  rest: { nubRot: 10, nubScaleY: 0.82, bodyRot: 0, bodyScaleY: 0.95, eyes: "half", mouth: "soft" },
  idle: { nubRot: 0, nubScaleY: 1, bodyRot: 0, bodyScaleY: 1, eyes: "open", mouth: "smile" },
  listening: { nubRot: -24, nubScaleY: 1.08, bodyRot: -4, bodyScaleY: 1.02, eyes: "wide", mouth: "o" },
  thinking: {
    nubRot: 38,
    nubScaleY: 0.92,
    bodyRot: 2,
    bodyScaleY: 0.99,
    eyes: "glance",
    mouth: "flat",
    extra: "dots",
  },
  working: { nubRot: 16, nubScaleY: 0.9, bodyRot: 0, bodyScaleY: 0.97, eyes: "focus", mouth: "flat" },
  success: {
    nubRot: -6,
    nubScaleY: 1.22,
    bodyRot: 0,
    bodyScaleY: 1.07,
    eyes: "happy",
    mouth: "open",
    extra: "sparkle",
  },
  confused: { nubRot: 52, nubScaleY: 0.88, bodyRot: -5, bodyScaleY: 0.99, eyes: "uneven", mouth: "wavy" },
  sleepy: { nubRot: 64, nubScaleY: 0.78, bodyRot: 6, bodyScaleY: 0.93, eyes: "closed", mouth: "soft", extra: "zzz" },
  loading: {
    nubRot: 0,
    nubScaleY: 1.12,
    bodyRot: 0,
    bodyScaleY: 0.98,
    eyes: "half",
    mouth: "soft",
    extra: "orbit",
  },
};

/** The CEO nub stands this much taller than the seed drew it. */
export const EMBUN_CEO_NUB_FACTOR = 1.32;
export const EMBUN_GOLD = "#f0b23e";

const HUE_ANCHORS = [25, 65, 110, 160, 210, 260, 310, 350] as const;

function hashSeed(seed: string): number {
  let hash = 2166136261 >>> 0;
  for (let index = 0; index < seed.length; index += 1) {
    hash ^= seed.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function mulberry32(start: number): () => number {
  let state = start;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The fixed shape one seed draws. The same seed always gives the same params. */
export function embunParams(seed: string): EmbunParams {
  const random = mulberry32(hashSeed(seed));
  const belly = 0.92 + random() * 0.16;
  const nubHeight = 9.5 + random() * 5.5;
  const lean = -13 + random() * 26;
  const squash = random() * 0.18;
  const eyeGap = 6.4 + random() * 2.2;
  const eyeRoll = random();
  return {
    belly,
    nubHeight,
    lean,
    squash,
    eyeGap,
    eyeType: eyeRoll < 1 / 3 ? 0 : eyeRoll < 2 / 3 ? 1 : 2,
    glintSide: random() < 0.5 ? -1 : 1,
  };
}

/** The hue a seed chooses when no hue and no colour is stored. */
export function embunHueForSeed(seed: string): number {
  const random = mulberry32(hashSeed(`${seed}:hue`));
  const anchor = HUE_ANCHORS[Math.floor(random() * HUE_ANCHORS.length)] ?? 210;
  return Math.round(anchor + (random() * 16 - 8));
}

function f(value: number): number {
  return Math.round(value * 100) / 100;
}

/** The full geometry of one Embun in the 64 by 64 viewBox. */
export function embunGeometry(options: EmbunOptions): EmbunGeometry {
  const role = options.role ?? "agent";
  const pose = options.pose ?? "idle";
  const size = options.size ?? 32;
  const spec = POSES[pose];
  const identity = embunSeedIdentity(options.seed);
  const params = { ...embunParams(identity.variant), eyeType: options.eyeType ?? identity.eyeType };
  const finish = options.finish ?? identity.finish;
  const hue = ((options.hue ?? embunHueForSeed(identity.variant)) % 360) + 360;
  const hueDegrees = hue % 360;

  // A colour the owner chose draws exactly as chosen. The shade and the ink mix from it, so
  // the face keeps its contrast family on any body colour.
  const bodyFill = options.color ?? `hsl(${hueDegrees} 62% 52%)`;
  const highlightFill = options.color
    ? `color-mix(in oklch, ${options.color} 72%, white)`
    : `hsl(${hueDegrees} 70% 66%)`;
  const shadeFill = options.color ? `color-mix(in oklch, ${options.color} 76%, black)` : `hsl(${hueDegrees} 58% 40%)`;
  const inkFill = options.color ? `color-mix(in oklch, ${options.color} 34%, black)` : `hsl(${hueDegrees} 45% 16%)`;

  const cx = 32;
  const baseY = 56;
  const radius = 19 * params.belly;
  const topY = 23;
  const flat = params.squash * 6;
  const big = size >= 24;

  const bodyPath = [
    `M ${f(cx - radius)} ${f(baseY - flat)}`,
    `C ${f(cx - radius)} 44, ${f(cx - radius * 0.72)} ${f(topY + 4)}, ${f(cx - 4)} ${topY}`,
    `C ${f(cx - 1)} ${topY - 1}, ${f(cx + 3)} ${topY - 1}, ${f(cx + 6)} ${topY + 1}`,
    `C ${f(cx + radius * 0.78)} ${f(topY + 5)}, ${f(cx + radius)} 44, ${f(cx + radius)} ${f(baseY - flat)}`,
    `C ${f(cx + radius)} ${baseY}, ${f(cx + radius * 0.5)} ${baseY + 1.5}, ${cx} ${baseY + 1.5}`,
    `C ${f(cx - radius * 0.5)} ${baseY + 1.5}, ${f(cx - radius)} ${baseY}, ${f(cx - radius)} ${f(baseY - flat)} Z`,
  ].join(" ");

  // The nub is part of the body: a wide base that melts into the crown and a rounded tip,
  // like a drop that has not let go. There is no leaf.
  const nubBaseX = cx + 1;
  const nubBaseY = topY + 3;
  const nubHeight = params.nubHeight * (role === "ceo" ? EMBUN_CEO_NUB_FACTOR : 1);
  const tipY = nubBaseY - nubHeight;
  const nubPath = [
    `M ${f(nubBaseX - 6.5)} ${f(nubBaseY + 2)}`,
    `C ${f(nubBaseX - 5)} ${f(nubBaseY - nubHeight * 0.45)}, ${f(nubBaseX - 2.6)} ${f(tipY + 3)}, ${f(nubBaseX)} ${f(tipY)}`,
    `C ${f(nubBaseX + 2.8)} ${f(tipY + 2.6)}, ${f(nubBaseX + 5.2)} ${f(nubBaseY - nubHeight * 0.4)}, ${f(nubBaseX + 6.5)} ${f(nubBaseY + 2)}`,
    `C ${f(nubBaseX + 3)} ${f(nubBaseY + 4)}, ${f(nubBaseX - 3)} ${f(nubBaseY + 4)}, ${f(nubBaseX - 6.5)} ${f(nubBaseY + 2)} Z`,
  ].join(" ");

  const bead: EmbunShape | null =
    role === "ceo"
      ? { kind: "circle", cx: f(nubBaseX), cy: f(tipY - 0.5), r: 2.6, fill: EMBUN_GOLD }
      : role === "head"
        ? { kind: "circle", cx: f(nubBaseX), cy: f(tipY - 0.2), r: 2.1, fill: shadeFill }
        : null;

  const eyeY = 41;
  const leftX = cx - params.eyeGap;
  const rightX = cx + params.eyeGap;
  const eyeRadii: ReadonlyArray<readonly [number, number]> = [
    [2.5, 3.4],
    [2.9, 2.9],
    [3.4, 2.4],
  ];
  const [baseRx, baseRy] = eyeRadii[params.eyeType] ?? [2.9, 2.9];

  const eye = (x: number, kind: PoseSpec["eyes"], scale = 1): EmbunShape[] => {
    if (kind === "happy") {
      return [
        {
          kind: "path",
          d: `M ${f(x - 3)} ${eyeY + 1} Q ${f(x)} ${f(eyeY - 3.4)} ${f(x + 3)} ${eyeY + 1}`,
          fill: "none",
          stroke: inkFill,
          strokeWidth: 2.2,
        },
      ];
    }
    if (kind === "closed") {
      return [
        {
          kind: "path",
          d: `M ${f(x - 3)} ${f(eyeY - 0.5)} Q ${f(x)} ${f(eyeY + 2.2)} ${f(x + 3)} ${f(eyeY - 0.5)}`,
          fill: "none",
          stroke: inkFill,
          strokeWidth: 2.2,
        },
      ];
    }
    let rx = baseRx * scale;
    let ry = baseRy * scale;
    let dx = 0;
    let dy = 0;
    if (kind === "half") ry *= 0.45;
    if (kind === "wide") {
      ry *= 1.2;
      rx *= 1.15;
    }
    if (kind === "focus") ry *= 0.55;
    if (kind === "glance") {
      dx = 1.6;
      dy = -1.4;
    }
    const shapes: EmbunShape[] = [
      { kind: "ellipse", cx: f(x + dx), cy: f(eyeY + dy), rx: f(rx), ry: f(ry), fill: inkFill },
    ];
    if (big && (kind === "open" || kind === "wide" || kind === "glance")) {
      shapes.push({
        kind: "circle",
        cx: f(x + dx + params.glintSide * 0.9),
        cy: f(eyeY + dy - 1.1),
        r: 0.85,
        fill: "#ffffff",
        opacity: 0.9,
      });
    }
    return shapes;
  };

  const eyes =
    spec.eyes === "uneven"
      ? [...eye(leftX, "wide", 1.15), ...eye(rightX, "open", 0.62)]
      : [...eye(leftX, spec.eyes), ...eye(rightX, spec.eyes)];

  let mouth: EmbunShape | null = null;
  if (big) {
    const mouthY = 47.5;
    const stroke = { fill: "none", stroke: inkFill, strokeWidth: 1.9 } as const;
    if (spec.mouth === "smile") {
      mouth = {
        kind: "path",
        d: `M ${cx - 2.6} ${mouthY} Q ${cx} ${mouthY + 2.4} ${cx + 2.6} ${mouthY}`,
        ...stroke,
      };
    } else if (spec.mouth === "open") {
      mouth = {
        kind: "path",
        d: `M ${cx - 2.8} ${mouthY - 0.6} Q ${cx} ${mouthY + 4.4} ${cx + 2.8} ${mouthY - 0.6} Q ${cx} ${mouthY + 1} ${cx - 2.8} ${mouthY - 0.6} Z`,
        fill: inkFill,
      };
    } else if (spec.mouth === "o") {
      mouth = { kind: "circle", cx, cy: mouthY + 0.6, r: 1.7, fill: inkFill };
    } else if (spec.mouth === "flat") {
      mouth = { kind: "path", d: `M ${cx - 2.4} ${mouthY + 0.8} L ${cx + 2.4} ${mouthY + 0.8}`, ...stroke };
    } else if (spec.mouth === "wavy") {
      mouth = {
        kind: "path",
        d: `M ${cx - 3} ${mouthY + 0.6} Q ${cx - 1.5} ${mouthY - 0.8} ${cx} ${mouthY + 0.6} Q ${cx + 1.5} ${mouthY + 2} ${cx + 3} ${mouthY + 0.6}`,
        ...stroke,
      };
    } else {
      mouth = { kind: "path", d: `M ${cx - 2.2} ${mouthY} Q ${cx} ${mouthY + 1.7} ${cx + 2.2} ${mouthY}`, ...stroke };
    }
  }

  const extra: EmbunShape[] = [];
  if (size >= 32 && spec.extra === "dots") {
    extra.push(
      { kind: "circle", cx: 50, cy: 14, r: 1.8, fill: shadeFill },
      { kind: "circle", cx: 55, cy: 10, r: 2.4, fill: shadeFill },
      { kind: "circle", cx: 59, cy: 5.5, r: 3, fill: shadeFill },
    );
  } else if (size >= 32 && spec.extra === "sparkle") {
    extra.push({
      kind: "path",
      d: "M 52 8 l1.6 4 4 1.6 -4 1.6 -1.6 4 -1.6 -4 -4 -1.6 4 -1.6 Z",
      fill: EMBUN_GOLD,
    });
  } else if (size >= 32 && spec.extra === "zzz") {
    extra.push(
      { kind: "text", x: 48, y: 18, text: "z", fontSize: 9, fill: shadeFill },
      { kind: "text", x: 54, y: 11, text: "z", fontSize: 12, fill: shadeFill },
    );
  } else if (size >= 32 && spec.extra === "orbit") {
    extra.push(
      {
        kind: "ring",
        cx: f(nubBaseX),
        cy: f(tipY - 4),
        r: 6.5,
        stroke: shadeFill,
        strokeWidth: 1.6,
        dashArray: "3 4",
        opacity: 0.75,
      },
      { kind: "circle", cx: f(nubBaseX + 6.5), cy: f(tipY - 4), r: 2, fill: shadeFill },
    );
  }

  return {
    pose,
    role,
    params,
    hue: hueDegrees,
    bodyFill,
    shadeFill,
    inkFill,
    shadow:
      big && finish === "plush"
        ? { kind: "ellipse", cx, cy: 59.5, rx: f(radius * 0.92), ry: 2.6, fill: shadeFill, opacity: 0.28 }
        : null,
    bodyTransform: `rotate(${spec.bodyRot} 32 56) translate(0 ${f(56 * (1 - spec.bodyScaleY))}) scale(1 ${spec.bodyScaleY})`,
    bodyPath,
    highlight:
      size >= 32 && finish === "plush"
        ? {
            kind: "ellipse",
            cx: f(cx - radius * 0.42),
            cy: 34,
            rx: 4.6,
            ry: 7,
            fill: highlightFill,
            opacity: 0.38,
            transform: `rotate(-14 ${f(cx - radius * 0.42)} 34)`,
          }
        : null,
    nubTransform: `rotate(${f(params.lean + spec.nubRot)} ${f(nubBaseX)} ${f(nubBaseY)}) translate(0 ${f(nubBaseY * (1 - spec.nubScaleY))}) scale(1 ${spec.nubScaleY})`,
    nubOrigin: `${f(nubBaseX)}px ${f(nubBaseY)}px`,
    nubPath,
    bead,
    eyes,
    mouth,
    extra,
  };
}

function shapeSvg(shape: EmbunShape): string {
  if (shape.kind === "path") {
    const stroke = shape.stroke
      ? ` stroke="${shape.stroke}" stroke-width="${shape.strokeWidth ?? 1}" stroke-linecap="round"`
      : "";
    const opacity = shape.opacity === undefined ? "" : ` opacity="${shape.opacity}"`;
    return `<path d="${shape.d}" fill="${shape.fill}"${stroke}${opacity}/>`;
  }
  if (shape.kind === "ellipse") {
    const opacity = shape.opacity === undefined ? "" : ` opacity="${shape.opacity}"`;
    const transform = shape.transform ? ` transform="${shape.transform}"` : "";
    return `<ellipse cx="${shape.cx}" cy="${shape.cy}" rx="${shape.rx}" ry="${shape.ry}" fill="${shape.fill}"${opacity}${transform}/>`;
  }
  if (shape.kind === "circle") {
    const opacity = shape.opacity === undefined ? "" : ` opacity="${shape.opacity}"`;
    return `<circle cx="${shape.cx}" cy="${shape.cy}" r="${shape.r}" fill="${shape.fill}"${opacity}/>`;
  }
  if (shape.kind === "ring") {
    return `<circle cx="${shape.cx}" cy="${shape.cy}" r="${shape.r}" fill="none" stroke="${shape.stroke}" stroke-width="${shape.strokeWidth}" stroke-dasharray="${shape.dashArray}" opacity="${shape.opacity}"/>`;
  }
  return `<text x="${shape.x}" y="${shape.y}" font-size="${shape.fontSize}" font-weight="700" fill="${shape.fill}" font-family="inherit">${shape.text}</text>`;
}

/** One Embun as a standalone SVG string, for evidence renders and tests. */
export function embunAvatarSvg(options: EmbunOptions): string {
  const size = options.size ?? 32;
  const geometry = embunGeometry(options);
  const parts = [
    geometry.shadow ? shapeSvg(geometry.shadow) : "",
    `<g transform="${geometry.bodyTransform}">`,
    `<path d="${geometry.bodyPath}" fill="${geometry.bodyFill}"/>`,
    geometry.highlight ? shapeSvg(geometry.highlight) : "",
    `<g transform="${geometry.nubTransform}">`,
    `<path d="${geometry.nubPath}" fill="${geometry.bodyFill}"/>`,
    geometry.bead ? shapeSvg(geometry.bead) : "",
    "</g>",
    ...geometry.eyes.map(shapeSvg),
    geometry.mouth ? shapeSvg(geometry.mouth) : "",
    "</g>",
    ...geometry.extra.map(shapeSvg),
  ];
  return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" role="img" aria-label="Embun ${geometry.role} ${geometry.pose}">${parts.join("")}</svg>`;
}

/**
 * The seed grammar of a picked Embun: `embun:v1:<finish>:<eye>:<variant>`. The variant is
 * hashed for the body width, the nub, the eye gap and the glint side, and it may itself
 * contain colons, so the parser splits on the first four colons only. A seed that does not
 * parse, including a future `embun:v2:` seed, reads as a plain variant and never throws.
 *
 * A seed from before Embun reads as the Embun nearest the choice it carried: the whole old
 * seed is the variant, a `:flat:` seed keeps the flat finish, and the eye type comes from
 * the hash. Migration 79 writes exactly that reading back as a grammar seed, so an agent
 * draws the same Embun before and after the migration, and on a peer that still sends the
 * old seed. A custom photo is not a seed and is never rewritten.
 */
const EMBUN_SEED_PATTERN = /^embun:v1:(plush|flat):([0-2]):(.+)$/;
const LEGACY_PICKED_SEED_PATTERN = /:(?:face|flat):\d+$|:avatar:\d+:\d+$/;
const LEGACY_FLAT_SEED_PATTERN = /:flat:\d+$/;
const FIRST_AGENT_SEED_PATTERN = /^first-bot(?::(?:face|flat):\d+)?$/;

/** The longest seed a released peer accepts (`AVATAR_SEED_PATTERN` in the contracts). */
const AVATAR_SEED_MAX_LENGTH = 128;

export interface EmbunSeedIdentity {
  finish: EmbunFinish;
  eyeType: EmbunEyeType;
  variant: string;
}

/** What a seed draws: its finish, its eye type and the variant that is hashed. */
export function embunSeedIdentity(seed: string): EmbunSeedIdentity {
  const parsed = EMBUN_SEED_PATTERN.exec(seed);
  if (parsed) {
    return {
      finish: parsed[1] === "flat" ? "flat" : "plush",
      eyeType: parsed[2] === "0" ? 0 : parsed[2] === "2" ? 2 : 1,
      variant: parsed[3] ?? seed,
    };
  }
  return {
    finish: LEGACY_FLAT_SEED_PATTERN.test(seed) ? "flat" : "plush",
    eyeType: embunParams(seed).eyeType,
    variant: seed,
  };
}

/** The grammar seed for one picked Embun. */
export function embunSeedForChoice(choice: EmbunSeedIdentity): string {
  return `embun:v1:${choice.finish}:${choice.eyeType}:${choice.variant}`;
}

/** True when a seed carries a face picked, or assigned, before Embun. */
export function isLegacyAvatarSeed(seed: string): boolean {
  return FIRST_AGENT_SEED_PATTERN.test(seed) || LEGACY_PICKED_SEED_PATTERN.test(seed);
}

/**
 * The grammar seed migration 79 writes for a legacy seed: the same reading
 * `embunSeedIdentity` already draws, written down. Null when the seed needs no rewrite:
 * a plain seed, a grammar seed, or a legacy seed so long that the grammar form would pass
 * the length a released peer accepts. That seed stays legacy and keeps drawing the same
 * Embun through the reading above.
 */
export function migratedEmbunSeed(seed: string): string | null {
  if (!isLegacyAvatarSeed(seed)) return null;
  const migrated = embunSeedForChoice(embunSeedIdentity(seed));
  return migrated.length <= AVATAR_SEED_MAX_LENGTH ? migrated : null;
}

/** One colour of the Embun picker: a hue anchor, its body colour and the hue a peer reads. */
export interface EmbunColorChoice {
  /** The Embun hue anchor, in degrees. */
  anchor: number;
  /** The body colour the anchor draws, saved as `avatarColor`. */
  color: AvatarColor;
  /** The nearest hue a released peer knows, saved as `avatarHue`. */
  hue: AvatarHue;
}

/**
 * The colours of the Embun picker: the eight hue anchors the seed chooses from, as the body
 * colour each anchor draws. No colour from the picker before Embun is offered.
 */
export const EMBUN_COLOR_CHOICES: readonly EmbunColorChoice[] = [
  { anchor: 25, color: "#d07839", hue: 30 },
  { anchor: 65, color: "#c4d039", hue: 55 },
  { anchor: 110, color: "#52d039", hue: 100 },
  { anchor: 160, color: "#39d09e", hue: 150 },
  { anchor: 210, color: "#3985d0", hue: 215 },
  { anchor: 260, color: "#6b39d0", hue: 245 },
  { anchor: 310, color: "#d039b7", hue: 320 },
  { anchor: 350, color: "#d03952", hue: 0 },
];
