# Task log — done and backlog

Running record of what has been built and what is still open. Update it
whenever a task is finished or a new one is agreed: move rows from
**Backlog** to **Done** (with the date and pull request) and add new rows at
the bottom of the right table. IDs are never reused: done tasks are `T##`,
open items are `O##`.

Last updated: 2026-12-21

## Done

| ID | Task | Details | Area | PR | Completed |
|---|---|---|---|---|---|
| T01 | Bring working branch up to date with main | Synced with latest main and built on the Phase 3 voyage-page work (#6), where Your call / Impact / Route live. | Setup | #7 | 2026-11-29 |
| T02 | Turn "Your call" into a multiple-choice quiz | Replaced the free-text box with MCQ options (the company's scored decisions): right/wrong, every option's score, "Guess again", jump to Decision lab. | Case page | #7 | 2026-11-29 |
| T03 | Show Impact headline numbers for all 21 cases | Four stat tiles per case (some with before/after bars) in `src/data/impact.js`, ported from the prototype. Hand-entered — see O3. | Case page | #7 | 2026-11-29 |
| T04 | Redesign "The route" as a simple flow diagram | Small stop boxes in Source → Make → Move → Sell columns, animated links, 3-step timeline (normal → trigger → effect). Logic in `src/data/flow.js`. Vertical on phones. | Case page | #7 | 2026-11-29 |
| T05 | Hide Normal KPI conditions from the route | KPIs and long narrative moved into collapsed folds in Case file. | Case page | #7 | 2026-11-29 |
| T06 | Make the case page full width | Content column 820px → 1180px (prototype width), prototype section headings. | Layout | #7 | 2026-11-29 |
| T07 | Remove unused code | Prediction-notes state, `KVList`, dead CSS from the old layout. | Code quality | #7 | 2026-11-29 |
| T08 | Collapsible top bar, closed by default | Islands fill the screen; floating "Menu" button (shows active difficulty filter as a badge) opens it, "Hide" closes it; hidden bar not reachable by Tab. | Navigation | #7 | 2026-11-29 |
| T09 | Move the map compass | Moved down so the Menu button doesn't cover it. | Navigation | #7 | 2026-11-29 |
| T10 | Research a free supply chain facts API | None suitable (only general trivia or paid freight-data APIs); chose a bundled, hand-written facts file. | Facts | — | 2026-11-30 |
| T11 | Draft sample facts for review | 10 sample facts with concept tags and sources, for tone approval. | Facts | — | 2026-11-30 |
| T12 | Write the full fact set | 40 short facts with sources in `src/data/facts.js`, 20 concepts with one-line explanations. | Facts | #8 | 2026-12-07 |
| T13 | Add "You're learning" concept line | Names the concept each fact teaches, only where one fits (39 of 40 facts). | Facts | #8 | 2026-12-07 |
| T14 | Add "See it happen" case links | Every one of the 21 cases is linked by at least one fact. | Facts | #8 | 2026-12-07 |
| T15 | Show facts across the dashboard | Sea chart (floating card), Logbook (banner), every case page, "no data yet" fallbacks. A "no cases match" placement isn't possible: filters fade cards, never hide them. | Facts | #8 | 2026-12-07 |
| T16 | Make the map fact card minimisable | × shrinks it to a "Did you know?" pill; the pill reopens with a new fact. | Facts | #8 | 2026-12-07 |
| T17 | Fix repeated-fact bug | Never the same fact twice in a row (verified over 20 reloads). | Facts | #8 | 2026-12-07 |
| T18 | Re-open facts work as a new PR | #7 merged before the facts commit was pushed; rebased onto main as #8. | Setup | #8 | 2026-12-07 |
| T19 | Test in the browser | All 21 cases at 1440px and 390px; no console errors. | Testing | #7, #8 | 2026-12-07 |
| T20 | Update CLAUDE.md | Documented impact.js, flow.js, facts.js, each case-page section, top bar and facts behaviour. | Docs | #7, #8 | 2026-12-07 |
| T21 | Explain and verify the Impact numbers | Hand-picked from workbook text into `impact.js`; all 84 numbers found in their case's workbook text. | Data | — | 2026-12-07 |
| T22 | Keep this task log in the repo | Added `TASKS.md` so the done/backlog record survives between sessions. | Docs | — | 2026-12-11 |
| T23 | Island map that scales to 40-50 cases | Same-size islands laid out automatically (second ring past 12 industries), a dot per case in its difficulty colour, case-count badge, hover tooltip per difficulty, nearest-neighbour shipping lanes, click to zoom into an island and see its ports, "← All islands"/Esc, back from a case lands on the same island, mist over unopened islands. New industries get their own island automatically. No stars (user's call). Tested with 50 cases / 17 industries / 20 on one island. | Sea chart | branch `claude/island-map` | 2026-12-11 |
| T24 | Smoother, faster sea chart | Zooming no longer redraws the whole map (it caused the flicker); ship and camera move together, so opening an island takes about 1 s instead of 1.8 s; shorter sail to a port; the map stays loaded under an open case so going back is instant; background animations pause while the camera moves. | Sea chart | branch `claude/island-map` | 2026-12-11 |
| T25 | Lighter sea chart graphics | Removed 5 decorations (agreed with the user) that cost the most to draw: island drop shadows, drifting light ripples, map grid lines, sparkles, and pulsing surf rings. Work per frame roughly halved (zoom ~51-62 ms → ~25 ms, idle ~39-48 ms → ~18 ms in a test browser). | Sea chart | branch `claude/island-map` | 2026-12-11 |
| T26 | "ChainQuest" name on the sea chart | Added the name under the compass (world view only; it fades out with the compass when an island is open). | Sea chart | branch `claude/island-map` | 2026-12-11 |
| T27 | Help page | "Help" in the top bar now opens a page: getting started, reading the map, the case page sections, keyboard shortcuts, a notice that the comics were made with AI (also a small note on each case's comic), and a feedback section. | Help | branch `claude/island-map` | 2026-12-11 |
| T28 | Impact numbers for the 20 new cases | Four tiles each for FIB-022..041 in `src/data/impact.js` (80 tiles), taken from each sheet's scale, disruption details, KPIs and decision actions. Every number checked against its case text; all 41 cases now show Impact tiles in the browser, no console errors. | Case page | branch `claude/impact-new-cases` | 2026-12-15 |
| T29 | Bring CLAUDE.md up to date for 41 cases | Case count 21 → 41, the two workbooks (`data/source1.xlsx`, `source2.xlsx`) and the new `npm run extract` command, Impact coverage, current extractor warnings. | Docs | branch `claude/impact-new-cases` | 2026-12-15 |
| T30 | "Did you know?" facts change every 10 seconds | Each fact card swaps to a new fact every 10 s (first 20 s, shortened at the user's request), with a thin countdown bar. Pauses while the mouse is over it, on keyboard focus, or when the tab is hidden (no pause button: the user's call). Case pages show that case's facts first, then others; no repeats until a card has shown everything. | Facts | branch `claude/impact-new-cases` | 2026-12-15 |
| T31 | Facts for the 20 new cases | 24 new facts with sources for FIB-022..041 (64 in total) and two new concepts, Responsible sourcing and Traceability. All 41 cases now have at least one linked fact. | Facts | branch `claude/impact-new-cases` | 2026-12-15 |
| T32 | Make "Follow the flow" easier to follow | No more auto-play: students step with Back/Next or ← →, with "Step N of M". On "How it spread", stops turn red one by one along the links and a "How it spread" list shows the order. New 4th step "How they responded" shows the top-scoring decision and where it acted, behind a spoiler card until the quiz is answered. Step text now up to 3 full sentences. Also fixed "Node 1 (Supplier)" labels showing as "Node 1" (FIB-023). Checked all 41 cases in the browser. | Case page | branch `claude/route-walkthrough` | 2026-12-15 |
| T33 | Reorder the case page sections | Now Comic → The damage in numbers → Follow the flow → Alarm! What do you do first? → Decision lab → Case file (top section nav and Help page match). The route's spoiler card now says the quiz is below. | Case page | branch `claude/route-walkthrough` | 2026-12-15 |
| T34 | Section links match the headings | The sticky links at the top of a case page now use the section headings ("The damage in numbers", "Follow the flow", "Alarm! What do you do first?"; improvement cases "The payoff in numbers", "Which move would you back?"), from one shared list. The Help page uses the same names. | Case page | branch `claude/route-walkthrough` | 2026-12-15 |
| T60 | Chain Town, level "One road, one problem" | New 3D game at `#/town` (three.js, code in `src/town/`), replacing the unmerged board game, which stays in `backup/board-game`. First level, about a single point of failure (FIB-007): Watch → Guess → See → Fix → Name it, with picture answers and no numbers. "Play Chain Town" button on the map and "Play" in the top bar. Checks: `node scripts/town-check.mjs`. | Game | branch `feature/dashboard-scalable-ui` | 2026-12-21 |
| T61 | Chain Town: all nine levels and the level map | One new idea per level, and every fix stays in the town: supply chain (FIB-007), single point of failure (FIB-007), two suppliers (FIB-001), buffer stock (FIB-009), bullwhip effect (FIB-010), chokepoint (FIB-018), traceability (FIB-041), stock visibility (FIB-002), and a storm that tests everything (FIB-005). Finished levels get a tick. (was O61) | Game | branch `feature/dashboard-scalable-ui` | 2026-12-21 |
| T62 | Chain Town: live view and free play | "Live view" shows the town as a glowing map with one digital tool per level, e.g. supplier alert, shared sales, batch codes. Free play: cause any of eight troubles, take any protection away, and see what happens. (was O62) | Game | branch `feature/dashboard-scalable-ui` | 2026-12-21 |
| T63 | Chain Town: teaching around the game | "Just watch" plays all levels by itself for a projector, a printable page with the nine ideas, a "Play this idea" button on the eight case pages the game uses, and a Help section. (was O63) | Game | branch `feature/dashboard-scalable-ui` | 2026-12-21 |
| T64 | Chain Town works on phones and without 3D | Phone layout, keyboard only, reduced motion, optional sound (off at first), and a drawn town where the browser has no WebGL. (was O64) | Game | branch `feature/dashboard-scalable-ui` | 2026-12-21 |
| T65 | Chain Town: one engine for any product | Roads, look, buildings and products come from small lists, so a game about a case is one content file. The nine burger levels behave exactly as before (compared step by step). | Game | branch `feature/dashboard-scalable-ui` | 2026-12-21 |
| T66 | Chain Town: trial of four case games | Avocados (FIB-012, second region), phone batteries (FIB-014, test and find the bad box), cobalt (FIB-028, look behind the supplier, calm), freight train (FIB-021, early sensor, calm). "Play this case" on their pages. Waiting for feedback before the rest. | Game | branch `feature/dashboard-scalable-ui` | 2026-12-21 |

## Backlog

| ID | Task | Details | Area | Status | Priority | Next step |
|---|---|---|---|---|---|---|
| O1 | Fact-check commonly quoted figures | Renesas ~40% of car microcontrollers (2011); ~30,000 parts in a car; almost all exported bananas are Cavendish. From the new facts: palm oil in close to half of supermarket products (WWF); Jif made mainly at one Lexington plant; Foxconn Longhua's headcount ("hundreds of thousands"). Edit in `src/data/facts.js`. | Facts | To do | High | Before students use the dashboard |
| O2 | Review all facts and Impact tile labels | Read the 64 facts and 164 Impact tiles (41 cases) against their source/case. FIB-032, FIB-033 and FIB-035 have few hard numbers in their sheets, so their tiles lean on dates and counts — worth a closer look. | Content review | To do | Medium | |
| O3 | Decide: move headline numbers into Excel? | Add a small "Headline numbers" table to each case sheet so editing Excel updates the Impact tiles (today `impact.js` is edited by hand). | Data | Decision needed | Medium | Decide yes/no |
| O4 | Fill missing disruption details for FIB-020 and FIB-021 | Extractor flags both sheets as missing disruption details. | Data | To do | Medium | Update `data/source.xlsx`, then `npm run extract` |
| O5 | Impact numbers + a fact for every new case | New cases need 4 rows in `impact.js` (or the Excel table, if O3) and ideally a linked fact in `facts.js`. | Process | Ongoing | Low | Each time a case is added |
| O6 | Comic artwork for remaining cases | Cases without a comic folder show generated placeholder panels. | Content | Backlog | Low | Add `public/comics/<id>/`, then `npm run extract` |
| O7 | (Optional) Remember top-bar open/closed state | Top bar always starts closed on page load. | Navigation | Backlog | Low | |
| O8 | Bigger ports on phones for crowded islands | With ~20 cases on one island, ports are small to tap on a phone (fine on desktop). | Sea chart | Backlog | Low | |
| O9 | Add the feedback form link | Paste the form URL into `FEEDBACK_URL` in `src/components/HelpPage.jsx`; until then the button reads "Form link coming soon". | Help | Waiting on link | High | |
| O10 | Fix the FIB-026 "Cost" KPI in the workbook | FIB-026 is Nestlé and cocoa, but its Cost KPI says "Historical cobalt price…" — likely a copy-paste slip (the figures look like cocoa prices). Not used on the Impact tiles. | Data | To do | Low | Fix in `data/source2.xlsx`, then `npm run extract` |
| O11 | Impact summary rows missing for FIB-022..041 | The extractor reports two decisions per new case with no matching impact-summary row (e.g. FIB-035: decisions 9 and 11). | Data | To do | Low | Check the sheets, then `npm run extract` |
| O12 | Per-stop "why" captions on the route | Show a short reason next to each stop as it changes. Automatic for ~15 cases whose "Affected nodes" text names a reason per stop; the other ~24 need a hand-written `route.js` (like `impact.js`) or the workbook rewritten in the "Node 1 – …: reason" style. Not part of this round (the user picked steps, spreading and the response step). | Case page | Backlog | Medium | Decide hand-written file vs. workbook |
| O60 | Chain Town: Kenney 3D models | Optional: the game is finished with models built in code. The kits must be downloaded in a browser (kenney.nl blocks automated access); about 25 models would go into `public/town/models/`. | Game | Waiting on download | Low | Decide if still wanted |
| O65 | Chain Town: try it with students | Let 2-3 students who don't know the cases play levels 1-3 and note where they get stuck. Also try it on a real phone (so far only phone-sized windows in Chrome). | Game | To do | High | Before using it in class |
| O66 | Chain Town: games for the other 36 cases | In three rounds of twelve, then a page with all games. Starts after the user has played the trial (T66). | Game | To do | High | Copy a file in `src/town/games/`, run `node scripts/town-check.mjs` |
