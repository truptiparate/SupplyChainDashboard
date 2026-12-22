/* Chain Town: the things that travel through the chain. Every product is a small model about
   0.32 wide, standing on y = 0. A game picks three: raw (leaves the source), box (leaves the maker,
   is sold in the shops) and part (comes by ship or train).
     model(k)          the small one, on trucks and shelves
     sign(k,x,y,z,s)   the big one on the shop roofs (only for `box`)
     odd(k)            how a bad one looks, for the games where boxes are checked
     lid, base         its two main colours, for the answer pictures and the flat drawing
   No brand names or logos, ever. */
import * as THREE from "three";
import { Kit, C } from "./kit.js";
import { burgerSign, burgerBox, crate, cheese } from "./models.js";

const small = (fn) => () => { const k = new Kit({ shade: 0 }); fn(k); return k.geometry(); };
/* A wooden crate with something round in it. */
const crateOf = (a, b, r = 0.08, detail = 1, s = 1) => small((k) => {
  k.box(0.32, 0.17, 0.32, C.wood, 0, 0, 0, { r: 0.02 });
  for (const [x, z] of [[-0.075, -0.07], [0.08, -0.06], [-0.05, 0.08], [0.085, 0.075]]) k.add(new THREE.IcosahedronGeometry(r, detail), x > 0 ? a : b, { x, y: 0.185, z, s });
});
const phone = (k, x, y, z, s, lean, screen = "#58C7F0", body = C.dark) => {
  k.box(0.2 * s, 0.36 * s, 0.035 * s, body, x, y, z, { r: 0.02 * s, rx: lean, flat: true });
  k.box(0.17 * s, 0.3 * s, 0.01 * s, screen, x, y + 0.03 * s, z + 0.02 * s, { r: 0.004, rx: lean, flat: true });
};
const cell = (k, x, y, z, s, main = C.leaf, o = {}) => { // an upright battery
  k.cyl(0.16 * s, 0.16 * s, 0.4 * s, main, x, y, z, { seg: 22, flat: true, ...o });
  k.cyl(0.163 * s, 0.163 * s, 0.09 * s, C.dark, x, y, z, { seg: 22, flat: true });
  k.cyl(0.06 * s, 0.06 * s, 0.05 * s, C.concrete, x, y + 0.4 * s, z, { seg: 14, flat: true });
  const b = new THREE.Shape([[0.01, 0.12], [-0.06, 0], [-0.01, 0], [-0.03, -0.12], [0.06, 0.02], [0.01, 0.02]].map(([a, c]) => new THREE.Vector2(a * s, c * s)));
  for (const f of [1, -1]) k.add(new THREE.ExtrudeGeometry(b, { depth: 0.012 * s, bevelEnabled: false }), C.yellow, { x, y: y + 0.24 * s, z: z + 0.158 * s * f, flat: true });
};

export const GOODS = {
  burger: { model: burgerBox, sign: burgerSign, lid: C.red, base: C.cream },
  lettuce: { model: crate, lid: C.lettuce, base: C.wood },
  cheese: { model: cheese, lid: C.yellow, base: C.orange },

  avocado: { model: crateOf("#3E7A35", "#56973F", 0.085, 1, [0.9, 1.15, 0.9]), lid: "#3E7A35", base: C.wood },
  avocadoBox: {
    lid: "#6FA544", base: "#D9A566",
    model: small((k) => {
      k.box(0.33, 0.18, 0.33, "#D9A566", 0, 0, 0, { r: 0.02 });
      k.box(0.335, 0.07, 0.335, "#6FA544", 0, 0.05, 0, { r: 0.01 });
      k.add(new THREE.SphereGeometry(0.1, 14, 10), "#3E7A35", { y: 0.18, s: [1, 0.45, 1.25] });
      k.add(new THREE.SphereGeometry(0.085, 14, 10), "#DDE58A", { y: 0.2, s: [1, 0.4, 1.25] });
      k.ball(0.042, "#8A5A34", 0, 0.225, 0.02);
    }),
    sign(k, x, y, z, s) { // half an avocado, standing
      k.add(new THREE.SphereGeometry(0.5 * s, 26, 18), "#3E7A35", { x, y: y + 0.52 * s, z, s: [0.86, 1.1, 0.42], flat: true });
      k.add(new THREE.SphereGeometry(0.44 * s, 26, 18), "#C8DB6E", { x, y: y + 0.52 * s, z: z + 0.07 * s, s: [0.86, 1.1, 0.42], flat: true });
      k.add(new THREE.SphereGeometry(0.36 * s, 26, 18), "#EDF0A6", { x, y: y + 0.52 * s, z: z + 0.115 * s, s: [0.86, 1.1, 0.42], flat: true });
      k.ball(0.17 * s, "#8A5A34", x, y + 0.42 * s, z + 0.23 * s, { flat: true });
    },
  },

  battery: {
    lid: "#E9B93A", base: "#48535F",
    model: small((k) => { // two flat phone batteries on a tray
      k.box(0.33, 0.05, 0.33, "#B9C4CC", 0, 0, 0, { r: 0.015 });
      for (const x of [-0.08, 0.08]) { k.box(0.13, 0.14, 0.27, "#48535F", x, 0.05, 0, { r: 0.02 }); k.box(0.132, 0.05, 0.1, "#E9B93A", x, 0.145, -0.02, { r: 0.01 }); }
    }),
  },
  phoneBox: {
    lid: "#3B4C63", base: "#58C7F0",
    model: small((k) => { k.box(0.32, 0.17, 0.32, C.white, 0, 0, 0, { r: 0.03 }); k.box(0.33, 0.06, 0.33, "#3B4C63", 0, 0.16, 0, { r: 0.02 }); k.box(0.13, 0.012, 0.22, "#58C7F0", 0, 0.217, 0, { r: 0.004 }); }),
    sign(k, x, y, z, s) { phone(k, x, y, z, 2.9 * s, 0); for (let i = 0; i < 6; i++) k.box(0.12 * s, 0.12 * s, 0.03 * s, [C.yellow, C.red, C.leaf][i % 3], x + (i % 2 ? 0.12 : -0.12) * s, y + (0.25 + Math.floor(i / 2) * 0.23) * s, z + 0.075 * s, { r: 0.02, flat: true }); },
    odd: small((k) => { // the lid bulges and glows
      k.box(0.32, 0.17, 0.32, C.white, 0, 0, 0, { r: 0.03 });
      k.add(new THREE.SphereGeometry(0.17, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), "#E8452F", { y: 0.16, s: [1, 0.75, 1] });
      k.add(new THREE.SphereGeometry(0.1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), "#FFB23F", { y: 0.235, s: [1, 0.65, 1] });
    }),
  },

  cobalt: { model: crateOf("#3F66C2", "#5B7FD4", 0.085, 0), lid: "#4B72CB", base: C.wood },
  powerBox: {
    lid: "#4FAE62", base: "#2B3A4A",
    model: small((k) => { k.box(0.32, 0.12, 0.32, "#2B3A4A", 0, 0, 0, { r: 0.03 }); for (const [x, z] of [[-0.08, -0.08], [0.08, -0.08], [-0.08, 0.08], [0.08, 0.08]]) { k.cyl(0.066, 0.066, 0.15, "#4FAE62", x, 0.08, z, { seg: 14 }); k.cyl(0.028, 0.028, 0.03, C.concrete, x, 0.23, z, { seg: 10 }); } }),
    sign(k, x, y, z, s) { cell(k, x, y, z, 2.3 * s); },
  },

  sacks: { model: small((k) => { for (const [x, y, z, r] of [[-0.08, 0, 0, 0.1], [0.085, 0, 0.02, -0.1], [0, 0.115, 0, 1.5]]) k.box(0.16, 0.12, 0.29, y ? "#FFF6E4" : "#E9DFC8", x, y, z, { r: 0.05, ry: r }); }), lid: "#E9DFC8", base: "#C9B68F" },
  drum: { model: small((k) => { k.cyl(0.15, 0.15, 0.27, "#3E7FC0", 0, 0, 0, { seg: 20 }); for (const y of [0.05, 0.19]) k.cyl(0.157, 0.157, 0.03, "#2C639E", 0, y, 0, { seg: 20 }); k.cyl(0.13, 0.13, 0.012, C.white, 0, 0.268, 0, { seg: 20 }); }), lid: "#3E7FC0", base: "#2C639E" },
  pipes: {
    lid: "#EE9A3C", base: "#D77F22",
    model: small((k) => { for (const [x, y] of [[-0.1, 0.055], [0, 0.055], [0.1, 0.055], [-0.05, 0.145], [0.05, 0.145]]) { k.cyl(0.05, 0.05, 0.33, "#EE9A3C", x, y - 0.165, 0, { rx: Math.PI / 2, seg: 14 }); k.cyl(0.032, 0.032, 0.334, "#7A4427", x, y - 0.167, 0, { rx: Math.PI / 2, seg: 12 }); } k.box(0.31, 0.02, 0.05, C.dark, 0, 0.19, 0, { r: 0.008 }); }),
    sign(k, x, y, z, s) { // a pipe with a bend
      k.cyl(0.17 * s, 0.17 * s, 0.62 * s, "#EE9A3C", x - 0.2 * s, y, z, { seg: 20, flat: true });
      k.cyl(0.21 * s, 0.21 * s, 0.12 * s, "#D77F22", x - 0.2 * s, y + 0.02 * s, z, { seg: 20, flat: true });
      k.ball(0.18 * s, "#EE9A3C", x - 0.2 * s, y + 0.64 * s, z, { flat: true });
      k.cyl(0.17 * s, 0.17 * s, 0.5 * s, "#EE9A3C", x + 0.06 * s, y + 0.39 * s, z, { rz: Math.PI / 2, seg: 20, flat: true });
      k.cyl(0.21 * s, 0.21 * s, 0.12 * s, "#D77F22", x + 0.31 * s, y + 0.58 * s, z, { rz: Math.PI / 2, seg: 20, flat: true });
      k.cyl(0.12 * s, 0.12 * s, 0.01 * s, "#7A4427", x + 0.375 * s, y + 0.635 * s, z, { rz: Math.PI / 2, seg: 20, flat: true });
    },
  },
};
