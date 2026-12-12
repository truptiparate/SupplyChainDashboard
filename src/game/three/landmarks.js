/* Chain Reaction in 3D: a small landmark beside every tile, so the ring reads as a supply chain
   from Source to Sell. Each is a few primitives in the tile's colour plus the theme accents:
     Source = mine and ore · Make = factory with chimney · Move = containers and crane
     Sell = shop · Shock = warning pylon · Boost = beacon · HQ = tower
   They stand on the rim just outside their tile (never on it, so pieces and tile icons stay
   clear) and face the board's centre. Near-row landmarks are smaller so they don't hide the tiles.
   Geometries and materials are shared: 20 landmarks cost 7 kinds of material. */
import * as THREE from "three";
import { BOARD, spaceCell } from "../engine.js";
import { STAGE_STYLE } from "../deck.js";
import { spacePos, TILE, RIM } from "./board.js";

// geometries are shared within one scene (rebuilt with it, freed by GameScene.dispose)
let geoCache = null;
const geo = (key, make) => {
  if (!geoCache.has(key)) geoCache.set(key, make());
  return geoCache.get(key);
};

function part(g, key, make, mat, x, y, z, rot) {
  const m = new THREE.Mesh(geo(key, make), mat);
  m.position.set(x, y, z);
  if (rot) m.rotation.set(rot[0] || 0, rot[1] || 0, rot[2] || 0);
  g.add(m);
  return m;
}
const Box = (w, h, d) => () => new THREE.BoxGeometry(w, h, d);
const Cyl = (rt, rb, h, s = 14) => () => new THREE.CylinderGeometry(rt, rb, h, s);

const BUILD = {
  // Source: a mountain with a mine entrance and ore at its foot
  case0(g, m) {
    part(g, "mount", () => new THREE.ConeGeometry(0.3, 0.44, 5), m.body, 0, 0.22, -0.02);
    part(g, "mineDoor", Box(0.13, 0.13, 0.05), m.dark, 0, 0.065, 0.2);
    part(g, "mineBeam", Box(0.19, 0.035, 0.06), m.light, 0, 0.145, 0.21);
    [[0.2, 0.2], [0.26, 0.1], [-0.2, 0.19]].forEach(([x, z], i) =>
      part(g, "ore", () => new THREE.DodecahedronGeometry(0.05), m.glow, x, 0.045, z, [i, i * 2, 0]));
  },
  // Make: a factory hall with a saw-tooth roof and a chimney
  case1(g, m) {
    part(g, "hall", Box(0.42, 0.2, 0.3), m.light, 0, 0.1, 0);
    [-0.1, 0.1].forEach((x) => part(g, "saw", () => new THREE.CylinderGeometry(0.1, 0.1, 0.3, 3), m.body, x, 0.24, 0, [Math.PI / 2, Math.PI / 2, 0]));
    part(g, "chimney", Cyl(0.04, 0.05, 0.46), m.dark, -0.15, 0.23, -0.1);
    part(g, "chimTop", Cyl(0.05, 0.05, 0.04), m.body, -0.15, 0.47, -0.1);
    part(g, "factDoor", Box(0.09, 0.11, 0.01), m.dark, 0.08, 0.055, 0.151);
  },
  // Move: two stacked containers under a crane
  case2(g, m) {
    part(g, "cont", Box(0.3, 0.12, 0.14), m.body, -0.06, 0.06, 0.04);
    part(g, "cont", Box(0.3, 0.12, 0.14), m.light, -0.06, 0.18, 0.04);
    part(g, "cont2", Box(0.3, 0.12, 0.14), m.light, -0.06, 0.06, -0.12);
    part(g, "mast", Box(0.04, 0.54, 0.04), m.dark, 0.2, 0.27, -0.06);
    part(g, "jib", Box(0.4, 0.035, 0.04), m.dark, 0.06, 0.52, -0.06);
    part(g, "hookLine", Box(0.008, 0.16, 0.008), m.dark, -0.1, 0.43, -0.06);
    part(g, "hook", Box(0.05, 0.03, 0.05), m.body, -0.1, 0.35, -0.06);
  },
  // Sell: a shop with a striped awning
  case3(g, m) {
    part(g, "shop", Box(0.38, 0.22, 0.26), m.light, 0, 0.11, -0.02);
    part(g, "shopRoof", Box(0.42, 0.04, 0.3), m.dark, 0, 0.24, -0.02);
    part(g, "awning", Box(0.4, 0.02, 0.12), m.body, 0, 0.18, 0.15, [0.4, 0, 0]);
    part(g, "shopDoor", Box(0.08, 0.13, 0.01), m.dark, -0.08, 0.065, 0.111);
    part(g, "shopWin", Box(0.12, 0.07, 0.01), m.glow, 0.08, 0.09, 0.111);
  },
  // Shock: a warning pylon with a triangle sign
  shock(g, m) {
    part(g, "pylBase", Cyl(0.13, 0.15, 0.04), m.dark, 0, 0.02, 0);
    part(g, "pole", Cyl(0.025, 0.04, 0.46), m.light, 0, 0.25, 0);
    part(g, "sign", () => new THREE.CylinderGeometry(0.15, 0.15, 0.03, 3), m.glow, 0, 0.5, 0.03, [Math.PI / 2, 0, Math.PI]);
    part(g, "signMark", Box(0.025, 0.08, 0.01), m.dark, 0, 0.5, 0.05);
  },
  // Boost: a beacon with a glowing light and a halo
  boost(g, m) {
    part(g, "pylBase", Cyl(0.13, 0.15, 0.04), m.dark, 0, 0.02, 0);
    part(g, "beaconPole", Cyl(0.025, 0.035, 0.38), m.light, 0, 0.21, 0);
    part(g, "bulb", () => new THREE.SphereGeometry(0.08, 16, 12), m.glow, 0, 0.45, 0);
    part(g, "halo", () => new THREE.TorusGeometry(0.13, 0.012, 8, 32), m.body, 0, 0.45, 0, [Math.PI / 2, 0, 0]);
  },
  // HQ: a tower with a lit crown and an antenna
  hq(g, m) {
    part(g, "tower", Box(0.22, 0.62, 0.22), m.light, 0, 0.31, 0);
    part(g, "crown", Box(0.26, 0.06, 0.26), m.glow, 0, 0.64, 0);
    part(g, "antenna", Cyl(0.008, 0.008, 0.2, 6), m.dark, 0, 0.77, 0);
    [0.18, 0.32, 0.46].forEach((y) => part(g, "hqWin", Box(0.14, 0.03, 0.01), m.body, 0, y, 0.111));
  },
};

export function buildLandmarks(pal) {
  const classic = pal.theme === "classic";
  const group = new THREE.Group();
  geoCache = new Map();
  const mats = new Map();
  const matsFor = (key, hex) => {
    if (mats.has(key)) return mats.get(key);
    const c = new THREE.Color(hex);
    const m = {
      body: new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, emissive: c, emissiveIntensity: classic ? 0 : 0.12 }),
      glow: new THREE.MeshStandardMaterial({ color: c, roughness: 0.4, emissive: c, emissiveIntensity: classic ? 0.25 : 0.9 }),
      light: new THREE.MeshStandardMaterial({ color: c.clone().lerp(new THREE.Color(classic ? pal.paper : pal.ink), classic ? 0.7 : 0.62), roughness: 0.7 }),
      dark: new THREE.MeshStandardMaterial({ color: pal.navy, roughness: 0.7 }),
    };
    mats.set(key, m);
    return m;
  };
  BOARD.forEach((sp, i) => {
    const key = sp.kind === "case" ? `case${sp.stage}` : sp.kind;
    const hex = sp.kind === "case" ? STAGE_STYLE[sp.stage].hex : { hq: pal.signal, shock: pal.disruption, boost: pal.improvement }[sp.kind];
    const g = new THREE.Group();
    BUILD[key](g, matsFor(key, hex));
    // outward from the board centre: one side for edge tiles, the diagonal for corners
    const [r, c] = spaceCell(i);
    const ox = c === 1 ? -1 : c === 6 ? 1 : 0, oz = r === 1 ? -1 : r === 6 ? 1 : 0;
    const off = TILE / 2 + RIM / 2;
    g.position.copy(spacePos(i)).add(new THREE.Vector3(ox * off, 0, oz * off));
    g.rotation.y = Math.atan2(-ox, -oz); // local +z faces the board
    g.scale.setScalar(r === 6 ? 0.8 : 1.3);
    group.add(g);
  });
  geoCache = null;
  return group;
}
