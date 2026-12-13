import { useState } from "react";
import { Check, ChevronLeft, ChevronRight, Expand, Monitor, Moon, Palette, RotateCcw, Sun } from "lucide-react";

import { isTauri } from "@/lib/transport";
import { Grouped, IconTile, Page, PageHeader, Row, Section } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useAppearance } from "./appearance";
import { Wallpaper } from "./wallpaper";
import { accents, defaults, themes, type Accent, type Theme } from "./themes";

const themeChoices = Object.keys(themes) as Theme[];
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
      <Section title="Theme" className="-mt-2" action={<ThemePreview />}>
        <div role="radiogroup" aria-label="Theme" className="grid grid-cols-2 gap-x-4 gap-y-3 @min-[560px]:grid-cols-4">
          {themeChoices.map((id) => {
            const item = themes[id];
            const palette = item[scheme];
            return (
              <label key={id} className="group relative cursor-pointer text-center">
                <input
                  type="radio" name="theme" className="peer absolute inset-0 size-full cursor-pointer scroll-mt-20 opacity-0" value={id}
                  checked={id === theme} onChange={() => change({ theme: id })}
                />
                <span
                  className="pointer-events-none relative grid aspect-[1.92] max-h-[118px] place-items-center overflow-hidden rounded-xl shadow-card transition-shadow group-hover:shadow-raised peer-checked:ring-2 peer-checked:ring-foreground peer-checked:ring-offset-2 peer-checked:ring-offset-canvas peer-focus-visible:outline-2 peer-focus-visible:outline-offset-[5px] peer-focus-visible:outline-ring"
                  style={{ background: palette.canvas, color: palette.ink }}
                >
                  {id === "classic" ? (
                    <span aria-hidden className="type-large-title tracking-tight">Aa</span>
                  ) : (
                    <Wallpaper theme={id} scheme={scheme} preview />
                  )}
                  {id === theme && (
                    <span className="absolute right-2 bottom-2 grid size-5 place-items-center rounded-full bg-background text-foreground shadow-card">
                      <Check className="size-3.5" strokeWidth={3} />
                    </span>
                  )}
                </span>
                <span className="mt-2 block type-subhead text-muted-foreground peer-checked:font-semibold peer-checked:text-foreground">
                  {item.name}
                </span>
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
            trailing={<Strength value={strength} onChange={(strength) => change({ strength })} />}
          />
        )}
      </Grouped>
    </Page>
  );
}

function Strength({ value, onChange, disabled }: { value: number; onChange: (value: number) => void; disabled?: boolean }) {
  const label = value ? `${value}%` : "Off";
  return (
    <>
      <input
        type="range" min="0" max="100" step="5" aria-label="Background strength"
        disabled={disabled}
        className="strength h-6 w-40 cursor-pointer rounded-full disabled:cursor-default @lg:w-56"
        style={{ backgroundSize: `${value}% 5px, 100% 5px` }}
        aria-valuetext={label}
        value={value} onChange={(e) => onChange(Number(e.target.value))}
      />
      <span className="w-11 text-right type-subhead text-muted-foreground tabular-nums">{label}</span>
    </>
  );
}

// Browse at window size without writing a preference until the viewer chooses it.
function ThemePreview() {
  const { settings, scheme, change } = useAppearance();
  const [theme, setTheme] = useState(settings.theme);
  const [strength, setStrength] = useState(settings.strength);
  const item = themes[theme];
  const classic = theme === "classic";
  function move(step: number) {
    const next = (themeChoices.indexOf(theme) + step + themeChoices.length) % themeChoices.length;
    setTheme(themeChoices[next]);
  }

  return (
    <Dialog onOpenChange={(open) => {
      if (open) {
        setTheme(settings.theme);
        setStrength(settings.strength);
      }
    }}>
      <DialogTrigger asChild>
        <Button size="sm" variant="ghost"><Expand /> Preview</Button>
      </DialogTrigger>
      <DialogContent
        aria-describedby={undefined}
        showCloseButton={false}
        className="h-dvh max-h-none max-w-none place-items-end justify-items-center overflow-hidden rounded-none p-4 sm:max-w-none"
        style={{ background: item[scheme].canvas }}
        onKeyDown={(e) => {
          if (e.target instanceof HTMLInputElement) return;
          if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
            e.preventDefault();
            move(e.key === "ArrowLeft" ? -1 : 1);
          }
        }}
      >
        <div className="absolute inset-0" style={{ opacity: strength / 100 }}>
          <Wallpaper theme={theme} scheme={scheme} />
        </div>
        <div className="relative flex flex-wrap items-center justify-center gap-1 rounded-[18px] bg-background p-2 shadow-float">
          <DialogClose asChild><Button variant="ghost" size="sm">Cancel</Button></DialogClose>
          <Button variant="ghost" size="icon-sm" aria-label="Previous theme" onClick={() => move(-1)}><ChevronLeft /></Button>
          <DialogTitle className="w-20 text-center type-callout font-semibold" aria-live="polite">{item.name}</DialogTitle>
          <Button variant="ghost" size="icon-sm" aria-label="Next theme" onClick={() => move(1)}><ChevronRight /></Button>
          <div className="mx-3 flex items-center gap-2 has-disabled:opacity-50">
            <Sun className="size-4 text-muted-foreground" />
            <Strength value={classic ? 0 : strength} disabled={classic} onChange={setStrength} />
          </div>
          <DialogClose asChild>
            <Button size="sm" onClick={() => change({ theme, strength })}>Use theme</Button>
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}
