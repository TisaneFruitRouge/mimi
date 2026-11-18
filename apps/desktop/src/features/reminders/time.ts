import { DATE_LOCALE } from "@/lib/dates";

/** "7:00", "20:30": the same style as the daemon's descriptions ("Every weekday at 7:00"). */
export function clock(ms: number) {
  const d = new Date(ms);
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
}

/**
 * When something in a list last happened, shortest first: "14:05" today, "Tue" this past
 * week, "12 Nov" this year, "12 Nov 2024" before. Every list of mail, drafts and chats
 * says it this way.
 */
export function listDate(ms: number) {
  const d = new Date(ms);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) return clock(ms);
  const days = (now.getTime() - ms) / 86_400_000;
  if (days >= 0 && days < 6) return d.toLocaleDateString(DATE_LOCALE, { weekday: "short" });
  if (d.getFullYear() !== now.getFullYear())
    return d.toLocaleDateString(DATE_LOCALE, { day: "numeric", month: "short", year: "numeric" });
  return d.toLocaleDateString(DATE_LOCALE, { day: "numeric", month: "short" });
}

/** "Today at 9:00", "Tomorrow at 9:00", "Friday at 7:00", "Mon 20 Oct at 9:00". */
export function when(ms: number) {
  const d = new Date(ms);
  const start = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((start(d) - start(new Date())) / 86_400_000);
  const at = `at ${clock(ms)}`;
  if (days === 0) return `Today ${at}`;
  if (days === 1) return `Tomorrow ${at}`;
  if (days === -1) return `Yesterday ${at}`;
  if (days > 1 && days < 7) return `${d.toLocaleDateString(DATE_LOCALE, { weekday: "long" })} ${at}`;
  const sameYear = d.getFullYear() === new Date().getFullYear();
  // en-GB puts a comma after the weekday only when the year is there: never here.
  const date = d
    .toLocaleDateString(DATE_LOCALE, {
      weekday: "short",
      day: "numeric",
      month: "short",
      year: sameYear ? undefined : "numeric",
    })
    .replace(",", "");
  return `${date} ${at}`;
}
