import { DATE_LOCALE } from "@/lib/dates";
import { useEffect, useState } from "react";
import {
  AudioLines,
  Bell,
  BellRing,
  Blocks,
  BookOpen,
  CalendarDays,
  Hand,
  Lock,
  Mail,
  MessageSquare,
  Palette,
  Settings,
  Smartphone,
  Smile,
  Sparkles,
  SquarePen,
  Users,
} from "lucide-react";

import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from "@/components/ui/command";
import type { Section } from "@/features/shell/top-bar";
import { mod } from "@/lib/platform";
import { useConversations } from "@/lib/queries";

/** Spotlight-like search over conversations, plus quick jumps. */
export function ConversationPalette({
  open,
  onOpenChange,
  onOpenConversation,
  onNewConversation,
  onSection,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOpenConversation: (id: string) => void;
  onNewConversation: () => void;
  onSection: (s: Section) => void;
}) {
  const conversations = useConversations().data ?? [];
  const [query, setQuery] = useState("");
  useEffect(() => {
    if (!open) setQuery("");
  }, [open]);
  const run = (fn: () => void) => () => {
    onOpenChange(false);
    fn();
  };
  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Search"
      description="Find a conversation or jump somewhere"
      showCloseButton={false}
      className="top-[18%] translate-y-0 gap-0 rounded-[20px] sm:max-w-[600px]"
      filter={matches}
    >
      <CommandInput placeholder="Search, or jump to a page" value={query} onValueChange={setQuery} />
      <CommandList className="max-h-[440px]">
        <CommandEmpty>No conversations found.</CommandEmpty>
        {conversations.length > 0 && (
          <CommandGroup heading={query.trim() ? "Conversations" : "Recent"}>
            {conversations.map((c) => (
              <CommandItem
                key={c.id}
                value={`${c.title}\n${c.id}`}
                onSelect={run(() => onOpenConversation(c.id))}
              >
                <MessageSquare />
                <span className="truncate">{c.title}</span>
                <CommandShortcut>{relativeTime(c.updated_at)}</CommandShortcut>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        <CommandGroup heading="Go to">
          <CommandItem value="New chat" onSelect={run(onNewConversation)}>
            <SquarePen /> New chat
            <CommandShortcut>{mod}N</CommandShortcut>
          </CommandItem>
          <CommandItem value="Calendar" keywords={["events", "agenda", "week"]} onSelect={run(() => onSection("calendar"))}>
            <CalendarDays /> Calendar
            <CommandShortcut>{mod}2</CommandShortcut>
          </CommandItem>
          <CommandItem value="Mail" keywords={["email", "inbox"]} onSelect={run(() => onSection("mail"))}>
            <Mail /> Mail
            <CommandShortcut>{mod}3</CommandShortcut>
          </CommandItem>
          <CommandItem value="People" keywords={["contacts"]} onSelect={run(() => onSection("people"))}>
            <Users /> People
            <CommandShortcut>{mod}4</CommandShortcut>
          </CommandItem>
          <CommandItem value="Reminders and routines" keywords={["routines", "alarm", "schedule"]} onSelect={run(() => onSection("calendar"))}>
            <Bell /> Reminders and routines
          </CommandItem>
        </CommandGroup>
        <CommandGroup heading="Settings">
          <CommandItem value="General" keywords={["shortcuts", "background", "welcome", "updates", "new version"]} onSelect={run(() => onSection("general"))}>
            <Settings /> General
            <CommandShortcut>{mod},</CommandShortcut>
          </CommandItem>
          <CommandItem value="Appearance"
            keywords={["themes", "colours", "colors", "light", "dark", "mode", "background", "wallpaper", "accent"]}
            onSelect={run(() => onSection("appearance"))}
          >
            <Palette /> Appearance
          </CommandItem>
          <CommandItem value="Personality"
            keywords={["name", "instructions", "custom", "tone", "voice", "style", "soul", "language"]}
            onSelect={run(() => onSection("personality"))}
          >
            <Smile /> Personality
          </CommandItem>
          <CommandItem value="Connections" keywords={["telegram", "signal", "matrix", "element", "google", "icloud", "apps"]} onSelect={run(() => onSection("connections"))}>
            <Blocks /> Connections
          </CommandItem>
          <CommandItem value="Email"
            keywords={["mail", "sorting", "signature", "undo send", "jev"]}
            onSelect={run(() => onSection("email"))}
          >
            <Mail /> Email
          </CommandItem>
          <CommandItem value="Models" onSelect={run(() => onSection("models"))}>
            <Sparkles /> Models
          </CommandItem>
          <CommandItem value="Voice"
            keywords={["talk", "microphone", "dictation", "speak", "read aloud", "voice messages", "listen"]}
            onSelect={run(() => onSection("voice"))}
          >
            <AudioLines /> Voice
          </CommandItem>
          <CommandItem value="Memory" onSelect={run(() => onSection("memory"))}>
            <BookOpen /> Memory
          </CommandItem>
          <CommandItem value="Reminders & notifications" keywords={["alerts", "telegram", "signal", "matrix"]} onSelect={run(() => onSection("notifications"))}>
            <BellRing /> Reminders &amp; notifications
          </CommandItem>
          <CommandItem value="Permissions"
            keywords={["approval", "approve", "automatic", "authorization", "send"]}
            onSelect={run(() => onSection("permissions"))}
          >
            <Hand /> Permissions
          </CommandItem>
          <CommandItem value="Privacy" onSelect={run(() => onSection("privacy"))}>
            <Lock /> Privacy
          </CommandItem>
          <CommandItem value="Phone" keywords={["iphone", "mobile", "pair", "qr", "relay"]} onSelect={run(() => onSection("phone"))}>
            <Smartphone /> Phone
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}

/**
 * Whether an entry answers what was typed, the plain way: every typed word is part of
 * the entry's name, or starts one of its other words ("inbox" finds Mail). Not letters
 * in order anywhere, which made "lis" find Personality and Permissions. Names rank first.
 */
function matches(value: string, search: string, keywords?: string[]) {
  // A conversation's value is its title, then its id on a second line to tell it apart.
  const name = value.split("\n")[0].toLowerCase();
  const others = (keywords ?? []).flatMap((k) => k.toLowerCase().split(/\s+/));
  // A hidden keyword counts only from four letters typed: shorter, the match would look
  // random ("lis" finding Voice through "listen").
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.every((w) => name.includes(w))) return 1;
  return words.every((w) => name.includes(w) || others.some((o) => o === w || (w.length >= 4 && o.startsWith(w)))) ? 0.5 : 0;
}

function relativeTime(ms: number) {
  const diff = Date.now() - ms;
  const min = Math.round(diff / 60_000);
  if (min < 1) return "Just now";
  if (min < 60) return `${min} min ago`;
  const h = Math.round(min / 60);
  if (h < 24) return h === 1 ? "An hour ago" : `${h} hours ago`;
  const d = Math.round(h / 24);
  if (d === 1) return "Yesterday";
  if (d < 7) return new Date(ms).toLocaleDateString(DATE_LOCALE, { weekday: "long" });
  return new Date(ms).toLocaleDateString(DATE_LOCALE, { month: "short", day: "numeric" });
}
