/* Chain Reaction in 3D: one-off effects for the big moments. Each effect adds a few meshes, runs
   on the scene's tweens (so it renders on demand and stops by itself), then removes and frees
   everything it made. Under reduced motion none of them run (GameScene checks `reduced`).

   - shock: the shocked stage's tiles and each hit player's dock socket flash red, the camera shakes;
   - boost: a teal burst of sparks rises from the piece's tile and its dock;
   - win: confetti in the player and stage colours falls over the board.
   Colours come from the palette (theme tokens). */
import * as THREE from "three";
import { BOARD } from "../engine.js";
import { STAGE_STYLE } from "../deck.js";
import { spacePos, blobTexture, TILE, TILE_H } from "./board.js";
import { SOCKET_X, LINK_Y } from "./docks.js";

const FLASH_MS = 950;
const BURST_MS = 1100;
const CONFETTI_MS = 3600;
const SHAKE_MS = 420;

/* Remove `objs` from their parents and free what they made (geometry, material, map). */
function drop(objs, own) {
  objs.forEach((o) => o.parent?.remove(o));
  own.forEach((x) => x?.dispose());
}

/* World position of player i's dock socket for stage k. */
export function socketPos(gs, i, k) {
  const d = gs.docks[i];
  if (!d) return null;
  d.g.updateMatrixWorld();
  return d.g.localToWorld(new THREE.Vector3(SOCKET_X[k], LINK_Y, 0));
}

/* A shock: every tile of `stage` and the dock sockets of the players in `hit` pulse red twice. */
export function shockFx(gs, stage, hit) {
  const color = new THREE.Color(gs.pal.disruption);
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const tileGeo = new THREE.PlaneGeometry(TILE * 1.08, TILE * 1.08);
  const sockGeo = new THREE.CircleGeometry(0.2, 28);
  const meshes = [];
  BOARD.forEach((sp, i) => {
    if (sp.kind !== "case" || sp.stage !== stage) return;
    const m = new THREE.Mesh(tileGeo, mat);
    m.rotation.x = -Math.PI / 2;
    m.position.copy(spacePos(i)).setY(TILE_H + 0.012);
    meshes.push(m);
  });
  hit.forEach((i) => {
    const p = socketPos(gs, i, stage);
    if (!p) return;
    const m = new THREE.Mesh(sockGeo, mat);
    m.rotation.x = -Math.PI / 2;
    m.position.copy(p).setY(0.09);
    meshes.push(m);
  });
  meshes.forEach((m) => gs.scene.add(m));
  const peak = gs.pal.theme === "classic" ? 0.55 : 0.75;
  gs.tween(FLASH_MS, (k) => { mat.opacity = peak * Math.abs(Math.sin(k * Math.PI * 2)) * (1 - k * 0.4); },
    () => drop(meshes, [mat, tileGeo, sockGeo]));
  gs.shake(SHAKE_MS, 0.06);
  gs.fxRuns.shock++;
}

/* Sparks: `n` additive points from `from`, flying up and out, fading. */
function sparks(gs, from, color, n, speed) {
  const pos = new Float32Array(n * 3);
  const vel = [];
  for (let j = 0; j < n; j++) {
    const a = Math.random() * Math.PI * 2, r = (0.3 + Math.random() * 0.7) * speed;
    vel.push(new THREE.Vector3(Math.cos(a) * r, (0.9 + Math.random() * 1.1) * speed, Math.sin(a) * r));
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const map = blobTexture();
  const mat = new THREE.PointsMaterial({ color, map, size: 0.28, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  gs.scene.add(pts);
  gs.tween(BURST_MS, (k) => {
    const t = k * (BURST_MS / 1000);
    vel.forEach((v, j) => {
      pos[j * 3] = from.x + v.x * t;
      pos[j * 3 + 1] = Math.max(from.y, from.y + v.y * t - 2.2 * t * t);
      pos[j * 3 + 2] = from.z + v.z * t;
    });
    geo.attributes.position.needsUpdate = true;
    mat.opacity = 1 - k * k;
  }, () => drop([pts], [geo, mat, map]));
}

/* A ring that spreads out flat from `at` and fades. */
function ripple(gs, at, color) {
  const geo = new THREE.RingGeometry(0.42, 0.5, 48);
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const m = new THREE.Mesh(geo, mat);
  m.rotation.x = -Math.PI / 2;
  m.position.copy(at);
  gs.scene.add(m);
  gs.tween(BURST_MS, (k) => { m.scale.setScalar(0.6 + 1.3 * k); mat.opacity = 1 - k; }, () => drop([m], [geo, mat]));
}

/* A boost: a teal ring spreads from player `who`'s tile while sparks rise from it and from its
   dock socket for `stage`. */
export function boostFx(gs, who, stage) {
  const color = new THREE.Color(gs.pal.improvement);
  const at = gs.pieces[who]?.g.position.clone() || new THREE.Vector3();
  at.y = TILE_H + 0.02;
  ripple(gs, at, color);
  at.y = TILE_H + 0.1;
  sparks(gs, at, color, 60, 1);
  const s = stage != null ? socketPos(gs, who, stage) : null;
  if (s) sparks(gs, s, color, 22, 0.6);
  gs.fxRuns.boost++;
}

/* The win: confetti in the player and stage colours drifts down over the board. */
export function confettiFx(gs, playerColors) {
  const n = 280;
  const colors = [...playerColors, ...STAGE_STYLE.map((s) => s.hex), gs.pal.signal];
  const geo = new THREE.PlaneGeometry(0.12, 0.07);
  const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, transparent: true });
  const mesh = new THREE.InstancedMesh(geo, mat, n);
  mesh.frustumCulled = false;
  const parts = Array.from({ length: n }, (_, j) => {
    mesh.setColorAt(j, new THREE.Color(colors[j % colors.length]));
    return {
      p: new THREE.Vector3((Math.random() - 0.5) * 11, 3 + Math.random() * 3, (Math.random() - 0.5) * 11),
      v: new THREE.Vector3((Math.random() - 0.5) * 0.6, -(0.9 + Math.random() * 0.8), (Math.random() - 0.5) * 0.6),
      r: new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6),
      w: new THREE.Vector3(2 + Math.random() * 5, 2 + Math.random() * 5, 0),
      ph: Math.random() * 6,
    };
  });
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), e = new THREE.Euler(), at = new THREE.Vector3();
  gs.scene.add(mesh);
  gs.tween(CONFETTI_MS, (k) => {
    const t = k * (CONFETTI_MS / 1000);
    parts.forEach((c, j) => {
      at.set(c.p.x + c.v.x * t + Math.sin(t * 2 + c.ph) * 0.25, Math.max(0.2, c.p.y + c.v.y * t), c.p.z + c.v.z * t);
      e.set(c.r.x + c.w.x * t, c.r.y + c.w.y * t, c.r.z);
      m4.compose(at, q.setFromEuler(e), one);
      mesh.setMatrixAt(j, m4);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mat.opacity = k < 0.8 ? 1 : 1 - (k - 0.8) / 0.2;
  }, () => drop([mesh], [geo, mat, mesh]));
  mesh.instanceColor.needsUpdate = true;
  gs.fxRuns.confetti++;
}
