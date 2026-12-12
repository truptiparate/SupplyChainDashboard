/* Chain Reaction in 3D: the four player mascots (ship, truck, plane, factory), each built from a
   handful of primitives in the player's colour plus two theme accents (navy and paper). Every
   piece faces +x; GameScene turns it toward the tile it hops to. The mascot's shape and the icon
   badge above it mean a piece is never told apart by colour alone. */
import * as THREE from "three";
import { blobTexture, canvasTexture, drawIcon } from "./board.js";

const box = (w, h, d, mat, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  return m;
};
const cyl = (rt, rb, h, mat, x = 0, y = 0, z = 0, seg = 16) => {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(x, y, z);
  return m;
};

function ship(c, dark, light) {
  const g = new THREE.Group();
  g.add(box(0.4, 0.12, 0.2, c, -0.03, 0.12));
  const bow = box(0.14, 0.12, 0.14, c, 0.17, 0.12);
  bow.rotation.y = Math.PI / 4;
  g.add(bow);
  g.add(box(0.16, 0.12, 0.15, light, -0.1, 0.24)); // bridge
  g.add(box(0.1, 0.07, 0.15, light, 0.06, 0.215)); // containers
  g.add(cyl(0.035, 0.04, 0.13, dark, -0.12, 0.36)); // funnel
  g.add(cyl(0.042, 0.042, 0.03, c, -0.12, 0.4));
  return g;
}

function truck(c, dark, light) {
  const g = new THREE.Group();
  g.add(box(0.46, 0.04, 0.18, c, 0, 0.085));
  g.add(box(0.28, 0.18, 0.2, light, -0.07, 0.195)); // cargo box
  g.add(box(0.14, 0.15, 0.2, c, 0.16, 0.18)); // cab
  g.add(box(0.012, 0.06, 0.16, dark, 0.233, 0.21)); // windscreen
  [[0.15, 0.105], [0.15, -0.105], [-0.13, 0.105], [-0.13, -0.105]].forEach(([x, z]) => {
    const w = cyl(0.048, 0.048, 0.03, dark, x, 0.075, z, 14);
    w.rotation.x = Math.PI / 2;
    g.add(w);
  });
  return g;
}

function plane(c, dark, light) {
  const g = new THREE.Group();
  g.add(cyl(0.016, 0.016, 0.2, dark, 0, 0.14)); // stand
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.32, 4, 12), c);
  body.rotation.z = Math.PI / 2;
  body.position.y = 0.3;
  g.add(body);
  g.add(box(0.12, 0.016, 0.48, light, 0.02, 0.3)); // wings
  g.add(box(0.07, 0.012, 0.18, light, -0.19, 0.31)); // tailplane
  g.add(box(0.08, 0.11, 0.016, c, -0.19, 0.37)); // fin
  g.add(box(0.05, 0.03, 0.07, dark, 0.17, 0.335)); // cockpit
  return g;
}

function factory(c, dark, light) {
  const g = new THREE.Group();
  g.add(box(0.36, 0.16, 0.26, c, 0, 0.13));
  [-0.12, 0, 0.12].forEach((x) => { // saw-tooth roof
    const t = cyl(0.07, 0.07, 0.26, light, x, 0.235, 0, 3);
    t.rotation.x = Math.PI / 2;
    t.rotation.y = Math.PI / 2;
    g.add(t);
  });
  g.add(cyl(0.034, 0.04, 0.24, dark, 0.13, 0.33, -0.08)); // chimney
  g.add(cyl(0.042, 0.042, 0.03, c, 0.13, 0.42, -0.08));
  g.add(box(0.012, 0.08, 0.07, dark, 0.181, 0.09)); // door
  return g;
}

const MAKERS = { ship, truck, plane, factory };

/* One player's piece: base disc, mascot, soft shadow and an icon badge above. */
export function buildPiece(pal, color, mascot, onReady) {
  const classic = pal.theme === "classic";
  const c = new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.05 });
  const dark = new THREE.MeshStandardMaterial({ color: pal.navy, roughness: 0.6 });
  // light parts are a pale tint of the player colour, so the colour still reads from afar
  const light = new THREE.MeshStandardMaterial({ color: new THREE.Color(color).lerp(new THREE.Color(classic ? pal.paper : pal.ink), 0.6), roughness: 0.6 });
  const g = new THREE.Group();
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.66, 0.66),
    new THREE.MeshBasicMaterial({ color: "#000000", alphaMap: blobTexture(), transparent: true, opacity: 0.5, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.005;
  const base = cyl(0.22, 0.24, 0.05, c, 0, 0.025, 0, 28);
  const body = (MAKERS[mascot] || ship)(c, dark, light);
  const badgeTex = canvasTexture(128, 128, (ctx, done) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(64, 64, 60, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = classic ? pal.navy : pal.surface;
    ctx.stroke();
    drawIcon(ctx, mascot, pal.navy, 30, 30, 68, 2.4, done);
  }, onReady);
  const badge = new THREE.Sprite(new THREE.SpriteMaterial({ map: badgeTex, depthTest: false }));
  badge.scale.set(0.2, 0.2, 1);
  badge.position.y = 0.66;
  badge.renderOrder = 5;
  const turn = new THREE.Group(); // turned toward the next tile; the badge stays upright
  turn.add(base, body);
  g.add(shadow, turn, badge);
  g.userData.turn = turn;
  return g;
}
