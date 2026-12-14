# Design system

How Mimi looks, feels and talks: a calm, precise, macOS/iOS-system-app feel in light
and dark modes. The tokens and utilities live in `apps/desktop/src/index.css`, the shared pieces
in `apps/desktop/src/components/`. New screens compose these rather than inventing their
own. How the frontend is put together (transport, routes, panels) is in
[Frontend](frontend.md).

## Rules

- Compose the existing tokens, utilities and components (`index.css`,
  `src/components/`); don't invent new ones per screen. Check both modes.
- Copy is plain language for non-technical people: "model source" not "provider", no
  URLs unless the user typed one, no model names outside the Models page, no tool names
  or technical labels in chat.
- Every place a model is chosen or used shows its locality (`LocalityBadge`,
  `components/locality-badge.tsx`). Cloud use must always be visible to the user (see
  [Models](models.md)).
- Use the `type-*` utilities for sizes, never ad-hoc sizes, and never `text-*` names for
  sizes (the `cn()` merger would drop them; see Type).
- Section headings use `section-label`, never mono uppercase labels. Mono is only for
  things the user literally types.
- Use the chosen accent sparingly. Data-flow colours (teal, blue, amber) keep their fixed
  meanings. No hard black borders.
- Elevation comes from shadows, never from borders.
- The top bar's material fades in by opacity only: never transition `backdrop-filter`,
  and keep scroll state out of the shell's React state (`lib/scroll-edge.ts`).
- Destructive and rarely used actions go in a "…" `DropdownMenu`, not in the row.
  Destructive actions are confirmed with the centred, macOS-style `AlertDialog`
  (`AlertDialogAction variant="destructive"`).
- List selection is a neutral fill.
- Anything read from a calendar (titles, places, notes, attendees) is plain text: never
  linkified, never markdown.
- Every right-click opens one of Mimi's menus, never the webview's (Back, Reload…). Text
  fields keep the system's editing menu.
- Motion uses springs, not linear easing. Don't wrap streaming content (message text) in
  layout animations. Everything respects `prefers-reduced-motion`.
- Chat has no avatars. Model switching lives in Models, not in the composer.
- The assistant's character is never named or lettered, and is used sparingly. The app
  icon is the same drawing: change them together.

## Copy

User-facing text is written for non-technical people, with no jargon in the default
path:

- "model source", not "provider";
- no URLs unless the user typed one;
- no model names outside the Models page (onboarding may name models like the Models
  page does; see [Onboarding](onboarding.md));
- no tool names or technical labels in chat;
- buttons that name the assistant use the user's assistant name (`useAssistantName`),
  not "Mimi" (see [Frontend › Ask about this](frontend.md#ask-about-this)).

## Locality

Every place a model is chosen or used shows where it runs with `LocalityBadge`
(`components/locality-badge.tsx`), in the data-flow colours below. Cloud use must always
be visible. Locality itself comes from the model source; see [Models](models.md).

## Colours

Settings › Appearance offers seven abstract themes (Opal, Tide, Ember, Silk,
Aurora, Canopy and Prism) and Classic. Each pairs a light and a dark palette.
The default is Opal with System mode, automatic accent and 70% background strength.
System follows the operating system as it changes. The accent can be overridden
across themes. At zero strength the artwork disappears and the palette stays.
Classic always has a plain background.

- `features/appearance/themes.ts` defines the surfaces, text and suggested accent.
  Each accent pairs a bright control fill with a darker text colour.
- `Wallpaper` uses locally bundled WebP artwork. Each theme and mode has a 2560 × 1600
  image in `features/appearance/artwork/` and a 416 × 260 version in `artwork/previews/`
  for the gallery. Keep both in sync. The app decodes full-size artwork only for
  the active wallpaper or an open preview. It stays still while the page scrolls.
- On a new chat the light and folds frame the greeting. Starter cards have a
  translucent surface. On reading screens a softer wash keeps the focus on text.
- `AppearanceProvider` sets the root palette, `data-theme` and `.dark` before React's
  first paint. `index.css` derives the tokens below, with Tailwind names in `@theme`.
  Use these for all app surfaces, including portals.

| Token | Use |
|---|---|
| `canvas` / `sidebar` | Page and translucent side column |
| `background` | Cards, popovers, composer |
| `foreground` | Text |
| `muted-foreground` / `faint` | Secondary text |
| `fill` | Segmented tracks, chips, hovers, secondary buttons |
| `subtle` / `bubble` | Quiet insets and user messages |
| `separator` | Hairlines |
| `destructive` / `danger-fill` | Warning text and filled destructive buttons |

- The original `lime` utilities follow the chosen accent. Pair `lime` with `lime-ink`
  for send and approval buttons. Use `lime-deep` for text on `lime-soft` or the card,
  and `ring` for focus. The character and app icon keep their original colours.
- Data-flow colours keep fixed meanings in either mode. `private*` is teal, `network*`
  blue and `cloud*` amber.

## Type

Utilities, used instead of ad-hoc sizes:

| Utility | Size | Use |
|---|---|---|
| `type-large-title` | 30 | Page titles |
| `type-title` | 22 | |
| `type-headline` | 17, semibold | |
| `type-body` | 15 | |
| `type-callout` | 14 | |
| `type-subhead` | 13 | |
| `type-footnote` | 12 | |

They're named `type-*`, not `text-*`, on purpose: the `cn()` merger treats unknown
`text-*` classes as colours and silently drops a size combined with a text colour.

Section headings use `section-label` (13, semibold, grey), never mono uppercase labels.
Mono is only for things the user literally types (e.g. `/newbot`).

## Surfaces and elevation

- `surface`: card surface, 18px radius, `--shadow-card`.
- `grouped`: an iOS grouped list: card surface, 16px radius, hairline separators between
  children.
- `material` / `material-thick`: translucent + blur, for bars and floating controls.
- The top bar's is `bar-material`, faded in by opacity only: never transition
  `backdrop-filter`, and keep scroll state out of the shell's React state
  (`lib/scroll-edge.ts`). The bar gains its material and hairline only once something is
  scrolled under it (`Page` reports the scroll edge). `useScrollEdge` measures again
  when its view renders or its content changes size and drops its report when the view
  goes away, so the bar is clear again over a view that starts at the top.
- Elevation: `--shadow-card` < `--shadow-raised` < `--shadow-float` (popovers, sheets),
  never borders.
- Radii: controls 10, small cards 14, cards 18, sheets 22, composer 24.
- To override a utility's background or shadow on the same element, use the important
  suffix (`bg-subtle!`).

## Components

Page pieces (`src/components/page.tsx`):

- `Page`: the full-height scroll container under the top bar; reports the scroll edge so
  the bar gains its material and hairline.
- `PageHeader`: large title + one-line subtitle (plus an optional action).
- `Section`: label + optional action.
- `Grouped` + `Row`: icon tile, title, detail, trailing controls; pass `onClick` for a
  selectable row.
- `IconTile`: tinted rounded-square icon, sm/md/lg.
- `Pill`: small capsule label.

Dialogs (`components/ui/dialog.tsx`): most are opened from state, without a
`DialogTrigger`, so `DialogContent` remembers what had focus as it opens and gives focus
back to it on closing (when it's still on screen and nothing else took focus). A dialog
opened from a menu item has nothing to go back to: pass `onCloseAutoFocus` and focus
something sensible (People focuses the selected row).

Every form dialog looks the same: `DialogContent`'s own card surface (no `bg-canvas`),
a `DialogHeader` with the default `DialogTitle` and a one-line `DialogDescription`,
fields each under a `Label` (no placeholder-only fields; "Optional" goes in the
placeholder), and last a `DialogFooter` with a ghost "Cancel" then the primary action.
Notes about privacy sit above the footer, not under it. A footer that stays in view
while the fields scroll (`sticky`) is `bg-background` like the dialog. Step-by-step
guides (connecting Telegram, adding a model source) keep their buttons inside the steps,
and the event sheet, which shows rather than asks, is the one canvas-coloured (`bg-canvas`) dialog.

Buttons (`components/ui/button.tsx`): `default` (high contrast, primary), `lime` (signature
positive action), `secondary` (grey fill), `ghost`, `outline`, `destructive`. All press
with a slight scale.

Dates are written day first and in English, whatever the browser's language ("Wed 18
Nov", "18 November 2026"): always format with `DATE_LOCALE` (`lib/dates.ts`), never
`toLocaleDateString([])`. Times of day are `clock()`.

Dates and times (`components/ui/date-time.tsx`): a date is entered with `DateField`
("Wed 18 Nov 2026", a small month that starts on Monday, today in red, the chosen day
highlighted) and a time of day with `TimeField` (always 24 hours, "7:00" and "20:30" as
`clock()` prints them; typed loosely, stepped a quarter of an hour with ↑ ↓, or picked
from a list of half hours). Never use the browser's `<input type="date">` or
`type="time"`: they follow the browser's locale ("11/18/2026", "10:00 AM"). Both keep
the native value formats, "YYYY-MM-DD" and "HH:MM".

Put destructive and rarely used actions in a "…" `DropdownMenu`, not in the row. Confirm
destructive actions with the centred, macOS-style `AlertDialog` (`AlertDialogAction
variant="destructive"`).

New shadcn/ui components are added with `pnpm dlx shadcn@latest add <name>` from
`apps/desktop`; icons are lucide.

## Spacing

4/8pt grid. Pages: max 880px wide, 24px side padding, 40px between sections, 10px
between a section label and its content, 12px grid gaps.

## Panels

- Panels are full-height screens under the top bar.
- Master–detail screens (People, Settings) use a left column on a translucent surface
  (`bg-sidebar`, hairline on the right, starting 72–76px down so it
  clears the bar) and the detail as a normal `Page` beside it.
- Lists in a column are arrow-key navigable (`role="listbox"` / sidebar `nav`), with the
  selection shown with a neutral fill.
- **Mail** uses `PersonAvatar` keyed by address, a two-line preview, and a blue dot
  for unread conversations. The subject can use the full reader width. A hairline
  separates sender and recipient details from the body. Underlined blue links and
  the same paragraph spacing carry across Formatted and unstyled Original mail.
- **Calendar**: colours come from the daemon (`CalendarInfo.color`: the server's own,
  else a stable palette pick; see [Calendar](calendar.md)). Events are drawn as a tint of
  that colour with a 3px left bar; the "now" line and today's date are red (#ff3b30), as
  calendar apps do. Anything read from a calendar (titles, places, notes, attendees) is
  plain text: never linkified, never markdown.

What the panels do is in [Frontend › Panels](frontend.md#panels).

## Right-click menus

`components/app-context-menu.tsx`, `components/ui/context-menu.tsx`. Every right-click
opens one of Mimi's menus, never the webview's (Back, Reload…).

- Things with their own menu wrap themselves in `ContextMenu`: a mail conversation, a
  message, a smart folder, a chat message, a person. `ThingMenu` gives "Open / Ask about
  this".
- In Calendar:
  - an event: open, remind me before (upcoming only), remove its reminders, ask, copy
    details, then edit, send invitations (the user's own events with guests) and delete
    for calendars written from here, hide its calendar;
  - a reminder or routine: `ItemMenu`;
  - an empty slot of the week grid: new event at that time, new reminder, navigation,
    view.
- The innermost menu wins. `AppContextMenu` around the shell covers the rest: Copy / Ask
  about the selected text, New chat, Search, Settings.
- Text fields keep the system's editing menu.
- The email frame re-dispatches its right-clicks to the page (with the link or selection
  under them) so the message's menu opens there (see [Email](email.md)).

## Motion

The `motion` library (`motion/react`):

- Springs, not linear easing (typical stiffness 380–520, damping 30–38).
- Section changes fade and rise 6px; new messages and approval cards rise in; popovers
  and sheets scale in from 0.96–0.97.
- Don't wrap streaming content (message text) in layout animations.
- Everything respects `prefers-reduced-motion` (`MotionConfig reducedMotion="user"` plus
  a CSS override).

## Chat

- No avatars. User messages are tinted bubbles on the right; replies are plain text.
- The composer floats over the thread; the thread pads itself by the composer's measured
  height.
- The composer's toolbar keeps round icon buttons on the left (`@` mentions, `+`
  more/actions, also opened by typing `/`) and the privacy chip plus the round send/stop
  button on the right.
- Model switching lives in Models, not in the composer.

## The assistant's character

`components/assistant-avatar.tsx` shows the landing page's fuzzy lime mochi with two
leaves, glossy eyes and rosy cheeks. Never name or letter it.

- `AssistantAvatar` (`size`, `mood`: idle, thinking, happy, listening, sleepy) is used
  sparingly: the welcome (happy, then idle), the empty new chat, the "Thinking" status
  before a reply starts (gone once text arrives, so it's not an avatar on messages) and
  the offline screen (sleepy). It listens while editing the personality.
- The desktop SVG and iPhone Canvas use the same 100×100 grid. The sprout pivots
  independently of the body and the face is drawn live. Keep the smile, cheeks and
  catchlights at small sizes. Reduce Motion keeps the expression and stops the motion.
- `apps/desktop/src-tauri/icons/source/` holds both cutouts and the still pose in
  `mascot.svg`. Keep that pose in sync with both apps. Run its `regenerate.sh` for the
  desktop icons, web layers and favicon (also `AssistantGlyph` inside `LogoMark`), then
  `apps/ios/Icon/regenerate.sh` for the iPhone icon and animation layers.

## Desktop window

- **macOS**: the title bar is an overlay (hidden title). The top bar leaves room for the
  traffic lights (`macOverlayTitleBar` in `lib/platform.ts`) and is a
  `data-tauri-drag-region`.
- **Linux**: the window has no system title bar at all (`set_decorations(false)` at
  startup: GTK's would only say "Mimi" above our bar). The top bar draws
  minimize/maximize/close (`WindowControls`, from the `window_chrome` command), except
  under tiling window managers (Hyprland, Sway, i3, niri…), which manage windows
  themselves.
