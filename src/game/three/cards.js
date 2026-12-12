/* Chain Reaction in 3D: the card piles on the centre plate and the card that flies out of them.

   Three piles (Dilemma, Shock, Boost) are plain WebGL stacks. When a card is drawn, its top card is
   an HTML element placed in the 3D scene by three's CSS3DRenderer: it lifts off its pile, flips
   toward the camera and grows, so the player sees the card front (kind, stage, case). Then GameView
   swaps it for the normal HTML dialog, animated from the card's last on-screen rectangle, so the
   question itself stays crisp, focusable and readable by screen readers.

   Card faces are built with textContent (case titles are data, never HTML); the icons are our own
   ICONS strings. Colours come from the theme tokens (CSS variables, or the palette for WebGL). */
import * as THREE from "three";
import { CSS3DObject } from "three/addons/renderers/CSS3DRenderer.js";
import { ICONS } from "../../components/Icon.jsx";
import { canvasTexture, drawIcon } from "./board.js";

export const CARD_W = 0.46; // world size of a card on its pile
export const CARD_D = 0.64;
const STACK_H = 0.08;
const PLATE_TOP = 0.064;
export const PILE_TOP = PLATE_TOP + STACK_H;
const FACE_W = 280; // pixel size of the flying card's element
const FACE_H = FACE_W * (CARD_D / CARD_W);

/* Where each pile lies on the plate: in the strip between the title and the HTML turn panel,
   the Dilemma pile left of the die, Shock and Boost to its right. */
const ROW_Z = -0.2;
export const PILES = {
  question: { x: -1.35, z: ROW_Z, label: "Dilemma", icon: "layers" },
  shock: { x: 1.05, z: ROW_Z, label: "Shock", icon: "zap" },
  boost: { x: 1.6, z: ROW_Z, label: "Boost", icon: "bulb" },
};
const pileColor = (kind, pal) => ({ question: pal.signal, shock: pal.disruption, boost: pal.improvement }[kind]);

export function buildPiles(pal, onReady) {
  const group = new THREE.Group();
  const classic = pal.theme === "classic";
  const stackGeo = new THREE.BoxGeometry(CARD_W, STACK_H, CARD_D);
  const topGeo = new THREE.PlaneGeometry(CARD_W, CARD_D);
  Object.entries(PILES).forEach(([kind, p], n) => {
    const hex = pileColor(kind, pal);
    const side = new THREE.MeshStandardMaterial({ color: classic ? pal.paper : pal.surface, roughness: 0.8 });
    const stack = new THREE.Mesh(stackGeo, side);
    stack.position.set(p.x, PLATE_TOP + STACK_H / 2, p.z);
    stack.rotation.y = (n - 1) * 0.06; // not perfectly squared up
    const tex = canvasTexture(256, 360, (ctx, done) => {
      ctx.fillStyle = classic ? pal.paper : pal.navy2;
      ctx.fillRect(0, 0, 256, 360);
      ctx.strokeStyle = hex;
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.roundRect(14, 14, 228, 332, 18);
      ctx.stroke();
      ctx.fillStyle = hex;
      ctx.textAlign = "center";
      ctx.font = `700 34px ${pal.fontMono}`;
      ctx.fillText(p.label.toUpperCase(), 128, 300);
      drawIcon(ctx, p.icon, hex, 68, 90, 120, 2, done);
    }, onReady);
    const top = new THREE.Mesh(topGeo, new THREE.MeshBasicMaterial({ map: tex }));
    top.rotation.x = -Math.PI / 2;
    top.position.y = STACK_H / 2 + 0.001;
    stack.add(top);
    group.add(stack);
  });
  return group;
}

const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};
const icon = (name) => {
  const s = el("span", "gm-fly-ic");
  s.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ICONS.layers}</svg>`;
  return s;
};

/* The flying card: front (what was drawn) and back (the pile's face), as one CSS3D object.
   spec: { kind: "question"|"shock"|"boost", label, title, stage, stageHex, stageIcon } */
export function makeFlyCard(spec) {
  const pile = PILES[spec.kind] || PILES.question;
  const root = el("div", `gm-fly k-${spec.kind}`);
  root.setAttribute("aria-hidden", "true");
  root.style.width = `${FACE_W}px`;
  root.style.height = `${FACE_H}px`;
  if (spec.stageHex) root.style.setProperty("--st", spec.stageHex);

  const front = el("div", "gm-fly-face gm-fly-front");
  front.append(el("p", "gm-fly-kind", spec.label));
  front.append(icon(spec.kind === "question" ? spec.stageIcon : pile.icon));
  if (spec.stage) front.append(el("p", "gm-fly-stage", spec.stage));
  front.append(el("p", "gm-fly-title", spec.title || ""));
  front.append(el("p", "gm-fly-brand", "Chain Reaction"));

  const back = el("div", "gm-fly-face gm-fly-back");
  back.append(icon(pile.icon));
  back.append(el("p", "gm-fly-kind", pile.label));

  root.append(front, back);
  const obj = new CSS3DObject(root);
  root.style.pointerEvents = "none";
  obj.userData.pile = pile;
  // which face shows is set from the card's facing each frame (showFace): backface-visibility
  // alone is not reliable for coplanar faces inside CSS3DRenderer's layer
  obj.userData.faces = { front, back };
  return obj;
}

const _n = new THREE.Vector3();
const _v = new THREE.Vector3();
/* Show the front when the card's front (+Z) points toward the camera, else the back. */
export function showFace(obj, camera) {
  _n.set(0, 0, 1).applyQuaternion(obj.quaternion);
  _v.subVectors(camera.position, obj.position);
  const front = _n.dot(_v) > 0;
  const { faces } = obj.userData;
  faces.front.style.visibility = front ? "visible" : "hidden";
  faces.back.style.visibility = front ? "hidden" : "visible";
}

export const FACE_SIZE = { w: FACE_W, h: FACE_H };
