/* Chain Town: how goods flow. No three.js, no DOM, no random numbers: the same start always gives
   the same result, so scripts/town-check.mjs can prove that every level really teaches its point.

   Farm → maker → depot → 3 shops, and (from the canal level on) part by ship → maker.
   A town is described by two sets of switches:
   (Names are neutral, because the same rules move burgers, avocados or batteries.)
     has    what is built: source, maker, depot, sea, and the fixes depot2, source2, rooms (how many
            shops have a stockroom), shared, route2, codes, tags, backup,
            check (boxes are tested before they leave), look (someone looks behind the supplier),
            sensor (finds a hot wheel on the railway);
     broke  what went wrong: road, halt (the source stops), late, bull, canal, bad (a bad box got through), blind, dark, hot (a train with a hot
            wheel), fog (nobody knows where the goods come from). "soon" means it
            happens as soon as the spot is free, so nothing is ever run over.
   Levels, finale and free play only flip these switches: build() / remove() and trouble() / mend().
   The numbers below are never shown to students; they only make the town feel right. */
import { LAYOUTS, BAYS, inLane, onPath } from "./scene/layout.js";

export const STEP = 1 / 60;
export const LOAD = 6;
export const CAP = { source: 12, source2: 12, makerIn: 12, maker: 12, depot: 16, depot2: 16, shop: 8, room: 8, queue: 3, harbour: 24, part: 12 };
/* How many extra boxes pile up at shop, depot, maker and source when everyone orders "a bit more". */
export const EXTRA = [2, 8, 20, 64];
const SPEED = 3.5;
const DWELL = 0.7; // seconds to load or unload
const GAP = 2.05; // room a truck needs in front of it
const FARM_EVERY = 0.4, PACK_EVERY = 0.5, BUY_EVERY = 3.4, RUSH_EVERY = 2, SERVE_EVERY = 1.4;
const SHIP_SPEED = 2.3, SHIP_EVERY = 10, SHIP_LOAD = 14, SHIP_WAIT = 9; // SHIP_WAIT: where ships wait for the canal
const LATE_FOR = 26; // in free play the chickens go home by themselves

export const START = { source: true, maker: true, depot: true, sea: false, depot2: false, source2: false, rooms: 0, shared: false, route2: false, codes: false, tags: false, backup: false, check: false, look: false, sensor: false };
const NO_TROUBLE = { road: null, halt: null, late: null, bull: null, canal: null, bad: null, blind: null, dark: null, hot: null, fog: null };

const truck = (id, kind, path, s, dir, load, shop = -1) => ({ id, kind, path, s, dir, load, shop, wait: 0, moving: false });

/* `map` says which roads there are (see layout.js). It is kept out of JSON, so two towns can be compared. */
export function newTown(has = {}, map = LAYOUTS.town) {
  const p = map.PATHS, h = { ...START, ...has }, full = h.source && h.maker && h.depot;
  const st = {
    t: 0, has: h, broke: { ...NO_TROUBLE }, free: false,
    source: h.source ? 8 : 0, source2: h.source2 ? 8 : 0, makerIn: full ? 6 : 0, maker: full ? 8 : 0, depot: full ? 14 : 0, depot2: h.depot2 ? 14 : 0,
    harbour: h.sea ? 12 : 0, part: h.sea ? (map.rail ? 12 : 8) : 0,
    shops: full ? [6, 5, 6] : [0, 0, 0],
    room: [0, 1, 2].map((i) => (h.rooms > i ? CAP.room : 0)),
    queue: full ? [1, 2, 1] : [2, 2, 2], // customers waiting per shop
    extra: [0, 0, 0, 0],
    flock: [false, false],
    lack: 0, still: 0, seen: 0, aroundIn: 0, lateT: 0, caught: 0, fogT: 0, lookT: 0, // for the levels: how long the maker lacked goods, trucks stood, ...
    trucks: [], ships: [], next: 0,
    clock: { source: 0, source2: 0, pack: 0, ship: 0, buy: [0.2, 0.9, 1.5], serve: [0, 0, 0], fill: [0, 0, 0] },
    events: [],
  };
  Object.defineProperty(st, "map", { value: map });
  const add = (...a) => st.trucks.push(truck(st.next++, ...a));
  if (h.source && h.maker) { add("source", "source", 0, 1, 0); add("source", "source", p.source.len * 0.6, 1, LOAD); }
  if (full) {
    add("maker", "toDepot", 0, 1, 0);
    add("maker", "toDepot", p.toDepot.len * 0.62, 1, LOAD);
    add("shop", "shop0", 6.2, 1, LOAD, 0);
    add("shop", "shop1", 5.5, -1, 0, 1);
    if (h.depot2) add("shop", "shopB2", 1.2, 1, LOAD, 2); else add("shop", "shop2", 1.2, 1, LOAD, 2);
  }
  if (h.source2) { add("source2", "source2", 0, 1, 0); add("source2", "source2", p.source2.len * 0.5, 1, LOAD); }
  if (h.sea) {
    add("part", "harbour", 0, 1, 0);
    ship(st, 6); ship(st, map.SEA.canal.len * 0.36); ship(st, map.AT.dock.canal + 13, 0);
  }
  return st;
}

/* ---- Trucks ---- */
const B_ROADS = ["shopB0", "shopB1", "shopB2"], A_ROADS = ["shop0", "shop1", "shop2"];
const poseOf = (st, tr) => inLane(st.map.PATHS[tr.path], tr.s, tr.dir);
const isB = (tr) => tr.path === "toDepot2" || tr.path.startsWith("shopB");
const blocked = (st) => st.broke.road === true;
/* What the screens say about shop 0 no longer fits the shelf, so nobody sends a truck. */
const blind = (st, i) => i === 0 && !!st.broke.blind && !st.has.tags;
const recall = (st) => st.broke.bad === true && !st.has.codes && !st.has.check; // all boxes look the same: everything has to go
export const lightsOut = (st) => st.broke.dark === true && !st.has.backup;
const homeRoad = (st, i) => (st.has.depot2 && (blocked(st) || i === 2) ? B_ROADS[i] : A_ROADS[i]);

/* Is b right in front of a, going the same way? */
function inFront(a, pa, b, pb, gap = GAP, width = 0.95) {
  if (pa.dx * pb.dx + pa.dz * pb.dz < 0.15) return false;
  const rx = pb.x - pa.x, rz = pb.z - pa.z;
  const ahead = rx * pa.dx + rz * pa.dz, side = Math.abs(rx * pa.dz - rz * pa.dx);
  return ahead > 0.01 && ahead < gap && side < width;
}

const FROM = { source: "source", source2: "source2", maker: "maker", part: "harbour" };
function loadUp(st, tr) {
  const from = FROM[tr.kind] || (isB(tr) ? "depot2" : "depot");
  if (st[from] < LOAD || (tr.kind === "source" && st.broke.halt)) return false;
  st[from] -= LOAD;
  tr.load = LOAD;
  return true;
}
function unload(st, tr) {
  if (!tr.load) return true;
  if (tr.kind === "shop") {
    const i = tr.shop, room = st.has.rooms > i ? CAP.room : 0;
    if (recall(st) || st.shops[i] + st.room[i] + tr.load > CAP.shop + room) return false;
    const shelf = Math.min(tr.load, CAP.shop - st.shops[i]);
    st.shops[i] += shelf;
    st.room[i] = Math.min(CAP.room, st.room[i] + tr.load - shelf);
    st.events.push({ type: "delivered", shop: i });
  } else {
    const to = tr.kind === "part" ? "part" : tr.kind !== "maker" ? "makerIn" : isB(tr) ? "depot2" : "depot";
    if (st[to] + tr.load > CAP[to]) return false;
    st[to] += tr.load;
  }
  tr.load = 0;
  return true;
}

function drive(st, tr, poses) {
  const { PATHS, AT } = st.map, path = PATHS[tr.path];
  const atEnd = tr.dir === 1 && tr.s >= path.len, atStart = tr.dir === 1 && tr.s <= 0;
  tr.moving = false;
  if (lightsOut(st)) return; // no screens, no orders: everyone waits
  if (tr.wait > 0) { tr.wait -= STEP; return; }

  if (atEnd) {
    if (tr.kind === "shop" && tr.load && blind(st, tr.shop)) { tr.dir = -1; tr.wait = DWELL; return; } // "full", says the screen
    if (!unload(st, tr)) {
      // the depot is full: with a second depot in town the driver turns round and tries that one
      if (tr.kind === "maker" && st.has.depot2) tr.dir = -1;
      return;
    }
    if (tr.kind === "shop") {
      const home = homeRoad(st, tr.shop);
      if (home.length === 5 && blocked(st)) return; // no way back
      tr.path = home;
      tr.s = PATHS[home].len;
    }
    tr.dir = -1;
    tr.wait = DWELL;
    return;
  }
  if (atStart) {
    if (tr.kind === "maker") tr.path = st.has.depot2 && (blocked(st) || st.depot2 <= st.depot) ? "toDepot2" : "toDepot";
    if (tr.kind === "shop" && (recall(st) || blind(st, tr.shop))) return;
    if (!tr.load) {
      if (!loadUp(st, tr)) return;
      tr.wait = DWELL;
      return;
    }
    if (tr.kind === "source" && st.broke.halt) { tr.load = 0; return; }
  }

  // pull out of the loading bay only when nobody is driving past
  if (tr.kind === "shop" && atStart) {
    const x = BAYS[tr.shop] + 0.3, z = poses[tr.id].z + 1.8;
    if (st.trucks.some((o) => o !== tr && o.kind === "shop" && !(o.s <= 0) && Math.hypot(poses[o.id].x - x, poses[o.id].z - z) < 2.4)) return;
  }

  let room = SPEED * STEP;
  const me = poses[tr.id];
  for (const o of st.trucks) {
    if (o === tr) continue;
    const po = poses[o.id];
    if (inFront(tr, me, o, po) && !(inFront(o, po, tr, me) && tr.id < o.id)) return;
    // someone is still loading where this truck wants to turn round
    const mates = o.path === tr.path || (tr.kind === "maker" && o.kind === "maker");
    if (tr.dir === -1 && mates && o.dir === 1 && o.s < 1.7 && tr.s > 1.9 && tr.s - room <= 2) return;
    // the same at the far end: let the one that has unloaded pull away first
    if (tr.dir === 1 && tr.kind !== "shop" && path.len > 5 && o.path === tr.path && o.dir === -1 && o.s > path.len - 1.7 && tr.s < path.len - 1.9 && tr.s + room >= path.len - 2) return;
  }
  const stops = [];
  if (blocked(st) && AT.crash[tr.path] != null) stops.push(AT.crash[tr.path]);
  if (AT.flock[tr.path] && st.flock[AT.flock[tr.path][0]]) stops.push(AT.flock[tr.path][1]);
  for (const b of stops) {
    if (tr.dir === 1 && tr.s < b) room = Math.min(room, b - 1.9 - tr.s);
    if (tr.dir === -1 && tr.s > b) room = Math.min(room, tr.s - b - 1.9);
  }
  if (room <= 0.0001) return;
  tr.s += room * tr.dir;
  tr.moving = true;
  if (tr.dir === -1 && tr.s <= 0) { tr.s = 0; tr.dir = 1; tr.wait = DWELL * 0.6; }
  else if (tr.s >= path.len) { tr.s = path.len; tr.wait = DWELL * 0.6; }
}

/* The right trucks for what is built. A truck that lost its road leaves, and a new one starts as
   soon as there is room for it. */
function fleet(st) {
  const h = st.has, { PATHS, AT } = st.map;
  st.trucks = st.trucks.filter((tr) => {
    if (tr.kind === "source") return h.source && h.maker;
    if (tr.kind === "source2") return h.source2;
    if (isB(tr) && !h.depot2) return false;
    // stuck on the wrong side of the crash while another depot is open
    if (tr.kind === "shop" && blocked(st) && h.depot2 && !isB(tr) && tr.s < AT.crash[tr.path]) return false;
    return true;
  });
  const add = (kind, path, shop = -1) => {
    for (const [s, dir] of kind === "shop" || kind === "source2" ? [[0, 1]] : [[0, 1], [PATHS[path].len, -1]]) {
      const p = inLane(PATHS[path], s, dir);
      if (st.trucks.some((o) => { const q = poseOf(st, o); return Math.hypot(q.x - p.x, q.z - p.z) < (kind === "shop" ? 1.1 : 2); })) continue;
      st.trucks.push(truck(st.next++, kind, path, s, dir, 0, shop));
      return;
    }
  };
  const count = (kind) => st.trucks.filter((tr) => tr.kind === kind).length;
  if (h.source && h.maker && count("source") < 2) add("source", "source");
  if (h.source2 && h.maker && count("source2") < 2) add("source2", "source2");
  if (h.maker && h.depot && count("maker") < 2) add("maker", h.depot2 && blocked(st) ? "toDepot2" : "toDepot");
  if (h.depot) for (let i = 0; i < 3; i++) if (!st.trucks.some((tr) => tr.kind === "shop" && tr.shop === i)) add("shop", homeRoad(st, i), i);
}

/* ---- Ships ---- */
function ship(st, s = 0, load = SHIP_LOAD) { st.ships.push({ id: st.next++, route: "canal", s, load, wait: 0, stuck: false, moving: false, hot: false }); }
function sail(st) {
  const shut = st.broke.canal === true, c = st.clock, { SEA, AT, RIDE } = st.map;
  if ((c.ship += STEP) >= (shut ? SHIP_EVERY * 0.35 : SHIP_EVERY) && st.ships.length < 7 && !st.ships.some((b) => b.s < RIDE.gap + 1)) { c.ship = 0; ship(st); }
  // the next train gets a hot wheel
  if (st.broke.hot === "soon") {
    const next = st.ships.filter((b) => b.s < AT.sensor - 3 && b.load).sort((a, b) => b.s - a.s)[0];
    if (next) { next.hot = true; st.broke.hot = true; }
  }
  const slow = st.broke.hot === true && !st.has.sensor && !st.broke.canal; // nothing happens yet, however slowly someone reads
  if (slow) { st.harbour = Math.max(st.harbour, LOAD); }
  const at = new Map(st.ships.map((b) => [b, onPath(SEA[b.route], b.s)]));
  for (const b of st.ships) {
    b.moving = false;
    if (b.s <= SHIP_WAIT + 0.01) b.route = shut && st.has.route2 ? "around" : "canal";
    if (b.stuck) { if (st.broke.canal) continue; b.stuck = false; }
    if (b.wait > 0) { if ((b.wait -= STEP) <= 0) b.s += 0.01; continue; }
    const dock = AT.dock[b.route];
    if (b.hot && st.has.sensor && b.s >= AT.sensor) { b.hot = false; b.wait = 3.4; st.caught = 1; st.events.push({ type: "caught" }); continue; }
    if (b.load && b.s >= dock) {
      st.harbour = Math.min(CAP.harbour, st.harbour + b.load);
      if (b.route === "around") st.aroundIn++;
      b.load = 0; b.wait = 2.6;
      continue;
    }
    if (st.ships.some((o) => o !== b && inFront(b, at.get(b), o, at.get(o), RIDE.gap, 1.3))) continue;
    let room = SHIP_SPEED * STEP;
    if (shut && b.route === "canal" && b.s < AT.stuck) room = Math.min(room, SHIP_WAIT - b.s);
    if (slow && b.hot) room = Math.min(room, (AT.stuck - 2.2 - b.s) * 0.5 * STEP);
    if (room <= 0.0001) continue;
    b.s += room; b.moving = true;
    if (st.broke.canal === "soon" && b.route === "canal" && b.s >= AT.stuck && b.s < AT.stuck + 0.1) {
      b.stuck = true; st.broke.canal = true;
      st.events.push({ type: "stuck" });
    }
  }
  st.ships = st.ships.filter((b) => b.s < SEA[b.route].len);
}

/* ---- Trouble that has to wait until the road is free ---- */
const nobodyNear = (st, roads, spot) => !st.trucks.some((tr) => {
  if (!roads.includes(tr.path) || tr.s <= 0) return false;
  const p = poseOf(st, tr);
  return Math.hypot(p.x - spot.x, p.z - spot.z) < 2.9;
});
function settle(st) {
  if (st.broke.road === "soon" && !st.flock[0] && nobodyNear(st, A_ROADS, st.map.CRASH)) {
    st.broke.road = true;
    // drivers on their way back turn round and wait at their shop
    for (const tr of st.trucks) if (st.map.AT.crash[tr.path] != null && tr.dir === -1 && tr.s > st.map.AT.crash[tr.path]) { tr.dir = 1; tr.load = 0; }
    st.events.push({ type: "crash" });
  }
  if (st.broke.late) {
    if (!st.flock[0] && (st.broke.road === true || nobodyNear(st, A_ROADS, st.map.FLOCKS[0]))) st.flock[0] = true;
    if (!st.flock[1] && (!st.has.depot2 || nobodyNear(st, B_ROADS, st.map.FLOCKS[1]))) st.flock[1] = true;
    if (st.flock[0] && st.flock[1]) st.broke.late = true;
    if (st.free && (st.lateT += STEP) > LATE_FOR) mend(st, "late");
  }
  // "a bit more" grows from stop to stop: each one starts when the one before it has finished
  const wave = st.broke.bull && !st.has.shared;
  for (let i = 0; i < 4; i++) {
    const on = wave && (i === 0 || (st.broke.bull === true && st.extra[i - 1] >= EXTRA[i - 1]));
    st.extra[i] = on ? Math.min(EXTRA[i], st.extra[i] + (EXTRA[i] / (1 + i * 0.7)) * STEP) : wave ? st.extra[i] : Math.max(0, st.extra[i] - (EXTRA[i] / 2.5) * STEP);
  }
}

export function step(st) {
  st.t += STEP;
  const c = st.clock, h = st.has;
  if (h.source && !st.broke.halt && (c.source += STEP) >= FARM_EVERY) { c.source = 0; if (st.source < CAP.source) st.source++; }
  if (h.source2 && (c.source2 += STEP) >= FARM_EVERY) { c.source2 = 0; if (st.source2 < CAP.source2) st.source2++; }
  if (h.maker && !lightsOut(st)) {
    const goods = st.makerIn > 0 && (!h.sea || st.part > 0);
    st.lack = goods ? 0 : st.lack + STEP;
    if ((c.pack += STEP) >= PACK_EVERY) {
      c.pack = 0;
      if (goods && st.maker < CAP.maker) { st.makerIn--; if (h.sea) st.part--; st.maker++; }
    }
  }
  // people buy a bit faster while deliveries have stopped, which also keeps the wait short
  const hurry = (blocked(st) && !h.depot2) || (st.broke.late && h.rooms < 3) || lightsOut(st) || (h.depot && st.lack > 1);
  for (let i = 0; i < 3; i++) {
    // in a level the last boxes of a stockroom are kept, so a slow reader sees the same as a quick one
    const saved = st.broke.late && !st.free && h.rooms > i && st.shops[i] + st.room[i] <= 6;
    if ((c.buy[i] += STEP) >= (hurry || blind(st, i) ? RUSH_EVERY : BUY_EVERY) && !saved) {
      c.buy[i] = 0;
      if (st.queue[i] < CAP.queue) { st.queue[i]++; st.events.push({ type: "join", shop: i }); }
    }
    c.serve[i] += STEP;
    if (st.queue[i] > 0 && st.shops[i] > 0 && c.serve[i] >= SERVE_EVERY) {
      c.serve[i] = 0;
      st.queue[i]--;
      st.shops[i]--;
      st.events.push({ type: "sold", shop: i });
    }
    // the stockroom fills the shelf
    if ((c.fill[i] += STEP) >= 0.3) { c.fill[i] = 0; if (st.shops[i] < 5 && st.room[i] > 0) { st.shops[i]++; st.room[i]--; } }
  }
  if (st.broke.fog) st.fogT += STEP;
  if (h.look) st.lookT += STEP;
  settle(st);
  fleet(st);
  if (h.sea) sail(st);
  const poses = {};
  for (const tr of st.trucks) poses[tr.id] = poseOf(st, tr);
  for (const tr of st.trucks) { drive(st, tr, poses); poses[tr.id] = poseOf(st, tr); }
  st.still = st.trucks.some((tr) => tr.moving) ? 0 : st.still + STEP;
}

/* ---- Switches: what a level or free play can do ---- */
export function trouble(st, key, how = true) {
  st.broke[key] = ["road", "late", "canal"].includes(key) ? st.broke[key] || "soon" : how;
  if (key === "halt") st.source = 0;
  if (key === "blind") lose(st);
  if (key === "bad" && how === true) pull(st);
  if (key === "late") st.lateT = 0;
}
export function mend(st, key) {
  st.broke[key] = null;
  if (key === "late") { st.flock = [false, false]; st.events.push({ type: "home" }); }
}
export function build(st, key, n = 3) {
  if (key === "rooms") { st.has.rooms = Math.max(n, st.has.rooms); st.room = st.room.map((r, i) => (i < st.has.rooms ? CAP.room : r)); return; }
  if (st.has[key]) return;
  st.has[key] = true;
  // a new building opens with its own stock
  if (key === "depot2") st.depot2 = CAP.depot2;
  if (key === "source") st.source = 8;
  if (key === "source2") st.source2 = CAP.source2;
  if (key === "tags" && st.broke.blind) st.shops[0] = Math.max(st.shops[0], 3); // the lost boxes turn up
  if ((key === "codes" || key === "check") && st.broke.bad === true) st.shops = [4, 4, 4]; // only the bad boxes stay away
  if (key === "sensor" && st.broke.hot) { // the line is repaired, and the next hot wheel is on its way
    st.broke.canal = null;
    st.ships.forEach((b) => { b.hot = false; });
    st.broke.hot = "soon";
  }
}
export function remove(st, key) {
  if (key === "rooms") { st.has.rooms = 0; st.room = [0, 0, 0]; return; }
  st.has[key] = false;
  if (key === "depot2" || key === "source2") st[key] = 0;
  if (key === "codes" && st.broke.bad === true) pull(st);
  if (key === "tags" && st.broke.blind) lose(st);
}
function lose(st) { if (!st.has.tags) { st.shops[0] = 0; st.room[0] = 0; } } // boxes got lost, the screens never noticed
function pull(st) {
  if (st.has.codes) st.shops = st.shops.map((n) => Math.max(0, n - 2));
  else { st.shops = [0, 0, 0]; st.room = [0, 0, 0]; }
}

/* ---- What a level waits for ---- */
export const HAPPENED = {
  sourceOpen: (st) => st.source >= CAP.source,
  roadBlocked: (st) => st.broke.road === true,
  late: (st) => st.broke.late === true,
  stuck: (st) => st.broke.canal === true,
  shopsEmpty: (st) => st.shops.every((n) => n === 0),
  /* Really recovered: enough on every shelf that no shop runs dry again a moment later. */
  shopsStocked: (st) => st.shops.every((n, i) => n >= 4 && st.queue[i] < 2),
  makerStops: (st) => st.lack > 2.5,
  makerWorks: (st) => st.lack === 0 && st.makerIn >= 3 && st.maker >= 4,
  onlyRoomOpen: (st) => st.shops[0] > 0 && st.shops[1] === 0 && st.shops[2] === 0,
  flooded: (st) => st.extra[3] >= EXTRA[3],
  calm: (st) => st.extra.every((n) => n < 1),
  shipsWait: (st) => st.ships.filter((b) => !b.moving && !b.stuck && b.s <= SHIP_WAIT + 0.01).length >= 2,
  shipRound: (st) => st.aroundIn > 0,
  hotTrain: (st) => st.ships.some((b) => b.hot && b.s > 9),
  caught: (st) => st.caught > 0 && st.lack === 0 && !st.ships.some((b) => b.wait > 0 && b.load),
  mixed: (st) => st.fogT > 4,
  looked: (st) => st.lookT > 2.5,
  shopForgotten: (st) => st.shops[0] === 0 && st.queue[0] >= CAP.queue,
  firstStocked: (st) => st.shops[0] >= 4 && st.queue[0] < 3,
  trucksStop: (st) => st.still > 2.5,
  trucksGo: (st) => st.still === 0 && st.shops.every((n) => n >= 3),
};
