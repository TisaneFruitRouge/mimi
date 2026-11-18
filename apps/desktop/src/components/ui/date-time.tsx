import { DATE_LOCALE } from "@/lib/dates"
import * as React from "react"
import { cn } from "cn"
import { CalendarIcon, ChevronLeftIcon, ChevronRightIcon } from "lucide-react"

import { Input } from "@/components/ui/input"
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from "@/components/ui/popover"

// Dates and times of day are entered with these two fields, never with the browser's
// own `<input type="date|time">`: those follow the browser's locale ("11/18/2026",
// "10:00 AM") while the rest of the app says "Wed 18 Nov" and "19:30".

const pad = (n: number) => String(n).padStart(2, "0")
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

/** "YYYY-MM-DD" as a local date, or null. */
function parseDate(value: string | undefined): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value ?? "")
  if (!m) return null
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  return Number.isNaN(d.getTime()) ? null : d
}

const shift = (d: Date, days: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + days)

/** The same day in another month, held to that month's last day (31 Jan → 28 Feb). */
function shiftMonth(d: Date, months: number) {
  const last = new Date(d.getFullYear(), d.getMonth() + months + 1, 0).getDate()
  return new Date(d.getFullYear(), d.getMonth() + months, Math.min(d.getDate(), last))
}

const dateLabel = new Intl.DateTimeFormat(DATE_LOCALE, {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
})
const longLabel = new Intl.DateTimeFormat(DATE_LOCALE, {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
})
const monthLabel = new Intl.DateTimeFormat(DATE_LOCALE, { month: "long", year: "numeric" })
// Some versions put a comma after the weekday.
const plain = (s: string) => s.replace(/,/g, "")

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]

/** The look of `Input`, for a field that is a button. */
const fieldClass =
  "flex h-10 w-full min-w-0 items-center gap-2 rounded-[10px] bg-background px-3 text-left text-[15px] whitespace-nowrap shadow-[0_0_0_0.5px_rgb(0_0_0/0.14),0_1px_2px_rgb(0_0_0/0.04)] transition-[color,box-shadow] outline-none focus-visible:shadow-[0_0_0_1px_rgb(143_186_42/0.9)] focus-visible:ring-[4px] focus-visible:ring-ring/25 disabled:pointer-events-none disabled:opacity-50 dark:bg-input/30"

/**
 * A date, shown as "Wed 18 Nov 2026" and picked from a small month (weeks start on
 * Monday, as in the calendar). `value` and `onChange` speak "YYYY-MM-DD", like the
 * native input this replaces. Arrow keys move the day, Page Up/Down the month, Enter
 * picks, Escape closes.
 */
function DateField({
  value,
  onChange,
  min,
  className,
  disabled,
  id,
  "aria-label": ariaLabel,
}: {
  value: string
  onChange: (value: string) => void
  /** The first day that can be picked, "YYYY-MM-DD". */
  min?: string
  className?: string
  disabled?: boolean
  id?: string
  "aria-label"?: string
}) {
  const [open, setOpen] = React.useState(false)
  const selected = parseDate(value)
  const first = parseDate(min)
  // The day the keyboard is on: it also decides which month is shown.
  const [cursor, setCursor] = React.useState(() => selected ?? new Date())
  const grid = React.useRef<HTMLDivElement>(null)
  // Moving through the month with its buttons leaves focus on them.
  const follow = React.useRef(false)

  const today = iso(new Date())
  const allowed = (d: Date) => !min || iso(d) >= min
  const move = (to: Date) => {
    follow.current = true
    setCursor(first && !allowed(to) ? first : to)
  }
  React.useEffect(() => {
    if (!open || !follow.current) return
    follow.current = false
    grid.current?.querySelector<HTMLElement>('[tabindex="0"]')?.focus()
  }, [open, cursor])

  const monthStart = new Date(cursor.getFullYear(), cursor.getMonth(), 1)
  const gridStart = shift(monthStart, -((monthStart.getDay() + 6) % 7))
  const days = Array.from({ length: 42 }, (_, i) => shift(gridStart, i))
  const prevDisabled = !!first && iso(shift(monthStart, -1)) < iso(first)

  const pick = (d: Date) => {
    onChange(iso(d))
    setOpen(false)
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault()
      if (allowed(cursor)) pick(cursor)
      return
    }
    const steps: Record<string, () => Date> = {
      ArrowLeft: () => shift(cursor, -1),
      ArrowRight: () => shift(cursor, 1),
      ArrowUp: () => shift(cursor, -7),
      ArrowDown: () => shift(cursor, 7),
      PageUp: () => shiftMonth(cursor, -1),
      PageDown: () => shiftMonth(cursor, 1),
      Home: () => shift(cursor, -((cursor.getDay() + 6) % 7)),
      End: () => shift(cursor, 6 - ((cursor.getDay() + 6) % 7)),
    }
    const step = steps[e.key]
    if (!step) return
    e.preventDefault()
    move(step())
  }

  return (
    <Popover
      open={open}
      onOpenChange={(o) => {
        if (o) {
          const at = selected ?? new Date()
          setCursor(first && !allowed(at) ? first : at)
        }
        setOpen(o)
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          id={id}
          data-slot="date-field"
          disabled={disabled}
          aria-label={ariaLabel ? `${ariaLabel}: ${selected ? plain(longLabel.format(selected)) : "not set"}` : undefined}
          className={cn(fieldClass, className)}
        >
          <span className={cn("min-w-0 flex-1 truncate", !selected && "text-[#a1a1a6]")}>
            {selected ? plain(dateLabel.format(selected)) : "Pick a date"}
          </span>
          <CalendarIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-auto p-3"
        onOpenAutoFocus={(e) => {
          e.preventDefault()
          grid.current?.querySelector<HTMLElement>('[tabindex="0"]')?.focus()
        }}
      >
        <div className="flex items-center justify-between pb-2 pl-2">
          <span className="type-callout font-semibold" aria-live="polite">
            {monthLabel.format(cursor)}
          </span>
          <span className="flex gap-0.5">
            <MonthButton
              label="Previous month"
              disabled={prevDisabled}
              onClick={() => setCursor(first && !allowed(shiftMonth(cursor, -1)) ? first : shiftMonth(cursor, -1))}
            >
              <ChevronLeftIcon />
            </MonthButton>
            <MonthButton label="Next month" onClick={() => setCursor(shiftMonth(cursor, 1))}>
              <ChevronRightIcon />
            </MonthButton>
          </span>
        </div>
        <div className="grid grid-cols-7 pb-1 text-center type-footnote text-faint" aria-hidden>
          {WEEKDAYS.map((d) => (
            <span key={d} className="w-9">
              {d}
            </span>
          ))}
        </div>
        <div
          ref={grid}
          role="grid"
          aria-label={monthLabel.format(cursor)}
          className="grid grid-cols-7"
          onKeyDown={onKeyDown}
        >
          {days.map((d) => {
            const key = iso(d)
            const isSelected = key === value
            const isToday = key === today
            const outside = d.getMonth() !== cursor.getMonth()
            return (
              <button
                key={key}
                type="button"
                role="gridcell"
                tabIndex={key === iso(cursor) ? 0 : -1}
                disabled={!allowed(d)}
                aria-label={plain(longLabel.format(d))}
                aria-selected={isSelected}
                aria-current={isToday ? "date" : undefined}
                onClick={() => pick(d)}
                className={cn(
                  "flex size-9 items-center justify-center rounded-full type-subhead tabular-nums outline-none transition-colors hover:bg-fill focus-visible:ring-[3px] focus-visible:ring-ring/45 disabled:pointer-events-none disabled:opacity-30",
                  outside && "text-faint",
                  isToday && "font-semibold text-[#ff3b30]",
                  isSelected && "bg-primary font-semibold text-primary-foreground hover:bg-primary"
                )}
              >
                {d.getDate()}
              </button>
            )
          })}
        </div>
      </PopoverContent>
    </Popover>
  )
}

function MonthButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string
  disabled?: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="flex size-8 items-center justify-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-fill hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/45 disabled:pointer-events-none disabled:opacity-30 [&_svg]:size-4"
    >
      {children}
    </button>
  )
}

/** "HH:MM" → minutes since midnight, or null. */
function minutesOf(value: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(value)
  if (!m) return null
  const total = Number(m[1]) * 60 + Number(m[2])
  return Number(m[1]) < 24 && Number(m[2]) < 60 ? total : null
}

const timeValue = (minutes: number) => `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`
/** "7:00", "20:30": what `clock()` prints everywhere else. */
const timeText = (minutes: number) => `${Math.floor(minutes / 60)}:${pad(minutes % 60)}`

/**
 * What someone typed, as minutes since midnight: "9", "930", "9:30", "9.30", "9h30",
 * "21h", "9 pm", "12am". Null when it isn't a time of day.
 */
export function parseTime(text: string): number | null {
  const m = /^(\d{1,4})(?:\s*[:.h]\s*(\d{1,2})?)?\s*(a|p|am|pm|a\.m\.|p\.m\.)?$/.exec(text.trim().toLowerCase())
  if (!m) return null
  let hours: number
  let minutes: number
  if (m[1].length > 2) {
    // "930", "2130": the last two digits are the minutes.
    if (m[2] !== undefined) return null
    hours = Number(m[1].slice(0, -2))
    minutes = Number(m[1].slice(-2))
  } else {
    hours = Number(m[1])
    minutes = m[2] === undefined ? 0 : Number(m[2].length === 1 ? `${m[2]}0` : m[2])
  }
  if (m[3]) {
    if (hours < 1 || hours > 12) return null
    hours = (hours % 12) + (m[3].startsWith("p") ? 12 : 0)
  }
  return hours < 24 && minutes < 60 ? hours * 60 + minutes : null
}

const SLOTS = Array.from({ length: 48 }, (_, i) => i * 30)

/**
 * A time of day, always in 24 hours ("7:00", "20:30"). It can be typed loosely ("9",
 * "930", "9.30", "21h", "9 pm": read on Enter or on leaving the field, and put back as
 * it was if it isn't a time), stepped a quarter of an hour with ↑ and ↓, or picked
 * from the list of half hours under it. `value` and `onChange` speak "HH:MM", like the
 * native input this replaces.
 */
function TimeField({
  value,
  onChange,
  className,
  disabled,
  id,
  "aria-label": ariaLabel,
}: {
  value: string
  onChange: (value: string) => void
  className?: string
  disabled?: boolean
  id?: string
  "aria-label"?: string
}) {
  const [open, setOpen] = React.useState(false)
  // What is being typed, until it is read.
  const [draft, setDraft] = React.useState<string | null>(null)
  const input = React.useRef<HTMLInputElement>(null)
  const list = React.useRef<HTMLDivElement>(null)
  const listId = React.useId()
  const focused = React.useRef(false)
  const current = minutesOf(value)
  const shown = draft ?? (current === null ? "" : timeText(current))

  // The time stays selected while the field has focus, so that typing replaces it
  // rather than adding to it.
  const reselect = () =>
    requestAnimationFrame(() => {
      if (document.activeElement === input.current) input.current?.select()
    })
  const emit = (minutes: number) => {
    setDraft(null)
    reselect()
    const next = timeValue(minutes)
    if (next !== value) onChange(next)
  }
  /** Reads what was typed. Something that isn't a time goes back to what it was. */
  const commit = () => {
    if (draft === null) return
    const typed = parseTime(draft)
    if (typed === null) {
      setDraft(null)
      reselect()
    } else emit(typed)
  }
  const step = (by: number) => {
    const from = (draft === null ? null : parseTime(draft)) ?? current ?? 0
    // To the next quarter of an hour, not 15 minutes on from 9:07.
    const to = by > 0 ? Math.floor(from / by) * by + by : Math.ceil(from / -by) * -by + by
    emit((to + 1440) % 1440)
  }

  // The list opens on the current time, or the half hour nearest to it.
  const nearest = current === null ? null : (Math.round(current / 30) * 30) % 1440
  React.useLayoutEffect(() => {
    if (!open) return
    // The list mounts with the popover, a moment after `open` turns.
    const frame = requestAnimationFrame(() => {
      const el = list.current?.querySelector<HTMLElement>("[data-nearest]")
      if (el && list.current) list.current.scrollTop = el.offsetTop - list.current.clientHeight / 2 + el.offsetHeight / 2
    })
    return () => cancelAnimationFrame(frame)
  }, [open, nearest])

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverAnchor asChild>
        <Input
          ref={input}
          id={id}
          data-slot="time-field"
          type="text"
          inputMode="numeric"
          autoComplete="off"
          role="combobox"
          aria-label={ariaLabel}
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          aria-haspopup="listbox"
          disabled={disabled}
          value={shown}
          placeholder="9:00"
          className={cn("tabular-nums", className)}
          onChange={(e) => {
            setDraft(e.target.value)
            setOpen(true)
          }}
          onFocus={(e) => {
            setOpen(true)
            e.target.select()
            focused.current = true
          }}
          // The click that gives focus would otherwise put the caret where it landed.
          onMouseUp={(e) => {
            if (focused.current) e.preventDefault()
            focused.current = false
          }}
          onClick={() => setOpen(true)}
          onBlur={() => {
            commit()
            setOpen(false)
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowUp" || e.key === "ArrowDown") {
              e.preventDefault()
              step(e.key === "ArrowUp" ? 15 : -15)
            } else if (e.key === "Enter" && (draft !== null || open)) {
              // The first Enter reads the time; the next one is the form's.
              e.preventDefault()
              commit()
              setOpen(false)
            }
          }}
        />
      </PopoverAnchor>
      <PopoverContent
        align="start"
        className="w-(--radix-popover-trigger-width) min-w-24 p-1"
        // Typing goes on in the field while the list is open.
        onOpenAutoFocus={(e) => e.preventDefault()}
        onCloseAutoFocus={(e) => e.preventDefault()}
        onInteractOutside={(e) => {
          if (e.target === input.current) e.preventDefault()
        }}
        // Escape closes the list and drops what was being typed.
        onEscapeKeyDown={() => {
          setDraft(null)
          reselect()
        }}
      >
        <div
          ref={list}
          id={listId}
          role="listbox"
          aria-label={ariaLabel}
          className="relative max-h-[220px] overflow-y-auto overscroll-contain"
          // A dialog stops the page scrolling under it, which would take this list
          // with it: the list is outside the dialog's own element.
          onWheel={(e) => e.stopPropagation()}
          onTouchMove={(e) => e.stopPropagation()}
        >
          {SLOTS.map((slot) => (
            <div
              key={slot}
              role="option"
              aria-selected={slot === current}
              data-nearest={slot === nearest ? "" : undefined}
              // Keeps focus in the field.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                emit(slot)
                setOpen(false)
              }}
              className={cn(
                "flex h-8 cursor-default items-center rounded-[8px] px-2 type-subhead tabular-nums hover:bg-fill",
                slot === current && "bg-fill font-semibold"
              )}
            >
              {timeText(slot)}
            </div>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  )
}

export { DateField, TimeField }
