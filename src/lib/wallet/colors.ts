// Small color helpers for the card. Each shop only picks two colors
// (background and stamps); the in-between shades are calculated here.

function toRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function toHex([r, g, b]: [number, number, number]): string {
  return "#" + [r, g, b].map((c) => Math.round(c).toString(16).padStart(2, "0")).join("");
}

// Mix a color with another one. amount 0 = original, 1 = the other color.
function mix(hex: string, other: string, amount: number): string {
  const a = toRgb(hex);
  const b = toRgb(other);
  return toHex([0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * amount) as [number, number, number]);
}

// Is the color light? (Then we darken instead of lighten, so shades stay visible.)
function isLight(hex: string): boolean {
  const [r, g, b] = toRgb(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.6;
}

// The colors of the shop's signup page, based on the same two colors.
// Header and buttons use the card color; the page is a very light
// version of the stamp color, so every shop's page feels like its card.
export function pageShades(background: string, stampColor: string) {
  const light = isLight(background);
  const pageBg = mix(stampColor, "#FFFFFF", 0.9);
  const ink = light ? "#1F1A17" : mix(background, "#000000", 0.3);
  return {
    brand: background,
    stamp: stampColor,
    onBrand: light ? mix(background, "#000000", 0.85) : mix(stampColor, "#FFFFFF", 0.85),
    onBrandSoft: light ? mix(background, "#000000", 0.7) : mix(stampColor, "#FFFFFF", 0.6),
    emptyRing: light ? mix(background, "#000000", 0.35) : mix(background, stampColor, 0.5),
    pageBg,
    ink,
    // Secondary text: light enough to look secondary, dark enough to read (≥ 4.5:1).
    muted: mix(ink, pageBg, 0.34),
    border: mix(stampColor, "#FFFFFF", 0.62),
    soft: mix(stampColor, "#FFFFFF", 0.78),
    field: mix(stampColor, "#FFFFFF", 0.84),
  };
}

export type PageShades = ReturnType<typeof pageShades>;

// The shades used by the stamps image, based on the shop's two colors.
// For Café Demo (#3B2416 + #D9A066) they come out close to the agreed design.
export function cardShades(background: string, stampColor: string) {
  const light = isLight(background);
  const towards = light ? "#000000" : "#FFFFFF";
  // Empty stamps lean towards the stamp color, so they stay warm (or cool).
  const emptyTowards = light ? "#000000" : stampColor;
  return {
    panel: mix(background, towards, 0.07),            // image background
    // Stamp not earned yet, and its border: strong enough to stand out
    // on a dark background.
    emptyFill: mix(background, emptyTowards, 0.24),
    emptyRing: mix(background, emptyTowards, 0.65),
    // Numbers 5 / 10 and the final ring: a warm light (or dark) tone.
    text: light ? mix(background, "#000000", 0.85) : mix(stampColor, "#FFFFFF", 0.75),
  };
}
