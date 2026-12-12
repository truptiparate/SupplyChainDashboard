/* Chain Reaction in 3D: the board's meshes, built from the same data as the 2D board
   (BOARD + spaceCell from engine.js, STAGE_STYLE from deck.js, icons from Icon.jsx).
   Colours come from the theme tokens (see readPalette in GameScene.js), never hard-coded here.
   Everything is cheap on purpose: no shadow maps (soft "blob" shadows are textures), shared
   geometries and materials, 7 tile textures for 20 tiles. */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { ICONS } from "../../components/Icon.jsx";
import { BOARD, spaceCell } from "../engine.js";
import { STAGE_STYLE } from "../deck.js";

export const PITCH = 1.12; // distance between tile centres
export const TILE = 1;
export const TILE_H = 0.16;
export const BOARD_SIZE = BOARD.length;
export const RIM = 0.86; // border round the ring, where the landmarks stand
export const HALF = 3 * PITCH + RIM; // board half-width (x) and far edge (z = -HALF)
export const TRAY = 1.06; // ledge along the near edge for the player docks
export const TRAY_Z = HALF + TRAY / 2; // centre line of the docks
const SLAB_W = 2 * HALF;
const SLAB_D = 2 * HALF + TRAY;
const SLAB_Z = TRAY / 2;

/* World position of a space's centre (the 6×6 ring of the 2D board, viewed from the south). */
export function spacePos(i) {
  const [r, c] = spaceCell(i);
  return new THREE.Vector3((c - 3.5) * PITCH, 0, (r - 3.5) * PITCH);
}

const kindStyle = (sp, pal) => {
  if (sp.kind === "case") { const s = STAGE_STYLE[sp.stage]; return { key: `case${sp.stage}`, hex: s.hex, icon: s.icon, label: s.name }; }
  return {
    hq: { key: "hq", hex: pal.signal, icon: "compass", label: "HQ" },
    shock: { key: "shock", hex: pal.disruption, icon: "zap", label: "Shock" },
    boost: { key: "boost", hex: pal.improvement, icon: "bulb", label: "Boost" },
  }[sp.kind];
};

const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t);

/* An icon from ICONS drawn onto a canvas (async: SVG → Image). `onReady` re-renders the scene. */
export function drawIcon(ctx, name, color, x, y, size, strokeWidth, onReady) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="${color}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ICONS.layers}</svg>`;
  const img = new Image();
  img.onload = () => { ctx.drawImage(img, x, y, size, size); onReady(); };
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function canvasTexture(w, h, draw, onReady) {
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const ctx = cv.getContext("2d");
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  draw(ctx, () => { tex.needsUpdate = true; onReady(); });
  return tex;
}

/* Soft round shadow / glow, white with alpha falling to 0: tinted by the material colour. */
export function blobTexture() {
  const cv = document.createElement("canvas");
  cv.width = cv.height = 128;
  const ctx = cv.getContext("2d");
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.5, "rgba(255,255,255,.45)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(cv);
}

/* The board slab (with a soft shadow on the page, a rim for the landmarks and a tray for the
   player docks), 20 tiles and the centre plate.
   No tabletop: the canvas is transparent, so the page background (both themes) shows round it. */
export function buildBoard(pal, onReady) {
  const group = new THREE.Group();
  const classic = pal.theme === "classic";

  // shadow under the slab
  const shade = new THREE.Mesh(
    new THREE.PlaneGeometry(SLAB_W * 1.12, SLAB_D * 1.1),
    new THREE.MeshBasicMaterial({ color: "#000000", alphaMap: blobTexture(), transparent: true, opacity: classic ? 0.16 : 0.45, depthWrite: false }),
  );
  shade.rotation.x = -Math.PI / 2;
  shade.position.set(0, -0.31, SLAB_Z);
  shade.renderOrder = -1;
  group.add(shade);

  // board slab
  const slab = new THREE.Mesh(
    new RoundedBoxGeometry(SLAB_W, 0.3, SLAB_D, 4, 0.16),
    new THREE.MeshStandardMaterial({
      color: classic ? mix(pal.sand, pal.navy, 0.12) : pal.surface,
      roughness: classic ? 0.85 : 0.35,
      metalness: classic ? 0 : 0.35,
    }),
  );
  slab.position.set(0, -0.16, SLAB_Z);
  group.add(slab);
  if (!classic) {
    const rim = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(SLAB_W, 0.3, SLAB_D)),
      new THREE.LineBasicMaterial({ color: pal.signal, transparent: true, opacity: 0.35 }),
    );
    rim.position.set(0, -0.16, SLAB_Z);
    group.add(rim);
  }

  // a groove between the board and the dock tray
  const groove = new THREE.Mesh(
    new THREE.BoxGeometry(SLAB_W - 0.4, 0.012, 0.03),
    new THREE.MeshBasicMaterial({ color: classic ? pal.navy : pal.signal, transparent: true, opacity: classic ? 0.18 : 0.3 }),
  );
  groove.position.set(0, 0, HALF);
  group.add(groove);

  // tiles: shared geometry, one material + top texture per tile kind
  const tileGeo = new RoundedBoxGeometry(TILE, TILE_H, TILE, 3, 0.07);
  const edgeGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(TILE, TILE_H, TILE));
  const topGeo = new THREE.PlaneGeometry(TILE * 0.94, TILE * 0.94);
  const kinds = new Map();
  const kindOf = (sp) => {
    const k = kindStyle(sp, pal);
    if (kinds.has(k.key)) return kinds.get(k.key);
    const body = new THREE.MeshStandardMaterial(classic
      ? { color: mix(pal.paper, k.hex, 0.16), roughness: 0.9 }
      : { color: mix(pal.surface, k.hex, 0.22), emissive: new THREE.Color(k.hex), emissiveIntensity: 0.12, roughness: 0.3, metalness: 0.25, transparent: true, opacity: 0.92 });
    const edge = new THREE.LineBasicMaterial({ color: classic ? pal.navy : k.hex, transparent: true, opacity: classic ? 0.28 : 0.9 });
    const tex = canvasTexture(256, 256, (ctx, done) => {
      ctx.fillStyle = classic ? "rgba(255,255,255,0)" : "rgba(0,0,0,0)";
      ctx.clearRect(0, 0, 256, 256);
      // stage stripe along the near edge
      ctx.fillStyle = k.hex;
      ctx.globalAlpha = classic ? 0.85 : 0.7;
      ctx.fillRect(18, 222, 220, 12);
      ctx.globalAlpha = 1;
      ctx.fillStyle = classic ? pal.ink : pal.ink;
      ctx.font = `700 30px ${pal.fontMono}`;
      ctx.textAlign = "center";
      ctx.fillText(k.label.toUpperCase(), 128, 200);
      drawIcon(ctx, k.icon, classic ? mix(k.hex, pal.navy, 0.25).getStyle() : k.hex, 68, 34, 120, 2.2, done);
    }, onReady);
    const top = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false });
    const v = { body, edge, top };
    kinds.set(k.key, v);
    return v;
  };

  const tiles = BOARD.map((sp, i) => {
    const m = kindOf(sp);
    const g = new THREE.Group();
    const body = new THREE.Mesh(tileGeo, m.body);
    body.position.y = TILE_H / 2;
    const edge = new THREE.LineSegments(edgeGeo, m.edge);
    edge.position.y = TILE_H / 2;
    const top = new THREE.Mesh(topGeo, m.top);
    top.rotation.x = -Math.PI / 2;
    top.position.y = TILE_H + 0.003;
    g.add(body, edge, top);
    g.position.copy(spacePos(i));
    group.add(g);
    return g;
  });

  // centre plate: title and the goal on the far third, then a strip for the die and the card
  // piles (cards.js), then the HTML turn panel over the near half
  const plateW = 4 * PITCH - 0.24;
  const plate = new THREE.Mesh(
    new RoundedBoxGeometry(plateW, 0.06, plateW, 3, 0.03),
    new THREE.MeshStandardMaterial(classic ? { color: pal.paper, roughness: 0.95 } : { color: pal.surface2, roughness: 0.4, metalness: 0.3 }),
  );
  plate.position.y = 0.03;
  group.add(plate);
  const plateTex = canvasTexture(1024, 1024, (ctx, done) => {
    ctx.textAlign = "center";
    ctx.fillStyle = classic ? pal.navy : pal.signal;
    ctx.font = `700 34px ${pal.fontMono}`;
    ctx.fillText("A BOARD GAME FROM THE CASE LIBRARY", 512, 112);
    ctx.fillStyle = pal.ink;
    ctx.font = `700 118px ${pal.fontDisplay}`;
    ctx.fillText("Chain Reaction", 512, 228);
    // the 4 stages as a little chain
    STAGE_STYLE.forEach((s, k) => {
      const x = 152 + k * 240;
      ctx.strokeStyle = s.hex;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.roundRect(x - 80, 270, 160, 64, 32);
      ctx.stroke();
      ctx.fillStyle = pal.ink;
      ctx.font = `700 30px ${pal.fontMono}`;
      ctx.fillText(s.name.toUpperCase(), x, 313);
      if (k < 3) { ctx.fillStyle = pal.muted; ctx.fillRect(x + 84, 299, 72, 6); }
    });
    done();
  }, onReady);
  const plateTop = new THREE.Mesh(
    new THREE.PlaneGeometry(plateW, plateW),
    new THREE.MeshBasicMaterial({ map: plateTex, transparent: true, depthWrite: false }),
  );
  plateTop.rotation.x = -Math.PI / 2;
  plateTop.position.y = 0.064;
  group.add(plateTop);

  return { group, tiles };
}

/* The glowing ring under the player whose turn it is. */
export function buildTurnRing(pal) {
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.4, 0.5, 48),
    new THREE.MeshBasicMaterial({ color: pal.theme === "classic" ? pal.navy : pal.signal, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = TILE_H + 0.01;
  return ring;
}
