/* Chain Town: buildings and vehicles every world uses, built from the Kit; the special ones of a world
   are in buildings.js. Colours that differ per world are arguments. Local origin = middle of the ground
   floor; the front faces +z (the camera). */
import * as THREE from "three";
import { Kit, C } from "./kit.js";

export function burgerSign(k, x, y, z, s = 1) {
  const b = (r, h, color, yy, o = {}) => k.cyl(r * s, r * s, h * s, color, x, y + yy * s, z, { seg: 24, flat: true, ...o });
  b(0.5, 0.16, C.bun, 0);
  b(0.55, 0.07, C.lettuce, 0.16);
  b(0.51, 0.13, C.patty, 0.22);
  k.box(0.86 * s, 0.05 * s, 0.86 * s, C.yellow, x, y + 0.35 * s, z, { ry: 0.6, r: 0.02, flat: true });
  b(0.52, 0.06, C.red, 0.39);
  k.add(new THREE.SphereGeometry(0.52 * s, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), C.bun, { x, y: y + 0.45 * s, z, s: [1, 0.72, 1], flat: true });
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, r = 0.09 + 0.035 * i;
    k.ball(0.03 * s, C.cream, x + Math.cos(a) * r * s, y + (0.45 + 0.72 * Math.sqrt(0.27 - r * r)) * s, z + Math.sin(a) * r * s, { flat: true });
  }
}

export function farm() {
  const k = new Kit();
  k.box(2.5, 1.35, 2, C.red, 0, 0, 0);
  k.gable(2.9, 1.05, 2.2, C.redDark, 0, 1.33, 0);
  k.gable(2.3, 0.82, 2.26, C.red, 0, 1.33, 0);
  k.box(0.9, 0.98, 0.08, C.cream, 0, 0, 1.0, { r: 0.03 });
  k.box(0.74, 0.86, 0.1, C.redDark, 0, 0, 1.0, { r: 0.02 });
  for (const r of [0.86, -0.86]) k.box(1.06, 0.07, 0.05, C.cream, 0, 0.4, 1.05, { rz: r, r: 0.02 });
  k.box(0.5, 0.4, 0.08, C.cream, 0, 1.45, 1.13, { r: 0.03 });
  k.box(0.36, 0.28, 0.1, C.dark, 0, 1.51, 1.13, { r: 0.02 });
  // silo
  k.cyl(0.5, 0.5, 2.1, C.cream, 1.95, 0, -0.35, { seg: 28 });
  for (const y of [0.5, 1.05, 1.6]) k.cyl(0.52, 0.52, 0.07, C.concrete, 1.95, y, -0.35, { seg: 28 });
  k.add(new THREE.SphereGeometry(0.52, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), C.red, { x: 1.95, y: 2.1, z: -0.35 });
  // hay
  for (const [x, y, z] of [[-1.75, 0.24, 0.6], [-1.75, 0.24, 0.06], [-1.75, 0.66, 0.33]]) k.cyl(0.25, 0.25, 0.5, C.hay, x, y - 0.25, z, { rz: Math.PI / 2 });
  return k;
}

export function windmill() {
  const k = new Kit();
  k.cyl(0.26, 0.48, 1.9, C.cream, 0, 0, 0);
  k.cyl(0.02, 0.36, 0.42, C.red, 0, 1.88, 0);
  k.box(0.26, 0.42, 0.06, C.wood, 0, 0, 0.45, { r: 0.03 });
  return k;
}
export function windmillBlades() {
  const k = new Kit({ shade: 0 });
  k.cyl(0.09, 0.09, 0.12, C.red, 0, -0.06, 0, { rx: Math.PI / 2 });
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2, x = Math.cos(a), y = Math.sin(a);
    k.add(new THREE.BoxGeometry(0.98, 0.05, 0.04), C.wood, { x: x * 0.5, y: y * 0.5, rz: a });
    k.add(new THREE.BoxGeometry(0.66, 0.22, 0.03), C.white, { x: x * 0.64 - y * 0.12, y: y * 0.64 + x * 0.12, rz: a });
  }
  return k;
}

export function factory({ main = C.teal, dark = C.tealDark, top = C.red } = {}) {
  const k = new Kit();
  k.box(3.9, 1.35, 2.1, C.cream, 0, 0, 0);
  k.box(3.94, 0.3, 2.14, main, 0, 0, 0, { r: 0.04 });
  for (const x of [-1.3, 0, 1.3]) { // saw-tooth roof with glass
    const s = new THREE.Shape([new THREE.Vector2(-0.65, 0), new THREE.Vector2(0.65, 0), new THREE.Vector2(0.65, 0.72)]);
    const g = new THREE.ExtrudeGeometry(s, { depth: 2.04, bevelEnabled: false });
    g.translate(0, 0, -1.02);
    k.add(g, main, { x, y: 1.33 });
    k.box(0.05, 0.5, 1.8, C.glass, x + 0.65, 1.42, 0, { r: 0.02, flat: true });
  }
  for (const x of [-1.45, -0.75]) k.box(0.48, 0.42, 0.06, C.glass, x, 0.62, 1.05, { r: 0.03, flat: true });
  k.box(1.15, 0.94, 0.08, dark, 0.75, 0, 1.04, { r: 0.04 });
  for (const y of [0.2, 0.42, 0.64]) k.box(1.02, 0.05, 0.1, main, 0.75, y, 1.05, { r: 0.02 });
  k.cyl(0.22, 0.28, 2.75, C.cream, -1.45, 0, -0.75);
  k.cyl(0.24, 0.24, 0.26, top, -1.45, 2.3, -0.75);
  k.cyl(0.27, 0.27, 0.1, C.dark, -1.45, 2.7, -0.75);
  k.cyl(0.18, 0.22, 2.2, C.cream, -0.85, 0, -0.75);
  k.cyl(0.2, 0.2, 0.22, top, -0.85, 1.82, -0.75);
  return k;
}

export function depot({ main = C.blue, dark = C.blueDark, awning = C.yellow } = {}) {
  const k = new Kit();
  k.box(4.7, 1.5, 1.9, main, 0, 0, 0, { r: 0.08 });
  k.box(4.86, 0.2, 2.06, C.white, 0, 1.46, 0, { r: 0.08 });
  k.box(4.4, 0.1, 1.6, dark, 0, 1.62, 0, { r: 0.04 });
  for (const x of [-1.6, -0.2, 1.3]) k.box(0.46, 0.2, 0.46, C.concrete, x, 1.68, -0.3, { r: 0.05 });
  for (const x of [-1.3, 0, 1.3]) { // one door per loading bay
    k.box(0.98, 1.04, 0.1, C.white, x, 0, 0.94, { r: 0.04 });
    k.box(0.8, 0.92, 0.12, dark, x, 0, 0.95, { r: 0.03 });
    for (const y of [0.2, 0.44, 0.68]) k.box(0.74, 0.035, 0.14, main, x, y, 0.955, { r: 0.01 });
    k.box(0.98, 0.07, 0.42, awning, x, 1.08, 1.1, { r: 0.03, rx: 0.12 });
  }
  return k;
}

/* A shop: counter, striped roof, and steps on the right where the boxes are displayed. */
export function shop({ roof: roofA = C.red, base = C.orange } = {}) {
  const k = new Kit();
  k.box(2.5, 1.2, 1.15, C.cream, 0, 0, -0.15);
  k.box(2.54, 0.26, 1.19, base, 0, 0, -0.15, { r: 0.04 });
  k.box(0.98, 0.5, 0.06, C.dark, -0.62, 0.5, 0.42, { r: 0.03 });
  k.box(1.1, 0.08, 0.22, C.wood, -0.62, 0.44, 0.5, { r: 0.03 });
  const n = 7, w = 2.72 / n;
  for (let i = 0; i < n; i++) k.box(w, 0.11, 1.55, i % 2 ? C.white : roofA, -1.36 + w * (i + 0.5), 1.24, -0.02, { rx: 0.14, r: 0.03, flat: true });
  k.box(1.24, 0.24, 0.72, C.wood, 0.66, 0, 0.66, { r: 0.03 });
  k.box(1.24, 0.5, 0.36, C.woodDark, 0.66, 0, 0.5, { r: 0.03 });
  return k;
}

/* A flatbed truck pointing to +x, open on top so its boxes can be seen. */
export function truck([dark, main]) {
  const k = new Kit({ shade: 0.1, shadeTo: 0.5 });
  k.box(1.62, 0.12, 0.6, C.dark, 0, 0.14, 0, { r: 0.04 });
  k.box(1.12, 0.08, 0.7, main, -0.27, 0.25, 0, { r: 0.03 });
  for (const z of [-0.34, 0.34]) k.box(1.12, 0.17, 0.045, main, -0.27, 0.3, z, { r: 0.02 });
  k.box(0.045, 0.17, 0.7, main, -0.82, 0.3, 0, { r: 0.02 });
  k.box(0.5, 0.46, 0.68, main, 0.55, 0.22, 0, { r: 0.09 });
  k.box(0.4, 0.26, 0.6, main, 0.5, 0.58, 0, { r: 0.09 });
  k.box(0.05, 0.2, 0.5, C.glass, 0.71, 0.6, 0, { r: 0.02, flat: true });
  k.box(0.24, 0.17, 0.62, C.glass, 0.52, 0.6, 0, { r: 0.02, flat: true });
  k.box(0.06, 0.1, 0.66, dark, 0.79, 0.2, 0, { r: 0.02 });
  for (const z of [-0.23, 0.23]) k.ball(0.055, "#FFF3B0", 0.8, 0.38, z, { flat: true });
  return k;
}
export function wheel() {
  const k = new Kit({ shade: 0 });
  k.cyl(0.155, 0.155, 0.11, C.dark, 0, -0.055, 0, { rx: 0, seg: 18 });
  k.cyl(0.075, 0.075, 0.125, C.concrete, 0, -0.0625, 0, { seg: 6 });
  const g = k.geometry();
  g.rotateX(Math.PI / 2);
  return g;
}
export const WHEELS = [[0.5, 0.31], [0.5, -0.31], [-0.5, 0.31], [-0.5, -0.31]];

/* The lorry that tips over, and what lies around it. */
export function lorry() {
  const k = new Kit({ shade: 0.08 });
  k.box(1.5, 0.86, 0.78, C.concrete, -0.3, 0.24, 0, { r: 0.05 });
  k.box(1.52, 0.16, 0.8, "#8E6BBF", -0.3, 0.52, 0, { r: 0.03 });
  k.box(0.52, 0.66, 0.72, "#8E6BBF", 0.76, 0.2, 0, { r: 0.09 });
  k.box(0.05, 0.26, 0.56, C.glass, 1.02, 0.5, 0, { r: 0.02, flat: true });
  k.box(2.1, 0.1, 0.56, C.dark, 0, 0.14, 0, { r: 0.03 });
  for (const x of [-0.75, -0.35, 0.72]) for (const z of [-0.32, 0.32]) k.cyl(0.17, 0.17, 0.12, C.dark, x, 0.11, z, { rx: Math.PI / 2 });
  return k;
}
export function cone() {
  const k = new Kit({ shade: 0 });
  k.box(0.26, 0.04, 0.26, C.orange, 0, 0, 0, { r: 0.015 });
  k.cyl(0.03, 0.1, 0.34, C.orange, 0, 0.03, 0);
  k.cyl(0.062, 0.078, 0.08, C.white, 0, 0.15, 0);
  return k.geometry();
}

/* The burger box: red lid, cream bottom. `crate` is what the farm sends. */
export function burgerBox() {
  const k = new Kit({ shade: 0 });
  k.box(0.31, 0.13, 0.31, C.cream, 0, 0, 0, { r: 0.045 });
  k.box(0.33, 0.12, 0.33, C.red, 0, 0.12, 0, { r: 0.05 });
  k.box(0.13, 0.02, 0.13, C.yellow, 0, 0.232, 0, { r: 0.008 });
  return k.geometry();
}
export function crate() {
  const k = new Kit({ shade: 0 });
  k.box(0.32, 0.17, 0.32, C.wood, 0, 0, 0, { r: 0.02 });
  for (const [x, z] of [[-0.075, -0.07], [0.08, -0.06], [-0.05, 0.08], [0.085, 0.075]]) k.add(new THREE.IcosahedronGeometry(0.08, 1), x > 0 ? C.lettuce : C.leaf2, { x, y: 0.185, z });
  return k.geometry();
}

export function treeRound(a = C.leaf, b = C.leaf2) {
  const k = new Kit({ shade: 0.3, shadeTo: 1.3 });
  k.cyl(0.07, 0.1, 0.5, C.woodDark, 0, 0, 0, { seg: 8 });
  k.add(new THREE.IcosahedronGeometry(0.46, 2), a, { y: 0.84 });
  k.add(new THREE.IcosahedronGeometry(0.32, 1), b, { x: 0.22, y: 1.12, z: 0.1 });
  k.add(new THREE.IcosahedronGeometry(0.28, 1), a, { x: -0.27, y: 0.98, z: 0.12 });
  return k.geometry();
}
export function treePine(a = C.leafDark, b = C.leaf, c = C.leaf2) {
  const k = new Kit({ shade: 0.3, shadeTo: 1.4 });
  k.cyl(0.07, 0.09, 0.34, C.woodDark, 0, 0, 0, { seg: 8 });
  k.cyl(0.05, 0.5, 0.66, a, 0, 0.28, 0, { seg: 14 });
  k.cyl(0.04, 0.4, 0.58, b, 0, 0.64, 0, { seg: 14 });
  k.cyl(0.01, 0.28, 0.5, c, 0, 0.98, 0, { seg: 14 });
  return k.geometry();
}
export function chicken() {
  const k = new Kit({ shade: 0 });
  k.ball(0.13, C.white, 0, 0.17, 0, { s: [1.15, 0.95, 0.9] });
  k.ball(0.075, C.white, 0.12, 0.31, 0);
  k.ball(0.032, C.red, 0.12, 0.395, 0);
  k.cyl(0.001, 0.028, 0.07, C.orange, 0.205, 0.265, 0, { rz: -Math.PI / 2, seg: 8 });
  k.ball(0.06, C.white, -0.15, 0.24, 0, { s: [0.8, 1.2, 0.6] });
  for (const z of [-0.05, 0.05]) k.cyl(0.012, 0.012, 0.09, C.orange, 0, 0, z, { seg: 6 });
  return k.geometry();
}
export function cloud(r) {
  const k = new Kit({ shade: 0 });
  for (let i = 0; i < 5; i++) k.add(new THREE.IcosahedronGeometry(0.55 + r() * 0.35, 3), C.white, { x: (i - 2) * 0.62, y: r() * 0.25 - Math.abs(i - 2) * 0.12, z: r() * 0.4, s: [1, 0.72, 0.9] });
  return k.geometry();
}
export function boat() {
  const k = new Kit({ shade: 0.1 });
  k.add(new THREE.SphereGeometry(0.6, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), C.orange, { y: 0.24, s: [1.25, 0.55, 0.6] });
  k.cyl(0.74, 0.74, 0.03, C.cream, 0, 0.23, 0, { s: [1, 1, 0.48] });
  k.cyl(0.03, 0.03, 1.5, C.wood, 0.05, 0.2, 0, { seg: 8 });
  const s = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(0.72, 0.05), new THREE.Vector2(0, 1.25)]);
  k.add(new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: false }), C.white, { x: 0.1, y: 0.42 });
  const j = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(-0.5, 0.05), new THREE.Vector2(0, 1.05)]);
  k.add(new THREE.ExtrudeGeometry(j, { depth: 0.02, bevelEnabled: false }), C.red, { x: 0, y: 0.42 });
  return k;
}

/* ---- The harbour ---- */
export function cheese() {
  const k = new Kit({ shade: 0 });
  k.cyl(0.17, 0.17, 0.15, C.yellow, 0, 0, 0, { seg: 22 });
  k.cyl(0.15, 0.15, 0.01, "#FFE08A", 0, 0.148, 0, { seg: 22 });
  for (const [x, z, r] of [[0.06, 0.05, 0.03], [-0.06, 0.03, 0.022], [0.01, -0.08, 0.026]]) k.cyl(r, r, 0.008, C.orange, x, 0.155, z, { seg: 10 });
  return k.geometry();
}
/* A cargo ship pointing to +x, with room for cheese in the middle. */
export function ship() {
  const k = new Kit({ shade: 0.12, shadeTo: 0.8 });
  const hull = (len, w) => {
    const s = new THREE.Shape(), a = len / 2, b = w / 2;
    s.moveTo(-a, -b); s.lineTo(a * 0.55, -b); s.quadraticCurveTo(a * 0.92, -b * 0.8, a, 0); s.quadraticCurveTo(a * 0.92, b * 0.8, a * 0.55, b); s.lineTo(-a, b); s.closePath();
    return s;
  };
  const deck = (len, w, h, y, color) => {
    const g = new THREE.ExtrudeGeometry(hull(len, w), { depth: h, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 });
    g.rotateX(-Math.PI / 2);
    k.add(g, color, { y });
  };
  deck(3.3, 1, 0.3, -0.16, C.redDark);
  deck(3.4, 1.08, 0.3, 0.16, C.blueDark);
  deck(3.44, 1.12, 0.05, 0.48, C.white);
  k.box(0.62, 0.62, 0.8, C.white, -1.25, 0.52, 0, { r: 0.06 });
  k.box(0.5, 0.2, 0.86, C.dark, -1.2, 0.84, 0, { r: 0.03 });
  k.box(0.4, 0.26, 0.62, C.white, -1.28, 1.12, 0, { r: 0.05 });
  k.cyl(0.11, 0.13, 0.42, C.red, -1.42, 1.3, 0, { seg: 14 });
  k.box(0.52, 0.32, 0.36, C.teal, 0.98, 0.52, 0.2, { r: 0.03 });
  k.box(0.52, 0.32, 0.36, C.orange, 0.98, 0.52, -0.2, { r: 0.03 });
  k.cyl(0.02, 0.02, 0.5, C.white, 1.45, 0.5, 0, { seg: 6 });
  return k.geometry();
}
export const DECK = (i) => [-0.62 + (i % 4) * 0.37, 0.53, i < 4 ? -0.2 : 0.2];
export function quay() {
  const k = new Kit({ shade: 0.2, shadeTo: 0.4 });
  k.box(3.9, 0.75, 2.5, C.concrete, 0, -0.68, 0, { r: 0.08 });
  k.box(3.9, 0.06, 0.16, C.yellow, 0, 0.06, -1.14, { r: 0.02 });
  for (const x of [-1.6, -0.5, 0.6, 1.6]) k.cyl(0.07, 0.09, 0.2, C.dark, x, 0.07, -1.02, { seg: 10 });
  return k;
}
export function crane() {
  const k = new Kit({ shade: 0.1 });
  for (const [x, z] of [[-0.45, -0.4], [0.45, -0.4], [-0.45, 0.4], [0.45, 0.4]]) k.box(0.11, 1.55, 0.11, C.red, x, 0, z, { r: 0.03 });
  k.box(1.1, 0.16, 1, C.redDark, 0, 1.5, 0, { r: 0.04 });
  k.box(0.18, 0.16, 3.1, C.red, 0, 1.68, -0.75, { r: 0.04 });
  k.box(0.46, 0.4, 0.46, C.cream, 0, 1.64, 0.45, { r: 0.06 });
  k.box(0.03, 0.75, 0.03, C.dark, 0, 0.96, -1.95, { r: 0.01 });
  k.box(0.3, 0.07, 0.3, C.yellow, 0, 0.9, -1.95, { r: 0.02 });
  return k;
}
export function buoy() {
  const k = new Kit({ shade: 0 });
  k.cyl(0.16, 0.24, 0.24, C.orange, 0, 0, 0, { seg: 14 });
  k.cyl(0.05, 0.13, 0.34, C.white, 0, 0.24, 0, { seg: 12 });
  k.ball(0.08, C.red, 0, 0.64, 0);
  return k.geometry();
}

/* ---- What the town adds level by level ---- */
export function room() { // a stockroom you can look into
  const k = new Kit({ shade: 0.12 });
  k.box(1.5, 0.08, 1.35, C.wood, 0, 0, 0, { r: 0.03 });
  k.box(1.5, 1, 0.1, C.teal, 0, 0.04, -0.63, { r: 0.03 });
  for (const x of [-0.7, 0.7]) k.box(0.1, 0.6, 1.3, C.teal, x, 0.04, 0, { r: 0.03 });
  k.box(1.6, 0.09, 0.62, C.tealDark, 0, 1.02, -0.42, { rx: 0.16, r: 0.03 });
  return k;
}
export function mast() {
  const k = new Kit({ shade: 0.05 });
  k.cyl(0.045, 0.065, 1.15, C.dark, 0, 0, 0, { seg: 10 });
  k.box(0.86, 0.56, 0.08, C.dark, 0, 1.1, 0, { r: 0.05 });
  k.cyl(0.015, 0.015, 0.3, C.dark, 0.3, 1.64, 0, { seg: 6 });
  k.ball(0.045, C.red, 0.3, 1.96, 0);
  return k;
}
/* What a mast's screen shows: a small rising chart, in plain bright shapes. */
export function screenFace() {
  const k = new Kit({ shade: 0 });
  k.box(0.76, 0.46, 0.02, "#7FE7F2", 0, 1.15, 0.045, { r: 0.008, flat: true });
  for (let i = 0; i < 4; i++) k.box(0.11, 0.1 + i * 0.075, 0.02, "#0B4F63", -0.24 + i * 0.16, 1.2, 0.057, { r: 0.008, flat: true });
  return k;
}
export function flag(color) {
  const k = new Kit({ shade: 0 });
  k.cyl(0.03, 0.03, 1.5, C.white, 0, 0, 0, { seg: 8 });
  k.box(0.82, 0.5, 0.04, color, 0.44, 0.96, 0, { r: 0.015 });
  k.ball(0.055, C.yellow, 0, 1.53, 0);
  return k;
}
export function vault() { // the place where the saved copy is kept
  const k = new Kit({ shade: 0.2, shadeTo: 0.6 });
  k.add(new THREE.SphereGeometry(0.98, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), C.grass2, { s: [1.05, 0.86, 0.95] });
  k.box(1.16, 0.86, 0.5, C.concrete, 0, 0, 0.66, { r: 0.06 });
  k.box(0.72, 0.66, 0.1, C.dark, 0, 0, 0.9, { r: 0.05 });
  k.cyl(0.14, 0.14, 0.06, C.yellow, 0, 0.32, 0.95, { rx: Math.PI / 2, seg: 18 });
  return k;
}
export function bin() {
  const k = new Kit({ shade: 0.1 });
  k.cyl(0.26, 0.21, 0.5, C.leafDark, 0, 0, 0, { seg: 16 });
  k.cyl(0.29, 0.29, 0.08, C.leaf, 0, 0.5, 0, { seg: 16 });
  k.ball(0.05, C.dark, 0, 0.61, 0);
  return k.geometry();
}
export function pin() {
  const k = new Kit({ shade: 0 });
  k.cyl(0.24, 0.02, 0.6, C.orange, 0, 0, 0, { seg: 20 });
  k.ball(0.32, C.orange, 0, 0.8, 0);
  k.ball(0.15, C.white, 0, 0.86, 0.22);
  return k;
}
export function bolt() {
  const s = new THREE.Shape([[0, 0], [0.42, 1.5], [0.12, 1.42], [0.75, 3.6], [0.35, 3.5], [1.1, 6], [0.2, 3], [0.5, 3.05], [-0.25, 1.05], [0.05, 1.12]].map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: false });
}
