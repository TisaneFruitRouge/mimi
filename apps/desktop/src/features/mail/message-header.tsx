import { Fragment, useId, useState } from "react";
import { ChevronDown, Copy } from "lucide-react";
import { cn } from "cn";

import type { MailAddress } from "@/bindings/MailAddress";
import type { MailMessage } from "@/bindings/MailMessage";
import { copyText } from "@/components/app-context-menu";
import { PersonAvatar } from "@/components/people";
import { listDate } from "@/features/reminders/time";

export function MessageHeader({
  message: m,
  mine,
  date,
  onPerson,
}: {
  message: MailMessage;
  mine: Set<string>;
  date: string;
  onPerson: (email: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const details = useId();
  const sender = m.from_me ? "You" : m.from.name || m.from.email || "Unknown sender";
  const groups = [
    { label: "To", addresses: m.to },
    { label: "Cc", addresses: m.cc },
    { label: "Bcc", addresses: m.bcc ?? [] },
  ].filter((g) => g.addresses.length);
  const recipient = (a: MailAddress) => mine.has(a.email.toLowerCase()) ? "you" : a.name || a.email;

  return (
    <header className="@container border-b border-separator pb-4">
      <div className="flex items-start gap-3">
        <PersonAvatar id={m.from.email} name={sender} />
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-2">
            <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2 [overflow-wrap:anywhere]">
              {m.from_me || !m.from.email ? (
                <span className="type-body font-semibold">{sender}</span>
              ) : (
                <button onClick={() => onPerson(m.from.email)} className="min-w-0 text-left type-body font-semibold hover:underline">
                  <bdi>{sender}</bdi>
                </button>
              )}
              {sender !== m.from.email && m.from.email && (
                <bdi className="type-subhead text-muted-foreground">{m.from.email}</bdi>
              )}
            </div>
            <time className="shrink-0 type-footnote text-muted-foreground tabular-nums" title={date}>
              <span className="hidden @md:inline">{date}</span>
              <span className="@md:hidden">{listDate(m.date)}</span>
            </time>
          </div>
          <button
            aria-expanded={expanded}
            aria-controls={details}
            title={expanded ? "Hide message details" : "Show message details"}
            onClick={() => setExpanded(!expanded)}
            className="flex max-w-full items-center gap-1 rounded type-subhead text-muted-foreground hover:text-foreground"
          >
            {expanded || !groups.length ? (
              expanded ? "Hide details" : "Show details"
            ) : (
              <span className="flex min-w-0 gap-x-3">
                {groups.map(({ label, addresses }) => (
                  <span key={label} className="flex min-w-0 items-center gap-1">
                    <span className="font-medium">{label}</span>
                    <bdi className="truncate">{addresses.slice(0, 2).map(recipient).join(", ")}</bdi>
                    {addresses.length > 2 && <span>+{addresses.length - 2}</span>}
                  </span>
                ))}
              </span>
            )}
            <ChevronDown className={cn("size-3.5 shrink-0", expanded && "rotate-180")} />
          </button>
        </div>
      </div>
      <dl
        id={details}
        hidden={!expanded}
        className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-4 gap-y-1.5 rounded-xl bg-canvas px-4 py-3 type-subhead"
      >
        {[{ label: "From", addresses: [m.from] }, ...groups].map(({ label, addresses }) => (
          <Fragment key={label}>
            <dt className="text-right font-medium text-muted-foreground">{label}</dt>
            <dd>
              {addresses.map((a, i) => (
                <div key={i} className="flex items-center gap-2">
                  <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 [overflow-wrap:anywhere]">
                    {a.name && <bdi className="font-medium">{a.name}</bdi>}
                    <bdi className="select-all">{a.email}</bdi>
                  </div>
                  {a.email && (
                    <button
                      aria-label={`Copy ${a.email}`}
                      title="Copy email address"
                      onClick={() => copyText(a.email)}
                      className="shrink-0 rounded p-1 text-faint hover:bg-fill hover:text-foreground"
                    >
                      <Copy className="size-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </dd>
          </Fragment>
        ))}
        <dt className="text-right font-medium text-muted-foreground">Date</dt>
        <dd>{date}</dd>
      </dl>
    </header>
  );
}
