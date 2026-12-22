/* Chain Town in 3D: plain three.js, no React. TownPage makes one, tells it what to show, and calls
   dispose() on leaving. The simulation (../sim.js) decides what happens; this only draws it.

   Speed rules: static things are merged, repeated things instanced (well under 120 draw calls);
   one shadow light; pixel ratio at most 2 and lower by itself on slow machines; nothing is drawn
   while the browser tab is hidden; dispose() frees everything and gives the WebGL context back. */
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { buildWorld, instanced } from "./world.js";
import { Trucks, Ships, Boxes, People, Chickens, Fire, Rain, Puffs } from "./actors.js";
import { lorry, cone, bin, pin, bolt } from "./models.js";
import { material, digital } from "./kit.js";
import { Props } from "./props.js";
import { lookOf, BURGER } from "./look.js";
import { viewsOf, anchorsOf } from "./views.js";
import { newTown, step, STEP, build, remove, trouble, mend, lightsOut } from "../sim.js";
import { EVENTS } from "../events.js";

const FOV = 24, PITCH = 0.67, YAW = -0.2;
const easeInOut = (k) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);
const easeOut = (k) => 1 - (1 - k) ** 3;
const bounce = (k) => {
  const n = 7.5625, d = 2.75;
  if (k < 1 / d) return n * k * k;
  if (k < 2 / d) return n * (k -= 1.5 / d) * k + 0.75;
  if (k < 2.5 / d) return n * (k -= 2.25 / d) * k + 0.9375;
  return n * (k -= 2.625 / d) * k + 0.984375;
};

export function webglAvailable() {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    if (!gl) return false;
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch { return false; }
}

export class TownScene {
  /* game: which world, map and products (src/town/games); the burger town if left out;
     has: what stands at the start (see sim.js); vault: show where the saved copy is kept;
     onFrame(project, sim): called after every frame, `project(name)` gives a label's place in
     pixels; onEvent(type): something for the sounds; onLost: the WebGL context is gone. */
  constructor(host, { game = BURGER, has, vault = false, reduced = false, onFrame, onEvent, onLost } = {}) {
    Object.assign(this, { host, reduced, onFrame, onEvent, onLost, tweens: [], pace: 1, raf: 0, last: 0, debt: 0, frames: 0, slow: 0, inset: { top: 0, bottom: 0, right: 0 }, view: "town", t: 0, storm: 0, stormy: false, screenK: 1 });
    const look = (this.of = lookOf(game)), { map } = look, { PLACES } = map;
    this.map = map; this.calm = look.calm;
    this.views = viewsOf(map); this.anchors = anchorsOf(map);
    this.sim = newTown(has, map);
    digital.value = 0;

    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" }));
    this.ratio = Math.min(window.devicePixelRatio || 1, 2);
    r.setPixelRatio(this.ratio);
    r.setClearColor(0, 0);
    r.toneMapping = THREE.NeutralToneMapping;
    r.toneMappingExposure = this.calm ? 0.95 : 1.02;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.shadowMap.autoUpdate = false; // the shadows follow at half the frame rate, which nobody sees
    host.appendChild(r.domElement);
    this.lostCtx = (e) => { e.preventDefault(); this.stop(); this.onLost?.(); };
    r.domElement.addEventListener("webglcontextlost", this.lostCtx);

    const scene = (this.scene = new THREE.Scene());
    const room = new RoomEnvironment(), pm = new THREE.PMREMGenerator(r);
    this.env = pm.fromScene(room, 0.04);
    scene.environment = this.env.texture;
    scene.environmentIntensity = 0.38;
    room.dispose(); pm.dispose();
    this.sky = new THREE.HemisphereLight("#DFF3FF", "#D8C48E", 1.15);
    scene.add(this.sky);
    const sun = (this.sun = new THREE.DirectionalLight("#FFEBC8", 2.7));
    sun.position.set(-9, 17, 9);
    sun.target.position.set(0.5, 0, -1);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 13, bottom: -13, near: 2, far: 42 });
    sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; sun.shadow.radius = 3.5;
    scene.add(sun, sun.target);

    this.world = buildWorld(look, { sea: this.sim.has.sea, vault });
    scene.add(this.world.group);
    this.trucks = new Trucks(scene, look);
    this.ships = new Ships(scene, look);
    this.people = new People(scene, this.sim.queue, look);
    this.boxes = new Boxes(scene, look);
    this.chickens = new Chickens(scene, look);
    this.fire = new Fire(scene, look);
    this.rain = new Rain(scene);
    this.puffs = new Puffs(scene, look);
    this.props = new Props(scene, look, game);
    this.pulse = instanced(new THREE.SphereGeometry(0.1, 12, 8), new THREE.MeshBasicMaterial({ color: "#58F0FF" }), 30, { cast: false, receive: false });

    // things waiting off stage
    const prop = (kit, o) => { const m = kit.mesh(material(o)); m.visible = false; return m; };
    this.wreck = prop(lorry(), { roughness: 0.5 });
    this.pin = prop(pin(), { roughness: 0.4 });
    this.bolt = new THREE.Mesh(bolt(), new THREE.MeshBasicMaterial({ color: "#FFF6B8" }));
    this.bolt.position.set(PLACES.source.x - 0.3, 1.9, PLACES.source.z);
    this.bolt.visible = false;
    this.cones = instanced(cone(), material(), 6);
    this.bins = instanced(bin(), material(), 6);
    scene.add(this.pulse, this.wreck, this.pin, this.bolt, this.cones, this.bins);

    // what stands at the start is simply there
    for (const k of ["source", "maker", "depot", "depot2", "source2", "sea", "shared", "route2", "codes", "backup", "check", "look", "sensor"]) if (this.sim.has[k]) this.reveal(k);
    for (let i = 0; i < this.sim.has.rooms; i++) this.reveal(`room${i}`);

    this.camera = new THREE.PerspectiveCamera(FOV, 1, 4, 420);
    this.cam = { x: 0, y: 0, z: 0, d: 50 };
    this.mouse = { x: 0, y: 0, sx: 0, sy: 0 };
    this.onMove = (e) => { if (e.pointerType === "mouse") { this.mouse.x = (e.clientX / window.innerWidth) * 2 - 1; this.mouse.y = (e.clientY / window.innerHeight) * 2 - 1; } };
    if (!reduced) window.addEventListener("pointermove", this.onMove);
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.onVis = () => (document.hidden ? this.stop() : this.start());
    document.addEventListener("visibilitychange", this.onVis);
    this.resize();
    this.start();
  }

  /* ---- camera ---- */
  resize() {
    const w = this.host.clientWidth, h = this.host.clientHeight;
    if (!w || !h) return;
    this.w = w; this.h = h;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.look(this.view, true);
  }
  /* Keep this many pixels free at each side (the cards lie there). */
  setInset(inset) {
    if (["top", "bottom", "left", "right"].every((k) => (inset[k] || 0) === (this.inset[k] || 0))) return;
    this.inset = inset;
    this.look(this.view);
  }
  look(name, now = false) {
    this.view = name;
    if (!this.h) return;
    const v = this.views[name], free = Math.max(120, this.h - this.inset.top - this.inset.bottom), tan = Math.tan((FOV * Math.PI) / 360);
    const tall = this.camera.aspect < 0.8;
    const { left = 0, right = 0 } = this.inset, wide = Math.max(240, this.w - right - left);
    const d = Math.max((v.h / 2 / tan) * (this.h / free) * (tall ? 1.2 : 1), ((v.w * (tall ? 0.93 : 1)) / 2 / tan / this.camera.aspect) * (this.w / wide));
    const to = { x: v.at[0], y: v.at[1], z: v.at[2], d, off: (this.inset.bottom - this.inset.top) / 2, side: (right - left) / 2 };
    const from = { ...this.cam };
    if (now || this.reduced || from.off == null) { this.cam = to; return; }
    this.tween(1500, (k) => { const e = easeInOut(k); for (const a in to) this.cam[a] = from[a] + (to[a] - from[a]) * e; }, null, "cam");
  }
  placeCamera(dt) {
    const m = this.mouse, c = this.cam, cam = this.camera;
    m.sx += (m.x - m.sx) * Math.min(1, dt * 3); m.sy += (m.y - m.sy) * Math.min(1, dt * 3);
    const yaw = YAW + (this.reduced ? 0 : Math.sin(this.t * 0.12) * 0.025) + m.sx * 0.07, pitch = (this.camera.aspect < 0.8 ? 0.98 : PITCH) + m.sy * 0.035; // tall screens look down more steeply
    const s = this.shake || 0;
    cam.position.set(c.x + Math.sin(yaw) * Math.cos(pitch) * c.d + Math.sin(this.t * 61) * s, c.y + Math.sin(pitch) * c.d + Math.sin(this.t * 47) * s, c.z + Math.cos(yaw) * Math.cos(pitch) * c.d);
    cam.lookAt(c.x, c.y, c.z);
    cam.setViewOffset(this.w, this.h, c.side || 0, c.off || 0, this.w, this.h);
  }
  project = (name) => {
    const v = new THREE.Vector3(...this.anchors[name]).project(this.camera);
    return { x: ((v.x + 1) / 2) * this.w, y: ((1 - v.y) / 2) * this.h };
  };

  /* ---- what a level can do ---- */
  setPace(p) { this.pace = p; }
  /* An `event` from lessons.js. */
  event(name) {
    EVENTS[name]?.(this.sim);
    if (name === "source") this.raise("source");
    if (name === "swap") this.raise("source2");
    if (name === "storm") this.stormy = true;
    if (name === "sick") this.people.sick(true);
    if (name === "fire") this.burns = true;
    if (name === "fire" && this.stormy) this.strike();
    this.onEvent?.(name);
  }
  /* Free play: any trouble on or off. */
  trouble(key) { trouble(this.sim, key); if (key === "halt") this.burns = true; if (key === "bad") this.people.sick(true); this.onEvent?.(key); }
  mend(key) { mend(this.sim, key); if (key === "bad") this.people.sick(false); }

  /* One soft flash and a bolt. */
  strike() {
    this.bolt.visible = true;
    this.shake = this.reduced ? 0 : 0.08;
    this.tween(700, (k) => { this.bolt.visible = k < 0.45; this.flash = this.reduced ? 0 : Math.max(0, 1 - k * 1.6); this.shake = this.reduced ? 0 : 0.08 * (1 - k); });
  }

  playCrash() {
    const w = this.wreck, { CRASH } = this.map;
    w.visible = true;
    const fx = () => {
      this.puffs.boom(CRASH.x, CRASH.z);
      this.smokeAt = CRASH;
      const spots = [[-1.35, -0.45], [-1.35, 0.45], [1.45, -0.45], [1.45, 0.45], [-1.1, 0], [1.2, 0]], m = new THREE.Matrix4();
      spots.forEach(([x, z], i) => this.tween(420, (k) => {
        m.makeTranslation(CRASH.x + x, 0.04 + (1 - bounce(k)) * 1.6, CRASH.z + z);
        this.cones.setMatrixAt(i, m); this.cones.count = 6; this.cones.instanceMatrix.needsUpdate = true;
      }, null, `cone${i}`));
      if (!this.reduced) this.tween(450, (k) => { this.shake = 0.13 * (1 - k); });
    };
    const pose = (k) => { // slides in, spins and tips over
      const e = easeOut(k), tip = easeOut(Math.max(0, (k - 0.35) / 0.65));
      w.position.set(CRASH.x + (1 - e) * 1.5, 0.04 + tip * 0.36 + Math.sin(Math.min(1, tip) * Math.PI) * 0.25, CRASH.z + 0.1 - (1 - e) * 0.4);
      w.rotation.set(tip * -1.5, Math.PI + e * 1.15, 0, "YXZ");
    };
    if (this.reduced) { pose(1); fx(); return; }
    let hit = false;
    this.tween(850, (k) => { pose(k); if (k > 0.55 && !hit) { hit = true; fx(); } });
  }

  /* Show a part at once. */
  reveal(key) {
    const p = this.world.parts[key];
    [...p.roads, ...p.show].forEach((m) => { m.visible = true; m.scale.setScalar(m.userData.full || 1); });
    p.roads.forEach((m) => m.geometry.setDrawRange(0, Infinity));
    p.drop.forEach(([m]) => { m.visible = true; m.position.y = 0; m.scale.setScalar(1); });
  }
  /* Show a part the exciting way: buildings fall from the sky, roads roll out, the rest pops up. */
  raise(key, done) {
    const p = this.world.parts[key];
    if (this.reduced) { this.reveal(key); done?.(); return; }
    const extras = () => {
      const roll = (k) => p.roads.forEach((m) => { m.visible = true; m.geometry.setDrawRange(0, Math.floor((m.userData.n * k) / 6) * 6); });
      p.show.forEach((m) => { m.userData.full ??= m.scale.x; });
      if (!p.roads.length && !p.show.length) { done?.(); return; }
      this.tween(p.roads.length ? 900 : 650, (k) => {
        roll(easeInOut(k));
        const s = k < 0.7 ? easeOut(k / 0.7) * 1.12 : 1.12 - 0.12 * ((k - 0.7) / 0.3);
        p.show.forEach((m) => { m.visible = true; m.scale.set(m.isInstancedMesh ? 1 : m.userData.full, Math.max(0.01, s) * m.userData.full, m.isInstancedMesh ? 1 : m.userData.full); });
      }, () => { this.reveal(key); done?.(); });
    };
    if (!p.drop.length) { extras(); return; }
    p.drop.forEach(([mesh, at], i) => {
      let hit = false;
      mesh.visible = true;
      this.tween(900, (k) => {
        mesh.position.y = (1 - bounce(k)) * 9;
        const sq = k > 0.36 && k < 0.6 ? Math.sin(((k - 0.36) / 0.24) * Math.PI) * 0.14 : 0;
        mesh.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5);
        if (k > 0.36 && !hit) { hit = true; this.puffs.dust(at.x, at.z); this.shake = 0.05; this.onEvent?.("thud"); }
        if (k > 0.5) this.shake = 0;
      }, i ? null : () => { mesh.scale.setScalar(1); extras(); });
    });
  }
  /* A fix: first it is built, then it starts to work. */
  build(key, done) {
    const { PLACES } = this.map;
    const go = () => { build(this.sim, key); if (key === "check") this.people.sick(false); done?.(); };
    if (key === "rooms") {
      const from = this.sim.has.rooms;
      [0, 1, 2].slice(from).forEach((i, k) => this.tween(1, () => {}, () => (this.reduced ? this.reveal(`room${i}`) : setTimeout(() => !this.dead && this.raise(`room${i}`, i === 2 ? go : null), k * 260))));
      if (this.reduced || from >= 3) go();
    } else this.raise(key, go);
    if (key === "codes" || key === "tags" || key === "backup") this.puffs.dust(...(key === "backup" ? [PLACES.vault.x, PLACES.vault.z] : [PLACES.maker.x + 2, -1.2]), 2);
  }
  unbuild(key) {
    remove(this.sim, key);
    for (const k of key === "rooms" ? ["room0", "room1", "room2"] : [key]) {
      const p = this.world.parts[k], all = [...p.roads, ...p.show, ...p.drop.map(([m]) => m)];
      if (this.reduced) { all.forEach((m) => { m.visible = false; }); continue; }
      const full = all.map((m) => (m.isInstancedMesh ? 1 : m.userData.full || m.scale.x || 1));
      this.tween(350, (t) => all.forEach((m, i) => m.scale.set(m.isInstancedMesh ? 1 : full[i], Math.max(0.01, 1 - easeOut(t)) * full[i], m.isInstancedMesh ? 1 : full[i])), () => all.forEach((m, i) => { m.visible = false; m.scale.setScalar(full[i]); }));
    }
  }
  /* The other idea on offer: it does something, but not what is needed. */
  tryOut(id) {
    const { SHOPS } = this.map;
    const grow = (list, to, ms = 700) => { const from = list.map((m) => m.scale.x); this.tween(this.reduced ? 1 : ms, (k) => list.forEach((m, i) => m.scale.setScalar(from[i] + (to - from[i]) * bounce(k)))); };
    if (id === "source2") this.build("source2");
    if (id === "trucks") this.trucks.hop = this.reduced || this.calm ? 0 : 1.8;
    if (id === "sign") grow(this.world.signs, 1.75);
    if (id === "barn") grow([this.world.source], 1.32);
    if (id === "port") grow([this.world.crane], 1.45);
    if (id === "bins") {
      const m = new THREE.Matrix4();
      SHOPS.forEach((s, n) => [0, 1].forEach((j) => this.tween(this.reduced ? 1 : 500 + n * 160, (k) => {
        this.bins.setMatrixAt(n * 2 + j, m.makeTranslation(s.x + 1.75 + j * 0.62, (1 - bounce(k)) * 2.5, s.z + 1.3)); this.bins.count = 6; this.bins.instanceMatrix.needsUpdate = true;
      })));
    }
    if (id === "screens" || id === "year") this.wink = 1.6;
    this.onEvent?.("thud");
  }
  /* The code on a box leads back: a pin hops from the shop to the depot and on to the maker. */
  trail(done) {
    if (this.props.belt || this.props.behind) { this.props.choose(); done?.(); return; }
    const { SHOPS, PLACES } = this.map;
    const stops = [[SHOPS[1].x, SHOPS[1].z, 2], [PLACES.depot.x, PLACES.depot.z, 1.9], [PLACES.maker.x + 0.8, PLACES.maker.z, 2]];
    const p = this.pin;
    p.visible = true;
    if (this.reduced) { p.position.set(stops[2][0], stops[2][2], stops[2][1]); done?.(); return; }
    const at = (a, b, k) => p.position.set(a[0] + (b[0] - a[0]) * k, a[2] + (b[2] - a[2]) * k + Math.sin(k * Math.PI) * 2.6, a[1] + (b[1] - a[1]) * k);
    at(stops[0], stops[0], 0);
    this.tween(700, (k) => p.scale.setScalar(1.2 * bounce(k)), () => this.tween(1100, (k) => at(stops[0], stops[1], easeInOut(k)), () => this.tween(1100, (k) => at(stops[1], stops[2], easeInOut(k)), done)));
  }
  found() {
    if (this.props.belt || this.props.behind) { this.props.found(); this.onEvent?.("thud"); return; }
    const a = this.pin.position.clone(), b = this.map.PLACES.source2;
    this.tween(this.reduced ? 1 : 1100, (k) => { const e = easeInOut(k); this.pin.position.set(a.x + (b.x - a.x) * e, a.y + (2.9 - a.y) * e + Math.sin(e * Math.PI) * 2.4, a.z + (b.z - a.z) * e); }, () => { if (!this.reduced) this.puffs.confetti(b.x, b.z + 1); });
  }
  setDigital(on) {
    const from = digital.value;
    this.tween(this.reduced ? 1 : 700, (k) => { digital.value = from + ((on ? 1 : 0) - from) * easeInOut(k); }, null, "digi");
  }
  celebrate() {
    if (this.calm) return; // serious cases: no party
    this.people.cheer();
    if (!this.reduced) this.map.SHOPS.forEach((s, i) => setTimeout(() => this.raf && this.puffs.confetti(s.x, s.z), i * 220));
    this.onEvent?.("cheer");
  }

  /* Little lights that carry the shops' sales back to every stop. */
  signals(on) {
    const { MASTS } = this.map;
    const p = this.pulse, m = new THREE.Matrix4(), hops = [["shop0", "depot"], ["shop1", "depot"], ["shop2", "depot"], ["depot", "maker"], ["maker", "source"]];
    p.count = 0;
    if (on && !this.reduced) hops.forEach(([a, b], h) => [0, 1, 2].forEach((i) => {
      const k = (this.t * 0.33 + i / 3 + h * 0.13) % 1, [ax, az] = MASTS[a], [bx, bz] = MASTS[b], s = Math.sin(k * Math.PI);
      p.setMatrixAt(p.count++, m.makeScale(s, s, s).setPosition(ax + (bx - ax) * k, 1.9 + s * 1.5, az + (bz - az) * k));
    }));
    p.instanceMatrix.needsUpdate = true;
  }
  /* The glowing routes of the digital view: teal = in use, red = blocked. */
  showRoutes() {
    const { routes: r, good, stop } = this.world, { has: h, broke: b } = this.sim, on = digital.value > 0.01;
    const set = (k, use, bad) => { r[k].visible = on && !!use; r[k].material = bad ? stop : good; };
    const road = b.road === true, late = this.sim.flock;
    set("source", h.source && h.maker, b.halt); set("source2", h.source2); set("harbour", h.sea);
    set("toDepot", h.maker && h.depot); set("toDepot2", h.depot2);
    [0, 1, 2].forEach((i) => { set(`shop${i}`, h.depot && (!h.depot2 || i < 2 || road), road || late[0]); set(`shopB${i}`, h.depot2 && (i === 2 || road), late[1]); });
    set("canal", h.sea, b.canal === true); set("around", h.route2 && b.canal === true);
  }

  /* ---- loop ---- */
  tween(ms, update, done, tag) {
    if (tag) this.tweens = this.tweens.filter((t) => t.tag !== tag);
    this.tweens.push({ age: 0, ms, update, done, tag });
  }
  start() { if (!this.raf && !this.dead && !document.hidden) { this.last = 0; this.raf = requestAnimationFrame(this.frame); } }
  stop() { cancelAnimationFrame(this.raf); this.raf = 0; }
  frame = (now) => {
    this.raf = requestAnimationFrame(this.frame);
    const real = this.last ? (now - this.last) / 1000 : 1 / 60, dt = Math.min(0.05, real);
    this.last = now;
    this.t += dt;
    this.debt = Math.min(0.4, this.debt + dt * this.pace);
    while (this.debt >= STEP) { step(this.sim); this.debt -= STEP; }
    for (const e of this.sim.events) {
      if (e.type === "sold") this.people.sold(e.shop);
      if (e.type === "join") this.people.join(e.shop);
      if (e.type === "crash") this.playCrash();
      if (e.type === "stuck" && !this.reduced && !this.map.rail) for (let i = 0; i < 12; i++) this.puffs.puff(this.map.STUCK.x + (i - 6) * 0.25, -0.4, this.map.STUCK.z + 0.6, { vz: 0.8, vy: 0.9, life: 0.8, size: 0.24, color: "#E9FBFF" });
      if (e.type !== "join") this.onEvent?.(e.type);
    }
    this.sim.events.length = 0;
    const live = this.tweens;
    this.tweens = [];
    const keep = live.filter((t) => { t.age += dt * 1000; const k = Math.min(1, t.age / t.ms); t.update(k); if (k === 1) t.done?.(); return k < 1; });
    // a tween may have started a new one: a new tween replaces an old one with the same tag
    this.tweens = keep.filter((t) => !t.tag || !this.tweens.some((n) => n.tag === t.tag)).concat(this.tweens);

    const w = this.world, calm = this.reduced ? 0 : 1, sim = this.sim;
    w.water.material.uniforms.t.value = this.t * calm;
    w.flow.t.value = this.t * calm;
    w.blades.rotation.z = this.t * (0.7 + this.storm * 2.4) * calm;
    w.signs.forEach((s, i) => { s.rotation.y = this.t * 0.5 * calm + i; });
    w.clouds.forEach((c, i) => { c.position.x += dt * (0.16 + i * 0.03) * calm; if (c.position.x > 25) c.position.x = -25; c.visible = digital.value < 0.5; });
    if (w.sail.visible) {
      const a = 0.9 + this.t * 0.028 * calm;
      w.sail.position.set(0.3 + Math.cos(a) * 19, -0.62 + Math.sin(this.t * 1.3) * 0.05, -0.7 + Math.sin(a) * 12.4);
      w.sail.rotation.set(Math.sin(this.t) * 0.05, -a - Math.PI / 2, Math.sin(this.t * 1.1) * 0.06);
    }
    // weather
    this.storm += ((this.stormy ? 1 : 0) - this.storm) * Math.min(1, dt * 1.6);
    const dim = 1 - this.storm * 0.5, f = this.flash || 0;
    this.sun.intensity = 2.7 * dim + f * 2.5; this.sky.intensity = 1.15 * (1 - this.storm * 0.3) + f * 1.5;
    this.rain.update(dt, this.storm, !this.reduced);
    // the wreck lies there as long as the road is blocked
    if (this.wreck.visible && sim.broke.road !== true) { this.wreck.visible = false; this.cones.count = 0; this.smokeAt = null; this.puffs.dust(this.map.CRASH.x, this.map.CRASH.z, 1.4, 12); }
    // screens and the messages they send each other
    const off = sim.broke.dark && !sim.has.backup;
    this.screenK += ((off ? 0.06 : 1) - this.screenK) * Math.min(1, dt * 7);
    this.wink = Math.max(0, (this.wink || 0) - dt);
    w.glass.color.setScalar(this.wink && calm ? 0.35 + 0.65 * Math.abs(Math.sin(this.wink * 5)) : this.screenK);
    w.lamp.material.color.set(sim.has.backup ? "#4BE08A" : "#7E8A99");
    if (sim.has.backup) w.lamp.scale.setScalar(1 + 0.3 * Math.sin(this.t * 4) * calm);
    this.signals(sim.has.shared && !off);
    this.showRoutes();

    this.trucks.update(sim, dt, this.pace);
    this.ships.update(sim, dt, this.pace);
    this.people.update(dt, this.pace);
    this.boxes.update(sim, this.trucks, this.ships, this.people.list, dt);
    this.chickens.update(dt, sim);
    const burns = this.burns && sim.broke.halt;
    this.fire.update(dt, burns);
    this.props.update(dt, sim, this.reduced);
    this.puffs.update(dt, { smokeAt: this.smokeAt, working: sim.has.maker && sim.lack < 1 && !lightsOut(sim), fire: burns });

    this.placeCamera(dt);
    if (this.frames % 2 === 0) this.renderer.shadowMap.needsUpdate = true;
    this.renderer.render(this.scene, this.camera);
    this.frames++;
    this.onFrame?.(this.project, this.sim);

    // slow machine: after two slow seconds, draw fewer pixels
    this.slow = real > 0.024 && real < 0.5 ? this.slow + real : Math.max(0, this.slow - real * 2);
    if (this.slow > 2 && this.ratio > 1) {
      this.slow = 0;
      this.ratio = Math.max(1, this.ratio - 0.5);
      this.renderer.setPixelRatio(this.ratio);
    }
  };

  dispose() {
    this.dead = true;
    this.stop();
    this.ro.disconnect();
    window.removeEventListener("pointermove", this.onMove);
    document.removeEventListener("visibilitychange", this.onVis);
    this.renderer.domElement.removeEventListener("webglcontextlost", this.lostCtx);
    this.scene.traverse((o) => {
      o.geometry?.dispose();
      [].concat(o.material || []).forEach((m) => m.dispose());
      if (o.isInstancedMesh) o.dispose();
    });
    this.sun.shadow.map?.dispose();
    this.env.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }
}

