// The logo files of the /brand page, as SVG text. The page shows them, the Worker serves each one at
// `/brand/<file>.svg`, and the browser draws the PNG files and the zip from the same text.
//
// The shapes come from `@openbot/brand`, and the layout of the logo with its name is measured on
// `binder-logo.png`. No JSX and no DOM here: the Worker imports this module.

import { APP_LOGO_MARK_PATH, APP_LOGO_SIZE } from "@openbot/brand/app-logo-shape";
import { WORDMARK_PATHS, WORDMARK_WIDTH } from "@openbot/brand/wordmark-shape";
import { BRAND_ROUTE } from "./brand-page";

export const BRAND_ZIP_FILE = "binder-brand.zip";

type IconColor = "lilac" | "white" | "black";
type IconShape = "rounded" | "square";
type Ink = "dark" | "light";
export type BrandSpace = "tight" | "safe";

// The colors of the brand tokens in `@openbot/brand/tokens.css`. A file must not depend on a page's CSS.
const FILL: Record<IconColor, string> = { lilac: "#0c78f2", white: "#ffffff", black: "#040007" };
// "lilac" is the old name of the brand color. It stays the identifier, so the color part of the
// file names stays the same, while the label is the new color name. The file names are a public
// contract: an old `openbot-*` address redirects to the new `binder-*` one (see `brandAssetResponse`).
const COLOR_NAME: Record<IconColor, string> = { lilac: "Blue", white: "White", black: "Black" };
const INK: Record<Ink, string> = { dark: "#040007", light: "#ffffff" };

export interface BrandAsset {
  /** The file name without its extension. */
  readonly file: string;
  readonly label: string;
  readonly svg: string;
  readonly width: number;
  readonly height: number;
  /** The background the file is drawn for. */
  readonly surface: "dark" | "light";
}

// Measured on `binder-logo.png`: the name starts 43 units after the mark, and its baseline is at
// 180 of the mark's 240. Clear space is half a mark on each side.
const LOCKUP_GAP = 43;
const LOCKUP_BASELINE = 180;
const CLEAR_SPACE = APP_LOGO_SIZE / 2;

function mark(color: IconColor, x: number, y: number): string {
  return `<g transform="translate(${x} ${y})"><path d="${APP_LOGO_MARK_PATH}" fill="${FILL[color]}" fill-rule="evenodd"/></g>`;
}

function wordmark(ink: Ink, x: number, y: number): string {
  return `<g transform="translate(${x} ${y})" fill="${INK[ink]}"><path d="${WORDMARK_PATHS.bold}"/></g>`;
}

function svgDocument(width: number, height: number, body: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${body}</svg>`;
}

function iconAsset(color: IconColor, shape: IconShape): BrandAsset {
  // The mark has no background square, so a rounded and a square icon are the same drawing. The
  // shape stays in the file name: the files are a public contract.
  return {
    file: shape === "rounded" ? `binder-icon-${color}` : `binder-icon-square-${color}`,
    label: shape === "rounded" ? `${COLOR_NAME[color]} icon` : `${COLOR_NAME[color]} square`,
    svg: svgDocument(APP_LOGO_SIZE, APP_LOGO_SIZE, mark(color, 0, 0)),
    width: APP_LOGO_SIZE,
    height: APP_LOGO_SIZE,
    surface: color === "black" ? "light" : "dark",
  };
}

function lockupAsset(color: IconColor, ink: Ink, space: BrandSpace): BrandAsset {
  const pad = space === "safe" ? CLEAR_SPACE : 0;
  const width = APP_LOGO_SIZE + LOCKUP_GAP + WORDMARK_WIDTH + pad * 2;
  const height = APP_LOGO_SIZE + pad * 2;
  return {
    file: `binder-logo-${color}-${ink}${space === "safe" ? "-clear-space" : ""}`,
    label: `${COLOR_NAME[color]} icon, ${ink} name`,
    svg: svgDocument(
      width,
      height,
      mark(color, pad, pad) + wordmark(ink, pad + APP_LOGO_SIZE + LOCKUP_GAP, pad + LOCKUP_BASELINE),
    ),
    width,
    height,
    surface: ink === "dark" ? "light" : "dark",
  };
}

/** The app icon: the header logo menu copies it. */
export const BRAND_ICON = iconAsset("lilac", "rounded");

export const BRAND_ICONS: readonly BrandAsset[] = [
  BRAND_ICON,
  iconAsset("white", "rounded"),
  iconAsset("black", "rounded"),
];

export const BRAND_SQUARES: readonly BrandAsset[] = [
  iconAsset("lilac", "square"),
  iconAsset("white", "square"),
  iconAsset("black", "square"),
];

/** The four logos with the name on the Figma board, in its order. */
const LOCKUP_STYLES: readonly (readonly [IconColor, Ink])[] = [
  ["lilac", "dark"],
  ["lilac", "light"],
  ["white", "light"],
  ["black", "dark"],
];

export const BRAND_LOCKUPS: Record<BrandSpace, readonly BrandAsset[]> = {
  tight: LOCKUP_STYLES.map(([color, ink]) => lockupAsset(color, ink, "tight")),
  safe: LOCKUP_STYLES.map(([color, ink]) => lockupAsset(color, ink, "safe")),
};

/** The logo with its name, for a light page: the header logo menu copies it. */
export const BRAND_LOCKUP = lockupAsset("lilac", "dark", "tight");

export const BRAND_ASSETS: readonly BrandAsset[] = [
  ...BRAND_ICONS,
  ...BRAND_SQUARES,
  ...BRAND_LOCKUPS.tight,
  ...BRAND_LOCKUPS.safe,
];

/** The served address of a file. */
export function brandAssetPath(asset: BrandAsset): `${typeof BRAND_ROUTE}/${string}.svg` {
  return `${BRAND_ROUTE}/${asset.file}.svg`;
}

export function findBrandAsset(fileName: string): BrandAsset | undefined {
  return BRAND_ASSETS.find((asset) => `${asset.file}.svg` === fileName);
}

/** A square file is drawn 1024 pixels wide as PNG, and a logo with its name 2048. */
export function brandPngWidth(asset: BrandAsset): 1024 | 2048 {
  return asset.width === asset.height ? 1024 : 2048;
}
