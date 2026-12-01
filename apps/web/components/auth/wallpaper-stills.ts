// The signed-out wallpaper: one still of the real map per time-of-day phase, screen size and pixel
// density, exported from the map style by app/design-lab/wallpapers (re-run it when the style
// changes). Each size ships at 1x and 2x so a high-DPI screen gets real pixels, not a stretched 1x.
import type { MapPhase } from "@/components/map/map-daylight";

export const WALLPAPER_PHASES: readonly MapPhase[] = ["dawn", "day", "golden", "dusk", "night"];
export const WALLPAPER_SIZES = {
  phone: { width: 390, height: 844 },
  desktop: { width: 1440, height: 900 },
} as const;
export type WallpaperSize = keyof typeof WALLPAPER_SIZES;
export type WallpaperScale = 1 | 2;
export const WALLPAPER_SCALES: readonly WallpaperScale[] = [1, 2];

/** The most a 2x AVIF may weigh. The 1x stills have no cap of their own: they are what the same quality gives. */
export const WALLPAPER_MAX_BYTES_2X: Record<WallpaperSize, number> = { phone: 120_000, desktop: 250_000 };
/**
 * Encoder quality floors (scripts/encode-wallpapers.mjs). AVIF 50 looks the same as WebP 80 on
 * these stills and is about 40% smaller; the export fails below the floor rather than blur to fit.
 */
export const WALLPAPER_MIN_QUALITY = { avif: 50, webp: 80 } as const;
export type WallpaperFormat = keyof typeof WALLPAPER_MIN_QUALITY;

/** The name without its extension: day-desktop, day-desktop-2x. */
export const wallpaperName = (phase: MapPhase, size: WallpaperSize, scale: WallpaperScale = 1) =>
  `${phase}-${size}${scale === 2 ? "-2x" : ""}`;
export const wallpaperUrl = (phase: MapPhase, size: WallpaperSize, scale: WallpaperScale = 1, format: WallpaperFormat = "webp") =>
  `/wallpaper/${wallpaperName(phase, size, scale)}.${format}`;
/** A srcset value: the 1x and the 2x still of one size, in one format. */
export const wallpaperSrcSet = (phase: MapPhase, size: WallpaperSize, format: WallpaperFormat = "webp") =>
  `${wallpaperUrl(phase, size, 1, format)} 1x, ${wallpaperUrl(phase, size, 2, format)} 2x`;
