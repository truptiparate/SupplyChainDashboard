/* Chain Town: where the camera can look and where labels stick, for a given map (see layout.js).
   Shared by the 3D town and the flat drawing. */
import { PICKS } from "./layout.js";

const top = (p, y, dz = 0) => [p.x, y, p.z + dz];
const near = (p, dx, y, dz, w, h) => ({ at: [p.x + dx, y, p.z + dz], w, h });

export function viewsOf(map) {
  const { PLACES: P, SHOPS, ROOMS, CRASH, FLOCKS, SENSOR, rail } = map, back = rail ? -11.4 : -13.6;
  /* Camera views: the point to look at and how much of the world must fit (width, height). */
  return {
    town: { at: [0.3, 0, -0.9], w: 33, h: 18.5 },
    west: { at: [-7.6, 0, 0.9], w: 16.5, h: 13.5 },
    north: { at: [1.2, 0, -5], w: 27, h: 12.5 },
    source: near(P.source, 0.4, 0.5, 0, 10, 7.5), source2: near(P.source2, 0.4, 0.5, 0, 10, 7.5),
    maker: near(P.maker, 0.4, 0.6, 0.8, 10, 7.5),
    depot: near(P.depot, 0.6, 0.4, 1.9, 11, 7.8),
    shops: { at: [8.9, 0.4, -1], w: 11.5, h: 14.4 },
    shop0: near(SHOPS[0], -0.6, 0.5, 0.65, 10, 6.4), room: near(ROOMS[0], -1.9, 0.5, 0.75, 8.5, 5.6),
    ill: near(SHOPS[1], -0.8, 0.5, 0.55, 8.5, 5.8),
    crash: near(CRASH, -0.5, 0.2, -0.2, 9.5, 7),
    flock: { at: [FLOCKS[0].x, 0, 0.3], w: 13, h: 10 },
    build: { at: [4.2, 0, P.depot2.z > P.depot.z ? 1.2 : -1.6], w: 20, h: 13.5 },
    quay: { at: [-1.4, 0, -9.9], w: 13, h: 8 },
    canal: { at: [13.8, 0, back], w: 22, h: 10 },
    sea: { at: [9, 0, rail ? -10.5 : -14.2], w: 34, h: 15.5 },
    station: near(P.station, 0, 0.5, 0.2, 6.6, 5.2),
    behind: { at: [-8.9, 0.2, 1.9], w: 14.5, h: 11.5 },
    sensor: { at: [SENSOR.x - 3.5, 0, SENSOR.z + 0.8], w: 17, h: 8.5 },
  };
}

/* Points that HTML labels stick to. */
export function anchorsOf(map) {
  const { PLACES: P, SHOPS: S, ROOMS, CRASH, STUCK, FLOCKS, MASTS, SENSOR, BEHIND } = map;
  return {
    source: top(P.source, 2.75), maker: top(P.maker, 2.5), depot: top(P.depot, 2.15), depot2: top(P.depot2, 2.15), source2: top(P.source2, 2.75), harbour: [P.quay.x + 0.6, 1.1, P.quay.z],
    shop0: [S[0].x + 0.5, 2.3, S[0].z], shop1: [S[1].x + 0.5, 2.3, S[1].z], shop2: [S[2].x + 0.5, 2.3, S[2].z],
    crash: [CRASH.x, 1.9, CRASH.z], stuck: [STUCK.x, 1.6, STUCK.z], flock: [FLOCKS[0].x, 1.5, FLOCKS[0].z], fire: top(P.source, 4.1), halt: top(P.source, 2.75), ill: [S[1].x - 1.72, 1.75, S[1].z + 0.42],
    screen0: [MASTS.shop0[0], 2.05, MASTS.shop0[1]], vault: top(P.vault, 1.5),
    // the middle of an empty plot, where a yellow button lies
    plotDepot2: top(P.depot2, 0, 1.9), plotSource2: top(P.source2, 0, 1.3), plotMaker: top(P.maker, 0, 1), plotDepot: top(P.depot, 0, 1.4),
    sourceRoad: [-8.6, 0, 0.2], signs: [S[2].x - 0.4, 1.6, S[2].z], plotRoom: [ROOMS[1].x, 0.2, ROOMS[1].z], sourceYard: [-11.7, 0.4, 3.6], plotShared: [4.3, 1.4, -5.4], shopYard: [12.7, 0, S[1].z + 1],
    makerGate: [-3.4, 0.4, -0.7], sourceFlag: top(P.source, 1.2, 1.2), source2Flag: top(P.source2, 1.2, 1.2), shop0Yard: [S[0].x + 0.6, 0.3, S[0].z + 1], depotYard: [3.4, 0.6, P.depot.z + 1], plotRoute2: [12, 0, -19.4],
    // games about one case
    plotStation: top(P.station, 0.2), shopDoor: [S[1].x - 0.4, 0.4, S[1].z + 1.2], behind: [-9, 0.6, 3.6], sourceDoor: top(P.source, 0.5, 1.2), sensor: [SENSOR.x, 0.2, SENSOR.z + 0.4], alarm: [SENSOR.x, 2.3, SENSOR.z], platform: [P.quay.x + 1.6, 0.3, P.quay.z - 0.4],
    ...Object.fromEntries(PICKS.map((x, i) => [`belt${i}`, [P.station.x + x, 1.2, P.station.z]])),
    ...Object.fromEntries(BEHIND.map((p, i) => [`behind${i}`, top(p, 1.1, 0.4)])),
  };
}
