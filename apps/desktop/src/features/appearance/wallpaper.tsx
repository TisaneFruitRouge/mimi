import { type Scheme, type Theme } from "./themes";

// Vite resolves these to local asset URLs. Only the current wallpaper needs
// decoding at full size, even when the entire gallery is on screen.
const art = import.meta.glob<string>("./artwork/**/*.webp", { eager: true, import: "default", query: "?url" });

export function Wallpaper({ theme, scheme, preview = false }: { theme: Theme; scheme: Scheme; preview?: boolean }) {
  if (theme === "classic") return null;
  const src = art[`./artwork/${preview ? "previews/" : ""}${theme}-${scheme}.webp`];
  return <img alt="" draggable={false} src={src} className="block size-full select-none object-cover" />;
}
