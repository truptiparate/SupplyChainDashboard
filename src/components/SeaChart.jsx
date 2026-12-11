import { useEffect, useRef, useState } from "react";
import { TIERS, isImprovement } from "../data/model.js";
import { islandOf, VERTICALS } from "../data/industries.js";
import { islandVisited, markIslandVisited } from "../data/progress.js";
import Icon, { ICONS } from "./Icon.jsx";

/* =====================================================================
   Sea chart — the landing view. Built to hold 40-50+ cases.
   - World view: every industry is a same-size island laid out automatically
     around Harbour HQ (one ring up to 12 islands, a second outer ring after
     that; the world grows to fit). Each island shows one small dot per case,
     ringed in its difficulty colour, and a badge with the case count.
     Islands nobody has opened yet sit under drifting mist.
   - Island view: clicking an island sails the ship there and zooms the
     camera in; the island's ports then appear, spread evenly (a sunflower
     spiral) and shrinking slightly past 10 cases. "← All islands" or Esc
     zooms back out. Coming back from a case lands on the same island.
   - Traffic follows the layout: each island trades with its two nearest
     neighbours, so nothing is positioned by hand.
   Ported from the prototype (https://claude.ai/artifact/VNqAaHhXPiTNPHyouYrQH1).
   It is drawn imperatively into a raw SVG inside an effect, as before: the
   layout is procedural, so this is much simpler than a JSX tree.
   ===================================================================== */

const NS = "http://www.w3.org/2000/svg";
const R_ISL = 100; // every island is this size on the world map
const HQ = { x: 0, y: 0 };
const KNOWN_ORDER = ["Automotive", "Electronics", "Food", "Chemicals", "Healthcare", "Mining", "Aviation", "Retail", "Logistics"];
const KNOWN_COLOR = {
  Automotive: "#E9A04A", Electronics: "#DE6E98", Food: "#C4975A", Logistics: "#7A83E3", Chemicals: "#8DBE52",
  Retail: "#B07AD9", Aviation: "#5AAFDC", Mining: "#9C9284", Healthcare: "#E57A6E",
};
const EXTRA_COLOR = ["#4FB7A5", "#D98C5F", "#8C9BE0", "#C7A94A", "#6FA8C8", "#D07BA8", "#7DB36F", "#B9876B", "#9A86D1", "#E0A23A"];
const BOX = ["#E3553D", "#FFC83D", "#4FA8F0", "#5CC98A", "#B07AD9", "#F2994A"];

const iconFor = (name) => ICONS[VERTICALS.find((v) => v.name === name)?.icon] || ICONS.package;

// Kept outside the component so they survive opening a case and coming back.
let lastIsland = null;
let lastShip = null; // {pos, scale, flip}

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
    const a = (i / n) * Math.PI * 2, k = 0.82 + R() * 0.3;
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
const vbStr = (v) => `${v.x.toFixed(1)} ${v.y.toFixed(1)} ${v.w.toFixed(1)} ${v.h.toFixed(1)}`;

/* ---------- layout: pure functions of the case list ---------- */
function layoutWorld(cases) {
  const byInd = {};
  cases.forEach((c) => (byInd[islandOf(c)] = byInd[islandOf(c)] || []).push(c));
  Object.values(byInd).forEach((l) => l.sort((a, b) => a.tier - b.tier || a.id.localeCompare(b.id)));
  const names = Object.keys(byInd).sort((a, b) => {
    const ia = KNOWN_ORDER.indexOf(a), ib = KNOWN_ORDER.indexOf(b);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.localeCompare(b);
  });

  // Up to 12 islands on one ellipse; more than that adds an outer ring.
  const n = names.length, SP = 330, K = 5.23; // K: perimeter ≈ K × rx for this ellipse ratio
  const rings = [];
  if (n <= 12) rings.push({ count: n, rx: Math.max(500, (n * SP) / K) });
  else {
    const inner = 8;
    rings.push({ count: inner, rx: Math.max(540, (inner * SP) / K) });
    rings.push({ count: n - inner, rx: Math.max(rings[0].rx + 380, ((n - inner) * SP) / K) });
  }
  const R = rng("islands"), IND = {};
  let k = 0, extra = 0;
  rings.forEach((ring, ri) => {
    const ry = ring.rx * 0.6, off = -Math.PI / 2 - (Math.PI / ring.count) * (ri ? 0.5 : 0.62);
    for (let i = 0; i < ring.count; i++, k++) {
      const a = off + (i / ring.count) * Math.PI * 2, name = names[k];
      IND[name] = {
        x: Math.cos(a) * ring.rx + (R() - 0.5) * 40,
        y: Math.sin(a) * ry + (R() - 0.5) * 30,
        color: KNOWN_COLOR[name] || EXTRA_COLOR[extra++ % EXTRA_COLOR.length],
      };
    }
  });
  const xs = names.map((m) => IND[m].x), ys = names.map((m) => IND[m].y);
  const x0 = Math.min(...xs, 0) - 230, x1 = Math.max(...xs, 0) + 230, y0 = Math.min(...ys, 0) - 200, y1 = Math.max(...ys, 0) + 170;
  const WB = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };

  // Ports inside an island: an even sunflower spread; pins shrink a little
  // once an island holds more than 10 cases.
  const POS = {}, PIN_S = {};
  names.forEach((name) => {
    const list = byInd[name], spots = portSpots(IND[name], list.length), s = pinScale(list.length);
    list.forEach((c, i) => { POS[c.id] = spots[i]; PIN_S[c.id] = s; });
  });
  return { byInd, names, IND, WB, POS, PIN_S };
}
const pinScale = (n) => 0.44 * Math.min(1, Math.sqrt(10 / Math.max(n, 10)));
function portSpots(p, n) {
  const out = [], rmax = R_ISL * 0.6;
  for (let i = 0; i < n; i++) {
    if (n === 1) { out.push({ x: p.x, y: p.y + 4 }); break; }
    const r = rmax * Math.sqrt((i + 0.5) / n), a = i * 2.39996 - Math.PI / 2;
    out.push({ x: p.x + Math.cos(a) * r * 1.12, y: p.y + 4 + Math.sin(a) * r * 0.82 });
  }
  return out;
}

/* ---------- decorative drawing ---------- */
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
function seaDefs(defs) {
  defs.innerHTML = `
    <radialGradient id="scSeaGrad" cx="50%" cy="50%" r="80%"><stop offset="0" stop-color="#6CCBDD"/><stop offset=".55" stop-color="#46B2D0"/><stop offset="1" stop-color="#2A8DB5"/></radialGradient>
    <radialGradient id="scShoal"><stop offset=".45" stop-color="#B6ECEB" stop-opacity=".95"/><stop offset=".75" stop-color="#8EDDE3" stop-opacity=".55"/><stop offset="1" stop-color="#8EDDE3" stop-opacity="0"/></radialGradient>
    <radialGradient id="scMistGrad"><stop offset="0" stop-color="#FFFFFF" stop-opacity=".95"/><stop offset=".6" stop-color="#F4FBFC" stop-opacity=".8"/><stop offset="1" stop-color="#F4FBFC" stop-opacity="0"/></radialGradient>
    <pattern id="scCaust" width="120" height="120" patternUnits="userSpaceOnUse">
      <path d="M0,30 C20,18 40,42 60,30 S100,18 120,30 M0,90 C20,78 40,102 60,90 S100,78 120,90 M30,0 C18,20 42,40 30,60 S18,100 30,120 M90,0 C78,20 102,40 90,60 S78,100 90,120" fill="none" stroke="#FFFFFF" stroke-width="1.4" opacity=".16"/>
    </pattern>
    <filter id="scSoft" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="5" stdDeviation="5" flood-color="#0E4A66" flood-opacity=".35"/></filter>`;
}
// Each island trades with its two nearest neighbours; feeder ships run from HQ.
function drawSeaTraffic(svgEl, W) {
  const R = rng("traffic"), g = el("g", { class: "sc-traffic" }, svgEl), seen = new Set();
  W.names.forEach((a) => {
    W.names
      .filter((b) => b !== a)
      .map((b) => [b, Math.hypot(W.IND[a].x - W.IND[b].x, W.IND[a].y - W.IND[b].y)])
      .sort((x, y) => x[1] - y[1])
      .slice(0, 2)
      .forEach(([b]) => {
        const key = [a, b].sort().join("|");
        if (seen.has(key)) return;
        seen.add(key);
        const A = W.IND[a], B = W.IND[b], p1 = edgePoint(A, B, R_ISL * 1.1), p2 = edgePoint(B, A, R_ISL * 1.1);
        const bend = seen.size % 2 ? 0.12 : -0.12, d = curve(p1, p2, bend), back = curve(p2, p1, -bend);
        el("path", { class: "sc-sealane", d }, g);
        const len = Math.hypot(p2.x - p1.x, p2.y - p1.y), dur = Math.max(12, len / 22);
        mover(g, WAKE + shipShape(R), d, dur.toFixed(1), (-R() * dur).toFixed(1), { scale: 0.95, park: 0.35 });
        if (seen.size % 3 === 0) mover(g, WAKE + shipShape(R), back, (dur * 1.15).toFixed(1), (-R() * dur).toFixed(1), { scale: 0.85, park: 0.7 });
      });
  });
  W.names.forEach((name, i) => {
    if (i % 2) return;
    const P = W.IND[name], p1 = edgePoint(HQ, P, 70), p2 = edgePoint(P, HQ, R_ISL * 1.1);
    const mx = (HQ.x + P.x) / 2 + (P.y - HQ.y) * 0.18, my = (HQ.y + P.y) / 2 - (P.x - HQ.x) * 0.18;
    const d = (i / 2) % 2 ? `M${p2.x},${p2.y} Q${mx},${my} ${p1.x},${p1.y}` : `M${p1.x},${p1.y} Q${mx},${my} ${p2.x},${p2.y}`;
    mover(g, WAKE + shipShape(R), d, 16 + (i % 5) * 2, (-R() * 16).toFixed(1), { scale: 0.8, park: 0.55 });
  });
}
function drawIslandTraffic(svgEl, W) {
  const R = rng("trucks"), all = el("g", { class: "sc-traffic" }, svgEl);
  W.names.forEach((name, i) => {
    // one group per island, hidden while that island is open so its ports stay clear
    const g = el("g", { class: "sc-trucks", "data-ind": name }, all);
    const p = W.IND[name], rx = R_ISL * 0.7, ry = R_ISL * 0.52, cy = p.y + 8;
    const d = `M${p.x + rx},${cy} A${rx},${ry} 0 1,1 ${p.x - rx},${cy} A${rx},${ry} 0 1,1 ${p.x + rx},${cy}`;
    el("path", { class: "sc-road", d }, g);
    const trucks = W.byInd[name].length > 2 ? 2 : 1, dur = 10 + rx / 9;
    for (let k = 0; k < trucks; k++) mover(g, truckShape(BOX[(i + k * 3) % BOX.length]), d, dur.toFixed(1), (-(k / trucks) * dur - R() * 2).toFixed(1), { scale: 1.3, park: (k + 0.3) / trucks });
    const dock = edgePoint(p, HQ, R_ISL * 0.92), st = el("g", { transform: `translate(${dock.x - 9},${dock.y - 6})`, "pointer-events": "none" }, g);
    [[0, 6], [7, 6], [14, 6], [3.5, 0], [10.5, 0]].forEach(([x, y], j) => el("rect", { x, y, width: 6.5, height: 5.5, fill: BOX[(i + j) % BOX.length], stroke: "#0E2A3B", "stroke-width": 1 }, st));
  });
}
function drawAirTraffic(svgEl, W) {
  const n = W.names.length;
  if (n < 3) return;
  const g = el("g", { class: "sc-traffic sc-world-only" }, svgEl);
  [0, Math.floor(n / 3), Math.floor((2 * n) / 3)].forEach((i, k) => {
    const a = W.names[i], b = W.names[(i + Math.floor(n / 2)) % n], bend = [0.22, -0.18, 0.25][k], dur = [26, 30, 24][k];
    const d = curve(W.IND[a], W.IND[b], bend);
    el("path", { class: "sc-airlane", d }, g);
    const sh = el("g", { "pointer-events": "none", opacity: 0.18 }, g);
    mover(sh, `<ellipse cx="0" cy="0" rx="13" ry="10" fill="#0E2A3B"/>`, d.replace(/-?[\d.]+,-?[\d.]+/g, (m) => { const [x, y] = m.split(",").map(Number); return `${x + 18},${y + 26}`; }), dur, -k * 7, { park: 0.4 });
    mover(g, PLANE, d, dur, -k * 7, { scale: 1.15, park: 0.4 });
  });
}
const SHIP_SVG = `<g class="sc-bob"><path d="M-30,6 Q-40,16 -52,12" stroke="#FFFFFF" stroke-width="2.4" fill="none" opacity=".8"/><path d="M-30,10 Q-44,22 -60,22" stroke="#FFFFFF" stroke-width="2.4" fill="none" opacity=".55"/>
  <path d="M-26,0 L26,0 L18,12 L-22,12Z" fill="#E3553D" stroke="#0E2A3B" stroke-width="2.5" stroke-linejoin="round"/>
  <rect x="-18" y="-9" width="10" height="9" fill="#FFC83D" stroke="#0E2A3B" stroke-width="2"/><rect x="-7" y="-9" width="10" height="9" fill="#4FA8F0" stroke="#0E2A3B" stroke-width="2"/><rect x="4" y="-9" width="10" height="9" fill="#5CC98A" stroke="#0E2A3B" stroke-width="2"/>
  <rect x="15" y="-15" width="7" height="15" fill="#FFFFFF" stroke="#0E2A3B" stroke-width="2"/></g>`;

export default function SeaChart({ cases, visibleIds, onOpen, hidden = false }) {
  const stageRef = useRef(null);
  const scrollRef = useRef(null);
  const svgRef = useRef(null);
  const tipRef = useRef(null);
  const onOpenRef = useRef(onOpen);
  const visibleRef = useRef(visibleIds);
  const hiddenRef = useRef(hidden);
  const apiRef = useRef({});
  const [zoomed, setZoomed] = useState(lastIsland);
  const [world, setWorld] = useState(null);

  useEffect(() => { onOpenRef.current = onOpen; }, [onOpen]);

  useEffect(() => {
    const svgEl = svgRef.current;
    const W = layoutWorld(cases);
    setWorld(W);
    if (lastIsland && !W.byInd[lastIsland]) lastIsland = null;
    let zoom = lastIsland;
    let ship = null, sailing = false, busy = false, camAnim = 0, alive = true, pinsG = null;
    let shipPos = lastShip?.pos || { x: HQ.x + 70, y: HQ.y + 26 };
    let shipScale = lastShip?.scale || 1, shipFlip = lastShip?.flip || false;
    let kbNav = false;
    const onKbd = (e) => { if (e.key === "Tab" || e.key === "Enter") kbNav = true; };
    const onPtr = () => { kbNav = false; };

    const visited = (name) => islandVisited(name);
    const worldVB = () => ({ ...W.WB });
    function islandVB(name) {
      const p = W.IND[name], r = svgEl.getBoundingClientRect();
      const asp = r.width && r.height ? r.width / r.height : 1.6;
      let h = R_ISL * (W.byInd[name].length > 12 ? 2.9 : 3.4), w = h * asp;
      const minW = R_ISL * (asp < 1 ? 2.7 : 3.4); // tighter on portrait phones
      if (w < minW) { w = minW; h = w / asp; }
      return { x: p.x - w / 2, y: p.y + 6 - h / 2, w, h };
    }
    const islandDock = (name) => edgePoint(W.IND[name], HQ, R_ISL * 1.25);
    const portShipScale = (id) => W.PIN_S[id] * 1.15;
    const dockAt = (id) => { const s = portShipScale(id); return { x: W.POS[id].x - 62 * s, y: W.POS[id].y + 8 * s }; };

    function applyDim() {
      const vis = visibleRef.current;
      svgEl.querySelectorAll("[data-id]").forEach((n) => {
        const off = !vis.has(n.getAttribute("data-id"));
        n.classList.toggle("dim", off);
        if (n.classList.contains("sc-pin")) n.setAttribute("tabindex", off ? -1 : 0);
      });
    }

    // Draws the whole chart. Runs once per mount: zooming in and out only
    // toggles classes and redraws the open island's ports (applyZoom), so
    // nothing restarts or blinks mid-zoom.
    function buildMap() {
      svgEl.innerHTML = "";
      svgEl.setAttribute("viewBox", vbStr(zoom ? islandVB(zoom) : worldVB()));
      seaDefs(el("defs", {}, svgEl));
      const WB = W.WB, B = { x: WB.x - 800, y: WB.y - 600, w: WB.w + 1600, h: WB.h + 1200 };
      el("rect", { x: B.x, y: B.y, width: B.w, height: B.h, fill: "url(#scSeaGrad)" }, svgEl);
      const cg = el("g", { class: "sc-caustics" }, svgEl);
      el("rect", { x: B.x, y: B.y, width: B.w + 400, height: B.h + 400, fill: "url(#scCaust)" }, cg);
      const grid = el("g", { stroke: "#FFFFFF", "stroke-width": 1, opacity: 0.14 }, svgEl);
      for (let x = Math.ceil(B.x / 100) * 100; x < B.x + B.w; x += 100) el("line", { x1: x, y1: B.y, x2: x, y2: B.y + B.h }, grid);
      for (let y = Math.ceil(B.y / 100) * 100; y < B.y + B.h; y += 100) el("line", { x1: B.x, y1: y, x2: B.x + B.w, y2: y }, grid);

      // waves + glints; density follows the world's size
      const R = rng("waves"), wv = el("g", {}, svgEl), nW = Math.round((WB.w * WB.h) / 12000);
      for (let i = 0; i < nW; i++) {
        const x = WB.x - 150 + R() * (WB.w + 300), y = WB.y - 100 + R() * (WB.h + 200);
        if (Math.hypot(x - HQ.x, y - HQ.y) < 110) continue;
        const s = 0.7 + R() * 0.8;
        const w = el("path", { class: "sc-wave", d: `M${x},${y} q${7 * s},${-5 * s} ${14 * s},0 t${14 * s},0` }, wv);
        w.style.setProperty("--d", (5 + R() * 5).toFixed(1) + "s");
        w.style.setProperty("--dl", (-R() * 9).toFixed(1) + "s");
      }
      for (let i = 0; i < nW / 5; i++) {
        const g = el("circle", { class: "sc-glint", cx: WB.x + R() * WB.w, cy: WB.y + R() * WB.h, r: 1.6 + R() * 1.6 }, wv);
        g.style.setProperty("--d", (2.5 + R() * 3).toFixed(1) + "s");
        g.style.setProperty("--dl", (-R() * 5).toFixed(1) + "s");
      }

      // Compass, low enough to clear the floating "Menu" button top-right.
      const cp = el("g", { transform: `translate(${WB.x + WB.w - 90},${WB.y + 150})`, class: "sc-world-only" }, svgEl);
      el("circle", { r: 52, fill: "#FFFFFF", "fill-opacity": 0.25, stroke: "#FFFFFF", "stroke-width": 1.5 }, cp);
      el("path", { d: "M0,-48 L8,0 L0,48 L-8,0Z", fill: "#0E2A3B", opacity: 0.8 }, cp);
      el("path", { d: "M0,-48 L8,0 L-8,0Z", fill: "#FFC83D" }, cp);
      el("path", { d: "M-48,0 L0,-6 L48,0 L0,6Z", fill: "#FFFFFF", opacity: 0.85 }, cp);
      el("text", { y: -58, "text-anchor": "middle", fill: "#0E2A3B", "font-family": "Bricolage Grotesque, sans-serif", "font-weight": 800, "font-size": 16 }, cp).textContent = "N";

      const lanes = el("g", {}, svgEl);
      W.names.forEach((name) => {
        const p = W.IND[name], mx = (HQ.x + p.x) / 2 + (p.y - HQ.y) * 0.18, my = (HQ.y + p.y) / 2 - (p.x - HQ.x) * 0.18;
        el("path", { class: "sc-lane", d: `M${HQ.x},${HQ.y} Q${mx},${my} ${p.x},${p.y}` }, lanes);
      });
      drawSeaTraffic(svgEl, W);

      // Harbour HQ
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
      el("text", { x: 54, y: 16.5, "text-anchor": "middle", fill: "#FFFFFF", "font-family": "Bricolage Grotesque, sans-serif", "font-weight": 700, "font-size": 13 }, hf).textContent = "Harbour HQ";

      W.names.forEach((name, ii) => drawIsland(name, ii));
      drawIslandTraffic(svgEl, W);

      const birds = el("g", { class: "sc-world-only" }, svgEl);
      [[0.1, 0.12, 0], [0.35, 0.62, -6], [0.7, 0.5, -12]].forEach(([fx, fy, dl]) => {
        const x = WB.x + WB.w * fx, y = WB.y + WB.h * fy, b = el("g", {}, birds);
        el("path", { class: "sc-bird", d: "M-10,0 Q-5,-6 0,0 Q5,-6 10,0" }, b);
        el("path", { class: "sc-bird", d: "M8,10 Q12,5 16,10 Q20,5 24,10" }, b);
        if (!reduceMotion()) b.innerHTML += `<animateMotion dur="22s" begin="${dl}s" repeatCount="indefinite" path="M${x},${y} C${x + 220},${y - 80} ${x + 420},${y + 90} ${x + 640},${y - 20}"/>`;
        else b.setAttribute("transform", `translate(${x},${y})`);
      });

      W.names.forEach((name) => { if (!visited(name) && name !== zoom) drawMist(name); });
      pinsG = el("g", { class: "sc-pins" }, svgEl);
      drawAirTraffic(svgEl, W);
      el("g", { class: "sc-fx" }, svgEl);
      drawShip();
      applyZoom(zoom);
    }

    // Shows one island's ports (or none) without touching the rest of the chart.
    function applyZoom(name) {
      svgEl.classList.toggle("zoomed", !!name);
      scrollRef.current?.classList.toggle("zoom", !!name);
      svgEl.querySelectorAll(".sc-island").forEach((g) => g.classList.toggle("active", g.dataset.ind === name));
      svgEl.querySelectorAll(".sc-trucks").forEach((g) => g.classList.toggle("off", g.dataset.ind === name));
      pinsG.innerHTML = "";
      if (name) W.byInd[name].forEach((c) => drawPin(pinsG, c));
      applyDim();
    }

    function drawIsland(name, ii) {
      const p = W.IND[name], list = W.byInd[name], r = R_ISL;
      const g = el("g", { class: "sc-island", "data-ind": name }, svgEl);
      el("circle", { cx: p.x, cy: p.y, r: r * 1.6, fill: "url(#scShoal)" }, g);
      const sf = el("path", { class: "sc-surf", d: blobPath(p.x, p.y, r * 1.08, name) }, g);
      sf.style.setProperty("--dl", -ii * 0.4 + "s");
      el("path", { class: "sc-foam", d: blobPath(p.x, p.y, r * 1.04, name) }, g);
      el("path", { d: blobPath(p.x, p.y, r, name), fill: "#F1E3BE", filter: "url(#scSoft)" }, g);
      el("path", { d: blobPath(p.x, p.y + 3, r * 0.86, name), fill: p.color }, g);
      el("path", { d: blobPath(p.x - 6, p.y - 2, r * 0.55, name + "in"), fill: "#FFFFFF", opacity: 0.16 }, g);
      // world view: a dot per case, ringed in its difficulty colour (hidden while the island is open)
      {
        const dots = el("g", { class: "sc-dots", "pointer-events": "none" }, g), dr = list.length > 12 ? 5 : 6.5;
        portSpots(p, list.length).forEach((s, i) => {
          const c = list[i];
          el("circle", {
            class: "sc-dot", "data-id": c.id, cx: s.x, cy: s.y, r: dr,
            fill: "#0E2A3B", stroke: TIERS[c.tier].hex, "stroke-width": dr * 0.55,
          }, dots);
        });
      }
      const fy = p.y - r * 0.95 - 30, w = Math.max(130, name.length * 9.5 + 60);
      const flag = el("g", { class: "sc-flag", transform: `translate(${p.x - w / 2},${fy})` }, g);
      el("rect", { width: w, height: 30, rx: 15, fill: "#0E2A3B", opacity: 0.9 }, flag);
      const ic = el("g", { transform: "translate(9,5) scale(.83)", fill: "none", stroke: p.color, "stroke-width": 2.2, "stroke-linecap": "round", "stroke-linejoin": "round" }, flag);
      ic.innerHTML = iconFor(name);
      el("text", { x: 34, y: 20, fill: "#FFFFFF", "font-family": "Bricolage Grotesque, sans-serif", "font-weight": 700, "font-size": 14 }, flag).textContent = name;
      const cb = el("g", { transform: `translate(${p.x + r * 0.95},${p.y + r * 0.55})`, class: "sc-count" }, g);
      el("circle", { r: 17, fill: "#FFFFFF", stroke: "#0E2A3B", "stroke-width": 2.5 }, cb);
      el("text", { y: 5, "text-anchor": "middle", fill: "#0E2A3B", "font-family": "JetBrains Mono, monospace", "font-weight": 700, "font-size": 14 }, cb).textContent = list.length;
      {
        const hit = el("path", {
          class: "sc-isl-hit", d: blobPath(p.x, p.y, r * 1.1, name), fill: "transparent", tabindex: 0, role: "button",
          "aria-label": `${name} island, ${list.length} case${list.length === 1 ? "" : "s"}${visited(name) ? "" : ", not explored yet"}. Open the island.`,
        }, g);
        hit.addEventListener("click", () => visitIsland(name));
        hit.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); visitIsland(name); } });
        hit.addEventListener("mouseenter", () => showIslandTip(name, hit));
        hit.addEventListener("focus", () => showIslandTip(name, hit));
        hit.addEventListener("mouseleave", hideTip);
        hit.addEventListener("blur", hideTip);
      }
    }

    function drawMist(name) {
      const p = W.IND[name], R = rng("mist" + name);
      const g = el("g", { class: "sc-mist", "data-ind": name, "pointer-events": "none", opacity: 0.82 }, svgEl);
      for (let i = 0; i < 6; i++) {
        const e = el("ellipse", { cx: p.x + (R() - 0.5) * R_ISL * 1.4, cy: p.y + (R() - 0.5) * R_ISL * 0.9, rx: R_ISL * (0.55 + R() * 0.35), ry: R_ISL * (0.32 + R() * 0.2), fill: "url(#scMistGrad)" }, g);
        e.style.setProperty("--d", (7 + R() * 6).toFixed(1) + "s");
        e.style.setProperty("--dl", (-R() * 6).toFixed(1) + "s");
      }
      const t = el("g", { transform: `translate(${p.x},${p.y + 8})` }, g);
      el("circle", { r: 19, fill: "#FFFFFF", stroke: "#0E2A3B", "stroke-width": 2.2, opacity: 0.95 }, t);
      el("text", { y: 7.5, "text-anchor": "middle", fill: "#0E2A3B", "font-family": "Bricolage Grotesque, sans-serif", "font-weight": 800, "font-size": 21 }, t).textContent = "?";
    }

    function drawPin(parent, c) {
      const tier = TIERS[c.tier], P = W.POS[c.id];
      const g = el("g", {
        class: "sc-pin", transform: `translate(${P.x},${P.y}) scale(${W.PIN_S[c.id]})`, tabindex: 0, role: "button",
        "aria-label": `${c.id}, ${c.name}. ${tier.name} difficulty.`, "data-id": c.id,
      }, parent);
      el("circle", { class: "sc-focus-ring", r: 32, fill: "none", stroke: "#FFC83D", "stroke-width": 3 }, g);
      const body = el("g", { class: "sc-pin-body" }, g);
      el("ellipse", { cx: 0, cy: 24, rx: 16, ry: 5, fill: "#0E2A3B", opacity: 0.3 }, body);
      el("circle", { r: 24, fill: "#0E2A3B" }, body);
      el("circle", { r: 24, fill: "none", stroke: tier.hex, "stroke-width": 5 }, body);
      el("text", { y: 6, "text-anchor": "middle", fill: "#FFFFFF", "font-family": "JetBrains Mono, monospace", "font-weight": 700, "font-size": 15 }, body).textContent = c.id.slice(-2);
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

    /* ---- camera ---- */
    function moveCamera(to, then) {
      const f0 = (svgEl.getAttribute("viewBox") || vbStr(W.WB)).split(/\s+/).map(Number);
      const f = { x: f0[0], y: f0[1], w: f0[2], h: f0[3] };
      cancelAnimationFrame(camAnim);
      if (reduceMotion()) { svgEl.setAttribute("viewBox", vbStr(to)); then && then(); return; }
      svgEl.classList.add("moving"); // pauses waves/surf/foam while every frame is repainted
      const t0 = performance.now(), D = 700;
      const step = (now) => {
        if (!alive) return;
        const t = Math.min(1, (now - t0) / D), e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
        // zoom in log space so it feels even
        const lw = Math.exp(Math.log(f.w) + (Math.log(to.w) - Math.log(f.w)) * e), k = lw / f.w;
        const cx = f.x + f.w / 2 + (to.x + to.w / 2 - f.x - f.w / 2) * e, cy = f.y + f.h / 2 + (to.y + to.h / 2 - f.y - f.h / 2) * e;
        const lh = f.h * k * (1 + ((to.h / to.w) * (f.w / f.h) - 1) * e);
        svgEl.setAttribute("viewBox", vbStr({ x: cx - lw / 2, y: cy - lh / 2, w: lw, h: lh }));
        if (t < 1) camAnim = requestAnimationFrame(step);
        else { svgEl.setAttribute("viewBox", vbStr(to)); svgEl.classList.remove("moving"); then && then(); }
      };
      camAnim = requestAnimationFrame(step);
    }
    function setZoom(name) {
      zoom = name;
      lastIsland = name;
      setZoomed(name);
    }
    // Runs fns in parallel, calls done once all of them have finished.
    function together(fns, done) {
      let left = fns.length;
      busy = true;
      fns.forEach((f) => f(() => { if (--left === 0) { busy = false; done && done(); } }));
    }
    function visitIsland(name, then) {
      if (busy || sailing) return;
      hideTip();
      if (zoom === name) return then && then();
      setZoom(name);
      markIslandVisited(name);
      const mist = svgEl.querySelector(`.sc-mist[data-ind="${CSS.escape(name)}"]`);
      if (mist) { mist.classList.add("clearing"); setTimeout(() => mist.remove(), 800); }
      applyZoom(name);
      together([
        (d) => sailShip(islandDock(name), portShipScale(W.byInd[name][0].id), d, 900),
        (d) => moveCamera(islandVB(name), d),
      ], () => {
        if (kbNav && !then) svgEl.querySelector(".sc-pin:not(.dim)")?.focus({ preventScroll: true });
        then && then();
      });
    }
    function leaveIsland() {
      if (!zoom || busy || sailing) return;
      const name = zoom;
      setZoom(null);
      applyZoom(null);
      together([
        (d) => sailShip(islandDock(name), 1, d, 700),
        (d) => moveCamera(worldVB(), d),
      ], () => {
        if (kbNav) svgEl.querySelector(`.sc-island[data-ind="${CSS.escape(name)}"] .sc-isl-hit`)?.focus({ preventScroll: true });
      });
    }

    /* ---- ship ---- */
    function drawShip() {
      if (!zoom) shipScale = 1;
      ship = el("g", { class: "sc-ship", "pointer-events": "none" }, svgEl);
      ship.innerHTML = SHIP_SVG;
      placeShip(shipPos.x, shipPos.y, shipFlip);
    }
    function placeShip(x, y, flip) {
      ship.setAttribute("transform", `translate(${x},${y}) scale(${(flip ? -1 : 1) * shipScale},${shipScale})`);
    }
    // The ship grows or shrinks on the way (it is drawn smaller inside an island).
    function sailShip(end, scale, done, maxDur = 900) {
      const start = { ...shipPos }, s0 = shipScale, dist = Math.hypot(end.x - start.x, end.y - start.y) / Math.min(scale, s0);
      const fin = () => { shipPos = end; shipScale = scale; sailing = false; lastShip = { pos: end, scale, flip: shipFlip }; done && done(); };
      shipFlip = end.x < start.x - 1 ? true : end.x > start.x + 1 ? false : shipFlip;
      if ((dist < 4 && Math.abs(scale - s0) < 0.01) || reduceMotion()) { shipScale = scale; placeShip(end.x, end.y, shipFlip); return fin(); }
      sailing = true;
      const cx = (start.x + end.x) / 2 + (end.y - start.y) * 0.2, cy = (start.y + end.y) / 2 - (end.x - start.x) * 0.2;
      const dur = Math.min(maxDur, 300 + dist * 0.6), t0 = performance.now();
      let frame = 0;
      if (!zoom) ensureVisible(end);
      const fx = svgEl.querySelector(".sc-fx");
      const stepF = (now) => {
        if (!alive) return;
        const t = Math.min(1, (now - t0) / dur), e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        const x = (1 - e) ** 2 * start.x + 2 * (1 - e) * e * cx + e * e * end.x;
        const y = (1 - e) ** 2 * start.y + 2 * (1 - e) * e * cy + e * e * end.y;
        shipScale = s0 + (scale - s0) * e;
        placeShip(x, y, shipFlip);
        if (fx && frame++ % 4 === 0) { // a splash every few frames is plenty
          const b = el("circle", { cx: x + (shipFlip ? 26 : -26) * shipScale, cy: y + 10 * shipScale, r: 3 * shipScale, fill: "#FFFFFF", opacity: 0.8 }, fx);
          b.animate([{ opacity: 0.8 }, { opacity: 0 }], { duration: 700 }).onfinish = () => b.remove();
        }
        if (t < 1) requestAnimationFrame(stepF);
        else fin();
      };
      requestAnimationFrame(stepF);
    }
    function sailTo(c) {
      if (sailing || busy) return;
      hideTip();
      const name = islandOf(c);
      if (zoom !== name) return visitIsland(name, () => sailTo(c));
      sailShip(dockAt(c.id), portShipScale(c.id), () => onOpenRef.current(c.id), 550);
    }
    function ensureVisible(p) {
      const sc = scrollRef.current;
      if (!sc || sc.scrollWidth <= sc.clientWidth + 2) return;
      const vb = (svgEl.getAttribute("viewBox") || vbStr(W.WB)).split(/\s+/).map(Number), Wd = svgEl.clientWidth, H = svgEl.clientHeight;
      const k = Math.min(Wd / vb[2], H / vb[3]), ox = (Wd - vb[2] * k) / 2, oy = (H - vb[3] * k) / 2;
      sc.scrollTo({ left: (p.x - vb[0]) * k + ox - sc.clientWidth / 2, top: (p.y - vb[1]) * k + oy - sc.clientHeight / 2, behavior: "smooth" });
    }

    /* ---- tooltips ---- */
    function placeTip(g, dy) {
      const tip = tipRef.current, r = g.getBoundingClientRect(), s = stageRef.current.getBoundingClientRect();
      tip.hidden = false;
      tip.style.left = Math.max(140, Math.min(s.width - 140, r.left + r.width / 2 - s.left)) + "px";
      tip.style.top = Math.max(90, r.top - s.top + dy) + "px";
    }
    function showIslandTip(name, g) {
      const tip = tipRef.current;
      if (!tip) return;
      const list = W.byInd[name];
      const per = TIERS.map((t, i) => [t, list.filter((c) => c.tier === i).length]).filter((x) => x[1]);
      tip.innerHTML = `<span class="meta">${visited(name) ? "Island" : "Unexplored island"}</span><b>${esc(name)}</b>
        <span class="meta">${list.length} case${list.length === 1 ? "" : "s"}</span>
        <span class="meta sc-tiers">${per.map(([t, n]) => `<span><i style="background:${t.hex}"></i>${n} ${t.name.toLowerCase()}</span>`).join("")}</span>`;
      placeTip(g, 20);
    }
    function showTip(c, g) {
      const tip = tipRef.current;
      if (!tip) return;
      const tier = TIERS[c.tier];
      tip.innerHTML = `<span class="meta">${c.id} · ${isImprovement(c) ? "Improvement" : "Disruption"}</span><b>${esc(c.name)}</b>
        <span class="meta">${bars(c.tier)} ${tier.name}</span>`;
      placeTip(g, 0);
    }
    function hideTip() { if (tipRef.current) tipRef.current.hidden = true; }

    const onKey = (e) => { if (e.key === "Escape" && zoom && !hiddenRef.current) { e.preventDefault(); leaveIsland(); } };
    let rz = 0;
    const onResize = () => {
      cancelAnimationFrame(rz);
      rz = requestAnimationFrame(() => { if (zoom && !busy && !hiddenRef.current) svgEl.setAttribute("viewBox", vbStr(islandVB(zoom))); });
    };
    addEventListener("keydown", onKbd);
    addEventListener("pointerdown", onPtr);
    addEventListener("keydown", onKey);
    addEventListener("resize", onResize);
    apiRef.current = { leaveIsland, applyDim, onResize, hideTip };
    buildMap();

    return () => {
      alive = false;
      cancelAnimationFrame(camAnim);
      removeEventListener("keydown", onKbd);
      removeEventListener("pointerdown", onPtr);
      removeEventListener("keydown", onKey);
      removeEventListener("resize", onResize);
      svgEl.innerHTML = "";
    };
  }, [cases]);

  // The chart stays mounted under an open case (App hides it), so coming back
  // is instant. Refit the island view in case the window changed meanwhile.
  useEffect(() => {
    hiddenRef.current = hidden;
    if (hidden) apiRef.current.hideTip?.();
    else apiRef.current.onResize?.();
  }, [hidden]);

  // Dim cases outside the difficulty filter without rebuilding the chart.
  useEffect(() => {
    visibleRef.current = visibleIds;
    apiRef.current.applyDim?.();
  }, [visibleIds]);

  const zList = zoomed && world?.byInd[zoomed];

  return (
    <div className="sc-stage" ref={stageRef} hidden={hidden}>
      <div className="sc-mapscroll" ref={scrollRef}>
        <svg ref={svgRef} className="sc-map" preserveAspectRatio="xMidYMid meet" role="application"
          aria-label="Sea chart of case studies. Each island is an industry; open one to see its cases." />
      </div>
      {zList && (
        <div className="sc-zoombar">
          <button className="sc-leave" onClick={() => apiRef.current.leaveIsland?.()}>
            <Icon name="arrowLeft" size={15} /> All islands
          </button>
          <div className="sc-zb-title">
            <span className="sc-zb-ico" style={{ background: world.IND[zoomed].color }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="#0E2A3B" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
                dangerouslySetInnerHTML={{ __html: iconFor(zoomed) }} />
            </span>
            <span>
              <b>{zoomed}</b>
              <small>{zList.length} case{zList.length === 1 ? "" : "s"}</small>
            </span>
          </div>
        </div>
      )}
      <div className="sc-tip" ref={tipRef} hidden />
      <style>{SEA_CSS}</style>
    </div>
  );
}

const SEA_CSS = `
.sc-stage{position:absolute;inset:0;background:#2A8DB5;}
.sc-mapscroll{position:absolute;inset:0;overflow:auto;scrollbar-width:thin;border-radius:18px;}
.sc-map{display:block;width:100%;height:100%;min-width:960px;min-height:600px;}
.sc-mapscroll.zoom .sc-map{min-width:0;min-height:0;}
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
.sc-isl-hit{cursor:pointer;outline:none;}
.sc-isl-hit:focus-visible{stroke:#FFC83D;stroke-width:5;}
.sc-island:has(.sc-isl-hit:hover) .sc-flag rect{fill:#173C52;}
.sc-count{pointer-events:none;}
.sc-world-only,.sc-flag,.sc-count{transition:opacity .4s;}
.sc-map.zoomed .sc-world-only,.sc-map.zoomed .sc-flag,.sc-map.zoomed .sc-count{opacity:0;}
.sc-dot{transition:opacity .2s;}
.sc-dots{transition:opacity .3s;}
.sc-island.active .sc-dots{opacity:0;}
.sc-island.active .sc-isl-hit,.sc-trucks.off{display:none;}
.sc-pins .sc-pin{animation:scPinIn .35s ease-out .3s backwards;}
@keyframes scPinIn{from{opacity:0}to{opacity:1}}
.sc-map.moving *{animation-play-state:paused!important;}
.sc-dot.dim{opacity:.25;}
.sc-mist{transition:opacity .7s;}
.sc-mist.clearing{opacity:0;}
.sc-mist ellipse{animation:scMist var(--d,9s) ease-in-out var(--dl,0s) infinite alternate;transform-box:fill-box;transform-origin:center;}
@keyframes scMist{from{transform:translateX(-10px) scale(1)}to{transform:translateX(12px) scale(1.06)}}
.sc-pin{cursor:pointer;outline:none;}
.sc-pin .sc-pin-body{transition:transform .18s cubic-bezier(.2,.9,.3,1.4);transform-box:fill-box;transform-origin:center;}
.sc-pin:hover .sc-pin-body,.sc-pin:focus-visible .sc-pin-body{transform:scale(1.18);}
.sc-pin:focus-visible .sc-focus-ring{opacity:1;}
.sc-pin .sc-focus-ring{opacity:0;transition:opacity .15s;}
.sc-pin.dim{opacity:.28;}
.sc-bob{animation:scBob 2.6s ease-in-out infinite;}
@keyframes scBob{0%,100%{transform:translateY(0) rotate(0)}50%{transform:translateY(-2.5px) rotate(-1.5deg)}}
.sc-zoombar{position:absolute;top:14px;left:16px;z-index:5;display:flex;gap:10px;align-items:center;flex-wrap:wrap;max-width:calc(100% - 140px);}
.sc-leave{display:inline-flex;align-items:center;gap:7px;border:none;border-radius:10px;padding:10px 14px;background:#0E2A3B;color:#fff;font:700 14px 'Atkinson Hyperlegible','Segoe UI',system-ui,sans-serif;cursor:pointer;box-shadow:0 6px 18px rgba(14,42,59,.25);}
.sc-leave:hover{background:#173C52;}
.sc-leave:focus-visible{outline:3px solid #FFC83D;outline-offset:3px;}
.sc-zb-title{display:flex;align-items:center;gap:10px;background:rgba(14,42,59,.9);color:#fff;border-radius:12px;padding:6px 14px 6px 6px;}
.sc-zb-ico{width:34px;height:34px;border-radius:10px;display:grid;place-items:center;flex-shrink:0;}
.sc-zb-ico svg{width:20px;height:20px;}
.sc-zb-title b{font-family:'Bricolage Grotesque','Trebuchet MS',system-ui,sans-serif;font-size:16px;display:block;line-height:1.1;}
.sc-zb-title small{font-family:'JetBrains Mono',ui-monospace,Menlo,monospace;font-size:11px;color:#FFC83D;}
.sc-tip{position:absolute;pointer-events:none;background:#FFFFFF;color:#0E2A3B;border-radius:10px;padding:9px 12px;font-size:13px;max-width:280px;box-shadow:0 10px 30px rgba(14,42,59,.3);z-index:6;transform:translate(-50%,calc(-100% - 18px));font-family:'Atkinson Hyperlegible','Segoe UI',system-ui,sans-serif;}
.sc-tip b{font-family:'Bricolage Grotesque','Trebuchet MS',system-ui,sans-serif;display:block;font-size:14px;line-height:1.25;margin:2px 0 4px;}
.sc-tip .meta{font-family:'JetBrains Mono',ui-monospace,Menlo,monospace;font-size:11px;color:#4E6472;display:flex;align-items:center;gap:5px;flex-wrap:wrap;}
.sc-tip .sc-tiers{margin-top:3px;gap:4px 10px;}
.sc-tip .sc-tiers span{display:inline-flex;align-items:center;gap:4px;}
.sc-tip .sc-tiers i{width:8px;height:8px;border-radius:50%;display:inline-block;}
.sc-sig{width:13px;height:10px;vertical-align:-1px;}
@media (prefers-reduced-motion:reduce){
  .sc-wave,.sc-glint,.sc-surf,.sc-caustics,.sc-lane,.sc-bob,.sc-mist ellipse,.sc-foam{animation:none!important;}
  .sc-wave{opacity:.5;}
}
`;
