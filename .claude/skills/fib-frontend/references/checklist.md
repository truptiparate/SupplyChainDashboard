# UI verification checklist

Run what applies to the change, and say in the report which items were skipped.

## Build
- `npm run build` passes.
- `git checkout -- dist/index.html` afterwards (it is tracked).

## Screens (dev server: `npm run dev`, http://localhost:5173)
Take screenshots at ~1500 px wide and at 390 px. The browser window may not shrink, so to see
390 px, inject an iframe:

```js
const f = document.createElement('iframe');
f.id = 'probe'; f.src = location.href;
f.style.cssText = 'position:fixed;z-index:99999;top:0;left:0;width:390px;height:780px;border:3px solid red';
document.body.appendChild(f);
// remove with: document.getElementById('probe').remove()
```

Check these screens **in both themes** (flip the Futuristic/Classic switch next to "About us",
or `localStorage.fibTheme = 'classic'` + reload):
- Board: `#/`; Network: `#/?view=network` (hover a small industry: titles on chips; zoom in),
  focus mode `#/?view=network&focus=Food` (click a title → case → Back returns to focus; Esc leaves);
  Sea: `#/?view=map`; an industry page: `#/industry/Food`.
- Browse: `#/?view=browse`, a filtered view, and the empty state (search for something nonsensical).
- A case page: hero, Impact, Your call, Decision lab, The route, Case file.
- `#/case/NOPE` shows "Case not found".

## Chain Reaction (`#/play`)
- **Simulation first** (the rules are pure, so no browser needed): bundle a node script that imports
  `src/game/engine.js` + `deck.js` with `npx esbuild <script> --bundle --platform=node --format=esm`
  (plain node can't import `cases.json` from `model.js`), then play 1,000+ games per player count
  with simulated answer accuracy 45–65%. Expect: every game ends, no action is a no-op where it
  shouldn't be, median ~7–11 rounds, every question case is drawn; `buildDeck` on each industry,
  each tier and 10× data is `playable` with a sensible `topped` count.
- **Question cards:** a dilemma shows situation / why / stakes (improvements: problem only, outcome
  after the reveal), each option has Action + chips, the reveal has the "Why it wins" panel and
  score table; check a rescue card too, both themes, and 390px (no horizontal overflow).
- **Question audit:** print every possible dilemma with `answerKey`/`makeQuestion` over many seeds:
  no case listed by `scoreWarnings()` may appear, every distractor is ≥ `GAP` below the best, and
  the warnings list goes into the report (those are workbook sheets to fix).
- **Number audit:** print every "guess the number" question (`numberTiles`/`makeNumberQuestion`)
  over many seeds: the true value is the tile's, all 3 choices share a unit (money in one
  currency), every pair is ≥ 1.25× apart with no overlapping ranges, and no choice comes from the
  same case. Roughly 30% of case-space questions should be numbers; rescues never are.
- In the browser, in both themes: a 2- and a 3-player game; a wrong answer then a steal; a shock
  with "Save it!" for two players (the second gets a different question); a boost; the debrief.
- Dice spin then the piece hops space by space before the card opens (sample the DOM over ~2 s).
- **3D board** (`document.querySelector(".gm-gl-host").__scene` exposes the scene): `frames` must
  not grow while idle (render on demand) and does grow during a hop; leave and re-enter `#/play`
  5× → exactly one `canvas.gm-gl`, `renderer.info.memory` flat, no "too many WebGL contexts"
  warning; both themes (switching rebuilds the scene); 390px (square canvas, turn panel under it,
  no horizontal overflow); a camera drag shows "Reset view", which restores the view; the 3D/2D
  switch swaps boards and is remembered after a reload; keyboard roll still works.
- **3D rolls** (20+ rolls, automated): after each one `scene.moving` is false, `scene.dieFace()`
  equals the engine's `game.move.die`, and `scene.hops` equals `from+1 … from+die` mod 20 (include
  rolls that pass HQ). Frames per second during a roll ≈ the display rate; 0 frames once the bob
  ends. Reduced motion: patch `window.matchMedia` to report `prefers-reduced-motion: reduce`, then
  re-enter `#/play` → a roll draws ~1 frame and the card opens at once. Keep automated loops
  under ~40 s per call (the browser tool times out, but the page loop keeps running).
- **3D effects:** after a roll lands on a shock, `scene.fxRuns.shock` goes up by 1 before the card
  flies (likewise `boost`); force one by editing `sessionStorage.fibGame` (the player's `pos`, a new
  `seed`) and re-entering `#/play`. To look at an effect, call `scene.shockFx(stage, [0,1,2,3])` /
  `scene.boostFx(turn, stage)` with `scene.tween` wrapped so untagged tweens run ~4× slower.
  `scene.az` stays within ±7° and `scene.moved` stays false unless the camera was dragged. The
  debrief's `.gm-backdrop.win` scene runs confetti once per game (none on re-entry) and spins at
  ~30 fps; setup's backdrop shows the pieces on HQ; neither exists at ≤ 640px. Under reduced
  motion: no effects, `az` 0, the backdrop draws 0 frames. Memory stays flat across
  setup ↔ play round trips (one `canvas.gm-gl` at a time). The `.gm-sr[role=status]` line
  narrates each roll and result.
- **3D card draws:** for a dilemma, a number, a shock and a boost card: the scene's `fly` is set
  during the draw, the dialog opens with class `flown` and focus inside it, and afterwards no
  `.gm-fly` element is left. A refresh mid-card, reduced motion (patch `matchMedia` and re-enter
  `#/play`) and the 2D board open the dialog with no flight. Tab wraps inside the dialog, Esc
  continues from a reveal. To look at the flight, wrap `scene.tween` so the `"draw"` tag runs ~10×
  slower and screenshot mid-air. Test loops must `await` after every click: React has not
  re-rendered yet, so the Roll button still looks enabled and a loop without a wait queues
  thousands of rolls and freezes the tab.
- **3D docks:** after every roll, answer and Continue (once tweens other than the bob are done),
  `scene.dockState()` must equal the engine's `links`/`shields` per player, with a bar between
  each pair of neighbouring links. Cover a steal, a lost rescue (shatter), a boost, HQ (shield
  dome) and a shock absorbed by shields (dome pops) — HQ and the absorbed shock can be forced by
  editing `sessionStorage.fibGame` (position, links, shields, a new `seed`) and re-entering
  `#/play`; never leave every link set, or the next award ends the game. After a refresh the docks
  match at once with no animation. Watch `renderer.info.memory` stay flat across re-entries.
- **Keyboard-only full game.**
  - Use real keys (`computer key`). Tab to "Start the game", then press Enter.
  - Then press only Enter, until the debrief. Before every Enter, `document.activeElement` must be
    the Roll button, or a live button inside the open card.
  - The setup and the debrief put focus on their `<h1>`, and one Tab reaches "Play again".
  - Also check: 1–3 answer; Esc closes a resolved card; Tab stays inside the card; Enter rolls even
    when focus is on `<body>`.
  - A `browser_batch` blurs the page when it starts. Run the Enter steps as in-page clicks of the
    focused element, or as single `computer key` calls, or focus loss will look like a bug.
- **Focus visible:** screenshot after keyboard focus lands on Roll, the 3D|2D switch,
  Pause & settings, Reset view (drag the camera first), a card option and Continue. Each needs a
  clear ring.
- **Contrast:**
  - Walk every element in `.gm` that has its own text. Composite its colour (times the opacity of
    each ancestor) over the ancestor backgrounds, and require 4.5:1 (3:1 for 24px+, or 18.66px+
    bold). Disabled controls are exempt.
  - Run it in both themes on: setup, the roll state, a dilemma, a reveal with unpicked options, a
    shock with rescue, a boost, the 2D board and the debrief.
  - For colours, parse `rgb()`, `rgba()` and `color(srgb …)` by painting them onto a 1×1 canvas.
- **WebGL failure** (patch `HTMLCanvasElement.prototype.getContext` to return `null` for `webgl*`,
  and restore it afterwards):
  - Patched before the first visit to `#/play`: there is no backdrop and no 3D|2D switch, and Start
    opens the 2D board.
  - Patched after setup but before Start: Start opens the 2D board.
  - Mid-game, `renderer.getContext().getExtension("WEBGL_lose_context").loseContext()` during a
    roll: the board becomes 2D, the card still opens, the game goes on, 0 `canvas.gm-gl` are left,
    the console is clean, and `localStorage.fibGame2D` is not set.
- **Performance budget** (see SKILL.md, rule 9):
  - Play 3 full 4-player games, one of them in classic. Speed them up by wrapping
    `Object.getPrototypeOf(scene).tween` so durations are ÷5, and play in batches of ≤ 35 s.
  - At each game start, `renderer.info.memory` is back to ~85 geometries / 32 textures. The peaks
    are ≤ ~92 / 34.
  - There is one `canvas.gm-gl`. The heap does not grow from game to game.
  - Frames per second per roll (`scene.frames` delta ÷ time) have a median ≥ 60.
  - Idle draws 0 frames.
- Refresh mid-card resumes the same card; a debrief case link + Back returns to the debrief.
- `▶ Play` carries the filters (on an industry page: that industry); setup shows "current filters".
- 390 px (iframe): board fits, no horizontal scroll, the card fits the width.
- Clean up with `sessionStorage.removeItem('fibGame')`.

## Regression clicks
- Type a search term, which switches to Browse. Use the difficulty, type and industry filters,
  sort, then Clear.
- Open a case. Back returns to the same filtered list. Prev/Next follow the filtered list.
- The island panel opens. Back, ✕ and Esc all close it.
- Deep link `#/case/FIB-007/sec-impact` opens scrolled to Impact.
- Keyboard: Tab through the top bar, cards and section nav. The focus ring must be visible.

## Scale test (10× data, temporary — revert afterwards)
In `src/data/model.js`, temporarily build `CASES` from an inflated array:

```js
const BASE = DATA.cases;
const INFLATE = Number(localStorage.getItem('fibInflate')) || 1;
const ALL = Array.from({ length: INFLATE }, (_, k) => BASE.map((c) => k === 0 ? c :
  { ...c, id: 'FIB-' + (1000 + k * 100 + Number(c.id.slice(-3))), name: c.name + ' #' + k })).flat();
export const CASES = ALL.map(/* …existing mapper… */);
```

Then run `localStorage.setItem('fibInflate','10')` in the browser and reload. Expect:
- No island, label or pin overlap on the map.
- Browse starts with 24 cards in the DOM.
- Search responds in under 50 ms.
- Scrolling stays smooth (60 fps or better).

Afterwards, run `localStorage.removeItem('fibInflate')` and restore `model.js`. Make a backup of
`model.js` before editing.

## Industry scale test (temporary — revert afterwards)
Back up `model.js`, then replace the `CASES` line with a version that, when
`localStorage.fibInd = N`, pushes N rows `{ name: "Synthetic 000", match: ["synthetic 000"] }` (no
colours, no icon) into `VERTICALS`, inflates the cases 10× and gives each copy a synthetic
industry. Try N = 30 and N = 100. Expect:
- Board: one tile per industry, each with a distinct generated colour; scrolling stays smooth.
- Map: no blob or flag overlaps (check with `isPointInFill` on the island paths and bounding-box
  tests on the flags), the chart scrolls and opens centred on Harbour HQ, motion starts paused
  past 24 islands, and a pin still sails to its case.
- The top-bar industry select lists every industry.
Afterwards run `localStorage.removeItem('fibInd')` and restore `model.js`.

## Tooling note
The Chrome tool's `navigate` on a hash-only URL sometimes lands on an older history entry. Set
`location.hash` from a script instead when the exact route matters.


The Chrome tool blocks script output while the page URL has a query string, so it shows
"[BLOCKED: Cookie/query string data]". Store results in `window.__res`, navigate to `#/`, then read
`window.__res` back with `=` replaced.

## Final
- `git status` shows only the intended files, with nothing staged.
