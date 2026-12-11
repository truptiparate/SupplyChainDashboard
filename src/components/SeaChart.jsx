import { useEffect, useRef, useState } from "react";
import { TIERS } from "../data/model.js";
import { isImprovement } from "../data/model.js";
import { industryStyle, industriesOf } from "../data/industries.js";
import { ICONS } from "./Icon.jsx";
import { layoutIslands, ISL_R } from "../lib/islandLayout.js";

/* =====================================================================
   Sea chart — replaces the card grid as the landing view.
   Industries are islands, cases are pins, a ship sails to whichever pin you
   click before the case opens. Ported from the "Supply Chain Expedition"
   prototype (https://claude.ai/artifact/VNqAaHhXPiTNPHyouYrQH1), trimmed of
   its gamification layer (no stars/XP/locking — every pin is always open;
   that prototype's own caseOpen()/tierOpen() already returned true
   unconditionally, so this isn't a behavior change, just removing dead UI
   for it). Built the same way the prototype builds it — one imperative pass
   over a raw SVG DOM tree inside an effect — rather than as declarative JSX,
   because the layout (blob-shaped islands, curved sea lanes, animated
   traffic riding along them) is procedural and much easier to port
   faithfully this way than to re-derive as a JSX tree.
   ===================================================================== */

const NS = "http://www.w3.org/2000/svg";

// Island positions are generated from the data (src/lib/islandLayout.js); no industry is
// placed by hand, so any number of industries fits — the chart grows and scrolls.
const BOX = ["#E3553D", "#FFC83D", "#4FA8F0", "#5CC98A", "#B07AD9", "#F2994A"];

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function reduceMotion() {
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}
function rng(seed) {
  let s = 0;
  for (const ch of seed) s = (s * 31 + ch.charCodeAt(0)) >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
function blobPath(cx, cy, r, seed) {
  const R = rng(seed), n = 14, pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, k = 0.78 + R() * 0.38;
    pts.push([cx + Math.cos(a) * r * k * 1.15, cy + Math.sin(a) * r * k * 0.9]);
  }
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    d += ` C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(1)},${(p1[1] + (p2[1] - p0[1]) / 6).toFixed(1)} ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(1)},${(p2[1] - (p3[1] - p1[1]) / 6).toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d + "Z";
}
function el(tag, attrs = {}, parent) {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
}
function bars(t) {
  return `<svg class="sc-sig" viewBox="0 0 16 12" aria-hidden="true">${[0, 1, 2, 3]
    .map((i) => `<rect x="${i * 4}" y="${9 - i * 3}" width="3" height="${3 + i * 3}" rx=".8" fill="currentColor" opacity="${i <= t ? 1 : 0.28}"/>`)
    .join("")}</svg>`;
}
function edgePoint(from, to, pad) {
  const a = Math.atan2(to.y - from.y, to.x - from.x);
  return { x: from.x + Math.cos(a) * pad, y: from.y + Math.sin(a) * pad * 0.8 };
}
function curve(a, b, bend) {
  const mx = (a.x + b.x) / 2 + (b.y - a.y) * bend, my = (a.y + b.y) / 2 - (b.x - a.x) * bend;
  return `M${a.x.toFixed(1)},${a.y.toFixed(1)} Q${mx.toFixed(1)},${my.toFixed(1)} ${b.x.toFixed(1)},${b.y.toFixed(1)}`;
}
// top-down shapes, pointing +x so animateMotion's rotate="auto" keeps them upright
function shipShape(R) {
  const c = () => BOX[(R() * BOX.length) | 0];
  return `<path d="M-20,-7 L12,-7 Q22,-7 26,0 Q22,7 12,7 L-20,7 Q-23,7 -23,4 L-23,-4 Q-23,-7 -20,-7Z" fill="#F4FBFC" stroke="#0E2A3B" stroke-width="1.6"/>
    <rect x="-18" y="-5" width="7" height="4.6" fill="${c()}"/><rect x="-18" y=".4" width="7" height="4.6" fill="${c()}"/>
    <rect x="-10" y="-5" width="7" height="4.6" fill="${c()}"/><rect x="-10" y=".4" width="7" height="4.6" fill="${c()}"/>
    <rect x="-2" y="-5" width="7" height="4.6" fill="${c()}"/><rect x="-2" y=".4" width="7" height="4.6" fill="${c()}"/>
    <rect x="8" y="-4" width="5" height="8" rx="1" fill="#0E2A3B"/>`;
}
const WAKE = `<path d="M-23,-5 Q-36,-9 -48,-12 M-23,5 Q-36,9 -48,12" stroke="#FFFFFF" stroke-width="2" fill="none" opacity=".75" stroke-linecap="round"/>`;
function truckShape(col) {
  return `<rect x="-11" y="-4.5" width="15" height="9" rx="1.5" fill="${col}" stroke="#0E2A3B" stroke-width="1.3"/><rect x="5" y="-4" width="6" height="8" rx="1.8" fill="#FFFFFF" stroke="#0E2A3B" stroke-width="1.3"/>`;
}
const PLANE = `<path d="M14,0 Q14,-2 10,-2 L3,-2 L-4,-13 L-8,-13 L-4,-2 L-11,-2 L-14,-6 L-17,-6 L-15,0 L-17,6 L-14,6 L-11,2 L-4,2 L-8,13 L-4,13 L3,2 L10,2 Q14,2 14,0Z" fill="#FFFFFF" stroke="#0E2A3B" stroke-width="1.4" stroke-linejoin="round"/>`;
function mover(parent, shape, d, dur, begin, opts = {}) {
  const g = el("g", { "pointer-events": "none" }, parent);
  g.innerHTML = `<g transform="scale(${opts.scale || 1})">${shape}</g>`;
  if (reduceMotion()) {
    const tmp = el("path", { d }, parent);
    const L = tmp.getTotalLength();
    const p = tmp.getPointAtLength(L * (opts.park ?? 0.5));
    const q = tmp.getPointAtLength(Math.min(L, L * (opts.park ?? 0.5) + 1));
    tmp.remove();
    g.setAttribute("transform", `translate(${p.x},${p.y}) rotate(${(Math.atan2(q.y - p.y, q.x - p.x) * 180) / Math.PI})`);
    return g;
  }
  const am = document.createElementNS(NS, "animateMotion");
  am.setAttribute("dur", dur + "s");
  am.setAttribute("begin", begin + "s");
  am.setAttribute("repeatCount", "indefinite");
  am.setAttribute("rotate", "auto");
  am.setAttribute("path", d);
  g.appendChild(am);
  return g;
}
// Islands never grow with the data: each has a fixed size (ISL_R) and at most SLOTS pins.
// The rest sit behind a "+N" pin that opens the industry's page.
const SLOTS = 6;
// Animated traffic is capped so a chart with many islands stays smooth.
const AUTO_STILL = 24; // more islands than this: the chart opens with motion paused
const MAX_SHIPS = 16, MAX_TRUCK_ISLANDS = 16; // also the number of islands with animated surf

function seaDefs(defs) {
  defs.innerHTML = `
    <radialGradient id="scSeaGrad" cx="50%" cy="50%" r="80%"><stop offset="0" stop-color="#6CCBDD"/><stop offset=".55" stop-color="#46B2D0"/><stop offset="1" stop-color="#2A8DB5"/></radialGradient>
    <radialGradient id="scShoal"><stop offset=".45" stop-color="#B6ECEB" stop-opacity=".95"/><stop offset=".75" stop-color="#8EDDE3" stop-opacity=".55"/><stop offset="1" stop-color="#8EDDE3" stop-opacity="0"/></radialGradient>
    <pattern id="scCaust" width="120" height="120" patternUnits="userSpaceOnUse">
      <path d="M0,30 C20,18 40,42 60,30 S100,18 120,30 M0,90 C20,78 40,102 60,90 S100,78 120,90 M30,0 C18,20 42,40 30,60 S18,100 30,120 M90,0 C78,20 102,40 90,60 S78,100 90,120" fill="none" stroke="#FFFFFF" stroke-width="1.4" opacity=".16"/>
    </pattern>
    <filter id="scSoft" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="5" stdDeviation="5" flood-color="#0E4A66" flood-opacity=".35"/></filter>`;
}
function drawSeaTraffic(svgEl, L) {
  const R = rng("traffic"), g = el("g", { class: "sc-traffic" }, svgEl);
  L.links.forEach(([a, b], i) => {
    const A = L.pos[a], B = L.pos[b];
    const p1 = edgePoint(A, B, ISL_R * 1.05), p2 = edgePoint(B, A, ISL_R * 1.05), bend = i % 2 ? 0.12 : -0.12;
    const d = curve(p1, p2, bend), back = curve(p2, p1, -bend);
    el("path", { class: "sc-sealane", d }, g);
    if (i >= MAX_SHIPS) return;
    const len = Math.hypot(p2.x - p1.x, p2.y - p1.y), dur = Math.max(14, len / 22);
    mover(g, WAKE + shipShape(R), d, dur.toFixed(1), (-R() * dur).toFixed(1), { scale: 0.95, park: 0.35 });
    if (i % 3 === 0) mover(g, WAKE + shipShape(R), back, (dur * 1.15).toFixed(1), (-R() * dur).toFixed(1), { scale: 0.85, park: 0.7 });
  });
  L.feeders.filter(([, from]) => from === null).slice(0, 5).forEach(([name], i) => {
    const HQ = L.hq, P = L.pos[name], p1 = edgePoint(HQ, P, 70), p2 = edgePoint(P, HQ, ISL_R * 1.05);
    const mx = (HQ.x + P.x) / 2 + (P.y - HQ.y) * 0.18, my = (HQ.y + P.y) / 2 - (P.x - HQ.x) * 0.18;
    const out = i % 2 === 0, d = out ? `M${p1.x},${p1.y} Q${mx},${my} ${p2.x},${p2.y}` : `M${p2.x},${p2.y} Q${mx},${my} ${p1.x},${p1.y}`;
    mover(g, WAKE + shipShape(R), d, 16 + i * 2, (-R() * 16).toFixed(1), { scale: 0.8, park: 0.55 });
  });
}
function drawIslandTraffic(svgEl, isl, byInd, HQ) {
  const R = rng("trucks"), g = el("g", { class: "sc-traffic" }, svgEl);
  isl.forEach(([name, p], i) => {
    const r = ISL_R, n = (byInd[name] || []).length;
    const rx = n > 1 ? r * 0.68 : r * 0.5, ry = n > 1 ? r * 0.55 : r * 0.38, cy = p.y + 8;
    const d = `M${p.x + rx},${cy} A${rx},${ry} 0 1,1 ${p.x - rx},${cy} A${rx},${ry} 0 1,1 ${p.x + rx},${cy}`;
    el("path", { class: "sc-road", d }, g);
    if (i < MAX_TRUCK_ISLANDS) {
      const trucks = n > 2 ? 2 : 1, dur = 10 + rx / 9;
      for (let k = 0; k < trucks; k++) mover(g, truckShape(BOX[(i + k * 3) % BOX.length]), d, dur.toFixed(1), (-(k / trucks) * dur - R() * 2).toFixed(1), { scale: 1.3, park: (k + 0.3) / trucks });
    }
    const dock = edgePoint(p, HQ, r * 0.92), st = el("g", { transform: `translate(${dock.x - 9},${dock.y - 6})`, "pointer-events": "none" }, g);
    [[0, 6], [7, 6], [14, 6], [3.5, 0], [10.5, 0]].forEach(([x, y], j) => el("rect", { x, y, width: 6.5, height: 5.5, fill: BOX[(i + j) % BOX.length], stroke: "#0E2A3B", "stroke-width": 1 }, st));
  });
}
function drawAirTraffic(svgEl, L, names) {
  const g = el("g", { class: "sc-traffic" }, svgEl);
  if (names.length < 4) return;
  // three long-haul routes between seeded pairs of islands
  [0, 1, 2].map((i) => [names[i], names[(i * 5 + Math.ceil(names.length / 2)) % names.length], i % 2 ? -0.2 : 0.22, 24 + i * 3])
    .filter(([a, b]) => a !== b)
    .forEach(([a, b, bend, dur], i) => {
      const d = curve(L.pos[a], L.pos[b], bend);
      el("path", { class: "sc-airlane", d }, g);
      const sh = el("g", { "pointer-events": "none", opacity: 0.18 }, g);
      mover(sh, `<ellipse cx="0" cy="0" rx="13" ry="10" fill="#0E2A3B"/>`, d.replace(/[\d.]+,[\d.]+/g, (m) => { const [x, y] = m.split(",").map(Number); return `${x + 18},${y + 26}`; }), dur, -i * 7, { park: 0.4 });
      mover(g, PLANE, d, dur, -i * 7, { scale: 1.15, park: 0.4 });
    });
}
const SHIP_SVG = `<g class="sc-bob"><path d="M-30,6 Q-40,16 -52,12" stroke="#FFFFFF" stroke-width="2.4" fill="none" opacity=".8"/><path d="M-30,10 Q-44,22 -60,22" stroke="#FFFFFF" stroke-width="2.4" fill="none" opacity=".55"/>
  <path d="M-26,0 L26,0 L18,12 L-22,12Z" fill="#E3553D" stroke="#0E2A3B" stroke-width="2.5" stroke-linejoin="round"/>
  <rect x="-18" y="-9" width="10" height="9" fill="#FFC83D" stroke="#0E2A3B" stroke-width="2"/><rect x="-7" y="-9" width="10" height="9" fill="#4FA8F0" stroke="#0E2A3B" stroke-width="2"/><rect x="4" y="-9" width="10" height="9" fill="#5CC98A" stroke="#0E2A3B" stroke-width="2"/>
  <rect x="15" y="-15" width="7" height="15" fill="#FFFFFF" stroke="#0E2A3B" stroke-width="2"/></g>`;

export default function SeaChart({ cases, visibleIds, onOpen, onIsland }) {
  const scrollRef = useRef(null);
  const svgRef = useRef(null);
  const tipRef = useRef(null);
  const onOpenRef = useRef(onOpen);
  const onIslandRef = useRef(onIsland);
  const stateRef = useRef({ POS: {}, byInd: {}, ship: null, shipPos: null, shipFlip: false, sailing: false });
  // Ambient motion can be paused (WCAG 2.2.2). A big chart starts paused: repainting a
  // sea of many islands every frame drops it below ~20 fps, paused it stays smooth.
  const nIslands = new Set(cases.map((c) => industryStyle(c).name)).size;
  const [still, setStill] = useState(nIslands > AUTO_STILL);
  useEffect(() => { setStill(nIslands > AUTO_STILL); }, [nIslands]);

  useEffect(() => { onOpenRef.current = onOpen; onIslandRef.current = onIsland; }, [onOpen, onIsland]);

  useEffect(() => {
    const svgEl = svgRef.current;
    const st = stateRef.current;
    svgEl.innerHTML = "";
    const POS = (st.POS = {});

    const groups = industriesOf(cases);
    const byInd = (st.byInd = {});
    groups.forEach((g) => { byInd[g.name] = [...g.cases].sort((a, b) => a.tier - b.tier || a.id.localeCompare(b.id)); });
    const L = layoutIslands(groups.map((g) => g.name));
    const HQ = L.hq, W = L.width, H = L.height;
    const isl = groups.map((g) => [g.name, { ...L.pos[g.name], color: g.style.island, icon: g.style.icon }]);
    svgEl.setAttribute("viewBox", `0 0 ${W} ${H}`);
    // keep islands readable: past ~12 industries the chart gets bigger than the screen and scrolls
    svgEl.style.minWidth = Math.round(W * 0.62) + "px";
    svgEl.style.minHeight = Math.round(H * 0.62) + "px";

    seaDefs(el("defs", {}, svgEl));
    el("rect", { x: -1200, y: -800, width: W + 2400, height: H + 1600, fill: "url(#scSeaGrad)" }, svgEl);
    // A big chart repaints a lot per frame, so whole-sea effects are dropped past the live budget.
    const big = groups.length > MAX_TRUCK_ISLANDS;
    const live = new Set(groups.slice(0, MAX_TRUCK_ISLANDS).map((g) => g.name));
    const cg = el("g", { class: big ? "" : "sc-caustics" }, svgEl);
    el("rect", { x: -1200, y: -800, width: W + 2600, height: H + 1800, fill: "url(#scCaust)" }, cg);

    const grid = el("g", { stroke: "#FFFFFF", "stroke-width": 1, opacity: 0.14 }, svgEl);
    for (let x = 100; x < W; x += 100) el("line", { x1: x, y1: -400, x2: x, y2: H + 400 }, grid);
    for (let y = 100; y < H; y += 100) el("line", { x1: -400, y1: y, x2: W + 400, y2: y }, grid);

    const R = rng("waves"), wv = el("g", {}, svgEl);
    const nWaves = big ? 60 : 130;
    for (let i = 0; i < nWaves; i++) {
      const x = R() * (W + 600) - 300, y = R() * (H + 300) - 150;
      if (Math.hypot(x - HQ.x, y - HQ.y) < 110) continue;
      const s = 0.7 + R() * 0.8;
      const w = el("path", { class: "sc-wave", d: `M${x},${y} q${7 * s},${-5 * s} ${14 * s},0 t${14 * s},0` }, wv);
      w.style.setProperty("--d", (5 + R() * 5).toFixed(1) + "s");
      w.style.setProperty("--dl", (-R() * 9).toFixed(1) + "s");
    }
    for (let i = 0; i < 26; i++) {
      const g = el("circle", { class: "sc-glint", cx: R() * W, cy: R() * H, r: 1.6 + R() * 1.6 }, wv);
      g.style.setProperty("--d", (2.5 + R() * 3).toFixed(1) + "s");
      g.style.setProperty("--dl", (-R() * 5).toFixed(1) + "s");
    }

    const cp = el("g", { transform: `translate(${W - 110},120)` }, svgEl);
    el("circle", { r: 52, fill: "#FFFFFF", "fill-opacity": 0.25, stroke: "#FFFFFF", "stroke-width": 1.5 }, cp);
    el("path", { d: "M0,-48 L8,0 L0,48 L-8,0Z", fill: "#0E2A3B", opacity: 0.8 }, cp);
    el("path", { d: "M0,-48 L8,0 L-8,0Z", fill: "#FFC83D" }, cp);
    el("path", { d: "M-48,0 L0,-6 L48,0 L0,6Z", fill: "#FFFFFF", opacity: 0.85 }, cp);
    const nTxt = el("text", { y: -58, "text-anchor": "middle", fill: "#0E2A3B", "font-family": "Bricolage Grotesque, sans-serif", "font-weight": 800, "font-size": 16 }, cp);
    nTxt.textContent = "N";

    const lanes = el("g", {}, svgEl);
    // dotted lanes: ring-1 islands from HQ, outer islands from their nearest inner island
    L.feeders.forEach(([name, from]) => {
      const a = from ? L.pos[from] : HQ, p = L.pos[name];
      const mx = (a.x + p.x) / 2 + (p.y - a.y) * 0.18, my = (a.y + p.y) / 2 - (p.x - a.x) * 0.18;
      el("path", { class: live.has(name) ? "sc-lane" : "sc-lane still", d: `M${a.x},${a.y} Q${mx},${my} ${p.x},${p.y}` }, lanes);
    });

    drawSeaTraffic(svgEl, L);

    const hq = el("g", {}, svgEl);
    el("circle", { cx: HQ.x, cy: HQ.y, r: 120, fill: "url(#scShoal)" }, hq);
    el("path", { class: "sc-surf", d: blobPath(HQ.x, HQ.y, 62, "hq") }, hq);
    el("path", { d: blobPath(HQ.x, HQ.y, 56, "hq"), fill: "#F1E6C8", stroke: "#FFFFFF", "stroke-width": 4, filter: "url(#scSoft)" }, hq);
    const lh = el("g", { transform: `translate(${HQ.x},${HQ.y - 6})` }, hq);
    const beam = el("path", { d: "M0,-19 L150,-62 L150,24Z", fill: "#FFF3B0", opacity: 0.35 }, lh);
    if (!reduceMotion()) beam.innerHTML = '<animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="9s" repeatCount="indefinite"/>';
    el("path", { d: "M-9,26 L-6,-14 L6,-14 L9,26Z", fill: "#FFFFFF", stroke: "#0E2A3B", "stroke-width": 2 }, lh);
    el("path", { d: "M-7,0 L7,0 M-8,12 L8,12", stroke: "#E3553D", "stroke-width": 5 }, lh);
    el("rect", { x: -8, y: -24, width: 16, height: 10, rx: 2, fill: "#FFC83D", stroke: "#0E2A3B", "stroke-width": 2 }, lh);
    el("path", { d: "M-10,-24 L0,-32 L10,-24Z", fill: "#0E2A3B" }, lh);
    const hf = el("g", { transform: `translate(${HQ.x - 54},${HQ.y + 52})` }, hq);
    el("rect", { width: 108, height: 24, rx: 12, fill: "#0E2A3B", opacity: 0.88 }, hf);
    const hfTxt = el("text", { x: 54, y: 16.5, "text-anchor": "middle", fill: "#FFFFFF", "font-family": "Bricolage Grotesque, sans-serif", "font-weight": 700, "font-size": 13 }, hf);
    hfTxt.textContent = "Harbour HQ";

    const pinsG = el("g", { id: "scPins" });
    isl.forEach(([name, p], ii) => {
      const r = ISL_R;
      const g = el("g", { class: "sc-island", tabindex: 0, role: "link", "aria-label": `${name}: ${(byInd[name] || []).length} cases. Open the industry page.` }, svgEl);
      g.addEventListener("click", () => onIslandRef.current(name));
      g.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); onIslandRef.current(name); } });
      el("circle", { cx: p.x, cy: p.y, r: r * 1.6, fill: "url(#scShoal)" }, g);
      // only the biggest islands (nearest HQ) get animated surf, so many islands stay smooth
      const on = live.has(name);
      const sf = el("path", { class: on ? "sc-surf" : "sc-surf still", d: blobPath(p.x, p.y, r * 1.08, name) }, g);
      sf.style.setProperty("--dl", -ii * 0.4 + "s");
      el("path", { class: on ? "sc-foam" : "sc-foam still", d: blobPath(p.x, p.y, r * 1.04, name) }, g);
      el("path", { d: blobPath(p.x, p.y, r, name), fill: "#F1E3BE", filter: "url(#scSoft)" }, g);
      el("path", { d: blobPath(p.x, p.y + 3, r * 0.86, name), fill: p.color }, g);
      el("path", { d: blobPath(p.x - 6, p.y - 2, r * 0.55, name + "in"), fill: "#FFFFFF", opacity: 0.16 }, g);
      const label = `${name} · ${(byInd[name] || []).length}`;
      const fy = p.y - r * 0.95 - 30, w = Math.max(130, label.length * 8.5 + 52);
      const flag = el("g", { transform: `translate(${p.x - w / 2},${fy})` }, g);
      el("rect", { width: w, height: 30, rx: 15, fill: "#0E2A3B", opacity: 0.9 }, flag);
      const ic = el("g", { transform: "translate(9,5) scale(.83)", fill: "none", stroke: p.color, "stroke-width": 2.2, "stroke-linecap": "round", "stroke-linejoin": "round" }, flag);
      ic.innerHTML = ICONS[p.icon] || ICONS.layers || "";
      const flagTxt = el("text", { x: 34, y: 20, fill: "#FFFFFF", "font-family": "Bricolage Grotesque, sans-serif", "font-weight": 700, "font-size": 14 }, flag);
      flagTxt.textContent = label;
    });
    drawIslandTraffic(svgEl, isl, byInd, HQ);

    const birds = el("g", {}, svgEl);
    [[0.12, 0.14, 0], [0.35, 0.62, -6], [0.7, 0.52, -12]].map(([fx, fy, dl]) => [fx * W, fy * H, dl]).forEach(([x, y, dl]) => {
      const b = el("g", {}, birds);
      el("path", { class: "sc-bird", d: "M-10,0 Q-5,-6 0,0 Q5,-6 10,0" }, b);
      el("path", { class: "sc-bird", d: "M8,10 Q12,5 16,10 Q20,5 24,10" }, b);
      if (!reduceMotion()) b.innerHTML += `<animateMotion dur="22s" begin="${dl}s" repeatCount="indefinite" path="M${x},${y} C${x + 220},${y - 80} ${x + 420},${y + 90} ${x + 640},${y - 20}"/>`;
      else b.setAttribute("transform", `translate(${x},${y})`);
    });
    svgEl.appendChild(pinsG);
    drawAirTraffic(svgEl, L, groups.map((g) => g.name));
    el("g", { id: "scFx" }, svgEl);
    drawShip(svgEl);

    // Matching cases take the slots first, so a filter never hides them behind "+N".
    st.drawPins = (visible) => {
      pinsG.innerHTML = "";
      hideTip();
      isl.forEach(([name, p]) => {
        const list = [...(byInd[name] || [])].sort((a, b) => visible.has(b.id) - visible.has(a.id));
        const shown = list.length > SLOTS ? list.slice(0, SLOTS - 1) : list;
        const total = shown.length < list.length ? SLOTS : list.length;
        const slot = (i) => {
          if (total === 1) return { x: p.x, y: p.y + 8 };
          const a = -Math.PI / 2 + (i / total) * Math.PI * 2 + 0.35;
          return { x: p.x + Math.cos(a) * ISL_R * 0.68, y: p.y + 8 + Math.sin(a) * ISL_R * 0.58 };
        };
        shown.forEach((c, i) => {
          POS[c.id] = slot(i);
          drawPin(pinsG, c);
          pinsG.lastChild.classList.toggle("dim", !visible.has(c.id));
        });
        const rest = list.slice(shown.length);
        if (rest.length) drawMore(pinsG, name, rest, slot(SLOTS - 1), visible);
      });
    };

    function drawMore(parent, name, rest, at, visible) {
      const g = el("g", {
        class: "sc-pin sc-more", transform: `translate(${at.x},${at.y})`, tabindex: 0, role: "button",
        "aria-label": `${rest.length} more ${name} cases. Open the industry page.`,
      }, parent);
      g.classList.toggle("dim", !rest.some((c) => visible.has(c.id)));
      el("circle", { class: "sc-focus-ring", r: 32, fill: "none", stroke: "#FFC83D", "stroke-width": 3 }, g);
      const body = el("g", { class: "sc-pin-body" }, g);
      el("circle", { r: 24, fill: "#FFFFFF", stroke: "#0E2A3B", "stroke-width": 4 }, body);
      const txt = el("text", { y: 5, "text-anchor": "middle", fill: "#0E2A3B", "font-family": "JetBrains Mono, monospace", "font-weight": 700, "font-size": 14 }, body);
      txt.textContent = `+${rest.length}`;
      g.addEventListener("click", () => onIslandRef.current(name));
      g.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onIslandRef.current(name); } });
    }

    function drawPin(parent, c) {
      const tier = TIERS[c.tier];
      const g = el("g", {
        class: "sc-pin", transform: `translate(${POS[c.id].x},${POS[c.id].y})`, tabindex: 0, role: "button",
        "aria-label": `${c.id}, ${c.name}. ${tier.name} difficulty.`, "data-id": c.id,
      }, parent);
      el("circle", { class: "sc-focus-ring", r: 32, fill: "none", stroke: "#FFC83D", "stroke-width": 3 }, g);
      const body = el("g", { class: "sc-pin-body" }, g);
      el("ellipse", { cx: 0, cy: 24, rx: 16, ry: 5, fill: "#0E2A3B", opacity: 0.3 }, body);
      el("circle", { r: 24, fill: "#0E2A3B" }, body);
      el("circle", { r: 24, fill: "none", stroke: tier.hex, "stroke-width": 5 }, body);
      const idTxt = el("text", { y: 6, "text-anchor": "middle", fill: "#FFFFFF", "font-family": "JetBrains Mono, monospace", "font-weight": 700, "font-size": 15 }, body);
      idTxt.textContent = c.id.slice(-3).replace(/^0/, ""); // "01", "41", "101"
      const m = el("g", { transform: "translate(17,-17)" }, body);
      const dis = !isImprovement(c);
      el("circle", { r: 8, fill: dis ? "#E3553D" : "#1E9E8A", stroke: "#0E2A3B", "stroke-width": 2 }, m);
      el("path", { d: dis ? "M0,-4 V1 M0,3.6 V3.7" : "M-3.5,1.5 L0,-2.5 L3.5,1.5", stroke: "#fff", "stroke-width": 2.2, "stroke-linecap": "round", fill: "none" }, m);
      g.addEventListener("click", () => sailTo(c));
      g.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sailTo(c); } });
      g.addEventListener("mouseenter", () => showTip(c, g));
      g.addEventListener("focus", () => showTip(c, g));
      g.addEventListener("mouseleave", hideTip);
      g.addEventListener("blur", hideTip);
    }

    function dock(id) { return { x: POS[id].x - 52, y: POS[id].y + 6 }; }
    function drawShip() {
      if (!st.shipPos) st.shipPos = { x: HQ.x + 70, y: HQ.y + 26 };
      st.ship = el("g", { id: "scShip", "pointer-events": "none" }, svgEl);
      st.ship.innerHTML = SHIP_SVG;
      placeShip(st.shipPos.x, st.shipPos.y, st.shipFlip);
    }
    function placeShip(x, y, flip) { st.ship.setAttribute("transform", `translate(${x},${y}) scale(${flip ? -1 : 1},1)`); }
    function sailTo(c) {
      if (st.sailing) return;
      hideTip();
      const end = dock(c.id), start = { ...st.shipPos }, dist = Math.hypot(end.x - start.x, end.y - start.y);
      const done = () => { st.shipPos = end; st.sailing = false; onOpenRef.current(c.id); };
      st.shipFlip = end.x < start.x - 2 ? true : end.x > start.x + 2 ? false : st.shipFlip;
      if (dist < 4 || reduceMotion()) { placeShip(end.x, end.y, st.shipFlip); return done(); }
      st.sailing = true;
      const cx = (start.x + end.x) / 2 + (end.y - start.y) * 0.2, cy = (start.y + end.y) / 2 - (end.x - start.x) * 0.2;
      const dur = Math.min(1400, 420 + dist * 0.9), t0 = performance.now();
      ensureVisible(end);
      const fx = svgEl.querySelector("#scFx");
      const stepF = (now) => {
        const t = Math.min(1, (now - t0) / dur), e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        const x = (1 - e) ** 2 * start.x + 2 * (1 - e) * e * cx + e * e * end.x;
        const y = (1 - e) ** 2 * start.y + 2 * (1 - e) * e * cy + e * e * end.y;
        placeShip(x, y, st.shipFlip);
        if (fx && Math.random() < 0.5) {
          const b = el("circle", { cx: x + (st.shipFlip ? 26 : -26), cy: y + 10, r: 3, fill: "#FFFFFF", opacity: 0.8 }, fx);
          b.animate([{ opacity: 0.8, r: 3 }, { opacity: 0, r: 9 }], { duration: 700 }).onfinish = () => b.remove();
        }
        if (t < 1) requestAnimationFrame(stepF);
        else done();
      };
      requestAnimationFrame(stepF);
    }
    function ensureVisible(p) {
      const sc = scrollRef.current, s = svgEl;
      if (!sc || (sc.scrollWidth <= sc.clientWidth + 2 && sc.scrollHeight <= sc.clientHeight + 2)) return;
      // viewBox units -> pixels ("meet" scales uniformly and centres the chart)
      const k = Math.min(s.clientWidth / W, s.clientHeight / H);
      const ox = (s.clientWidth - W * k) / 2, oy = (s.clientHeight - H * k) / 2;
      sc.scrollTo({ left: ox + p.x * k - sc.clientWidth / 2, top: oy + p.y * k - sc.clientHeight / 2, behavior: "smooth" });
    }
    function showTip(c, g) {
      const tip = tipRef.current;
      if (!tip) return;
      const tier = TIERS[c.tier];
      tip.innerHTML = `<span class="meta">${c.id} · ${esc(industryStyle(c).name)} · ${isImprovement(c) ? "Improvement" : "Disruption"}</span><b>${esc(c.name)}</b>
        <span class="meta">${bars(c.tier)} ${tier.name}</span>`;
      tip.hidden = false;
      const r = g.getBoundingClientRect(), stage = scrollRef.current.getBoundingClientRect();
      tip.style.left = Math.max(140, Math.min(stage.width - 140, r.left + r.width / 2 - stage.left)) + "px";
      tip.style.top = r.top - stage.top + "px";
    }
    function hideTip() { if (tipRef.current) tipRef.current.hidden = true; }

    // a chart bigger than the screen opens centred on Harbour HQ
    requestAnimationFrame(() => {
      const sc = scrollRef.current;
      if (!sc || (sc.scrollWidth <= sc.clientWidth + 2 && sc.scrollHeight <= sc.clientHeight + 2)) return;
      const k = Math.min(svgEl.clientWidth / W, svgEl.clientHeight / H);
      sc.scrollTo({ left: (svgEl.clientWidth - W * k) / 2 + HQ.x * k - sc.clientWidth / 2, top: (svgEl.clientHeight - H * k) / 2 + HQ.y * k - sc.clientHeight / 2 });
    });

    return () => { svgEl.innerHTML = ""; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cases]);

  useEffect(() => {
    const svg = svgRef.current;
    if (still) svg.pauseAnimations(); else svg.unpauseAnimations();
  }, [still, cases]);

  // Redraw only the pins when the filter changes; the rest of the chart stays put.
  useEffect(() => {
    stateRef.current.drawPins?.(visibleIds);
  }, [cases, visibleIds]);

  return (
    <div className={`sc-stage${still ? " sc-still" : ""}`}>
      <div className="sc-mapscroll" ref={scrollRef}>
        <svg ref={svgRef} className="sc-map" preserveAspectRatio="xMidYMid meet" role="application" aria-label="Sea chart of case studies. Each port is a case." />
      </div>
      <div className="sc-tip" ref={tipRef} hidden />
      {!reduceMotion() && (
        <button type="button" className="sc-motion" aria-pressed={still} onClick={() => setStill(!still)}>
          {still ? "▶ Play sea motion" : "❚❚ Pause sea motion"}
        </button>
      )}
      <style>{SEA_CSS}</style>
    </div>
  );
}

const SEA_CSS = `
.sc-stage{position:absolute;inset:0;background:#2A8DB5;}
.sc-island{cursor:pointer;outline:none;}
.sc-surf.still{display:none;}
.sc-foam.still,.sc-lane.still{animation:none;}
.sc-island:focus-visible path:nth-of-type(3){stroke:var(--signal);stroke-width:6;}
.sc-mapscroll{position:absolute;inset:0;overflow:auto;scrollbar-width:thin;border-radius:18px;}
.sc-map{display:block;width:100%;height:100%;min-width:960px;min-height:600px;}
.sc-wave{fill:none;stroke:#F4FBFC;stroke-width:2.2;stroke-linecap:round;opacity:0;animation:scWave var(--d,7s) ease-in-out var(--dl,0s) infinite;}
@keyframes scWave{0%{opacity:0;transform:translateX(0)}30%{opacity:.75}70%{opacity:.6}100%{opacity:0;transform:translateX(26px)}}
.sc-glint{fill:#FFFFFF;animation:scGlint var(--d,4s) ease-in-out var(--dl,0s) infinite;opacity:0;}
@keyframes scGlint{0%,100%{opacity:0}50%{opacity:.9}}
.sc-foam{fill:none;stroke:#F4FBFC;stroke-width:3;stroke-dasharray:6 9;stroke-linecap:round;opacity:.75;animation:scFoam 9s linear infinite;}
@keyframes scFoam{to{stroke-dashoffset:-150}}
.sc-surf{fill:none;stroke:#F4FBFC;stroke-width:2;transform-box:fill-box;transform-origin:center;animation:scSurf 3.6s ease-out var(--dl,0s) infinite;}
@keyframes scSurf{0%{transform:scale(1);opacity:.65}100%{transform:scale(1.12);opacity:0}}
.sc-caustics{animation:scDrift 26s linear infinite;}
@keyframes scDrift{to{transform:translate(-120px,-60px)}}
.sc-bird{fill:none;stroke:#0E2A3B;stroke-width:2.2;stroke-linecap:round;opacity:.55;}
.sc-lane{fill:none;stroke:#FFFFFF;stroke-width:2.5;stroke-dasharray:2 10;stroke-linecap:round;opacity:.75;animation:scLane 6s linear infinite;}
@keyframes scLane{to{stroke-dashoffset:-120}}
.sc-sealane{fill:none;stroke:#FFFFFF;stroke-width:1.6;stroke-dasharray:1 9;stroke-linecap:round;opacity:.45;}
.sc-airlane{fill:none;stroke:#FFFFFF;stroke-width:1.4;stroke-dasharray:10 8;opacity:.3;}
.sc-road{fill:none;stroke:#0E2A3B;stroke-width:7;opacity:.16;stroke-linecap:round;}
.sc-pin{cursor:pointer;outline:none;}
.sc-pin .sc-pin-body{transition:transform .18s cubic-bezier(.2,.9,.3,1.4);transform-box:fill-box;transform-origin:center;}
.sc-pin:hover .sc-pin-body,.sc-pin:focus-visible .sc-pin-body{transform:scale(1.18);}
.sc-pin:focus-visible .sc-focus-ring{opacity:1;}
.sc-pin .sc-focus-ring{opacity:0;transition:opacity .15s;}
.sc-pin.dim{opacity:.28;}
.sc-bob{animation:scBob 2.6s ease-in-out infinite;}
@keyframes scBob{0%,100%{transform:translateY(0) rotate(0)}50%{transform:translateY(-2.5px) rotate(-1.5deg)}}
.sc-tip{position:absolute;pointer-events:none;background:#FFFFFF;color:#0E2A3B;border-radius:10px;padding:9px 12px;font-size:13px;max-width:260px;box-shadow:0 10px 30px rgba(14,42,59,.3);z-index:6;transform:translate(-50%,calc(-100% - 18px));font-family:'Atkinson Hyperlegible','Segoe UI',system-ui,sans-serif;}
.sc-tip b{font-family:'Bricolage Grotesque','Trebuchet MS',system-ui,sans-serif;display:block;font-size:14px;line-height:1.25;margin:2px 0 4px;}
.sc-tip .meta{font-family:'JetBrains Mono',ui-monospace,Menlo,monospace;font-size:11px;color:#4E6472;display:flex;align-items:center;gap:5px;}
.sc-sig{width:13px;height:10px;vertical-align:-1px;}
.sc-still .sc-map *{animation-play-state:paused!important;}
.sc-motion{position:absolute;left:14px;bottom:14px;z-index:3;font:inherit;font-size:12.5px;font-weight:700;color:var(--paper);background:rgba(14,42,59,.82);border:1.5px solid rgba(255,255,255,.35);border-radius:var(--r-pill);padding:7px 14px;cursor:pointer;}
.sc-motion:hover{background:var(--navy);}
.sc-motion:focus-visible{outline:3px solid var(--signal);outline-offset:2px;}
@media (prefers-reduced-motion:reduce){
  .sc-wave,.sc-glint,.sc-surf,.sc-caustics,.sc-lane,.sc-bob{animation:none!important;}
}
`;
