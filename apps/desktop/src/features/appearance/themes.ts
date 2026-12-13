// Each accent pairs a bright control fill with an ink for small text in light mode.
// In dark mode the fill itself is light enough for text.
export const accents = {
  lime: ["#c8f25d", "#48640b"],
  mint: ["#69e0b0", "#086349"],
  aqua: ["#69dfed", "#00616e"],
  blue: ["#91bcff", "#2156a9"],
  violet: ["#bda7ff", "#6341a3"],
  rose: ["#ff9bbd", "#a02958"],
  coral: ["#ff977f", "#9d3724"],
  gold: ["#ffcc6c", "#805000"],
} as const;

export type Accent = keyof typeof accents;
export type Scheme = "light" | "dark";

type Palette = { canvas: string; surface: string; ink: string };

export const themes = {
  opal: {
    name: "Opal", accent: "mint",
    light: { canvas: "#eef6f7", surface: "#fcffff", ink: "#162d37" },
    dark: { canvas: "#0d1822", surface: "#1b2b36", ink: "#ebf7fa" },
  },
  tide: {
    name: "Tide", accent: "aqua",
    light: { canvas: "#ecf4ff", surface: "#fbfdff", ink: "#122843" },
    dark: { canvas: "#0c172d", surface: "#192944", ink: "#e1f4ff" },
  },
  ember: {
    name: "Ember", accent: "coral",
    light: { canvas: "#fbf1e7", surface: "#fffcf8", ink: "#402721" },
    dark: { canvas: "#25171e", surface: "#39272c", ink: "#ffede1" },
  },
  silk: {
    name: "Silk", accent: "rose",
    light: { canvas: "#fcf0f3", surface: "#fffafb", ink: "#402431" },
    dark: { canvas: "#261924", surface: "#372535", ink: "#ffedf5" },
  },
  aurora: {
    name: "Aurora", accent: "blue",
    light: { canvas: "#eeeffb", surface: "#fdfcff", ink: "#242745" },
    dark: { canvas: "#11132a", surface: "#202640", ink: "#eeefff" },
  },
  canopy: {
    name: "Canopy", accent: "gold",
    light: { canvas: "#f5f5e7", surface: "#fefef7", ink: "#29321b" },
    dark: { canvas: "#141f1b", surface: "#26332a", ink: "#f3f5dc" },
  },
  prism: {
    name: "Prism", accent: "violet",
    light: { canvas: "#f4effb", surface: "#fefbff", ink: "#302443" },
    dark: { canvas: "#1b162b", surface: "#2b243f", ink: "#f4ebff" },
  },
  classic: {
    name: "Classic", accent: "lime",
    light: { canvas: "#f5f5f7", surface: "#ffffff", ink: "#1d1d1f" },
    dark: { canvas: "#161618", surface: "#252528", ink: "#f5f5f7" },
  },
} as const satisfies Record<string, { name: string; accent: Accent } & Record<Scheme, Palette>>;

export type Theme = keyof typeof themes;
export type Appearance = {
  theme: Theme;
  mode: Scheme | "system";
  accent: Accent | "auto";
  strength: number;
};

export const defaults: Appearance = { theme: "opal", mode: "system", accent: "auto", strength: 70 };

// Carry over the closest palette for viewers who saved a landscape.
const landscapes = {
  alpine: "opal", coast: "tide", dunes: "ember", blossom: "silk", orchard: "canopy", skyline: "prism",
} as const satisfies Record<string, Theme>;

function hasKey<T extends object>(table: T, key: unknown): key is keyof T {
  return typeof key === "string" && Object.hasOwn(table, key);
}

export function parseAppearance(raw: string | null): Appearance {
  if (!raw) return defaults;
  try {
    const { theme, mode, accent, strength } = JSON.parse(raw);
    return {
      theme: hasKey(themes, theme) ? theme : hasKey(landscapes, theme) ? landscapes[theme] : defaults.theme,
      mode: mode === "dark" || mode === "light" ? mode : defaults.mode,
      accent: hasKey(accents, accent) ? accent : defaults.accent,
      strength: Number.isFinite(strength) ? Math.min(100, Math.max(0, strength)) : defaults.strength,
    };
  } catch {
    return defaults;
  }
}
