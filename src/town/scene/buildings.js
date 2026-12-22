/* Chain Town: buildings, trees and vehicles that belong to one kind of world. Same rules as models.js:
   local origin in the middle of the ground floor, the front faces +z. A source is about as big as the
   farm (2.5 x 2, something tall on its right), a maker about 3.9 x 2.1. */
import * as THREE from "three";
import { Kit, C } from "./kit.js";

/* ---- Sources ---- */
export function hacienda() { // orchard: white house, clay roof, ladder and baskets
  const k = new Kit();
  k.box(2.4, 1.2, 1.9, "#FFF3DF", 0, 0, 0);
  k.gable(2.7, 0.75, 2.2, "#C8643A", 0, 1.18, 0);
  for (const y of [0.14, 0.34, 0.54]) for (const f of [-1, 1]) k.box(0.05, 0.05, 2.24, "#A94E2A", f * (1.28 - y * 1.75), 1.2 + y * 0.98, 0, { r: 0.02, rz: f * -0.5 });
  k.box(0.8, 0.86, 0.1, "#7A4F2C", 0, 0, 0.93, { r: 0.05 });
  for (const x of [-0.85, 0.85]) { k.box(0.4, 0.42, 0.06, C.glass, x, 0.45, 0.94, { r: 0.03, flat: true }); k.box(0.5, 0.07, 0.14, "#C8643A", x, 0.36, 0.98, { r: 0.02 }); }
  k.cyl(0.4, 0.4, 0.9, "#7A4F2C", 1.95, 0.7, -0.35, { seg: 20 }); // water tank on legs
  k.cyl(0.04, 0.46, 0.3, "#C8643A", 1.95, 1.58, -0.35, { seg: 20 });
  for (const [x, z] of [[1.7, -0.6], [2.2, -0.6], [1.7, -0.1], [2.2, -0.1]]) k.box(0.07, 0.75, 0.07, C.woodDark, x, 0, z, { r: 0.02 });
  for (const [x, z] of [[-1.65, 0.5], [-1.6, 0.05]]) { k.cyl(0.24, 0.18, 0.3, "#D9A566", x, 0, z, { seg: 16 }); k.ball(0.2, "#3E7A35", x, 0.3, z, { s: [1, 0.5, 1] }); }
  return k;
}
export function cellPlant({ main = "#4C6FD1", dark = "#33509F" } = {}) { // a clean white works with a big battery beside it
  const k = new Kit();
  k.box(2.6, 1.3, 2, C.white, 0, 0, 0, { r: 0.14 });
  k.box(2.64, 0.26, 2.04, main, 0, 0.92, 0, { r: 0.08 });
  k.box(1.5, 0.3, 1.2, C.concrete, -0.2, 1.3, -0.1, { r: 0.06 });
  for (const x of [-0.7, -0.2, 0.3]) k.cyl(0.13, 0.13, 0.1, C.dark, x, 1.6, -0.1, { seg: 16 });
  k.box(0.9, 0.8, 0.08, dark, 0.45, 0, 1, { r: 0.05 });
  for (const x of [-0.95, -0.5]) k.box(0.32, 0.4, 0.05, C.glass, x, 0.36, 1.0, { r: 0.03, flat: true });
  k.cyl(0.46, 0.46, 1.6, main, 1.95, 0, -0.3, { seg: 28 });
  k.cyl(0.48, 0.48, 0.34, C.dark, 1.95, 0, -0.3, { seg: 28 });
  k.cyl(0.48, 0.48, 0.1, C.yellow, 1.95, 1.3, -0.3, { seg: 28 });
  k.cyl(0.18, 0.18, 0.18, C.concrete, 1.95, 1.6, -0.3, { seg: 18 });
  return k;
}
export function smelter() { // dark hall with a glowing mouth and two chimneys
  const k = new Kit();
  k.box(2.6, 1.3, 2, "#8C6F5E", 0, 0, 0);
  k.gable(2.8, 0.6, 2.1, "#5F4A40", 0, 1.28, 0);
  k.box(0.6, 0.24, 1.9, "#4A3A33", 0, 1.76, 0, { r: 0.04 });
  k.box(0.94, 0.86, 0.08, "#4A3A33", -0.2, 0, 1.0, { r: 0.06 });
  k.box(0.7, 0.62, 0.1, "#FF9B3D", -0.2, 0.04, 1.01, { r: 0.05, flat: true });
  k.box(0.46, 0.34, 0.12, "#FFE08A", -0.2, 0.06, 1.02, { r: 0.05, flat: true });
  for (const [x, z, h] of [[1.75, -0.55, 2.7], [2.2, 0.0, 2.1]]) { k.cyl(0.2, 0.3, h, "#A98B78", x, 0, z, { seg: 20 }); k.cyl(0.23, 0.23, 0.16, "#4A3A33", x, h - 0.1, z, { seg: 20 }); }
  k.cyl(0.02, 0.62, 0.55, "#4B72CB", -1.75, 0, 0.3, { seg: 9 }); // heap of ore
  return k;
}
export function silos({ main = "#D9822B" } = {}) { // three tall silos and an office
  const k = new Kit();
  for (const x of [-0.9, 0, 0.9]) { k.cyl(0.44, 0.44, 1.9, C.cream, x, 0, -0.25, { seg: 24 }); k.cyl(0.05, 0.46, 0.34, main, x, 1.88, -0.25, { seg: 24 }); k.cyl(0.455, 0.455, 0.08, main, x, 1.2, -0.25, { seg: 24 }); }
  k.box(2.5, 0.6, 0.9, C.concrete, 0, 0, 0.45, { r: 0.05 });
  for (const x of [-0.8, 0, 0.8]) k.box(0.5, 0.4, 0.06, C.dark, x, 0, 0.9, { r: 0.03 });
  k.box(0.85, 0.95, 1, C.white, 1.9, 0, 0, { r: 0.06 });
  k.box(0.95, 0.12, 1.1, main, 1.9, 0.93, 0, { r: 0.04 });
  k.box(0.5, 0.3, 0.05, C.glass, 1.9, 0.45, 0.5, { r: 0.03, flat: true });
  return k;
}

/* ---- Makers ---- */
export function techHall({ main = "#4C6FD1", dark = "#22324A" } = {}) { // long, white, a band of windows, solar panels
  const k = new Kit();
  k.box(3.9, 1.45, 2.1, C.white, 0, 0, 0, { r: 0.16 });
  k.box(3.94, 0.4, 2.14, "#8FD5F2", 0, 0.75, 0, { r: 0.05 });
  for (let i = 0; i < 9; i++) k.box(0.04, 0.42, 2.16, C.white, -1.6 + i * 0.4, 0.74, 0, { r: 0.01 });
  k.box(3.96, 0.14, 2.16, main, 0, 0, 0, { r: 0.04 });
  for (const x of [-0.35, 0.55, 1.4]) k.box(0.74, 0.05, 1.2, dark, x, 1.52, 0.1, { rx: 0.22, r: 0.02 });
  k.box(1.05, 0.62, 0.1, dark, 0.8, 0, 1.03, { r: 0.05 });
  k.box(0.9, 0.5, 0.3, C.white, -1.5, 1.44, -0.5, { r: 0.06 });
  k.cyl(0.04, 0.04, 0.9, C.concrete, -1.5, 1.9, -0.5, { seg: 8 });
  k.ball(0.09, C.red, -1.5, 2.85, -0.5);
  return k;
}
export function chemPlant({ main = "#2FA0A8", dark = "#1D6F78" } = {}) { // round tanks, columns and pipes
  const k = new Kit();
  k.box(2, 1.2, 1.9, C.cream, 0.85, 0, 0, { r: 0.06 });
  k.box(2.1, 0.18, 2, main, 0.85, 1.18, 0, { r: 0.05 });
  k.box(1.05, 0.86, 0.08, dark, 0.95, 0, 0.94, { r: 0.04 });
  for (const y of [0.2, 0.42, 0.64]) k.box(0.95, 0.04, 0.1, main, 0.95, y, 0.95, { r: 0.02 });
  for (const [x, z, r, h] of [[-0.85, 0.4, 0.5, 0.95], [-1.65, -0.45, 0.32, 2.3], [-0.95, -0.6, 0.24, 2.75]]) {
    k.cyl(r, r, h, C.white, x, 0, z, { seg: 26 });
    k.add(new THREE.SphereGeometry(r, 22, 8, 0, Math.PI * 2, 0, Math.PI / 2), main, { x, y: h, z, s: [1, 0.5, 1] });
    k.cyl(r + 0.02, r + 0.02, 0.09, main, x, h * 0.45, z, { seg: 26 });
  }
  for (const [y, z] of [[0.7, 0.25], [1.0, 0.45]]) k.cyl(0.055, 0.055, 1.6, C.orange, -0.3, y - 0.8, z, { rz: Math.PI / 2, seg: 10 });
  k.cyl(0.055, 0.055, 0.9, C.orange, -1.3, 0.75, -0.52, { rz: Math.PI / 2, seg: 10 });
  k.box(0.7, 0.04, 0.7, C.concrete, -1.65, 1.5, -0.45, { r: 0.01 });
  return k;
}

/* ---- Trees ---- */
export function palm() {
  const k = new Kit({ shade: 0.2, shadeTo: 1.3 });
  k.cyl(0.05, 0.09, 1.15, "#A9794C", 0.05, 0, 0, { seg: 8, rz: -0.09 });
  for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283; k.add(new THREE.SphereGeometry(0.34, 8, 5), i % 2 ? "#4FA34F" : "#6CBB55", { x: 0.1 + Math.cos(a) * 0.27, y: 1.16, z: Math.sin(a) * 0.27, ry: -a, rz: -0.42, s: [1, 0.16, 0.34] }); }
  for (const a of [0.4, 2.5]) k.ball(0.055, "#8A5A34", 0.1 + Math.cos(a) * 0.09, 1.08, Math.sin(a) * 0.09);
  return k.geometry();
}
export function acacia() { // flat savanna tree
  const k = new Kit({ shade: 0.25, shadeTo: 1.1 });
  k.cyl(0.05, 0.08, 0.75, "#7A5536", 0, 0, 0, { seg: 7 });
  k.cyl(0.035, 0.045, 0.4, "#7A5536", 0.13, 0.55, 0, { seg: 6, rz: -0.6 });
  for (const [x, y, z, r] of [[0, 0.86, 0, 0.46], [0.3, 0.98, 0.08, 0.33], [-0.26, 0.95, -0.05, 0.3]]) k.add(new THREE.IcosahedronGeometry(r, 1), x ? "#A3AE4E" : "#8D9B42", { x, y, z, s: [1.1, 0.34, 1] });
  return k.geometry();
}
export function rock() {
  const k = new Kit({ shade: 0.3, shadeTo: 0.5 });
  for (const [x, z, r] of [[0, 0, 0.3], [0.28, 0.1, 0.19], [-0.2, 0.16, 0.14]]) k.add(new THREE.DodecahedronGeometry(r, 0), "#C2A587", { x, y: r * 0.45, z, ry: x * 9, s: [1.1, 0.8, 1] });
  return k.geometry();
}
export function hill(color = "#8CBF63", top = "#A9D27C") {
  const k = new Kit({ shade: 0.25, shadeTo: 2 });
  k.add(new THREE.SphereGeometry(2.2, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2), color, { s: [1.5, 0.75, 0.9] });
  k.add(new THREE.SphereGeometry(1.4, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), top, { x: 1.9, y: 0, s: [1.4, 0.8, 0.9] });
  return k;
}

/* ---- Railway ---- */
/* A locomotive with two tank wagons, pointing to +x; its middle is the origin. */
export function train({ main = "#D8583C", tank = "#F2F5F6" } = {}) {
  const k = new Kit({ shade: 0.12, shadeTo: 0.7 });
  k.box(1.5, 0.14, 0.66, C.dark, 1.75, 0.16, 0, { r: 0.04 });
  k.box(0.98, 0.5, 0.56, main, 1.95, 0.3, 0, { r: 0.09 });
  k.box(0.5, 0.78, 0.7, main, 1.25, 0.3, 0, { r: 0.07 });
  k.box(0.58, 0.08, 0.78, C.dark, 1.25, 1.06, 0, { r: 0.03 });
  k.box(0.52, 0.26, 0.6, C.glass, 1.25, 0.72, 0, { r: 0.03, flat: true });
  k.box(1.0, 0.09, 0.58, C.cream, 1.95, 0.46, 0, { r: 0.02 });
  for (const z of [-0.18, 0.18]) k.ball(0.07, "#FFF3B0", 2.45, 0.5, z, { flat: true });
  for (const x of [-0.05, -1.75]) {
    k.box(1.46, 0.1, 0.6, C.dark, x, 0.18, 0, { r: 0.03 });
    k.cyl(0.3, 0.3, 1.3, tank, x, -0.06, 0, { rz: Math.PI / 2, seg: 22 });
    for (const d of [-0.66, 0.66]) k.ball(0.3, tank, x + d, 0.59, 0, { s: [0.3, 1, 1] });
    for (const d of [-0.35, 0.35]) k.cyl(0.31, 0.31, 0.07, "#3E7FC0", x + d, 0.555, 0, { rz: Math.PI / 2, seg: 22 });
    k.cyl(0.1, 0.1, 0.12, C.dark, x, 0.85, 0, { seg: 12 });
  }
  for (const x of [-2.2, -1.3, -0.5, 0.4, 1.3, 1.75, 2.2]) for (const z of [-0.28, 0.28]) k.cyl(0.14, 0.14, 0.09, "#1E2A36", x, 0.09, z, { rx: Math.PI / 2, seg: 14 });
  return k.geometry();
}
export const HOT_WHEEL = [-1.3, 0.14, -0.33]; // where the hot wheel sits on the train
export function sensorPost() { // a gate over the track that measures the wheels
  const k = new Kit({ shade: 0.05 });
  for (const z of [-0.75, 0.75]) { k.box(0.16, 1.5, 0.16, C.white, 0, 0, z, { r: 0.04 }); k.box(0.3, 0.2, 0.3, C.concrete, 0, 0, z, { r: 0.04 }); k.box(0.2, 0.3, 0.12, "#22324A", 0, 0.14, z * 0.72, { r: 0.03 }); }
  k.box(0.22, 0.22, 1.76, C.yellow, 0, 1.42, 0, { r: 0.05 });
  return k;
}

/* ---- What the ways to play need ---- */
export function checkStation() { // belt with a scanner arch in the middle
  const k = new Kit({ shade: 0.12 });
  k.box(5.2, 0.05, 1.9, C.concrete, 0, 0, 0.05, { r: 0.02 });
  for (const x of [-2.1, -0.7, 0.7, 2.1]) for (const z of [-0.32, 0.32]) k.box(0.1, 0.36, 0.1, C.dark, x, 0, z, { r: 0.02 });
  k.box(4.7, 0.16, 0.86, "#B9C4CC", 0, 0.3, 0, { r: 0.05 });
  k.box(4.6, 0.03, 0.62, "#2B3A4A", 0, 0.45, 0, { r: 0.01, flat: true });
  for (const x of [-2.3, 2.3]) k.cyl(0.11, 0.11, 0.8, C.dark, x, -0.02, 0, { rx: Math.PI / 2, seg: 14 });
  for (const z of [-0.6, 0.6]) k.box(0.34, 1.35, 0.16, C.white, 0, 0, z, { r: 0.05 });
  k.box(0.5, 0.32, 1.44, C.white, 0, 1.25, 0, { r: 0.08 });
  k.box(0.4, 0.16, 1.46, "#2FA899", 0, 1.33, 0, { r: 0.04 });
  k.cyl(0.36, 0.3, 0.55, "#C7402B", 1.75, 0, 1.0, { seg: 20 }); // for the bad ones
  k.cyl(0.39, 0.39, 0.08, "#E8553F", 1.75, 0.53, 1.0, { seg: 20 });
  k.cyl(0.3, 0.3, 0.02, C.dark, 1.75, 0.6, 1.0, { seg: 20 });
  return k;
}
/* A small mine: a mound with a timbered mouth. The unsafe one has crooked beams and loose rock. */
export function mine(safe = true) {
  const k = new Kit({ shade: 0.25, shadeTo: 1 });
  for (const [x, z, r, sy] of [[0, -0.35, 0.95, 0.95], [-0.7, -0.3, 0.6, 0.8], [0.75, -0.35, 0.62, 0.85]]) k.add(new THREE.IcosahedronGeometry(r, 1), x ? "#C49A6C" : "#B38557", { x, y: 0.1, z, s: [1, sy, 0.8] });
  k.box(0.66, 0.66, 0.5, "#2A211C", 0, 0, 0.22, { r: 0.05, flat: true });
  const b = (w, h, x, y, rz = 0) => k.box(w, h, 0.16, safe ? "#A8713F" : "#80583A", x, y, 0.5, { r: 0.02, rz });
  if (safe) { b(0.12, 0.78, -0.38, 0); b(0.12, 0.78, 0.38, 0); b(1, 0.13, 0, 0.76); } else {
    b(0.12, 0.76, -0.4, 0, 0.16); b(0.12, 0.5, 0.42, 0, -0.32); b(0.98, 0.12, 0.02, 0.62, -0.3);
    for (const [x, z, r] of [[0.34, 0.78, 0.17], [0.05, 0.86, 0.12], [-0.28, 0.76, 0.14], [0.6, 0.95, 0.1]]) k.add(new THREE.DodecahedronGeometry(r, 0), "#9C7A58", { x, y: r * 0.6, z, ry: x * 8 });
  }
  for (const [x, z] of [[-0.95, 0.65], [-0.8, 0.85]]) k.add(new THREE.IcosahedronGeometry(0.14, 0), "#4B72CB", { x, y: 0.1, z });
  return k;
}
export function mineFence() { // what a safe mine has: fence, lamp and helmets on a rack
  const k = new Kit({ shade: 0 });
  for (const x of [-1.15, -0.72, 0.72, 1.15]) k.box(0.07, 0.46, 0.07, C.white, x, 0, 1.0, { r: 0.02 });
  for (const f of [-1, 1]) for (const y of [0.17, 0.33]) k.box(0.5, 0.05, 0.04, C.white, f * 0.93, y, 1.0, { r: 0.015 });
  k.cyl(0.03, 0.03, 0.95, C.dark, 0.62, 0, 0.72, { seg: 8 });
  k.ball(0.09, "#FFE27A", 0.62, 1.0, 0.72, { flat: true });
  k.box(0.5, 0.05, 0.12, C.wood, -0.95, 0.5, 0.6, { r: 0.01 });
  for (const x of [-1.1, -0.95, -0.8]) k.add(new THREE.SphereGeometry(0.075, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), C.yellow, { x, y: 0.55, z: 0.6 });
  return k;
}
export function barrier() { // closed: two barriers and a stop board
  const k = new Kit({ shade: 0 });
  for (const f of [-1, 1]) {
    for (const x of [f * 0.95 - 0.42, f * 0.95 + 0.42]) k.box(0.08, 0.5, 0.3, C.dark, x, 0, 0, { r: 0.02 });
    for (let i = 0; i < 6; i++) k.box(0.18, 0.2, 0.07, i % 2 ? C.white : "#D8432E", f * 0.95 - 0.45 + i * 0.18, 0.34, 0, { r: 0.01 });
  }
  k.cyl(0.04, 0.04, 1.1, C.dark, 0, 0, 0, { seg: 8 });
  k.cyl(0.36, 0.36, 0.06, "#D8432E", 0, 1.16, 0, { rx: Math.PI / 2, seg: 8 });
  k.box(0.44, 0.11, 0.09, C.white, 0, 1.135, 0.02, { r: 0.01 });
  return k;
}
