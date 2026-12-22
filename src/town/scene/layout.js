/* Chain Town: where everything stands. Plain numbers only (no three.js), because the simulation
   (how far does a truck drive?), the 3D scene and the flat drawing (where is it?) all read this.
   Ground coordinates are [x, z]: x runs from Source (left) to Sell (right), +z is toward the camera.

   LAYOUTS are ready-made maps; every map has the same keys, so everything else works with any of them:
     town    the burger town: source and main depot at the back, their second ones in front
     valley  the other way round, so the roads look different
     rail    like valley, but behind the town runs a railway instead of the sea */

export const ISLAND = { x0: -14, x1: 14.6, z0: -9.4, z1: 8, r: 3.2 };
export const ROAD_W = 1.55;
/* Where the three boxes lie on the test belt when one has to be chosen: beside the scanner, not in it. */
export const PICKS = [-1.75, -0.75, 1.4];
export const LANE = 0.39; // trucks drive on the right, this far from the middle of the road
export const DOCK = 1.8; // how far a loading bay lies back from the road
export const BAYS = [1, 2.3, 3.6]; // one loading bay per shop, same x at both depots
const RING_X = 8, ROWS = [-2.6, 3.4]; // the two streets a depot can stand on
const SHOP_Z = [-5.6, -0.2, 5.4]; // each shop's road; the shop itself stands behind it

/* A road line through `pts` with rounded corners, sampled so any distance along it can be looked up. */
export function makePath(pts, r = 0.85) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const [a, v, b] = [pts[i - 1], pts[i], pts[i + 1]];
    const la = Math.hypot(v[0] - a[0], v[1] - a[1]), lb = Math.hypot(b[0] - v[0], b[1] - v[1]);
    const p = [v[0] + ((a[0] - v[0]) / la) * r, v[1] + ((a[1] - v[1]) / la) * r];
    const q = [v[0] + ((b[0] - v[0]) / lb) * r, v[1] + ((b[1] - v[1]) / lb) * r];
    for (let k = 0; k <= 10; k++) {
      const t = k / 10, u = 1 - t;
      out.push([u * u * p[0] + 2 * u * t * v[0] + t * t * q[0], u * u * p[1] + 2 * u * t * v[1] + t * t * q[1]]);
    }
  }
  out.push(pts[pts.length - 1]);
  const at = [0];
  for (let i = 1; i < out.length; i++) at.push(at[i - 1] + Math.hypot(out[i][0] - out[i - 1][0], out[i][1] - out[i - 1][1]));
  return { pts: out, at, len: at[at.length - 1] };
}

/* Middle of the road at distance s, and the direction of travel for dir +1 (away) or -1 (back). */
export function onPath(path, s, dir = 1) {
  const { pts, at, len } = path;
  const d = Math.max(0, Math.min(len, s));
  let i = 1;
  while (i < at.length - 1 && at[i] < d) i++;
  const seg = at[i] - at[i - 1] || 1, k = (d - at[i - 1]) / seg;
  const [a, b] = [pts[i - 1], pts[i]];
  const dx = ((b[0] - a[0]) / seg) * dir, dz = ((b[1] - a[1]) / seg) * dir;
  return { x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k, dx, dz };
}

/* Where a truck really is: the same point, moved into the right-hand lane. */
export function inLane(path, s, dir) {
  const p = onPath(path, s, dir);
  return { x: p.x - p.dz * LANE, z: p.z + p.dx * LANE, dx: p.dx, dz: p.dz };
}

/* Distance along `path` where it comes closest to a point. */
export function nearestOn(path, x, z) {
  let best = 0, bd = Infinity;
  for (let s = 0; s <= path.len; s += 0.05) {
    const p = onPath(path, s), d = Math.hypot(p.x - x, p.z - z);
    if (d < bd) { bd = d; best = s; }
  }
  return { s: best, d: bd };
}

/* The two places where goods can come from, each with its road to the maker. `pile` is where its
   crates lie, seen from the building. */
const BACK = { at: { x: -10.8, z: -2.6 }, road: [[-10.4, 0], [-6.7, 0]], pile: 0.95, end: [-10.4, 0], dash: [[[-10.4, 0], [-6.9, 0]]] };
const FRONT = { at: { x: -8.4, z: 4.4 }, road: [[-8, 6.5], [-3.9, 6.5], [-3.9, 1.75]], gate: [[-3.9, 1.9], [-3.9, 0.3]], pile: 0.55, end: [-8, 6.5], dash: [[[-7.4, 6.5], [-4.8, 6.5]], [[-3.9, 5.6], [-3.9, 2.4]]] };

function makeLayout(id, { flip = false, rail = false } = {}) {
  const [first, second] = flip ? [FRONT, BACK] : [BACK, FRONT], [d1, d2] = flip ? [ROWS[1], ROWS[0]] : ROWS;
  const SHOPS = SHOP_Z.map((z) => ({ x: 11, z: z - 1.75, road: z }));
  const PLACES = {
    source: first.at, source2: second.at,
    maker: { x: -5.2, z: -2.5 },
    depot: { x: 2.3, z: d1 - 3.1 }, depot2: { x: 2.3, z: d2 - 3.1 },
    vault: { x: -5.1, z: -7.5 }, // where the saved copy is kept
    quay: { x: -1.6, z: -10.1 }, // or the goods station
    station: { x: 2.3, z: d2 - 1.7 }, // where boxes are checked, on the plot of the second depot
  };
  const toShop = (roadZ, i) => makePath([[BAYS[i], roadZ - DOCK], [BAYS[i], roadZ], [RING_X, roadZ], [RING_X, SHOP_Z[i]], [9.9, SHOP_Z[i]]]);
  const toDepot = (z) => makePath([[-4.2, 0], [-1.7, 0], [-1.7, z], [-0.5, z]]);
  const yard = (z) => makePath([[-0.6, z], [1.6, z]]); // road only: closes the gap between the arrivals and the bays
  const PATHS = {
    source: makePath(first.road), source2: makePath(second.road),
    toDepot: toDepot(d1), toDepot2: toDepot(d2), yard: yard(d1), yard2: yard(d2),
    shop0: toShop(d1, 0), shop1: toShop(d1, 1), shop2: toShop(d1, 2),
    shopB0: toShop(d2, 0), shopB1: toShop(d2, 1), shopB2: toShop(d2, 2),
    gate: makePath(FRONT.gate),
    harbour: makePath([[-0.7, -8.1], [-2.7, -8.1], [-2.7, -4.7]]),
  };
  const gateOf = (p) => (p === FRONT ? ["gate"] : []);
  const street = (z) => (z === 0 ? [] : [[4.6, z], [7, z]]);

  /* Behind the town. Sea: two sandy banks with the canal between them; ships come from the right,
     unload at the quay and leave to the left; with the second route they sail round the far bank.
     Railway: the same with trains, on a strip of land. Both routes start with the same straight
     piece, so a waiting ship can change route. */
  const LEAVE = [[-6.5, -12.4], [-9, -13.9], [-27, -13.9]];
  const behind = rail ? {
    BANKS: [{ x0: -34, x1: 40, z0: -19, z1: -8.4, r: 1.4 }], BANK_Y: -0.02,
    SEA: { canal: makePath([[31, -12.3], [-27, -12.3]]), around: makePath([[31, -12.3], [21.6, -12.3], [19.6, -14.3], [3.6, -14.3], [1.6, -12.3], [-27, -12.3]], 1.2) },
    STUCK: { x: 11.4, z: -12.3 }, RIDE: { y: 0.07, bob: 0, gap: 5.7, twist: 0 },
  } : {
    BANKS: [{ x0: 7, x1: 18, z0: -12.9, z1: -8.6, r: 1.2 }, { x0: 6.4, x1: 18, z0: -18, z1: -14.9, r: 1.3 }], BANK_Y: -0.31,
    SEA: { canal: makePath([[31, -13.9], [4.4, -13.9], [2.2, -12.4], ...LEAVE], 1.2), around: makePath([[31, -13.9], [20.4, -13.9], [19.8, -20], [4.4, -20], [2.2, -12.4], ...LEAVE], 1.2) },
    STUCK: { x: 12.4, z: -13.9 }, RIDE: { y: -0.5, bob: 0.035, gap: 4, twist: 0.62 },
  };
  const { SEA, STUCK } = behind, sensor = rail ? { x: 20, z: -12.3 } : { x: 18, z: -13.9 };

  const CRASH = { x: 5.7, z: d1 }, FLOCKS = [{ x: 5.7, z: d1 }, { x: 5.7, z: d2 }]; // where the main road can be blocked, where chickens can stop the traffic
  const near = (k, p) => nearestOn(PATHS[k], p.x, p.z).s, A = ["shop0", "shop1", "shop2"], B = ["shopB0", "shopB1", "shopB2"];
  const map = {
    id, rail, PLACES, SHOPS, PATHS, CRASH, FLOCKS, SENSOR: sensor, ...behind,
    ROOMS: SHOPS.map((s) => ({ x: s.x + 2.3, z: s.z - 0.1 })), // stockrooms stand next to their shop
    // masts with screens stand at every stop
    MASTS: { source: [first.at.x - 1.8, first.at.z - 1.3], maker: [-7.5, -1.9], depot: [-0.6, PLACES.depot.z + 1], shop0: [9.25, -7.5], shop1: [9.25, -2.1], shop2: [9.25, 3.5] },
    // where goods lie at the sources: the first crate of the pile
    YARD: { source: [first.at.x + 2.05, first.at.z + first.pile], source2: [second.at.x + 2.05, second.at.z + second.pile] },
    // small places behind the first source, for the games that look behind a supplier
    BEHIND: [{ x: -12, z: 3.5 }, { x: -9.1, z: 5.2 }, { x: -5.9, z: 4.4 }],
    // which roads are there from the start, and which come with a fix; `ends` are round road ends
    ROADS: { main: ["source", ...gateOf(first), "toDepot", "yard", ...A], depot2: ["toDepot2", "yard2", ...B], source2: ["source2", ...gateOf(second)], sea: ["harbour"] },
    ENDS: { main: [first.end, ...SHOPS.map((s) => [9.9, s.road])], depot2: [], source2: [second.end], sea: [[-0.7, -8.1], [-2.7, -4.7]] },
    // straight pieces that get a dashed middle line
    DASHES: { main: [...first.dash, [[-6.9, 0], [-3.1, 0]], street(d1), [[RING_X, -4.6], [RING_X, 4.4]]], depot2: [[[-1.7, 1.1], [-1.7, 2.4]], street(d2)], source2: second.dash, sea: [[[-2.7, -7.2], [-2.7, -5.2]]] },
    // distances the simulation needs
    AT: {
      crash: Object.fromEntries(A.map((k) => [k, near(k, CRASH)])),
      flock: Object.fromEntries([...A.map((k) => [k, [0, near(k, FLOCKS[0])]]), ...B.map((k) => [k, [1, near(k, FLOCKS[1])]])]),
      dock: { canal: nearestOn(SEA.canal, PLACES.quay.x, rail ? -12.3 : -12.4).s, around: nearestOn(SEA.around, PLACES.quay.x, rail ? -12.3 : -12.4).s },
      stuck: nearestOn(SEA.canal, STUCK.x, STUCK.z).s, sensor: nearestOn(SEA.canal, sensor.x, sensor.z).s,
    },
  };
  if (flip) { map.DASHES.main.push([[-1.7, 1.1], [-1.7, 2.4]]); map.DASHES.depot2.shift(); }
  return map;
}

export const LAYOUTS = { town: makeLayout("town"), valley: makeLayout("valley", { flip: true }), rail: makeLayout("rail", { flip: true, rail: true }) };
