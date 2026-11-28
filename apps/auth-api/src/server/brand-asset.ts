import { type BrandAsset, findBrandAsset } from "../lib/brand-assets";
import { BRAND_ROUTE } from "../lib/brand-page";

/** The files change only with a release of the site. */
const BRAND_ASSET_CACHE_CONTROL = "public, max-age=86400, stale-while-revalidate=604800";

/**
 * One logo file, built from the same text the page shows. Only a name from the list is served, and
 * the policy keeps the SVG inert even when a browser opens it as a page. An old `openbot-*` name
 * redirects to its new `binder-*` name, so a saved link keeps working.
 */
export function brandAssetResponse(fileName: string): Response {
  const asset = findBrandAsset(fileName);
  if (asset) {
    return new Response(asset.svg, {
      headers: {
        "Content-Type": "image/svg+xml; charset=utf-8",
        "Cache-Control": BRAND_ASSET_CACHE_CONTROL,
        "Content-Security-Policy": "default-src 'none'; sandbox",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }
  const renamed = renamedBrandAsset(fileName);
  if (renamed) {
    return new Response(null, {
      status: 308,
      headers: { Location: `${BRAND_ROUTE}/${renamed.file}.svg` },
    });
  }
  return new Response("Not found", { status: 404 });
}

/** The new name of an old `openbot-*` file, when the renamed file is on the list. */
function renamedBrandAsset(fileName: string): BrandAsset | undefined {
  if (!fileName.startsWith("openbot-")) return undefined;
  return findBrandAsset(`binder-${fileName.slice("openbot-".length)}`);
}
