import {
  COLOR_BY_ID,
  type ColorId,
  EXPRESSIONS,
  type ExpressionId,
  SHAPES,
  type ShapeId,
} from "@norbert_bodziony/bloub";
import { type AvatarColor, type AvatarHue, nearestAvatarHue } from "@openbot/contracts/ipc";

export type SupportedAvatarSilhouetteId = Exclude<ShapeId, "goutte">;

export interface BloubAvatarProfile {
  shape: SupportedAvatarSilhouetteId;
  /** A `#rrggbb` colour, which Bloub draws as given. */
  color: string;
  expression: ExpressionId;
}

const AUTOMATIC_COLORS = ["rouge", "orange", "ambre", "vert", "turquoise", "bleu", "violet", "rose"] as const;
const UNSUPPORTED_AVATAR_SILHOUETTE = "goutte" as const satisfies ShapeId;
export const SUPPORTED_AVATAR_SILHOUETTES = SHAPES.map((option) => option.id).filter(
  (silhouette): silhouette is SupportedAvatarSilhouetteId => silhouette !== UNSUPPORTED_AVATAR_SILHOUETTE,
);

// Bloub has no lime or indigo. They have the OKLCH lightness and chroma of its other colours.
const HUE_COLORS: Readonly<Record<AvatarHue, string>> = {
  0: colorHex("rouge"),
  30: colorHex("orange"),
  55: colorHex("ambre"),
  100: "#8ece34",
  150: colorHex("vert"),
  185: colorHex("turquoise"),
  215: colorHex("bleu"),
  245: "#5d67ee",
  280: colorHex("violet"),
  320: colorHex("rose"),
};

/**
 * The pastel body colours of the default agent avatars (Patria, 27 Nov 2026): squircle, flat,
 * pastel for every user. Each keeps the hue of its saturated colour, with OKLCH lightness 0.80-0.88
 * and soft chroma, so the dark Bloub face stays readable (10:1 or better against every pastel).
 * The saturated `HUE_COLORS` stay the hue system's colours for browser profiles, channel pictures
 * and text accents, which a pastel cannot carry.
 */
const PASTEL_HUE_COLORS: Readonly<Record<AvatarHue, string>> = {
  0: "#fdb1a7",
  30: "#fbc093",
  55: "#f5ce86",
  100: "#b9e092",
  150: "#9de4bc",
  185: "#8bd6c0",
  215: "#abd1ff",
  245: "#abb9fe",
  280: "#c9bdfe",
  320: "#fba4d8",
};

/** The eyes a person can pick, in the order Bloub lists them. */
export const AVATAR_EXPRESSIONS: readonly ExpressionId[] = EXPRESSIONS.map((option) => option.id);

/** The hues, which browser profiles and channel pictures also take. */
export const AVATAR_HUE_CHOICES: ReadonlyArray<{ hue: AvatarHue; label: string }> = [
  { hue: 0, label: "Red" },
  { hue: 30, label: "Orange" },
  { hue: 55, label: "Yellow" },
  { hue: 100, label: "Lime" },
  { hue: 150, label: "Green" },
  { hue: 185, label: "Cyan" },
  { hue: 215, label: "Blue" },
  { hue: 245, label: "Indigo" },
  { hue: 280, label: "Violet" },
  { hue: 320, label: "Magenta" },
];

/** The preset colours that are not hues. Bloub has no pink, sky blue, navy, wine or sand. */
export const AVATAR_COLOR_PRESETS = {
  pink: "#f27ba5",
  sky: "#38bdf8",
  navy: "#34479c",
  wine: "#a8324e",
  brown: "#8b5e3c",
  sand: "#d6b98c",
  grey: "#a3a3a3",
} as const satisfies Record<string, AvatarColor>;
export type AvatarColorPresetId = keyof typeof AVATAR_COLOR_PRESETS;

/** The pastel versions of the presets, for the agent avatar body. See `PASTEL_HUE_COLORS`. */
const PASTEL_AVATAR_COLOR_PRESETS = {
  pink: "#fec1d3",
  sky: "#b1dff9",
  navy: "#b6c3e9",
  wine: "#f6a3ae",
  brown: "#ddb99f",
  sand: "#ecd4af",
  grey: "#cecece",
} as const satisfies Record<AvatarColorPresetId, AvatarColor>;

/** One colour in an agent colour picker. It saves `hue` and `color` as `avatarHue` and `avatarColor`. */
export type AvatarColorChoice =
  | { kind: "hue"; hue: AvatarHue; color: null; swatch: string }
  | { kind: "preset"; preset: AvatarColorPresetId; hue: AvatarHue | null; color: AvatarColor; swatch: string };

function hueChoice(hue: AvatarHue): AvatarColorChoice {
  return { kind: "hue", hue, color: null, swatch: HUE_COLORS[hue] };
}

function presetChoice(preset: AvatarColorPresetId): AvatarColorChoice {
  const color = AVATAR_COLOR_PRESETS[preset];
  return { kind: "preset", preset, hue: nearestAvatarHue(color), color, swatch: color };
}

/** The colours of the agent pickers, in the order they show: two rows of 9 with the automatic colour. */
export const AVATAR_COLOR_CHOICES: readonly AvatarColorChoice[] = [
  hueChoice(0),
  hueChoice(30),
  hueChoice(55),
  hueChoice(100),
  hueChoice(150),
  hueChoice(185),
  presetChoice("sky"),
  hueChoice(215),
  presetChoice("navy"),
  hueChoice(245),
  hueChoice(280),
  hueChoice(320),
  presetChoice("pink"),
  presetChoice("wine"),
  presetChoice("brown"),
  presetChoice("sand"),
  presetChoice("grey"),
];

function pastelHueChoice(hue: AvatarHue): AvatarColorChoice {
  return { kind: "hue", hue, color: null, swatch: PASTEL_HUE_COLORS[hue] };
}

function pastelPresetChoice(preset: AvatarColorPresetId): AvatarColorChoice {
  const color = PASTEL_AVATAR_COLOR_PRESETS[preset];
  return { kind: "preset", preset, hue: nearestAvatarHue(color), color, swatch: color };
}

/**
 * The colours of the agent avatar pickers: the same hues and presets as `AVATAR_COLOR_CHOICES`,
 * in pastel, so the swatch shows the body colour the avatar will draw. Server appearance and chat
 * colours keep `AVATAR_COLOR_CHOICES`.
 */
export const PASTEL_AVATAR_COLOR_CHOICES: readonly AvatarColorChoice[] = [
  pastelHueChoice(0),
  pastelHueChoice(30),
  pastelHueChoice(55),
  pastelHueChoice(100),
  pastelHueChoice(150),
  pastelHueChoice(185),
  pastelPresetChoice("sky"),
  pastelHueChoice(215),
  pastelPresetChoice("navy"),
  pastelHueChoice(245),
  pastelHueChoice(280),
  pastelHueChoice(320),
  pastelPresetChoice("pink"),
  pastelPresetChoice("wine"),
  pastelPresetChoice("brown"),
  pastelPresetChoice("sand"),
  pastelPresetChoice("grey"),
];

/** True when an agent with this hue and colour shows the choice as selected. */
export function isAvatarColorChoice(
  choice: AvatarColorChoice,
  hue: AvatarHue | null,
  color: AvatarColor | null | undefined,
): boolean {
  return choice.color === null ? (color ?? null) === null && hue === choice.hue : color === choice.color;
}

/**
 * The face and colour that an agent draws. `color` is the agent's `avatarColor`: it wins over `hue`.
 * Without both, the seed chooses the colour. The body colour is pastel (Patria, 27 Nov 2026); a
 * colour the agent's owner chose stays exactly as chosen.
 */
export function bloubAvatarProfile(
  seed: string,
  hue: AvatarHue | null,
  color: AvatarColor | null = null,
): BloubAvatarProfile {
  const storedSilhouette = requiredItem(SHAPES, stableIndex(`${seed}:shape`, SHAPES.length)).id;
  const silhouette =
    storedSilhouette === UNSUPPORTED_AVATAR_SILHOUETTE
      ? requiredItem(
          SUPPORTED_AVATAR_SILHOUETTES,
          stableIndex(`${seed}:shape:replacement`, SUPPORTED_AVATAR_SILHOUETTES.length),
        )
      : storedSilhouette;
  const expression = requiredItem(EXPRESSIONS, stableIndex(`${seed}:expression`, EXPRESSIONS.length)).id;

  return {
    shape: silhouette,
    expression,
    color: color ?? (hue === null ? PASTEL_AUTOMATIC_COLORS[automaticColor(seed)] : PASTEL_HUE_COLORS[hue]),
  };
}

export function avatarHueSwatch(hue: AvatarHue): string {
  return HUE_COLORS[hue];
}

/**
 * The saturated identity colour of an agent: the colour its name and accents take, so text stays
 * readable on light and dark canvases. The avatar body itself draws the pastel colour from
 * `bloubAvatarProfile`. The two stay in the same hue family.
 */
export function avatarHeadColor(seed: string, hue: AvatarHue | null, color: AvatarColor | null = null): string {
  return color ?? (hue === null ? colorHex(automaticColor(seed)) : HUE_COLORS[hue]);
}

/**
 * The colour of a server's plush logo, which shows when the server has no logo of its own. It is
 * the automatic colour of an agent with the same seed. Each colour has a picture in
 * `packages/ui/src/assets/plush/server/<colour>.webp`: the grey Bloub squircle body, tinted with `tintRamp` of
 * `@norbert_bodziony/bloub/plush` in this colour and cropped to the fur.
 */
export type ServerPlushColor = (typeof AUTOMATIC_COLORS)[number];

/** The pastel body colour of each automatic colour: the same pastel as its hue. */
const PASTEL_AUTOMATIC_COLORS: Readonly<Record<ServerPlushColor, string>> = {
  rouge: "#fdb1a7",
  orange: "#fbc093",
  ambre: "#f5ce86",
  vert: "#9de4bc",
  turquoise: "#8bd6c0",
  bleu: "#abd1ff",
  violet: "#c9bdfe",
  rose: "#fba4d8",
};

export function serverPlushColor(serverId: string): ServerPlushColor {
  return automaticColor(serverId);
}

/**
 * The `#rrggbb` body colour of a server plush: the colour an owner or admin chose, or the automatic
 * colour of the server ID.
 */
export function serverPlushHex(serverId: string, color: string | null | undefined): string {
  return (color ?? colorHex(automaticColor(serverId))).toLowerCase();
}

function automaticColor(seed: string): ServerPlushColor {
  return requiredItem(AUTOMATIC_COLORS, stableIndex(`${seed}:color`, AUTOMATIC_COLORS.length));
}

export function avatarCandidateSeeds(agentId: string, currentSeed: string, batch: number): string[] {
  const candidates = [currentSeed];
  const firstProfile = bloubAvatarProfile(currentSeed, null);
  const unseenSilhouetteIds = new Set<SupportedAvatarSilhouetteId>(SUPPORTED_AVATAR_SILHOUETTES);
  const usedExpressions = new Set<ExpressionId>([firstProfile.expression]);
  unseenSilhouetteIds.delete(firstProfile.shape);
  let index = 1;

  while (unseenSilhouetteIds.size > 0) {
    const candidate = `${agentId}:avatar:${batch}:${index}`;
    index += 1;
    if (candidates.includes(candidate)) continue;
    const profile = bloubAvatarProfile(candidate, null);
    if (!unseenSilhouetteIds.delete(profile.shape)) continue;
    candidates.push(candidate);
    usedExpressions.add(profile.expression);
  }

  while (candidates.length < 12) {
    const candidate = `${agentId}:avatar:${batch}:${index}`;
    index += 1;
    if (candidates.includes(candidate)) continue;
    const profile = bloubAvatarProfile(candidate, null);
    if (usedExpressions.has(profile.expression)) continue;
    candidates.push(candidate);
    usedExpressions.add(profile.expression);
  }

  return candidates;
}

/** About 50 times the tries that one shape and eyes pair needs on average. */
const FACE_SEED_TRIES = 10_000;

/** How a generated agent face is drawn. `flat` is the Bloub that agents had before the plush. */
export type AvatarStyle = "plush" | "flat";

export const AVATAR_STYLES: readonly AvatarStyle[] = ["plush", "flat"];

/** The seed segment of each style. Plush keeps the segment that faces had before styles existed. */
const STYLE_SEED_SEGMENT: Readonly<Record<AvatarStyle, string>> = { plush: "face", flat: "flat" };

const FLAT_SEED_PATTERN = /:flat:\d+$/;

/**
 * The style that a seed draws. Only `avatarSeedForFace` makes a flat seed, and only the seed is saved,
 * so the style needs no new saved field. An app that does not know styles draws the same shape and eyes
 * from a flat seed, as a plush.
 */
export function avatarStyleForSeed(seed: string): AvatarStyle {
  return FLAT_SEED_PATTERN.test(seed) ? "flat" : "plush";
}

/** The seed of the agent's own face in a style: the agent ID for the plush, and the same face flat. */
export function avatarDefaultSeed(agentId: string, style: AvatarStyle): string {
  if (style === "plush") return agentId;
  const face = bloubAvatarProfile(agentId, null);
  return avatarSeedForFace(agentId, { shape: face.shape, expression: face.expression }, style);
}

/**
 * A seed that draws the given shape and eyes. Only the seed is saved, so a face that a person
 * builds must come from a seed: every app then draws it, with no new saved field. The same agent
 * and choice always give the same seed. The automatic colour also comes from the seed, and the
 * hash ties it to the eyes, so new eyes can change it: keep the colour with `avatarHueForColor`.
 */
export function avatarSeedForFace(
  agentId: string,
  face: { shape: SupportedAvatarSilhouetteId; expression: ExpressionId },
  style: AvatarStyle = "plush",
): string {
  for (let index = 0; index < FACE_SEED_TRIES; index += 1) {
    const candidate = `${agentId}:${STYLE_SEED_SEGMENT[style]}:${index}`;
    const profile = bloubAvatarProfile(candidate, null);
    if (profile.shape === face.shape && profile.expression === face.expression) return candidate;
  }
  throw new Error("No avatar seed draws this face.");
}

/** The hue that draws an automatic colour, so the colour can stay when the seed changes. */
export function avatarHueForColor(color: string): AvatarHue | null {
  return AVATAR_HUE_CHOICES.find((option) => HUE_COLORS[option.hue] === color)?.hue ?? null;
}

/**
 * A seed that ends in a face a person picked: `:face:` or `:flat:` plus a number, or a picker
 * candidate `:avatar:` plus batch and number. Such a seed is a choice, never a default.
 */
const PICKED_FACE_SEED_PATTERN = /:(?:face|flat):\d+$|:avatar:\d+:\d+$/;

/** The longest seed the wire accepts (`AVATAR_SEED_PATTERN` in `@openbot/contracts/ipc`). */
const AVATAR_SEED_MAX_LENGTH = 128;

/**
 * The default face of a marketplace listing: a flat squircle in the listing's pastel colour,
 * with the eyes the listing seed already has. A face a person picked stays unchanged, and a
 * seed this cannot draw stays unchanged, so a listing read never fails on its avatar. The
 * listing seed never changes on the server: this only changes the seed the desktop shows,
 * installs and submits.
 */
export function defaultAvatarSeedForListing(seed: string): string {
  if (PICKED_FACE_SEED_PATTERN.test(seed)) return seed;
  const profile = bloubAvatarProfile(seed, null);
  try {
    const next = avatarSeedForFace(seed, { shape: "squircle", expression: profile.expression }, "flat");
    return next.length <= AVATAR_SEED_MAX_LENGTH ? next : seed;
  } catch {
    return seed;
  }
}

function stableIndex(value: string, length: number): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0) % length;
}

function colorHex(color: ColorId): string {
  const value = COLOR_BY_ID.get(color)?.hex;
  if (!value) throw new Error(`Bloub did not return a color for ${color}.`);
  return value;
}

function requiredItem<T>(items: readonly T[], index: number): T {
  const item = items[index];
  if (item === undefined) throw new Error("Bloub avatar options are empty.");
  return item;
}
