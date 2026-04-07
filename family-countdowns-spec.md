# Family Countdowns — Claude Code Spec

## Overview

A pure static web app that displays dynamic, animated countdown timers for family events. No backend. Data lives in `events.json`, edited directly in GitHub. Publicly accessible.

---

## Deployment

| | |
|---|---|
| Live URL | https://dates.johnpasden.com |
| GitHub repo | https://github.com/jpasden/countdown-dates |
| Hosting | OpalStack static files |

---

## Tech Stack

| Layer | Choice |
|---|---|
| Structure | Single `index.html` |
| Styling | Vanilla CSS (no framework) |
| Data | `events.json` (hand-edited or generated from Excel) |
| Animation | GSAP 3 (via CDN) + `canvas-confetti` (via CDN) |
| Fonts | `Righteous` (countdown digits) + `Boogaloo` (event titles) + `Nunito` (labels/UI) via Google Fonts |
| Hosting | OpalStack static files |

No build step. No npm. No framework. One HTML file + one JSON file + one CSS file.

---

## File Structure

```
/
├── index.html
├── style.css
├── app.js
├── events.json
└── README.md
```

---

## Data Format — `events.json`

The JSON file is the single source of truth. It is generated from an Excel spreadsheet (see Excel Import section) or edited by hand.

```json
{
  "categories": [
    { "id": "birthdays", "label": "Birthdays", "color": "#D4537E", "emoji": "🎂" },
    { "id": "travel",    "label": "Travel",    "color": "#1D9E75", "emoji": "✈️" },
    { "id": "holidays",  "label": "Holidays",  "color": "#3B6D11", "emoji": "🎄" },
    { "id": "school",    "label": "School",    "color": "#BA7517", "emoji": "🎓" },
    { "id": "family",    "label": "Family",    "color": "#7F77DD", "emoji": "💍" }
  ],
  "events": [
    {
      "id": "spain-2026",
      "name": "Spain Trip",
      "emoji": "✈️",
      "category": "travel",
      "date": "2026-07-10",
      "note": "Flight departs 09:00 PVG"
    },
    {
      "id": "christmas-2026",
      "name": "Christmas",
      "emoji": "🎄",
      "category": "holidays",
      "date": "2026-12-25"
    }
  ]
}
```

**Field notes:**
- `date` — ISO 8601 date string (`YYYY-MM-DD`). Time is assumed midnight local unless a time is appended (`2026-07-10T09:00:00`).
- `emoji` — optional per-event override; falls back to category emoji.
- `note` — optional subtitle shown on card.
- Past events (date < today) are automatically hidden from all views.

---

## Excel Import Pipeline

Provide a Python script `tools/xlsx_to_json.py` that converts a spreadsheet to `events.json`.

### Expected Excel Format

Two sheets:

**Sheet 1: `Categories`**

| id | label | color | emoji |
|---|---|---|---|
| birthdays | Birthdays | #D4537E | 🎂 |

**Sheet 2: `Events`**

| id | name | emoji | category | date | note |
|---|---|---|---|---|---|
| spain-2026 | Spain Trip | ✈️ | travel | 2026-07-10 | Flight 09:00 |

### Script behavior
- Reads both sheets with `openpyxl`
- Validates: category IDs in Events must exist in Categories; dates must parse
- Outputs `events.json` to project root
- Prints a summary: `✓ 3 categories, 24 events written to events.json`

Usage:
```bash
python tools/xlsx_to_json.py events.xlsx
```

---

## UI Layout

### Page Structure

```
┌─────────────────────────────────────────┐
│  🗓 Family Countdowns          [header] │
├─────────────────────────────────────────┤
│  [Upcoming] [Birthdays] [Travel] [...]  │  ← pill tabs, horizontally scrollable
├─────────────────────────────────────────┤
│                                         │
│  ┌─────────┐  ┌─────────┐  ┌─────────┐ │
│  │  card   │  │  card   │  │  card   │ │
│  └─────────┘  └─────────┘  └─────────┘ │
│                                         │
│  ┌─────────┐  ┌─────────┐              │
│  │  card   │  │  card   │              │
│  └─────────┘  └─────────┘              │
└─────────────────────────────────────────┘
```

### Tabs

- Always-first tab: **Upcoming** (auto-generated, not from JSON)
- Remaining tabs: one per category, in order defined in `events.json`
- Active tab: full color (category color), white text
- Inactive tabs: muted (40% opacity, desaturated)
- Tabs horizontally scrollable on mobile, no scrollbar visible
- Tab switching triggers GSAP animation (see Animations section)

### Upcoming Tab

- Default / home tab on load
- Displays the **next 5 events** sorted by date, across all categories
- Each card shows a small colored category badge (pill) in the top-right corner

### Cards

Each card contains:
- **Top-left:** event emoji (large, ~28px)
- **Top-right:** category badge pill (Upcoming tab only)
- **Middle:** event name in `Fredoka One`, ~18px
- **Main:** countdown timer (see Timer Display)
- **Bottom:** target date in human-readable format (e.g., `Jul 10, 2026`)
- **Optional:** note subtitle in small muted text

Card visual style:
- Dark tinted background (category color at ~8% opacity over `#0f0f14`)
- Border: 1.5px solid, category color at 60% opacity
- Border radius: 14px
- On hover: border brightens to 100% opacity, card lifts slightly (`translateY(-3px)`) — GSAP tween

---

## Timer Display

Each card shows a live countdown broken into:

```
085 : 14 : 37 : 22 . 4
days  hrs  min  sec   tenths
```

- **Font:** `Fredoka One` for all digits
- Digits font size: `28px` for days/hrs/min/sec; `20px` for tenths
- Labels: `Nunito`, `10px`, uppercase, 50% opacity
- Separators (`:` and `.`): category color, 40% opacity
- Update interval: `100ms` (`setInterval`)
- Days zero-padded to 3 digits; all others to 2

---

## Animations (GSAP)

Load GSAP and plugins from CDN:

```html
<script src="https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/gsap.min.js"></script>
<script src="https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/TextPlugin.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/canvas-confetti@1.9.3/dist/confetti.browser.min.js"></script>
```

### 1. Initial Page Load — Card Entrance

```js
gsap.from(".card", {
  y: 60,
  opacity: 0,
  scale: 0.92,
  duration: 0.55,
  ease: "back.out(1.4)",
  stagger: 0.07
});
```

### 2. Tab Switch Animation

On tab click:

**Phase 1 — outgoing cards exit:**
```js
gsap.to(".card", {
  y: -30,
  opacity: 0,
  scale: 0.9,
  duration: 0.25,
  ease: "power2.in",
  stagger: 0.04,
  onComplete: () => { renderCards(); enterCards(); }
});
```

**Phase 2 — incoming cards enter (called in onComplete):**
```js
function enterCards() {
  gsap.from(".card", {
    y: 50,
    opacity: 0,
    scale: 0.92,
    duration: 0.5,
    ease: "back.out(1.6)",
    stagger: 0.07
  });
}
```

### 3. Ambient Pulse — Cards Near Deadline

Cards with fewer than **7 days** remaining get a continuous border pulse:

```js
gsap.to(urgentCard, {
  boxShadow: `0 0 18px ${categoryColor}88`,
  duration: 0.9,
  repeat: -1,
  yoyo: true,
  ease: "sine.inOut"
});
```

Cards with fewer than **24 hours** pulse faster (`duration: 0.4`) and more intensely.

### 4. Digit "Tick" on Second Change

Each time the seconds digit changes, briefly scale the seconds element:

```js
gsap.fromTo(`#card-${id} .sec-digit`,
  { scale: 1.25, color: "#fff" },
  { scale: 1, color: "inherit", duration: 0.2, ease: "power2.out" }
);
```

### 5. Imminent Event (< 24 hours) — Arrival Effect

When a card enters the < 24h state for the first time in the session:
- Fire `canvas-confetti` burst from the card's position
- Card border flashes white briefly
- Card name text does a quick color cycle via GSAP timeline

```js
const tl = gsap.timeline();
tl.to(card, { borderColor: "#fff", duration: 0.1 })
  .to(card, { borderColor: categoryColor, duration: 0.4, ease: "power2.out" });

confetti({ particleCount: 80, spread: 60, origin: { x: cardCenterX, y: cardCenterY } });
```

### 6. Card Hover

```js
card.addEventListener("mouseenter", () => {
  gsap.to(card, { y: -4, scale: 1.02, duration: 0.25, ease: "power2.out" });
});
card.addEventListener("mouseleave", () => {
  gsap.to(card, { y: 0, scale: 1, duration: 0.3, ease: "power2.out" });
});
```

---

## Typography

```html
<link href="https://fonts.googleapis.com/css2?family=Righteous&family=Boogaloo&family=Nunito:wght@400;600;700&display=swap" rel="stylesheet">
```

| Use | Font | Weight | Size |
|---|---|---|---|
| Countdown digits | Righteous | 400 | 28px / 20px (tenths) |
| Event name | Boogaloo | 400 | 18px |
| App title | Boogaloo | 400 | 24px |
| Tab labels | Nunito | 700 | 13px |
| Card labels (days/hrs/etc.) | Nunito | 600 | 10px |
| Date / note | Nunito | 400 | 11px |

---

## Color System

### Background
- Page background: `#0f0f14`
- Card background: `{categoryColorHex}14` (hex color + `14` = ~8% opacity) over page bg
- Header/tab bar background: `#0f0f14` sticky

### Per-category colors
Defined in `events.json` as hex strings. App reads them at runtime — nothing is hard-coded.

### Derived values (computed in JS)
For each category color `#RRGGBB`:
- Card border: `color + "99"` (60% alpha)
- Card border hover: `color + "ff"` (100% alpha)
- Glow pulse: `color + "66"` (40% alpha)
- Card bg tint: `color + "14"` (8% alpha)

Use CSS custom properties on each card element:
```js
card.style.setProperty('--cat-color', category.color);
```
Then in CSS:
```css
.card {
  border-color: color-mix(in srgb, var(--cat-color) 60%, transparent);
  background: color-mix(in srgb, var(--cat-color) 8%, #0f0f14);
}
```

---

## Responsive Layout

| Breakpoint | Cards per row |
|---|---|
| < 480px | 1 |
| 480–768px | 2 |
| 768–1100px | 3 |
| > 1100px | 4 |

Use CSS Grid: `grid-template-columns: repeat(auto-fill, minmax(220px, 1fr))`

---

## Page Title / Header

```
🗓  Family Countdowns
```

- Sticky at top
- `Fredoka One`, 24px, white
- Thin bottom border: `rgba(255,255,255,0.08)`
- Below header: tab bar (also sticky, same bg)

---

## Edge Cases

| Situation | Behavior |
|---|---|
| Event date is today | Show `0 days, HH:MM:SS.t` — card stays visible until midnight |
| Event date has passed | Card is hidden from all views (filtered out at render time) |
| Category has no upcoming events | Tab is still shown; displays an empty state message: "Nothing coming up in this category 🎉" |
| Upcoming tab has fewer than 5 future events | Show however many exist |
| `events.json` fails to load | Show a friendly error: "Couldn't load events. Check events.json." |

---

## Implementation Notes for Claude Code

1. **No framework.** Vanilla JS only. No React, no Vue, no build step.
2. **GSAP is the only animation tool.** Do not use CSS transitions/animations for anything GSAP handles.
3. **`setInterval` at 100ms** drives all countdown updates. GSAP is not used for the raw digit counting — only for visual effects triggered by state changes.
4. **Dynamic color derivation** — all card colors are computed from the hex values in `events.json`. Never hard-code a color in CSS or JS (except page background `#0f0f14`).
5. **Tab state** — track active tab in a JS variable. Re-render card grid on tab change (don't hide/show with CSS `display:none` — GSAP needs elements in the DOM for exit animations).
6. **`canvas-confetti`** — only fires once per event per session (track in a `Set`). Do not re-fire on re-render.
7. **Font loading** — add `document.fonts.ready.then(() => initApp())` to avoid FOUC on first render.

---

## Excel Template Notes

Provide an `events_template.xlsx` in the repo with:
- Correct sheet names and column headers pre-filled
- 3–4 example rows in each sheet
- A `README` tab with brief instructions

---

## Out of Scope (for this version)

- Admin UI / password protection (data edited directly in GitHub)
- Backend / database
- User accounts
- Push notifications
- Sharing individual countdowns
- Dark/light mode toggle (always dark)
