/* Builds the "The route" flow diagram for a case: which stops (nodes) exist,
   which column (Source → Make → Move → Sell) each sits in, the links between
   neighbouring columns, and three story "moments" that light nodes up as
   disrupted / under pressure / improved.

   Ported from the prototype's buildFlow()/flowState()
   (https://claude.ai/artifact/VNqAaHhXPiTNPHyouYrQH1). Everything is derived
   from data already in cases.json — node labels/descriptions plus the
   disruption/improvement narrative fields — by keyword matching, so a new
   case gets a diagram with no extra authoring. Pure functions, no React. */
import { isImprovement } from "./model.js";

const STOP = new Set(["node", "with", "from", "that", "this", "other", "group", "level", "supply", "chain", "main", "plus", "into", "their", "global", "primary", "downstream", "critical", "former"]);
const tokens = (s) =>
  (s || "").toLowerCase().replace(/[^a-z0-9\s/&-]/g, " ").split(/[\s/&-]+/)
    .filter((t) => t.length >= 4 && !STOP.has(t))
    .map((t) => t.replace(/(ies|es|s)$/, ""));
const keywords = (name) => tokens(name.split("(")[0]).slice(0, 3);
const mentioned = (node, text) => (node.keys || keywords(node.name)).some((k) => (text || "").toLowerCase().includes(k));

/* Stage keywords decide the column. First match wins, checked Source → Make → Move → Sell. */
export const STAGES = [
  { name: "Source", role: "source", kw: ["supplier", "raw", "material", "farm", "mine", "tier", "orchard", "cell", "component", "fabric", "procurement", "flock", "hen", "ingredient", "crop", "cocoa", "battery", "infrastructure", "sight", "communication", "board", "fuel", "planning", "fleet & asset"] },
  { name: "Make", role: "production", kw: ["manufactur", "plant", "assembly", "process", "fab", "oem", "factory", "production", "mfg", "cutting", "polishing", "verbund", "complex", "mro", "maintenance", "ops", "operation", "design", "software", "coordinator", "firestone", "toyota motor"] },
  { name: "Move", role: "logistics", kw: ["logistic", "distribution", "dc", "depot", "route", "shipping", "ship", "port", "canal", "export", "import", "wholesale", "warehouse", "transport", "terminal", "booking", "freight", "train", "rail", "trader", "inventory", "delivery", "inspection", "regulator"] },
  { name: "Sell", role: "market", kw: ["customer", "consumer", "retail", "store", "dealer", "restaurant", "franchise", "end market", "public", "pharmac", "hospital", "carrier", "foodservice", "driver", "vehicle", "omnichannel", "after-sales", "community", "sales", "contamination", "competitive", "automotive", "authorit", "nhtsa"] },
];
const STRONG_MOVE = ["port", "terminal", "canal", "depot", "logistic", "shipping", "export"];
const hasKw = (s, kw) => {
  s = " " + s.toLowerCase() + " ";
  return kw.some((k) => (k.length <= 3 ? new RegExp("[^a-z]" + k + "[^a-z]").test(s) : s.includes(k)));
};
const GENERIC_ROLE = /^(supplier|suppliers|manufacturer|manufacturers|customer|customers|oem|retailer|retailers)$/i;

/* "Node 1 – Supplier (Philips)" / "N1 — Aisin Seiki ..." -> "Supplier (Philips)" */
export const stripNodePrefix = (label) => String(label || "").replace(/^(Node\s*\d+|N\d+)\s*[:–—-]\s*/i, "").trim();

const firstSentence = (t) => {
  if (!t) return "";
  const m = t.match(/^(.{20,170}?[.;])(\s|$)/);
  return (m ? m[1] : t.slice(0, 160) + (t.length > 160 ? "…" : "")).replace(/;$/, ".");
};

const cache = new Map();

export function buildFlow(c) {
  if (cache.has(c.id)) return cache.get(c.id);
  const nodes = (c.normal_flow_nodes || []).map((n) => ({ name: stripNodePrefix(n.label), desc: n.description || "" }));
  const story = (isImprovement(c) ? c.improvement : c.disruption) || [];

  // A generic role with a list in brackets ("Manufacturer (Nokia & Ericsson)")
  // splits into one stop per named company; otherwise one stop per node.
  const raw = [];
  nodes.forEach((n, i) => {
    const m = n.name.match(/^(.+?)\s*\((.+)\)\s*$/);
    const base = (m ? m[1] : n.name).trim();
    const paren = m ? m[2].trim() : "";
    const parts = paren && GENERIC_ROLE.test(base) && !/\d/.test(paren) ? paren.split(/\s*(?:&|\band\b)\s*/).filter(Boolean) : null;
    if (parts && parts.length > 1 && parts.every((p) => p.split(" ").length <= 3))
      parts.forEach((p) => raw.push({ src: i, title: p, sub: base.toLowerCase().replace(/s$/, ""), desc: n.desc, name: n.name, keys: tokens(p) }));
    else if (parts)
      raw.push({ src: i, title: paren, sub: base.toLowerCase(), desc: n.desc, name: n.name, keys: tokens(paren + " " + base) });
    else
      raw.push({ src: i, title: base.replace(/\s*→\s*/g, " → "), sub: paren, desc: n.desc, name: n.name, keys: tokens(base).slice(0, 3).concat(tokens(paren).slice(0, 2)) });
  });

  // Column (stage) per stop; unknowns inherit from the previous, then the next stop.
  raw.forEach((r) => {
    const baseName = r.name.split("(")[0];
    let s = hasKw(baseName, STRONG_MOVE) && !/manufactur/i.test(baseName) ? 2 : STAGES.findIndex((st) => hasKw(baseName, st.kw));
    if (s < 0) s = STAGES.findIndex((st) => hasKw(r.name, st.kw));
    r.stage = s;
  });
  raw.forEach((r, i) => { if (r.stage < 0) { const p = raw.slice(0, i).reverse().find((x) => x.stage >= 0); r.stage = p ? p.stage : -1; } });
  raw.forEach((r, i) => { if (r.stage < 0) { const n = raw.slice(i).find((x) => x.stage >= 0); r.stage = n ? n.stage : 0; } });
  raw.forEach((r) => { if (!r.sub) r.sub = STAGES[r.stage].role; });
  const used = [...new Set(raw.map((r) => r.stage))].sort((a, b) => a - b);
  const cols = used.map((s) => raw.filter((r) => r.stage === s));
  raw.forEach((r) => { r.col = used.indexOf(r.stage); });

  // Links between neighbouring columns: all-to-all when small, otherwise each
  // stop feeds its nearest neighbours (keeps it readable).
  const edges = [];
  for (let k = 0; k < cols.length - 1; k++) {
    const A = cols[k], B = cols[k + 1], seen = new Set();
    const add = (a, b) => { const key = a + ">" + b; if (!seen.has(key)) { seen.add(key); edges.push({ a: raw.indexOf(A[a]), b: raw.indexOf(B[b]) }); } };
    if (A.length * B.length <= 6) A.forEach((_, i) => B.forEach((_, j) => add(i, j)));
    else {
      const near = (i, n, m) => (n === 1 ? 0 : Math.round((i * (m - 1)) / (n - 1)));
      A.forEach((_, i) => add(i, near(i, A.length, B.length)));
      B.forEach((_, j) => add(near(j, B.length, A.length), j));
    }
  }

  // Story moments, from the narrative fields.
  const find = (re) => story.find((s) => re.test(s.label));
  const all = raw.map((_, i) => i);
  const matchSet = (text) => (!text ? [] : /\ball nodes\b|\ball \w+ nodes\b/i.test(text) ? all : all.filter((i) => mentioned(raw[i], text)));
  let moments;
  if (!isImprovement(c)) {
    const trig = find(/trigger/i), aff = find(/affected/i), eff = find(/effect/i);
    let origin = matchSet(trig && trig.value);
    let hit = matchSet((aff && aff.value) || (eff && eff.value));
    if (!hit.length && !story.length) hit = all.filter((i) => /cause|failure|bearing|burn/i.test(raw[i].name));
    const leftmost = (set) => set.reduce((a, b) => (raw[a].col <= raw[b].col ? a : b));
    if (!origin.length) origin = hit.length ? [leftmost(hit)] : [0];
    if (origin.length > Math.max(1, Math.ceil(raw.length / 2))) origin = [leftmost(origin)];
    hit = [...new Set(origin.concat(hit))];
    moments = [
      { label: "Business as usual", text: "Goods move through every stop as planned.", down: [], tone: "calm" },
      { label: "Trigger event", text: firstSentence(trig && trig.value) || "Something breaks at the start of the chain.", down: origin, tone: "hit" },
      { label: "Effect on the chain", text: firstSentence((aff && aff.value) || (eff && eff.value)) || "The damage spreads downstream.", down: hit, tone: "hit" },
    ];
  } else {
    const prob = find(/problem/i), integ = find(/integrat/i), res = find(/result/i) || find(/effect/i);
    moments = [
      { label: "The problem", text: firstSentence(prob && prob.value) || "The chain works, but not well enough.", up: [], strain: matchSet(prob && prob.value), tone: "calm" },
      { label: "Solution rolled out", text: firstSentence(integ && integ.value) || "The change lands on these stops.", up: matchSet(integ && integ.value), tone: "lift" },
      { label: "Results", text: firstSentence(res && res.value) || "The whole chain runs faster.", up: all, tone: "lift" },
    ];
  }

  const flow = { nodes: raw, cols, edges, moments };
  cache.set(c.id, flow);
  return flow;
}

/* State of every node ("ok" | "down" | "strain" | "up") and link
   ("flow" | "thin" | "cut" | "boost") at one moment. */
export function flowState(f, m) {
  const ns = f.nodes.map(() => "ok"), es = f.edges.map(() => "flow");
  if (m.down) {
    const down = new Set(m.down);
    down.forEach((i) => { ns[i] = "down"; });
    // downstream of a down node, still running: under pressure
    f.edges.forEach((e) => { if (down.has(e.a) && !down.has(e.b)) ns[e.b] = "strain"; });
    f.edges.forEach((e, k) => {
      if (down.has(e.a) || down.has(e.b)) es[k] = down.has(e.a) ? "cut" : "thin";
      else if (ns[e.a] === "strain") es[k] = "thin";
    });
  }
  if (m.strain && m.strain.length) {
    m.strain.forEach((i) => { ns[i] = "strain"; });
    f.edges.forEach((e, k) => { if (ns[e.b] === "strain") es[k] = "thin"; });
  }
  if (m.up) {
    const up = new Set(m.up);
    up.forEach((i) => { ns[i] = "up"; });
    f.edges.forEach((e, k) => { if (up.has(e.a) || up.has(e.b)) es[k] = "boost"; });
  }
  return { ns, es };
}

export const STATE_TXT = { ok: "Operating normally", down: "Disrupted", strain: "Under pressure", up: "Improved" };
