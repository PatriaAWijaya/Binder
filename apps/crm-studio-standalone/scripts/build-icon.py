#!/usr/bin/env python3
"""Derive the CRM Studio icon from the BINDER production icon.

Only the blue field becomes black. The white mark, its shading, alpha,
and the source chromatic edge remain unchanged.
"""

from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[3]
SOURCE = ROOT / "build" / "icon-production.png"
BUILD = ROOT / "apps" / "crm-studio-standalone" / "build"
ICONS = BUILD / "icons"
CORE_ASSETS = ROOT / "plugins" / "crm-studio" / "core" / "src" / "assets"
MARKETPLACE_ICON = ROOT / "apps" / "auth-api" / "public" / "crm-studio-icon-512x512.png"
SIZES = (16, 24, 32, 48, 64, 128, 180, 192, 256, 512, 1024)


def black_field(source: Image.Image) -> Image.Image:
    pixels = []
    for red, green, blue, alpha in source.convert("RGBA").getdata():
        if alpha == 0:
            pixels.append((0, 0, 0, 0))
            continue
        if blue > 90 and blue - red > 45 and blue - green > 35:
            mark = max(0.0, min(1.0, (red - 12) / 218))
            luminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue
            field = max(0.0, min(34.0, (luminance - 104) * 0.45))
            value = round(mark * 238 + (1 - mark) * field)
            pixels.append((value, value, value, alpha))
        else:
            pixels.append((red, green, blue, alpha))
    result = Image.new("RGBA", source.size)
    result.putdata(pixels)
    return result


def resized(icon: Image.Image, size: int) -> Image.Image:
    return icon.resize((size, size), Image.LANCZOS)


def main() -> None:
    icon = black_field(Image.open(SOURCE))
    BUILD.mkdir(parents=True, exist_ok=True)
    ICONS.mkdir(parents=True, exist_ok=True)
    CORE_ASSETS.mkdir(parents=True, exist_ok=True)

    icon.save(BUILD / "icon.png")
    for size in SIZES:
        resized(icon, size).save(ICONS / f"icon-{size}x{size}.png")
    icon.save(
        BUILD / "icon.icns",
        format="ICNS",
        sizes=[(size, size) for size in (16, 32, 64, 128, 256, 512, 1024)],
    )
    icon.save(
        BUILD / "icon.ico",
        format="ICO",
        sizes=[(size, size) for size in (16, 24, 32, 48, 64, 128, 256)],
    )
    icon.save(
        BUILD / "favicon.ico",
        format="ICO",
        sizes=[(size, size) for size in (16, 32, 48)],
    )
    resized(icon, 512).save(MARKETPLACE_ICON)
    icon.save(
        CORE_ASSETS / "favicon.ico",
        format="ICO",
        sizes=[(size, size) for size in (16, 32, 48)],
    )
    resized(icon, 192).save(CORE_ASSETS / "icon-192x192.png")
    resized(icon, 512).save(CORE_ASSETS / "icon-512x512.png")


if __name__ == "__main__":
    main()
