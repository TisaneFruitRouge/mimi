import { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUp, AtSign, Blocks, Hash, ImagePlus, MessageSquarePlus, Plus, Sparkles } from "lucide-react";
import { cn } from "cn";
import { toast } from "sonner";

import type { Mention } from "@/bindings/Mention";
import type { NewAttachment } from "@/bindings/NewAttachment";
import { LocalityIcon } from "@/components/locality-badge";
import { Button } from "@/components/ui/button";
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { MentionPicker } from "@/features/chat/mentions/mention-picker";
import { MentionHighlights } from "@/features/chat/mentions/mention-text";
import { useMentions } from "@/features/chat/mentions/use-mentions";
import type { Section } from "@/features/shell/top-bar";
import { localityExplanation } from "@/lib/format";
import { mod } from "@/lib/platform";
import {
  type DraftPhoto,
  DraftPhotos,
  MAX_PHOTOS,
  ModelsLink,
  draftPhoto,
  encodePhoto,
  imageFiles,
} from "@/features/chat/photos";
import { FinishButton, MicButton, RecordingBar, useDictation } from "@/features/chat/voice";
import { useActiveModel, useSeesImages, useSettings, useVoice } from "@/lib/queries";

export interface ComposerHandle {
  setText: (text: string) => void;
  /** Text with its @ mentions already made into pills, e.g. from "Ask Mimi about this". */
  setDraft: (text: string, mentions: Mention[]) => void;
  /** Adds photos to the message being written (dropped on the chat, say). */
  addPhotos: (files: File[]) => void;
}

/**
 * The message box: a floating card with the text field on top and a quiet toolbar
 * below. Entry points on the left (`@` and `#` mentions, `/` actions), privacy and send on the
 * right; with nothing to send, the microphone takes Send's place.
 */
export const Composer = forwardRef<
  ComposerHandle,
  {
    replying: boolean;
    /** `spoken`: some of the words were said out loud. */
    onSend: (text: string, mentions: Mention[], photos: NewAttachment[], spoken: boolean) => Promise<boolean>;
    onStop: () => void;
    onNewConversation: () => void;
    onSection: (s: Section) => void;
  }
>(function Composer({ replying, onSend, onStop, onNewConversation, onSection }, ref) {
  const [text, setText] = useState("");
  const [actionsOpen, setActionsOpen] = useState(false);
  // The menu was opened by typing "/": closing it goes back to the text, not the + button.
  const fromSlash = useRef(false);
  // The "+" and privacy popovers open above the whole box, never over what is being typed.
  const box = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const highlights = useRef<HTMLDivElement>(null);
  const active = useActiveModel();
  const mention = useMentions({ text, setText, area });
  const [photos, setPhotos] = useState<DraftPhoto[]>([]);
  const [sending, setSending] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const seesImages = useSeesImages();
  const sendsAtOnce = !!useSettings().data?.voice.send_when_done;
  // Some of what's in the box was said out loud.
  const spoken = useRef(false);
  const dictation = useDictation((words) => {
    if (sendsAtOnce) {
      void submit({ text: [text.trim(), words].filter(Boolean).join(" "), spoken: true });
      return;
    }
    const next = text.trim() ? `${text.trimEnd()} ${words}` : words;
    spoken.current = true;
    setText(next);
    mention.refresh(next);
    requestAnimationFrame(() => {
      area.current?.focus();
      area.current?.setSelectionRange(next.length, next.length);
    });
  });
  const talking = dictation.phase !== "idle";
  const canListen = useVoice().data?.listening.state === "ready";

  // ⌘/Ctrl ⇧ Space talks from anywhere in the chat, and again finishes.
  const talk = useRef(() => {});
  talk.current = () => {
    if (dictation.phase === "recording") void dictation.finish();
    else if (talking || replying) return;
    else if (canListen) void dictation.start();
    else
      toast("Talking needs a one-time download first.", {
        action: { label: "Set up", onClick: () => onSection("voice") },
      });
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Space" && e.shiftKey && (e.metaKey || e.ctrlKey) && !e.altKey) {
        e.preventDefault();
        talk.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const addPhotos = (files: File[]) => {
    const images = imageFiles(files);
    if (!images.length) return;
    const room = Math.max(MAX_PHOTOS - photos.length, 0);
    if (images.length > room) toast.error(`At most ${MAX_PHOTOS} photos can go with one message.`);
    const added = images.slice(0, room).map(draftPhoto);
    setPhotos((current) => [...current, ...added].slice(0, MAX_PHOTOS));
    area.current?.focus();
  };
  const removePhoto = (key: string) => setPhotos((current) => current.filter((p) => p.key !== key));

  useImperativeHandle(ref, () => {
    const fill = (t: string, mentions: Mention[]) => {
      mention.reset();
      mention.restore(mentions);
      setText(t);
      requestAnimationFrame(() => {
        area.current?.focus();
        area.current?.setSelectionRange(t.length, t.length);
      });
    };
    return { setText: (t) => fill(t, []), setDraft: fill, addPhotos };
  });

  // Grow with the content, up to a limit.
  useLayoutEffect(() => {
    const el = area.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 240)}px`;
  }, [text]);

  const submit = async (said?: { text: string; spoken: boolean }) => {
    const value = (said?.text ?? text).trim();
    const wasSpoken = said?.spoken ?? spoken.current;
    if ((!value && !photos.length) || replying || sending || !active) {
      // Said with nowhere to send it yet: keep the words.
      if (said && value) {
        setText(value);
        spoken.current = true;
      }
      return;
    }
    const mentions = mention.mentions;
    const attached = photos;
    let encoded: NewAttachment[];
    try {
      setSending(true);
      encoded = await Promise.all(attached.map(encodePhoto));
    } catch (e) {
      setSending(false);
      toast.error((e as Error).message);
      return;
    }
    setText("");
    setPhotos([]);
    mention.reset();
    spoken.current = false;
    const sent = await onSend(value, mentions, encoded, wasSpoken);
    setSending(false);
    if (!sent) {
      setText(value);
      setPhotos(attached);
      mention.restore(mentions);
      spoken.current = wasSpoken;
    }
  };

  const action = (fn: () => void) => () => {
    setActionsOpen(false);
    fn();
  };

  const canSend = (!!text.trim() || photos.length > 0) && !!active && !sending;

  return (
    <div className="mx-auto w-full max-w-[720px] px-6 pb-5">
      <div
        ref={box}
        className="relative rounded-[24px] bg-background shadow-[var(--shadow-raised)] transition-shadow duration-300 focus-within:shadow-[0_0_0_0.5px_rgb(86_118_13/0.28),0_0_0_3px_rgb(200_242_93/0.22),0_8px_24px_-6px_rgb(0_0_0/0.12)]"
      >
        {mention.open && (
          <MentionPicker
            query={mention.query}
            sigil={mention.sigil}
            candidates={mention.candidates}
            loading={mention.loading}
            highlight={mention.highlight}
            onHighlight={mention.setHighlight}
            onPick={mention.pick}
          />
        )}
        {photos.length > 0 && <DraftPhotos photos={photos} onRemove={removePhoto} />}
        {photos.length > 0 && seesImages === false && (
          <p className="px-5 pt-2.5 type-footnote text-muted-foreground">
            This model can't see photos. Choose one that can, or one just for photos, in{" "}
            <ModelsLink onModels={() => onSection("models")} />.
          </p>
        )}
        {talking && (
          <RecordingBar
            phase={dictation.phase}
            levels={dictation.levels}
            seconds={dictation.seconds}
            onCancel={dictation.cancel}
          />
        )}
        <div className={cn("relative", talking && "hidden")}>
          <MentionHighlights ref={highlights} text={text} mentions={mention.mentions} className={fieldText} />
          <textarea
            ref={area}
            value={text}
            onChange={(e) => {
              // A lone "/" opens the actions menu, like a command line.
              if (e.target.value === "/" && text === "") {
                fromSlash.current = true;
                setActionsOpen(true);
                return;
              }
              setText(e.target.value);
              if (!e.target.value.trim()) spoken.current = false;
              mention.refresh(e.target.value);
            }}
            onKeyDown={(e) => {
              if (mention.onKeyDown(e)) return;
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void submit();
              }
            }}
            onPaste={(e) => {
              const pasted = imageFiles(e.clipboardData.files);
              if (!pasted.length) return;
              // A picture alone is added as a photo; text that comes with it still pastes.
              if (!e.clipboardData.types.includes("text/plain")) e.preventDefault();
              addPhotos(pasted);
            }}
            onSelect={() => mention.refresh()}
            onBlur={() => mention.close()}
            onScroll={(e) => {
              if (highlights.current) highlights.current.scrollTop = e.currentTarget.scrollTop;
            }}
            placeholder={
              !active ? "Choose a model to start" : photos.length ? "Add a message, or just send" : "Ask anything"
            }
            aria-label="Message"
            rows={1}
            autoFocus
            className={cn(
              fieldText,
              "relative block max-h-60 min-h-[52px] w-full resize-none bg-transparent outline-none placeholder:text-[#a1a1a6]",
            )}
          />
        </div>
        <div className="flex items-center gap-1 px-3 pt-1 pb-3">
          <Tooltip>
            <TooltipTrigger asChild>
              <ToolbarChip icon={<AtSign />} label="Mention a person or event" onClick={() => mention.start("@")} />
            </TooltipTrigger>
            <TooltipContent>Mention a person or event · or type @</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <ToolbarChip icon={<Hash />} label="Mention an email" onClick={() => mention.start("#")} />
            </TooltipTrigger>
            <TooltipContent>Mention an email · or type #</TooltipContent>
          </Tooltip>

          <Popover open={actionsOpen} onOpenChange={setActionsOpen}>
            <Tooltip>
              <TooltipTrigger asChild>
                <PopoverTrigger asChild>
                  <ToolbarChip icon={<Plus />} label="More" />
                </PopoverTrigger>
              </TooltipTrigger>
              <TooltipContent>More · or type /</TooltipContent>
            </Tooltip>
            <PopoverAnchor virtualRef={box} />
            <PopoverContent
              side="top"
              align="start"
              sideOffset={8}
              className="w-[240px] p-1.5"
              onCloseAutoFocus={(e) => {
                if (!fromSlash.current) return;
                fromSlash.current = false;
                e.preventDefault();
                area.current?.focus();
              }}
              onKeyDown={(e) => {
                // Up and down move through the menu, as in any other.
                if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
                e.preventDefault();
                const items = Array.from(e.currentTarget.querySelectorAll<HTMLElement>("button"));
                const at = items.indexOf(document.activeElement as HTMLElement);
                const next = e.key === "ArrowDown" ? at + 1 : at - 1;
                items[(next + items.length) % items.length]?.focus();
              }}
            >
              <MenuItem icon={<ImagePlus />} onClick={action(() => picker.current?.click())}>
                Add photos…
              </MenuItem>
              <MenuItem icon={<MessageSquarePlus />} hint={`${mod}N`} onClick={action(onNewConversation)}>
                New chat
              </MenuItem>
              <MenuItem icon={<Sparkles />} onClick={action(() => onSection("models"))}>
                Change model
              </MenuItem>
              <MenuItem icon={<Blocks />} onClick={action(() => onSection("connections"))}>
                Connections
              </MenuItem>
            </PopoverContent>
          </Popover>

          <input
            ref={picker}
            type="file"
            accept="image/*"
            multiple
            hidden
            onChange={(e) => {
              addPhotos(Array.from(e.target.files ?? []));
              e.target.value = "";
            }}
          />

          <div className="flex-1" />
          <PrivacyChip anchor={box} onManage={() => onSection("models")} />

          <AnimatePresence mode="popLayout" initial={false}>
            {talking ? (
              <FinishButton phase={dictation.phase} sendsAtOnce={sendsAtOnce} onFinish={() => void dictation.finish()} />
            ) : replying ? (
              <motion.button
                key="stop"
                initial={{ scale: 0.6, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.6, opacity: 0 }}
                transition={{ type: "spring", stiffness: 600, damping: 30 }}
                onClick={onStop}
                aria-label="Stop replying"
                className="pressable ml-1 flex size-8 items-center justify-center rounded-full bg-foreground text-background hover:bg-foreground/85"
              >
                <span className="size-2.5 rounded-[2.5px] bg-current" />
              </motion.button>
            ) : !canSend && !sending ? (
              <MicButton onStart={() => void dictation.start()} />
            ) : (
              <motion.button
                key="send"
                initial={{ scale: 0.6, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.6, opacity: 0 }}
                transition={{ type: "spring", stiffness: 600, damping: 30 }}
                onClick={() => void submit()}
                disabled={!canSend}
                aria-label="Send"
                className={cn(
                  "pressable ml-1 flex size-8 items-center justify-center rounded-full",
                  canSend
                    ? "bg-lime text-lime-ink shadow-[inset_0_0_0_0.5px_rgb(0_0_0/0.1),0_1px_2px_rgb(86_118_13/0.3)] hover:brightness-[0.97]"
                    : "bg-fill text-[#a1a1a6]",
                )}
              >
                <ArrowUp className="size-[17px]" strokeWidth={2.6} />
              </motion.button>
            )}
          </AnimatePresence>
        </div>
      </div>
      {active?.provider.locality === "cloud" && (
        <p className="mt-2.5 text-center type-footnote text-cloud">
          Messages go to {active.provider.name}, a cloud service.
        </p>
      )}
    </div>
  );
});

/** Box and type shared by the textarea and the mention highlights behind it. */
const fieldText = "px-5 pt-4 pb-1 type-body";

/** A quiet round button in the composer toolbar; its label shows as a tooltip. */
const ToolbarChip = forwardRef<
  HTMLButtonElement,
  { icon: React.ReactNode; label: string } & React.ComponentProps<"button">
>(function ToolbarChip({ icon, label, className, ...props }, ref) {
  return (
    <button
      ref={ref}
      aria-label={label}
      {...props}
      className={cn(
        "pressable flex size-8 items-center justify-center rounded-full text-muted-foreground hover:bg-fill hover:text-foreground data-[state=open]:bg-fill data-[state=open]:text-foreground [&_svg]:size-[17px]",
        className,
      )}
    >
      {icon}
    </button>
  );
});

function MenuItem({
  icon,
  hint,
  children,
  onClick,
}: {
  icon: React.ReactNode;
  hint?: string;
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="flex w-full items-center gap-2.5 rounded-[8px] px-2.5 py-[7px] text-left text-[14px] outline-none hover:bg-fill focus-visible:bg-fill [&_svg]:size-4 [&_svg]:text-muted-foreground"
    >
      {icon}
      <span className="flex-1">{children}</span>
      {hint && <span className="type-footnote text-faint">{hint}</span>}
    </button>
  );
}

/** Says, in one word, whether what you write stays private; explains on click. */
function PrivacyChip({
  anchor,
  onManage,
}: {
  /** The composer box: the explanation opens above it. */
  anchor: React.RefObject<HTMLDivElement | null>;
  onManage: () => void;
}) {
  const active = useActiveModel();
  const [open, setOpen] = useState(false);
  if (!active) return null;
  const locality = active.provider.locality;
  const tone = {
    device: "text-private hover:bg-private-soft data-[state=open]:bg-private-soft",
    network: "text-network hover:bg-network-soft data-[state=open]:bg-network-soft",
    cloud: "bg-cloud-soft text-cloud hover:brightness-[0.98] data-[state=open]:brightness-[0.98]",
  }[locality];

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          className={cn(
            "pressable flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium",
            tone,
          )}
        >
          <LocalityIcon locality={locality} className="size-3.5" />
          {locality === "cloud" ? "Cloud" : "Private"}
        </button>
      </PopoverTrigger>
      <PopoverAnchor virtualRef={anchor} />
      <PopoverContent side="top" align="end" sideOffset={8} className="w-[280px] p-4">
        <p className="type-callout font-medium">
          {locality === "cloud" ? `Using ${active.provider.name}` : "Your conversations stay private"}
        </p>
        <p className="mt-1 type-subhead text-muted-foreground">{localityExplanation[locality]}</p>
        <Button
          size="sm"
          variant="secondary"
          className="mt-3"
          onClick={() => {
            setOpen(false);
            onManage();
          }}
        >
          <Sparkles /> Change model
        </Button>
      </PopoverContent>
    </Popover>
  );
}
