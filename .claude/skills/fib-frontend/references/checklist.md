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
- In the browser, in both themes: a 2- and a 3-player game; a wrong answer then a steal; a shock
  with "Save it!" for two players (the second gets a different question); a boost; the debrief.
- Dice spin then the piece hops space by space before the card opens (sample the DOM over ~2 s).
- Keyboard only: Enter/Space roll, 1–3 answer, Enter continues, Esc closes a resolved card, Tab
  stays inside the card.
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
