/* Chain Reaction: the game's content, built from the case data (never hand-written per case).
   Pure module, no React. See CLAUDE.md "Chain Reaction" and src/game/engine.js for the rules.

   - Question  = a case's own dilemma: its trigger sentence and 3 of its scored company decisions
                 (the best one plus two that scored lower). Same options as "Your call".
   - Shock     = a disruption case. It hits the stage where its trigger started (from flow.js).
   - Boost     = an improvement case. It lands on the stage its change improved most.
   Stages are the Source → Make → Move → Sell columns that flow.js already assigns. */
import { CASES, caseById, isImprovement, scoredCompanyDecisions } from "../data/model.js";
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

/* A case is a usable dilemma when at least one scored option is strictly below the best. */
export function hasQuestion(c) {
  const sc = scoredCompanyDecisions(c).map((d) => c.scores[d.decision_no].overall);
  return sc.length >= 2 && Math.min(...sc) < Math.max(...sc);
}

/* One question from a case: a best-scored option plus up to two lower ones, in random order.
   `rnd` is the game's seeded random (0..1). Serializable: plain strings and numbers only. */
export function makeQuestion(caseId, rnd) {
  const c = caseById(caseId);
  const opts = scoredCompanyDecisions(c).map((d) => ({
    no: d.decision_no,
    text: d.Description || d.Action || `Decision ${d.decision_no}`,
    action: d.Action && d.Action !== d.Description ? d.Action : "",
    score: c.scores[d.decision_no].overall,
  }));
  const best = Math.max(...opts.map((o) => o.score));
  const tops = opts.filter((o) => o.score === best);
  const lower = opts.filter((o) => o.score < best);
  const pick = (arr) => arr.splice(Math.floor(rnd() * arr.length), 1)[0];
  const chosen = [pick(tops.slice())];
  const pool = lower.slice();
  while (chosen.length < 3 && pool.length) chosen.push(pick(pool));
  const shuffled = [];
  while (chosen.length) shuffled.push(pick(chosen));
  return {
    caseId,
    title: shortName(c),
    industry: industryStyle(c).name,
    text: caseText(c),
    options: shuffled,
    best: shuffled.findIndex((o) => o.score === best),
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
  const shocks = [], boosts = [];
  const take = (c) => {
    if (hasQuestion(c)) stagesOf(c).forEach((s) => { if (!byStage[s].includes(c.id)) byStage[s].push(c.id); });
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
  return { byStage, shocks, boosts, topped: added.size, playable, size: ids.size };
}
