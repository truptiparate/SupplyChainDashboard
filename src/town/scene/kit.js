/* Chain Town: the toy-building kit. A Kit collects simple shapes with their colours and turns them
   into ONE mesh with one shared material, so a whole building costs a single draw call. Lower parts
   are painted slightly darker: a cheap stand-in for soft shading in corners. */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export const C = {
  grass: "#A5D26F", grass2: "#93C65F", grass3: "#B9DE86", sand: "#F6E3B0", soil: "#C79A64",
  road: "#7E8A99", curb: "#EFE6D2", dash: "#FDF6E3", concrete: "#D9DDE0", dark: "#2B3A4A",
  cream: "#FFF6E4", white: "#FFFFFF", red: "#E8553F", redDark: "#BF3E2D", yellow: "#FFC83D",
  orange: "#F58F3C", teal: "#2FA899", tealDark: "#1F7F76", blue: "#3F86CF", blueDark: "#2C639E",
  wood: "#B8804E", woodDark: "#8A5C36", leaf: "#5FB458", leaf2: "#7BC765", leafDark: "#3F9450",
  glass: "#BFE6F2", bun: "#EBA04B", patty: "#7A4427", lettuce: "#7FD04F", hay: "#F0CC66",
};

/* The digital view: 0 = the toy town, 1 = a glowing live map. One number, shared by everything. */
export const digital = { value: 0 };
/* Teach a material the digital view. `glow` 0: dark blue model; 1: keeps its own bright colour. */
export function digitise(mat, glow = 0) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.digi = digital;
    sh.uniforms.glow = { value: glow };
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float digi, glow;")
      .replace("#include <dithering_fragment>", `#include <dithering_fragment>
        if (digi > 0.) {
          float lum = dot(gl_FragColor.rgb, vec3(.3, .59, .11)), rim = pow(1. - abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.);
          vec3 cold = mix(vec3(.02, .1, .18), vec3(.16, .62, .74), lum * lum) + vec3(.1, .55, .62) * rim * .55;
          gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(cold, gl_FragColor.rgb * 1.12 + .04, glow), digi);
        }`);
  };
  return mat;
}
export const material = (o = {}, glow = 0) => digitise(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0, ...o }), glow);

export class Kit {
  constructor({ shade = 0.16, shadeTo = 0.9 } = {}) { this.parts = []; this.shade = shade; this.shadeTo = shadeTo; }

  /* Any geometry. o: { x, y, z, rx, ry, rz, s } */
  add(geo, color, o = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    geo.dispose();
    for (const k of Object.keys(g.attributes)) if (k !== "position" && k !== "normal") g.deleteAttribute(k);
    const s = o.s ?? 1;
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(o.x || 0, o.y || 0, o.z || 0),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0)),
      Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s),
    );
    g.applyMatrix4(m);
    const c = new THREE.Color(color), n = g.attributes.position.count, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const y = g.attributes.position.getY(i);
      const f = o.flat ? 1 : 1 - this.shade * (1 - Math.min(1, Math.max(0, y / this.shadeTo)));
      col[i * 3] = c.r * f; col[i * 3 + 1] = c.g * f; col[i * 3 + 2] = c.b * f;
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    this.parts.push(g);
    return this;
  }
  /* A rounded box standing on height y. */
  box(w, h, d, color, x = 0, y = 0, z = 0, o = {}) {
    const r = Math.min(o.r ?? 0.06, w / 2.01, h / 2.01, d / 2.01);
    return this.add(new RoundedBoxGeometry(w, h, d, Math.max(w, h, d) > 0.6 ? 2 : 1, r), color, { ...o, x, y: y + h / 2, z });
  }
  cyl(rt, rb, h, color, x = 0, y = 0, z = 0, o = {}) {
    return this.add(new THREE.CylinderGeometry(rt, rb, h, o.seg || 20), color, { ...o, x, y: y + h / 2, z });
  }
  ball(r, color, x = 0, y = 0, z = 0, o = {}) {
    return this.add(new THREE.SphereGeometry(r, 16, 12), color, { ...o, x, y, z });
  }
  /* A roof: triangle profile w wide, h high, d deep. */
  gable(w, h, d, color, x = 0, y = 0, z = 0, o = {}) {
    const s = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]);
    const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2 });
    g.translate(0, 0, -d / 2);
    return this.add(g, color, { ...o, x, y, z });
  }
  geometry() {
    const g = mergeGeometries(this.parts);
    this.parts.forEach((p) => p.dispose());
    this.parts = [];
    return g;
  }
  mesh(mat, { cast = true, receive = true } = {}) {
    const m = new THREE.Mesh(this.geometry(), mat);
    m.castShadow = cast; m.receiveShadow = receive;
    return m;
  }
}

/* Seeded random numbers, so the trees stand in the same place every time. */
export function seeded(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), seed | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
