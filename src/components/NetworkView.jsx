import { useEffect, useMemo, useRef, useState } from "react";
import { TIERS, isImprovement } from "../data/model.js";
import { industriesOf } from "../data/industries.js";
import { ICONS } from "./Icon.jsx";

/* =====================================================================
   Network view — the "command center" map.
   A mind map of the library: industries branch out of HQ as tapering limbs,
   cases fan out from their industry as leaves, light pulses run along the limbs. Drawn on one
   <canvas> (not SVG/DOM), so the cost per frame grows with what is drawn,
   not with page complexity: 100+ industries and 1000+ cases stay smooth.
   Layout is generated (layoutNetwork) — nothing is placed by hand, nothing overlaps.
   ===================================================================== */

const SLOTS = 16;     // leaves shown per industry; the rest sit behind a "+N" leaf
const NODE_R = 7;

// deterministic noise per name, so the map looks hand-drawn but never changes between visits
function seeded(str) {
  let s = 2166136261;
  for (const ch of str) s = Math.imul(s ^ ch.charCodeAt(0), 16777619) >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}

/* Pure layout, mind-map style. Every industry is a branch growing out of HQ (0,0):
   - angular room is shared by size (bigger industries get a wider wedge), and big and small
     industries are interleaved around the circle so neither side gets crowded;
   - neighbours sit at different branch lengths and get a little noise, so it never reads as a ring;
   - each branch's leaves (cases) fan outward, away from HQ;
   - a relaxation pass pushes clusters apart until none overlap, whatever the count. */
export function layoutNetwork(groups) {
  const n = groups.length;
  // golden-ratio interleave: biggest first in the list, spread evenly around the circle
  const order = groups.map((g, i) => ({ g, i, key: (i * 0.6180339887) % 1 })).sort((a, b) => a.key - b.key);
  const weight = (g) => 1 + Math.sqrt(Math.min(g.cases.length, SLOTS));
  const total = groups.reduce((s, g) => s + weight(g), 0) || 1;
  let acc = 0;
  const hubs = order.map(({ g, i }, j) => {
    const R = seeded(g.name);
    const span = (weight(g) / total) * Math.PI * 2;
    const a = -Math.PI / 2 + acc + span / 2 + (R() - 0.5) * span * 0.3;
    acc += span;
    const r = 300 + (n > 7 ? [0, 150, 70][j % 3] : 0) + (R() - 0.5) * 80;
    const S = Math.min(g.cases.length, SLOTS);
    // pill size is estimated from the name here; the drawing measures the real text
    return { ...g, idx: i, x: Math.cos(a) * r, y: Math.sin(a) * r, S, F: 80 + 3.6 * S, bend: (R() - 0.5) * 0.5,
      jit: Array.from({ length: S }, () => (R() - 0.5) * 14), pw: 96 + g.name.length * 9.5 };
  });

  // relaxation: cluster = hub pushed a bit outward (the leaves fan that way), radius F
  const centre = (h) => { const L = Math.hypot(h.x, h.y) || 1; return [h.x + (h.x / L) * 55, h.y + (h.y / L) * 55]; };
  for (let it = 0; it < 240; it++) {
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const A = hubs[i], B = hubs[j], [ax, ay] = centre(A), [bx, by] = centre(B);
      const dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy) || 0.01, min = A.F + B.F;
      if (d < min) {
        const p = (min - d) / 2 / d;
        A.x -= dx * p; A.y -= dy * p; B.x += dx * p; B.y += dy * p;
      }
    }
    for (const h of hubs) {
      const L = Math.hypot(h.x, h.y) || 1, minR = 240 + h.F * 0.4;
      if (L < minR) { h.x *= minR / L; h.y *= minR / L; } else { h.x *= 0.996; h.y *= 0.996; } // gentle pull keeps it compact
    }
  }

  // leaf slots: a fan of up to SLOTS positions pointing away from HQ, in two staggered rows
  const fan = (h) => {
    const th = Math.atan2(h.y, h.x), S = h.S, span = S === 1 ? 0 : Math.min(2.7, 0.5 + 0.24 * S);
    h.ux = Math.cos(th); h.uy = Math.sin(th);
    h.slots = Array.from({ length: S }, (_, j) => {
      const a = th + (S === 1 ? 0 : (j / (S - 1) - 0.5) * span), d = 92 + (j % 2) * 38 + h.jit[j];
      return { dx: Math.cos(a) * d, dy: Math.sin(a) * d, a };
    });
  };
  hubs.forEach(fan);

  // second pass with the real shapes: pills are wide rectangles, leaves are points. Nudge any two
  // industries apart while a pill touches the other's pill or leaves, or two leaves touch.
  const nudge = (A, B, f) => {
    const dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy) || 1;
    A.x -= (dx / d) * f; A.y -= (dy / d) * f; B.x += (dx / d) * f; B.y += (dy / d) * f;
  };
  const pillHit = (h, x, y, pad) => Math.abs(x - h.x) < h.pw / 2 + pad && Math.abs(y - h.y) < 18 + pad;
  const clearHQ = (h) => { // keep the pill (and the HQ pulse ring) apart
    const L = Math.hypot(h.x, h.y) || 1, minR = 150 + h.pw / 2;
    if (L < minR) { h.x *= minR / L; h.y *= minR / L; }
  };
  for (let it = 0; it < 120; it++) {
    let moved = false;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const A = hubs[i], B = hubs[j];
      if (Math.hypot(A.x - B.x, A.y - B.y) > A.F + B.F + A.pw / 2 + B.pw / 2) continue; // far apart: skip
      let hit = Math.abs(A.x - B.x) < (A.pw + B.pw) / 2 + 12 && Math.abs(A.y - B.y) < 48;
      for (const s of B.slots) if (!hit && pillHit(A, B.x + s.dx, B.y + s.dy, 14)) hit = true;
      for (const s of A.slots) if (!hit && pillHit(B, A.x + s.dx, A.y + s.dy, 14)) hit = true;
      for (const s of A.slots) {
        if (hit) break;
        for (const t of B.slots) if (Math.hypot(A.x + s.dx - B.x - t.dx, A.y + s.dy - B.y - t.dy) < 22) { hit = true; break; }
      }
      if (hit) { nudge(A, B, 6); clearHQ(A); clearHQ(B); fan(A); fan(B); moved = true; }
    }
    if (!moved) break;
  }

  // hierarchy: with many industries, an outer one branches off the nearest inner one heading the same
  // way (like a sub-topic), so the limbs don't all crowd into HQ. Few industries: all straight from HQ.
  if (n > 12) {
    const byR = [...hubs].sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y));
    byR.forEach((h, i) => {
      const r = Math.hypot(h.x, h.y);
      let best = null, bd = r * 0.8;
      for (let j = 0; j < i; j++) {
        const p = byR[j], rp = Math.hypot(p.x, p.y);
        if (rp > r - 140 || (p.x * h.x + p.y * h.y) / (rp * r) < 0.82) continue; // must be inward and same heading
        const d = Math.hypot(p.x - h.x, p.y - h.y);
        if (d < bd) { bd = d; best = p; }
      }
      h.parent = best;
    });
  }

  let extent = 0;
  const box = { x0: -60, y0: -60, x1: 60, y1: 60 };
  for (const h of hubs) {
    extent = Math.max(extent, Math.hypot(h.x, h.y) + 190);
    for (const s of [{ dx: 0, dy: 0 }, ...h.slots]) {
      const x = h.x + s.dx, y = h.y + s.dy;
      box.x0 = Math.min(box.x0, x - 110); box.x1 = Math.max(box.x1, x + 110);
      box.y0 = Math.min(box.y0, y - 40); box.y1 = Math.max(box.y1, y + 40);
    }
    delete h.jit;
  }
  hubs.sort((a, b) => a.idx - b.idx);
  return { hubs, extent: Math.max(extent, 420), box };
}

/* Focus mode: one industry as its own mind map, in coordinates local to its hub.
   Sub-branches = the difficulty tiers present; leaves = every case (no "+N"), stacked in columns
   (10 rows, more for big groups) so each title gets its own row and can never overlap another. Wide screens split
   the tiers left/right of the hub (the larger share on the side away from HQ); narrow screens put
   everything on one side so titles stay readable. */
export function layoutFocus(hub, vis, narrow) {
  const ROW = 30;
  const SUBX = narrow ? 110 : 190, LEAFX = narrow ? 200 : 330, COLW = narrow ? 215 : 300, CLIP = narrow ? 26 : 36;
  const groups = TIERS.map((t, tier) => ({
    tier, t,
    // matching cases first, so a filter lines them up at the top of their branch
    cases: hub.cases.filter((c) => c.tier === tier).sort((a, b) => vis.has(b.id) - vis.has(a.id) || String(a.id).localeCompare(String(b.id))),
  })).filter((g) => g.cases.length);
  // rows per column: 10 for small groups; big groups get more columns *and* taller ones, so the
  // shape stays roughly as wide as tall instead of a long thin band (400 cases: 4 columns of 25)
  groups.forEach((g) => {
    const n = g.cases.length, cols = Math.max(1, Math.round(Math.sqrt(0.16 * n)));
    g.colmax = Math.max(10, Math.ceil(n / cols));
    g.rows = Math.min(g.colmax, n); g.hgt = g.rows * ROW + 46;
  });

  let sides = [groups, []];
  if (!narrow && groups.length > 1) {
    const total = groups.reduce((s, g) => s + g.hgt, 0);
    let acc = 0, cut = 1, best = Infinity;
    for (let i = 1; i < groups.length; i++) {
      acc += groups[i - 1].hgt;
      const d = Math.abs(2 * acc - total);
      if (d < best) { best = d; cut = i; }
    }
    sides = [groups.slice(0, cut), groups.slice(cut)];
    if (sides[1].reduce((s, g) => s + g.hgt, 0) > sides[0].reduce((s, g) => s + g.hgt, 0)) sides.reverse();
  }
  const outer = narrow ? 1 : hub.x >= 0 ? 1 : -1; // the side facing away from HQ
  const textW = CLIP * 6.9 + 24;                 // a title chip at 13px, estimated
  const box = { x0: -(hub.pw || 160) / 2 - 10, x1: (hub.pw || 160) / 2 + 10, y0: -40, y1: 40 };
  sides.forEach((list, si) => {
    const side = si === 0 ? outer : -outer;
    const H = list.reduce((s, g) => s + g.hgt, 0);
    let y = -H / 2;
    list.forEach((g) => {
      const gy = y + g.hgt / 2;
      y += g.hgt;
      g.side = side; g.sx = side * SUBX; g.sy = gy * 0.7;
      g.leaves = g.cases.map((c, i) => {
        const col = Math.floor(i / g.colmax), r = i % g.colmax, rc = Math.min(g.colmax, g.cases.length - col * g.colmax);
        const ly = gy + (r - (rc - 1) / 2) * ROW;
        const bow = Math.min(36, (ly - gy) ** 2 / 500); // a gentle arc, not a ruler-straight column
        const x = side * (LEAFX + col * COLW - bow);
        box.x0 = Math.min(box.x0, side < 0 ? x - textW : x - 20); box.x1 = Math.max(box.x1, side > 0 ? x + textW : x + 20);
        box.y0 = Math.min(box.y0, ly - 20); box.y1 = Math.max(box.y1, ly + 20);
        return { c, x, y: ly };
      });
    });
  });
  return { groups, box, clip: CLIP };
}
// HQ (world 0,0) falls inside an industry's focus map: true when the industry sits close to HQ
const hqInside = (h, L) => -h.x > L.box.x0 && -h.x < L.box.x1 && -h.y > L.box.y0 && -h.y < L.box.y1;

const AUTO_STILL = 24; // more industries than this: the map opens with motion paused

function reduceMotion() {
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}
// A soft round glow of one colour, drawn once and stamped with drawImage (much cheaper than shadowBlur).
const glowCache = new Map();
function glow(color, size = 64) {
  const key = color + size;
  if (glowCache.has(key)) return glowCache.get(key);
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d"), r = size / 2;
  const grad = g.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.35, "rgba(255,255,255,.45)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  g.globalCompositeOperation = "source-in";
  g.fillStyle = color;
  g.fillRect(0, 0, size, size);
  glowCache.set(key, c);
  return c;
}
const iconCache = new Map();
function iconImg(name, color, onload) {
  const key = name + color;
  if (iconCache.has(key)) return iconCache.get(key);
  const img = new Image();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ICONS.layers || ""}</svg>`;
  img.onload = onload;
  img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  iconCache.set(key, img);
  return img;
}

export default function NetworkView({ cases, visibleIds, onOpen, onIsland, focus = null, onFocus }) {
  const wrapRef = useRef(null), canvasRef = useRef(null), tipRef = useRef(null);
  const groups = useMemo(() => industriesOf(cases), [cases]);
  // like the sea chart: past AUTO_STILL industries the map opens paused (the Play button still works)
  const [motion, setMotion] = useState(() => !reduceMotion() && groups.length <= AUTO_STILL);
  useEffect(() => { if (groups.length > AUTO_STILL) setMotion(false); }, [groups.length]);
  const net = useMemo(() => layoutNetwork(groups), [groups]);

  // live values the imperative loop reads without re-subscribing
  const live = useRef({});
  live.current.onOpen = onOpen;
  live.current.onIsland = onIsland;
  live.current.visible = visibleIds;
  live.current.motion = motion;
  live.current.focus = focus;
  live.current.onFocus = onFocus;

  useEffect(() => {
    const wrap = wrapRef.current, canvas = canvasRef.current, ctx = canvas.getContext("2d");
    const css = getComputedStyle(wrap);
    const tok = (n, d) => css.getPropertyValue(n).trim() || d;
    const C = {
      signal: tok("--signal", "#4FD8FF"), dis: tok("--disruption", "#FF5C7A"), imp: tok("--improvement", "#14A5A0"),
      ink: tok("--ink", "#E8F1FF"), muted: tok("--muted", "#93A6C4"), hub: tok("--navy-2", "#0B1324"), violet: tok("--accent-2", "#9B8CFF"),
    };
    // the clock only advances while motion is on
    const S = { W: 0, H: 0, dpr: 1, cam: { x: 0, y: 0, k: 1 }, hits: [], hover: null, clock: 0, lastTs: 0, fontsOk: false, raf: 0, dirty: true, fly: null, info: null, infoFor: null, focus: null, fl: null };
    const total = cases.length;

    // per hub: the cases to draw (matching first, so a filter never hides them behind "+N")
    const shownOf = (h) => {
      const vis = live.current.visible;
      const list = [...h.cases].sort((a, b) => vis.has(b.id) - vis.has(a.id) || a.tier - b.tier);
      const shown = list.length > SLOTS ? list.slice(0, SLOTS - 1) : list;
      return { shown, rest: list.length - shown.length, matches: list.filter((c) => vis.has(c.id)).length };
    };

    const fitCam = () => {
      const b = net.box, k = Math.min(1.35, Math.max(0.1, Math.min(S.W / (b.x1 - b.x0), S.H / (b.y1 - b.y0)) * 0.94));
      return { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, k };
    };
    // camera for focus mode: fits the industry's own mind map, leaving room for the panel
    const focusLayout = (h) => {
      const narrow = S.W < 640, vis = live.current.visible;
      if (!S.fl || S.fl.hub !== h || S.fl.vis !== vis || S.fl.narrow !== narrow) S.fl = { hub: h, vis, narrow, L: layoutFocus(h, vis, narrow) };
      return S.fl.L;
    };
    const focusCam = (h) => {
      // keep clear of the panel (left on wide screens, top on narrow) and the zoom buttons (right)
      const b = focusLayout(h).box, narrow = S.W < 640, padL = narrow ? 0 : 290, padR = 64, padT = narrow ? 90 : 0;
      const k = Math.min(1.15, Math.max(0.3, Math.min((S.W - padL - padR) / (b.x1 - b.x0), (S.H - padT) / (b.y1 - b.y0)) * 0.94));
      return { x: h.x + (b.x0 + b.x1) / 2 - (padL - padR) / 2 / k, y: h.y + (b.y0 + b.y1) / 2 - padT / 2 / k, k };
    };
    const resize = () => {
      const r = wrap.getBoundingClientRect();
      S.dpr = Math.min(2, window.devicePixelRatio || 1);
      const first = !S.W;
      S.W = r.width; S.H = r.height;
      canvas.width = Math.round(S.W * S.dpr);
      canvas.height = Math.round(S.H * S.dpr);
      if (first) S.cam = fitCam();
      S.dirty = true;
    };

    const toWorld = (sx, sy) => ({ x: (sx - S.W / 2) / S.cam.k + S.cam.x, y: (sy - S.H / 2) / S.cam.k + S.cam.y });

    // cubic branch from a parent (HQ or an inner industry) to a hub, bent sideways by the hub's seeded amount
    const branch = (x0, y0, x1, y1, bend) => {
      const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, px = -dy / L, py = dx / L, b = bend * L * 0.45;
      return [x0, y0, x0 + dx * 0.38 + px * b, y0 + dy * 0.38 + py * b, x0 + dx * 0.72 + px * b * 0.55, y0 + dy * 0.72 + py * b * 0.55, x1, y1];
    };
    const bez = (P, t) => {
      const u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
      return [a * P[0] + b * P[2] + c * P[4] + d * P[6], a * P[1] + b * P[3] + c * P[5] + d * P[7]];
    };
    // a tapering limb: thick at HQ, thin at the hub (filled outline, sampled along the curve)
    const limb = (P, w0, w1) => {
      const N = 14, L = [], Rr = [];
      for (let i = 0; i <= N; i++) {
        const t = i / N, p = bez(P, t), q = bez(P, Math.min(1, t + 0.02)), o = bez(P, Math.max(0, t - 0.02));
        let nx = -(q[1] - o[1]), ny = q[0] - o[0];
        const l = Math.hypot(nx, ny) || 1, w = (w0 + (w1 - w0) * t) / 2;
        nx /= l; ny /= l;
        L.push([p[0] + nx * w, p[1] + ny * w]);
        Rr.push([p[0] - nx * w, p[1] - ny * w]);
      }
      ctx.beginPath();
      ctx.moveTo(L[0][0], L[0][1]);
      for (const p of L) ctx.lineTo(p[0], p[1]);
      for (let i = Rr.length - 1; i >= 0; i--) ctx.lineTo(Rr[i][0], Rr[i][1]);
      ctx.closePath();
      ctx.fill();
    };
    const pillW = (h) => {
      if (h._pw && S.fontsOk) return h._pw;
      ctx.font = `600 15px "Chakra Petch", system-ui, sans-serif`;
      const a = ctx.measureText(h.name).width;
      ctx.font = `700 10px "JetBrains Mono", monospace`;
      const b = ctx.measureText(`${h.cases.length}/${h.cases.length}`).width;
      return (h._pw = Math.ceil(40 + a + 12 + b + 14));
    };
    const roundRect = (x, y, w, hgt, r) => {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + hgt, r); ctx.arcTo(x + w, y + hgt, x, y + hgt, r);
      ctx.arcTo(x, y + hgt, x, y, r); ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    };
    const clip = (s, n) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);
    // an industry as a labelled pill: icon, name, count (or matches/total while filtered)
    const pill = (h, hx, hy, hov, matches, glowOn) => {
      const col = h.style.island, w = pillW(h), hh = 36, x0 = hx - w / 2, y0 = hy - hh / 2, px = 1 / S.cam.k;
      const ic = iconImg(h.style.icon, col, () => { S.dirty = true; });
      if (glowOn) ctx.drawImage(glow(col, 96), hx - w * 0.75, hy - w * 0.45, w * 1.5, w * 0.9);
      roundRect(x0, y0, w, hh, hh / 2);
      ctx.fillStyle = "rgba(11,19,36,.96)";
      ctx.fill();
      ctx.strokeStyle = col;
      ctx.lineWidth = (hov ? 2.6 : 1.6) * Math.max(1, px * 0.7);
      ctx.stroke();
      if (ic.complete && ic.naturalWidth) ctx.drawImage(ic, x0 + 11, hy - 10, 20, 20);
      text(h.name, x0 + 38, hy + 5, 15, "600", C.ink, "Chakra Petch", undefined, "left");
      const all = live.current.visible.size === total;
      text(all ? `${h.cases.length}` : `${matches}/${h.cases.length}`, x0 + w - 14, hy + 4, 10, "700", C.muted, "JetBrains Mono", undefined, "right");
      return w;
    };

    function draw() {
      const t = S.clock / 1000, { k } = S.cam, vis = live.current.visible;
      // the backdrop (deep space + vignette) is the stage's CSS background: no full-screen fill per frame
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      ctx.setTransform(S.dpr * k, 0, 0, S.dpr * k, S.dpr * (S.W / 2 - S.cam.x * k), S.dpr * (S.H / 2 - S.cam.y * k));
      const px = 1 / k; // one screen pixel in world units
      const tl = toWorld(0, 0), br = toWorld(S.W, S.H);

      // faint dot field (world space, only the visible part) instead of a ruled grid
      const step = k < 0.3 ? 240 : 60;
      ctx.fillStyle = "rgba(95,219,255,.10)";
      for (let x = Math.floor(tl.x / step) * step; x < br.x; x += step)
        for (let y = Math.floor(tl.y / step) * step; y < br.y; y += step) ctx.fillRect(x - px, y - px, 2 * px, 2 * px);

      const hovHub = S.hover?.hub;
      const hits = [];
      if (S.infoFor !== vis) { S.info = net.hubs.map((h) => shownOf(h)); S.infoFor = vis; }
      const info = S.info;
      const far = k < 0.35;           // zoomed far out: skip details nobody can see
      const pills = k * 15 >= 7;      // hub labels readable → draw hubs as labelled pills
      const leafText = k >= 1.5;      // close up: show case titles next to the leaves
      // glow budget: soft glows are the most expensive pixels; with many industries on screen they
      // are dropped (the map still reads the same, the frame rate stays smooth)
      const rich = (S.onScreen ?? 0) <= 30;
      let drawn = 0;
      const labels = []; // case titles: drawn last, on top of everything

      // current hub positions (a slow, small sway makes the map feel alive)
      const sw = S.focus ? 0 : 5; // focus mode holds still so titles are easy to read
      const pos = net.hubs.map((h, i) => [h.x + Math.sin(t * 0.32 + i * 1.7) * sw, h.y + Math.cos(t * 0.27 + i * 2.3) * sw]);
      const onScreen = (x, y, m) => x + m > tl.x && x - m < br.x && y + m > tl.y && y - m < br.y;

      // 1. limbs parent → industry, with a travelling pulse (off-screen limbs are skipped)
      net.hubs.forEach((h, i) => {
        const [hx, hy] = pos[i], [fx, fy] = h.parent ? pos[h.parent.idx] : [0, 0];
        const len = Math.hypot(hx - fx, hy - fy), m = len * 0.3 + 20;
        if (Math.max(hx, fx) + m < tl.x || Math.min(hx, fx) - m > br.x || Math.max(hy, fy) + m < tl.y || Math.min(hy, fy) - m > br.y) return;
        const P = branch(fx, fy, hx, hy, h.bend);
        const dim = info[i].matches === 0, on = hovHub === h || (h.parent && hovHub === h.parent);
        const from = h.parent ? h.parent.style.island : C.signal;
        ctx.globalAlpha = dim ? 0.1 : on ? 0.95 : 0.5;
        if (far) {
          // zoomed out: a plain stroke reads the same and is far cheaper than a tapered fill
          ctx.strokeStyle = h.style.island;
          ctx.lineWidth = (h.parent ? 1.6 : 2.4) * px;
          ctx.beginPath(); ctx.moveTo(P[0], P[1]); ctx.bezierCurveTo(P[2], P[3], P[4], P[5], P[6], P[7]); ctx.stroke();
        } else {
          const g = ctx.createLinearGradient(fx, fy, hx, hy);
          g.addColorStop(0, from); g.addColorStop(1, h.style.island);
          ctx.fillStyle = g;
          limb(P, Math.max(h.parent ? 4.5 : 7, 2 * px), Math.max(2.2, 1.2 * px));
        }
        ctx.globalAlpha = 1;
        if (!dim) {
          for (let p = 0; p < (far ? 1 : 2); p++) {
            const f = ((t * 120) / len + i * 0.137 + p * 0.5) % 1, [x, y] = bez(P, f);
            const s = 18 * Math.max(1, px * 0.8);
            ctx.drawImage(glow(p ? C.violet : C.signal, 32), x - s / 2, y - s / 2, s, s);
          }
        }
      });

      // 2. HQ
      const pulse = (t % 2.4) / 2.4;
      ctx.strokeStyle = `rgba(79,216,255,${0.5 * (1 - pulse)})`;
      ctx.lineWidth = 2 * px;
      ctx.beginPath(); ctx.arc(0, 0, 40 + pulse * 46, 0, Math.PI * 2); ctx.stroke();
      ctx.drawImage(glow(C.signal, 128), -80, -80, 160, 160);
      ctx.fillStyle = "#06101F";
      ctx.strokeStyle = C.signal;
      ctx.lineWidth = 2.5 * px;
      ctx.beginPath(); ctx.arc(0, 0, 38, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 30, t * 0.8, t * 0.8 + Math.PI * 1.3); ctx.strokeStyle = "rgba(79,216,255,.55)"; ctx.stroke();
      text("HQ", 0, 2, 16, "700", C.ink, "Chakra Petch");
      text(`${vis.size === total ? total : `${vis.size}/${total}`} CASES`, 0, 16, 8.5, "700", C.signal, "JetBrains Mono");

      // 3. each industry: leaf twigs, leaves, then the hub on top
      net.hubs.forEach((h, hi) => {
        const [hx, hy] = pos[hi];
        if (!onScreen(hx, hy, 200)) return; // off-screen: not drawn, not hit-tested
        if (S.focus === h) return;          // focused: drawn by drawFocus instead
        drawn++;
        const { shown, rest, matches } = info[hi];
        const col = h.style.island, dimHub = matches === 0, isHov = hovHub === h;
        const leaves = h.slots.map((s, j) => {
          const w = Math.sin(t * 0.9 + j * 1.7 + hi) * 2.5;
          return [hx + s.dx - Math.sin(s.a) * w, hy + s.dy + Math.cos(s.a) * w, s.a];
        });

        // twigs: one path per industry, each leaving the hub outward then curving to its leaf
        ctx.strokeStyle = col;
        ctx.globalAlpha = dimHub ? 0.12 : isHov ? 0.8 : 0.42;
        ctx.lineWidth = Math.max(1.4, 1.1 * px);
        ctx.beginPath();
        leaves.forEach(([x, y]) => { ctx.moveTo(hx, hy); ctx.quadraticCurveTo(hx + h.ux * 42, hy + h.uy * 42, x, y); });
        ctx.stroke();
        ctx.globalAlpha = 1;

        shown.forEach((c, j) => {
          const [x, y, a] = leaves[j];
          const on = vis.has(c.id), tierHex = TIERS[c.tier].hex, hov = S.hover?.c === c;
          ctx.globalAlpha = on ? 1 : 0.18;
          if (on && !far && rich) ctx.drawImage(glow(tierHex, 48), x - 16, y - 16, 32, 32);
          ctx.fillStyle = C.hub;
          ctx.strokeStyle = hov ? C.ink : tierHex;
          ctx.lineWidth = (hov ? 3 : 2.2) * Math.max(1, px * 0.6);
          ctx.beginPath(); ctx.arc(x, y, hov ? NODE_R + 3 : NODE_R, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = isImprovement(c) ? C.imp : C.dis;
          ctx.beginPath(); ctx.arc(x, y, 2.6, 0, Math.PI * 2); ctx.fill();
          // titles at a fixed 12px on screen: always when close up, or for the hovered industry
          // dense fans need more zoom before their titles fit side by side
          const titles = (leafText && (h.S <= 8 || k >= 2.2)) || (isHov && h.S <= 6 && k >= 0.55);
          if (titles && (on || hov)) {
            labels.push({ str: clip(c.name, 34), x, y, right: Math.cos(a) >= 0, hov, front: isHov || hov });
          }
          hits.push({ kind: "case", c, hub: h, x, y, r: NODE_R + 5 });
        });
        if (rest) {
          const [x, y] = leaves[leaves.length - 1], hov = S.hover?.more === h;
          ctx.globalAlpha = 1;
          ctx.fillStyle = C.hub;
          ctx.strokeStyle = hov ? C.ink : col;
          ctx.lineWidth = 1.5 * Math.max(1, px * 0.6);
          ctx.beginPath(); ctx.arc(x, y, 12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          text(`+${rest}`, x, y + 3.2, 9, "700", C.ink, "JetBrains Mono");
          hits.push({ kind: "more", hub: h, x, y, r: 15 });
        }

        // the industry node: a labelled pill when readable, a round badge when zoomed far out
        ctx.globalAlpha = dimHub ? 0.35 : 1;
        const ic = iconImg(h.style.icon, col, () => { S.dirty = true; });
        if (pills) {
          const w = pill(h, hx, hy, isHov, matches, rich || isHov);
          hits.push({ kind: "hub", hub: h, x: hx, y: hy, w, h: 36 });
        } else {
          if (rich || isHov) ctx.drawImage(glow(col, 96), hx - 60, hy - 60, 120, 120);
          ctx.fillStyle = C.hub;
          ctx.strokeStyle = col;
          ctx.lineWidth = 2 * px;
          ctx.beginPath(); ctx.arc(hx, hy, 26, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          if (ic.complete && ic.naturalWidth) ctx.drawImage(ic, hx - 14, hy - 14, 28, 28);
          hits.push({ kind: "hub", hub: h, x: hx, y: hy, r: 30 });
        }
        ctx.globalAlpha = 1;
      });
      // titles on small dark chips so they stay readable over limbs and neighbouring pills
      const fs = 12 * px, padX = 5 * px, hgt = 18 * px;
      labels.sort((a, b) => a.front - b.front).forEach(({ str, x, y, right, hov }) => {
        ctx.font = `${hov ? 700 : 400} ${fs}px "Atkinson Hyperlegible", system-ui, sans-serif`;
        const w = ctx.measureText(str).width, x0 = right ? x + NODE_R + 4 * px : x - NODE_R - 4 * px - w - 2 * padX;
        roundRect(x0, y - hgt / 2, w + 2 * padX, hgt, 4 * px);
        ctx.fillStyle = "rgba(4,7,15,.86)";
        ctx.fill();
        ctx.textAlign = "left";
        ctx.fillStyle = hov ? C.ink : C.muted;
        ctx.fillText(str, x0 + padX, y + fs * 0.35);
      });

      if ((S.onScreen ?? 0) <= 30 !== drawn <= 30) S.dirty = true; // budget changed: redraw once more
      S.onScreen = drawn;
      S.hits = S.focus ? drawFocus(S.focus, t, tl, br) : hits;
    }

    // Focus mode: veil the whole map, light the path back to HQ, then draw the industry's own mind map.
    function drawFocus(h, t, tl, br) {
      const vis = live.current.visible, L = focusLayout(h), hits = [], px = 1 / S.cam.k;
      const hx = h.x, hy = h.y, col = h.style.island;
      ctx.fillStyle = "rgba(4,7,15,.84)";
      ctx.fillRect(tl.x, tl.y, br.x - tl.x, br.y - tl.y);

      // the route back to HQ (through any parent industries); faded when HQ sits inside the focus map
      const inside = hqInside(h, L);
      for (let n = h; n; n = n.parent) {
        const [fx, fy] = n.parent ? [n.parent.x, n.parent.y] : [0, 0];
        const g = ctx.createLinearGradient(fx, fy, n.x, n.y);
        g.addColorStop(0, n.parent ? n.parent.style.island : C.signal); g.addColorStop(1, n.style.island);
        ctx.fillStyle = g;
        ctx.globalAlpha = inside ? 0.3 : 0.85;
        limb(branch(fx, fy, n.x, n.y, n.bend), n.parent ? 4.5 : 7, 2.2);
        ctx.globalAlpha = 1;
        if (n !== h) { ctx.fillStyle = n.style.island; ctx.beginPath(); ctx.arc(n.x, n.y, 7, 0, Math.PI * 2); ctx.fill(); }
      }
      if (!inside) {
        ctx.drawImage(glow(C.signal, 128), -60, -60, 120, 120);
        ctx.fillStyle = "#06101F"; ctx.strokeStyle = C.signal; ctx.lineWidth = 2 * px;
        ctx.beginPath(); ctx.arc(0, 0, 30, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        text("HQ", 0, 5, 14, "700", C.ink, "Chakra Petch");
      }

      const labels = [];
      L.groups.forEach((g, gi) => {
        const tc = g.t.hex, sx = hx + g.sx, sy = hy + g.sy;
        const m = g.cases.filter((c) => vis.has(c.id)).length;
        // tier branch: industry colour fading into the tier colour, with a travelling pulse
        const P = branch(hx, hy, sx, sy, 0.22 * g.side * (g.sy >= 0 ? 1 : -1));
        const gr = ctx.createLinearGradient(hx, hy, sx, sy);
        gr.addColorStop(0, col); gr.addColorStop(1, tc);
        ctx.fillStyle = gr;
        ctx.globalAlpha = m ? 0.95 : 0.3;
        limb(P, 6, 3);
        if (m) {
          const f = (t * 0.45 + gi * 0.29) % 1, [x, y] = bez(P, f);
          ctx.drawImage(glow(tc, 32), x - 9, y - 9, 18, 18);
        }
        // twigs: matching ones brighter, drawn as two paths
        [true, false].forEach((want) => {
          ctx.strokeStyle = tc;
          ctx.globalAlpha = want ? 0.6 : 0.14;
          ctx.lineWidth = Math.max(1.3, px);
          ctx.beginPath();
          g.leaves.forEach(({ c, x, y }) => {
            if (vis.has(c.id) !== want) return;
            const lx = hx + x, ly = hy + y;
            ctx.moveTo(sx, sy);
            ctx.bezierCurveTo(sx + g.side * 70, sy, lx - g.side * 70, ly, lx, ly);
          });
          ctx.stroke();
        });
        // leaves
        g.leaves.forEach(({ c, x, y }) => {
          const lx = hx + x, ly = hy + y, on = vis.has(c.id), hov = S.hover?.c === c;
          ctx.globalAlpha = on ? 1 : 0.25;
          if (on) ctx.drawImage(glow(tc, 48), lx - 15, ly - 15, 30, 30);
          ctx.fillStyle = C.hub;
          ctx.strokeStyle = hov ? C.ink : tc;
          ctx.lineWidth = hov ? 3 : 2.2;
          ctx.beginPath(); ctx.arc(lx, ly, hov ? NODE_R + 3 : NODE_R, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = isImprovement(c) ? C.imp : C.dis;
          ctx.beginPath(); ctx.arc(lx, ly, 2.6, 0, Math.PI * 2); ctx.fill();
          labels.push({ c, str: clip(c.name, L.clip), x: lx, y: ly, right: g.side > 0, hov, on });
          hits.push({ kind: "case", c, hub: h, x: lx, y: ly, r: NODE_R + 6 });
        });
        // the tier node: a small pill "Easy 7" (or "Easy 3/7" while filtered)
        ctx.globalAlpha = m ? 1 : 0.45;
        const cnt = m === g.cases.length ? `${g.cases.length}` : `${m}/${g.cases.length}`;
        ctx.font = `600 12px "Chakra Petch", system-ui, sans-serif`;
        const w = ctx.measureText(g.t.name).width + 22 + cnt.length * 7.5 + 14;
        roundRect(sx - w / 2, sy - 13, w, 26, 13);
        ctx.fillStyle = "rgba(11,19,36,.96)"; ctx.fill();
        ctx.strokeStyle = tc; ctx.lineWidth = 1.6; ctx.stroke();
        text(g.t.name, sx - w / 2 + 12, sy + 4, 12, "600", C.ink, "Chakra Petch", undefined, "left");
        text(cnt, sx + w / 2 - 11, sy + 4, 10, "700", tc, "JetBrains Mono", undefined, "right");
        ctx.globalAlpha = 1;
      });

      // case titles: world-sized (they scale with zoom), one row each, so they never collide
      if (13 * S.cam.k >= 6) {
        labels.forEach(({ c, str, x, y, right, hov, on }) => {
          ctx.font = `${hov ? 700 : 400} 13px "Atkinson Hyperlegible", system-ui, sans-serif`;
          const w = ctx.measureText(str).width, x0 = right ? x + NODE_R + 6 : x - NODE_R - 6 - w - 12;
          ctx.globalAlpha = on || hov ? 1 : 0.4;
          roundRect(x0, y - 10, w + 12, 20, 5);
          ctx.fillStyle = hov ? "rgba(24,42,72,.96)" : "rgba(4,7,15,.86)"; ctx.fill();
          ctx.textAlign = "left";
          ctx.fillStyle = hov || on ? C.ink : C.muted;
          ctx.fillText(str, x0 + 6, y + 4.5);
          // the title is clickable too (a much bigger target than the dot)
          hits.push({ kind: "case", c, hub: h, x: x0 + (w + 12) / 2, y, w: w + 12, h: 20, lx: x, ly: y });
        });
        ctx.globalAlpha = 1;
      }

      // the industry itself, on top
      const isHov = S.hover?.hub === h && !S.hover?.c;
      const w = pill(h, hx, hy, isHov, h.cases.filter((c) => vis.has(c.id)).length, true);
      hits.push({ kind: "focusHub", hub: h, x: hx, y: hy, w, h: 36 });
      return hits;
    }

    function text(str, x, y, size, weight, color, family, maxW, align = "center") {
      if (size * S.cam.k < 5.5) return; // unreadably small: skip
      ctx.font = `${weight} ${size}px "${family}", system-ui, sans-serif`;
      ctx.textAlign = align;
      ctx.fillStyle = color;
      ctx.fillText(str, x, y, maxW);
    }

    // ---- loop: continuous while motion is on, on demand otherwise ----
    function frame(ts) {
      S.raf = 0;
      const dt = S.lastTs ? Math.min(100, ts - S.lastTs) : 0;
      S.lastTs = ts;
      if (live.current.motion) S.clock += dt;
      if (S.fly) {
        const { from, to, t0, dur, done } = S.fly, e = Math.min(1, (ts - t0) / dur), q = e < 0.5 ? 2 * e * e : 1 - (-2 * e + 2) ** 2 / 2;
        S.cam = { x: from.x + (to.x - from.x) * q, y: from.y + (to.y - from.y) * q, k: from.k + (to.k - from.k) * q };
        if (e >= 1) { S.fly = null; done?.(); }
        S.dirty = true;
      }
      if (live.current.motion || S.dirty) { S.dirty = false; draw(); } // draw() may ask for one more frame
      if (live.current.motion || S.fly || S.dirty) S.raf = requestAnimationFrame(frame);
      else S.lastTs = 0;
    }
    const kick = () => { S.dirty = true; if (!S.raf) S.raf = requestAnimationFrame(frame); };
    live.current.kick = kick;

    const flyTo = (to, dur, done) => {
      if (reduceMotion() || dur === 0) { S.cam = to; kick(); done?.(); return; }
      S.fly = { from: { ...S.cam }, to, t0: performance.now(), dur, done };
      kick();
    };
    live.current.zoomBy = (f) => flyTo({ ...S.cam, k: Math.min(3, Math.max(0.1, S.cam.k * f)) }, 220);
    live.current.fit = () => flyTo(S.focus ? focusCam(S.focus) : fitCam(), 380);
    // enter / leave / switch focus (driven by the URL, so Back and shared links work)
    const applyFocus = (name, instant) => {
      const h = (name && net.hubs.find((x) => x.name === name)) || null;
      if (h === S.focus) return;
      S.focus = h; S.fl = null; S.hover = null; tip.hidden = true;
      flyTo(h ? focusCam(h) : fitCam(), instant ? 0 : 560);
    };
    live.current.applyFocus = applyFocus;

    // ---- pointer: hover, click, drag-pan, wheel and pinch zoom ----
    const tip = tipRef.current;
    const hitAt = (sx, sy) => {
      const p = toWorld(sx, sy);
      let best = null, bd = Infinity;
      const slack = 4 / S.cam.k;
      for (const h of S.hits) {
        // pills are rectangles: inside counts as distance 0; leaves and badges are circles
        const d = h.w
          ? (Math.abs(h.x - p.x) <= h.w / 2 + slack && Math.abs(h.y - p.y) <= h.h / 2 + slack ? 0 : Infinity)
          : Math.hypot(h.x - p.x, h.y - p.y) <= h.r + slack ? Math.hypot(h.x - p.x, h.y - p.y) : Infinity;
        if (d < bd) { bd = d; best = h; }
      }
      return best;
    };
    const showTip = (h, sx, sy) => {
      if (!h) { tip.hidden = true; return; }
      const vis = live.current.visible;
      if (h.kind === "case") {
        const c = h.c, t = TIERS[c.tier];
        tip.innerHTML = `<span class="m">${c.id} · ${esc(h.hub.name)}</span><b>${esc(c.name)}</b><span class="m"><i style="background:${t.hex}"></i>${t.name} · ${isImprovement(c) ? "Improvement" : "Disruption"}</span>`;
      } else {
        const m = h.hub.cases.filter((c) => vis.has(c.id)).length;
        const act = h.kind === "focusHub" ? "click to open the industry page" : h.kind === "more" ? "click to see all" : "click to explore";
        tip.innerHTML = `<span class="m">Industry</span><b>${esc(h.hub.name)}</b><span class="m">${h.hub.cases.length} cases${m !== h.hub.cases.length ? ` · ${m} match` : ""} · ${act}</span>`;
      }
      tip.hidden = false;
      tip.style.left = Math.max(130, Math.min(S.W - 130, sx)) + "px";
      tip.style.top = sy + "px";
    };
    const setHover = (h, sx, sy) => {
      const next = h ? { hub: h.hub, c: h.kind === "case" ? h.c : null, more: h.kind === "more" ? h.hub : null } : null;
      const same = (S.hover?.c ?? S.hover?.hub) === (next?.c ?? next?.hub) && S.hover?.more === next?.more;
      S.hover = next;
      canvas.style.cursor = h ? "pointer" : "grab";
      showTip(h, sx, sy);
      if (!same) kick();
    };

    const ptrs = new Map();
    let down = null, pinch = null;
    const local = (e) => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const onDown = (e) => {
      try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic or finished pointer */ }
      ptrs.set(e.pointerId, local(e));
      if (ptrs.size === 2) {
        const [a, b] = [...ptrs.values()];
        pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), k: S.cam.k };
        down = null;
      } else down = { ...local(e), cam: { ...S.cam }, moved: false };
    };
    const onMove = (e) => {
      const p = local(e);
      if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, p);
      if (pinch && ptrs.size === 2) {
        const [a, b] = [...ptrs.values()];
        S.cam.k = Math.min(3, Math.max(0.1, (pinch.k * Math.hypot(a.x - b.x, a.y - b.y)) / pinch.d));
        return kick();
      }
      if (down) {
        const dx = p.x - down.x, dy = p.y - down.y;
        if (!down.moved && Math.hypot(dx, dy) > 4) { down.moved = true; canvas.style.cursor = "grabbing"; tip.hidden = true; }
        if (down.moved) { S.cam.x = down.cam.x - dx / S.cam.k; S.cam.y = down.cam.y - dy / S.cam.k; return kick(); }
      }
      if (e.pointerType !== "touch") setHover(hitAt(p.x, p.y), p.x, p.y);
    };
    const onUp = (e) => {
      ptrs.delete(e.pointerId);
      if (ptrs.size < 2) pinch = null;
      const p = local(e);
      if (down && !down.moved) {
        const h = hitAt(p.x, p.y);
        if (h?.kind === "case") {
          tip.hidden = true;
          flyTo({ x: h.lx ?? h.x, y: h.ly ?? h.y, k: Math.max(S.cam.k, 1.6) }, 420, () => live.current.onOpen(h.c.id));
        } else if (h?.kind === "focusHub") live.current.onIsland(h.hub.name); // focused: open its page
        else if (h) live.current.onFocus?.(h.hub.name);                       // an industry or its "+N": focus it
        else if (S.focus) live.current.onFocus?.(null);                       // empty space: back to the full map
      }
      down = null;
      canvas.style.cursor = "grab";
    };
    const onWheel = (e) => {
      e.preventDefault();
      const p = local(e), w = toWorld(p.x, p.y);
      const k = Math.min(3, Math.max(0.1, S.cam.k * Math.exp(-e.deltaY * 0.0015)));
      S.cam = { k, x: w.x - (p.x - S.W / 2) / k, y: w.y - (p.y - S.H / 2) / k };
      setHover(null);
      kick();
    };
    const onLeave = () => { if (!down) setHover(null); };
    const onKey = (e) => {
      const m = 60 / S.cam.k, map = { ArrowLeft: [-m, 0], ArrowRight: [m, 0], ArrowUp: [0, -m], ArrowDown: [0, m] };
      if (map[e.key]) { e.preventDefault(); S.cam.x += map[e.key][0]; S.cam.y += map[e.key][1]; kick(); }
      else if (e.key === "+" || e.key === "=") live.current.zoomBy(1.25);
      else if (e.key === "-") live.current.zoomBy(0.8);
      else if (e.key === "0") live.current.fit();
    };
    // Esc leaves focus mode (unless the user is typing somewhere)
    const onEsc = (e) => {
      if (e.key !== "Escape" || !S.focus || e.defaultPrevented) return;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName)) return;
      live.current.onFocus?.(null);
    };
    window.addEventListener("keydown", onEsc);

    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);
    canvas.addEventListener("pointerleave", onLeave);
    canvas.addEventListener("wheel", onWheel, { passive: false });
    canvas.addEventListener("keydown", onKey);
    const ro = new ResizeObserver(() => { resize(); kick(); });
    ro.observe(wrap);
    resize();
    applyFocus(live.current.focus, true); // opened from a link that already has ?focus=
    document.fonts?.ready.then(() => { S.fontsOk = true; net.hubs.forEach((h) => delete h._pw); kick(); });
    kick();

    return () => {
      cancelAnimationFrame(S.raf);
      ro.disconnect();
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      canvas.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("wheel", onWheel);
      canvas.removeEventListener("keydown", onKey);
      window.removeEventListener("keydown", onEsc);
    };
  }, [net, cases]);

  // filter changes and the motion toggle just ask for a redraw
  useEffect(() => { live.current.kick?.(); }, [visibleIds]);
  useEffect(() => { live.current.kick?.(); }, [motion]);
  useEffect(() => { live.current.applyFocus?.(focus); }, [focus]);

  const nVis = visibleIds.size;
  const fg = focus ? groups.find((g) => g.name === focus) : null;
  const fMatch = fg ? fg.cases.filter((c) => visibleIds.has(c.id)).length : 0;
  return (
    <div className="nw-stage" ref={wrapRef}>
      <canvas ref={canvasRef} className="nw-canvas" tabIndex={0}
        aria-label={`Network mind map: ${groups.length} industries branching from HQ, ${cases.length} cases. Drag to pan, scroll or plus/minus to zoom, 0 to fit. Use the industry links for keyboard access.`} />
      <div className="nw-tip" ref={tipRef} hidden />

      {fg ? (
        <div className="nw-hud nw-focus hud" style={{ "--isl": fg.style.island }}>
          <button type="button" className="nw-back" onClick={() => onFocus?.(null)}>← Full map <kbd>Esc</kbd></button>
          <span className="kicker">Industry focus</span>
          <b aria-live="polite">{fg.name}</b>
          <span className="nw-sub">{fMatch === fg.cases.length ? `${fg.cases.length} cases` : `${fMatch} of ${fg.cases.length} cases match`}</span>
          <ul>
            {TIERS.map((t, i) => {
              const n = fg.cases.filter((c) => c.tier === i).length;
              return n ? <li key={t.name}><i className="ring" style={{ borderColor: t.hex }} />{t.name} · {n}</li> : null;
            })}
            <li><i className="dot" style={{ background: "var(--disruption)" }} />Disruption</li>
            <li><i className="dot" style={{ background: "var(--improvement)" }} />Improvement</li>
          </ul>
          <button type="button" className="nw-open" onClick={() => onIsland(fg.name)}>Open industry page →</button>
        </div>
      ) : (
      <div className="nw-hud hud">
        <span className="kicker">Supply network</span>
        <b>{groups.length} industries · {nVis === cases.length ? cases.length : `${nVis}/${cases.length}`} cases</b>
        <ul>
          {TIERS.map((t) => <li key={t.name}><i className="ring" style={{ borderColor: t.hex }} />{t.name}</li>)}
          <li><i className="dot" style={{ background: "var(--disruption)" }} />Disruption</li>
          <li><i className="dot" style={{ background: "var(--improvement)" }} />Improvement</li>
        </ul>
      </div>
      )}

      <nav className="nw-skip" aria-label="Industry hubs">
        <span className="kicker">Jump to an industry</span>
        {groups.map((g) => <button key={g.name} type="button" onClick={() => onFocus ? onFocus(g.name) : onIsland(g.name)}>{g.name} ({g.cases.length})</button>)}
      </nav>

      <div className="nw-ctrl">
        <button type="button" onClick={() => live.current.zoomBy?.(1.25)} aria-label="Zoom in">+</button>
        <button type="button" onClick={() => live.current.zoomBy?.(0.8)} aria-label="Zoom out">−</button>
        <button type="button" onClick={() => live.current.fit?.()} aria-label={fg ? `Fit ${fg.name}` : "Fit the whole network"}>Fit</button>
      </div>
      <button type="button" className="nw-motion" aria-pressed={!motion} onClick={() => setMotion(!motion)}>
        {motion ? "❚❚ Pause motion" : "▶ Play motion"}
      </button>
      <style>{NET_CSS}</style>
    </div>
  );
}

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

const NET_CSS = `
.nw-stage{position:absolute;inset:0;background:radial-gradient(75% 75% at 50% 50%,#0B1630,#04070F);overflow:hidden;}
.nw-canvas{position:absolute;inset:0;width:100%;height:100%;display:block;cursor:grab;touch-action:none;outline:none;}
.nw-canvas:focus-visible{box-shadow:inset 0 0 0 2px var(--signal);}
.nw-tip{position:absolute;z-index:5;transform:translate(-50%,calc(-100% - 18px));pointer-events:none;min-width:200px;max-width:280px;
  background:rgba(11,19,36,.96);border:1px solid rgba(79,216,255,.5);border-radius:10px;padding:9px 12px;box-shadow:0 0 24px -6px var(--glow),var(--shadow-float);
  display:flex;flex-direction:column;gap:3px;color:var(--ink);font-size:13px;}
.nw-tip[hidden]{display:none;}
.nw-tip b{font-family:var(--font-display);font-size:14.5px;line-height:1.25;}
.nw-tip .m{font-family:var(--font-mono);font-size:10.5px;color:var(--muted);display:flex;align-items:center;gap:6px;}
.nw-tip i{width:8px;height:8px;border-radius:50%;}
.nw-hud{position:absolute;left:16px;top:16px;z-index:3;display:flex;flex-direction:column;gap:6px;padding:12px 14px;border-radius:12px;
  background:rgba(11,19,36,.78);border:1px solid var(--hairline-strong);backdrop-filter:blur(6px);max-width:260px;}
.nw-hud b{font-family:var(--font-display);font-size:16px;color:var(--ink);}
.nw-hud ul{list-style:none;margin:2px 0 0;padding:0;display:grid;grid-template-columns:1fr 1fr;gap:4px 12px;font-size:11.5px;color:var(--muted);}
.nw-hud li{display:flex;align-items:center;gap:6px;}
.nw-hud .ring{width:10px;height:10px;border-radius:50%;border:2px solid;}
.nw-hud .dot{width:6px;height:6px;border-radius:50%;margin:0 2px;}
.nw-skip{position:absolute;left:16px;top:16px;z-index:6;display:flex;flex-wrap:wrap;gap:6px;max-width:min(560px,calc(100% - 32px));padding:12px;border-radius:12px;
  background:var(--surface-2);border:1px solid var(--signal);clip-path:inset(50%);height:1px;overflow:hidden;}
.nw-skip:focus-within{clip-path:none;height:auto;}
.nw-skip .kicker{width:100%;}
.nw-skip button{font:inherit;font-size:12.5px;color:var(--ink);background:var(--surface);border:1px solid var(--hairline-strong);border-radius:var(--r-pill);padding:5px 11px;cursor:pointer;}
.nw-ctrl{position:absolute;right:16px;bottom:16px;z-index:3;display:flex;flex-direction:column;gap:6px;}
.nw-ctrl button,.nw-motion{font:inherit;font-weight:700;color:var(--ink);background:rgba(11,19,36,.85);border:1px solid var(--hairline-strong);border-radius:10px;cursor:pointer;transition:border-color var(--t-fast),box-shadow var(--t-fast);}
.nw-ctrl button{width:40px;height:40px;font-size:18px;}
.nw-ctrl button:last-child{font-size:11.5px;font-family:var(--font-mono);}
.nw-motion{position:absolute;left:16px;bottom:16px;z-index:3;font-size:12.5px;padding:8px 14px;border-radius:var(--r-pill);}
.nw-ctrl button:hover,.nw-motion:hover{border-color:var(--signal);box-shadow:0 0 16px -6px var(--glow);}
.nw-focus{border-color:color-mix(in srgb,var(--isl) 60%,transparent);box-shadow:0 0 30px -12px var(--isl);min-width:220px;}
.nw-focus b{font-size:20px;color:var(--isl);}
.nw-sub{font-family:var(--font-mono);font-size:11.5px;color:var(--muted);}
.nw-back,.nw-open{font:inherit;font-size:12.5px;font-weight:700;cursor:pointer;border-radius:var(--r-pill);transition:border-color var(--t-fast),box-shadow var(--t-fast);}
.nw-back{align-self:flex-start;display:inline-flex;align-items:center;gap:8px;color:var(--ink);background:var(--surface-3);border:1px solid var(--hairline-strong);padding:5px 10px;margin-bottom:4px;}
.nw-back kbd{font-family:var(--font-mono);font-size:10px;color:var(--muted);border:1px solid var(--hairline-strong);border-radius:4px;padding:0 4px;}
.nw-open{margin-top:6px;color:var(--navy);background:var(--isl);border:0;padding:7px 12px;}
.nw-back:hover{border-color:var(--signal);}
.nw-open:hover{box-shadow:0 0 18px -4px var(--isl);}
@media (max-width:640px){.nw-hud ul{display:none;}.nw-hud{padding:9px 12px;}
  .nw-focus{left:10px;right:10px;top:10px;max-width:none;flex-direction:row;flex-wrap:wrap;align-items:center;gap:4px 10px;}
  .nw-focus .kicker,.nw-back kbd{display:none;}.nw-focus b{font-size:16px;}.nw-back,.nw-open{margin:0;}}
`;
