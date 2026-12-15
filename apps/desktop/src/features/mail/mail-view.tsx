import { DATE_LOCALE } from "@/lib/dates";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Archive,
  AtSign,
  BadgeAlert,
  Check,
  ChevronDown,
  ChevronRight,
  CircleAlert,
  Clock,
  Copy,
  ExternalLink,
  FilePen,
  FolderPlus,
  Forward,
  Inbox,
  Keyboard,
  Layers,
  Link,
  Loader2,
  Mail,
  MailOpen,
  MoreHorizontal,
  Paperclip,
  RefreshCw,
  Reply,
  ReplyAll,
  Search,
  Send,
  ShieldAlert,
  Sparkles,
  SquarePen,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { cn } from "cn";
import { toast } from "sonner";

import type { MailBatchAction } from "@/bindings/MailBatchAction";
import type { MailBox } from "@/bindings/MailBox";
import type { MailDraft } from "@/bindings/MailDraft";
import type { MailDraftInfo } from "@/bindings/MailDraftInfo";
import type { MailFolder } from "@/bindings/MailFolder";
import type { MailMessage } from "@/bindings/MailMessage";
import type { MailOverview } from "@/bindings/MailOverview";
import type { MailThread } from "@/bindings/MailThread";
import type { MailThreadDetail } from "@/bindings/MailThreadDetail";
import { PersonAvatar } from "@/components/people";
import { LocalityBadge } from "@/components/locality-badge";
import { IconTile, Pill } from "@/components/page";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { ConnectDialog } from "@/features/connections/connect-dialogs";
import { DraftEditor, SendButton, useSendDraft } from "@/features/mail/draft-editor";
import { replaceText, withoutSignature } from "@/features/mail/signature";
import { useSignature } from "@/features/mail/use-signature";
import {
  continueDraft,
  DraftList,
  DraftSavedNote,
  DraftsNavItem,
  NoDraftOpen,
  useDraftAutosave,
  useDraftReplies,
  useMailDrafts,
  withDraftId,
} from "@/features/mail/drafts";
import {
  ScheduledList,
  ScheduledNavItem,
  ScheduledReader,
  useDraftHome,
  useMailRequests,
  useScheduledCount,
} from "@/features/mail/send-later";
import { FlagStar, RowFlag, useFlagThread } from "@/features/mail/flag";
import { FolderGlyph, iconOf } from "@/features/mail/folder-looks";
import { AddToFolder, FolderChips, FolderHeader, FolderList } from "@/features/mail/folders";
import { OlderMail } from "@/features/mail/older-mail";
import { clock, listDate } from "@/features/reminders/time";
import { MessageHeader } from "@/features/mail/message-header";
import { type FrameContext, MailModeSwitch, MessageBody } from "@/features/mail/message-body";
import { UnsubscribeButton } from "@/features/mail/unsubscribe";
import {
  type Bulk,
  BulkMenuItems,
  clickChoice,
  DeleteConversations,
  RowCheck,
  rowChosen,
  SelectionSummary,
  tickChoice,
  useBulkMail,
  useShownThreads,
} from "@/features/mail/selection";
import { LIST_SELECTOR, ShortcutsSheet, useMailShortcuts } from "@/features/mail/shortcuts";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { copyText, quoteDraft, selectedText } from "@/components/app-context-menu";
import type { Section } from "@/features/shell/top-bar";
import { api, keys, type MailScope } from "@/lib/api";
import { type Draft, mentionDraft } from "@/lib/draft";
import { useAssistantName, useConnections } from "@/lib/queries";
import { useScrollEdge } from "@/lib/scroll-edge";
import { openAttachment, openExternal } from "@/lib/transport";

// --- Views ---------------------------------------------------------------------------

const views: { id: MailBox; label: string; icon: typeof Inbox; sorted: boolean }[] = [
  { id: "needs_reply", label: "Needs a reply", icon: Reply, sorted: true },
  { id: "important", label: "Important", icon: BadgeAlert, sorted: true },
  { id: "other", label: "Everything else", icon: Layers, sorted: true },
  { id: "inbox", label: "Inbox", icon: Inbox, sorted: false },
  { id: "flagged", label: "Flagged", icon: Star, sorted: false },
  { id: "sent", label: "Sent", icon: Send, sorted: false },
  { id: "archive", label: "Archive", icon: Archive, sorted: false },
];
const viewOf = (id: MailBox) => views.find((v) => v.id === id)!;

const empty: Record<MailBox, string> = {
  needs_reply: "Nothing is waiting for your answer.",
  important: "Nothing important right now.",
  other: "No newsletters or notifications.",
  inbox: "Your inbox is empty.",
  flagged: "Nothing is flagged. Flag a conversation with its star to keep it here.",
  sent: "Nothing sent in the last 90 days.",
  archive: "Nothing archived in the last 90 days.",
};

// The last view, per viewer. Only a convenience: everything works without it.
const VIEW_KEY = "mimi.mail.view";
function storedView(): MailBox | null {
  try {
    const v = localStorage.getItem(VIEW_KEY);
    return views.some((x) => x.id === v) ? (v as MailBox) : null;
  } catch {
    return null;
  }
}
function storeView(v: MailBox) {
  try {
    localStorage.setItem(VIEW_KEY, v);
  } catch {
    // Not important.
  }
}

// The open smart folder, per viewer.
const FOLDER_KEY = "mimi.mail.folder";
function storedFolder(): number | null {
  try {
    const v = Number(localStorage.getItem(FOLDER_KEY));
    return Number.isInteger(v) && v > 0 ? v : null;
  } catch {
    return null;
  }
}
function storeFolder(id: number | null) {
  try {
    if (id === null) localStorage.removeItem(FOLDER_KEY);
    else localStorage.setItem(FOLDER_KEY, String(id));
  } catch {
    // Not important.
  }
}

// A conversation another panel asked to show (e.g. "Recent emails" on a person's page).
let pendingThread: number | null = null;
// The panel while it's showing, so a request (a click on a new-mail notification) reaches it.
let openMailThread: ((id: number) => void) | null = null;
/** Opens a conversation the next time the Mail panel shows, or now if it's showing. */
export function showMailThread(id: number) {
  if (openMailThread) openMailThread(id);
  else pendingThread = id;
}

// Which account or address the panel shows, per viewer (like the view).
const SCOPE_KEY = "mimi.mail.scope";
function storedScope(): MailScope {
  try {
    const v = JSON.parse(localStorage.getItem(SCOPE_KEY) ?? "{}");
    return {
      account: typeof v.account === "string" ? v.account : undefined,
      address: typeof v.address === "string" ? v.address : undefined,
    };
  } catch {
    return {};
  }
}
function storeScope(s: MailScope) {
  try {
    localStorage.setItem(SCOPE_KEY, JSON.stringify(s));
  } catch {
    // Not important.
  }
}
const sameScope = (a: MailScope, b: MailScope) => (a.account ?? null) === (b.account ?? null) && (a.address ?? null) === (b.address ?? null);

interface ScopeRow {
  key: string;
  label: string;
  scope: MailScope;
  unread: number | null;
  nested: boolean;
  account: boolean;
}

/**
 * "Received on" choices: each account when there are several, and each address mail
 * arrived at when an account has more than one (aliases, catch-all, +tags). Empty when
 * there's only one address in all: nothing to split.
 */
function scopeRows(o: MailOverview): ScopeRow[] {
  const rows: ScopeRow[] = [];
  const several = o.accounts.length > 1;
  for (const a of o.accounts) {
    if (several)
      rows.push({
        key: a.connection_id,
        label: a.email,
        scope: { account: a.connection_id },
        unread: null,
        nested: false,
        account: true,
      });
    if (a.addresses.length > 1)
      for (const x of a.addresses)
        rows.push({
          key: `${a.connection_id}:${x.email}`,
          label: x.email,
          scope: { address: x.email },
          unread: x.unread,
          nested: several,
          account: false,
        });
  }
  return rows;
}

/** Whether conversations should say which address they arrived at. */
const manyAddresses = (o: MailOverview) => o.accounts.reduce((n, a) => n + a.addresses.length, 0) > 1;

/** The accounts' own addresses: mail to these needs no tag in the list, only aliases do. */
const mainAddresses = (o: MailOverview) => new Set(o.accounts.map((a) => a.email.toLowerCase()));

// --- Formatting ----------------------------------------------------------------------

function longDate(ms: number) {
  const d = new Date(ms);
  const date = d.toLocaleDateString(DATE_LOCALE, {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: d.getFullYear() === new Date().getFullYear() ? undefined : "numeric",
  });
  return `${date} at ${clock(ms)}`;
}

const nameOf = (a: { name: string | null; email: string }) => a.name || a.email.split("@")[0];

/** A subject as a # tag: one line, as the daemon's suggestions label it. */
function mailLabel(subject: string) {
  const s = subject.split(/\s+/).filter(Boolean).join(" ") || "(no subject)";
  return s.length > 60 ? `${s.slice(0, 60)}…` : s;
}

/** Who a row is with. In Sent every row names who it went to, whoever wrote last. */
function who(t: MailThread, sent = false) {
  const names = t.participants.map(nameOf);
  if (names.length === 0) return "Just you";
  const shown = names.slice(0, 2).join(", ");
  const text = names.length > 2 ? `${shown} +${names.length - 2}` : shown;
  return t.last_from_me || sent ? `To ${text}` : text;
}

/** What an empty list says, in the list and (as a headline) beside it. */
function emptyText(view: MailBox, folder: MailFolder | null, query: string) {
  if (query.trim()) return `Nothing matches “${query}”.`;
  if (folder) return folder.to_check > 0 ? "Filing your mail…" : "Nothing in this folder yet.";
  return empty[view];
}

// --- The panel -----------------------------------------------------------------------

/**
 * The Mail panel: views sorted for the user (needs a reply, important, everything
 * else) and the usual mailboxes, the conversations in the chosen one, and the chosen
 * conversation with Summarize, Draft reply, Reply and Archive. Sending is always the
 * user's own click on a message they can read in full.
 */
export function MailView({
  onSection,
  onAsk,
  onOpenPerson,
}: {
  onSection: (s: Section) => void;
  onAsk: (draft: Draft) => void;
  onOpenPerson: (id: string) => void;
}) {
  const [scopeState, setScopeState] = useState<MailScope>(storedScope);
  const overview = useQuery({
    queryKey: keys.mailOverview(scopeState),
    queryFn: () => api.mailOverview(scopeState),
    placeholderData: keepPreviousData,
  });
  const o = overview.data;
  // A remembered account or address that's gone (disconnected) means all mail.
  const rows = o ? scopeRows(o) : [];
  const scope: MailScope = rows.some((r) => sameScope(r.scope, scopeState)) ? scopeState : {};
  const setScope = (next: MailScope) => {
    setScopeState(next);
    storeScope(next);
    setSelected(null);
    setChosen([]);
  };
  const [view, setViewState] = useState<MailBox | null>(storedView);
  const [folderId, setFolderState] = useState<number | null>(storedFolder);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<number | null>(() => {
    const id = pendingThread;
    pendingThread = null;
    return id;
  });
  useEffect(() => {
    // A notification's click: show that conversation, whatever view or choice was on.
    openMailThread = (id) => {
      setScheduled(false);
      setDraftsView(false);
      setChosen([]);
      setSelected(id);
    };
    return () => {
      openMailThread = null;
    };
  }, []);
  // A message being written: always with its saved draft's id (`drafts.tsx`).
  const [composing, setComposingState] = useState<MailDraft | null>(null);
  const setComposing = (d: MailDraft | null) => setComposingState(withDraftId(d));
  // The Scheduled view (mail waiting to be sent), and the email open in it.
  const [scheduled, setScheduled] = useState(false);
  const [outgoing, setOutgoing] = useState<string | null>(null);
  // The Drafts view, and the draft open in it (a reply opens in its conversation).
  const [draftsView, setDraftsView] = useState(false);
  const [openDraft, setOpenDraft] = useState<string | null>(null);
  // A draft taken back with Undo whose editor is gone, or "Open" on a toast.
  useMailRequests((r) => {
    if ("compose" in r) {
      setSelected(null);
      setComposing(r.compose);
    } else {
      setComposing(null);
      setChosen([]);
      setDraftsView(false);
      setScheduled(true);
      setOutgoing(r.scheduled);
    }
  });
  // Conversations chosen together (⌘/Ctrl-click, Shift-click, X, ⌘/Ctrl A): see
  // `selection.tsx`. Empty unless several are, or X started a choice.
  const [chosenState, setChosen] = useState<number[]>([]);
  // The last conversation ticked by its circle: where Shift-clicking a circle starts.
  const lastTick = useRef<number | null>(null);
  // Conversations being deleted: gone from the list at once (the server's move to the
  // Trash follows), back if it fails. Kept apart from the query cache, so a refresh that
  // lands meanwhile can't bring them back for a moment.
  const [removing, setRemoving] = useState<ReadonlySet<number>>(() => new Set());
  // Reply or Forward chosen from a conversation's menu in the list, done once it opens.
  const [pendingAction, setPendingAction] = useState<{ id: number; action: ThreadAction } | null>(null);
  const [connecting, setConnecting] = useState(false);

  // First visit: what needs an answer, if anything does; else the inbox.
  const current: MailBox = view ?? (o && o.sorting && o.needs_reply > 0 ? "needs_reply" : "inbox");
  const setView = (v: MailBox) => {
    setViewState(v);
    storeView(v);
    setFolder(null);
    setQuery("");
    setChosen([]);
  };
  const setFolder = (id: number | null) => {
    setFolderState(id);
    storeFolder(id);
    setQuery("");
    setScheduled(false);
    setDraftsView(false);
    setChosen([]);
    // The open conversation belongs to the list that's leaving (as when the account or
    // address changes): what can be done to it depends on where it is.
    setSelected(null);
  };
  // A remembered folder that was deleted means the usual views.
  const folder = o?.folders.find((f) => f.id === folderId) ?? null;

  // Choosing several and acting on them, and the keyboard (`selection.tsx`, `shortcuts.tsx`).
  const shown = useShownThreads(current, query, scope, folder?.id ?? null, removing, !!o && o.accounts.length > 0);
  const searching = query.trim().length > 0;
  // Starting a search leaves the open conversation: the results are another list. One
  // opened from the results stays while the search changes, and once it's cleared.
  const search = (q: string) => {
    if (!searching && q.trim()) {
      setSelected(null);
      setChosen([]);
    }
    setQuery(q);
  };
  const chosen = chosenState.filter((id) => shown.some((t) => t.id === id));
  // Several chosen, or one ticked by its circle with nothing open (X on the open one
  // keeps it open).
  const many = chosen.length > 1 || (chosen.length === 1 && selected === null);
  // What "Delete…" is asking about, wherever it was chosen (a menu, the reader, a key):
  // one dialog, one way of deleting.
  const [deleting, setDeleting] = useState<{ ids: number[]; subject: string | null } | null>(null);
  const askDelete = (ids: number[], subject: string | null = null) => ids.length > 0 && setDeleting({ ids, subject });
  const [showKeys, setShowKeys] = useState(false);
  const hide = useCallback((ids: number[]) => setRemoving((s) => new Set([...s, ...ids])), []);
  const show = useCallback(
    (ids: number[]) =>
      setRemoving((s) => {
        const next = new Set(s);
        for (const id of ids) next.delete(id);
        return next;
      }),
    [],
  );
  const runBulk = useBulkMail({ hide, show, folders: o?.folders ?? [] });
  const flag = useFlagThread();
  const qc = useQueryClient();
  const shortcuts = useMailShortcuts();
  shortcuts.current = null;
  // New messages, replies and forwards start with the user's signature.
  const { sign } = useSignature();

  if (overview.isLoading) {
    return (
      <div className="flex h-full items-center justify-center pt-[60px]">
        <Loader2 className="size-5 animate-spin text-faint" />
      </div>
    );
  }
  if (!o || o.accounts.length === 0) {
    return (
      <>
        <NoAccount onConnect={() => setConnecting(true)} onSettings={() => onSection("connections")} />
        <ConnectDialog kind={connecting ? "email" : null} onClose={() => setConnecting(false)} />
      </>
    );
  }

  const compose = () => {
    setSelected(null);
    setOpenDraft(null);
    setComposing(
      sign({
        connection_id: null,
        from: null,
        to: [],
        cc: [],
        bcc: [],
        subject: "",
        body: "",
        reply_to: null,
        forward_of: null,
        attachments: [],
      }),
    );
  };

  // A saved draft: a reply opens in its conversation (the reader loads it), a new message
  // in a compose.
  const openSaved = (info: MailDraftInfo) => {
    setOpenDraft(info.id);
    if (info.reply_to !== null) {
      setComposing(null);
      setSelected(info.reply_to);
      return;
    }
    continueDraft(info).then(
      (d) => {
        setSelected(null);
        setComposing(d);
      },
      (e) => toast.error((e as Error).message),
    );
  };

  const focusRow = (id: number) =>
    requestAnimationFrame(() => document.querySelector<HTMLElement>(`${LIST_SELECTOR} [data-id="${id}"]`)?.focus());
  const openThread = (id: number) => {
    setComposing(null);
    setSelected(id);
    focusRow(id);
  };
  const choose = (id: number, e: React.MouseEvent | null) => {
    const next = clickChoice(
      shown.map((t) => t.id),
      chosen,
      composing ? null : selected,
      id,
      e,
    );
    setChosen(next.chosen);
    setComposing(null);
    setSelected(next.open);
  };
  // A row's circle: chooses it without opening it, and the reader shows what's chosen.
  const tick = (id: number, e: React.MouseEvent) => {
    const ids = shown.map((t) => t.id);
    setChosen(tickChoice(ids, chosen, lastTick.current, id, e.shiftKey));
    lastTick.current = id;
    setComposing(null);
    setSelected(null);
  };
  // What an action applies to: the chosen conversations, else the one open.
  const targets = many ? chosen : selected !== null && !composing ? [selected] : [];
  const targetThreads = shown.filter((t) => targets.includes(t.id));
  const canArchive = query.trim().length > 0 || folder !== null || current !== "archive";
  const act = (action: MailBatchAction, ids: number[] = targets) => {
    if (ids.length === 0) return;
    if (action.kind === "archive" || action.kind === "delete") {
      if (many) {
        setChosen([]);
        setSelected(null);
      } else if (selected !== null && ids.includes(selected)) {
        // The next conversation takes its place, as in mail apps (none when the open one
        // isn't from this list: an older one found by search, or opened from elsewhere).
        const i = shown.findIndex((t) => t.id === selected);
        const next =
          i === -1
            ? undefined
            : (shown.slice(i + 1).find((t) => !ids.includes(t.id)) ??
              shown
                .slice(0, i)
                .reverse()
                .find((t) => !ids.includes(t.id)));
        if (next) openThread(next.id);
        else setSelected(null);
      }
    }
    void runBulk(ids, action);
  };
  const toggleRead = () => {
    // The open conversation may not be in the list (opened from someone's page).
    const open = selected !== null ? qc.getQueryData<MailThreadDetail>(keys.mailThread(selected))?.thread : undefined;
    const threads = targetThreads.length > 0 ? targetThreads : open && !many ? [open] : [];
    if (threads.length > 0) act({ kind: "read", read: threads.some((t) => t.unread) });
  };
  const bulk: Bulk | null = many
    ? {
        ids: chosen,
        threads: targetThreads,
        run: (action) => act(action),
        askDelete: () => askDelete(chosen),
        clear: () => setChosen([]),
        canArchive,
        total: shown.length,
        chooseAll: () => setChosen(shown.map((t) => t.id)),
      }
    : null;
  const move = (by: number) => {
    if (shown.length === 0) return;
    const i = shown.findIndex((t) => t.id === selected);
    const next = i === -1 ? (by > 0 ? 0 : shown.length - 1) : Math.min(shown.length - 1, Math.max(0, i + by));
    openThread(shown[next].id);
  };
  shortcuts.current = {
    // The Scheduled and Drafts views have no conversations to act on: only ? works
    // there, as while writing.
    writing: composing !== null || scheduled || draftsView,
    arrows: selected === null || many,
    next: () => move(1),
    previous: () => move(-1),
    open: () => {
      setChosen([]);
      if (selected === null && shown[0]) openThread(shown[0].id);
    },
    back: () => {
      if (chosenState.length > 0) setChosen([]);
      else setSelected(null);
    },
    reply: () => !many && selected !== null && setPendingAction({ id: selected, action: "reply" }),
    replyAll: () => !many && selected !== null && setPendingAction({ id: selected, action: "reply_all" }),
    forward: () => !many && selected !== null && setPendingAction({ id: selected, action: "forward" }),
    compose,
    archive: () => canArchive && act({ kind: "archive" }),
    remove: () => askDelete(targets),
    toggleRead,
    toggleFlag: () => {
      if (many) act({ kind: "flag", flagged: targetThreads.some((t) => !t.flagged) });
      else if (selected !== null && !composing) void flag(selected);
    },
    search: () => {
      const field = document.querySelector<HTMLInputElement>('input[aria-label="Search mail"]');
      field?.focus();
      field?.select();
    },
    choose: () => {
      if (selected === null || composing) return;
      setChosen(chosen.includes(selected) ? chosen.filter((x) => x !== selected) : [...chosen, selected]);
    },
    chooseAll: () => {
      if (shown.length > 1) setChosen(shown.map((t) => t.id));
      else if (shown[0]) openThread(shown[0].id);
    },
    help: () => setShowKeys(true),
  };

  const showScheduled = () => {
    setComposing(null);
    setChosen([]);
    setDraftsView(false);
    setScheduled(true);
  };
  const showDrafts = () => {
    setComposing(null);
    setSelected(null);
    setChosen([]);
    setScheduled(false);
    setOpenDraft(null);
    setDraftsView(true);
  };
  // The middle column's title: in a narrow window, where the mailboxes column is hidden,
  // it's also the way to every view, so each list (Drafts and Scheduled too) has it.
  const columnTitle = (label: string) => (
    <ColumnTitle
      label={label}
      current={
        draftsView ? "drafts" : scheduled ? "scheduled" : searching ? null : folder ? folder.id : current
      }
      scope={scope}
      overview={o}
      rows={rows}
      onView={setView}
      onFolder={setFolder}
      onDrafts={showDrafts}
      onScheduled={showScheduled}
      onScope={setScope}
      onCompose={compose}
    />
  );

  return (
    <div className="flex h-full">
      <Mailboxes
        overview={o}
        // Search results come from everywhere: no mailbox is the current one meanwhile.
        view={folder || scheduled || draftsView || searching ? null : current}
        onView={setView}
        scheduled={scheduled}
        onScheduled={showScheduled}
        drafts={draftsView}
        onDrafts={showDrafts}
        folder={scheduled || draftsView || searching ? null : (folder?.id ?? null)}
        onFolder={setFolder}
        scope={scope}
        onScope={setScope}
        onCompose={compose}
        onSettings={onSection}
        onShortcuts={() => setShowKeys(true)}
      />
      {draftsView ? (
        <DraftList selected={openDraft} onOpen={openSaved} title={columnTitle("Drafts")} />
      ) : scheduled ? (
        <ScheduledList
          title={columnTitle("Scheduled")}
          selected={outgoing}
          onSelect={(id) => {
            setComposing(null);
            setOutgoing(id);
          }}
        />
      ) : (
      <ThreadList
        view={current}
        title={columnTitle}
        folder={folder}
        overview={o}
        onLeaveFolder={() => setFolder(null)}
        scope={scope}
        onScope={setScope}
        rows={rows}
        showAddress={manyAddresses(o) && !scope.address}
        mainAddresses={mainAddresses(o)}
        query={query}
        onQuery={search}
        selected={composing ? null : selected}
        onSelect={(id) => {
          setComposing(null);
          setSelected(id);
        }}
        onAction={(id, action) => {
          setComposing(null);
          setSelected(id);
          setPendingAction({ id, action });
        }}
        removing={removing}
        onAct={(id, action) => act(action, [id])}
        onAskDelete={(t) => askDelete([t.id], t.subject)}
        canArchive={canArchive}
        chosen={chosen}
        onChoose={choose}
        onTick={tick}
        bulk={bulk}
      />
      )}
      <div className="h-full min-w-0 flex-1">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={
              composing
                ? `compose:${composing.draft_id}`
                : scheduled
                  ? `scheduled:${outgoing}`
                  : many
                    ? "chosen"
                    : (selected ?? (draftsView ? "drafts" : "none"))
            }
            className="h-full"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ type: "spring", stiffness: 420, damping: 36, mass: 0.8 }}
          >
            {composing ? (
              <Compose
                key={composing.draft_id}
                draft={composing}
                saved={openDraft !== null}
                onChange={setComposing}
                onClose={() => {
                  setComposing(null);
                  setOpenDraft(null);
                }}
              />
            ) : scheduled ? (
              <ScheduledReader id={outgoing} onGone={() => setOutgoing(null)} onEdit={setComposing} />
            ) : bulk ? (
              <SelectionSummary bulk={bulk} folders={o.folders} folder={folder} />
            ) : selected !== null ? (
              <Reader
                id={selected}
                overview={o}
                showAddress={manyAddresses(o)}
                mainAddresses={mainAddresses(o)}
                onGone={() => setSelected(null)}
                onArchive={canArchive ? () => act({ kind: "archive" }, [selected]) : null}
                onToggleRead={toggleRead}
                onAskDelete={() => askDelete([selected])}
                onAsk={onAsk}
                onOpenPerson={onOpenPerson}
                onForward={(draft) => {
                  setSelected(null);
                  setComposing(sign(draft));
                }}
                action={pendingAction?.id === selected ? pendingAction.action : null}
                onActionTaken={() => setPendingAction(null)}
                openDraft={draftsView ? openDraft : null}
              />
            ) : draftsView ? (
              <NoDraftOpen />
            ) : (
              <NothingOpen
                view={current}
                folder={folder}
                query={query}
                // Only once the list is known to be empty, not while it loads.
                empty={
                  shown.length === 0 &&
                  qc.getQueryState(
                    keys.mailThreads(searching ? null : current, query, scope, searching ? null : (folder?.id ?? null)),
                  )?.status === "success"
                }
                onShortcuts={() => setShowKeys(true)}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </div>
      <DeleteConversations
        ids={deleting?.ids ?? null}
        subject={
          deleting?.ids.length === 1
            ? (deleting.subject ??
              shown.find((t) => t.id === deleting.ids[0])?.subject ??
              qc.getQueryData<MailThreadDetail>(keys.mailThread(deleting.ids[0]))?.thread.subject ??
              null)
            : null
        }
        onDelete={(ids) => act({ kind: "delete" }, ids)}
        onCancel={() => setDeleting(null)}
      />
      <ShortcutsSheet open={showKeys} onClose={() => setShowKeys(false)} />
    </div>
  );
}

function NoAccount({ onConnect, onSettings }: { onConnect: () => void; onSettings: () => void }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 px-6 pt-[60px] text-center">
      <IconTile size="lg" className="bg-mail-soft text-mail">
        <Mail />
      </IconTile>
      <h1 className="type-title">Your email, sorted</h1>
      <p className="max-w-[420px] type-body text-muted-foreground">
        Connect your email and your assistant sorts what needs a reply from the rest, sums up long
        threads and drafts answers. It all happens on this computer, and nothing is sent without
        your OK.
      </p>
      <div className="mt-2 flex gap-2">
        <Button variant="secondary" onClick={onSettings}>
          Open Connections
        </Button>
        <Button onClick={onConnect}>Connect email</Button>
      </div>
    </div>
  );
}

// --- Left: views and mailboxes -------------------------------------------------------

function Mailboxes({
  overview: o,
  view,
  onView,
  scheduled,
  onScheduled,
  drafts,
  onDrafts,
  folder,
  onFolder,
  scope,
  onScope,
  onCompose,
  onSettings,
  onShortcuts,
}: {
  overview: MailOverview;
  view: MailBox | null;
  onView: (v: MailBox) => void;
  scheduled: boolean;
  onScheduled: () => void;
  drafts: boolean;
  onDrafts: () => void;
  folder: number | null;
  onFolder: (id: number) => void;
  scope: MailScope;
  onScope: (s: MailScope) => void;
  onCompose: () => void;
  onSettings: (s: Section) => void;
  onShortcuts: () => void;
}) {
  const rows = scopeRows(o);
  const [refreshing, setRefreshing] = useState(false);
  const count: Partial<Record<MailBox, number>> = {
    needs_reply: o.needs_reply,
    important: o.important,
    inbox: o.unread,
  };
  const refresh = async () => {
    setRefreshing(true);
    try {
      await api.refreshMail();
    } catch (e) {
      toast.error((e as Error).message);
    }
    // The check runs in the background; new mail arrives as it's found.
    setTimeout(() => setRefreshing(false), 1200);
  };
  const item = (v: (typeof views)[number]) => {
    const active = v.id === view;
    const n = count[v.id] ?? 0;
    return (
      <button
        key={v.id}
        onClick={() => onView(v.id)}
        aria-current={active ? "page" : undefined}
        className={cn(
          "flex h-9 items-center gap-2.5 rounded-[8px] px-2.5 text-left type-callout transition-colors",
          active ? "bg-fill font-medium" : "text-foreground/85 hover:bg-[rgb(118_118_128/0.07)]",
        )}
      >
        <v.icon className={cn("size-4 shrink-0", active ? "text-foreground" : "text-muted-foreground")} />
        <span className="min-w-0 flex-1 truncate">{v.label}</span>
        {n > 0 && <span className="type-footnote font-medium text-muted-foreground tabular-nums">{n}</span>}
      </button>
    );
  };
  return (
    <aside className="hidden h-full w-[224px] shrink-0 flex-col gap-4 overflow-y-auto bg-sidebar px-3 pt-[72px] pb-5 shadow-[inset_-0.5px_0_var(--separator)] lg:flex">
      <div className="flex items-center justify-between gap-2 px-1.5">
        <h1 className="type-title">Mail</h1>
        <div className="flex gap-0.5">
          <IconButton label="Check for new mail" onClick={refresh} disabled={refreshing}>
            <RefreshCw className={refreshing ? "animate-spin" : ""} />
          </IconButton>
          <IconButton label="New message" onClick={onCompose}>
            <SquarePen />
          </IconButton>
        </div>
      </div>
      {o.sorting && (
        <nav aria-label="Sorted for you" className="flex flex-col gap-0.5">
          <span className="px-2.5 pb-1 section-label">Sorted for you</span>
          {views.filter((v) => v.sorted).map(item)}
        </nav>
      )}
      <nav aria-label="Mailboxes" className="flex flex-col gap-0.5">
        <span className="px-2.5 pb-1 section-label">Mailboxes</span>
        {views.filter((v) => !v.sorted).map(item)}
        <DraftsNavItem active={drafts} onClick={onDrafts} />
        <ScheduledNavItem active={scheduled} onClick={onScheduled} />
      </nav>
      <FolderList overview={o} current={folder} onOpen={onFolder} />
      {rows.length > 0 && (
        <nav aria-label="Received on" className="flex flex-col gap-0.5">
          <span className="px-2.5 pb-1 section-label">Received on</span>
          <ScopeButton
            label={o.accounts.length > 1 ? "All accounts" : "All addresses"}
            icon={Layers}
            active={!scope.account && !scope.address}
            onClick={() => onScope({})}
          />
          {rows.map((r) => (
            <ScopeButton
              key={r.key}
              label={r.label}
              icon={r.account ? Mail : AtSign}
              count={r.unread}
              nested={r.nested}
              active={sameScope(r.scope, scope)}
              onClick={() => onScope(r.scope)}
            />
          ))}
        </nav>
      )}
      <div className="mt-auto flex flex-col gap-2 px-2.5 type-footnote text-faint">
        {o.sorting ? (
          o.sorter_locality && (
            <span className="flex flex-wrap items-center gap-1.5">
              {o.sorter === "jev" ? "Sorted by Jev" : "Sorted by your model"}{" "}
              <LocalityBadge locality={o.sorter_locality} />
            </span>
          )
        ) : (
          <button onClick={() => onSettings("email")} className="text-left hover:text-foreground">
            Sorting is off. Turn it on in Settings › Email.
          </button>
        )}
        {rows.length === 0 &&
          o.accounts.map((a) => (
            <span key={a.connection_id} className="truncate">
              {a.email}
            </span>
          ))}
        <button onClick={onShortcuts} className="flex items-center gap-1.5 text-left hover:text-foreground">
          <Keyboard className="size-3.5" /> Keyboard shortcuts
        </button>
      </div>
    </aside>
  );
}

function ScopeButton({
  label,
  icon: Icon,
  count,
  nested,
  active,
  onClick,
}: {
  label: string;
  icon: typeof Inbox;
  count?: number | null;
  nested?: boolean;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      aria-current={active ? "true" : undefined}
      title={label}
      className={cn(
        "flex h-9 items-center gap-2.5 rounded-[8px] px-2.5 text-left type-callout transition-colors",
        nested && "pl-7",
        active ? "bg-fill font-medium" : "text-foreground/85 hover:bg-[rgb(118_118_128/0.07)]",
      )}
    >
      <Icon className={cn("size-4 shrink-0", active ? "text-foreground" : "text-muted-foreground")} />
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {!!count && <span className="type-footnote font-medium text-muted-foreground tabular-nums">{count}</span>}
    </button>
  );
}

function IconButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={label}
          className="rounded-full text-muted-foreground"
          onClick={onClick}
          disabled={disabled}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

// --- Middle: the conversations -------------------------------------------------------

/**
 * The middle column's title, as tall as the mailboxes column's title row so the three
 * titles line up. Below the width where the mailboxes column shows, it opens a menu of
 * every view, folder and address, and "New message" sits beside it.
 */
function ColumnTitle({
  label,
  current,
  scope,
  overview,
  rows,
  onView,
  onFolder,
  onDrafts,
  onScheduled,
  onScope,
  onCompose,
}: {
  label: string;
  /** The list on show: a view, a folder's id, or none of them (search results). */
  current: MailBox | "drafts" | "scheduled" | number | null;
  scope: MailScope;
  overview: MailOverview;
  rows: ScopeRow[];
  onView: (v: MailBox) => void;
  onFolder: (id: number) => void;
  onDrafts: () => void;
  onScheduled: () => void;
  onScope: (s: MailScope) => void;
  onCompose: () => void;
}) {
  // The same counts as the mailboxes column, and a tick on the list that's open.
  const count: Record<string, number> = {
    needs_reply: overview.needs_reply,
    important: overview.important,
    inbox: overview.unread,
    drafts: useMailDrafts().data?.length ?? 0,
    scheduled: useScheduledCount(),
  };
  const end = (active: boolean, n?: number | null) => (
    <span className="ml-auto flex items-center gap-2 pl-3">
      {!!n && <span className="type-footnote font-medium text-muted-foreground tabular-nums">{n}</span>}
      {/* Always as wide as the tick, so the counts stay in one column. */}
      <span className="flex size-4 items-center justify-center">
        {active && <Check className="text-foreground" aria-label="Showing" />}
      </span>
    </span>
  );
  return (
    <div className="flex h-8 items-center justify-between gap-2">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button className="-mx-1 flex min-w-0 items-center gap-1 rounded-[8px] px-1 type-title outline-none focus-visible:ring-2 focus-visible:ring-ring/45 lg:pointer-events-none">
            <span className="truncate">{label}</span>
            <ChevronDown className="size-4 shrink-0 text-faint lg:hidden" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="min-w-[220px]">
          {views.map((v) => (
            <Fragment key={v.id}>
              {/* The same groups as the sidebar: sorted for you, then the mailboxes. */}
              {v.id === "inbox" && <DropdownMenuSeparator />}
              <DropdownMenuItem onSelect={() => onView(v.id)}>
                <v.icon /> {v.label}
                {end(v.id === current, count[v.id])}
              </DropdownMenuItem>
            </Fragment>
          ))}
          <DropdownMenuItem onSelect={onDrafts}>
            <FilePen /> Drafts
            {end(current === "drafts", count.drafts)}
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={onScheduled}>
            <Clock /> Scheduled
            {end(current === "scheduled", count.scheduled)}
          </DropdownMenuItem>
          {overview.folders.length > 0 && <DropdownMenuSeparator />}
          {overview.folders.map((f) => (
            <DropdownMenuItem key={f.id} onSelect={() => onFolder(f.id)}>
              <FolderGlyph icon={f.icon} color={f.color} /> <span className="truncate">{f.name}</span>
              {end(f.id === current)}
            </DropdownMenuItem>
          ))}
          {rows.length > 0 && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => onScope({})}>
                <Layers /> {overview.accounts.length > 1 ? "All accounts" : "All addresses"}
                {end(!scope.account && !scope.address)}
              </DropdownMenuItem>
              {rows.map((r) => (
                <DropdownMenuItem key={r.key} onSelect={() => onScope(r.scope)}>
                  {r.account ? <Mail /> : <AtSign />} <span className="truncate">{r.label}</span>
                  {end(sameScope(r.scope, scope), r.unread)}
                </DropdownMenuItem>
              ))}
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <span className="lg:hidden">
        <IconButton label="New message" onClick={onCompose}>
          <SquarePen />
        </IconButton>
      </span>
    </div>
  );
}

function ThreadList({
  view,
  title,
  folder,
  overview,
  onLeaveFolder,
  onAction,
  removing,
  onAct,
  onAskDelete,
  canArchive,
  scope,
  onScope,
  rows,
  showAddress,
  mainAddresses,
  query,
  onQuery,
  selected,
  onSelect,
  chosen,
  onChoose,
  onTick,
  bulk,
}: {
  view: MailBox;
  /** The column's title (`ColumnTitle`), given what this list shows. */
  title: (label: string) => React.ReactNode;
  folder: MailFolder | null;
  overview: MailOverview;
  onLeaveFolder: () => void;
  onAction: (id: number, action: ThreadAction) => void;
  removing: ReadonlySet<number>;
  /** Archive, or mark as read or unread, from a row's menu: the panel does it, as the keys do. */
  onAct: (id: number, action: MailBatchAction) => void;
  /** "Delete…" in a row's menu: the panel asks, then deletes. */
  onAskDelete: (t: MailThread) => void;
  /** Archiving means something in this view (not in the Archive itself). */
  canArchive: boolean;
  scope: MailScope;
  onScope: (s: MailScope) => void;
  rows: ScopeRow[];
  showAddress: boolean;
  mainAddresses: Set<string>;
  query: string;
  onQuery: (q: string) => void;
  selected: number | null;
  onSelect: (id: number) => void;
  /** Conversations chosen together; see `selection.tsx`. */
  chosen: number[];
  /** A click on a row (`null`: "Open" in its menu): ⌘/Ctrl- and Shift-click choose several. */
  onChoose: (id: number, e: React.MouseEvent | null) => void;
  /** A click on a row's circle: chooses it without opening it (Shift: a range). */
  onTick: (id: number, e: React.MouseEvent) => void;
  /** What can be done to the chosen ones, while several are. */
  bulk: Bulk | null;
}) {
  const searching = query.trim().length > 0;
  // A search looks through everything, not only the current view.
  const threads = useQuery({
    queryKey: keys.mailThreads(searching ? null : view, query, scope, searching ? null : (folder?.id ?? null)),
    queryFn: () => api.mailThreads(searching ? null : view, query, scope, searching ? null : (folder?.id ?? null)),
    placeholderData: keepPreviousData,
  });
  const scopeLabel = rows.find((r) => sameScope(r.scope, scope))?.label;
  const connections = useConnections().data ?? [];
  const accounts = connections.filter((c) => c.integration === "email");
  const problem = accounts.find((c) => c.status === "error");
  const checking = accounts.some((c) => c.detail.startsWith("Checking"));
  const list = (threads.data ?? []).filter((t) => !removing.has(t.id));
  const drafted = useDraftReplies();
  const box = useRef<HTMLDivElement>(null);

  const select = (id: number) => {
    onSelect(id);
    requestAnimationFrame(() => box.current?.querySelector<HTMLElement>(`[data-id="${id}"]`)?.focus());
  };
  const step = (by: number) => {
    if (list.length === 0) return;
    const i = list.findIndex((t) => t.id === selected);
    const next = i === -1 ? (by > 0 ? 0 : list.length - 1) : Math.min(list.length - 1, Math.max(0, i + by));
    select(list[next].id);
  };
  const current = viewOf(view);

  return (
    <div className="flex h-full w-[320px] shrink-0 flex-col bg-background/45 pt-[72px] shadow-[inset_-0.5px_0_var(--separator)] xl:w-[360px]">
      <div className="mb-2.5 shrink-0 px-4">{title(searching ? "Search" : (folder?.name ?? current.label))}</div>
      {folder && !searching && <FolderHeader folder={folder} overview={overview} onDeleted={onLeaveFolder} />}
      {scopeLabel && !searching && (
        <div className="-mt-2 flex items-center gap-1.5 px-4 pb-3 type-subhead text-muted-foreground">
          <span className="min-w-0 truncate">Received on {scopeLabel}</span>
          <button
            onClick={() => onScope({})}
            aria-label="Show all mail"
            className="shrink-0 rounded-full p-0.5 text-faint hover:bg-fill hover:text-foreground"
          >
            <X className="size-3.5" />
          </button>
        </div>
      )}
      <div className="px-3 pb-2">
        <label className="flex h-9 items-center gap-2 rounded-[10px] bg-fill px-3 focus-within:bg-background focus-within:ring-[3px] ring-ring/30">
          <Search className="size-4 shrink-0 text-faint" />
          <input
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            onKeyDown={(e) => {
              if ((e.key === "ArrowDown" || e.key === "Enter") && list[0]) {
                e.preventDefault();
                select(list[0].id);
              } else if (e.key === "Escape") onQuery("");
            }}
            placeholder="Search all mail"
            aria-label="Search mail"
            spellCheck={false}
            autoComplete="off"
            className="min-w-0 flex-1 bg-transparent type-callout outline-none placeholder:text-faint"
          />
          {searching && (
            <button onClick={() => onQuery("")} aria-label="Clear search" className="text-faint hover:text-foreground">
              <X className="size-3.5" />
            </button>
          )}
        </label>
      </div>
      {problem && (
        <div className="mx-3 mb-2 flex gap-2 rounded-[10px] bg-destructive/10 px-3 py-2 type-subhead text-destructive">
          <CircleAlert className="mt-0.5 size-4 shrink-0" />
          <span>
            {problem.name}: {problem.detail}
          </span>
        </div>
      )}
      <div
        ref={box}
        role="listbox"
        aria-label="Conversations"
        aria-multiselectable
        // Rows fade out under the search field instead of being cut through.
        className="flex min-h-0 flex-1 flex-col gap-px overflow-y-auto px-2 pb-4 [mask-image:linear-gradient(to_bottom,transparent,black_10px)]"
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            step(e.key === "ArrowDown" ? 1 : -1);
          }
        }}
      >
        {threads.isLoading &&
          [0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="flex flex-col gap-1.5 px-3 py-3">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3.5 w-52" />
              <Skeleton className="h-3.5 w-60" />
            </div>
          ))}
        {!threads.isLoading && list.length === 0 && (
          <div className="flex flex-col items-center gap-2 px-6 pt-16 text-center type-callout text-muted-foreground">
            {checking ? (
              <>
                <Loader2 className="size-5 animate-spin text-faint" />
                Fetching your mail…
              </>
            ) : (
              emptyText(view, folder, query)
            )}
          </div>
        )}
        {list.map((t) => (
          <ThreadMenu
            key={t.id}
            thread={t}
            folder={folder}
            folders={overview.folders}
            onOpen={() => onChoose(t.id, null)}
            onAction={(action) => onAction(t.id, action)}
            onAct={(action) => onAct(t.id, action)}
            canArchive={canArchive}
            onDelete={() => onAskDelete(t)}
            bulk={bulk && chosen.includes(t.id) ? <BulkMenuItems bulk={bulk} folders={overview.folders} folder={folder} /> : null}
            check={
              <RowCheck
                checked={chosen.includes(t.id)}
                selecting={chosen.length > 0}
                onTick={(e) => onTick(t.id, e)}
                className="absolute top-[14px] left-3"
              />
            }
          >
            <ThreadRow
              thread={t}
              active={rowChosen(t.id, chosen, selected)}
              focusable={t.id === selected || (selected === null && t === list[0])}
              showCategory={searching || view === "inbox"}
              sent={!searching && !folder && view === "sent"}
              showAddress={showAddress && !!t.received_on && !mainAddresses.has(t.received_on.toLowerCase())}
              draft={drafted.has(t.id)}
              onClick={(e) => onChoose(t.id, e)}
            />
          </ThreadMenu>
        ))}
        {searching && !threads.isLoading && (
          <OlderMail
            key={`${query.trim()}|${scope.account ?? ""}`}
            query={query}
            account={scope.account ?? null}
            shown={new Set(list.map((t) => t.id))}
            renderThread={(t) => (
              <ThreadMenu
                key={t.id}
                thread={t}
                folder={null}
                folders={overview.folders}
                onOpen={() => onSelect(t.id)}
                onAction={(action) => onAction(t.id, action)}
                onAct={(action) => onAct(t.id, action)}
                canArchive
                onDelete={() => onAskDelete(t)}
              >
                <ThreadRow
                  thread={t}
                  active={t.id === selected}
                  focusable={false}
                  showCategory={false}
                  showAddress={showAddress && !!t.received_on && !mainAddresses.has(t.received_on.toLowerCase())}
                  onClick={() => onSelect(t.id)}
                />
              </ThreadMenu>
            )}
          />
        )}
      </div>
    </div>
  );
}

type ThreadAction = "reply" | "reply_all" | "forward";

/** Right-click on a conversation in the list. */
function ThreadMenu({
  thread: t,
  folder,
  folders,
  onOpen,
  onAction,
  onAct,
  canArchive,
  onDelete,
  bulk,
  check,
  children,
}: {
  thread: MailThread;
  folder: MailFolder | null;
  folders: MailFolder[];
  onOpen: () => void;
  onAction: (action: ThreadAction) => void;
  onAct: (action: MailBatchAction) => void;
  canArchive: boolean;
  onDelete: () => void;
  /** While this row is one of several chosen: their menu instead (`selection.tsx`). */
  bulk?: React.ReactNode;
  /** The circle that chooses it (`RowCheck`), over its picture. */
  check?: React.ReactNode;
  children: React.ReactNode;
}) {
  const fail = (e: unknown) => toast.error((e as Error).message);
  const flag = useFlagThread();
  const addable = folders.filter((f) => !t.folders.includes(f.id));
  return (
    <ContextMenu>
      {/* A plain element: the row component doesn't pass the trigger's handlers on. */}
      <ContextMenuTrigger asChild>
        <div className="group/row relative flex shrink-0 flex-col">
          {children}
          {check}
          {/* The row's star, beside it rather than in it: a button can't hold a button. */}
          <RowFlag thread={t} className="absolute top-[49px] left-[18px]" />
        </div>
      </ContextMenuTrigger>
      {bulk && <ContextMenuContent className="w-[230px]">{bulk}</ContextMenuContent>}
      {!bulk && (
      <ContextMenuContent className="w-[220px]">
        <ContextMenuItem onSelect={onOpen}>
          <MailOpen /> Open
        </ContextMenuItem>
        <ContextMenuItem onSelect={() => onAction("reply")}>
          <Reply /> Reply
        </ContextMenuItem>
        <ContextMenuItem onSelect={() => onAction("reply_all")}>
          <ReplyAll /> Reply all
        </ContextMenuItem>
        <ContextMenuItem onSelect={() => onAction("forward")}>
          <Forward /> Forward
        </ContextMenuItem>
        <ContextMenuSeparator />
        <ContextMenuItem onSelect={() => onAct({ kind: "read", read: t.unread })}>
          {t.unread ? <MailOpen /> : <Mail />} {t.unread ? "Mark as read" : "Mark as unread"}
        </ContextMenuItem>
        <ContextMenuItem onSelect={() => void flag(t.id, !t.flagged)}>
          <FlagStar flagged={false} /> {t.flagged ? "Remove flag" : "Flag"}
        </ContextMenuItem>
        {addable.length > 0 && (
          <ContextMenuSub>
            <ContextMenuSubTrigger>
              <FolderPlus /> Add to folder
            </ContextMenuSubTrigger>
            <ContextMenuSubContent>
              {addable.map((f) => (
                <ContextMenuItem
                  key={f.id}
                  onSelect={() =>
                    api
                      .setMailThreadFolder(t.id, f.id, true)
                      .then(() => toast.success(`Added to “${f.name}”`))
                      .catch(fail)
                  }
                >
                  <FolderGlyph icon={f.icon} color={f.color} /> {f.name}
                </ContextMenuItem>
              ))}
            </ContextMenuSubContent>
          </ContextMenuSub>
        )}
        {folder && t.folders.includes(folder.id) && (
          <ContextMenuItem
            onSelect={() =>
              api
                .setMailThreadFolder(t.id, folder.id, false)
                .then(() => toast.success(`Removed from “${folder.name}”`))
                .catch(fail)
            }
          >
            <X /> Remove from “{folder.name}”
          </ContextMenuItem>
        )}
        {canArchive && (
          <ContextMenuItem onSelect={() => onAct({ kind: "archive" })}>
            <Archive /> Archive
          </ContextMenuItem>
        )}
        <ContextMenuSeparator />
        <ContextMenuItem variant="destructive" onSelect={onDelete}>
          <Trash2 /> Delete…
        </ContextMenuItem>
      </ContextMenuContent>
      )}
    </ContextMenu>
  );
}

const categoryPill: Record<string, { label: string; className: string }> = {
  needs_reply: { label: "Reply", className: "bg-cloud-soft text-cloud" },
  important: { label: "Important", className: "bg-network-soft text-network" },
};

function ThreadRow({
  thread: t,
  active,
  focusable,
  showCategory,
  showAddress,
  sent,
  draft,
  onClick,
}: {
  thread: MailThread;
  active: boolean;
  focusable: boolean;
  showCategory: boolean;
  showAddress: boolean;
  /** In the Sent list: rows name who the mail went to. */
  sent?: boolean;
  /** A reply to it is being written (a saved draft). */
  draft?: boolean;
  onClick: (e: React.MouseEvent) => void;
}) {
  const pill = t.suspicious
    ? { label: "Suspicious", className: "bg-destructive/10 text-destructive" }
    : showCategory && t.category
      ? categoryPill[t.category]
      : undefined;
  const person = t.participants[0];
  // Newsletters often repeat the subject as their first heading.
  const body = t.automated && t.subject && t.snippet.startsWith(t.subject + " ")
    ? t.snippet.slice(t.subject.length + 1)
    : t.snippet;
  const preview = t.summary || previewText(body);
  return (
    <button
      data-id={t.id}
      role="option"
      aria-selected={active}
      tabIndex={focusable ? 0 : -1}
      onClick={onClick}
      className={cn(
        "relative flex gap-3 rounded-[14px] p-3 text-left transition-colors outline-none select-none focus-visible:ring-2 focus-visible:ring-ring/45",
        active ? "bg-[rgb(118_118_128/0.14)]" : "hover:bg-[rgb(118_118_128/0.07)]",
      )}
    >
      <span className="relative mt-0.5 flex self-start">
        <PersonAvatar id={person?.email ?? ""} name={person ? nameOf(person) : "You"} />
        {t.unread && <span className="absolute -top-0.5 -left-0.5 size-2.5 rounded-full bg-[#0a84ff] ring-2 ring-background" aria-label="Unread" />}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex items-baseline gap-1.5">
          <bdi className={cn("truncate type-body", t.unread ? "font-bold" : "font-semibold")}>{who(t, sent)}</bdi>
          {t.message_count > 1 && (
            <span className="rounded-full bg-fill px-1.5 type-footnote font-medium text-muted-foreground tabular-nums">
              {t.message_count}
            </span>
          )}
          <span className="ml-auto shrink-0 type-footnote text-faint tabular-nums">{listDate(t.last_at)}</span>
        </span>
        <span className="flex items-center gap-1.5">
          <bdi className={cn("min-w-0 flex-1 truncate type-callout", t.unread ? "font-semibold" : "font-medium")}>
            {t.subject || "(no subject)"}
          </bdi>
          {draft && <Pill className="h-[18px] bg-fill px-2 type-footnote text-muted-foreground">Draft</Pill>}
          {pill && <Pill className={cn("h-[18px] px-2 type-footnote", pill.className)}>{pill.label}</Pill>}
        </span>
        {preview && (
          <span className="line-clamp-2 type-subhead [overflow-wrap:anywhere] text-muted-foreground">
            {t.summary && <Sparkles className="mr-1 inline size-3 -translate-y-px" aria-label="Summary" />}
            <bdi>{preview}</bdi>
          </span>
        )}
        {showAddress && t.received_on && !t.last_from_me && (
          <span title={`Received on ${t.received_on}`} className="mt-1 max-w-full self-start truncate rounded-full bg-fill px-2 type-footnote text-muted-foreground">
            {t.received_on}
          </span>
        )}
      </span>
    </button>
  );
}

function NothingOpen({
  view,
  folder,
  query,
  empty,
  onShortcuts,
}: {
  view: MailBox;
  folder: MailFolder | null;
  query: string;
  /** The list beside it has nothing in it. */
  empty: boolean;
  onShortcuts: () => void;
}) {
  const v = viewOf(view);
  const searching = query.trim().length > 0;
  const Icon = searching ? Search : folder ? iconOf(folder.icon) : v.icon;
  const tile = (
    <IconTile size="lg" className="bg-fill text-muted-foreground">
      <Icon />
    </IconTile>
  );
  // With nothing in the list there is nothing to choose, and the list already says why:
  // only the quiet tile, so the same words aren't on screen twice.
  if (empty) {
    return (
      <div className="flex h-full flex-col items-center justify-center px-6 pt-[60px] opacity-60" aria-hidden>
        {tile}
      </div>
    );
  }
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 px-6 pt-[60px] text-center">
      {tile}
      <p className="type-headline">Choose a conversation</p>
      <p className="max-w-sm type-callout text-muted-foreground">
        Read it here, ask for a summary, or have a reply drafted for you to check and send.
      </p>
      <button onClick={onShortcuts} className="type-footnote text-faint hover:text-foreground">
        Press ? for keyboard shortcuts
      </button>
    </div>
  );
}

// --- Right: one conversation ---------------------------------------------------------

function Reader({
  id,
  overview,
  showAddress,
  mainAddresses,
  onGone,
  onArchive,
  onToggleRead,
  onAskDelete,
  onForward,
  action,
  onActionTaken,
  onAsk,
  onOpenPerson,
  openDraft,
}: {
  id: number;
  overview: MailOverview;
  showAddress: boolean;
  /** The accounts' own addresses: only mail that arrived elsewhere (an alias) says where. */
  mainAddresses: Set<string>;
  onGone: () => void;
  /** Archives it and opens the next one, as E does; `null` where it's archived already. */
  onArchive: (() => void) | null;
  /** Marks it unread, or read again, as U does. */
  onToggleRead: () => void;
  /** "Delete…": the panel asks, then deletes. */
  onAskDelete: () => void;
  onForward: (draft: MailDraft) => void;
  /** Reply or Forward asked for from the list, to start once the conversation is here. */
  action: ThreadAction | null;
  onActionTaken: () => void;
  onAsk: (draft: Draft) => void;
  onOpenPerson: (id: string) => void;
  /** The saved draft to continue in the reply box (from the Drafts view). */
  openDraft?: string | null;
}) {
  const onScroll = useScrollEdge();
  const assistant = useAssistantName();
  const detail = useQuery({ queryKey: keys.mailThread(id), queryFn: () => api.mailThread(id), retry: false });
  const [summary, setSummary] = useState<string | null>(null);
  const [summarizing, setSummarizing] = useState(false);
  const [reply, setReply] = useState<MailDraft | null>(null);
  // A reply starts with the user's signature (not one put back by Undo).
  const { sign } = useSignature();
  const startWith = (r: MailDraft) => setReply(sign(r));
  // Undo send puts a reply back here while this conversation is open.
  useDraftHome(`reply:${id}`, setReply);
  // A reply saved earlier (here, or in another mail app) opens in the reply box. Once:
  // after it's sent or discarded, the list may still name it for a moment.
  const drafts = useMailDrafts().data;
  const draftLoaded = useRef(false);
  // A reply box opened that way doesn't take the keyboard: J and K keep moving.
  const [quietReply, setQuietReply] = useState(false);
  useEffect(() => {
    if (reply) draftLoaded.current = true;
    if (draftLoaded.current || !drafts) return;
    const saved = drafts.find((x) => x.id === openDraft) ?? drafts.find((x) => x.reply_to === id);
    if (!saved) return;
    draftLoaded.current = true;
    continueDraft(saved).then(
      (d) => {
        setQuietReply(true);
        setReply((r) => r ?? d);
      },
      (e) => toast.error((e as Error).message),
    );
  }, [drafts, reply, id, openDraft]);
  const flag = useFlagThread();
  const d = detail.data;

  useEffect(() => {
    if (!d || !action) return;
    // A reply being written is kept (R, A or F pressed outside it).
    if (!reply) {
      if (action === "forward") onForward(forwardOf(d));
      else startWith(action === "reply_all" ? (replyAllTo(d, ownAddresses(overview)) ?? replyTo(d)) : replyTo(d));
    }
    onActionTaken();
    // Once per request: the callbacks change on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d, action]);

  // Opening an unread conversation marks it read, as mail apps do: once, when it opens,
  // so marking it unread again (U) keeps it so.
  const marked = useRef(false);
  useEffect(() => {
    if (d && !marked.current) {
      marked.current = true;
      if (d.thread.unread) api.markMailRead(id, true).catch(() => {});
    }
  }, [d, id]);

  if (detail.isError) {
    return (
      <div className="flex h-full items-center justify-center pt-[60px] type-callout text-muted-foreground">
        This conversation isn't here any more.
      </div>
    );
  }
  if (!d) {
    return (
      <div className="mx-auto flex max-w-[760px] flex-col gap-4 px-6 pt-[74px]">
        <Skeleton className="h-7 w-2/3" />
        <Skeleton className="h-40 w-full rounded-[18px]" />
      </div>
    );
  }

  const t = d.thread;
  const summarize = async () => {
    setSummarizing(true);
    try {
      setSummary((await api.summarizeMail(id)).summary);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSummarizing(false);
    }
  };
  const mine = ownAddresses(overview);
  const startReply = () => startWith(replyTo(d));
  const replyAll = replyAllTo(d, mine);
  // The conversation itself goes along as a # mention, so the assistant reads it.
  const ask = () => onAsk(mentionDraft("mail_thread", String(t.id), mailLabel(t.subject)));
  const openPerson = async (email: string) => {
    try {
      const hit = (await api.people(email))[0];
      if (hit) onOpenPerson(hit.id);
      else toast(`${email} isn't in your contacts.`);
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  return (
    <div className="h-full overflow-y-auto" onScroll={onScroll}>
      <div className="@container mx-auto flex w-full max-w-[800px] flex-col gap-4 px-4 pt-[74px] pb-20 xl:px-7">
        <header className="flex flex-col gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <h1 className="type-title [overflow-wrap:anywhere]">{t.subject || "(no subject)"}</h1>
            {showAddress && t.received_on && !mainAddresses.has(t.received_on.toLowerCase()) && (
              <p className="flex items-center gap-1 type-subhead [overflow-wrap:anywhere] text-muted-foreground">
                <AtSign className="size-3.5" /> Received on {t.received_on}
              </p>
            )}
            <FolderChips thread={t.id} ids={t.folders} folders={overview.folders} />
          </div>
          <div className="flex flex-wrap items-center gap-1">
            <Button
              variant="outline"
              size="sm"
              onClick={startReply}
              disabled={!!reply}
              aria-label="Reply"
              title="Reply"
              className="@max-md:size-8 @max-md:px-0"
            >
              <Reply /> <span className="hidden @md:inline">Reply</span>
            </Button>
            {replyAll && (
              <IconButton label="Reply all" onClick={() => startWith(replyAll)} disabled={!!reply}>
                <ReplyAll />
              </IconButton>
            )}
            <IconButton label="Forward" onClick={() => onForward(forwardOf(d))}>
              <Forward />
            </IconButton>
            <span className="mx-1 hidden h-4 w-px bg-separator @md:block" />
            <Button
              variant="ghost"
              size="sm"
              onClick={summarize}
              disabled={summarizing}
              aria-label="Summarize"
              title="Summarize"
              className="@max-lg:size-8 @max-lg:px-0"
            >
              {summarizing ? <Loader2 className="animate-spin" /> : <Sparkles />}
              <span className="hidden @lg:inline">Summarize</span>
            </Button>
            <UnsubscribeButton thread={t.id} onArchived={onGone} />
            <span className="ml-auto" />
            <MailModeSwitch original={d.messages.some((m) => m.has_html !== false)} />
            {onArchive && (
              <IconButton label="Archive" onClick={onArchive}>
                <Archive />
              </IconButton>
            )}
            <IconButton label={t.flagged ? "Remove flag" : "Flag"} onClick={() => void flag(id, !t.flagged)}>
              <FlagStar flagged={t.flagged} />
            </IconButton>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon-sm" aria-label="More" className="rounded-full text-muted-foreground">
                  <MoreHorizontal />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={onToggleRead}>
                  {t.unread ? <MailOpen /> : <Mail />} {t.unread ? "Mark as read" : "Mark as unread"}
                </DropdownMenuItem>
                <AddToFolder thread={t.id} ids={t.folders} folders={overview.folders} />
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={ask}>
                  <Sparkles /> Ask {assistant} about this
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onSelect={onAskDelete}>
                  <Trash2 /> Delete…
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        {t.suspicious && (
          <div role="note" className="flex gap-3 rounded-[16px] bg-destructive/10 px-4 py-3">
            <ShieldAlert className="mt-0.5 size-4 shrink-0 text-destructive" />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <p className="type-callout font-semibold text-destructive">This email looks suspicious</p>
              <p className="type-subhead text-foreground/80">
                It contains instructions written for AI assistants, a trick used to make them share or
                send your mail. {assistant} won't follow them, and nothing is ever sent without your OK.
                Be careful with any link or request in it.
              </p>
            </div>
          </div>
        )}

        {(summary || t.summary) && (
          <div className="flex gap-3 rounded-[16px] bg-subtle px-4 py-3">
            <Sparkles className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <p className="type-callout whitespace-pre-wrap [overflow-wrap:anywhere]">{summary ?? t.summary}</p>
              {overview.model_locality && (
                <span className="flex items-center gap-2 type-footnote text-faint">
                  Written by your model <LocalityBadge locality={overview.model_locality} className="h-5" />
                </span>
              )}
            </div>
          </div>
        )}

        <Messages
          messages={d.messages}
          mine={mine}
          onPerson={openPerson}
          actions={{
            reply: startReply,
            replyAll: replyAll ? () => startWith(replyAll) : null,
            forward: (m) => onForward(forwardOf(d, m)),
            ask,
            askText: (text) => onAsk(quoteDraft(text)),
          }}
        />

        {reply ? (
          <ReplyBox
            threadId={id}
            draft={reply}
            onChange={setReply}
            onClose={() => {
              setReply(null);
              setQuietReply(false);
            }}
            overview={overview}
            autoFocus={!quietReply || openDraft !== null}
          />
        ) : (
          <button
            onClick={startReply}
            className="surface pressable flex items-center gap-3 px-4 py-3.5 text-left type-callout text-muted-foreground"
          >
            <Reply className="size-4 shrink-0" />
            <span className="truncate">Reply to {t.participants[0] ? nameOf(t.participants[0]) : "this conversation"}…</span>
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * Reply to everyone in the latest message, or `null` when that's just the sender: the
 * sender in To, everyone else (but the user) in Cc.
 */
function replyAllTo(d: MailThreadDetail, mine: Set<string>): MailDraft | null {
  const base = replyTo(d);
  const last = [...d.messages].reverse().find((m) => !m.from_me) ?? d.messages.at(-1);
  if (!last) return null;
  const to = new Set(base.to.map((a) => a.toLowerCase()));
  const cc = [...new Set([...last.to, ...last.cc].map((a) => a.email.toLowerCase()))].filter(
    (a) => !mine.has(a) && !to.has(a),
  );
  return cc.length > 0 ? { ...base, cc } : null;
}

/** A new message forwarding the latest one, quoted, with its attachments along. */
/** The user's own addresses: their accounts' and the aliases mail arrived at. */
function ownAddresses(o: MailOverview) {
  return new Set(o.accounts.flatMap((a) => a.addresses.map((x) => x.email.toLowerCase())));
}

function forwardOf(d: MailThreadDetail, m: MailMessage = d.messages.at(-1)!): MailDraft {
  const who = (a: { name: string | null; email: string }) => (a.name ? `${a.name} <${a.email}>` : a.email);
  const subject = /^(fwd?|tr|wg)\s*:/i.test(d.thread.subject) ? d.thread.subject : `Fwd: ${d.thread.subject}`;
  const header = [
    "---------- Forwarded message ----------",
    `From: ${who(m.from)}`,
    `Date: ${longDate(m.date)}`,
    `Subject: ${d.thread.subject}`,
    m.to.length > 0 ? `To: ${m.to.map(who).join(", ")}` : null,
  ]
    .filter(Boolean)
    .join("\n");
  return {
    connection_id: d.thread.connection_id,
    from: d.thread.received_on,
    to: [],
    cc: [],
    bcc: [],
    subject,
    body: `\n\n${header}\n\n${m.body}`,
    reply_to: null,
    // Files not looked up yet go along too, rather than being left behind.
    forward_of: m.attachments.length > 0 || !m.files_known ? m.id : null,
    attachments: [],
  };
}

function replyTo(d: MailThreadDetail): MailDraft {
  const lastOther = [...d.messages].reverse().find((m) => !m.from_me);
  const to = lastOther ? [lastOther.from.email] : (d.messages.at(-1)?.to.map((a) => a.email) ?? []);
  const subject = /^(re|aw|sv|antw|réf?)\s*:/i.test(d.thread.subject) ? d.thread.subject : `Re: ${d.thread.subject}`;
  // From the address the mail arrived at (an alias, say), as mail apps do.
  return {
    connection_id: d.thread.connection_id,
    from: d.thread.received_on,
    to,
    cc: [],
    bcc: [],
    subject,
    body: "",
    reply_to: d.thread.id,
    forward_of: null,
    attachments: [],
  };
}

/** What a message's right-click menu can do. */
interface MessageActions {
  reply: () => void;
  replyAll: (() => void) | null;
  forward: (m: MailMessage) => void;
  ask: () => void;
  askText: (text: string) => void;
}

/** Keep a long tracking URL from drowning out the rest of a two-line preview. */
function previewText(text: string) {
  return text.replace(/https?:\/\/[^\s<>]{32,}/gi, (url) => {
    try {
      return new URL(url).host + "…";
    } catch {
      return url;
    }
  });
}

/** Only the start of the message, without quoted history or link references. */
function foldedPreview(m: MailMessage) {
  const snippet = m.body
    .split("\n")
    .filter((line) => /[\p{L}\p{N}]/u.test(line) && !/^\s*(>|\[\d+\]:)/.test(line))
    .join(" ")
    .slice(0, 200)
    .replace(/\[([^\]]+)\]\[\d+\]/g, "$1");
  return previewText(snippet) || m.attachments.join(", ");
}

function Messages({
  messages,
  mine,
  onPerson,
  actions,
}: {
  messages: MailMessage[];
  mine: Set<string>;
  onPerson: (email: string) => void;
  actions: MessageActions;
}) {
  // Keep the newest message in reach, even in a conversation with many replies.
  const [history, setHistory] = useState(false);
  const [opened, setOpened] = useState<Set<number>>(() => new Set());
  const hidden = Math.max(0, messages.length - 3);
  const visible = history || hidden < 2 ? messages : messages.slice(-3);
  return (
    <div className="flex flex-col gap-3">
      {hidden >= 2 && (
        <button
          aria-expanded={history}
          onClick={() => setHistory(!history)}
          className="flex items-center gap-1 self-center rounded-lg px-2 py-1 type-subhead font-medium text-muted-foreground hover:bg-fill"
        >
          <ChevronDown className={cn("size-3.5", history && "rotate-180")} />
          {history ? "Hide" : "Show"} {hidden} earlier messages
        </button>
      )}
      {visible.map((m) =>
        m === messages.at(-1) || opened.has(m.id) ? (
          <MessageCard key={m.id} message={m} mine={mine} onPerson={onPerson} actions={actions} />
        ) : (
          <button
            key={m.id}
            onClick={() => setOpened((s) => new Set(s).add(m.id))}
            className="surface pressable flex items-center gap-3 px-4 py-3 text-left @md:px-6"
          >
            <PersonAvatar id={m.from.email} name={m.from_me ? "You" : nameOf(m.from)} />
            <span className="flex min-w-0 flex-1 flex-col items-baseline gap-x-3 @md:flex-row">
              <bdi className="max-w-full truncate type-callout font-semibold @md:max-w-[40%]">{m.from_me ? "You" : nameOf(m.from)}</bdi>
              <bdi className="min-w-0 max-w-full flex-1 truncate type-subhead text-muted-foreground">{foldedPreview(m)}</bdi>
            </span>
            <span className="shrink-0 type-footnote text-faint">{listDate(m.date)}</span>
            <ChevronRight className="size-3.5 shrink-0 text-faint" />
          </button>
        ),
      )}
    </div>
  );
}

function MessageCard({
  message: m,
  mine,
  onPerson,
  actions,
}: {
  message: MailMessage;
  mine: Set<string>;
  onPerson: (email: string) => void;
  actions: MessageActions;
}) {
  const assistant = useAssistantName();
  // What the right-click was on: a link, selected text. Set by the page's own right-clicks,
  // or by the email frame just before it hands one over.
  const [context, setContext] = useState<FrameContext>({ link: null, selection: "" });
  return (
    <ContextMenu>
      <ContextMenuTrigger
        asChild
        onContextMenu={(e) => {
          if (e.target instanceof HTMLIFrameElement) return;
          const a = (e.target as Element).closest?.("a[href]") as HTMLAnchorElement | null;
          setContext({ link: a?.href ?? null, selection: selectedText() });
        }}
      >
        <article className="surface flex min-w-0 flex-col gap-5 p-4 @md:p-6">
          <MessageHeader message={m} mine={mine} date={longDate(m.date)} onPerson={onPerson} />
          <MessageBody message={m} onFrameContext={setContext} />
          {m.attachments.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {m.attachments.map((a, i) => (
                <AttachmentButton key={`${a}-${i}`} message={m.id} index={i} name={a} />
              ))}
            </div>
          )}
        </article>
      </ContextMenuTrigger>
      <ContextMenuContent className="w-[230px]">
        {context.link && (
          <>
            <ContextMenuItem onSelect={() => openExternal(context.link!)}>
              <ExternalLink /> Open link
            </ContextMenuItem>
            <ContextMenuItem onSelect={() => copyText(context.link!)}>
              <Link /> Copy link address
            </ContextMenuItem>
            <ContextMenuSeparator />
          </>
        )}
        {context.selection && (
          <>
            <ContextMenuItem onSelect={() => copyText(context.selection)}>
              <Copy /> Copy
            </ContextMenuItem>
            <ContextMenuItem onSelect={() => actions.askText(context.selection)}>
              <Sparkles /> Ask {assistant} about this
            </ContextMenuItem>
            <ContextMenuSeparator />
          </>
        )}
        <ContextMenuItem onSelect={actions.reply}>
          <Reply /> Reply
        </ContextMenuItem>
        {actions.replyAll && (
          <ContextMenuItem onSelect={actions.replyAll}>
            <ReplyAll /> Reply all
          </ContextMenuItem>
        )}
        <ContextMenuItem onSelect={() => actions.forward(m)}>
          <Forward /> Forward
        </ContextMenuItem>
        <ContextMenuSeparator />
        <ContextMenuItem onSelect={() => copyText(m.body)}>
          <Copy /> Copy message text
        </ContextMenuItem>
        {!context.selection && (
          <ContextMenuItem onSelect={actions.ask}>
            <Sparkles /> Ask {assistant} about this conversation
          </ContextMenuItem>
        )}
      </ContextMenuContent>
    </ContextMenu>
  );
}

/** An attachment: fetched from the mail server and opened when clicked. */
function AttachmentButton({ message, index, name }: { message: number; index: number; name: string }) {
  const [opening, setOpening] = useState(false);
  const open = async () => {
    setOpening(true);
    try {
      const result = await openAttachment(message, index, name);
      if (result === "saved_to_downloads")
        toast(`Saved “${name}” to Downloads`, {
          description: "It's a program or script, so Mimi doesn't open it for you. Only run it if you trust who sent it.",
        });
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setOpening(false);
    }
  };
  return (
    <button
      onClick={open}
      disabled={opening}
      title={`Open ${name}`}
      className="pressable inline-flex h-[26px] max-w-[260px] items-center gap-1.5 rounded-full bg-fill px-2.5 text-[12px] font-medium text-muted-foreground hover:bg-[rgb(118_118_128/0.18)] hover:text-foreground disabled:opacity-70"
    >
      {opening ? <Loader2 className="size-3 shrink-0 animate-spin" /> : <Paperclip className="size-3 shrink-0" />}
      <span className="truncate">{name}</span>
    </button>
  );
}

function ReplyBox({
  threadId,
  draft,
  onChange,
  onClose,
  overview,
  autoFocus = true,
}: {
  threadId: number;
  draft: MailDraft;
  onChange: (d: MailDraft) => void;
  onClose: () => void;
  overview: MailOverview;
  /** Put the cursor in the text (not for a saved reply opened with its conversation). */
  autoFocus?: boolean;
}) {
  const [instructions, setInstructions] = useState("");
  const [writing, setWriting] = useState(false);
  // Remounts the editor when the assistant fills it in.
  const [version, setVersion] = useState(0);
  const saving = useDraftAutosave(draft, onChange, `reply:${threadId}`);
  const { sending, send, sendLater } = useSendDraft(`reply:${threadId}`, onClose, saving);
  const write = async () => {
    setWriting(true);
    try {
      const d = await api.draftMailReply(threadId, instructions.trim() || null);
      // The new text goes above the signature, which stays as it is in this reply.
      onChange(replaceText({ ...draft, to: draft.to.length ? draft.to : d.to }, d.body));
      setVersion((v) => v + 1);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setWriting(false);
    }
  };
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 420, damping: 34 }}
      className="overflow-hidden rounded-[18px] bg-background shadow-[var(--shadow-raised)]"
    >
      <form
        className="flex items-center gap-2 bg-subtle/70 px-3 py-2"
        onSubmit={(e) => {
          e.preventDefault();
          write();
        }}
      >
        <Sparkles className="ml-1 size-4 shrink-0 text-muted-foreground" />
        <input
          value={instructions}
          onChange={(e) => setInstructions(e.target.value)}
          placeholder="What should it say? (optional)"
          aria-label="What the reply should say"
          className="min-w-0 flex-1 bg-transparent type-callout outline-none placeholder:text-faint"
        />
        {overview.model_locality && <LocalityBadge locality={overview.model_locality} />}
        <Button type="submit" size="sm" variant="secondary" disabled={writing}>
          {writing && <Loader2 className="animate-spin" />} {withoutSignature(draft.body).trim() ? "Write again" : "Draft it for me"}
        </Button>
      </form>
      <DraftEditor
        key={version}
        draft={draft}
        onChange={onChange}
        autoFocus={autoFocus || version > 0 ? "body" : undefined}
        className="border-t-[0.5px] border-separator"
      />
      <div className="flex items-center justify-between gap-3 border-t-[0.5px] border-separator px-4 py-2.5">
        <DraftSavedNote saving={saving} fallback="Sent from your account when you press Send." />
        <div className="flex gap-2">
          <Button
            variant="ghost"
            onClick={() => {
              saving.discard();
              onClose();
            }}
            disabled={sending}
          >
            Discard
          </Button>
          <SendButton
            sending={sending}
            onClick={() => send(draft)}
            onSchedule={(at) => sendLater(draft, at)}
            disabled={!withoutSignature(draft.body).trim() || draft.to.length === 0}
          />
        </div>
      </div>
    </motion.div>
  );
}

function Compose({
  draft,
  saved,
  onChange,
  onClose,
}: {
  draft: MailDraft;
  /** Opened from Drafts, rather than just started. */
  saved: boolean;
  onChange: (d: MailDraft) => void;
  onClose: () => void;
}) {
  const onScroll = useScrollEdge();
  const saving = useDraftAutosave(draft, onChange, "compose");
  const { sending, send, sendLater } = useSendDraft("compose", onClose, saving);
  return (
    <div className="h-full overflow-y-auto" onScroll={onScroll}>
      <div className="mx-auto flex w-full max-w-[760px] flex-col gap-5 px-6 pt-[74px] pb-20">
        <h1 className="type-title">{draft.subject.startsWith("Fwd:") ? "Forward" : saved ? "Draft" : "New message"}</h1>
        {draft.forward_of !== null && (
          <p className="-mt-2 flex items-center gap-1.5 type-subhead text-muted-foreground">
            <Paperclip className="size-3.5" /> The original's attachments go along.
          </p>
        )}
        <div className="overflow-hidden rounded-[18px] bg-background shadow-[var(--shadow-card)]">
          <DraftEditor draft={draft} onChange={onChange} autoFocus="to" />
          <div className="flex items-center justify-end gap-2 border-t-[0.5px] border-separator px-4 py-2.5">
            <span className="mr-auto">
              <DraftSavedNote saving={saving} />
            </span>
            <Button
              variant="ghost"
              onClick={() => {
                saving.discard();
                onClose();
              }}
              disabled={sending}
            >
              Discard
            </Button>
            <SendButton
              sending={sending}
              onClick={() => send(draft)}
              onSchedule={(at) => sendLater(draft, at)}
              disabled={draft.to.length === 0 || !withoutSignature(draft.body).trim()}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
