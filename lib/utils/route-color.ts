/**
 * Colour helpers for the corporate colours returned by the GTFS feed
 * (`color` / `text_color`, hex without the leading "#").
 */

/** The TransJakarta corporate red, used when a route has no colour. */
export const TJ_RED = "#D71920";

/** `"D62126"` -> `"#D62126"`. Tolerates values already prefixed. */
export function normalizeHexColor(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim().replace(/^#/, "");
  if (!/^[0-9a-fA-F]{6}$/.test(trimmed) && !/^[0-9a-fA-F]{3}$/.test(trimmed)) {
    return null;
  }
  return `#${trimmed.toUpperCase()}`;
}

/** Route colour with a safe fallback, for direct use in inline styles. */
export function routeColor(color: string | null | undefined): string {
  return normalizeHexColor(color) ?? TJ_RED;
}

/**
 * Readable foreground colour for a given background, using sRGB relative
 * luminance (WCAG). Prefers the API supplied `text_color` when it is present.
 */
export function readableTextColor(
  background: string | null | undefined,
  preferred?: string | null,
): string {
  const preferredHex = normalizeHexColor(preferred);
  const backgroundHex = normalizeHexColor(background);

  if (preferredHex && preferredHex !== backgroundHex) return preferredHex;
  if (!backgroundHex) return "#FFFFFF";

  const hex = backgroundHex.slice(1);
  const channels = [0, 2, 4].map((offset) => {
    const value = parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });

  const luminance = 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
  return luminance > 0.42 ? "#171717" : "#FFFFFF";
}

/** CSS background/foreground pair for a route badge. */
export function routeBadgeStyle(
  color: string | null | undefined,
  textColor?: string | null,
): { backgroundColor: string; color: string } {
  const background = routeColor(color);
  return { backgroundColor: background, color: readableTextColor(color, textColor) };
}

/** Translucent version of a route colour, for map polylines and halos. */
export function withAlpha(color: string | null | undefined, alpha: number): string {
  const hex = routeColor(color).slice(1);
  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${Math.min(1, Math.max(0, alpha))})`;
}
