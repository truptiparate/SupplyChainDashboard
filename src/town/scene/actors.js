/* Chain Town: everything that moves because of the simulation. Trucks, ships, boxes, people,
   chickens, fire and rain. Repeated things are instanced: all boxes in town are one draw call.
   `look` = { map, world, goods }: where things stand, how the world looks, what is being sold. */
import * as THREE from "three";
import { C, seeded, material, digitise, digital } from "./kit.js";
import { DOCK, inLane, onPath } from "./layout.js";
import { instanced } from "./world.js";
import * as M from "./models.js";
import { train, HOT_WHEEL } from "./buildings.js";

const Y = new THREE.Vector3(0, 1, 0), ONE = new THREE.Vector3(1, 1, 1);
const m4 = new THREE.Matrix4(), turn = new THREE.Matrix4(), v = new THREE.Vector3(), q = new THREE.Quaternion(), s3 = new THREE.Vector3(), tint = new THREE.Color();
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
function put(mesh, x, y, z, ry = 0, s = 1) {
  if (mesh.count >= mesh.instanceMatrix.count) return -1;
  m4.compose(v.set(x, y, z), q.setFromAxisAngle(Y, ry), s === 1 ? ONE : s3.setScalar(s));
  mesh.setMatrixAt(mesh.count, m4);
  return mesh.count++;
}
const done = (...list) => list.forEach((m) => { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; });

/* Things that follow a simulated spot softly: this also makes a truck swing round at the end of a
   road, and lets new ones grow and retired ones shrink instead of popping in and out. */
class Followers {
  constructor() { this.all = new Map(); }
  follow(list, spot, dt, k, turnK, fresh) {
    for (const t of list) {
      const p = spot(t), yaw = Math.atan2(-p.dz, p.dx) + (p.twist || 0);
      let o = this.all.get(t.id);
      if (!o) { o = { x: p.x, z: p.z, yaw, roll: 0, size: fresh ? 1 : 0 }; this.all.set(t.id, o); }
      o.t = t; o.live = true;
      o.x = damp(o.x, p.x, k, dt); o.z = damp(o.z, p.z, k, dt);
      o.yaw += angle(yaw - o.yaw) * (1 - Math.exp(-turnK * dt));
      o.size = Math.min(1, o.size + dt * 2.5);
    }
    for (const [id, o] of this.all) {
      if (!o.live && (o.size -= dt * 3) <= 0) this.all.delete(id);
      o.live = false;
    }
  }
}

export class Trucks extends Followers {
  constructor(group, { map, world }) {
    super();
    this.map = map;
    const mat = material({ roughness: 0.42 }, 0.85);
    this.mesh = Object.fromEntries(Object.entries(world.trucks).map(([k, c]) => [k, instanced(M.truck(c).geometry(), mat, 8)]));
    this.mesh.source2 = world.trucks2 ? instanced(M.truck(world.trucks2).geometry(), mat, 4) : this.mesh.source;
    this.wheels = instanced(M.wheel(), material({ roughness: 0.7 }), 72, { receive: false });
    this.kinds = [...new Set(Object.values(this.mesh))];
    group.add(...this.kinds, this.wheels);
    this.hop = 0;
  }
  update(sim, dt, pace) {
    const k = 9 * Math.max(1, pace);
    // shop trucks back into their bay: near it they already face the way they will leave
    this.follow(sim.trucks, (t) => inLane(this.map.PATHS[t.path], t.s, t.kind === "shop" && t.s < DOCK + 0.5 ? 1 : t.dir), dt, k, k * 0.7, !sim.t);
    this.hop = Math.max(0, this.hop - dt);
    this.wheels.count = 0;
    this.kinds.forEach((m) => { m.count = 0; });
    for (const o of this.all.values()) {
      const { t } = o, s = o.size;
      if (t.moving) o.roll += dt * pace * 15;
      const jump = this.hop && t.kind.startsWith("source") ? Math.abs(Math.sin(this.hop * 7)) * 0.35 : 0;
      const y = (o.y = 0.04 + jump + (t.moving ? Math.abs(Math.sin(o.roll * 1.3)) * 0.012 : 0));
      put(this.mesh[t.kind], o.x, y, o.z, o.yaw, s);
      const c = Math.cos(o.yaw), n = Math.sin(o.yaw);
      for (const [wx, wz] of M.WHEELS) {
        if (this.wheels.count >= 72) break;
        m4.makeRotationZ(-o.roll).premultiply(turn.makeRotationY(o.yaw)).scale(s3.setScalar(s));
        m4.setPosition(o.x + (wx * c + wz * n) * s, y + 0.155 * s, o.z + (-wx * n + wz * c) * s);
        this.wheels.setMatrixAt(this.wheels.count++, m4);
      }
    }
    done(this.wheels, ...this.kinds);
  }
  /* Where the i-th box lies on a truck. */
  bed(t, i) {
    const o = this.all.get(t.id), c = Math.cos(o.yaw), n = Math.sin(o.yaw);
    const x = (-0.62 + (i % 3) * 0.35) * o.size, z = (i < 3 ? -0.17 : 0.17) * o.size;
    return [o.x + x * c + z * n, 0.33 + o.y * o.size, o.z - x * n + z * c, o.yaw, o.size];
  }
}

export class Ships extends Followers {
  constructor(group, { map }) {
    super();
    this.map = map;
    this.mesh = instanced(map.rail ? train() : M.ship(), material({ roughness: 0.55 }, 0.5), 9);
    this.glow = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12), new THREE.MeshBasicMaterial({ color: "#FF5A1F" })); // a hot wheel
    this.halo = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 12), new THREE.MeshBasicMaterial({ color: "#FF8A2F", transparent: true, opacity: 0.35, depthWrite: false }));
    group.add(this.glow, this.halo);
    this.wake = instanced(new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#FFFFFF", transparent: true, opacity: 0.4, depthWrite: false }), 40, { cast: false, receive: false });
    group.add(this.mesh, this.wake);
    this.t = 0;
  }
  update(sim, dt, pace) {
    this.t += dt;
    const { RIDE, rail } = this.map;
    this.glow.visible = this.halo.visible = false;
    const spot = (b) => { const p = onPath(this.map.SEA[b.route], b.s); return b.stuck && RIDE.twist ? { ...p, z: p.z - 0.15, twist: RIDE.twist } : p; };
    this.follow(sim.ships, spot, dt, 4 * Math.max(1, pace), 1.6 * Math.max(1, pace), !sim.t);
    this.mesh.count = this.wake.count = 0;
    for (const o of this.all.values()) {
      o.y = RIDE.y + Math.sin(this.t * 1.4 + o.t.id) * RIDE.bob;
      put(this.mesh, o.x, o.y, o.z, o.yaw, o.size);
      if (o.t.hot || (rail && o.t.wait > 0 && o.t.load)) { // also while the sensor holds the train
        const [hx, hy, hz] = HOT_WHEEL, c = Math.cos(o.yaw), n = Math.sin(o.yaw), beat = 1 + 0.18 * Math.sin(this.t * 6);
        for (const m of [this.glow, this.halo]) { m.visible = true; m.position.set(o.x + hx * c + hz * n, o.y + hy, o.z - hx * n + hz * c); m.scale.set(beat, beat, beat * 0.4); }
      }
      if (o.t.moving && !rail) for (let i = 0; i < 4; i++) {
        const w = (this.t * 0.8 + i / 4) % 1, back = 1.7 + w * 1.7;
        put(this.wake, o.x - Math.cos(o.yaw) * back, -0.6 + i * 0.002, o.z + Math.sin(o.yaw) * back, 0, (0.18 + w * 0.42) * (1 - w * 0.75) * o.size);
      }
    }
    done(this.mesh, this.wake);
  }
  deck(b, i) {
    const o = this.all.get(b.id), [x, y, z] = M.DECK(i), c = Math.cos(o.yaw), n = Math.sin(o.yaw);
    return [o.x + (x * c + z * n) * o.size, o.y + y * o.size, o.z + (-x * n + z * c) * o.size, o.yaw, o.size];
  }
}

/* Boxes piled up at every stop. They grow and shrink softly, so nothing pops in or out. */
const grid = (x, y, z, cols, rows, dx = 0.38, h = 0.25) => (i) => [x + (i % cols) * dx, y + Math.floor(i / (cols * rows)) * h, z + (Math.floor(i / cols) % rows) * dx];
export function pilesOf({ PLACES, SHOPS, ROOMS, YARD }) {
  const crates = ([x, z]) => (i) => [x + (i % 4) * 0.38, 0.1 + Math.floor(i / 8) * 0.27, z + (Math.floor(i / 4) % 2) * 0.4];
  const piles = {
    source: { n: 12, kind: "raw", at: crates(YARD.source) }, source2: { n: 12, kind: "raw", at: crates(YARD.source2) },
    maker: { n: 12, kind: "box", at: (i) => [-2.78 + (i % 2) * 0.38, 0.1 + Math.floor(i / 6) * 0.25, -2.0 + (Math.floor(i / 2) % 3) * 0.38] },
    depot: { n: 16, kind: "box", at: grid(5.18, 0.1, PLACES.depot.z - 0.3, 4, 2) },
    depot2: { n: 16, kind: "box", at: grid(5.18, 0.1, PLACES.depot2.z - 0.3, 4, 2) },
    harbour: { n: 24, kind: "part", at: grid(-1.75, 0.13, -10.6, 5, 2, 0.4, 0.16) },
    // what piles up when everyone orders "a bit more"
    extra0: { n: 6, kind: "box", at: (i) => [SHOPS[i % 3].x + 0.3 + Math.floor(i / 3) * 0.4, 0.02, SHOPS[i % 3].z + 1.22] },
    extra1: { n: 8, kind: "box", at: grid(5.05, 0.02, PLACES.depot.z + 0.95, 4, 2, 0.4) },
    extra2: { n: 20, kind: "box", at: grid(-1.75, 0.02, -5.5, 4, 4, 0.4) },
    extra3: { n: 64, kind: "raw", at: (i) => [-12.85 + (i % 6) * 0.44, 0.03 + Math.floor(i / 48) * 0.27, 1.95 + (Math.floor(i / 6) % 8) * 0.46] },
  };
  SHOPS.forEach((s, k) => {
    piles[`shop${k}`] = { n: 8, kind: "box", at: (i) => [s.x + 0.12 + (i % 4) * 0.36, i < 4 ? 0.24 : 0.5, s.z + (i < 4 ? 0.85 : 0.5)] };
    piles[`room${k}`] = { n: 8, kind: "box", at: grid(ROOMS[k].x - 0.52, 0.08, ROOMS[k].z - 0.1, 4, 1, 0.35) };
  });
  return piles;
}
/* How many boxes lie on each pile right now. */
export function stockOf(sim) {
  const e = sim.extra, stock = { ...sim, extra0: e[0] * 3, extra1: e[1], extra2: e[2], extra3: e[3] };
  sim.shops.forEach((n, i) => { stock[`shop${i}`] = n; stock[`room${i}`] = sim.has.rooms > i ? sim.room[i] : 0; });
  return stock;
}
const BLUE = new THREE.Color("#2F7FE0"), ORANGE = new THREE.Color("#FF8A1F");

export class Boxes {
  constructor(group, { map, goods }) {
    const mat = material({ roughness: 0.6 }, 1);
    this.piles = pilesOf(map);
    this.deck = !map.rail; // a tank wagon does not show what is inside
    this.box = instanced(goods.box.model(), mat, 230);
    this.raw = instanced(goods.raw.model(), mat, 130);
    this.part = instanced((goods.part || goods.raw).model(), mat, 80);
    // stickers with the source's colour, and little radio tags
    this.code = instanced(new THREE.BoxGeometry(0.2, 0.03, 0.2), digitise(new THREE.MeshStandardMaterial({ roughness: 0.5 }), 1), 230, { cast: false });
    this.tag = instanced(new THREE.SphereGeometry(0.052, 7, 5), new THREE.MeshBasicMaterial({ color: "#3FE0F0" }), 230, { cast: false, receive: false });
    group.add(this.box, this.raw, this.part, this.code, this.tag);
    this.size = Object.fromEntries(Object.entries(this.piles).map(([k, p]) => [k, new Float32Array(p.n)]));
    this.codes = 0; this.tags = 0; this.t = 0;
  }
  one(kind, x, y, z, ry, s, orange) {
    if (put(this[kind], x, y, z, ry, s) < 0 || kind !== "box") return;
    if (this.codes > 0.02) { const i = put(this.code, x, y + 0.262 * s, z, ry, s * this.codes); if (i >= 0) this.code.setColorAt(i, orange ? ORANGE : BLUE); }
    if (this.tags > 0.02) put(this.tag, x + 0.12 * s, y + 0.27 * s, z + 0.12 * s, 0, s * this.tags * (1 + 0.25 * Math.sin(this.t * 5 + x * 3 + z)));
  }
  update(sim, trucks, ships, people, dt) {
    this.t += dt;
    this.codes = damp(this.codes, sim.has.codes ? 1 : 0, 5, dt);
    this.tags = damp(this.tags, sim.has.tags ? 1 : 0, 5, dt);
    for (const k of ["box", "raw", "part", "code", "tag"]) this[k].count = 0;
    const stock = stockOf(sim);
    const pulled = sim.broke.bad === true; // the orange ones are off the shelves
    for (const [k, p] of Object.entries(this.piles)) {
      const size = this.size[k];
      for (let i = 0; i < p.n; i++) {
        size[i] = damp(size[i], i < stock[k] - 0.01 ? 1 : 0, 9, dt);
        if (size[i] < 0.03) continue;
        const [x, y, z] = p.at(i);
        this.one(p.kind, x, y + (1 - size[i]) * 0.3, z, 0, size[i], i % 3 === 1 && !(pulled && k.startsWith("shop")));
      }
    }
    for (const t of sim.trucks) for (let i = 0; i < t.load; i++) this.one(t.kind.startsWith("source") ? "raw" : t.kind === "part" ? "part" : "box", ...trucks.bed(t, i), t.id % 2 === 1 && !pulled);
    for (const b of sim.ships) if (b.load && this.deck) for (let i = 0; i < 8; i++) this.one("part", ...ships.deck(b, i));
    for (const p of people) if (p.box) this.one("box", p.x, 0.62 * p.size, p.z + 0.2, 0.3, 0.8 * p.size, false);
    done(this.box, this.raw, this.part, this.code, this.tag);
  }
}

const SHIRTS = ["#3F86CF", "#F58F3C", "#2FA899", "#B66FC4", "#E8553F", "#FFC83D", "#5B6BC0", "#6FB04A"];
const SKIN = ["#F6CFA9", "#E3AC7C", "#B97F52", "#8A5A3A", "#FBDDC1"];
const HAIR = ["#2F2320", "#6B4226", "#D9A441", "#1D1D24", "#A34B2A"];
/* Customers: peg people who queue at the shop and walk off with a box. */
export class People {
  constructor(group, queue, { map, green = true }) {
    this.shops = map.SHOPS;
    this.ill = [map.SHOPS[1].x - 1.72, map.SHOPS[1].z + 0.42];
    this.green = green; // feels ill, or just has a complaint
    const mk = (g) => { const m = instanced(g, digitise(new THREE.MeshStandardMaterial({ roughness: 0.7 }), 0.35), 48); group.add(m); return m; };
    const body = new THREE.CapsuleGeometry(0.135, 0.24, 6, 14).translate(0, 0.27, 0);
    const hair = new THREE.SphereGeometry(0.142, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.52).translate(0, 0.015, -0.012);
    this.body = mk(body); this.head = mk(new THREE.SphereGeometry(0.13, 16, 12)); this.hair = mk(hair);
    this.list = [];
    this.r = seeded(99);
    this.t = 0;
    queue.forEach((n, i) => { for (let k = 0; k < n; k++) this.join(i, true); });
  }
  slot(shop, k) { const s = this.shops[shop]; return [s.x + 0.72 + (k % 2) * 0.1, s.z + 1.38 + k * 0.42]; }
  join(shop, there = false) {
    const r = this.r, k = this.list.filter((p) => p.shop === shop && !p.gone && !p.ill).length, [x, z] = this.slot(shop, k), s = this.shops[shop];
    this.list.push({
      shop, gone: false, box: false, size: there ? 1 : 0, phase: r() * 6, yaw: Math.PI,
      x: there ? x : s.x + 2.4, z: there ? z : s.z + 2, col: [SHIRTS, SKIN, HAIR].map((l) => new THREE.Color(l[Math.floor(r() * l.length)])),
    });
  }
  sold(shop) {
    const p = this.list.find((x) => x.shop === shop && !x.gone);
    if (p) { p.gone = true; p.box = true; }
  }
  cheer() { this.cheering = 2.2; }
  /* Someone who had a bad box stands next to the middle shop. */
  sick(on) {
    if (!on) { this.list.filter((p) => p.ill).forEach((p) => { p.over = true; }); return; }
    const [x, z] = this.ill;
    this.list.push({ ill: true, gone: false, box: false, size: 0, phase: 0, yaw: 0, x: x + 1.4, z: z + 0.4, col: [new THREE.Color("#5B6BC0"), new THREE.Color(this.green ? "#A9CF6B" : "#E3AC7C"), new THREE.Color("#6B4226")] });
  }
  update(dt, pace) {
    this.t += dt;
    this.cheering = Math.max(0, (this.cheering || 0) - dt);
    const seat = [0, 0, 0];
    for (const m of [this.body, this.head, this.hair]) m.count = 0;
    for (const p of this.list) {
      const s = this.shops[p.shop];
      const [tx, tz] = p.ill ? this.ill : p.gone ? [s.x + 2.9, s.z + 0.95] : this.slot(p.shop, seat[p.shop]++);
      const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz), go = Math.min(d, 1.25 * Math.max(0.6, pace) * dt);
      const walk = d > 0.03;
      if (walk) { p.x += (dx / d) * go; p.z += (dz / d) * go; }
      const want = walk ? Math.atan2(dx, dz) : p.ill ? 0 : Math.PI;
      const dy = Math.atan2(Math.sin(want - p.yaw), Math.cos(want - p.yaw));
      p.yaw += dy * (1 - Math.exp(-10 * dt));
      p.size = damp(p.size, (p.gone && d < 0.5) || p.over ? 0 : p.ill ? 1.25 : 1, 7, dt);
      const hop = this.cheering && !p.ill ? Math.abs(Math.sin(this.t * 9 + p.phase)) * 0.22 : walk ? Math.abs(Math.sin(this.t * 11 + p.phase)) * 0.05 : Math.sin(this.t * 2 + p.phase) * 0.008 + 0.008;
      const x = p.ill ? p.x + Math.sin(this.t * 1.7) * 0.05 : p.x;
      const i = put(this.body, x, hop, p.z, p.yaw, p.size);
      if (i < 0) continue;
      put(this.head, x, hop + 0.62 * p.size, p.z, p.yaw, p.size);
      put(this.hair, x, hop + 0.62 * p.size, p.z, p.yaw, p.size);
      this.body.setColorAt(i, p.col[0]); this.head.setColorAt(i, p.col[1]); this.hair.setColorAt(i, p.col[2]);
    }
    this.list = this.list.filter((p) => !((p.gone || p.over) && p.size < 0.05));
    done(this.body, this.head, this.hair);
  }
}

export class Chickens {
  constructor(group, { map, world }) {
    this.map = map;
    this.mesh = instanced(M.chicken(), material(), 24);
    group.add(this.mesh);
    const r = (this.r = seeded(5));
    const hen = (home) => ({ home, x: -12.8 + r() * 3, z: -7.3 + r() * 1.6, yaw: r() * 6, tx: 0, tz: 0, wait: r() * 3, hop: 0, size: 1 });
    this.list = Array.from({ length: world.hens ? 7 : 0 }, () => hen(null));
    this.list.forEach((c) => { c.tx = c.x; c.tz = c.z; });
    // two flocks that run onto the road when deliveries are late
    this.flocks = map.FLOCKS.map((f, k) => Array.from({ length: 8 }, () => ({ ...hen(k), size: 0, x: f.x, z: f.z, tx: f.x, tz: f.z })));
  }
  move(c, dt, pick, speed) {
    const dx = c.tx - c.x, dz = c.tz - c.z, d = Math.hypot(dx, dz), go = Math.min(d, dt * speed);
    if (d < 0.05) { if ((c.wait -= dt) < 0) { c.wait = 0.4 + this.r() * 2.2; [c.tx, c.tz] = pick(); } } else {
      c.x += (dx / d) * go; c.z += (dz / d) * go; c.hop += dt * 13;
      c.yaw += angle(Math.atan2(-dz, dx) - c.yaw) * Math.min(1, dt * 8);
    }
    put(this.mesh, c.x, d < 0.05 ? 0 : Math.abs(Math.sin(c.hop)) * 0.07, c.z, c.yaw, c.size);
  }
  update(dt, sim) {
    const r = this.r;
    this.mesh.count = 0;
    for (const c of this.list) { c.size = 1.15; this.move(c, dt, () => [-12.8 + r() * 3, -7.3 + r() * 1.6], 0.7); }
    this.flocks.forEach((flock, k) => {
      const here = sim.flock[k] && (k === 0 || sim.has.depot2), f = this.map.FLOCKS[k];
      flock.forEach((c, i) => {
        const spot = () => [f.x - 0.75 + r() * 1.5, f.z - 0.55 + r() * 1.1];
        if (here && !c.out) { c.out = true; c.x = f.x + (i - 3.5) * 0.35; c.z = f.z + 1.9 + r() * 0.5; [c.tx, c.tz] = spot(); }
        if (!here && c.out) { c.out = false; c.tx = f.x + (i - 3.5) * 0.35; c.tz = f.z + 2; c.wait = 9; }
        c.size = damp(c.size, c.out || Math.hypot(c.tx - c.x, c.tz - c.z) > 0.3 ? 1.55 : 0, 6, dt);
        if (c.size > 0.05) this.move(c, dt, spot, 1.9);
      });
    });
    done(this.mesh);
  }
}

/* Flames on a roof: bright cones that flicker. */
export class Fire {
  constructor(group, { map }) {
    this.at = map.PLACES.source;
    this.mesh = instanced(new THREE.ConeGeometry(0.34, 1, 9).translate(0, 0.42, 0), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.94 }), 20, { cast: false, receive: false });
    group.add(this.mesh);
    this.k = 0; this.t = 0;
  }
  update(dt, on) {
    this.t += dt;
    this.k = damp(this.k, on ? 1 : 0, on ? 3 : 5, dt);
    this.mesh.count = 0;
    if (this.k > 0.03) for (let i = 0; i < 18; i++) {
      const inner = i % 2, n = Math.floor(i / 2), x = this.at.x - 1.1 + n * 0.28, z = this.at.z + 0.55 + Math.sin(n * 2.4) * 0.4, up = 1.42 + (1.1 - Math.abs(n - 4) * 0.27) * 0.7;
      const f = 0.7 - Math.abs(n - 4) * 0.05 + 0.25 * Math.sin(this.t * (7 + n) + n * 2) + 0.15 * Math.sin(this.t * 17 + n);
      const j = put(this.mesh, x, up - 0.1 + inner * 0.02, z + 0.35 + inner * 0.16, 0, this.k * f * (inner ? 0.85 : 1.5));
      if (j >= 0) this.mesh.setColorAt(j, tint.set(inner ? "#FFF3A0" : n % 2 ? "#FFB01F" : "#FF9012"));
    }
    done(this.mesh);
  }
}

/* Rain: thin lines that fall in the shader, so it costs nothing per frame. */
export class Rain {
  constructor(group) {
    const pos = [], r = seeded(8);
    for (let i = 0; i < 700; i++) { const x = -22 + r() * 44, z = -15 + r() * 28, y = r() * 16; pos.push(x, y, z, 0, x, y, z, 1); }
    const b = new THREE.InterleavedBuffer(new Float32Array(pos), 4), g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.InterleavedBufferAttribute(b, 3, 0));
    g.setAttribute("end", new THREE.InterleavedBufferAttribute(b, 1, 3));
    this.u = { t: { value: 0 }, k: { value: 0 }, digi: digital };
    this.mesh = new THREE.LineSegments(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: this.u,
      vertexShader: "attribute float end; uniform float t; void main(){ vec3 p = position; p.y = mod(p.y - t*15., 16.) ; p.y += end*.55; p.x -= end*-.09; gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.); }",
      fragmentShader: "uniform float k, digi; void main(){ gl_FragColor = vec4(.86,.94,1., .42*k*(1.-digi*.6)); }",
    }));
    this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 5;
    group.add(this.mesh);
  }
  update(dt, k, moving) { this.mesh.visible = k > 0.02; this.u.k.value = k; if (moving) this.u.t.value += dt; }
}

/* Round cartoon puffs (chimney smoke, dust, crash smoke) and confetti. */
export class Puffs {
  constructor(group, { map }) {
    this.at = map.PLACES.source;
    this.mesh = instanced(new THREE.IcosahedronGeometry(1, 2), digitise(new THREE.MeshStandardMaterial({ roughness: 1 }), 0.2), 130, { receive: false });
    this.paper = instanced(new THREE.PlaneGeometry(0.17, 0.11), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 140, { cast: false, receive: false });
    group.add(this.mesh, this.paper);
    this.list = []; this.bits = []; this.r = seeded(3); this.next = 0;
    this.col = new THREE.Color(); this.eul = new THREE.Euler();
  }
  puff(x, y, z, o = {}) {
    if (this.list.length > 125) return;
    this.list.push({ x, y, z, vx: 0, vy: 0.5, vz: 0, life: 2, age: 0, size: 0.25, color: "#FFFFFF", ...o });
  }
  dust(x, z, spread = 2.4, n = 22) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + this.r() * 0.3, k = 0.7 + this.r() * 0.6;
      this.puff(x + Math.cos(a) * spread * 0.6, 0.15, z + Math.sin(a) * spread * 0.35, { vx: Math.cos(a) * 1.9 * k, vz: Math.sin(a) * 1.3 * k, vy: 0.4, life: 0.9 + this.r() * 0.5, size: 0.3 + this.r() * 0.2, color: "#F3E6C8" });
    }
  }
  boom(x, z) {
    for (let i = 0; i < 20; i++) {
      const a = this.r() * 6.283, k = this.r() * 1.8;
      this.puff(x, 0.5, z, { vx: Math.cos(a) * k, vz: Math.sin(a) * k, vy: 0.8 + this.r() * 1.4, life: 0.8 + this.r() * 0.7, size: 0.26 + this.r() * 0.24, color: i % 3 ? "#8D96A3" : "#FFB347" });
    }
  }
  confetti(x, z) {
    const cols = [C.red, C.yellow, C.teal, C.blue, "#B66FC4", C.leaf];
    for (let i = 0; i < 44; i++) {
      this.bits.push({ x: x + (this.r() - 0.5) * 0.6, y: 1.5, z, vx: (this.r() - 0.5) * 3.4, vy: 3.4 + this.r() * 2.6, vz: (this.r() - 0.5) * 2.4, a: this.r() * 6, b: this.r() * 6, w: 4 + this.r() * 7, age: 0, c: cols[i % cols.length] });
    }
  }
  /* working: the maker's chimney smokes; smokeAt: the wreck; fire: the source burns */
  update(dt, { smokeAt, working, fire }) {
    if ((this.next -= dt) < 0) {
      this.next = 0.42;
      if (working) this.puff(-6.65, 2.9, -3.25, { vx: 0.28 + this.r() * 0.1, vy: 0.55, life: 3.2, size: 0.27 });
      if (fire) this.puff(this.at.x + (this.r() - 0.5) * 1.6, 2.5, this.at.z, { vx: 0.35, vy: 1, life: 2.6, size: 0.42, color: "#5F6873" });
      if (smokeAt) this.puff(smokeAt.x + (this.r() - 0.5) * 0.3, 0.7, smokeAt.z, { vx: 0.2, vy: 0.9, life: 2.2, size: 0.24, color: "#9AA3AF" });
    }
    this.mesh.count = this.paper.count = 0;
    this.list = this.list.filter((p) => (p.age += dt) < p.life);
    for (const p of this.list) {
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vx *= 1 - dt * 0.9; p.vz *= 1 - dt * 0.9;
      const k = p.age / p.life, i = put(this.mesh, p.x, p.y, p.z, 0, p.size * Math.sin(Math.min(1, k * 3) * 1.57) * (1 - k * k));
      if (i >= 0) this.mesh.setColorAt(i, this.col.set(p.color));
    }
    this.bits = this.bits.filter((p) => (p.age += dt) < 3.4 && p.y > 0);
    for (const p of this.bits) {
      if (this.paper.count >= 140) break;
      p.vy -= 6 * dt; p.vy = Math.max(p.vy, -1.5);
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.a += p.w * dt; p.b += p.w * 0.7 * dt;
      m4.compose(v.set(p.x, p.y, p.z), q.setFromEuler(this.eul.set(p.a, p.b, 0)), ONE);
      this.paper.setMatrixAt(this.paper.count, m4);
      this.paper.setColorAt(this.paper.count++, this.col.set(p.c));
    }
    done(this.mesh, this.paper);
  }
}

