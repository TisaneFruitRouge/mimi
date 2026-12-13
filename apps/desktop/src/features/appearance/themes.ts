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

// The illustration recedes from the foreground to the horizon. Each scene has
// two distinct skies, with matching paper, surface and ink colours for the UI.
type Palette = {
  canvas: string;
  surface: string;
  ink: string;
  sky: string;
  horizon: string;
  far: string;
  middle: string;
  near: string;
  sun: string;
};

export const themes = {
  alpine: {
    name: "Alpine", accent: "lime",
    light: {
      canvas: "#eef4f3", surface: "#fcfffe", ink: "#192e32",
      sky: "#87c9de", horizon: "#fff1d2", far: "#85b4bf", middle: "#47848d", near: "#184457", sun: "#ffbf77",
    },
    dark: {
      canvas: "#101e27", surface: "#1d303a", ink: "#edf7fa",
      sky: "#122440", horizon: "#628f9d", far: "#33586f", middle: "#173951", near: "#08192a", sun: "#ffedcb",
    },
  },
  coast: {
    name: "Coast", accent: "aqua",
    light: {
      canvas: "#eaf5fa", surface: "#fbfeff", ink: "#122d43",
      sky: "#57b5f6", horizon: "#f6f7ce", far: "#65ccd1", middle: "#1687b1", near: "#114470", sun: "#fff6cd",
    },
    dark: {
      canvas: "#0d1b2e", surface: "#172d44", ink: "#e1f4ff",
      sky: "#122354", horizon: "#478dc5", far: "#27779e", middle: "#18426e", near: "#071630", sun: "#ccf9ff",
    },
  },
  dunes: {
    name: "Dunes", accent: "coral",
    light: {
      canvas: "#fbf1e7", surface: "#fffcf8", ink: "#402721",
      sky: "#ffae85", horizon: "#ffe8ac", far: "#f1a55f", middle: "#d96644", near: "#883955", sun: "#fff7cd",
    },
    dark: {
      canvas: "#261a20", surface: "#39272c", ink: "#ffede1",
      sky: "#372447", horizon: "#e87d61", far: "#a84d4e", middle: "#642f47", near: "#271e37", sun: "#ffdfa7",
    },
  },
  blossom: {
    name: "Blossom", accent: "rose",
    light: {
      canvas: "#fbf0f3", surface: "#fffafb", ink: "#402431",
      sky: "#f6bfce", horizon: "#fff2df", far: "#c5a5c4", middle: "#e97f9e", near: "#783b63", sun: "#ff7382",
    },
    dark: {
      canvas: "#241a27", surface: "#372739", ink: "#ffedf5",
      sky: "#382442", horizon: "#bd7391", far: "#683e66", middle: "#b84d78", near: "#21152d", sun: "#ffceb0",
    },
  },
  aurora: {
    name: "Aurora", accent: "mint",
    light: {
      canvas: "#eeeffb", surface: "#fdfcff", ink: "#242745",
      sky: "#6357b8", horizon: "#b2ebe9", far: "#8e97d7", middle: "#4950ac", near: "#272961", sun: "#eaffeb",
    },
    dark: {
      canvas: "#12152a", surface: "#202640", ink: "#eeefff",
      sky: "#100f35", horizon: "#475ec5", far: "#364080", middle: "#20245b", near: "#0c1027", sun: "#dcfffb",
    },
  },
  orchard: {
    name: "Orchard", accent: "gold",
    light: {
      canvas: "#f5f5e7", surface: "#fefef7", ink: "#29321b",
      sky: "#a0d4c6", horizon: "#fff4b9", far: "#cedb71", middle: "#7da748", near: "#275947", sun: "#ffcd55",
    },
    dark: {
      canvas: "#19211c", surface: "#28352a", ink: "#f3f5dc",
      sky: "#142d3c", horizon: "#98a676", far: "#66783d", middle: "#355338", near: "#10272a", sun: "#ffebae",
    },
  },
  skyline: {
    name: "Skyline", accent: "violet",
    light: {
      canvas: "#f4effb", surface: "#fefbff", ink: "#302443",
      sky: "#9289e4", horizon: "#ffbf99", far: "#ba87be", middle: "#7355a6", near: "#362f72", sun: "#ffe7b0",
    },
    dark: {
      canvas: "#1b162b", surface: "#2b243f", ink: "#f4ebff",
      sky: "#191344", horizon: "#9e559c", far: "#573577", middle: "#352365", near: "#120f34", sun: "#ffc5cb",
    },
  },
  classic: {
    name: "Classic", accent: "lime",
    light: {
      canvas: "#f5f5f7", surface: "#ffffff", ink: "#1d1d1f",
      sky: "#e6e6ec", horizon: "#f8f8fb", far: "#d1d1da", middle: "#91919b", near: "#303035", sun: "#c8f25d",
    },
    dark: {
      canvas: "#161618", surface: "#252528", ink: "#f5f5f7",
      sky: "#27272e", horizon: "#50505a", far: "#66666e", middle: "#aaaab2", near: "#f5f5f7", sun: "#c8f25d",
    },
  },
} as const satisfies Record<string, { name: string; accent: Accent } & Record<Scheme, Palette>>;

export type Theme = keyof typeof themes;
export type Appearance = {
  theme: Theme;
  mode: Scheme | "system";
  accent: Accent | "auto";
  strength: number;
};

export const defaults: Appearance = { theme: "alpine", mode: "system", accent: "auto", strength: 70 };

function hasKey<T extends object>(table: T, key: unknown): key is keyof T {
  return typeof key === "string" && Object.hasOwn(table, key);
}

export function parseAppearance(raw: string | null): Appearance {
  if (!raw) return defaults;
  try {
    const { theme, mode, accent, strength } = JSON.parse(raw);
    return {
      theme: hasKey(themes, theme) ? theme : defaults.theme,
      mode: mode === "dark" || mode === "light" ? mode : defaults.mode,
      accent: hasKey(accents, accent) ? accent : defaults.accent,
      strength: Number.isFinite(strength) ? Math.min(100, Math.max(0, strength)) : defaults.strength,
    };
  } catch {
    return defaults;
  }
}
