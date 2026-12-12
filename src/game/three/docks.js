/* Chain Reaction in 3D: the player docks on the tray along the board's near edge. One dock per
   player: its name and mascot, then 4 sockets (Source, Make, Move, Sell, in the stage colours).
   A won link stands in its socket as a glowing chain link, two neighbouring links are joined by a
   small bar, a shield is a translucent dome. GameScene animates the changes (snap in, shatter,
   dome up/down); this file only builds the meshes. The HTML side panel says the same in text. */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { STAGE_STYLE } from "../deck.js";
import { canvasTexture, drawIcon, TRAY_Z } from "./board.js";

export const DOCK_W = 1.9;
const DOCK_D = 0.8;
const GAP = 0.14;
export const SOCKET_X = [-0.26, 0.09, 0.44, 0.79]; // along the dock, after the name label
export const DOCK_TOP = 0.07;
export const LINK_Y = DOCK_TOP + 0.17;
const LINK_TILT = -0.55;

export function buildDocks(pal, players, onReady) {
  const classic = pal.theme === "classic";
  const n = players.length;
  const total = n * DOCK_W + (n - 1) * GAP;
  // shared by every dock
  const baseGeo = new RoundedBoxGeometry(DOCK_W, 0.08, DOCK_D, 2, 0.035);
  const edgeGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(DOCK_W, 0.08, DOCK_D));
  const socketGeo = new THREE.RingGeometry(0.115, 0.135, 32);
  const linkGeo = new THREE.TorusGeometry(0.105, 0.042, 12, 28);
  const barGeo = new THREE.TorusGeometry(0.065, 0.02, 8, 20);
  const domeGeo = new THREE.SphereGeometry(0.2, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2);
  const labelGeo = new THREE.PlaneGeometry(0.5, 0.5);
  const baseMat = new THREE.MeshStandardMaterial(classic ? { color: pal.paper, roughness: 0.9 } : { color: pal.surface2, roughness: 0.4, metalness: 0.3 });
  const barMat = new THREE.MeshStandardMaterial({ color: classic ? pal.navy : pal.ink, roughness: 0.4 });
  const domeMat = new THREE.MeshStandardMaterial({ color: pal.signal, emissive: new THREE.Color(pal.signal), emissiveIntensity: classic ? 0.25 : 0.6, transparent: true, opacity: classic ? 0.45 : 0.4, depthWrite: false, roughness: 0.2 });
  const stageMats = STAGE_STYLE.map((s) => ({
    socket: new THREE.MeshBasicMaterial({ color: s.hex, transparent: true, opacity: classic ? 0.45 : 0.3, side: THREE.DoubleSide, depthWrite: false }),
    link: new THREE.MeshStandardMaterial({ color: s.hex, emissive: new THREE.Color(s.hex), emissiveIntensity: classic ? 0.3 : 1, roughness: 0.3, metalness: 0.2 }),
  }));

  const group = new THREE.Group();
  const docks = players.map((p, i) => {
    const g = new THREE.Group();
    g.position.set(-total / 2 + DOCK_W / 2 + i * (DOCK_W + GAP), -0.01, TRAY_Z);
    const base = new THREE.Mesh(baseGeo, baseMat);
    base.position.y = 0.04;
    const edgeMat = new THREE.LineBasicMaterial({ color: p.color, transparent: true, opacity: 0.4 });
    const edge = new THREE.LineSegments(edgeGeo, edgeMat);
    edge.position.y = 0.04;
    g.add(base, edge);

    // name + mascot, lying on the dock's left end
    const tex = canvasTexture(256, 256, (ctx, done) => {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(128, 80, 64, 0, Math.PI * 2);
      ctx.fill();
      ctx.textAlign = "center";
      ctx.fillStyle = pal.ink;
      ctx.font = `700 44px ${pal.fontDisplay}`;
      const name = p.name.length > 9 ? `${p.name.slice(0, 8)}…` : p.name;
      ctx.fillText(name, 128, 205);
      drawIcon(ctx, p.mascot, pal.navy, 88, 40, 80, 2.4, done);
    }, onReady);
    const label = new THREE.Mesh(labelGeo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
    label.rotation.x = -Math.PI / 2;
    label.position.set(-DOCK_W / 2 + 0.31, DOCK_TOP + 0.012, 0);
    g.add(label);

    const links = [], domes = [], bars = [];
    SOCKET_X.forEach((x, k) => {
      const socket = new THREE.Mesh(socketGeo, stageMats[k].socket);
      socket.rotation.x = -Math.PI / 2;
      socket.position.set(x, DOCK_TOP + 0.01, 0);
      const link = new THREE.Mesh(linkGeo, stageMats[k].link);
      link.scale.set(1, 1.35, 1);
      link.rotation.x = LINK_TILT; // leans back toward the camera, so it reads as a chain link
      link.position.set(x, LINK_Y, 0);
      link.visible = false;
      const dome = new THREE.Mesh(domeGeo, domeMat);
      dome.position.set(x, DOCK_TOP, 0);
      dome.visible = false;
      g.add(socket, link, dome);
      links.push(link);
      domes.push(dome);
      if (k < 3) {
        const bar = new THREE.Mesh(barGeo, barMat);
        bar.rotation.set(LINK_TILT, Math.PI / 2, 0, "YXZ");
        bar.position.set((x + SOCKET_X[k + 1]) / 2, LINK_Y, 0);
        bar.visible = false;
        g.add(bar);
        bars.push(bar);
      }
    });
    group.add(g);
    return { g, edge, links, domes, bars, state: null };
  });
  return { group, docks };
}

/* Shared by every shatter: tiny shards in a stage colour. */
export const shardGeo = () => new THREE.TetrahedronGeometry(0.04);
