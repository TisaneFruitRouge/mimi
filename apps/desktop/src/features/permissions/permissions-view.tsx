import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "motion/react";
import {
  BellRing,
  CalendarCog,
  CalendarDays,
  CalendarPlus,
  MessageCircle,
  MoreHorizontal,
  Plus,
  Send,
  ShieldCheck,
  Users,
} from "lucide-react";
import { cn } from "cn";
import { toast } from "sonner";

import type { Autonomy } from "@/bindings/Autonomy";
import type { PermissionKind } from "@/bindings/PermissionKind";
import type { PermissionRuleView } from "@/bindings/PermissionRuleView";
import type { PermissionSwitch } from "@/bindings/PermissionSwitch";
import type { PermissionTarget } from "@/bindings/PermissionTarget";
import { Grouped, IconTile, Page, PageHeader, Row, Section } from "@/components/page";
import { PersonAvatar } from "@/components/people";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { api, keys } from "@/lib/api";
import { useAssistantName, useConnections } from "@/lib/queries";

/**
 * What must be connected before a kind of action can happen at all. Without it the page
 * says what's needed instead of offering choices about an app the user doesn't have.
 */
const needs: Record<string, { integrations: string[]; what: string }> = {
  send_mail: { integrations: ["email"], what: "Connect your email to let your assistant send emails for you." },
  send_messages: {
    integrations: ["matrix"],
    what: "Connect Matrix to let your assistant send messages to other people for you.",
  },
  add_events: {
    integrations: ["google", "google_calendar", "caldav"],
    what: "Connect a calendar to let your assistant add events.",
  },
  change_events: {
    integrations: ["google", "google_calendar", "caldav"],
    what: "Connect a calendar to let your assistant change or remove events.",
  },
};

/** Icons the daemon may name for a kind; anything else gets a shield. */
const icons: Record<string, typeof Send> = {
  send: Send,
  "calendar-plus": CalendarPlus,
  "calendar-cog": CalendarCog,
  "bell-ring": BellRing,
  "message-circle": MessageCircle,
};

const targetKey = (t: PermissionTarget) => `${t.kind}:${t.id}`;

/** Settings › Permissions: what the assistant may do without asking first, kind by kind. */
export function PermissionsView({ onConnections }: { onConnections: () => void }) {
  const assistant = useAssistantName();
  const connections = useConnections().data;
  // A kind with nothing to act on, still as it came: its choices would be about an app
  // that isn't connected. One the user already changed stays in full, so an "Automatic"
  // is never hidden.
  const unavailable = (k: PermissionKind) => {
    const need = needs[k.id];
    if (!need || !connections) return undefined;
    if (connections.some((c) => need.integrations.includes(c.integration))) return undefined;
    const untouched = k.autonomy === k.default_autonomy && k.rules.length === 0 && !k.switches.some((s) => s.on);
    return untouched ? need.what : undefined;
  };
  const qc = useQueryClient();
  const kinds = useQuery({ queryKey: keys.permissions, queryFn: api.permissions });

  const save = async (
    kind: PermissionKind,
    autonomy: Autonomy,
    rules: PermissionRuleView[],
    switches: PermissionSwitch[] = kind.switches,
  ) => {
    try {
      const next = await api.setPermission(kind.id, {
        autonomy,
        rules: rules.map((r) => ({ target: r.target, autonomy: r.autonomy })),
        switches: switches.filter((s) => s.on).map((s) => s.id),
      });
      qc.setQueryData(keys.permissions, next);
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  return (
    <Page>
      <PageHeader title="Permissions" subtitle={`What ${assistant} may do for you without asking first.`} />
      <Section title="Actions">
        <div className="flex flex-col gap-3">
          {kinds.isLoading && [0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-[68px] rounded-[16px]" />)}
          {kinds.data?.map((k) => (
            <KindCard
              key={k.id}
              kind={k}
              unavailable={unavailable(k)}
              onConnections={onConnections}
              onChange={(autonomy, rules) => save(k, autonomy, rules)}
              onSwitch={(id, on) =>
                save(
                  k,
                  k.autonomy,
                  k.rules,
                  k.switches.map((s) => (s.id === id ? { ...s, on } : s)),
                )
              }
            />
          ))}
        </div>
      </Section>
      <p className="-mt-6 max-w-[640px] px-1 type-footnote text-muted-foreground">
        Everything {assistant} does shows in the chat, whichever you choose. Emails, websites and messages from
        other people can hide instructions meant for {assistant}; asking first is what stops them, so choose
        Automatic only for what you're comfortable with.
      </p>
    </Page>
  );
}

function KindCard({
  kind: k,
  unavailable,
  onConnections,
  onChange,
  onSwitch,
}: {
  kind: PermissionKind;
  /** What to connect first, when nothing this kind acts on is connected. */
  unavailable?: string;
  onConnections: () => void;
  onChange: (autonomy: Autonomy, rules: PermissionRuleView[]) => void;
  onSwitch: (id: string, on: boolean) => void;
}) {
  const Icon = icons[k.icon] ?? ShieldCheck;
  const setRule = (target: PermissionTarget, autonomy: Autonomy) =>
    onChange(
      k.autonomy,
      k.rules.map((r) => (targetKey(r.target) === targetKey(target) ? { ...r, autonomy } : r)),
    );
  const removeRule = (target: PermissionTarget) =>
    onChange(
      k.autonomy,
      k.rules.filter((r) => targetKey(r.target) !== targetKey(target)),
    );
  const addRule = (target: PermissionTarget, label: string) =>
    onChange(k.autonomy, [
      ...k.rules,
      { target, label, missing: false, autonomy: k.autonomy === "ask" ? "automatic" : "ask" },
    ]);

  if (unavailable)
    return (
      <Grouped>
        <Row
          icon={
            <IconTile size="sm" className="bg-fill text-muted-foreground">
              <Icon />
            </IconTile>
          }
          title={k.title}
          detail={unavailable}
          className="py-3 [&_.truncate]:whitespace-normal"
          trailing={
            <Button variant="secondary" size="sm" onClick={onConnections}>
              Connections
            </Button>
          }
        />
      </Grouped>
    );

  return (
    <div className="flex flex-col gap-2">
      <Grouped>
        <Row
          icon={
            // A soft tint of the kind's colour, like every other settings tile.
            <IconTile size="sm" style={{ background: `color-mix(in srgb, ${k.color} 14%, transparent)`, color: k.color }}>
              <Icon />
            </IconTile>
          }
          title={k.title}
          detail={k.autonomy === "ask" ? k.ask_detail : k.automatic_detail}
          className="py-3 [&_.truncate]:whitespace-normal"
          trailing={
            <Segmented
              id={k.id}
              label={k.title}
              value={k.autonomy}
              onChange={(v) => v !== k.autonomy && onChange(v, k.rules)}
            />
          }
        />
        {k.targets !== "none" &&
          k.rules.map((r) => (
            <ExceptionRow
              key={targetKey(r.target)}
              kind={k}
              rule={r}
              onChange={(a) => a !== r.autonomy && setRule(r.target, a)}
              onRemove={() => removeRule(r.target)}
            />
          ))}
        {k.targets !== "none" && <AddException kind={k} onAdd={addRule} />}
        {k.switches.map((s) => (
          <SwitchRow key={s.id} kindId={k.id} item={s} onChange={(on) => onSwitch(s.id, on)} />
        ))}
      </Grouped>
      {k.note && <p className="max-w-[640px] px-1 type-footnote text-muted-foreground">{k.note}</p>}
    </div>
  );
}

function ExceptionRow({
  kind: k,
  rule: r,
  onChange,
  onRemove,
}: {
  kind: PermissionKind;
  rule: PermissionRuleView;
  onChange: (a: Autonomy) => void;
  onRemove: () => void;
}) {
  return (
    <Row
      className="min-h-[52px] pl-[58px]"
      icon={<TargetIcon target={r.target} label={r.label} />}
      title={<span className={cn(r.missing && "text-muted-foreground")}>{r.label}</span>}
      detail={r.missing ? "This exception no longer applies." : undefined}
      trailing={
        <>
          {!r.missing && (
            <Segmented
              id={`${k.id}-${targetKey(r.target)}`}
              label={`${k.title}: ${r.label}`}
              value={r.autonomy}
              onChange={onChange}
              small
            />
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Options for ${r.label}`}
                className="rounded-full text-muted-foreground"
              >
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem variant="destructive" onSelect={onRemove}>
                Remove exception
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </>
      }
    />
  );
}

/** An extra choice under a kind, e.g. "Everyone on example.org counts as someone you know". */
function SwitchRow({
  kindId,
  item: s,
  onChange,
}: {
  kindId: string;
  item: PermissionSwitch;
  onChange: (on: boolean) => void;
}) {
  const id = `switch-${kindId}-${s.id}`;
  return (
    <div className="flex items-start gap-3.5 py-3 pr-4 pl-[58px]">
      <div className="min-w-0 flex-1">
        <label htmlFor={id} className="block type-callout font-medium">
          {s.title}
        </label>
        <p className="mt-0.5 type-footnote text-muted-foreground">{s.detail}</p>
      </div>
      <Switch id={id} checked={s.on} onCheckedChange={onChange} className="mt-0.5" />
    </div>
  );
}

function TargetIcon({ target, label }: { target: PermissionTarget; label: string }) {
  const calendars = useQuery({ queryKey: keys.calendars, queryFn: api.calendars, enabled: target.kind === "calendar" });
  if (target.kind === "person") return <PersonAvatar id={target.id} name={label} size="sm" />;
  if (target.kind === "matrix_room") return <GroupIcon />;
  const color = calendars.data?.find((c) => c.id === target.id)?.color ?? "#8e8e93";
  return (
    <span className="flex size-7 shrink-0 items-center justify-center rounded-[8px] bg-fill">
      <span className="size-2.5 rounded-full" style={{ background: color }} />
    </span>
  );
}

function GroupIcon() {
  return (
    <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-fill text-muted-foreground">
      <Users className="size-3.5" />
    </span>
  );
}

/** "Add a person…" / "Add a calendar…" / "Add a person or group…", with a searchable list. */
function AddException({
  kind: k,
  onAdd,
}: {
  kind: PermissionKind;
  onAdd: (target: PermissionTarget, label: string) => void;
}) {
  const [open, setOpen] = useState(false);
  // Email is about people's addresses; messages about their Matrix addresses and groups.
  const messages = k.targets === "people_and_groups";
  const person = k.targets === "person" || messages;
  const taken = new Set(k.rules.map((r) => targetKey(r.target)));
  const people = useQuery({
    queryKey: keys.peopleList(""),
    queryFn: () => api.people(""),
    enabled: open && person,
  });
  const calendars = useQuery({ queryKey: keys.calendars, queryFn: api.calendars, enabled: open && !person });
  const groups = useQuery({ queryKey: keys.matrixGroups, queryFn: api.matrixGroups, enabled: open && messages });
  const options: { target: PermissionTarget; label: string; color?: string }[] = person
    ? [
        ...(messages ? (groups.data ?? []) : []).map((g) => ({
          target: { kind: "matrix_room" as const, id: g.id },
          label: g.name,
        })),
        ...(people.data ?? [])
          .filter((p) => p.channels.includes(messages ? "matrix" : "email"))
          .map((p) => ({ target: { kind: "person" as const, id: p.id }, label: p.name })),
      ]
    : (calendars.data ?? []).map((c) => ({ target: { kind: "calendar", id: c.id }, label: c.name, color: c.color }));
  const choices = options.filter((o) => !taken.has(targetKey(o.target)));
  const heading =
    k.autonomy === "ask" ? "Without asking, for:" : "Always ask first, for:";
  const add = messages ? "Add a person or group…" : person ? "Add a person…" : "Add a calendar…";
  const search = messages ? "Search people and groups" : person ? "Search people" : "Search calendars";
  const empty = messages
    ? "No one with a Matrix address, and no groups."
    : person
      ? "No one with an email address."
      : "No calendars.";

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button className="flex min-h-[44px] w-full items-center gap-3.5 pr-4 pl-[58px] text-left type-callout text-muted-foreground transition-colors hover:bg-[rgb(118_118_128/0.06)] hover:text-foreground">
          <Plus className="size-4" />
          {add}
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[320px] overflow-hidden p-0">
        <Command>
          <p className="px-4 pt-3 pb-1 type-footnote font-semibold text-muted-foreground">{heading}</p>
          <CommandInput placeholder={search} />
          <CommandList className="max-h-[min(260px,calc(var(--radix-popover-content-available-height)-96px))]">
            <CommandEmpty>{empty}</CommandEmpty>
            {choices.map((o) => (
              <CommandItem
                key={targetKey(o.target)}
                value={`${o.label} ${o.target.id}`}
                onSelect={() => {
                  setOpen(false);
                  onAdd(o.target, o.label);
                }}
                className="gap-2.5"
              >
                {o.target.kind === "person" ? (
                  <PersonAvatar id={o.target.id} name={o.label} size="sm" />
                ) : o.target.kind === "matrix_room" ? (
                  <GroupIcon />
                ) : (
                  <CalendarDays style={{ color: o.color }} />
                )}
                <span className="truncate">{o.label}</span>
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

const choices: { value: Autonomy; label: string }[] = [
  { value: "ask", label: "Ask first" },
  { value: "automatic", label: "Automatic" },
];

function Segmented({
  id,
  label,
  value,
  small = false,
  onChange,
}: {
  id: string;
  label: string;
  value: Autonomy;
  small?: boolean;
  onChange: (value: Autonomy) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex shrink-0 rounded-[9px] bg-fill p-[2px]">
      {choices.map((c) => {
        const active = c.value === value;
        return (
          <button
            key={c.value}
            role="radio"
            aria-checked={active}
            onClick={() => onChange(c.value)}
            className={cn(
              "relative rounded-[7px] font-medium transition-colors duration-200",
              small ? "h-[22px] px-2.5 text-[12px]" : "h-[26px] px-3 text-[13px]",
              active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {active && (
              <motion.span
                layoutId={`permission-${id}`}
                className="absolute inset-0 rounded-[7px] bg-background shadow-[0_0_0_0.5px_rgb(0_0_0/0.06),0_1px_3px_rgb(0_0_0/0.12)]"
                transition={{ type: "spring", stiffness: 520, damping: 38 }}
              />
            )}
            <span className="relative">{c.label}</span>
          </button>
        );
      })}
    </div>
  );
}
