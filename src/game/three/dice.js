/* Chain Reaction in 3D: the die. A rounded cube with a pip texture per face (opposite faces add up
   to 7, like a real die). It never decides the roll: the engine does, and GameScene tumbles the die
   so that it settles with the engine's value on top (a tween into targetQuat, no physics). */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { blobTexture } from "./board.js";

export const DIE = 0.5;
// BoxGeometry face order: +x, -x, +y, -y, +z, -z
const FACE_VALUE = [3, 4, 1, 6, 2, 5];
const NORMALS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map((n) => new THREE.Vector3(...n));
// pips on a 3×3 grid, same layout as the 2D die
const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
const UP = new THREE.Vector3(0, 1, 0);

function faceTexture(value, pal) {
  const cv = document.createElement("canvas");
  cv.width = cv.height = 128;
  const ctx = cv.getContext("2d");
  ctx.fillStyle = pal.paper;
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = pal.navy;
  PIPS[value].forEach((k) => {
    ctx.beginPath();
    ctx.arc(30 + (k % 3) * 34, 30 + Math.floor(k / 3) * 34, 11, 0, Math.PI * 2);
    ctx.fill();
  });
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildDie(pal) {
  const mats = FACE_VALUE.map((v) => new THREE.MeshStandardMaterial({ map: faceTexture(v, pal), roughness: 0.45 }));
  const mesh = new THREE.Mesh(new RoundedBoxGeometry(DIE, DIE, DIE, 3, 0.07), mats);
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(DIE * 1.7, DIE * 1.7),
    new THREE.MeshBasicMaterial({ color: "#000000", alphaMap: blobTexture(), transparent: true, opacity: 0.45, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  return { mesh, shadow };
}

/* The rotation that puts `value` on top, turned `yaw` radians about the vertical. */
export function targetQuat(value, yaw = 0) {
  const n = NORMALS[FACE_VALUE.indexOf(value)];
  const q = new THREE.Quaternion().setFromUnitVectors(n, UP);
  return new THREE.Quaternion().setFromAxisAngle(UP, yaw).multiply(q);
}

/* Which value is on top for a rotation (for tests: it must equal the engine's roll). */
export function faceUp(q) {
  let best = 0, top = -2;
  NORMALS.forEach((n, i) => {
    const y = n.clone().applyQuaternion(q).y;
    if (y > top) { top = y; best = i; }
  });
  return FACE_VALUE[best];
}
