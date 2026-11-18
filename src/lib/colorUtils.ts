import { colornames } from "color-name-list";

// ─── Filter to only visually rich, saturated colors ───────────────────────────
// Converts hex to RGB and checks saturation/lightness so we avoid:
// near-black (#0a0a0a), near-white (#f9f9f9), muddy grays (#888888)
function hexToHsl(hex: string): { h: number; s: number; l: number } {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));

  let h = 0;
  if (d !== 0) {
    switch (max) {
      case r:
        h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
        break;
      case g:
        h = ((b - r) / d + 2) / 6;
        break;
      case b:
        h = ((r - g) / d + 4) / 6;
        break;
    }
  }

  return { h: h * 360, s: s * 100, l: l * 100 };
}

// Special Colors
const SPECIAL_COLORS = [
  { name: "White", hex: "#FFFFFF" },
  { name: "Black", hex: "#000000" },
  { name: "Gray", hex: "#808080" },
];

// Build a filtered palette of visually rich named colors (runs once on import)
const RICH_PALETTE = colornames.filter((color) => {
  // color-name-list entries without a valid 6-char hex — skip them
  if (!color.hex || color.hex.length !== 7) return false;

  const { s, l } = hexToHsl(color.hex);

  // Keep colors that are:
  // - Saturated enough to be interesting (s > 30%)
  // - Not too dark (l > 20%) — avoids near-blacks
  // - Not too light (l < 80%) — avoids near-whites
  return s > 30 && l > 20 && l < 80;
});

const FULL_PALETTE = [...RICH_PALETTE, ...SPECIAL_COLORS];

// ─── Deterministic daily color picker ─────────────────────────────────────────
// Same date always returns the same color for every user
export function getDailyColorForDate(dateStr: string): {
  name: string;
  hex: string;
} {
  // djb2 hash — converts date string to a stable number
  let hash = 0;
  for (let i = 0; i < dateStr.length; i++) {
    hash = dateStr.charCodeAt(i) + ((hash << 5) - hash);
  }

  const index = Math.abs(hash) % FULL_PALETTE.length;
  const color = FULL_PALETTE[index];

  return {
    name: color.name, // e.g. "Burnt Sienna", "Amethyst", "Sage Mist"
    hex: color.hex, // e.g. "#E97451"
  };
}

// ─── Optional: preview how many colors are in the filtered palette ─────────────
export const paletteSize = RICH_PALETTE.length;
