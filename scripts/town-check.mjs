/* Checks for Chain Town: node scripts/town-check.mjs
   1. wording: short, no digits, one right answer, real case ids, proof found word for word;
   2. flow, for every level and several starting moments: the problem shows without the fix and
      stays, the unhelpful idea does not help, and with the fix it is solved and stays solved;
   3. free play: each trouble with and without its fix, and random switching never jams the town;
   Every game about one case (src/town/games) goes through the same checks, and also: no two games
   ask the same, its places, products and views exist, and a calm one stays calm;
   4. the lesson steps can always be finished, whatever the student picks. */
import { readFileSync } from "node:fs";
import { LESSONS, TROUBLES, GUARDS, ALL_FIXES, TOOLS } from "../src/town/lessons.js";
import { newTown, step, STEP, build, remove, trouble, mend, HAPPENED } from "../src/town/sim.js";
import { EVENTS, WAITS } from "../src/town/events.js";
import { begin, advance } from "../src/town/lessonFlow.js";
import { inLane, LAYOUTS } from "../src/town/scene/layout.js";
import { viewsOf, anchorsOf } from "../src/town/scene/views.js";
import { WORLDS } from "../src/town/scene/worlds.js";
import { GOODS } from "../src/town/scene/goods.js";
import { GAME_IDS, loadGame } from "../src/town/games/index.js";

let bad = 0;
const ok = (cond, msg) => { if (!cond) { bad++; console.log("  FAIL", msg); } };
const words = (t) => t.split(/\s+/).filter(Boolean).length;
const cases = JSON.parse(readFileSync(new URL("../src/data/cases.json", import.meta.url), "utf8")).cases;

const GAMES = await Promise.all(GAME_IDS.map(loadGame));
const ALL = [...LESSONS, ...GAMES];
const mapOf = (l) => LAYOUTS[l.map || "town"];

console.log("Wording");
const caption = (id, t) => { ok(words(t) <= 14, `${id}: caption over 14 words: "${t}"`); ok(!/\d/.test(t), `${id}: digit in "${t}"`); };
for (const l of ALL) {
  [...l.watch.map((b) => b.text), l.see.waiting, ...l.see.beats.flatMap((b) => [b.text, b.right, b.other]), ...Object.values(l.fix.seen), l.fix.then, l.fix.working, l.fix.done, l.name.line, l.tool?.text, l.find?.hint, l.find?.done, ...Object.values(l.find?.seen || {})].filter(Boolean).forEach((t) => caption(l.id, t));
  for (const q of [l.ask, l.fix, l.find].filter(Boolean)) {
    ok(words(q.text) <= 12 && !/\d/.test(q.text), `${l.id}: question "${q.text}"`);
    if (!q.order) ok(q.options.filter((o) => o.id === q.answer).length === 1, `${l.id}: needs exactly one right answer`);
    q.options.forEach((o) => ok(words(o.text) <= 6 && !/\d/.test(o.text), `${l.id}: answer "${o.text}"`));
  }
  l.fix.options.filter((o) => o.id !== l.fixes[0]).forEach((o) => ok(l.fix.seen[o.id], `${l.id}: no "seen" text for ${o.id}`));
  [...l.watch, l.see].forEach((b) => ok(!b.event || EVENTS[b.event], `${l.id}: unknown event ${b.event}`));
  [l.see.until, l.fix.until].forEach((k) => ok(HAPPENED[k], `${l.id}: unknown check ${k}`));
  ok(!/\bwrong\b/i.test(JSON.stringify(l)), `${l.id}: says "wrong"`);
  const c = cases.find((x) => x.id === l.real.caseId);
  ok(c, `${l.id}: no case ${l.real.caseId}`);
  const text = JSON.stringify(c);
  l.real.proof.forEach((p) => ok(text.includes(JSON.stringify(p).slice(1, -1)), `${l.id}: proof not in workbook: "${p}"`));
  // every number in the story must also be in the proof
  const nums = (`${l.real.story} ${l.real.after}`.match(/\d[\d.,]*\d|\d/g) || []).filter((n) => !l.real.proof.join(" ").includes(n));
  ok(!nums.length, `${l.id}: numbers without proof: ${nums}`);
}
console.log("Games");
const WAY_FIX = { source: "source2", check: "check", behind: "look", sensor: "sensor" };
const HARSH = /\b(dead|deaths?|dies?|died|kill\w*|victims?|child\w*|kids?|blood|injur\w*|hurt|suicides?|explo\w*|burn\w*|bod(y|ies)|crash\w*)\b/i;
const once = (what, list) => list.forEach((x, i) => ok(list.indexOf(x) === i, `two games have the same ${what}: ${x}`));
for (const g of GAMES) {
  const map = mapOf(g), views = viewsOf(map), spots = anchorsOf(map);
  ok(LAYOUTS[g.map] && WORLDS[g.world], `${g.id}: unknown map or world`);
  Object.entries(g.goods).forEach(([k, v]) => ok(GOODS[v] && (k !== "box" || GOODS[v].sign), `${g.id}: product ${v} is missing or has no shop sign`));
  ok(g.fixes.includes(WAY_FIX[g.way]), `${g.id}: the fix does not belong to the way "${g.way}"`);
  [...g.watch.map((b) => b.focus), g.ask.focus, g.see.focus, ...g.see.beats.map((b) => b.focus), g.fix.focus, g.fix.build, g.find?.focus].filter(Boolean).forEach((v) => ok(views[v], `${g.id}: unknown view ${v}`));
  [...g.fix.options, ...(g.find?.options || [])].forEach((o) => ok(spots[o.spot], `${g.id}: unknown spot ${o.spot}`));
  g.find?.options.filter((o) => o.id !== g.find.answer).forEach((o) => ok(g.find.seen[o.id], `${g.id}: no "seen" text for ${o.id}`));
  if (g.calm) { const said = JSON.stringify({ ...g, real: 0 }).match(HARSH); ok(!said, `${g.id}: a calm game says "${said?.[0]}"`); }
}
once("question", ALL.map((l) => l.ask.text));
once("way, world and product", GAMES.map((g) => `${g.way} ${g.world} ${g.goods.box}`));
once("title", ALL.map((l) => l.title));
console.log(`  ${GAMES.length} games: ${GAMES.map((g) => g.id).join(", ")}`);
TROUBLES.forEach((t) => { [t.ok, t.bad].forEach((x) => caption(t.key, x)); ok(GUARDS[t.guard] && ALL_FIXES[t.guard], `${t.key}: unknown guard`); });
ok(TOOLS.length === 8, "one digital tool per level from the second on");

const run = (st, seconds, each) => { for (let i = 0; i < seconds / STEP; i++) { step(st); each?.(st); st.events.length = 0; } return st; };
/* Seconds until `test` is true, or null. */
function until(st, test, max, each) { for (let i = 0; i < max / STEP; i++) { step(st); each?.(st); st.events.length = 0; if (test(st)) return i * STEP; } return null; }
const f1 = (n) => (n == null ? "never" : `${n.toFixed(1)}s`);
function closest(st) { // tightest spacing between trucks going the same way
  let d = Infinity;
  const p = st.trucks.map((t) => inLane(st.map.PATHS[t.path], t.s, t.dir));
  p.forEach((a, i) => p.forEach((b, j) => { if (j > i && a.dx * b.dx + a.dz * b.dz > 0.9) d = Math.min(d, Math.hypot(a.x - b.x, a.z - b.z)); }));
  return d;
}

console.log("Healthy towns never run dry");
for (const l of [...ALL.slice(1), { id: "all fixes", has: ALL_FIXES }]) {
  let dry = 0, lack = 0, tight = Infinity;
  run(newTown(l.has, mapOf(l)), 240, (s) => { if (s.shops.some((n) => n === 0)) dry++; if (s.lack > 1) lack++; tight = Math.min(tight, closest(s)); });
  ok(dry === 0, `${l.id}: a shop was empty for ${f1(dry * STEP)}`);
  ok(lack === 0, `${l.id}: the maker lacked goods for ${f1(lack * STEP)}`);
  console.log(`  ${l.id}: tightest truck spacing ${tight.toFixed(2)}`);
}

console.log("Levels and games");
for (const l of ALL) {
  const seen = [], solved = [], waits = [];
  for (const start of [1.5, 6, 11, 17, 24, 33, 47]) {
    const st = run(newTown(l.has, mapOf(l)), start);
    for (const b of l.watch) {
      if (b.event) { EVENTS[b.event](st); const w = until(st, HAPPENED[WAITS[b.event]] || (() => true), 40); ok(w != null, `${l.id}: ${b.event} never happened`); waits.push(w); }
      run(st, 2);
      ok(!HAPPENED[l.see.until](st) || start < 0, `${l.id}: the answer can be seen before the question (start ${start})`);
    }
    if (l.see.event) EVENTS[l.see.event](st);
    const a = until(st, HAPPENED[l.see.until], 90);
    ok(a != null, `${l.id}: "${l.see.until}" never happened`);
    seen.push(a);
    run(st, 25);
    ok(HAPPENED[l.see.until](st), `${l.id}: the problem went away without a fix (start ${start})`);
    l.fixes.forEach((k) => { build(st, k); run(st, 1); });
    const b = until(st, HAPPENED[l.fix.until], 90);
    ok(b != null, `${l.id}: "${l.fix.until}" not reached after the fix (start ${start})`);
    solved.push(b);
    // it stays solved, also with the trouble still there. The stockroom only has to last a while.
    let back = 0;
    run(st, l.id === "stockroom" ? 12 : 90, (s) => { if (HAPPENED[l.see.until](s) && l.see.until !== "shipsWait" && l.see.until !== "sourceOpen" && l.see.until !== "mixed") back++; if (l.n !== 1 && l.see.until.startsWith("shop") && s.shops.some((n) => n === 0)) back++; });
    ok(back === 0, `${l.id}: the problem came back for ${f1(back * STEP)} (start ${start})`);
  }
  const span = (x) => `${f1(Math.min(...x))} to ${f1(Math.max(...x))}`;
  console.log(`  ${l.n || "game"} ${l.id}: ${waits.length ? `event after ${span(waits)}, ` : ""}problem after ${span(seen)}, solved after ${span(solved)}`);
}

console.log("Free play");
/* With its fix a trouble must not empty a shop; without it, its own damage must show. */
const DAMAGE = { road: "shopsEmpty", halt: "shopsEmpty", late: null, bull: "flooded", canal: "shopsEmpty", bad: "shopsEmpty", blind: "shopForgotten", dark: "shopsEmpty" };
for (const t of TROUBLES) {
  const safe = run(newTown(ALL_FIXES), 12);
  safe.free = true;
  trouble(safe, t.key);
  let dry = 0;
  run(safe, 150, (s) => { if (s.shops.some((n) => n === 0)) dry++; });
  ok(dry === 0, `${t.key} with ${t.guard}: a shop was empty for ${f1(dry * STEP)}`);
  const open = newTown(ALL_FIXES);
  open.free = true;
  remove(open, t.guard);
  run(open, 12);
  trouble(open, t.key);
  let hit = null;
  if (DAMAGE[t.key]) hit = until(open, HAPPENED[DAMAGE[t.key]], 160);
  else { let worst = 0; run(open, 40, (s) => { if (s.shops.some((n) => n === 0)) worst++; }); hit = worst ? worst * STEP : null; ok(!open.broke.late, "the chickens should go home by themselves"); }
  ok(hit != null, `${t.key} without ${t.guard}: no damage`);
  console.log(`  ${t.key}: safe with ${t.guard}, damage without it after ${f1(hit)}`);
}
// anything goes: random switching, then repair everything. The town must always recover.
let seed = 11;
const rnd = (n) => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return (seed >> 8) % n; };
let slowest = 0;
for (let game = 0; game < 40; game++) {
  const st = newTown(ALL_FIXES);
  st.free = true;
  for (let k = 0; k < 14; k++) {
    const t = TROUBLES[rnd(8)];
    if (rnd(2)) { if (st.broke[t.key]) mend(st, t.key); else trouble(st, t.key); } else if (st.has[t.guard]) remove(st, t.guard); else build(st, t.guard);
    run(st, 1 + rnd(14));
    ok(st.trucks.length <= 12 && st.ships.length <= 7, `too many vehicles: ${st.trucks.length}, ${st.ships.length}`);
  }
  TROUBLES.forEach((t) => { mend(st, t.key); build(st, t.guard); });
  const s = until(st, (x) => HAPPENED.shopsStocked(x) && x.lack === 0, 120);
  let dry = 0;
  run(st, 30);
  run(st, 60, (x) => { if (x.shops.some((n) => n === 0)) dry++; });
  ok(s != null && dry === 0, `game ${game}: did not recover (${f1(s)}, dry ${f1(dry * STEP)})`);
  slowest = Math.max(slowest, s ?? 0);
}
console.log(`  40 random games: all recover, slowest after ${f1(slowest)}`);
ok(JSON.stringify(run(newTown(ALL_FIXES), 60)) === JSON.stringify(run(newTown(ALL_FIXES), 60)), "same start must give the same result");

console.log("Lesson steps");
for (const l of ALL) for (const g of l.ask.options) for (const f of l.fix.options) {
  let s = begin(), n = 0;
  while (s.phase !== "name" && n++ < 80) {
    if (!s.ready) s = advance(s, { type: "ready" }, l);
    else if (s.phase === "guess") s = advance(s, { type: "answer", id: g.id }, l);
    else if (s.phase === "again") s = advance(s, { type: "answer", id: l.ask.answer }, l);
    else if (s.phase === "fix") s = advance(s, { type: "fix", id: s.pick && s.pick !== l.fixes[s.built - 1] ? l.fixes[s.built] : s.built ? l.fixes[s.built] : f.id }, l);
    else if (s.phase === "find") s = advance(s, { type: "fix", id: l.find.options[s.tried.length].id }, l);
    else s = advance(s, { type: "next" }, l);
  }
  ok(s.phase === "name", `${l.id}: stuck in ${s.phase} after guess ${g.id}, fix ${f.id}`);
}
console.log(bad ? `\n${bad} problem(s)` : "\nAll checks passed");
process.exit(bad ? 1 : 0);
