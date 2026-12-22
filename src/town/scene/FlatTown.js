/* Chain Town without 3D: the same town drawn flat on a canvas, for browsers without WebGL. It has
   the same methods as TownScene, so the pages don't need to know which of the two they talk to. */
import { ISLAND, PICKS, ROAD_W, inLane, onPath } from "./layout.js";
import { viewsOf, anchorsOf } from "./views.js";
import { lookOf, BURGER } from "./look.js";
import { pilesOf, stockOf } from "./actors.js";
import { C } from "./kit.js";
import { newTown, step, STEP, build, remove, trouble, mend } from "../sim.js";
import { EVENTS } from "../events.js";

const FRONT = { pts: [[-6.7, 0], [-4.2, 0]] }; // the piece of road in front of the maker
const LEAN = 0.72; // how much the ground is tipped towards the viewer

export class FlatTown {
  constructor(host, { game = BURGER, has, vault, reduced, onFrame, onEvent } = {}) {
    Object.assign(this, { host, vault, reduced, onFrame, onEvent, pace: 1, t: 0, debt: 0, last: 0, raf: 0, view: "town", inset: { top: 0, bottom: 0, right: 0 }, digital: 0, sick: false, tried: {} });
    const l = (this.of = lookOf(game));
    this.game = game; this.map = l.map; this.views = viewsOf(l.map); this.anchors = anchorsOf(l.map); this.piles = pilesOf(l.map);
    this.sim = newTown(has, l.map);
    this.canvas = document.createElement("canvas");
    this.canvas.style.cssText = "width:100%;height:100%";
    host.appendChild(this.canvas);
    this.g = this.canvas.getContext("2d");
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.onVis = () => { cancelAnimationFrame(this.raf); this.last = 0; if (!document.hidden) this.raf = requestAnimationFrame(this.frame); };
    document.addEventListener("visibilitychange", this.onVis);
    this.resize();
    this.onVis();
  }
  resize() {
    this.w = this.host.clientWidth || 1; this.h = this.host.clientHeight || 1;
    this.ratio = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = this.w * this.ratio; this.canvas.height = this.h * this.ratio;
    this.look(this.view, true);
  }
  setInset(inset) { this.inset = inset; this.look(this.view); }
  look(name, now) {
    this.view = name;
    const v = this.views[name], i = this.inset, x0 = i.left || 0, w = this.w - x0 - (i.right || 0), h = Math.max(120, this.h - i.top - i.bottom);
    this.to = { s: Math.min(w / v.w, h / v.h) * 0.98, x: v.at[0], z: v.at[2], cx: x0 + w / 2, cy: i.top + h / 2 };
    if (now || this.reduced || !this.cam) this.cam = { ...this.to };
  }
  at(x, z, y = 0) { const c = this.cam; return [c.cx + (x - c.x) * c.s, c.cy + ((z - c.z) * LEAN - y * 0.72) * c.s]; }
  project = (name) => { const [x, y, z] = this.anchors[name], p = this.at(x, z, y); return { x: p[0], y: p[1] }; };

  setPace(p) { this.pace = p; }
  event(name) { EVENTS[name]?.(this.sim); if (name === "storm") this.storm = true; if (name === "sick" || name === "ill") this.sick = true; if (name === "swap") this.sick = false; this.onEvent?.(name); }
  trouble(key) { trouble(this.sim, key); if (key === "bad") this.sick = true; this.onEvent?.(key); }
  mend(key) { mend(this.sim, key); if (key === "bad") this.sick = false; }
  build(key, done) { build(this.sim, key); if (key === "check") this.sick = false; this.onEvent?.("thud"); done?.(); }
  unbuild(key) { remove(this.sim, key); }
  tryOut(id) { this.tried[id] = true; if (id === "source2") this.build("source2"); this.onEvent?.("thud"); }
  trail(done) { if (this.sim.has.check || this.sim.has.look) this.choosing = true; else this.pin = this.map.PLACES.maker; done?.(); }
  found() { if (this.choosing) this.solved = true; else this.pin = this.map.PLACES.source2; }
  setDigital(on) { this.digital = on ? 1 : 0; }
  celebrate() { if (!this.of.calm) this.onEvent?.("cheer"); }

  frame = (now) => {
    this.raf = requestAnimationFrame(this.frame);
    const dt = this.last ? Math.min(0.05, (now - this.last) / 1000) : 1 / 60;
    this.last = now; this.t += dt;
    this.debt = Math.min(0.4, this.debt + dt * this.pace);
    while (this.debt >= STEP) { step(this.sim); this.debt -= STEP; }
    for (const e of this.sim.events) if (e.type !== "join") this.onEvent?.(e.type);
    this.sim.events.length = 0;
    for (const k in this.to) this.cam[k] += (this.to[k] - this.cam[k]) * Math.min(1, dt * 4);
    this.draw();
    this.onFrame?.(this.project, this.sim);
  };

  /* ---- drawing ---- */
  slab(b, color, y = 0) {
    const { g } = this, [x0, y0] = this.at(b.x0, b.z0, y), [x1, y1] = this.at(b.x1, b.z1, y);
    g.fillStyle = color; g.beginPath(); g.roundRect(x0, y0, x1 - x0, y1 - y0, b.r * this.cam.s * 0.85); g.fill();
  }
  line(path, color, width, dash) {
    const { g } = this;
    g.strokeStyle = color; g.lineWidth = width * this.cam.s * 0.85; g.lineCap = dash && width > 0.5 ? "butt" : "round"; g.lineJoin = "round"; g.setLineDash(dash ? dash.map((d) => d * this.cam.s) : []);
    g.beginPath(); path.pts.forEach(([x, z], i) => g[i ? "lineTo" : "moveTo"](...this.at(x, z))); g.stroke(); g.setLineDash([]);
  }
  /* A building: front wall, roof, and stripes or doors on the front. */
  house(p, w, h, d, wall, roof, deco) {
    const { g } = this, s = this.cam.s, [x0, y1] = this.at(p.x - w / 2, p.z + d / 2), [, y0] = this.at(p.x, p.z + d / 2, h), [, yr] = this.at(p.x, p.z - d / 2, h);
    const box = (x, y, bw, bh, c, r = 0.08) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, bw, bh, r * s); g.fill(); };
    box(x0 - 0.08 * s, yr, (w + 0.16) * s, y0 - yr + 0.12 * s, roof);
    box(x0, y0, w * s, y1 - y0, wall);
    deco?.(x0, y0, y1 - y0, s, box);
  }
  dot(x, z, y, r, color) { const { g } = this, [a, b] = this.at(x, z, y); g.fillStyle = color; g.beginPath(); g.arc(a, b, r * this.cam.s, 0, 7); g.fill(); }
  car(x, z, dx, dz, len, wide, color, y = 0.3) {
    const { g } = this, s = this.cam.s, [a, b] = this.at(x, z, y);
    g.save(); g.translate(a, b); g.transform(1, 0, 0, LEAN, 0, 0); g.rotate(Math.atan2(dz, dx));
    g.fillStyle = "rgba(14,42,59,.22)"; g.beginPath(); g.roundRect((-len / 2) * s, (-wide / 2 + 0.22) * s, len * s, wide * s, 0.14 * s); g.fill();
    g.fillStyle = color; g.beginPath(); g.roundRect((-len / 2) * s, (-wide / 2) * s, len * s, wide * s, 0.14 * s); g.fill();
    g.fillStyle = C.glass; g.fillRect((len / 2 - 0.32) * s, (-wide / 2 + 0.1) * s, 0.14 * s, (wide - 0.2) * s);
    g.restore();
  }
  cube(x, y, z, kind, k, i) {
    const { g } = this, s = this.cam.s, [a, b] = this.at(x, z, y), r = 0.3 * s, look = this.of.goods[kind];
    g.fillStyle = look.lid; g.beginPath(); g.roundRect(a - r / 2, b - r * 0.8, r, r * 0.8, r * 0.2); g.fill();
    if (kind !== "part") { g.fillStyle = look.base; g.fillRect(a - r / 2, b - r * 0.3, r, r * 0.3); } if (kind === "box") { if (this.sim.has.codes) { g.fillStyle = i % 3 === 1 && !(this.sim.broke.bad === true && k.startsWith("shop")) ? "#FF8A1F" : "#2F7FE0"; g.fillRect(a - r * 0.18, b - r * 0.72, r * 0.36, r * 0.3); } }
  }
  oddOne() { return this.game.find ? this.game.find.options.findIndex((o) => o.id === this.game.find.answer) : -1; }
  /* Boxes on the test belt; while the student is choosing, one of them looks different. */
  belt(p, t) {
    const { g } = this, s = this.cam.s, [x0, y0] = this.at(p.x - 2.3, p.z, 0.48), box = this.of.goods.box;
    g.fillStyle = C.dark; g.fillRect(x0, y0, 4.6 * s, 0.3 * s);
    const spots = this.choosing ? PICKS : [0, 1, 2, 3].map((i) => ((t * 0.7 + i * 1.15) % 4.6) - 2.3);
    spots.forEach((d, i) => {
      const odd = this.choosing && i === this.oddOne();
      if (odd && this.solved) return;
      const [a, b] = this.at(p.x + d, p.z, 0.48), r = 0.55 * s;
      g.fillStyle = box.base; g.fillRect(a - r / 2, b - r * 0.7, r, r * 0.7); g.fillStyle = odd ? "#E8452F" : box.lid; g.fillRect(a - r / 2, b - r * (odd ? 1.05 : 0.8), r, r * (odd ? 0.55 : 0.3));
    });
  }
  /* A small mine behind the supplier: hidden under fog, then safe (fence, straight beams) or not. */
  mine(p, seen, safe) {
    const { g } = this, s = this.cam.s;
    if (!seen) { [[-0.9, 0], [0, -0.3], [0.9, 0.1], [0.1, 0.5]].forEach(([x, z]) => this.dot(p.x + x, p.z + z, 0.5, 0.95, "rgba(244,241,234,.95)")); return; }
    this.dot(p.x, p.z, 0.5, 0.95, "#A98B6B");
    const [a, y] = this.at(p.x, p.z + 0.5, 0);
    g.fillStyle = "#33261E"; g.beginPath(); g.roundRect(a - 0.4 * s, y - 0.7 * s, 0.8 * s, 0.7 * s, 0.2 * s); g.fill();
    g.strokeStyle = safe ? C.wood : "#6B4A30"; g.lineWidth = 0.12 * s; g.beginPath(); g.moveTo(a - 0.5 * s, y); g.lineTo(a - (safe ? 0.5 : 0.3) * s, y - 0.8 * s); g.lineTo(a + 0.5 * s, y - (safe ? 0.8 : 0.5) * s); if (safe) g.lineTo(a + 0.5 * s, y); g.stroke();
    if (safe) { g.strokeStyle = C.white; g.lineWidth = 0.06 * s; g.beginPath(); for (let i = -2; i <= 2; i++) { g.moveTo(a + i * 0.4 * s, y + 0.3 * s); g.lineTo(a + i * 0.4 * s, y); } g.moveTo(a - 0.9 * s, y + 0.08 * s); g.lineTo(a + 0.9 * s, y + 0.08 * s); g.stroke(); }
  }
  draw() {
    const { g, sim, cam } = this, h = sim.has, b = sim.broke, { PLACES, SHOPS, ROOMS, MASTS, CRASH, FLOCKS, PATHS, SEA, BANKS } = this.map, { land, trucks } = this.of.world, burger = this.game.way === "burger", rail = this.map.rail, s = cam.s, t = this.reduced ? 0 : this.t;
    g.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
    g.clearRect(0, 0, this.w, this.h);
    const I = ISLAND, wide = { x0: I.x0 - 0.8, x1: I.x1 + 0.8, z0: I.z0 - 0.8, z1: I.z1 + 0.8, r: I.r + 0.8 };
    if (h.sea) BANKS.forEach((k) => this.slab(k, rail ? land.grass2 : land.sand)); this.slab(wide, land.sand); this.slab(I, land.grass, 0.1);
    if (rail && h.sea) { this.line(SEA.canal, C.concrete, 1.3); this.line(SEA.canal, C.wood, 0.9, [0.12, 0.5]); this.line(SEA.canal, C.dark, 0.16); }
    if (h.sea) { const q = PLACES.quay; this.slab({ x0: q.x - 1.9, x1: q.x + 1.9, z0: q.z - 1.2, z1: q.z + 1.2, r: 0.2 }, C.concrete); }
    const roads = ["main", "depot2", "source2", "sea"].filter((k) => k === "main" || h[k]).flatMap((k) => this.map.ROADS[k]);
    const paved = [...roads.map((k) => PATHS[k]), ...(h.maker ? [FRONT] : [])];
    paved.forEach((p) => this.line(p, C.curb, ROAD_W + 0.35)); paved.forEach((p) => this.line(p, C.road, ROAD_W));
    if (h.route2) this.line(SEA.around, "rgba(255,255,255,.75)", 0.14, [0.4, 0.7]);
    if (this.digital) {
      g.fillStyle = "rgba(4,30,52,.78)"; g.fillRect(0, 0, this.w, this.h);
      g.lineDashOffset = -t * 30;
      roads.filter((k) => !/yard|gate/.test(k)).forEach((k) => this.line(PATHS[k], (b.road === true && /^shop\d/.test(k)) || (b.halt && k === "source") ? "#FF5A45" : "#3FE0D0", 0.2, [0.5, 0.5]));
      if (h.sea) this.line(h.route2 && b.canal === true ? SEA.around : SEA.canal, b.canal === true && !h.route2 ? "#FF5A45" : "#3FE0D0", 0.2, [0.5, 0.5]);
    }
    const doors = (c, n) => (x, y, bh, k, box) => { for (let i = 0; i < n; i++) box(x + ((i + 0.5) / n) * 4.7 * k - 0.4 * k, y + bh * 0.35, 0.8 * k, bh * 0.65, c); };
    const todo = []; // everything that stands up, drawn from back to front
    const add = (z, fn) => todo.push([z, fn]);
    const barn = (p, on) => on && add(p.z, () => this.house(p, 2.5, 1.5, 2, burger ? C.red : trucks.source[1], burger ? C.redDark : trucks.source[0], (x, y, bh, k, box) => box(x + 0.8 * k, y + bh * 0.35, 0.9 * k, bh * 0.65, C.cream)));
    barn(PLACES.source, h.source); barn(PLACES.source2, h.source2);
    if (h.maker) add(PLACES.maker.z, () => { this.house(PLACES.maker, 3.9, 1.5, 2.1, C.cream, trucks.maker[1], (x, y, bh, k, box) => { box(x, y + bh * 0.8, 3.9 * k, bh * 0.2, trucks.maker[1]); box(x + 0.3 * k, y - 1.5 * k, 0.45 * k, 1.8 * k, C.redDark); }); if (sim.lack < 1) [0, 1, 2].forEach((i) => { const w = (t * 0.4 + i / 3) % 1; this.dot(PLACES.maker.x - 1.4 + w * 0.8, PLACES.maker.z + 1, 3.6 + w * 1.4, 0.15 + w * 0.25, `rgba(255,255,255,${0.9 - w * 0.8})`); }); });
    if (h.depot) add(PLACES.depot.z, () => this.house(PLACES.depot, 4.7, 1.5, 1.9, C.blue, C.blueDark, doors(C.white, 3)));
    if (h.depot2) add(PLACES.depot2.z, () => this.house(PLACES.depot2, 4.7, 1.5, 1.9, C.blue, C.blueDark, doors(C.white, 3)));
    if (this.vault) add(PLACES.vault.z, () => { this.house(PLACES.vault, 1.7, 0.9, 1.4, C.concrete, C.grass2); this.dot(PLACES.vault.x, PLACES.vault.z + 0.7, 0.5, 0.16, h.backup ? "#4BE08A" : C.road); });
    SHOPS.forEach((p) => add(p.z - 0.2, () => this.house(p, 2.5, 1.2, 1.3, C.cream, trucks.shop[1], (x, y, bh, k, box) => { for (let i = 0; i < 7; i++) box(x + i * 0.357 * k, y - 0.1 * k, 0.357 * k, 0.36 * k, i % 2 ? C.white : trucks.shop[1], 0.03); box(x + 0.2 * k, y + bh * 0.42, 0.9 * k, bh * 0.36, C.dark); })));
    ROOMS.forEach((p, i) => h.rooms > i && add(p.z - 0.5, () => this.house({ x: p.x, z: p.z - 0.4 }, 1.5, 1, 0.5, C.teal, C.tealDark)));
    if (h.shared) Object.values(MASTS).forEach(([x, z]) => add(z, () => { const [a, c] = this.at(x, z), [, u] = this.at(x, z, 1.7); g.fillStyle = C.dark; g.fillRect(a - 0.04 * s, u, 0.08 * s, c - u); g.fillRect(a - 0.42 * s, u - 0.1 * s, 0.84 * s, 0.56 * s); g.fillStyle = b.dark && !h.backup ? "#1A2632" : "#7FE7F2"; g.fillRect(a - 0.36 * s, u - 0.04 * s, 0.72 * s, 0.44 * s); }));
    if (h.codes) [[PLACES.source, C.blue], [PLACES.source2, C.orange]].forEach(([p, c]) => add(p.z + 0.1, () => { const [a, y] = this.at(p.x, p.z, 3.6); g.fillStyle = C.white; g.fillRect(a, y, 0.07 * s, 1.2 * s); g.fillStyle = c; g.fillRect(a, y, 0.9 * s, 0.5 * s); }));
    const stock = stockOf(sim);
    for (const [k, p] of Object.entries(this.piles)) for (let i = 0; i < Math.min(p.n, stock[k]); i++) { const [x, y, z] = p.at(i); add(z + 0.2, () => this.cube(x, y, z, p.kind, k, i)); }
    for (const tr of sim.trucks) {
      const p = inLane(PATHS[tr.path], tr.s, tr.dir);
      add(p.z, () => { this.car(p.x, p.z, p.dx, p.dz, 1.6, 0.7, (trucks[tr.kind] || trucks.source)[burger && tr.kind.startsWith("source") ? 0 : burger && tr.kind === "part" ? 0 : 1]); for (let i = 0; i < tr.load; i++) { const u = -0.6 + (i % 3) * 0.35, v = i < 3 ? -0.15 : 0.15; this.cube(p.x + u * p.dx - v * p.dz, 0.45, p.z + u * p.dz + v * p.dx, tr.kind.startsWith("source") ? "raw" : tr.kind === "part" ? "part" : "box", "truck", tr.id); } });
    }
    for (const q of sim.ships) { const p = onPath(SEA[q.route], q.s), a = q.stuck ? 0.6 : 0; add(p.z, () => { this.car(p.x, p.z, p.dx * Math.cos(a) - p.dz * Math.sin(a), p.dx * Math.sin(a) + p.dz * Math.cos(a), rail ? 5 : 3.4, 1.1, C.blueDark); if (q.hot || (rail && q.wait > 0 && q.load)) this.dot(p.x + 1.3, p.z + 0.5, 0.2, 0.3 + 0.05 * Math.sin(t * 8), "#FF5A2C"); if (q.load) for (let i = 0; i < 6; i++) this.cube(p.x - 0.7 + (i % 3) * 0.4, 0.5, p.z + (i < 3 ? -0.15 : 0.2), "part", "ship", i); }); }
    sim.queue.forEach((n, i) => { for (let k = 0; k < n; k++) { const x = SHOPS[i].x + 0.75, z = SHOPS[i].z + 1.4 + k * 0.42; add(z, () => { this.dot(x, z, 0.3, 0.17, ["#3F86CF", "#F58F3C", "#2FA899"][k]); this.dot(x, z, 0.66, 0.13, "#E3AC7C"); }); } });
    if (this.sick) { const [x, , z] = this.anchors.ill; add(z, () => { this.dot(x, z, 0.35, 0.2, "#5B6BC0"); this.dot(x, z, 0.78, 0.16, burger ? "#A9CF6B" : "#E3AC7C"); }); }
    if (b.road === true) add(CRASH.z, () => { this.car(CRASH.x, CRASH.z, 0.3, 0.95, 2, 0.9, "#8E6BBF"); [-1.3, 1.3].forEach((d) => this.dot(CRASH.x + d, CRASH.z, 0.2, 0.14, C.orange)); });
    FLOCKS.forEach((f, k) => sim.flock[k] && (k === 0 || h.depot2) && add(f.z, () => { for (let i = 0; i < 8; i++) this.dot(f.x + Math.sin(i * 2.4 + t * 0.6) * 0.8, f.z + Math.cos(i * 3.1 + t * 0.5) * 0.5, 0.2, 0.17, C.white); }));
    if (h.check) add(PLACES.station.z, () => this.belt(PLACES.station, t));
    if (this.game.way === "behind") this.map.BEHIND.forEach((p, i) => add(p.z, () => this.mine(p, h.look, i !== this.oddOne() || this.solved)));
    if (h.sensor) { const q = this.map.SENSOR; add(q.z + 0.9, () => { this.dot(q.x, q.z + 0.9, 1.4, 0.2, sim.ships.some((k) => k.wait > 0 && k.load) ? "#FF4A2C" : "#4BE08A"); const [a, y] = this.at(q.x, q.z + 0.9, 1.2); g.fillStyle = C.dark; g.fillRect(a - 0.05 * s, y, 0.1 * s, 0.86 * s); }); }
    if (b.halt && !burger) add(PLACES.source.z + 1.6, () => { const [a, y] = this.at(PLACES.source.x + 0.2, PLACES.source.z + 1.6, 0.8); for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? C.white : C.redDark; g.fillRect(a + (-1.2 + i * 0.4) * s, y, 0.4 * s, 0.26 * s); } });
    if (b.halt && burger) add(PLACES.source.z + 1, () => { for (let i = 0; i < 6; i++) this.dot(PLACES.source.x - 1 + i * 0.4, PLACES.source.z, 2 + Math.abs(Math.sin(t * 6 + i)) * 0.5, 0.3, i % 2 ? C.yellow : C.orange); });
    if (this.pin) add(99, () => { this.dot(this.pin.x, this.pin.z, 3, 0.38, C.orange); this.dot(this.pin.x, this.pin.z, 3, 0.16, C.white); });
    todo.sort((a, c) => a[0] - c[0]).forEach(([, fn]) => fn());
    if (this.storm) { g.fillStyle = "rgba(20,44,66,.26)"; g.fillRect(0, 0, this.w, this.h); }
  }
  dispose() {
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    document.removeEventListener("visibilitychange", this.onVis);
    this.canvas.remove();
  }
}
