import { createContext, useContext, useEffect, useLayoutEffect, useState, type ReactNode } from "react";

import { Wallpaper } from "./wallpaper";
import { accents, defaults, parseAppearance, themes, type Appearance, type Scheme } from "./themes";

const storageKey = "mimi.appearance";
const systemDark = window.matchMedia("(prefers-color-scheme: dark)");

function readAppearance() {
  try {
    return parseAppearance(localStorage.getItem(storageKey));
  } catch {
    return defaults;
  }
}

const AppearanceContext = createContext<{
  settings: Appearance;
  scheme: Scheme;
  change: (patch: Partial<Appearance>) => void;
} | null>(null);

export function useAppearance() {
  const appearance = useContext(AppearanceContext);
  if (!appearance) throw new Error("Missing AppearanceProvider");
  return appearance;
}

export function AppearanceProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState(readAppearance);
  const [dark, setDark] = useState(systemDark.matches);
  const scheme = settings.mode === "system" ? (dark ? "dark" : "light") : settings.mode;
  const { theme, accent, strength } = settings;

  useEffect(() => {
    const onSystem = () => setDark(systemDark.matches);
    const onStorage = (event: StorageEvent) => {
      if (event.key === storageKey || event.key === null) setSettings(readAppearance());
    };
    systemDark.addEventListener("change", onSystem);
    window.addEventListener("storage", onStorage);
    onSystem();
    return () => {
      systemDark.removeEventListener("change", onSystem);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  function change(patch: Partial<Appearance>) {
    const next = { ...settings, ...patch };
    setSettings(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // Private browsing may disable storage. Keep the choice for this session.
    }
  }

  // Set the palette before paint, including for dialogs portalled into the body.
  useLayoutEffect(() => {
    const root = document.documentElement;
    const palette = themes[theme][scheme];
    const [fill, ink] = accents[accent === "auto" ? themes[theme].accent : accent];
    root.classList.toggle("dark", scheme === "dark");
    root.dataset.theme = theme;
    root.style.setProperty("--canvas", palette.canvas);
    root.style.setProperty("--background", palette.surface);
    root.style.setProperty("--foreground", palette.ink);
    root.style.setProperty("--lime", fill);
    root.style.setProperty("--lime-deep", scheme === "dark" ? fill : ink);
  }, [theme, scheme, accent]);

  return (
    <AppearanceContext.Provider value={{ settings, scheme, change }}>
      {theme !== "classic" && strength > 0 && (
        <div className="wallpaper" aria-hidden style={{ opacity: strength / 100 }}>
          <Wallpaper theme={theme} scheme={scheme} />
        </div>
      )}
      {children}
    </AppearanceContext.Provider>
  );
}
