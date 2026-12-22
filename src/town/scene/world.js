/* Chain Town: the ground. Sea, island, roads, trees and the other things that never change.
   Where things stand comes from the map (layout.js), how they look from the world (worlds.js). */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { Kit, C, material, seeded, digital, digitise } from "./kit.js";
import { ISLAND, ROAD_W, onPath, nearestOn } from "./layout.js";
import * as M from "./models.js";
import { hill, sensorPost, checkStation } from "./buildings.js";

const flat = (shape, y) => { const g = new THREE.ShapeGeometry(shape, 24); g.rotateX(-Math.PI / 2); g.translate(0, y, 0); return g; };
function roundRect(x0, z0, x1, z1, r) {
  // ShapeGeometry is laid down with rotateX(-90°), which turns y into -z
  const s = new THREE.Shape(), a = -z1, b = -z0;
  s.moveTo(x0 + r, a); s.lineTo(x1 - r, a); s.absarc(x1 - r, a + r, r, -Math.PI / 2, 0);
  s.lineTo(x1, b - r); s.absarc(x1 - r, b - r, r, 0, Math.PI / 2);
  s.lineTo(x0 + r, b); s.absarc(x0 + r, b - r, r, Math.PI / 2, Math.PI);
  s.lineTo(x0, a + r); s.absarc(x0 + r, a + r, r, Math.PI, Math.PI * 1.5);
  return s;
}
function slab(grow, depth, top, bevel) {
  const { x0, z0, x1, z1, r } = ISLAND;
  const g = new THREE.ExtrudeGeometry(roundRect(x0 - grow, z0 - grow, x1 + grow, z1 + grow, r + grow), { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 5, curveSegments: 18 });
  g.rotateX(-Math.PI / 2);
  g.translate(0, top - depth - bevel, 0);
  return g;
}

/* A flat ribbon along a path. Its triangles run from start to end, so it can be "rolled out". */
export function ribbon(path, width, y, from = 0, to = path.len) {
  const pos = [], idx = [], along = [], n = Math.ceil((to - from) / 0.18);
  for (let i = 0; i <= n; i++) {
    const p = onPath(path, from + ((to - from) * i) / n);
    pos.push(p.x - (p.dz * width) / 2, y, p.z + (p.dx * width) / 2, p.x + (p.dz * width) / 2, y, p.z - (p.dx * width) / 2);
    along.push(i * 0.18, i * 0.18);
    if (i < n) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute("along", new THREE.Float32BufferAttribute(along, 1));
  g.setIndex(idx);
  // which side is up depends on the direction of travel: make sure it faces the sky
  const a = new THREE.Vector3().fromArray(pos, 0), b = new THREE.Vector3().fromArray(pos, 6), c = new THREE.Vector3().fromArray(pos, 3);
  if (b.sub(a).cross(c.sub(a)).y < 0) g.setIndex(idx.map((_, i) => idx[i - (i % 3) + [0, 2, 1][i % 3]]));
  return g;
}

function dashes(k, list) {
  for (const [[x0, z0], [x1, z1]] of list) {
    const len = Math.hypot(x1 - x0, z1 - z0), n = Math.floor(len / 0.75);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      k.add(new THREE.BoxGeometry(0.34, 0.012, 0.075), C.dash, { x: x0 + (x1 - x0) * t, y: 0.05, z: z0 + (z1 - z0) * t, ry: -Math.atan2(z1 - z0, x1 - x0), flat: true });
    }
  }
}

/* The sea: one plane whose shader draws depth, slow light bands and foam round the island (and the
   two banks of the canal, if there is one), and fades out at the edge into the page background. */
function sea(canal, BANKS, colors) {
  const bank = (b) => [new THREE.Vector4((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2, (b.x1 - b.x0) / 2, (b.z1 - b.z0) / 2), b.r];
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: {
      t: { value: 0 }, digi: digital, canal: { value: canal ? 1 : 0 },
      bank1: { value: bank(BANKS[0])[0] }, bank2: { value: bank(BANKS[1] || BANKS[0])[0] }, bankR: { value: new THREE.Vector2(BANKS[0].r, (BANKS[1] || BANKS[0]).r) },
      mid: { value: new THREE.Vector2((ISLAND.x0 + ISLAND.x1) / 2, (ISLAND.z0 + ISLAND.z1) / 2) },
      ext: { value: new THREE.Vector2((ISLAND.x1 - ISLAND.x0) / 2 + 0.75, (ISLAND.z1 - ISLAND.z0) / 2 + 0.75) },
      rad: { value: ISLAND.r + 0.75 },
      deep: { value: new THREE.Color(colors[0]) }, shallow: { value: new THREE.Color(colors[1]) }, foam: { value: new THREE.Color("#FFFFFF") },
    },
    vertexShader: "varying vec2 p; void main(){ vec4 w = modelMatrix * vec4(position,1.); p = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `
      varying vec2 p; uniform float t, rad, digi, canal; uniform vec2 mid, ext, bankR; uniform vec4 bank1, bank2; uniform vec3 deep, shallow, foam;
      float box(vec2 q, vec2 e, float r){ q = abs(q) - e + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
      float wob(vec2 q){ return sin(q.x*.9 + t*.7)*.5 + sin(q.y*1.1 - t*.6 + q.x*.4)*.5 + sin((q.x+q.y)*2.1 + t)*.25; }
      void main(){
        float d = box(p - mid, ext, rad);
        if (canal > .5) d = min(d, min(box(p - bank1.xy, bank1.zw, bankR.x), box(p - bank2.xy, bank2.zw, bankR.y)));
        float n = wob(p);
        vec3 c = mix(shallow, deep, smoothstep(0., 6.5, d + n*.35));
        float edge = smoothstep(.3, .12, abs(d - .12 - n*.09));
        float r2 = d - 1.35 - sin(t*.45)*.3 - n*.17;
        float ring = smoothstep(.13, .03, abs(r2)) * .5;
        float glint = smoothstep(.93, 1., sin(p.y*2.4 + sin(p.x*.8 + t*.5)*1.3 + t*.25)) * smoothstep(.25, 1., sin(p.x*1.3 + p.y*.7 - t*.35)) * .22 * smoothstep(12., 3., d);
        c = mix(c, foam, clamp(edge*.85 + ring + glint, 0., 1.));
        float fade = 1. - smoothstep(6., 19., d);
        vec2 g = abs(fract(p * .5) - .5);
        float line = smoothstep(.485, .5, max(g.x, g.y));
        c = mix(c, vec3(.006, .045, .09) + vec3(.02, .16, .2) * (line * .5 + edge * 1.6), digi);
        gl_FragColor = vec4(c, fade);
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(110, 90), mat);
  m.rotation.x = -Math.PI / 2;
  m.position.y = -0.62;
  m.renderOrder = -2;
  return m;
}

export function instanced(geo, mat, max, { cast = true, receive = true } = {}) {
  const m = new THREE.InstancedMesh(geo, mat, max);
  m.castShadow = cast; m.receiveShadow = receive; m.frustumCulled = false; m.count = 0;
  return m;
}

/* Builds the whole town. Everything a level can add is there from the start but hidden, sorted by
   its switch in sim.js: parts[key] = { drop: [[mesh, at]], roads: [meshes], show: [meshes] }. */
export function buildWorld({ map, world, goods }, { sea: canal = false, vault: withVault = false } = {}) {
  const { PATHS, SEA, BANKS, BANK_Y, DASHES, PLACES, SHOPS, ROOMS, MASTS, ROADS, ENDS, YARD, rail } = map, L = world.land;
  const group = new THREE.Group();
  const clay = material();
  const water = sea(canal, BANKS, world.water);
  group.add(water);
  const parts = Object.fromEntries(["source", "maker", "depot", "depot2", "source2", "room0", "room1", "room2", "shared", "route2", "codes", "sea", "backup", "tags", "check", "look", "sensor"].map((k) => [k, { drop: [], roads: [], show: [] }]));

  // island: sand, soil and grass in one mesh
  const land = new Kit({ shade: 0 });
  land.add(slab(0.75, 0.5, -0.36, 0.16), L.sand);
  land.add(slab(0, 0.3, 0, 0.12), L.grass);
  const r = seeded(7);
  for (let i = 0; i < 34; i++) { // soft patches of lighter and darker grass
    const x = ISLAND.x0 + 2 + r() * (ISLAND.x1 - ISLAND.x0 - 4), z = ISLAND.z0 + 2 + r() * (ISLAND.z1 - ISLAND.z0 - 4);
    land.add(new THREE.CircleGeometry(0.7 + r() * 1.3, 28), i % 2 ? L.grass2 : L.grass3, { x, y: 0.004 + i * 0.0002, z, rx: -Math.PI / 2, s: [1.4, 0.9, 1] });
  }
  if (world.field) land.add(flat(roundRect(-13.1, 1.6, -10.3, 5.6, 0.3), 0.02), L.soil); // crop field
  if (canal) for (const b of BANKS) {
    const g = new THREE.ExtrudeGeometry(roundRect(b.x0, b.z0, b.x1, b.z1, b.r), { depth: 0.5, bevelEnabled: true, bevelSize: 0.16, bevelThickness: 0.16, bevelSegments: 4, curveSegments: 14 });
    g.rotateX(-Math.PI / 2); g.translate(0, BANK_Y - 0.66, 0);
    land.add(g, rail ? L.grass : L.sand);
  }
  group.add(land.mesh(clay, { cast: false }));
  if (canal && rail) { // tracks on gravel, and hills behind them
    const line = new Kit({ shade: 0 }), z = SEA.canal.pts[0][1];
    line.box(74, 0.05, 1.25, "#CFC6B4", 3, -0.04, z, { r: 0.01 });
    for (let x = -33.6; x < 40; x += 0.62) line.box(0.2, 0.05, 1.0, C.woodDark, x, 0, z, { r: 0.01 });
    for (const d of [-0.3, 0.3]) line.box(74, 0.06, 0.07, "#8D97A3", 3, 0.04, z + d, { r: 0.01 });
    group.add(line.mesh(clay, { cast: false }));
    for (const [x, hz, s] of [[-14, -17.8, 0.9], [-4, -18.6, 1.15], [8.5, -18.2, 1], [19, -18.4, 1.25], [30, -18, 1]]) { const m = hill(L.grass2, L.grass3).mesh(clay); m.position.set(x, -0.1, hz); m.scale.setScalar(s); group.add(m); }
  }

  // roads: a pale kerb under a darker road, so crossings join up by themselves
  const road = digitise(new THREE.MeshStandardMaterial({ color: C.road, roughness: 0.95 })), curb = digitise(new THREE.MeshStandardMaterial({ color: C.curb, roughness: 0.95 }));
  const end = (x, z, w) => { const g = new THREE.CircleGeometry(w, 28).rotateX(-Math.PI / 2).translate(x, 0, z); g.deleteAttribute("uv"); return g; };
  /* Roads that belong together are one mesh (kerb) plus one (road). `ends` are round road ends. */
  const lay = (keys, ends, part) => {
    for (const [mat, w, y] of [[curb, ROAD_W + 0.3, 0.022], [road, ROAD_W, 0.036]]) {
      const strips = keys.map((k) => ribbon(PATHS[k], w, 0));
      strips.forEach((g) => g.deleteAttribute("along"));
      const m = new THREE.Mesh(mergeGeometries([...strips, ...ends.map(([x, z]) => end(x, z, w / 2))]), mat);
      m.position.y = y; m.receiveShadow = true; m.userData.n = m.geometry.index.count;
      group.add(m);
      part?.roads.push(m);
    }
  };
  for (const [part, keys] of Object.entries(ROADS)) lay(keys, ENDS[part], parts[part]);
  const join = new THREE.Mesh(new THREE.PlaneGeometry(3, ROAD_W).rotateX(-Math.PI / 2), road); // maker gate
  join.position.set(-5.45, 0.035, 0); join.receiveShadow = true;
  group.add(join);
  for (const [k, list] of Object.entries(DASHES)) {
    const kit = new Kit({ shade: 0 });
    dashes(kit, list);
    const m = kit.mesh(clay, { cast: false });
    group.add(m);
    if (k !== "main") parts[k].show.push(m);
  }

  // buildings. `drop` parts fall from the sky when they are built
  const put = (kit, { x, z }, o) => { const m = kit.mesh(clay, o); m.position.set(x, 0, z); group.add(m); return m; };
  const drop = (key, kit, at) => { const m = put(kit, at); parts[key].drop.push([m, at]); return m; };
  const source = drop("source", world.source(), PLACES.source);
  drop("maker", world.maker(), PLACES.maker);
  drop("depot", world.depot(), PLACES.depot);
  const hall = world.depot();
  hall.box(1.7, 0.1, 1.2, C.wood, 3.45, 0, -0.1, { r: 0.02 });
  drop("depot2", hall, PLACES.depot2);
  const other = (world.source2 || world.source)(), pile2 = YARD.source2;
  other.box(1.6, 0.1, 0.7, C.wood, 2.6, 0, pile2[1] - PLACES.source2.z + 0.17, { r: 0.02 });
  drop("source2", other, PLACES.source2);
  drop("check", checkStation(), PLACES.station);
  ROOMS.forEach((at, i) => drop(`room${i}`, M.room(), at));
  SHOPS.forEach((s) => put(world.shop(), s));
  const mill = { x: -7.6, z: -7 };
  if (world.mill) put(M.windmill(), mill);
  const blades = M.windmillBlades().mesh(clay);
  blades.position.set(mill.x, 1.95, mill.z + 0.42);
  blades.visible = !!world.mill;
  group.add(blades);
  const signs = SHOPS.map((s) => {
    const k = new Kit({ shade: 0 });
    goods.box.sign(k, 0, 0, 0, 0.92);
    const m = k.mesh(clay);
    m.position.set(s.x - 0.55, 1.36, s.z - 0.2);
    group.add(m);
    return m;
  });

  // harbour
  const pier = put(M.quay(), PLACES.quay), crane = put(M.crane(), { x: PLACES.quay.x - 1.25, z: PLACES.quay.z + 0.55 });
  parts.sea.show.push(pier, crane);
  // a line of buoys shows the way around
  const buoys = instanced(M.buoy(), clay, 18, { receive: false });
  const m4 = new THREE.Matrix4(), q0 = new THREE.Quaternion();
  for (let i = 0; i < 18; i++) { const p = onPath(SEA.around, 11.5 + i * 1.62); buoys.setMatrixAt(i, m4.makeTranslation(p.x - p.dz * 1.15, -0.72, p.z + p.dx * 1.15)); }
  buoys.count = 18;
  if (!rail) parts.route2.show.push(buoys);
  buoys.visible = !rail;
  group.add(buoys);

  const post = put(sensorPost(), map.SENSOR);
  parts.sensor.show.push(post);

  // masts with screens, flags, the vault
  const poles = new Kit({ shade: 0.05 }), faces = new Kit({ shade: 0 });
  for (const [x, z] of Object.values(MASTS)) for (const [to, from] of [[poles, M.mast()], [faces, M.screenFace()]]) from.parts.forEach((g) => { g.translate(x, 0, z); to.parts.push(g); });
  const glass = new THREE.MeshBasicMaterial({ vertexColors: true });
  const pole = poles.mesh(clay), screens = faces.mesh(glass, { cast: false, receive: false });
  parts.shared.show.push(pole, screens);
  group.add(pole, screens);
  for (const [f, color] of [[PLACES.source, C.blue], [PLACES.source2, C.orange]]) {
    const m = put(M.flag(color), { x: f.x, z: f.z });
    m.position.y = 2.25; m.userData.full = 1.15;
    parts.codes.show.push(m);
  }
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), new THREE.MeshBasicMaterial({ color: "#7E8A99" }));
  lamp.position.set(PLACES.vault.x, 0.99, PLACES.vault.z + 0.7);
  const bunker = put(M.vault(), PLACES.vault);
  bunker.visible = lamp.visible = withVault;
  group.add(lamp);

  // fences, lamps
  const bits = new Kit({ shade: 0 });
  const pen = [[-13.2, -5.4], [-9.4, -5.4], [-9.4, -7.7], [-13.2, -7.7], [-13.2, -5.4]];
  if (world.hens) for (let i = 0; i < pen.length - 1; i++) {
    const [a, b] = [pen[i], pen[i + 1]], len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(len / 0.7);
    for (let j = 0; j <= n; j++) bits.box(0.08, 0.42, 0.08, C.white, a[0] + ((b[0] - a[0]) * j) / n, 0, a[1] + ((b[1] - a[1]) * j) / n, { r: 0.02 });
    for (const y of [0.16, 0.3]) bits.add(new THREE.BoxGeometry(len, 0.05, 0.035), C.white, { x: (a[0] + b[0]) / 2, y, z: (a[1] + b[1]) / 2, ry: Math.atan2(b[1] - a[1], b[0] - a[0]) });
  }
  for (const [x, z, d] of [[-8.1, -1, 1], [6.9, -1.4, 1], [6.9, 1.4, 1], [9.1, -3.4, -1], [9.1, 2.3, -1]]) {
    bits.cyl(0.035, 0.05, 1.45, C.dark, x, 0, z, { seg: 8 });
    bits.box(0.36, 0.05, 0.07, C.dark, x + 0.14 * d, 1.42, z, { r: 0.02 });
    bits.ball(0.085, "#FFF0B5", x + 0.29 * d, 1.39, z);
  }
  // pallets where stock is piled up
  for (const [x, z, w, d] of [[YARD.source[0] + 0.55, YARD.source[1] + 0.2, 1.6, 0.9], [-2.6, -1.62, 0.95, 1.3], [5.75, PLACES.depot.z - 0.1, 1.7, 1.2]]) bits.box(w, 0.1, d, C.wood, x, 0, z, { r: 0.02 });
  group.add(bits.mesh(clay));

  const crops = instanced(new THREE.IcosahedronGeometry(0.15, 1), digitise(new THREE.MeshStandardMaterial({ roughness: 0.85 })), 60);
  const col = new THREE.Color();
  const F = world.field, big = F?.size || 1, cols = big > 1.2 ? 4 : 5, rows = big > 1.2 ? 6 : 8;
  if (F) for (let a = 0; a < cols; a++) for (let b = 0; b < rows; b++) {
    m4.compose(new THREE.Vector3(-12.75 + a * (2.2 / (cols - 1)), 0.1 * big * big, 1.95 + b * (3.29 / (rows - 1))), q0, new THREE.Vector3(big, big * (0.8 + r() * 0.4), big));
    crops.setMatrixAt(crops.count, m4);
    crops.setColorAt(crops.count++, col.set(a % 2 ? F.a : F.b));
  }
  group.add(crops);

  // trees: anywhere that is not a road, a building or a building plot
  const back = PLACES.source.z < 0 ? PLACES.source : PLACES.source2, front = back === PLACES.source ? PLACES.source2 : PLACES.source;
  const [upper, lower] = PLACES.depot.z < PLACES.depot2.z ? [PLACES.depot, PLACES.depot2] : [PLACES.depot2, PLACES.depot];
  const taken = [[back, 3.4, 2.2], [PLACES.maker, 3.3, 2.5], [upper, 4.8, 2], [lower, 4, 2.6], [front, 3.4, 2.4], [PLACES.vault, 1.6, 1.5], [{ x: -7.4, z: 1.7 }, 2.9, 1.2], ...SHOPS.map((s) => [{ x: s.x + 0.6, z: s.z }, 3.6, 1.9]), [{ x: -11.6, z: 3.6 }, 2.2, 2.6], [{ x: -11.3, z: -6.5 }, 2.6, 1.6], [mill, 1, 1.2], [{ x: -1.6, z: -9.4 }, 2.6, 1.4]];
  const roads = Object.values(PATHS);
  const free = (x, z) => roads.every((p) => nearestOn(p, x, z).d > 1.35) && taken.every(([c, w, d]) => Math.abs(x - c.x) > w || Math.abs(z - c.z) > d);
  const kinds = [instanced(world.trees[0](), clay, 60), instanced(world.trees[1](), clay, 60)];
  const spots = [];
  for (let i = 0; i < 900 && spots.length < 64; i++) {
    const x = ISLAND.x0 + 0.9 + r() * (ISLAND.x1 - ISLAND.x0 - 1.8), z = ISLAND.z0 + 0.9 + r() * (ISLAND.z1 - ISLAND.z0 - 1.8);
    const front = z > 5.4 ? 1.5 : 0.95; // thinner near the camera
    // also keep the spot behind it free, so a tree never hides a truck or a building
    if (!free(x, z) || !free(x, z - 1.5) || spots.some(([a, b]) => Math.hypot(a - x, b - z) < front)) continue;
    spots.push([x, z]);
    const k = kinds[r() < world.trees[2] ? 0 : 1], s = (z > 4 ? 0.62 : 0.8) + r() * 0.4;
    m4.compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * 6.28), new THREE.Vector3(s, s * (0.9 + r() * 0.25), s));
    k.setMatrixAt(k.count, m4);
    k.setColorAt(k.count++, col.setHSL(0.27, 0.2, 0.86 + r() * 0.14));
  }
  group.add(...kinds);

  // the glowing routes of the digital view
  const flow = { t: { value: 0 }, digi: digital };
  const routeMat = (color) => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { ...flow, tint: { value: new THREE.Color(color) } },
    vertexShader: "attribute float along; varying float s; void main(){ s = along; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }",
    fragmentShader: "varying float s; uniform float t, digi; uniform vec3 tint; void main(){ float w = fract(s*.42 - t*.9); gl_FragColor = vec4(tint*(.7+.9*smoothstep(.55,1.,w)), digi*(.3+.7*smoothstep(.55,1.,w))); }",
  });
  const good = routeMat("#3FE0D0"), stop = routeMat("#FF5A45");
  const routes = Object.fromEntries([...Object.entries(PATHS).filter(([k]) => !/^(yard|gate)/.test(k)), ["canal", SEA.canal], ["around", SEA.around]].map(([k, p]) => {
    const m = new THREE.Mesh(ribbon(p, 0.3, k === "canal" || k === "around" ? (rail ? 0.16 : -0.55) : 0.09), good);
    m.visible = false; m.renderOrder = 2;
    group.add(m);
    return [k, m];
  }));

  // things that drift
  const r3 = seeded(21);
  const clouds = Array.from({ length: 5 }, (_, i) => {
    const m = new THREE.Mesh(M.cloud(r3), new THREE.MeshStandardMaterial({ color: "#FFFFFF", emissive: "#DDEBF5", emissiveIntensity: 0.35, roughness: 1, transparent: true, opacity: 0.94 }));
    m.position.set(-20 + i * 9.5, 6.6 + r3() * 1.4, (canal ? -27 : -10.5) - r3() * 5);
    m.scale.setScalar(0.9 + r3() * 0.7);
    group.add(m);
    return m;
  });
  const sail = M.boat().mesh(clay, { receive: false });
  sail.visible = !canal; // with a harbour, real ships use the sea
  group.add(sail);

  Object.values(parts).forEach((p) => { [...p.roads, ...p.show].forEach((m) => { m.visible = false; }); p.drop.forEach(([m]) => { m.visible = false; }); });
  return { group, clay, water, blades, signs, clouds, sail, parts, crane, source, screens, taken, glass, lamp, routes, good, stop, flow };
}
