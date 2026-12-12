---
name: fib-frontend
description: Design system, scalability rules and verification steps for the "Future Industry in a Box" supply chain case dashboard (Vite + React, dark "command center" theme with a canvas network map and an optional sea-chart view). Use this skill for ANY frontend work in this repo — restyling, redesigning, adding or changing a component, view, page section, card, filter, modal, top bar, sea chart, Browse list or case (voyage) page, fixing layout/overlap/performance issues, or making the UI handle more cases — even if the request only says "make it look better", "fix the UI" or "add a button".
---

# fib-frontend — how UI work is done in this dashboard

This app is a library of real supply chain case studies for students. It started with 21 cases,
grew to 40, and must keep working at hundreds. Most past UI bugs came from code that quietly
assumed a small dataset, and most "it looks off" feedback came from styles that drifted apart.
This skill exists to prevent both.

## 1. Design identity (keep it, elevate it)

The look is a **supply chain command center** (chosen by the user, replacing the light nautical
theme): deep space-navy surfaces, a faint HUD grid, hairline borders that light up cyan, neon
meaning colours used sparingly. Industries are hubs, cases are nodes. Home has four views — the
**industry board** (default), the **Network** map (a canvas *mind map*: industries branch out of HQ
as tapering limbs — with many industries, outer ones branch off the nearest inner one — and cases
fan out from their industry as leaves; organic, never a symmetric ring pattern), the **Sea** chart
(the original nautical map, kept as an alternative with its own bright palette) and the **List**.
Each industry has its own page. Tone: credible and a little thrilling — technical type, glow only
on what matters.

**Two themes, user's choice.** A Futuristic/Classic switch (`role="switch"`, next to "About us" in
`TopBar`) sets `data-theme="future"|"classic"` on `.fib-app`; App keeps it in `localStorage.fibTheme`
(default future). `tokens.js` defines the same token names twice (`FUTURE`, `CLASSIC` = the
original light nautical look). So: **never hard-code a colour that differs by theme** — add a token
to both blocks (e.g. `--bar-bg`, `--crumbs-bg`, `--pin-bg`, `--rail*`, `--flow`, `--comic-stage`).
Only structural differences (solid fills vs tints, borders, weights) get a
`[data-theme="classic"] …` override, kept next to the component's own CSS. The Network canvas is
always dark: `.nw-stage` re-applies the FUTURE tokens. Check every UI change in **both** themes.

- **Palette** — use the tokens in `src/styles/tokens.js`, never raw hex in components:
  chrome (`--navy` = darkest, also the ink ON bright accents), surfaces darkest→lightest
  (`--canvas`, `--surface`, `--surface-2`, `--surface-3`), `--paper` = light text/chips on chrome,
  signal cyan (`--signal`, `--glow`: focus, active, primary action), violet `--accent-2`,
  disruption/improvement/info/strain each with `-tint` (translucent bg) and `-ink` (light text).
  Colours were validated for the dark surface with the dataviz validator; re-run it if you change
  them. Canvas code reads the same tokens with `getComputedStyle` (see `NetworkView`).
- **Data colours come from data modules**, not CSS: industry colours/icons from
  `industryStyle(c)` / `styleByName()` / `industriesOf()` in `src/data/industries.js` (`island` is
  the colour used on the dark theme — chips use it as text over a translucent tint; rows without colours get a generated hue); difficulty colours from `TIERS` in
  `src/data/model.js`. Pass them in as CSS custom properties (`style={{ "--tier": hex }}`).
- **Type**: Chakra Petch (display/headings), Atkinson Hyperlegible (body, chosen for
  readability), JetBrains Mono (ids, labels, HUD caps). Loaded once by the `@import` in `tokens.js`.
- **Signature details** (use sparingly): node with a glowing difficulty ring and a "!"/"↑" badge
  (`CaseCard`, same mark as the network map), `.hud` corner brackets on key panels, cyan glow on
  the active element, mono uppercase HUD labels, translucent tinted chips instead of solid fills.

When redesigning, change the *quality* (hierarchy, spacing rhythm, contrast, motion) before
changing the *identity*. Dropping either theme, or removing the Sea view, needs the user's OK.

## 2. Where things live

| Concern | File |
|---|---|
| Tokens + shared primitives (`.btn`, `.chip`, `.pill`, focus, reduced motion) | `src/styles/tokens.js` |
| App shell, routing glue, case (voyage) page + its `CSS` | `src/App.jsx` |
| Top bar, search, filter row | `src/components/TopBar.jsx` |
| Industry board (default home) | `src/components/IndustryBoard.jsx` |
| Overview counts + proportion bars (`PropBar`) | `src/components/StatsStrip.jsx` |
| Industry page `#/industry/<name>` | `src/components/IndustryPage.jsx` |
| Network mind map (canvas, generated layout `layoutNetwork`) | `src/components/NetworkView.jsx` |
| Sea map (imperative SVG, the original theme) | `src/components/SeaChart.jsx` |
| Sea-map island positions, lanes (pure, generated) | `src/lib/islandLayout.js` (`layoutIslands`) |
| Scalable list view | `src/components/Browse.jsx` |
| The one case card | `src/components/CaseCard.jsx` (`CaseCard`, `hookOf`, `CARD_CSS`) |
| Chain Reaction board game `#/play` (setup, board, cards, debrief) | `src/components/GameView.jsx` |
| Game content from case data (dilemmas, shock/boost cards, `STAGE_STYLE`) | `src/game/deck.js` |
| Game rules (pure reducer, seeded random, JSON state) | `src/game/engine.js` |
| Hash router | `src/lib/route.js` (`useRoute`, `go`, `buildHash`, `withParams`) |
| Search/filter/sort | `src/lib/filter.js` (`readFilters`, `applyFilters`, `filterParams`) |

Each component keeps its own small `*_CSS` template string injected with `<style>`; that is the
repo convention (no CSS framework, no CSS-in-JS library). Those strings should reference
`var(--…)` tokens rather than hard-coded colours, so a palette change is one edit.

Reuse before you write: a new list of cases uses `CaseCard`; a new filter goes into
`lib/filter.js` and the URL; a new icon goes into `Icon.jsx`'s `ICONS`.

## 3. Scalability rules (learned the hard way)

1. **Never size UI by case count.** Islands once grew with their case count and covered their
   neighbours. Fixed sizes + overflow affordances ("+N" opens the industry page) instead.
1b. **Never hard-code anything per industry** (positions, lanes, colours, routes). The map once had
   a fixed table for exactly 10 industries, and a new industry silently vanished. Positions come
   from `layoutIslands()` (sea: hex rings around HQ, chart grows and scrolls) and `layoutNetwork()`
   (mind map: size-weighted wedges, golden-ratio interleave, seeded jitter, then a collision pass on
   the real shapes — pills are rectangles, leaves points — until nothing overlaps; verified 0 overlaps
   at 5/10/30/100 industries). Colours fall back to a generated hue. Lists of industries come from
   `industriesOf(cases)`.
2. **Lists are paged/windowed.** Browse renders `PAGE = 24` cards and loads more near the end.
   Don't render every case into the DOM.
3. **One filter path.** Map dimming and Browse results both come from `applyFilters`; don't
   filter ad hoc inside a component.
4. **State that matters is in the URL** (`#/case/ID`, `#/industry/Name`, `#/play`,
   `?view=board|network|map|browse&tier=&ind=&nature=&q=&sort=&bsort=&focus=`; `map` = the sea,
   `focus` = the industry zoomed into on the Network view — switching view drops it)
   so Back/Forward, refresh and shared links work. Use `go(hash, { replace })`: replace for
   keystrokes and filter tweaks, push for real navigation.
5. **Budget animation.** Big animated scenes belong on `<canvas>`. NetworkView culls off-screen
   hubs and limbs, draws plain strokes instead of tapered fills when zoomed out, drops soft glows
   when more than 30 industries are on screen, keeps the backdrop in CSS (no full-screen fill per
   frame) and, like the sea, opens paused past 24 industries (100 industries / 400 cases: ~37 fps
   animated, idle when paused). Glows are pre-rendered sprites, never `shadowBlur`. The SVG sea map repaints all of
   itself per animated element: ambient effects run only on the 16 biggest islands and past 24
   islands it opens paused (110 islands: 19 fps animated, 145 paused). Every moving view has a
   Pause/Play motion button and respects `prefers-reduced-motion`. A `[hidden]` element with an
   author `display:` rule needs `[hidden]{display:none}` or it never hides.
6. **Data can be incomplete** (missing impact rows, scores, sources). UI must render a clear
   empty/"not added yet" state, never crash or show `undefined`.
7. **Test at 10×, and at many industries.** See `references/checklist.md` for both snippets.
8. **Game content is derived, never hand-written per case.** Chain Reaction's questions, shocks
   and boosts come from the case data (`deck.js`), its stages from `flow.js`. When a chosen group is
   too thin, `buildDeck` tops up from the library; a case with no scored decisions still works as a
   shock. Only ask a dilemma when its answer is defensible (`answerKey`: the top score must not
   contradict the option's own notes, distractors ≥ 0.3 behind) — the workbook has misaligned score
   rows, and a wrong "right answer" teaches the wrong lesson. Cards must give enough to reason with
   (briefing, Action, rating chips) and explain the answer on reveal; rating colours come from
   `src/lib/tone.js`, always next to their text. "Guess the number" choices must look alike but
   never be confusable (same unit and currency, ≥ 1.25× apart). When the saved state's shape
   changes, bump `SAVE_VERSION` in `engine.js`. Keep rules in the pure `engine.js` so they can be simulated in node — rerun the balance
   simulation (thousands of random games: every game ends, median ~8–11 rounds) after rule changes.
   The 4 stage colours are data (`STAGE_STYLE`), validated on both surfaces; always pair them with
   the stage icon and name.
9. **The 3D board has a performance budget** (measured 2026-12-11 on the dev laptop, 4 players,
   both themes). Keep to it, and re-measure after any change under `src/game/three/`:
   - **0 frames while idle.** The scene renders on demand; only tweens, the ~2 s turn bob and the
     backdrop's spin request frames.
   - **DPR is capped at 2.** Use blob textures, never shadow maps.
   - **Rolls run at the display rate.** Measured: median 136 fps, worst 92, over 62 rolls.
   - **The setup and debrief backdrop runs at ~30 fps.**
   - **Memory stays flat across games.** `renderer.info.memory` is 84–85 geometries and 32
     textures at every game start; the peak during effects is ~92 and 34, which are freed again.
     The JS heap stays at ~40 MB over 3 games.
   - **One `canvas.gm-gl` at a time.**
   - **The bundle is ~420 kB gzipped** (three ≈ 145 kB of it).

   Anything a scene creates (geometry, material, texture, DOM) is freed by the code that made it.
   **WebGL can disappear at any time**, so every scene takes `onLost`: a `webglcontextlost` event
   switches that session to the 2D board (Board3D) or hides the backdrop, with no error and no saved
   preference, so the next visit tries 3D again.

## 4. Accessibility baseline

Visible focus ring (signal yellow, 3px) on every interactive element; text and chips at WCAG AA
contrast; every animation disabled under `prefers-reduced-motion`; modal closes with Esc and
returns via Back; icons that carry meaning get `aria-label`, decorative ones `aria-hidden`.

Lessons from the game, which apply everywhere:
- **Never dim readable content with `opacity`.** The reveal used to fade unpicked options to 60%,
  which pushed their rating chips below AA. Make them recede with a lighter frame or background
  instead. Opacity is only for disabled controls.
- **Text that carries meaning uses `--muted`, never `--faint`.** At 11px, `--faint` fails AA in
  both themes. Keep `--faint` for decoration.
- **When a screen replaces the one that held focus,** move focus to its heading
  (`tabIndex={-1}`, see `useLandingFocus` in `GameView`). Otherwise keyboard and screen-reader
  users are left on `<body>`.
- **Every step of a flow puts focus on its next control.** In the game that is the Roll button,
  or the first live button of the card.

## 5. Repo rules that affect UI work

- No new runtime dependencies — `npm run build` produces a single self-contained
  `dist/index.html` (vite-plugin-singlefile). The one approved exception is `three` (MIT, approved
  2026-12-11), used only for the Chain Reaction board under `src/game/three/`; its official
  addons (`three/addons/...`) are fine, other 3D libraries are not.
- `dist/index.html` is tracked: after `npm run build`, restore it with
  `git checkout -- dist/index.html`.
- Never stage, commit or push — the user does that. Never hand-edit `src/data/cases.json`
  (it is generated by `scripts/extract.py`).
- Keep changes surgical: touch the files the task needs, leave the comic reader and `flow.js`
  logic alone unless asked.

## 6. Workflow

1. Read the files from section 2 that the task touches; note which tokens/primitives exist.
2. State the design intent in one or two sentences before coding (what gets better and why).
3. Implement with tokens and existing components.
4. Verify with `references/checklist.md` — build, screenshots (wide + 390px), regression clicks,
   the 400-case run — and report what was and wasn't checked.
