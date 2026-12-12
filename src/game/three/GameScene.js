/* Chain Reaction in 3D: the WebGL scene behind #/play. Plain three.js, no React inside.
   GameView's <Board3D> creates one, calls sync() whenever the shown positions change, and
   dispose() when it unmounts (or the theme changes, which rebuilds the scene).

   Budget rules (see the fib-frontend skill):
   - render on demand: a frame is drawn only when something changed (a piece jumps, the camera
     moves, a texture finished loading). Idle = 0 frames. `frames` counts them for tests;
   - device pixel ratio capped at 2; no shadow maps (blob textures instead);
   - dispose() frees every geometry, material and texture and releases the WebGL context, so
     leaving and re-entering #/play never piles up contexts.

   A roll plays as one timeline (playMove): the die tumbles and settles on the engine's value, then
   the piece hops tile by tile (turning to face each tile), then onSettled tells GameView to open
   the card. The active piece bobs briefly when its turn starts, then everything is still. */
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { CSS3DRenderer } from "three/addons/renderers/CSS3DRenderer.js";
import { buildBoard, buildTurnRing, spacePos, TILE_H, BOARD_SIZE, HALF, TRAY, PITCH } from "./board.js";
import { buildLandmarks } from "./landmarks.js";
import { buildDocks, shardGeo, LINK_Y, DOCK_TOP } from "./docks.js";
import { buildPiece } from "./pieces.js";
import { buildDie, targetQuat, faceUp, DIE } from "./dice.js";
import { buildPiles, makeFlyCard, showFace, PILE_TOP, CARD_W, FACE_SIZE } from "./cards.js";
import { shockFx, boostFx, confettiFx } from "./fx.js";

const DEG = Math.PI / 180;
const TUMBLE_MS = 950;
const HOP_MS = 250;
const SLIDE_MS = 200;
const BOB_MS = 1800;
const PLATE_TOP = 0.064;
// where each player stands on a shared tile (2D board: one per corner)
const SLOT = [[-0.25, -0.24], [0.25, -0.24], [-0.25, 0.25], [0.25, 0.25]];
const easeInOut = (k) => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2);
const easeOut = (k) => 1 - (1 - k) ** 3;
const easeOutBack = (k) => 1 + 2.70158 * (k - 1) ** 3 + 1.70158 * (k - 1) ** 2;
const SNAP_MS = 420;
const SHATTER_MS = 850;
const DOME_MS = 320;
const DRAW_MS = 820;
const FOLLOW = 7 * DEG; // how far the camera turns toward the active piece
const FOLLOW_MS = 800;
const SPIN = 0.09; // backdrop turn speed, radians per second
const SPIN_FRAME = 32; // backdrop: at most ~30 frames a second

/* True when this browser can make a WebGL context (else GameView shows the 2D board). */
export function webglAvailable() {
  try {
    const cv = document.createElement("canvas");
    const gl = cv.getContext("webgl2") || cv.getContext("webgl");
    if (!gl) return false;
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch {
    return false;
  }
}

/* Theme colours, read from the CSS tokens on an element inside .fib-app (like NetworkView). */
export function readPalette(el) {
  const css = getComputedStyle(el);
  const tok = (n, d) => css.getPropertyValue(n).trim() || d;
  return {
    theme: el.closest("[data-theme]")?.getAttribute("data-theme") || "futuristic",
    signal: tok("--signal", "#4FD8FF"),
    disruption: tok("--disruption", "#FF5C7A"),
    improvement: tok("--improvement", "#14A5A0"),
    ink: tok("--ink", "#E8F1FF"),
    muted: tok("--muted", "#93A6C4"),
    navy: tok("--navy", "#04070F"),
    navy2: tok("--navy-2", "#0B1324"),
    surface: tok("--surface", "#0D1628"),
    surface2: tok("--surface-2", "#122039"),
    paper: tok("--paper", "#E8F1FF"),
    sand: tok("--sand", "#1E3456"),
    fontMono: tok("--font-mono", "monospace"),
    fontDisplay: tok("--font-display", "sans-serif"),
  };
}

export class GameScene {
  /* host: an empty element to fill; players: [{ name, color, mascot }]; reduced: no tweens.
     backdrop: a non-interactive scene behind the setup and debrief panels (it can spin slowly).
     onLost: the browser took the WebGL context away (GPU reset, too many contexts): the caller
     falls back (GameView shows the 2D board). */
  constructor(host, { palette, players, reduced = false, onView, onAnchor, onLost, backdrop = false }) {
    this.host = host;
    this.backdrop = backdrop;
    this.fxRuns = { shock: 0, boost: 0, confetti: 0 }; // for tests
    this.shakeOff = new THREE.Vector3();
    this.az = 0;
    this.spinning = false;
    this.lastFrame = 0;
    this.pal = palette;
    this.reduced = reduced;
    this.onView = onView;
    this.onAnchor = onAnchor;
    this.anchor = new THREE.Vector3(0, 0.1, 1.45); // near edge of the centre plate
    this.frames = 0;
    this.raf = 0;
    this.tweens = [];
    this.disposed = false;
    this.moving = false;
    this.positions = [];
    this.turn = -1;
    this.hops = []; // tiles visited by the last move (tests check the HQ wrap)

    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" }));
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    r.setClearColor(0x000000, 0);
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.domElement.className = "gm-gl";
    host.appendChild(r.domElement);
    this.onLostCtx = () => { this.disposed = true; onLost?.(); };
    r.domElement.addEventListener("webglcontextlost", this.onLostCtx);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);

    const classic = palette.theme === "classic";
    this.scene.add(new THREE.HemisphereLight(classic ? "#FFF8E8" : "#BFD8FF", classic ? "#8A7A5A" : "#0B1324", classic ? 1.6 : 1.3));
    const sun = new THREE.DirectionalLight("#FFFFFF", classic ? 1.6 : 1.4);
    sun.position.set(-4, 9, 6);
    this.scene.add(sun);

    const ready = () => this.requestRender();
    const { group } = buildBoard(palette, ready);
    this.scene.add(group, buildLandmarks(palette));
    const docks = buildDocks(palette, players, ready);
    this.scene.add(docks.group);
    this.docks = docks.docks;
    this.shard = shardGeo();

    this.scene.add(buildPiles(palette, ready));
    // the flying card is HTML placed in 3D (CSS3DRenderer), in a layer over the canvas
    this.css = new CSS3DRenderer();
    this.css.domElement.className = "gm-css3d";
    this.css.domElement.setAttribute("aria-hidden", "true");
    host.appendChild(this.css.domElement);
    this.cssScene = new THREE.Scene();
    this.fly = null;

    this.ring = buildTurnRing(palette);
    this.scene.add(this.ring);
    this.pieces = players.map((p) => {
      const g = buildPiece(palette, p.color, p.mascot, ready);
      this.scene.add(g);
      return { g, at: -1 };
    });

    // the die rests on the plate between the title and the turn panel
    const die = buildDie(palette);
    this.die = die.mesh;
    this.dieShadow = die.shadow;
    this.dieRest = new THREE.Vector3(0, PLATE_TOP + DIE / 2, -0.2);
    this.die.position.copy(this.dieRest);
    this.die.quaternion.copy(targetQuat(1, 0.25));
    this.dieShadow.position.set(this.dieRest.x, PLATE_TOP + 0.002, this.dieRest.z);
    this.scene.add(this.die, this.dieShadow);

    // camera: tilted three-quarter view, limited orbit, no pan
    const c = (this.controls = new OrbitControls(this.camera, r.domElement));
    c.enablePan = false;
    c.enableDamping = false;
    c.minAzimuthAngle = -35 * DEG;
    c.maxAzimuthAngle = 35 * DEG;
    c.minPolarAngle = 8 * DEG;
    c.maxPolarAngle = 66 * DEG;
    c.rotateSpeed = 0.6;
    c.zoomSpeed = 0.7;
    if (window.matchMedia?.("(pointer: coarse)").matches) {
      // one finger scrolls the page; two fingers turn and zoom the board
      c.touches = { ONE: null, TWO: THREE.TOUCH.DOLLY_ROTATE };
      r.domElement.style.touchAction = "pan-y";
    }
    if (backdrop) c.enabled = false;
    c.addEventListener("change", () => {
      if (!this.resetting) {
        this.moved = true;
        this.tweens = this.tweens.filter((t) => t.tag !== "follow"); // the player's camera wins
        this.onView?.(true);
      }
      this.requestRender();
    });

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.onVis = () => { if (!document.hidden) this.requestRender(); };
    document.addEventListener("visibilitychange", this.onVis);
    this.resize();
  }

  /* Size the canvas to the host and (until the player moves the camera) refit the view. */
  resize() {
    const w = this.host.clientWidth, h = this.host.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.css.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (!this.moved) this.resetView(false);
    this.requestRender();
  }

  /* The default view: three-quarter on wide screens, steeper (more top-down) on narrow ones,
     at the closest distance where the whole board, landmarks and docks fit (found by projecting
     the board's corners, so it works for any aspect ratio). */
  resetView(notify = true) {
    const aspect = this.camera.aspect || 1;
    const polar = (this.backdrop ? 40 : aspect < 0.9 ? 24 : aspect < 1.1 ? 30 : 42) * DEG;
    const target = new THREE.Vector3(0, 0, this.backdrop ? 0 : TRAY / 2);
    const corners = [];
    for (const x of [-HALF, HALF]) for (const y of [0, 0.8]) for (const z of [-HALF, HALF + TRAY]) corners.push(new THREE.Vector3(x, y, z));
    // it must fit at every angle the camera will take: the follow turn, or a full spin
    const angles = this.backdrop ? [0, 1, 2, 3, 4, 5, 6, 7].map((k) => k * 22.5 * DEG) : this.reduced ? [0] : [-FOLLOW, 0, FOLLOW];
    this.polar = polar;
    this.target = target;
    let lo = 2, hi = 80;
    for (let it = 0; it < 22; it++) {
      const d = (lo + hi) / 2;
      const fits = angles.every((a) => {
        this.place(d, a);
        return corners.every((c) => { const v = c.clone().project(this.camera); return Math.abs(v.x) <= 0.97 && Math.abs(v.y) <= 0.95; });
      });
      if (fits) hi = d; else lo = d;
    }
    // the backdrop comes closer, so the board reaches out past the panels in front of it
    const dist = this.backdrop ? hi * 0.62 : hi;
    this.dist = dist;
    this.az = 0;
    this.place(dist, 0);
    this.controls.target.copy(target);
    this.controls.minDistance = dist * 0.55;
    this.controls.maxDistance = dist * 1.35;
    this.resetting = true;
    this.controls.update();
    this.resetting = false;
    this.moved = false;
    if (notify) this.onView?.(false);
    this.requestRender();
  }

  /* Put the camera at distance d and azimuth a (0 = straight down the board's near side). */
  place(d, a) {
    const sp = Math.sin(this.polar) * d;
    this.camera.position.set(Math.sin(a) * sp, Math.cos(this.polar) * d, Math.cos(a) * sp).add(this.target);
    this.camera.lookAt(this.target);
    this.camera.updateMatrixWorld();
  }

  /* The camera turns a little toward where the action is (a tile index). Not after the player has
     moved the camera themselves, and never under reduced motion. */
  follow(pos) {
    if (this.reduced || this.moved || this.backdrop || this.dist == null) return;
    const x = spacePos(pos).x;
    const to = Math.max(-1, Math.min(1, x / (3 * PITCH))) * FOLLOW;
    const from = this.az;
    if (Math.abs(to - from) < 0.002) return;
    this.tween(FOLLOW_MS, (k) => { this.az = from + (to - from) * easeInOut(k); this.place(this.dist, this.az); }, null, "follow");
  }

  /* A short camera shake (the shock effect). Applied at render time, so it never moves the view. */
  shake(ms, amp) {
    if (this.reduced) return;
    this.tween(ms, (k) => {
      const a = amp * (1 - k);
      this.shakeOff.set(Math.sin(k * 61) * a, Math.sin(k * 47 + 1) * a * 0.6, Math.sin(k * 53 + 2) * a);
    }, () => this.shakeOff.set(0, 0, 0), "shake");
  }

  /* Backdrop only: turn the board slowly (about 30 frames a second) until spin(false). */
  spin(on) {
    this.spinning = on && !this.reduced;
    this.requestRender();
  }

  /* The big moments (fx.js); nothing under reduced motion. */
  shockFx(stage, hit) { if (!this.reduced) shockFx(this, stage, hit); }
  boostFx(who, stage) { if (!this.reduced) boostFx(this, who, stage); }
  confetti(colors) { if (!this.reduced) confettiFx(this, colors); }

  /* Where piece i stands on tile `pos`, given everyone's positions (shared tiles use corners). */
  standAt(i, pos, positions) {
    const shared = positions.filter((x) => x === pos).length > 1;
    const [dx, dz] = shared ? SLOT[i % 4] : [0, 0];
    return spacePos(pos).add(new THREE.Vector3(dx, TILE_H, dz));
  }

  /* Pieces shrink when they share a tile, so four on HQ don't become a jumble. */
  fit(i, pos, positions) {
    const n = positions.filter((x) => x === pos).length;
    this.pieces[i].g.scale.setScalar(n > 2 ? 1 : n > 1 ? 1.2 : 1.4);
  }

  /* Show the pieces at `positions` (space indexes), the ring under `turn` and the die's value.
     Ignored while a roll is playing (the timeline owns the pieces until it settles). */
  sync({ positions, turn, die, players }) {
    if (players) this.syncDocks(players, turn);
    if (this.moving) return;
    this.positions = positions.slice();
    positions.forEach((pos, i) => {
      const p = this.pieces[i];
      if (!p) return;
      const to = this.standAt(i, pos, positions);
      this.fit(i, pos, positions);
      if (p.at === -1 || this.reduced) p.g.position.copy(to);
      else if (!p.g.position.equals(to)) this.slide(p.g, to);
      p.at = pos;
    });
    if (die) this.die.quaternion.copy(targetQuat(die, 0.25));
    this.ring.visible = !!this.pieces[turn];
    if (this.pieces[turn]) {
      const at = spacePos(positions[turn]);
      this.ring.position.set(at.x, TILE_H + 0.01, at.z);
      if (turn !== this.turn && this.turn !== -1) { this.bob(turn); this.follow(positions[turn]); }
      this.turn = turn;
    }
    this.requestRender();
  }

  /* The docks follow the engine's links and shields. The first sync (or reduced motion) just
     sets them; after that a new link snaps in, a lost one shatters, a shield's dome grows or pops. */
  syncDocks(players, turn) {
    players.forEach((p, i) => {
      const d = this.docks[i];
      if (!d) return;
      const instant = !d.state || this.reduced;
      for (let k = 0; k < 4; k++) {
        const had = d.state?.links[k], has = !!p.links[k];
        if (instant) {
          d.links[k].visible = has;
          d.links[k].position.y = LINK_Y;
          d.links[k].scale.set(1, 1.35, 1);
        } else if (has && !had) this.snapIn(d.links[k]);
        else if (!has && had) this.shatter(d, k);
        const sHad = d.state?.shields[k], sHas = !!p.shields[k];
        if (instant) { d.domes[k].visible = sHas; d.domes[k].scale.setScalar(1); }
        else if (sHas && !sHad) this.dome(d.domes[k], true);
        else if (!sHas && sHad) this.dome(d.domes[k], false);
      }
      d.bars.forEach((b, k) => { b.visible = !!(p.links[k] && p.links[k + 1]); });
      d.state = { links: p.links.map(Boolean), shields: p.shields.map(Boolean) };
      d.edge.material.opacity = i === turn ? 1 : 0.4;
    });
    this.requestRender();
  }

  snapIn(link) {
    link.visible = true;
    this.tween(SNAP_MS, (k) => {
      const e = easeOutBack(k);
      link.position.y = LINK_Y + (1 - easeOut(k)) * 0.7;
      link.scale.set(0.4 + 0.6 * e, (0.4 + 0.6 * e) * 1.35, 0.4 + 0.6 * e);
    }, () => { link.position.y = LINK_Y; link.scale.set(1, 1.35, 1); }, link.uuid);
  }

  /* A broken link bursts into shards of its colour that fall and fade. */
  shatter(d, k) {
    const link = d.links[k];
    link.visible = false;
    const mat = link.material.clone();
    mat.transparent = true;
    const shards = Array.from({ length: 14 }, () => {
      const m = new THREE.Mesh(this.shard, mat);
      m.position.copy(link.position);
      const a = Math.random() * Math.PI * 2;
      m.userData.v = new THREE.Vector3(Math.cos(a) * (0.4 + Math.random() * 0.5), 0.6 + Math.random() * 0.8, Math.sin(a) * (0.4 + Math.random() * 0.5));
      m.userData.r = new THREE.Vector3(Math.random() * 9, Math.random() * 9, 0);
      d.g.add(m);
      return m;
    });
    const p0 = link.position.clone();
    this.tween(SHATTER_MS, (k2) => {
      const t = k2 * (SHATTER_MS / 1000);
      shards.forEach((m) => {
        const v = m.userData.v;
        m.position.set(p0.x + v.x * t, Math.max(DOCK_TOP + 0.02, p0.y + v.y * t - 2.4 * t * t), p0.z + v.z * t);
        m.rotation.set(m.userData.r.x * t, m.userData.r.y * t, 0);
      });
      mat.opacity = 1 - k2 * k2;
    }, () => {
      shards.forEach((m) => d.g.remove(m));
      mat.dispose();
    });
  }

  dome(dome, up) {
    dome.visible = true;
    this.tween(DOME_MS, (k) => dome.scale.setScalar(up ? Math.max(0.01, easeOutBack(k)) : Math.max(0.01, 1 + 0.25 * Math.sin(Math.PI * k) - k)),
      () => { dome.visible = up; dome.scale.setScalar(1); }, dome.uuid);
  }

  /* What the docks show (tests compare it with the engine's links and shields). */
  dockState() {
    return this.docks.map((d) => ({
      links: d.links.map((l) => l.visible),
      shields: d.domes.map((x) => x.visible),
      bars: d.bars.map((b) => b.visible),
    }));
  }

  /* Run one tween: update(k) for k 0→1 over `dur` ms, then done(). Tweens run in parallel;
     a timeline chains them through done. `tag` lets a new tween replace an older one. */
  tween(dur, update, done, tag) {
    if (tag) this.tweens = this.tweens.filter((t) => t.tag !== tag);
    this.tweens.push({ t0: null, dur, update, done, tag });
    this.requestRender();
  }

  slide(obj, to) {
    const from = obj.position.clone();
    this.tween(SLIDE_MS, (k) => obj.position.lerpVectors(from, to, easeInOut(k)), null, obj.uuid);
  }

  /* The active piece bobs twice when its turn starts: a cue, then the scene goes idle again. */
  bob(i) {
    if (this.reduced) return;
    const g = this.pieces[i].g, base = this.pieces[i].g.position.y;
    this.tween(BOB_MS, (k) => { g.position.y = base + Math.abs(Math.sin(k * Math.PI * 2)) * 0.12 * (1 - k * 0.5); },
      () => { g.position.y = base; }, `bob${i}`);
  }

  /* One roll: tumble the die onto `die`, hop the piece `die` tiles from `from`, then onSettled().
     The engine has already decided everything; this only shows it. */
  playMove({ who, from, die }, onSettled) {
    const p = this.pieces[who];
    const n = this.pieces.length;
    const final = this.positions.slice(0, n);
    final[who] = (from + die) % BOARD_SIZE;
    this.tweens = this.tweens.filter((t) => !String(t.tag).startsWith("bob"));
    this.pieces.forEach((q) => { if (q.at >= 0) q.g.position.y = TILE_H; }); // stop any bob mid-air
    this.hops = [];
    if (this.reduced || !p) {
      this.die.quaternion.copy(targetQuat(die, 0.25));
      this.sync({ positions: final, turn: who });
      requestAnimationFrame(() => onSettled?.());
      return;
    }
    this.moving = true;

    // 1. the die: thrown in from the near-left corner, bouncing to rest, spinning into the value
    const start = new THREE.Vector3(-1.7, 1.8, 1.9);
    const yaw = (Math.random() - 0.5) * 0.9;
    const qEnd = targetQuat(die, yaw);
    const axis = new THREE.Vector3(Math.random() - 0.5, 1, Math.random() - 0.5).normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), 1.2);
    const spin = new THREE.Quaternion();
    const tumble = (k) => {
      const e = easeOut(k);
      this.die.position.lerpVectors(start, this.dieRest, e);
      this.die.position.y = this.dieRest.y + (1 - k) ** 1.6 * Math.abs(Math.cos(Math.PI * k * 2.5)) * 1.5;
      spin.setFromAxisAngle(axis, (1 - e) * Math.PI * 5);
      this.die.quaternion.multiplyQuaternions(spin, qEnd);
      this.dieShadow.position.set(this.die.position.x, PLATE_TOP + 0.002, this.die.position.z);
      this.dieShadow.material.opacity = 0.45 * (1 - Math.min(1, (this.die.position.y - this.dieRest.y) / 1.5));
    };

    // 2. the hops, one tile at a time along the ring (wrapping past HQ)
    const hop = (k) => {
      if (k > die) {
        this.moving = false;
        p.at = final[who];
        this.sync({ positions: final, turn: who });
        onSettled?.();
        return;
      }
      const tile = (from + k) % BOARD_SIZE;
      if (k === 1) p.g.scale.setScalar(1.4); // full size while it travels
      const a = p.g.position.clone();
      const b = k === die ? this.standAt(who, tile, final) : spacePos(tile).add(new THREE.Vector3(0, TILE_H, 0));
      p.g.userData.turn.rotation.y = Math.atan2(-(b.z - a.z), b.x - a.x);
      this.hops.push(tile);
      if (k === 1 || k === die) this.follow(k === die ? tile : final[who]);
      this.tween(HOP_MS, (t) => {
        p.g.position.lerpVectors(a, b, easeInOut(t));
        p.g.position.y = TILE_H + Math.sin(Math.PI * t) * 0.42;
      }, () => hop(k + 1), `hop${who}`);
    };

    this.tween(TUMBLE_MS, tumble, () => {
      this.die.quaternion.copy(qEnd);
      this.die.position.copy(this.dieRest);
      this.dieShadow.material.opacity = 0.45;
      setTimeout(() => !this.disposed && hop(1), 120);
    }, "die");
  }

  /* Draw a card: its top card lifts off the pile, flips toward the camera and grows to fill most
     of the board's height, then onDone(rect) gets its on-screen rectangle (GameView opens the
     dialog from there). The card stays until clearCard(). Reduced motion: onDone(null) at once. */
  drawCard(spec, onDone) {
    this.clearCard();
    if (this.reduced) { requestAnimationFrame(() => onDone?.(null)); return; }
    const obj = (this.fly = makeFlyCard(spec));
    const pile = obj.userData.pile;
    const s0 = CARD_W / FACE_SIZE.w;
    const p0 = new THREE.Vector3(pile.x, PILE_TOP + 0.004, pile.z);
    const q0 = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)); // face down
    obj.position.copy(p0);
    obj.quaternion.copy(q0);
    obj.scale.setScalar(s0);
    showFace(obj, this.camera);
    this.cssScene.add(obj);

    // the end pose: square to the camera, centred on the canvas, about 2/3 of its height
    const cam = this.camera;
    const dist = cam.position.distanceTo(this.controls.target);
    const dEnd = dist * 0.45;
    const fwd = new THREE.Vector3();
    cam.getWorldDirection(fwd);
    const pEnd = cam.position.clone().addScaledVector(fwd, dEnd);
    const hPx = this.host.clientHeight || 400;
    const frac = Math.min(0.68, (1.1 * FACE_SIZE.h) / hPx);
    const sEnd = (frac * 2 * dEnd * Math.tan((cam.fov / 2) * DEG)) / FACE_SIZE.h;
    const qEnd = cam.quaternion.clone();
    const lift = p0.clone().add(new THREE.Vector3(0, 0.4, 0));
    const roll = (Math.random() < 0.5 ? -1 : 1) * 0.35;
    const wob = new THREE.Quaternion();
    this.tween(DRAW_MS, (k) => {
      const a = Math.min(1, k / 0.22), b = Math.max(0, (k - 0.22) / 0.78);
      const e = easeInOut(b);
      if (b === 0) obj.position.lerpVectors(p0, lift, easeOut(a));
      else obj.position.lerpVectors(lift, pEnd, e);
      obj.quaternion.slerpQuaternions(q0, qEnd, e);
      wob.setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.sin(Math.PI * e) * roll);
      obj.quaternion.multiply(wob);
      obj.scale.setScalar(s0 + (sEnd - s0) * e ** 1.3);
      showFace(obj, cam);
    }, () => {
      obj.position.copy(pEnd);
      obj.quaternion.copy(qEnd);
      obj.scale.setScalar(sEnd);
      showFace(obj, cam);
      this.css.render(this.cssScene, cam);
      onDone?.(obj.element.getBoundingClientRect());
    }, "draw");
  }

  /* Remove the flying card (GameView calls this once its dialog has taken over). */
  clearCard() {
    if (!this.fly) return;
    this.tweens = this.tweens.filter((t) => t.tag !== "draw");
    this.cssScene.remove(this.fly); // CSS3DObject removes its element from the DOM
    this.fly = null;
    this.requestRender();
  }

  /* The value on top of the die right now (tests compare it with the engine's roll). */
  dieFace() {
    return faceUp(this.die.quaternion);
  }

  /* Advance the tweens; true while any is still running. */
  step(now) {
    const live = this.tweens;
    this.tweens = [];
    const keep = [];
    for (const tw of live) {
      if (tw.t0 == null) tw.t0 = now;
      const k = Math.min(1, (now - tw.t0) / tw.dur);
      tw.update(k);
      if (k < 1) keep.push(tw);
      else tw.done?.();
    }
    // tweens started by a done() during this step were pushed to this.tweens
    this.tweens = keep.concat(this.tweens);
    return this.tweens.length > 0 || this.moving;
  }

  requestRender() {
    if (this.raf || this.disposed) return;
    this.raf = requestAnimationFrame((now) => {
      this.raf = 0;
      if (this.disposed) return;
      if (this.spinning) {
        // backdrop: turn the board, at ~30 frames a second unless an effect is playing
        if (!this.tweens.length && now - this.lastFrame < SPIN_FRAME) { this.requestRender(); return; }
        const dt = this.lastFrame ? Math.min(0.1, (now - this.lastFrame) / 1000) : 0;
        this.az += SPIN * dt;
        this.place(this.dist, this.az);
      }
      this.lastFrame = now;
      const busy = this.step(now) || this.spinning;
      const shaking = this.shakeOff.lengthSq() > 0;
      if (shaking) this.camera.position.add(this.shakeOff);
      this.renderer.render(this.scene, this.camera);
      if (shaking) this.camera.position.sub(this.shakeOff);
      if (this.fly) this.css.render(this.cssScene, this.camera);
      this.frames++;
      if (this.onAnchor && !this.backdrop) {
        // where the HTML turn panel goes: the plate's near half, in % of the canvas
        const v = this.anchor.clone().project(this.camera);
        this.onAnchor((v.x + 1) * 50, (1 - v.y) * 50);
      }
      if (busy && !document.hidden) this.requestRender();
    });
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    document.removeEventListener("visibilitychange", this.onVis);
    this.controls.dispose();
    const seen = new Set();
    const free = (x) => { if (x && !seen.has(x)) { seen.add(x); x.dispose(); } };
    this.scene.traverse((o) => {
      free(o.geometry);
      [].concat(o.material || []).forEach((m) => {
        Object.values(m).forEach((v) => { if (v && v.isTexture) free(v); });
        free(m);
      });
    });
    free(this.shard);
    if (this.fly) this.cssScene.remove(this.fly);
    this.css.domElement.remove();
    this.renderer.domElement.removeEventListener("webglcontextlost", this.onLostCtx); // ours, not a loss
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }
}
