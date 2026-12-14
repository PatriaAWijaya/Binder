import type { AvatarColor, AvatarHue } from "@openbot/contracts/ipc";
import type { AvatarMood } from "./bloub-avatar-motion";

/**
 * Embun gradasi, the BINDER agent avatar (Patria, 14 Dec 2026). The silhouette is the
 * contour traced from the approved reference render: one smooth mass with no nub, tail,
 * ring or dot on top, a soft curve under the face, and a wider rounded base. The body is
 * a colour gradient with fine speckles, oval black eyes with a light dot, and a small
 * smile. Two finishes: `flat` is the clean gradient, `plush` is the full glossy render
 * with highlights and speckles. The role mark is colour only: a CEO wears a three-colour
 * gradient, a division head and a plain agent wear two colours from the same palette.
 * The seed varies the body width, the eye gap and the speckles, never the crown.
 *
 * This module is pure geometry. It returns shapes a renderer draws, and a serializer that
 * writes the same geometry as one SVG string for evidence renders and tests.
 */

export type EmbunRole = "agent" | "head" | "ceo";
export type EmbunFinish = "plush" | "flat";
export const EMBUN_FINISHES: readonly EmbunFinish[] = ["plush", "flat"];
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
export const EMBUN_POSE_FOR_MOOD: Readonly<Record<AvatarMood, EmbunPose>> = {
  idle: "idle",
  working: "working",
  connecting: "loading",
  waiting: "listening",
  failed: "confused",
  responded: "success",
  asleep: "sleepy",
};

/**
 * The eight gradient palettes, top, middle and base. `senja` is sampled from the approved
 * reference. A CEO draws all three stops. Every other role draws the middle to the base,
 * so the two-colour gradient stays saturated on a light ground.
 */
export const EMBUN_PALETTES = [
  { name: "senja", stops: ["#f9c854", "#e88bb0", "#25a5dd"] },
  { name: "laut", stops: ["#5fd4c4", "#2f9fd8", "#2563c9"] },
  { name: "mint", stops: ["#b8ec8a", "#4fd68f", "#1d9e8a"] },
  { name: "anggur", stops: ["#d9a7e8", "#9a6fe0", "#5b4bc4"] },
  { name: "koral", stops: ["#ffc46b", "#ff8a6b", "#e84e7a"] },
  { name: "langit", stops: ["#a8dcf5", "#6db3ec", "#4a6fd4"] },
  { name: "hutan", stops: ["#cde88a", "#6fc46a", "#2e8a5a"] },
  { name: "mawar", stops: ["#ffd3c2", "#f79ac2", "#c95bb0"] },
] as const;
export type EmbunPaletteName = (typeof EMBUN_PALETTES)[number]["name"];

/** The body contour traced from the approved reference, in the 64 by 64 viewBox. */
export const EMBUN_BODY_PATH =
  "M 33.12 4.00 C 35.04 4.51 40.36 6.05 42.48 7.08 C 44.61 8.11 44.99 9.16 45.90 10.20 C 46.80 11.24 47.35 12.28 47.89 13.32 C 48.43 14.36 48.79 15.41 49.14 16.44 C 49.49 17.47 49.74 18.49 49.97 19.52 C 50.21 20.55 50.35 21.60 50.56 22.64 C 50.76 23.68 50.97 24.72 51.18 25.76 C 51.39 26.80 51.57 27.84 51.80 28.88 C 52.04 29.92 52.28 30.97 52.59 32.00 C 52.91 33.03 53.32 34.05 53.72 35.08 C 54.11 36.11 54.54 37.16 54.97 38.20 C 55.39 39.24 55.89 40.28 56.26 41.32 C 56.62 42.36 56.92 43.41 57.13 44.44 C 57.34 45.47 57.49 46.49 57.50 47.52 C 57.52 48.55 57.50 49.60 57.21 50.64 C 56.93 51.68 56.62 52.72 55.80 53.76 C 54.98 54.80 55.66 55.84 52.30 56.88 C 48.95 57.92 39.26 59.48 35.66 60.00 C 32.06 60.52 34.68 60.52 30.71 60.00 C 26.74 59.48 15.60 57.92 11.86 56.88 C 8.13 55.84 9.12 54.80 8.29 53.76 C 7.45 52.72 7.17 51.68 6.87 50.64 C 6.57 49.60 6.50 48.55 6.50 47.52 C 6.49 46.49 6.62 45.47 6.83 44.44 C 7.04 43.41 7.38 42.36 7.74 41.32 C 8.11 40.28 8.57 39.24 8.99 38.20 C 9.42 37.16 9.87 36.11 10.28 35.08 C 10.69 34.05 11.11 33.03 11.45 32.00 C 11.79 30.97 12.06 29.92 12.32 28.88 C 12.58 27.84 12.79 26.80 12.99 25.76 C 13.19 24.72 13.35 23.68 13.53 22.64 C 13.71 21.60 13.85 20.55 14.07 19.52 C 14.28 18.49 14.51 17.47 14.82 16.44 C 15.13 15.41 15.42 14.36 15.94 13.32 C 16.46 12.28 17.04 11.24 17.94 10.20 C 18.84 9.16 19.18 8.11 21.35 7.08 C 23.52 6.05 29.00 4.51 30.96 4.00 C 32.92 3.49 31.20 3.49 33.12 4.00 Z";

export interface EmbunParams {
  belly: number;
  eyeGap: number;
  eyeType: EmbunEyeType;
  glintSide: -1 | 1;
}

export type EmbunShape =
  | { kind: "path"; d: string; fill: string; stroke?: string; strokeWidth?: number; opacity?: number }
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

export interface EmbunGradientStop {
  offset: number;
  color: string;
}

export interface EmbunGeometry {
  pose: EmbunPose;
  role: EmbunRole;
  finish: EmbunFinish;
  params: EmbunParams;
  hue: number;
  palette: EmbunPaletteName;
  /** Gradient stops the body draws: three for a CEO, two for every other role. */
  stops: EmbunGradientStop[];
  /** The middle palette colour, for swatches and surfaces that need one colour. */
  bodyFill: string;
  shadeFill: string;
  inkFill: string;
  shadow: EmbunShape | null;
  bodyTransform: string;
  bodyPath: string;
  /** Glossy highlights, plush only, from 24 px up. */
  highlights: EmbunShape[];
  /** Fine speckles inside the body, plush only, from 32 px. Flat stays a clean gradient. */
  speckles: EmbunShape[];
  eyes: EmbunShape[];
  mouth: EmbunShape | null;
  extra: EmbunShape[];
}

export interface EmbunOptions {
  seed: string;
  hue?: AvatarHue | number | null;
  color?: AvatarColor | null;
  role?: EmbunRole;
  pose?: EmbunPose;
  finish?: EmbunFinish;
  eyeType?: EmbunEyeType;
  size?: number;
}

interface PoseSpec {
  bodyRot: number;
  bodyScaleY: number;
  eyes: "half" | "open" | "wide" | "glance" | "focus" | "happy" | "uneven" | "closed";
  mouth: "soft" | "smile" | "o" | "flat" | "open" | "wavy";
  extra?: "dots" | "sparkle" | "zzz" | "orbit";
}
const POSES: Readonly<Record<EmbunPose, PoseSpec>> = {
  rest: { bodyRot: 0, bodyScaleY: 0.97, eyes: "half", mouth: "soft" },
  idle: { bodyRot: 0, bodyScaleY: 1, eyes: "open", mouth: "smile" },
  listening: { bodyRot: -3, bodyScaleY: 1.02, eyes: "wide", mouth: "o" },
  thinking: { bodyRot: 2, bodyScaleY: 0.99, eyes: "glance", mouth: "flat", extra: "dots" },
  working: { bodyRot: 0, bodyScaleY: 0.98, eyes: "focus", mouth: "flat" },
  success: { bodyRot: 0, bodyScaleY: 1.05, eyes: "happy", mouth: "open", extra: "sparkle" },
  confused: { bodyRot: -4, bodyScaleY: 0.99, eyes: "uneven", mouth: "wavy" },
  sleepy: { bodyRot: 4, bodyScaleY: 0.95, eyes: "closed", mouth: "soft", extra: "zzz" },
  loading: { bodyRot: 0, bodyScaleY: 0.99, eyes: "half", mouth: "soft", extra: "orbit" },
};

export const EMBUN_GOLD = "#f0b23e";
const HUE_ANCHORS = [25, 65, 110, 160, 210, 260, 310, 350] as const;
/** The hue each palette reads as, in palette order, for a saved hue with no colour. */
const PALETTE_HUES = [30, 200, 150, 275, 12, 215, 115, 320] as const;

function hashSeed(seed: string): number {
  let hash = 2166136261 >>> 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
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
export function embunParams(seed: string): EmbunParams {
  const random = mulberry32(hashSeed(seed));
  const belly = 0.97 + random() * 0.06;
  // Three rolls the solid Embun spent on its nub, lean and squash. They stay spent, so the
  // eye type keeps the sixth roll that migration 79 froze into migrated seeds: a legacy seed
  // and its migrated grammar seed draw the same eyes.
  random();
  random();
  random();
  const eyeGap = 6.5 + random() * 0.9;
  const eyeRoll = random();
  return {
    belly,
    eyeGap,
    eyeType: eyeRoll < 1 / 3 ? 0 : eyeRoll < 2 / 3 ? 1 : 2,
    glintSide: random() < 0.5 ? -1 : 1,
  };
}
export function embunHueForSeed(seed: string): number {
  const random = mulberry32(hashSeed(`${seed}:hue`));
  const anchor = HUE_ANCHORS[Math.floor(random() * HUE_ANCHORS.length)] ?? 210;
  return Math.round(anchor + (random() * 16 - 8));
}
function f(v: number): number {
  return Math.round(v * 100) / 100;
}

/** Half width of the traced body at a height, for speckles that stay inside. */
function halfWidthAt(y: number): number {
  const profile: ReadonlyArray<readonly [number, number]> = [
    [4, 2],
    [8, 12],
    [12, 15.5],
    [18, 17.8],
    [24, 19],
    [30, 20.2],
    [36, 22],
    [42, 24.4],
    [48, 25.5],
    [52, 25],
    [56, 21],
    [59, 13],
  ];
  for (let i = 1; i < profile.length; i += 1) {
    const [y1, w1] = profile[i] ?? [59, 13];
    const [y0, w0] = profile[i - 1] ?? [4, 2];
    if (y <= y1) return w0 + ((w1 - w0) * (y - y0)) / Math.max(1, y1 - y0);
  }
  return 10;
}

function paletteIndexFor(options: EmbunOptions, variant: string): number {
  if (options.color) {
    const exact = EMBUN_PALETTES.findIndex((p) => p.stops[1] === options.color);
    if (exact >= 0) return exact;
    const legacy = LEGACY_COLOR_PALETTE[options.color];
    if (legacy !== undefined) return legacy;
  }
  const hue = options.hue;
  if (hue !== null && hue !== undefined) {
    let best = 0;
    let bestDist = 999;
    PALETTE_HUES.forEach((anchor, i) => {
      const d = Math.min(Math.abs(anchor - hue), 360 - Math.abs(anchor - hue));
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    });
    return best;
  }
  return hashSeed(`${variant}:palette`) % EMBUN_PALETTES.length;
}

/** Colours the solid Embun picker saved, mapped to the nearest gradient palette. */
const LEGACY_COLOR_PALETTE: Readonly<Record<string, number>> = {
  "#d07839": 4,
  "#c4d039": 6,
  "#52d039": 2,
  "#39d09e": 1,
  "#3985d0": 5,
  "#6b39d0": 3,
  "#d039b7": 7,
  "#d03952": 0,
};

export function embunGeometry(options: EmbunOptions): EmbunGeometry {
  const role = options.role ?? "agent";
  const pose = options.pose ?? "idle";
  const size = options.size ?? 32;
  const spec = POSES[pose];
  const identity = embunSeedIdentity(options.seed);
  const params = { ...embunParams(identity.variant), eyeType: options.eyeType ?? identity.eyeType };
  const finish = options.finish ?? identity.finish;
  const palette = EMBUN_PALETTES[paletteIndexFor(options, identity.variant)] ?? EMBUN_PALETTES[0];
  const hue = (((options.hue ?? embunHueForSeed(identity.variant)) % 360) + 360) % 360;
  const stops: EmbunGradientStop[] =
    role === "ceo"
      ? [
          { offset: 0, color: palette.stops[0] },
          { offset: 0.52, color: palette.stops[1] },
          { offset: 1, color: palette.stops[2] },
        ]
      : [
          { offset: 0, color: palette.stops[1] },
          { offset: 1, color: palette.stops[2] },
        ];
  const inkFill = "#2a2230";
  const big = size >= 24;
  const cx = 32;

  const highlights: EmbunShape[] =
    finish === "plush" && big
      ? [
          {
            kind: "ellipse",
            cx: 21.5,
            cy: 15,
            rx: 4.2,
            ry: 7.5,
            fill: "#ffffff",
            opacity: 0.38,
            transform: "rotate(-18 21.5 15)",
          },
          {
            kind: "ellipse",
            cx: 16.5,
            cy: 40,
            rx: 3,
            ry: 9,
            fill: "#ffffff",
            opacity: 0.22,
            transform: "rotate(-12 16.5 40)",
          },
        ]
      : [];

  const speckles: EmbunShape[] = [];
  if (finish === "plush" && size >= 32) {
    const random = mulberry32(hashSeed(`${identity.variant}:speckle`));
    const count = 16;
    for (let i = 0; i < count; i += 1) {
      const y = 8 + random() * 48;
      const x = cx + (random() * 2 - 1) * Math.max(2, halfWidthAt(y) - 2.5);
      speckles.push({
        kind: "circle",
        cx: f(x),
        cy: f(y),
        r: f(0.35 + random() * 0.5),
        fill: "#ffffff",
        opacity: 0.55,
      });
    }
  }

  const eyeY = 26;
  const eyeRadii: ReadonlyArray<readonly [number, number]> = [
    [1.9, 2.6],
    [2.2, 2.2],
    [2.5, 1.9],
  ];
  const [baseRx, baseRy] = eyeRadii[params.eyeType] ?? [1.9, 2.6];
  const eyeScale = big ? 1 : 1.2;
  const eye = (x: number, kind: PoseSpec["eyes"], scale = 1): EmbunShape[] => {
    if (kind === "happy")
      return [
        {
          kind: "path",
          d: `M ${f(x - 2.6)} ${eyeY + 0.8} Q ${f(x)} ${f(eyeY - 3)} ${f(x + 2.6)} ${eyeY + 0.8}`,
          fill: "none",
          stroke: inkFill,
          strokeWidth: 1.9,
        },
      ];
    if (kind === "closed")
      return [
        {
          kind: "path",
          d: `M ${f(x - 2.6)} ${f(eyeY - 0.4)} Q ${f(x)} ${f(eyeY + 1.9)} ${f(x + 2.6)} ${f(eyeY - 0.4)}`,
          fill: "none",
          stroke: inkFill,
          strokeWidth: 1.9,
        },
      ];
    let rx = baseRx * scale * eyeScale;
    let ry = baseRy * scale * eyeScale;
    let dx = 0;
    let dy = 0;
    if (kind === "half") ry *= 0.45;
    if (kind === "wide") {
      ry *= 1.18;
      rx *= 1.12;
    }
    if (kind === "focus") ry *= 0.55;
    if (kind === "glance") {
      dx = 1.3;
      dy = -1.1;
    }
    const shapes: EmbunShape[] = [
      { kind: "ellipse", cx: f(x + dx), cy: f(eyeY + dy), rx: f(rx), ry: f(ry), fill: inkFill },
    ];
    if (big && (kind === "open" || kind === "wide" || kind === "glance")) {
      shapes.push({
        kind: "circle",
        cx: f(x + dx - 0.65),
        cy: f(eyeY + dy - 0.95),
        r: 0.62,
        fill: "#ffffff",
        opacity: 0.95,
      });
    }
    return shapes;
  };
  const eyes =
    spec.eyes === "uneven"
      ? [...eye(cx - params.eyeGap, "wide", 1.12), ...eye(cx + params.eyeGap, "open", 0.66)]
      : [...eye(cx - params.eyeGap, spec.eyes), ...eye(cx + params.eyeGap, spec.eyes)];

  let mouth: EmbunShape | null = null;
  if (big) {
    const mouthY = 31;
    const stroke = { fill: "none", stroke: inkFill, strokeWidth: 1.8 } as const;
    if (spec.mouth === "smile")
      mouth = { kind: "path", d: `M ${cx - 3.1} ${mouthY} Q ${cx} ${mouthY + 2.9} ${cx + 3.1} ${mouthY}`, ...stroke };
    else if (spec.mouth === "open")
      mouth = {
        kind: "path",
        d: `M ${cx - 3.2} ${mouthY - 0.5} Q ${cx} ${mouthY + 5} ${cx + 3.2} ${mouthY - 0.5} Q ${cx} ${mouthY + 1.1} ${cx - 3.2} ${mouthY - 0.5} Z`,
        fill: inkFill,
      };
    else if (spec.mouth === "o") mouth = { kind: "circle", cx, cy: mouthY + 0.7, r: 1.7, fill: inkFill };
    else if (spec.mouth === "flat")
      mouth = { kind: "path", d: `M ${cx - 2.6} ${mouthY + 0.9} L ${cx + 2.6} ${mouthY + 0.9}`, ...stroke };
    else if (spec.mouth === "wavy")
      mouth = {
        kind: "path",
        d: `M ${cx - 3.2} ${mouthY + 0.7} Q ${cx - 1.6} ${mouthY - 0.8} ${cx} ${mouthY + 0.7} Q ${cx + 1.6} ${mouthY + 2.2} ${cx + 3.2} ${mouthY + 0.7}`,
        ...stroke,
      };
    else mouth = { kind: "path", d: `M ${cx - 2.6} ${mouthY} Q ${cx} ${mouthY + 2} ${cx + 2.6} ${mouthY}`, ...stroke };
  }

  const extra: EmbunShape[] = [];
  if (size >= 32 && spec.extra === "dots") {
    extra.push(
      { kind: "circle", cx: 53, cy: 12, r: 1.6, fill: palette.stops[2] },
      { kind: "circle", cx: 57.5, cy: 8.5, r: 2.1, fill: palette.stops[2] },
      { kind: "circle", cx: 61, cy: 4.5, r: 2.6, fill: palette.stops[2] },
    );
  } else if (size >= 32 && spec.extra === "sparkle") {
    extra.push({ kind: "path", d: "M 54 6 l1.6 4 4 1.6 -4 1.6 -1.6 4 -1.6 -4 -4 -1.6 4 -1.6 Z", fill: EMBUN_GOLD });
  } else if (size >= 32 && spec.extra === "zzz") {
    extra.push(
      { kind: "text", x: 50, y: 16, text: "z", fontSize: 9, fill: palette.stops[2] },
      { kind: "text", x: 56, y: 9, text: "z", fontSize: 12, fill: palette.stops[2] },
    );
  } else if (size >= 32 && spec.extra === "orbit") {
    extra.push(
      {
        kind: "ring",
        cx: 54,
        cy: 10,
        r: 5.5,
        stroke: palette.stops[2],
        strokeWidth: 1.6,
        dashArray: "3 4",
        opacity: 0.8,
      },
      { kind: "circle", cx: 59.5, cy: 10, r: 1.9, fill: palette.stops[2] },
    );
  }

  return {
    pose,
    role,
    finish,
    params,
    hue,
    palette: palette.name,
    stops,
    bodyFill: palette.stops[1],
    shadeFill: palette.stops[2],
    inkFill,
    shadow:
      big && finish === "plush"
        ? { kind: "ellipse", cx, cy: 60.8, rx: 21, ry: 2.2, fill: palette.stops[2], opacity: 0.25 }
        : null,
    bodyTransform: `rotate(${spec.bodyRot} 32 58) translate(32 58) scale(${f(params.belly)} ${spec.bodyScaleY}) translate(-32 -58)`,
    bodyPath: EMBUN_BODY_PATH,
    highlights,
    speckles,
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
  const g = embunGeometry(options);
  const id = `embun-${g.palette}-${g.role}-${g.finish}-${hashSeed(embunSeedIdentity(options.seed).variant).toString(36)}`;
  const stops = g.stops.map((s) => `<stop offset="${s.offset}" stop-color="${s.color}"/>`).join("");
  const parts = [
    `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0.25" y2="1">${stops}</linearGradient></defs>`,
    g.shadow ? shapeSvg(g.shadow) : "",
    `<g transform="${g.bodyTransform}">`,
    `<path d="${g.bodyPath}" fill="url(#${id})"/>`,
    ...g.highlights.map(shapeSvg),
    ...g.speckles.map(shapeSvg),
    ...g.eyes.map(shapeSvg),
    g.mouth ? shapeSvg(g.mouth) : "",
    "</g>",
    ...g.extra.map(shapeSvg),
  ];
  return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" role="img" aria-label="Embun ${g.role} ${g.pose}">${parts.join("")}</svg>`;
}

/**
 * Seed grammar `embun:v1:<finish>:<eye>:<variant>`, unchanged from the solid Embun, so a
 * saved seed, a migrated seed and a peer seed all keep drawing the same agent. A seed from
 * before Embun reads as the nearest choice it carried. A custom photo is not a seed.
 */
const EMBUN_SEED_PATTERN = /^embun:v1:(plush|flat):([0-2]):(.+)$/;
const LEGACY_PICKED_SEED_PATTERN = /:(?:face|flat):\d+$|:avatar:\d+:\d+$/;
const LEGACY_FLAT_SEED_PATTERN = /:flat:\d+$/;
const FIRST_AGENT_SEED_PATTERN = /^first-bot(?::(?:face|flat):\d+)?$/;
const AVATAR_SEED_MAX_LENGTH = 128;

export interface EmbunSeedIdentity {
  finish: EmbunFinish;
  eyeType: EmbunEyeType;
  variant: string;
}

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
export function embunSeedForChoice(choice: EmbunSeedIdentity): string {
  return `embun:v1:${choice.finish}:${choice.eyeType}:${choice.variant}`;
}
export function isLegacyAvatarSeed(seed: string): boolean {
  return FIRST_AGENT_SEED_PATTERN.test(seed) || LEGACY_PICKED_SEED_PATTERN.test(seed);
}
export function migratedEmbunSeed(seed: string): string | null {
  if (!isLegacyAvatarSeed(seed)) return null;
  const migrated = embunSeedForChoice(embunSeedIdentity(seed));
  return migrated.length <= AVATAR_SEED_MAX_LENGTH ? migrated : null;
}

export interface EmbunColorChoice {
  anchor: number;
  color: AvatarColor;
  hue: AvatarHue;
  /** CSS gradient of the palette, for the picker swatch. */
  gradient: string;
  palette: EmbunPaletteName;
}

/** The saved hue of each palette, in palette order. A colour also saves its exact middle stop. */
const CHOICE_HUES = [30, 215, 150, 280, 30, 215, 100, 320] as const satisfies readonly AvatarHue[];

/** The eight palettes of the picker, in palette order. */
export const EMBUN_COLOR_CHOICES: readonly EmbunColorChoice[] = EMBUN_PALETTES.map((palette, i) => ({
  anchor: CHOICE_HUES[i] ?? 215,
  color: palette.stops[1],
  hue: CHOICE_HUES[i] ?? 215,
  gradient: `linear-gradient(160deg, ${palette.stops[0]}, ${palette.stops[1]} 52%, ${palette.stops[2]})`,
  palette: palette.name,
}));
