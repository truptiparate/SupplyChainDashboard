/* Chain Reaction: the game's content, built from the case data (never hand-written per case).
   Pure module, no React. See CLAUDE.md "Chain Reaction" and src/game/engine.js for the rules.

   - Question  = a case's own dilemma: its trigger sentence and 3 of its scored company decisions
                 (the best one plus two that scored lower). Same options as "Your call".
                 Some case spaces ask "guess the number" instead, from the case's Impact tiles.
   - Shock     = a disruption case. It hits the stage where its trigger started (from flow.js).
   - Boost     = an improvement case. It lands on the stage its change improved most.
   Stages are the Source → Make → Move → Sell columns that flow.js already assigns. */
import { CASES, caseById, isImprovement, scoredCompanyDecisions, overallKey } from "../data/model.js";
import { buildFlow, STAGES } from "../data/flow.js";
import { IMPACT } from "../data/impact.js";
import { industryStyle } from "../data/industries.js";

/* Stage colours are data (like TIERS). Checked with the dataviz validator against both theme
   surfaces (#0D1628 and #FFFFFF): all checks pass, worst colour-blind pair is in the 6–8 band, so
   a stage is never shown by colour alone — always with its icon and name. */
export const STAGE_STYLE = [
  { name: "Source", icon: "mountain", hex: "#B98316", hint: "raw materials and suppliers" },
  { name: "Make", icon: "factory", hex: "#C45AA8", hint: "factories and production" },
  { name: "Move", icon: "truck", hex: "#3A8FD8", hint: "shipping, ports and warehouses" },
  { name: "Sell", icon: "cart", hex: "#3FA37A", hint: "stores and customers" },
];
if (STAGE_STYLE.length !== STAGES.length) throw new Error("STAGE_STYLE must match flow.js STAGES");

// buildFlow's placeholder lines when a sheet has no narrative: not worth showing in a card
const FALLBACK = /^(Something breaks at the start|The chain works, but not well|The change lands on these|Goods move through every|The damage spreads downstream|The whole chain runs faster)/;

const ABBR = /\b(No|St|Mr|Mrs|Ms|Dr|Inc|Co|Ltd|vs|Jr|approx|Fig|ca)\.$/i;

export const shortName = (c) => String(c.name || c.id).split(/\s+[—–]\s+|\s+-\s+/)[0].trim();

/* First sentence of a narrative field, without splitting on "U.S." or "Mr." style dots. */
export function lead(text, max = 190) {
  const t = String(text || "").replace(/\s+/g, " ").trim();
  if (!t || FALLBACK.test(t)) return "";
  let s = t;
  const re = /[a-z0-9)%][.!?;](?=\s+[A-Z0-9("“])/g;
  for (let m; (m = re.exec(t)); ) {
    const end = m.index + 2;
    if (end < 30 || ABBR.test(t.slice(0, end))) continue;
    s = t.slice(0, end);
    break;
  }
  s = s.replace(/;$/, ".");
  return s.length > max ? s.slice(0, max - 1).replace(/\s+\S*$/, "") + "…" : s;
}

/* The story line on a card: the raw trigger (or, for improvements, the change) sentence. */
function caseText(c) {
  const story = (isImprovement(c) ? c.improvement : c.disruption) || [];
  const field = (re) => story.find((s) => re.test(s.label))?.value;
  const raw = isImprovement(c)
    ? field(/integrat|solution/i) || field(/problem/i)
    : field(/trigger/i) || field(/effect/i);
  if (raw) return lead(raw);
  const f = buildFlow(c);
  return lead(f.moments[1]?.text) || lead(f.moments[2]?.text) || "";
}

/* A case's own narrative field by label (labels vary slightly between sheets). */
function story(c, re) {
  const rows = (isImprovement(c) ? c.improvement : c.disruption) || [];
  return rows.find((s) => re.test(s.label))?.value || "";
}

/* The briefing on a dilemma card, built only from the workbook (never hand-written):
   what happened, why, and what is at stake. For improvements the outcome is held back until the
   reveal (`after`), since "accuracy went to 99%" would give the answer away. */
export function briefing(c) {
  if (isImprovement(c)) {
    const results = story(c, /^results?/i) || story(c, /^effect/i);
    const lift = headline(c, "lift");
    return {
      role: "You're leading the change",
      situation: lead(story(c, /problem/i), 230) || caseText(c),
      why: "",
      stakes: "",
      headline: null,
      after: { text: lead(results, 220), headline: lift },
    };
  }
  return {
    role: "You're in the crisis room",
    situation: lead(story(c, /trigger/i), 230) || caseText(c),
    why: lead(story(c, /root cause/i), 200),
    stakes: lead(story(c, /^effect/i), 200),
    headline: headline(c, "hit"),
    after: null,
  };
}

/* Three ratings that let a player reason about an option: Cost, Risk and Lead time, as written
   in the sheet (brackets dropped, shortened). Missing ratings are left out. */
const CHIP_FIELDS = [["Cost", /^cost$/i], ["Risk", /^risk$/i], ["Lead time", /^lead\s*time$/i]];
function chips(d) {
  return CHIP_FIELDS.map(([label, re]) => {
    const v = field(d, re).replace(/\s*\([^)]*\)/g, "").trim();
    return v && !/^n\/?a$/i.test(v) ? { label, value: clip(v, 28) } : null;
  }).filter(Boolean);
}

function headline(c, prefer) {
  const tiles = IMPACT[c.id] || [];
  const t = tiles.find((x) => x.t === prefer) || tiles[0];
  return t ? { v: t.v, l: t.l } : null;
}

/* Stages a case's flow touches (questions can be asked for any of them). */
const stagesOf = (c) => [...new Set(buildFlow(c).nodes.map((n) => n.stage))].filter((s) => s >= 0);

/* Where a shock hits: the stage its trigger started in (leftmost origin stop). */
function shockStage(c) {
  const f = buildFlow(c);
  const origin = f.moments[1]?.down || [];
  if (!origin.length) return f.nodes[0]?.stage ?? 0;
  return Math.min(...origin.map((i) => f.nodes[i].stage));
}

/* Where a boost lands: the stage most improved by the change. */
function boostStage(c) {
  const f = buildFlow(c);
  const up = f.moments[1]?.up?.length ? f.moments[1].up : f.moments[2]?.up || [];
  if (!up.length) return f.nodes[0]?.stage ?? 0;
  const n = [0, 0, 0, 0];
  up.forEach((i) => n[f.nodes[i].stage]++);
  return n.indexOf(Math.max(...n));
}

/* ---- Fair answers -------------------------------------------------------------------------
   The right answer is the option with the workbook's highest Overall score, but only when that
   is defensible (cases.json is never changed to make it so):
   - no top-scored option may be a mistake by its own notes ("Best when: Never…", Risk "Very
     High", Quality "Collapsed"). In some sheets the score rows look misaligned, e.g. FIB-007
     scores "Wait for DHL" 4.4 while its notes say "Never". Such cases are skipped as dilemmas
     (they still appear as shock/boost cards) and listed by scoreWarnings() so the sheet can be fixed;
   - distractors must score at least GAP below the best, so the answer is clearly ahead. */
export const GAP = 0.3;

// field names inside decision rows are not fixed across sheets: match them by label
const field = (row, re) => {
  const k = Object.keys(row).find((key) => re.test(key));
  return k ? String(row[k] ?? "") : "";
};
const clip = (s, n = 70) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);

/* Why an option is a mistake by its own notes, or "" if it isn't. */
export function badReason(d) {
  const when = field(d, /^best\s*when$/i), risk = field(d, /^risk$/i), quality = field(d, /^quality$/i);
  if (/^\s*(never|not)\b/i.test(when)) return `its "Best when" says "${clip(when)}"`;
  if (/very high|maximi|maximum|catastroph/i.test(risk)) return `its Risk is "${clip(risk, 40)}"`;
  if (/collaps/i.test(quality)) return `its Quality is "${clip(quality, 40)}"`;
  return "";
}

/* The 0–5 score breakdown of a decision, whatever the sheet calls its columns. */
export function scoreParts(c, no) {
  const row = (c.decision_scores || []).find((r) => r.decision_no === no);
  if (!row) return null;
  const num = (re) => {
    const v = row[Object.keys(row).find((k) => re.test(k))];
    return typeof v === "number" ? v : null;
  };
  return {
    cost: num(/^cost$/i),
    resilience: num(/^resilience/i),
    feasibility: num(/^feasib/i),
    speed: num(/^speed/i),
    sustainability: num(/^sustainab/i),
    overall: typeof row[overallKey(row)] === "number" ? row[overallKey(row)] : null,
  };
}

const keyCache = new Map();
/* { ok, tops, lower, best } when the case makes a fair dilemma, else { ok: false, kind, reason }. */
export function answerKey(c) {
  if (keyCache.has(c.id)) return keyCache.get(c.id);
  const opts = scoredCompanyDecisions(c).map((d) => ({ d, score: c.scores[d.decision_no].overall }));
  let key;
  if (opts.length < 2) key = { ok: false, kind: "unscored", reason: "fewer than 2 scored options" };
  else {
    const best = Math.max(...opts.map((o) => o.score));
    const tops = opts.filter((o) => o.score === best);
    const flagged = tops.map((o) => [o, badReason(o.d)]).find(([, r]) => r);
    // compare in hundredths so 4.4 − 4.1 counts as 0.3
    const lower = opts.filter((o) => Math.round((best - o.score) * 100) >= GAP * 100);
    if (flagged) {
      key = { ok: false, kind: "contradiction", reason: `top-scored option "${flagged[0].d.Description}" (${best}) is a mistake by its own notes: ${flagged[1]}` };
    } else if (!lower.length) {
      key = { ok: false, kind: "too-close", reason: `no option scores ${GAP} or more below the best (${best})` };
    } else key = { ok: true, tops, lower, best };
  }
  keyCache.set(c.id, key);
  return key;
}

/* A case is a usable dilemma when its answer key is fair (see above). */
export const hasQuestion = (c) => answerKey(c).ok;

/* Cases whose scores can't be used, with the reason: the list of workbook sheets to check.
   `kind` "contradiction" = the scores disagree with the sheet's own notes (likely misaligned rows). */
export function scoreWarnings(cases = CASES) {
  return cases
    .map((c) => ({ c, key: answerKey(c) }))
    .filter(({ key }) => !key.ok && key.kind !== "unscored")
    .map(({ c, key }) => ({ id: c.id, title: shortName(c), kind: key.kind, reason: key.reason }));
}

/* One question from a case: a best-scored option plus up to two clearly lower ones, in random
   order. `rnd` is the game's seeded random (0..1). Serializable: plain strings and numbers only. */
export function makeQuestion(caseId, rnd) {
  const c = caseById(caseId);
  const key = answerKey(c);
  if (!key.ok) return null;
  const opt = ({ d, score }) => ({
    no: d.decision_no,
    text: d.Description || d.Action || `Decision ${d.decision_no}`,
    action: d.Action && d.Action !== d.Description ? d.Action : "",
    score,
    parts: scoreParts(c, d.decision_no),
    chips: chips(d),
    bestWhen: clip(field(d, /^best\s*when$/i), 200),
  });
  const best = key.best;
  const pick = (arr) => arr.splice(Math.floor(rnd() * arr.length), 1)[0];
  const chosen = [opt(pick(key.tops.slice()))];
  const pool = key.lower.slice();
  while (chosen.length < 3 && pool.length) chosen.push(opt(pick(pool)));
  const shuffled = [];
  while (chosen.length) shuffled.push(pick(chosen));
  return {
    type: "call",
    caseId,
    title: shortName(c),
    industry: industryStyle(c).name,
    text: caseText(c),
    brief: briefing(c),
    options: shuffled,
    best: shuffled.findIndex((o) => o.score === best),
  };
}

/* ---- Guess the number ---------------------------------------------------------------------
   A light, always-true question between the dilemmas, built from a case's Impact tiles
   (src/data/impact.js): "Ever Given: ___ canal fully blocked" with the true value and two values
   of the same kind taken from other cases. So the choices look alike but can't be confused:
   - values are classed by unit (money in the same currency, durations, counts, percentages with
     the same sign), from most to least alike;
   - every pair of choices is at least FAR apart (6 days vs 6 wks is fine, 6–8M vs 6.5M is not).
   Tiles whose value isn't a plain number ("Hours", "10 staff", "20 miles") are never asked. */
const FAR = 1.25;

/* Class keys of a tile value, most alike first, or null when it isn't a plain number. */
export function numberClass(v) {
  const s = String(v || "").replace(/\s+/g, " ").trim();
  if (!/[\d½]/.test(s)) return null;
  const sign = /^[−-]/.test(s) ? "neg" : /^\+/.test(s) ? "pos" : "plain";
  const size = /\d\s*(M|B|bn|k)\+?$/.test(s) ? "big" : "small";
  let m;
  // money never mixes currencies: a lone "£" among "$" values would give the answer away
  if ((m = /^[~+−-]?([$£€])[\d.,–-]+\s*(M|B|bn|k)?\+?$/.exec(s))) return [`money:${m[1]}:${size}`, `money:${m[1]}`];
  if (/^[~+−-]?[\d.,–-]+%$/.test(s)) return [`percent:${sign}`, "percent"];
  if (/^~?[\d½][\d.,–-]*\s*(min|mins|hours?|days?|wks?|weeks?|months?|yrs?|years?)$/i.test(s)) return ["time"];
  if (/^[~+]?\d[\d.,–-]*\s*(M|B|bn|k)?\+?$/.test(s)) return [`count:${size}`, "count"];
  return null;
}

const TIME_DAYS = [[/min/i, 1 / 1440], [/hour/i, 1 / 24], [/day/i, 1], [/wk|week/i, 7], [/month/i, 30], [/yr|year/i, 365]];
/* [low, high] of a value in one base unit (days for durations), so values can be compared. */
function span(v) {
  const s = String(v).replace(/,/g, "");
  const nums = [...s.matchAll(/\d+(?:\.\d+)?|½/g)].map((m) => (m[0] === "½" ? 0.5 : +m[0]));
  const mult = /\d\s*(B|bn)\+?$/.test(s) ? 1e9 : /\d\s*M\+?$/.test(s) ? 1e6 : /\d\s*k\+?$/.test(s) ? 1e3
    : TIME_DAYS.find(([re]) => re.test(s))?.[1] ?? 1;
  return [Math.min(...nums) * mult, Math.max(...nums) * mult];
}
/* Two values are far enough apart when their ranges don't overlap and differ by FAR× or more. */
function far(a, b) {
  const [alo, ahi] = span(a), [blo, bhi] = span(b);
  if (alo <= bhi && blo <= ahi) return false;
  return (alo > bhi ? alo / bhi : blo / ahi) >= FAR;
}
const normValue = (v) => String(v).replace(/[\s~+]/g, "").toLowerCase();

let numberIndex = null;
function numberTilesAll() {
  if (numberIndex) return numberIndex;
  numberIndex = [];
  for (const c of CASES) {
    (IMPACT[c.id] || []).forEach((t, i) => {
      const keys = numberClass(t.v);
      if (keys) numberIndex.push({ caseId: c.id, i, v: t.v, l: t.l, t: t.t, keys });
    });
  }
  return numberIndex;
}

/* Other cases' values a tile can be asked against: the most alike class that still has two
   choices far from the answer and from each other. [] when there is none (the tile isn't asked). */
const poolCache = new Map();
function distractorPool(tile) {
  const id = `${tile.caseId}#${tile.i}`;
  if (poolCache.has(id)) return poolCache.get(id);
  let found = [];
  for (const key of tile.keys) {
    const seen = new Set([normValue(tile.v)]);
    const pool = numberTilesAll().filter((o) => {
      if (o.caseId === tile.caseId || !o.keys.includes(key) || seen.has(normValue(o.v)) || !far(o.v, tile.v)) return false;
      seen.add(normValue(o.v));
      return true;
    });
    if (pool.some((a) => pool.some((b) => far(a.v, b.v)))) { found = pool; break; }
  }
  poolCache.set(id, found);
  return found;
}

/* A case's tiles that can be asked as "guess the number". */
export const numberTiles = (c) => numberTilesAll().filter((t) => t.caseId === c.id && distractorPool(t).length >= 2);
export const hasNumber = (c) => numberTiles(c).length > 0;

export function makeNumberQuestion(caseId, rnd) {
  const c = caseById(caseId);
  const tiles = numberTiles(c);
  if (!tiles.length) return null;
  const pick = (arr) => arr.splice(Math.floor(rnd() * arr.length), 1)[0];
  const tile = pick(tiles.slice());
  const pool = distractorPool(tile);
  // first distractor at random; if nothing left is far from it, start from one that has a partner
  let first = pool[Math.floor(rnd() * pool.length)];
  let rest = pool.filter((o) => far(o.v, first.v));
  if (!rest.length) {
    first = pool.find((a) => pool.some((b) => far(a.v, b.v)));
    rest = pool.filter((o) => far(o.v, first.v));
  }
  const from = (o) => `${shortName(caseById(o.caseId))}: ${o.l}`;
  const chosen = [
    { no: 0, text: tile.v, from: "" },
    { no: 1, text: first.v, from: from(first) },
    ...(() => { const o = pick(rest.slice()); return [{ no: 2, text: o.v, from: from(o) }]; })(),
  ];
  const options = [];
  while (chosen.length) options.push(pick(chosen));
  return {
    type: "number",
    caseId,
    title: shortName(c),
    industry: industryStyle(c).name,
    label: tile.l,
    tile: { v: tile.v, l: tile.l, t: tile.t },
    text: caseText(c), // shown only after the answer: it often states the number
    options,
    best: options.findIndex((o) => o.no === 0),
  };
}

/* Card for a shock or boost case. */
export function makeEvent(caseId, kind) {
  const c = caseById(caseId);
  return {
    kind,
    caseId,
    title: shortName(c),
    industry: industryStyle(c).name,
    stage: kind === "shock" ? shockStage(c) : boostStage(c),
    headline: headline(c, kind === "shock" ? "hit" : "lift"),
    text: caseText(c),
    hasQuestion: hasQuestion(c),
  };
}

/* The pools a game draws from, as case ids (so a game can be saved and resumed).
   Built from the chosen cases; tops up from the whole library when a stage, the shocks or the
   boosts would otherwise be empty or too thin. `topped` = how many outside cases were added. */
export function buildDeck(cases, all = CASES) {
  const ids = new Set(cases.map((c) => c.id));
  const added = new Set();
  const byStage = STAGES.map(() => []);
  const numByStage = STAGES.map(() => []); // cases with "guess the number" tiles, any case kind
  const shocks = [], boosts = [];
  const take = (c) => {
    if (hasQuestion(c)) stagesOf(c).forEach((s) => { if (!byStage[s].includes(c.id)) byStage[s].push(c.id); });
    if (ids.has(c.id) && hasNumber(c)) stagesOf(c).forEach((s) => { if (!numByStage[s].includes(c.id)) numByStage[s].push(c.id); });
    (isImprovement(c) ? boosts : shocks).push(c.id);
  };
  cases.forEach(take);
  const outside = all.filter((c) => !ids.has(c.id));
  const topUp = (need, test) => {
    for (const c of outside) {
      if (!need()) break;
      if (added.has(c.id) || !test(c)) continue;
      added.add(c.id);
      take(c);
    }
  };
  byStage.forEach((pool, s) => topUp(() => pool.length < 2, (c) => hasQuestion(c) && stagesOf(c).includes(s)));
  topUp(() => shocks.length < 2, (c) => !isImprovement(c));
  topUp(() => boosts.length < 2, (c) => isImprovement(c));
  const playable = byStage.every((p) => p.length > 0);
  return { byStage, numByStage, shocks, boosts, topped: added.size, playable, size: ids.size };
}
