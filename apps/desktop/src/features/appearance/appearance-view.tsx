import { Check, Monitor, Moon, Palette, RotateCcw, Sun } from "lucide-react";

import { isTauri } from "@/lib/transport";
import { Grouped, IconTile, Page, PageHeader, Row, Section } from "@/components/page";
import { Button } from "@/components/ui/button";
import { useAppearance } from "./appearance";
import { Landscape } from "./landscape";
import { accents, defaults, themes, type Accent, type Theme } from "./themes";

const accentChoices: (Accent | "auto")[] = ["auto", ...(Object.keys(accents) as Accent[])];
const rainbow = `conic-gradient(${Object.values(accents).map(([color]) => color).join(",")},${accents.lime[0]})`;

const controlRow = "@max-[515px]:flex-wrap @max-[515px]:[&>div:last-child]:w-full @max-[515px]:[&>div:last-child]:justify-center [&_.truncate]:whitespace-normal";

const modes = [
  { id: "system", icon: Monitor, label: "System" },
  { id: "light", icon: Sun, label: "Light" },
  { id: "dark", icon: Moon, label: "Dark" },
] as const;

export function AppearanceView() {
  const { settings, scheme, change } = useAppearance();
  const { theme, mode, accent, strength } = settings;
  const classic = theme === "classic";
  return (
    <Page className="@container gap-5 pt-[80px] pb-7">
      <PageHeader
        title="Appearance"
        subtitle={isTauri ? "Saved on this computer." : "Saved in this browser."}
        action={
          <Button size="sm" variant="ghost" className="text-muted-foreground" onClick={() => change(defaults)}>
            <RotateCcw /> Reset
          </Button>
        }
      />
      <Grouped>
        <Row
          title="Mode"
          detail={mode === "system" ? "Follows your system settings" : undefined}
          trailing={
            <div role="radiogroup" aria-label="Mode" className="flex rounded-lg bg-fill p-[3px]">
              {modes.map(({ id, icon: Icon, label }) => (
                <label key={id} className="relative cursor-pointer">
                  <input
                    type="radio" name="mode" className="peer absolute inset-0 size-full cursor-pointer scroll-mt-20 opacity-0" value={id}
                    checked={id === mode} onChange={() => change({ mode: id })}
                  />
                  <span className="flex h-7 items-center gap-1.5 rounded-[7px] px-2 type-subhead font-medium text-muted-foreground peer-checked:bg-background dark:peer-checked:bg-foreground/15 peer-checked:text-foreground peer-checked:shadow-card peer-focus-visible:outline-2 peer-focus-visible:outline-ring @lg:px-3">
                    <Icon className="size-3.5" /> {label}
                  </span>
                </label>
              ))}
            </div>
          }
          className="[&_.truncate]:whitespace-normal"
        />
      </Grouped>
      <Section title="Theme" className="-mt-2">
        <div role="radiogroup" aria-label="Theme" className="grid grid-cols-2 gap-3 @min-[610px]:grid-cols-4">
          {(Object.keys(themes) as Theme[]).map((id) => {
            const item = themes[id];
            const palette = item[scheme];
            return (
              <label key={id} className="group relative cursor-pointer">
                <input
                  type="radio" name="theme" className="peer absolute inset-0 size-full cursor-pointer scroll-mt-20 opacity-0" value={id}
                  checked={id === theme} onChange={() => change({ theme: id })}
                />
                <span
                  className="block overflow-hidden rounded-xl shadow-card transition-shadow group-hover:shadow-raised peer-checked:ring-2 peer-checked:ring-ring peer-checked:ring-offset-2 peer-checked:ring-offset-canvas peer-focus-visible:outline-2 peer-focus-visible:outline-offset-[5px] peer-focus-visible:outline-foreground"
                  style={{ background: palette.surface, color: palette.ink }}
                >
                  <span className="block aspect-[2] max-h-[122px] overflow-hidden">
                    <Landscape theme={id} scheme={scheme} />
                  </span>
                  <span className="flex h-9 items-center justify-between px-3 type-subhead font-medium">
                    {item.name}
                    <span className="flex -space-x-0.5" aria-hidden>
                      {[palette.near, palette.far, accents[item.accent][0]].map((color) => (
                        <span key={color} className="size-3 rounded-full border" style={{ background: color, borderColor: palette.surface }} />
                      ))}
                    </span>
                  </span>
                </span>
                {id === theme && (
                  <span className="absolute top-2 right-2 grid size-5 place-items-center rounded-full bg-lime text-lime-ink shadow-card">
                    <Check className="size-3.5" strokeWidth={3} />
                  </span>
                )}
              </label>
            );
          })}
        </div>
      </Section>
      <Grouped>
        <Row
          icon={<IconTile size="sm" className="bg-lime-soft text-lime-deep"><Palette /></IconTile>}
          title="Accent colour"
          detail={accent === "auto" ? "Matches the theme" : accent[0].toUpperCase() + accent.slice(1)}
          className={controlRow}
          trailing={
            <div role="radiogroup" aria-label="Accent colour" className="flex flex-wrap items-center gap-2.5 py-1">
              {accentChoices.map((key) => {
                const name = key === "auto" ? "Match theme" : key[0].toUpperCase() + key.slice(1);
                return (
                  <label key={key} className="relative cursor-pointer" title={name}>
                    <input
                      type="radio" name="accent" className="peer absolute inset-0 size-full cursor-pointer scroll-mt-20 opacity-0" value={key} aria-label={name}
                      checked={accent === key} onChange={() => change({ accent: key })}
                    />
                    <span
                      className="grid size-6 place-items-center rounded-full text-lime-ink shadow-[inset_0_0_0_1px_rgb(0_0_0/0.08)] peer-checked:ring-2 peer-checked:ring-foreground peer-checked:ring-offset-2 peer-checked:ring-offset-background peer-focus-visible:outline-2 peer-focus-visible:outline-offset-[5px] peer-focus-visible:outline-ring"
                      style={{ background: key === "auto" ? rainbow : accents[key][0] }}
                    >
                      {key === accent && <Check className="size-3.5" strokeWidth={3} />}
                    </span>
                  </label>
                );
              })}
            </div>
          }
        />
        {!classic && (
          <Row
            icon={<IconTile size="sm" className="bg-fill text-muted-foreground"><Sun /></IconTile>}
            title="Background strength"
            className={controlRow}
            trailing={
              <>
                <input
                  type="range" min="0" max="100" step="5" aria-label="Background strength"
                  className="strength h-6 rounded-full w-40 cursor-pointer @lg:w-56"
                  style={{ backgroundSize: `${strength}% 5px, 100% 5px` }}
                  aria-valuetext={strength ? `${strength}%` : "Off"}
                  value={strength} onChange={(e) => change({ strength: Number(e.target.value) })}
                />
                <span className="w-11 text-right type-subhead text-muted-foreground tabular-nums">
                  {strength ? `${strength}%` : "Off"}
                </span>
              </>
            }
          />
        )}
      </Grouped>
    </Page>
  );
}
