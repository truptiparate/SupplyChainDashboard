/* Chain Town: the things some ways to play need. Check the boxes: a belt with a scanner. Look behind:
   small places under fog behind the supplier. See it early: a lamp on the sensor. And the barrier that
   stands in front of a source that had to close. They follow the simulation; the scene only tells
   them when a student has to choose something. */
import * as THREE from "three";
import { C, Kit, seeded, material, digitise } from "./kit.js";
import { instanced, ribbon } from "./world.js";
import { makePath, PICKS } from "./layout.js";
import { mine, mineFence, barrier } from "./buildings.js";

const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const lampOf = (color, r = 0.12) => new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), new THREE.MeshBasicMaterial({ color }));

/* Products on the belt. While nobody has to choose they glide through the scanner; `choose(n)` stops
   three of them, and the n-th is a bad one. */
class Belt {
  constructor(group, { map, goods }) {
    this.at = map.PLACES.station;
    const mat = material({ roughness: 0.55 }, 1), g = goods.box;
    this.good = instanced(g.model(), mat, 7);
    this.odd = new THREE.Mesh((g.odd || g.model)(), mat); this.odd.castShadow = true; this.odd.visible = false;
    this.beam = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.72, 0.9), new THREE.MeshBasicMaterial({ color: "#52F0DC", transparent: true, opacity: 0.35, depthWrite: false }));
    this.beam.position.set(this.at.x, 0.86, this.at.z);
    this.lamp = lampOf("#4BE08A", 0.1); this.lamp.position.set(this.at.x, 1.68, this.at.z);
    group.add(this.good, this.odd, this.beam, this.lamp);
    this.t = 0; this.bad = -1; this.k = 0; this.m = new THREE.Matrix4();
  }
  choose(n) { this.bad = n; this.k = 0; this.gone = 0; }
  toss() { this.gone = 0.001; }
  update(dt, on, calm) {
    this.good.visible = this.beam.visible = this.lamp.visible = on;
    if (!on) return;
    const { x, z } = this.at, S = 1.75, put = (px, s = S) => this.good.setMatrixAt(this.good.count++, this.m.makeScale(s, s, s).setPosition(px, 0.48, z));
    this.good.count = 0;
    this.beam.material.opacity = 0.28 + 0.12 * Math.sin((this.bad < 0 ? this.t : 0) * 9);
    if (this.bad < 0) {
      this.t += dt;
      for (let i = 0; i < 6; i++) { const u = (this.t * 0.16 + i / 6) % 1; put(x - 2.2 + u * 4.4, S * Math.min(1, u * 9, (1 - u) * 9)); }
      this.good.instanceMatrix.needsUpdate = true;
      this.odd.visible = false;
      return;
    }
    this.k = Math.min(1, this.k + dt * 1.4);
    PICKS.forEach((d, i) => { if (i !== this.bad) put(x + d, S * this.k); });
    this.good.instanceMatrix.needsUpdate = true;
    const o = this.odd, d = PICKS[this.bad];
    o.visible = true;
    this.lamp.material.color.set(this.gone ? "#4BE08A" : "#FF5A3C");
    if (this.gone) { // into the red bin
      this.gone = Math.min(1, this.gone + dt * 1.3);
      const e = this.gone * this.gone * (3 - 2 * this.gone);
      o.position.set(x + d + (1.75 - d) * e, 0.48 + Math.sin(e * Math.PI) * 0.9 - e * 0.35, z + e);
      o.scale.setScalar(S * (1 - e * 0.55));
      if (this.gone === 1) o.visible = false;
    } else { o.position.set(x + d, 0.48, z); o.scale.setScalar(S * this.k * (calm ? 1 : 1 + 0.05 * Math.sin((this.pulse = (this.pulse || 0) + dt * 6)))); }
  }
}

/* Three small mines behind the first source, under fog until someone looks. `bad` is the unsafe one. */
class Behind {
  constructor(group, { map, world }, bad) {
    const spots = map.BEHIND, mat = material();
    this.spots = spots; this.bad = bad; this.fixed = 0;
    const track = digitise(new THREE.MeshStandardMaterial({ color: world.land.soil, roughness: 1 }));
    const door = [map.PLACES.source.x + 0.6, 0.75];
    spots.forEach((p, i) => {
      const road = new THREE.Mesh(ribbon(makePath([[p.x, p.z + 0.5], [p.x + (i ? 0.9 : 1.1), p.z + 1.1], [door[0] + 1.6 - i * 0.1, p.z + 0.6], [door[0] + 1.4, door[1] + 0.2]], 0.7), 0.42, 0.012 + i * 0.002), track);
      road.receiveShadow = true;
      group.add(road);
    });
    const put = (kit, p) => { const m = kit.mesh(mat); m.position.set(p.x, 0, p.z); group.add(m); return m; };
    this.fences = [];
    spots.forEach((p, i) => { if (i === bad) { this.before = put(mine(false), p); this.after = put(mine(true), p); this.after.visible = false; } else put(mine(true), p); const f = put(mineFence(), p); if (i === bad) { this.fence = f; f.visible = false; } });
    // the fog: soft puffs that drift away once someone looks
    const r = seeded(31);
    this.fog = instanced(new THREE.IcosahedronGeometry(1, 2), digitise(new THREE.MeshStandardMaterial({ color: "#F4F1EA", emissive: "#E9E4D8", emissiveIntensity: 0.35, roughness: 1, transparent: true, opacity: 0.93 })), 46, { cast: false, receive: false });
    this.puffs = Array.from({ length: 46 }, (_, i) => ({ x: -13.2 + (i % 9) * 1.13 + r() * 0.5, z: 2.7 + Math.floor(i / 9) * 0.85 + r() * 0.5, y: 0.35 + r() * 0.75, s: 0.75 + r() * 0.55, a: r() * 6 }));
    group.add(this.fog);
    this.k = 1; this.t = 0; this.m = new THREE.Matrix4();
  }
  repair() { this.fixed = 0.001; }
  update(dt, seen, still) {
    this.t += dt;
    this.k = damp(this.k, seen ? 0 : 1, 1.7, dt);
    this.fog.count = 0;
    if (this.k > 0.02) for (const p of this.puffs) {
      const away = (1 - this.k) * 3.2, s = p.s * (0.25 + 0.75 * this.k) * (still ? 1 : 1 + 0.06 * Math.sin(this.t * 0.8 + p.a));
      this.fog.setMatrixAt(this.fog.count++, this.m.makeScale(s * 1.15, s * 0.72 * Math.min(1, this.k * 1.4), s).setPosition(p.x + Math.cos(p.a) * away + (still ? 0 : Math.sin(this.t * 0.35 + p.a) * 0.14), p.y, p.z + Math.sin(p.a) * away));
    }
    this.fog.material.opacity = 0.93 * Math.min(1, this.k * 1.5);
    this.fog.instanceMatrix.needsUpdate = true;
    if (this.fixed && this.fixed < 1) { // new beams go up, then the fence
      this.fixed = Math.min(1, this.fixed + dt * (still ? 9 : 0.8));
      const up = (m, k) => { m.visible = k > 0; m.scale.set(1, Math.max(0.01, k), 1); };
      this.before.visible = this.fixed < 0.35;
      if (this.fixed >= 0.35) up(this.after, 1);
      up(this.fence, Math.max(0, Math.min(1, (this.fixed - 0.5) * 2)));
    }
  }
}

export class Props {
  constructor(scene, look, game) {
    const { map } = look;
    this.game = game;
    if (game.way === "check") this.belt = new Belt(scene, look);
    if (game.way === "behind") this.behind = new Behind(scene, look, Math.max(0, game.find.options.findIndex((o) => o.id === game.find.answer)));
    if (map.rail) { this.lamp = lampOf("#4BE08A", 0.15); this.lamp.position.set(map.SENSOR.x, 1.75, map.SENSOR.z); scene.add(this.lamp); }
    this.barrier = barrier().mesh(material());
    this.barrier.position.set(map.PLACES.source.x + 0.2, 0, map.PLACES.source.z + 1.55);
    this.barrier.visible = false;
    scene.add(this.barrier);
    this.b = 0; this.t = 0;
  }
  choose() { this.belt?.choose(this.game.find.options.findIndex((o) => o.id === this.game.find.answer)); }
  found() { this.belt?.toss(); this.behind?.repair(); }
  update(dt, sim, still) {
    this.t += dt;
    this.belt?.update(dt, sim.has.check, still);
    this.behind?.update(dt, sim.has.look, still);
    this.b = damp(this.b, sim.broke.halt && this.game.way !== "burger" ? 1 : 0, still ? 60 : 7, dt);
    this.barrier.visible = this.b > 0.03;
    this.barrier.scale.setScalar(Math.max(0.01, this.b) * 1.1);
    if (this.lamp) {
      const beep = sim.ships.some((b) => b.wait > 0 && b.load);
      this.lamp.visible = !!sim.has.sensor;
      this.lamp.material.color.set(beep && Math.sin(this.t * 9) > -0.2 ? "#FF4A2C" : "#4BE08A");
      this.lamp.scale.setScalar(beep ? 1.5 : 1);
    }
  }
}
