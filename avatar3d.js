// Johnny Games 3D avatars (three.js). Blocky R6-style body; clothes and faces are
// printed onto the body from the item artwork, hats/hair/accessories are real 3D models.
import * as THREE from './vendor/three.module.min.js';
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js';

const HEAD = { w: 1.3, h: 1.25, d: 1.25, y: 4.625 };
const TOP = HEAD.y + HEAD.h / 2; // 5.25

// ---------- textures from the item artwork (SVG -> canvas) ----------
const texCache = new Map();
function svgTexture(svg, w, h) {
  const key = w + 'x' + h + svg;
  if (texCache.has(key)) return texCache.get(key);
  const p = new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const x = c.getContext('2d'); x.drawImage(img, 0, 0, w, h);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
      const px = x.getImageData(Math.floor(w * 0.06), Math.floor(h * 0.12), 1, 1).data;
      t.userData.edge = new THREE.Color(`rgb(${px[0]},${px[1]},${px[2]})`).convertSRGBToLinear();
      resolve(t);
    };
    img.onerror = () => resolve(null);
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  });
  texCache.set(key, p);
  return p;
}

// ---------- helpers ----------
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0, ...o });
const gold = () => std('#ffc928', { metalness: 0.65, roughness: 0.3, emissive: '#5a3a00', emissiveIntensity: 0.25 });
function add(g, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
  if (s) m.scale.set(s[0], s[1], s[2]);
  m.castShadow = true; g.add(m); return m;
}
const box = (w, h, d) => new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.08);
const dome = (r) => new THREE.SphereGeometry(r, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2);

// hats that cover the top of the head: hair under them is trimmed so nothing pokes through
// (number = height where the hat's band starts; hair above it is cut away)
const COVER = { t_santa: TOP - 0.2, t_cap: TOP - 0.17, t_beanie: TOP - 0.2, t_viking: TOP - 0.17, t_cone: 0, t_top: 0, t_crown: 0, t_fedora: 0, t_cheese: 0 };
function hairMat(color, o, rough) {
  const m = std(color, { roughness: rough });
  if (o.clip) m.clippingPlanes = [o.clip];
  return m;
}
function hairCap(g, color, o = {}) {
  const m = hairMat(color, o, 0.8);
  if (o.hat) add(g, box(1.38, 0.24, 1.33), m, 0, TOP - 0.11, 0);
  else add(g, box(1.38, 0.34, 1.33), m, 0, TOP - 0.06, 0);
  add(g, box(1.38, 0.62, 0.14), m, 0, TOP - 0.36, -0.62);
  add(g, box(0.12, 0.42, 1.0), m, -0.68, TOP - 0.3, -0.12);
  add(g, box(0.12, 0.42, 1.0), m, 0.68, TOP - 0.3, -0.12);
  return m;
}

function saber(g, c) {
  const h = new THREE.Group(); h.position.set(0, 3.0, -0.62); h.rotation.z = -0.65; g.add(h);
  add(h, new THREE.CylinderGeometry(0.075, 0.075, 0.55, 16), std('#9aa3ad', { metalness: 0.8, roughness: 0.3 }), 0, -1.45, 0);
  add(h, new THREE.CylinderGeometry(0.05, 0.05, 2.6, 16), std('#ffffff', { emissive: c, emissiveIntensity: 2.2 }), 0, 0.15, 0);
  const glow = add(h, new THREE.CylinderGeometry(0.13, 0.13, 2.7, 16), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.35, depthWrite: false }), 0, 0.15, 0); glow.castShadow = false;
}
// a cylinder from point a to point b (antlers, candy canes)
function stick(g, mat, a, b, r) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A);
  const m = add(g, new THREE.CylinderGeometry(r, r, d.length(), 12), mat, (A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return m;
}
const XCOLS = ['#ff3b3b', '#ffd84d', '#3fb4ff', '#43e97b', '#ff6fd8'];
// ---------- 3D models for hats, hair and accessories ----------
const MODELS = {
  h_short(g, o) { hairCap(g, '#5a3a1e', o); },
  h_spiky(g, o) {
    const m = hairCap(g, '#1f1f24', o);
    if (o.hat) return;
    [[-.45, .3, -.4], [0, .35, -.45], [.45, .3, -.4], [-.3, .4, .05], [.3, .4, .05], [0, .45, .3], [-.5, .3, .35], [.5, .3, .35]].forEach(([x, h, z], i) =>
      add(g, new THREE.ConeGeometry(0.17, h + 0.15, 4), m, x, TOP + h / 2, z, z * 0.6, i * 0.7, -x * 0.7));
  },
  h_long(g, o) {
    const m = hairCap(g, '#f2d06b', o);
    add(g, box(1.42, 1.5, 0.16), m, 0, TOP - 0.85, -0.64);
    // side locks rest on the shoulders instead of sinking into them
    add(g, box(0.14, 1.06, 0.7), m, -0.69, 4.56, -0.25);
    add(g, box(0.14, 1.06, 0.7), m, 0.69, 4.56, -0.25);
  },
  h_afro(g, o) {
    const m = hairMat('#2b1a10', o, 0.95);
    // under a hat the afro squashes down and puffs out at the sides and back
    if (o.hat) add(g, new THREE.SphereGeometry(0.95, 32, 24), m, 0, TOP - 0.3, -0.3, 0, 0, 0, [1.06, 0.5, 0.95]);
    else add(g, new THREE.SphereGeometry(0.95, 32, 24), m, 0, TOP + 0.05, -0.12, 0, 0, 0, [1.05, 0.82, 1]);
  },
  h_pink(g, o) {
    const m = hairCap(g, '#ff6fb5', o);
    add(g, box(1.46, 0.95, 0.16), m, 0, TOP - 0.6, -0.65);
    add(g, box(0.16, 0.9, 1.1), m, -0.71, TOP - 0.55, -0.08);
    add(g, box(0.16, 0.9, 1.1), m, 0.71, TOP - 0.55, -0.08);
  },
  h_mohawk(g, o) {
    if (o.hat) return;
    const m = std('#3ee06b', { roughness: 0.7 });
    add(g, box(0.24, 0.3, 1.25), m, 0, TOP + 0.12, 0);
    [-.45, -.15, .15, .45].forEach((z) => add(g, new THREE.ConeGeometry(0.13, 0.55, 4), m, 0, TOP + 0.5, z));
  },
  t_cap(g) {
    const m = std('#e2312f'), d = std('#b3201e');
    add(g, dome(0.88), m, 0, TOP - 0.2, 0, 0, 0, 0, [1, 0.6, 0.97]);
    add(g, new THREE.CylinderGeometry(0.89, 0.89, 0.1, 40), d, 0, TOP - 0.19, 0, 0, 0, 0, [1, 1, 0.97]);
    add(g, box(1.0, 0.07, 0.62), d, 0, TOP - 0.17, 1.08, 0.08);
  },
  t_beanie(g) {
    const m = std('#2e7dd7', { roughness: 0.9 });
    add(g, dome(0.88), m, 0, TOP - 0.28, 0, 0, 0, 0, [1, 0.85, 0.97]);
    add(g, new THREE.CylinderGeometry(0.9, 0.9, 0.26, 40), std('#1f5fae', { roughness: 0.9 }), 0, TOP - 0.21, 0, 0, 0, 0, [1, 1, 0.97]);
    add(g, new THREE.SphereGeometry(0.17, 16, 12), std('#ffffff', { roughness: 1 }), 0, TOP + 0.55, 0);
  },
  t_cone(g) {
    add(g, box(1.46, 0.1, 1.46), std('#e86100'), 0, TOP + 0.05, 0);
    add(g, new THREE.ConeGeometry(0.52, 1.35, 32), std('#ff7a1a'), 0, TOP + 0.75, 0);
    add(g, new THREE.CylinderGeometry(0.29, 0.36, 0.22, 32), std('#ffffff'), 0, TOP + 0.82, 0);
  },
  t_phones(g) {
    const m = std('#222'), c = std('#7c5cff');
    add(g, new THREE.TorusGeometry(0.86, 0.06, 12, 40, Math.PI), m, 0, HEAD.y + 0.05, 0, 0, 0, 0, [1, 0.92, 1]);
    add(g, new THREE.CylinderGeometry(0.3, 0.3, 0.2, 24), c, -0.86, HEAD.y, 0, 0, 0, Math.PI / 2);
    add(g, new THREE.CylinderGeometry(0.3, 0.3, 0.2, 24), c, 0.86, HEAD.y, 0, 0, 0, Math.PI / 2);
  },
  t_top(g) {
    const m = std('#1b1b1f', { roughness: 0.35 });
    add(g, new THREE.CylinderGeometry(0.9, 0.9, 0.07, 40), m, 0, TOP + 0.04, 0);
    add(g, new THREE.CylinderGeometry(0.5, 0.5, 0.95, 40), m, 0, TOP + 0.5, 0);
    add(g, new THREE.CylinderGeometry(0.505, 0.505, 0.16, 40), std('#b3201e'), 0, TOP + 0.15, 0);
  },
  t_viking(g) {
    const m = std('#9aa3ad', { metalness: 0.6, roughness: 0.35 }), h = std('#f3ead2');
    add(g, dome(0.88), m, 0, TOP - 0.24, 0, 0, 0, 0, [1, 0.8, 0.97]);
    add(g, new THREE.CylinderGeometry(0.9, 0.9, 0.16, 40), std('#7b838c', { metalness: 0.6, roughness: 0.4 }), 0, TOP - 0.17, 0, 0, 0, 0, [1, 1, 0.97]);
    add(g, new THREE.ConeGeometry(0.14, 0.75, 16), h, -1.0, TOP + 0.22, 0, 0, 0, 0.85);
    add(g, new THREE.ConeGeometry(0.14, 0.75, 16), h, 1.0, TOP + 0.22, 0, 0, 0, -0.85);
  },
  t_halo(g) { add(g, new THREE.TorusGeometry(0.55, 0.07, 16, 48), std('#ffd84d', { emissive: '#ffcc33', emissiveIntensity: 0.9, metalness: 0.3 }), 0, TOP + 0.55, 0, Math.PI / 2); },
  t_crown(g) {
    const m = gold();
    add(g, new THREE.CylinderGeometry(0.7, 0.7, 0.32, 40, 1, true), Object.assign(m, { side: THREE.DoubleSide }), 0, TOP + 0.15, 0);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; add(g, new THREE.ConeGeometry(0.1, 0.32, 4), m, Math.sin(a) * 0.68, TOP + 0.46, Math.cos(a) * 0.68); }
    add(g, new THREE.SphereGeometry(0.09, 12, 8), std('#e2312f', { roughness: 0.2 }), 0, TOP + 0.15, 0.7);
    add(g, new THREE.SphereGeometry(0.07, 12, 8), std('#2e7dd7', { roughness: 0.2 }), -0.48, TOP + 0.15, 0.51);
    add(g, new THREE.SphereGeometry(0.07, 12, 8), std('#2e7dd7', { roughness: 0.2 }), 0.48, TOP + 0.15, 0.51);
  },
  t_cheese(g) {
    const m = std('#ffc62e', { roughness: 0.5 }), hole = std('#d99a12', { roughness: 0.7 });
    const h = 0.7, y = TOP + h / 2;
    add(g, box(1.1, h, 0.9), m, 0, y, 0);
    // holes: flattened spheres sunk into the front, back, sides and top
    [[-.28, .1, .14], [.22, -.13, .17], [.32, .2, .08], [-.2, -.21, .07]].forEach(([x, dy, r]) => {
      add(g, new THREE.SphereGeometry(r, 20, 14), hole, x, y + dy, 0.45, 0, 0, 0, [1, 1, 0.15]);
      add(g, new THREE.SphereGeometry(r, 20, 14), hole, -x, y + dy, -0.45, 0, 0, 0, [1, 1, 0.15]);
    });
    [-1, 1].forEach((sd) => [[-.18, .12, .11], [.2, -.1, .14]].forEach(([z, dy, r]) =>
      add(g, new THREE.SphereGeometry(r, 20, 14), hole, sd * 0.55, y + dy, z * sd, 0, 0, 0, [0.15, 1, 1])));
    [[-.25, .12, .15], [.24, -.16, .1]].forEach(([x, z, r]) =>
      add(g, new THREE.SphereGeometry(r, 20, 14), hole, x, y + h / 2, z, 0, 0, 0, [1, 0.15, 1]));
  },
  a_shades(g) {
    const m = std('#111', { roughness: 0.15, metalness: 0.4 });
    add(g, box(0.44, 0.25, 0.06), m, -0.26, HEAD.y + 0.1, HEAD.d / 2 + 0.03);
    add(g, box(0.44, 0.25, 0.06), m, 0.26, HEAD.y + 0.1, HEAD.d / 2 + 0.03);
    add(g, box(0.12, 0.05, 0.05), m, 0, HEAD.y + 0.15, HEAD.d / 2 + 0.03);
    [-1, 1].forEach((sd) => add(g, box(0.05, 0.05, 0.72), m, sd * 0.68, HEAD.y + 0.16, 0.28));
  },
  a_scarf(g) {
    const m = std('#2f9e4f', { roughness: 0.95 });
    add(g, new THREE.TorusGeometry(0.66, 0.15, 12, 32), m, 0, 4.02, 0, Math.PI / 2);
    add(g, box(0.32, 0.85, 0.14), m, 0.42, 3.55, 0.56, 0.1);
  },
  a_pack(g) {
    const m = std('#e8a23a', { roughness: 0.8 });
    add(g, box(1.5, 1.6, 0.6), m, 0, 3.05, -0.82);
    const d = std('#c98322', { roughness: 0.8 });
    add(g, box(1.0, 0.6, 0.2), d, 0, 2.6, -1.18);
    // straps over the shoulders and down the chest
    [-1, 1].forEach((sd) => {
      add(g, box(0.2, 0.06, 1.08), d, sd * 0.76, 4.03, -0.02);
      add(g, box(0.2, 1.2, 0.06), d, sd * 0.72, 3.42, 0.53);
    });
  },
  a_cape(g) { add(g, box(1.95, 3.0, 0.06), std('#c21f2b', { roughness: 0.7, side: THREE.DoubleSide }), 0, 2.5, -0.62, 0.13); },
  a_chain(g) {
    const m = gold();
    const path = new THREE.CatmullRomCurve3([
      [0, 4.06, -0.45], [0.72, 4.05, -0.3], [0.74, 4.05, 0.2], [0.66, 4.0, 0.51], [0.48, 3.78, 0.55], [0.24, 3.52, 0.55],
      [0, 3.44, 0.55], [-0.24, 3.52, 0.55], [-0.48, 3.78, 0.55], [-0.66, 4.0, 0.51], [-0.74, 4.05, 0.2], [-0.72, 4.05, -0.3]
    ].map((p) => new THREE.Vector3(...p)), true);
    add(g, new THREE.TubeGeometry(path, 96, 0.045, 8, true), m);
    add(g, new THREE.CylinderGeometry(0.17, 0.17, 0.06, 24), m, 0, 3.3, 0.57, Math.PI / 2);
    add(g, box(0.08, 0.16, 0.03), std('#7a4a00', { metalness: 0.4, roughness: 0.4 }), 0.02, 3.3, 0.61);
  },
  // ---------- pop culture (inspired-by) ----------
  h_quiff(g) {
    const m = hairCap(g, '#121212'), sh = std('#121212', { roughness: 0.25, metalness: 0.1 });
    add(g, new THREE.SphereGeometry(0.62, 28, 18), sh, 0, TOP + 0.18, 0.22, -0.35, 0, 0, [1.05, 0.62, 0.95]);
    add(g, new THREE.SphereGeometry(0.42, 24, 16), sh, 0, TOP + 0.3, 0.48, -0.6, 0, 0, [1.25, 0.6, 0.9]);
    [-1, 1].forEach((sd) => add(g, box(0.07, 0.5, 0.26), m, sd * 0.665, HEAD.y - 0.1, 0.32));
  },
  h_kingpop(g, o) {
    // long glossy black curls down to the shoulders, with the famous lock on the forehead
    const m = hairCap(g, '#0e0e0e', o), sh = hairMat('#121212', o, 0.3);
    add(g, box(1.44, 1.45, 0.18), sh, 0, TOP - 0.85, -0.65);
    [-1, 1].forEach((sd) => {
      add(g, box(0.16, 1.05, 0.95), sh, sd * 0.71, 4.56, -0.17);
      // curly ends resting on the shoulders
      [-.55, -.2, .15].forEach((z, i) => add(g, new THREE.SphereGeometry(0.15, 16, 12), sh, sd * 0.72, 4.06 + (i % 2) * 0.06, z));
    });
    [-.5, -.17, .17, .5].forEach((x) => add(g, new THREE.SphereGeometry(0.15, 16, 12), sh, x, 3.97, -0.66));
    // loose waves down the sides
    [-1, 1].forEach((sd) => [4.35, 4.7].forEach((y, r) => [-.5, -.1, .25].forEach((z) =>
      add(g, new THREE.SphereGeometry(0.11, 14, 10), sh, sd * 0.78, y, z + r * 0.12))));
    if (o.hat) return;
    add(g, new THREE.SphereGeometry(0.75, 28, 16), sh, 0, TOP - 0.02, -0.05, 0, 0, 0, [0.97, 0.4, 0.93]);
    // S-shaped curl falling onto the forehead
    const z = HEAD.d / 2 + 0.035, arc = new THREE.TorusGeometry(0.065, 0.026, 8, 20, Math.PI);
    add(g, arc, m, 0.06, TOP - 0.3, z, 0, 0, Math.PI / 2).castShadow = false;
    add(g, arc, m, 0.06, TOP - 0.43, z, 0, 0, -Math.PI / 2).castShadow = false;
  },
  h_bacon(g, o) {
    // the classic starter hair: wavy brown strips swept forward and to the side, no cap underneath
    const base = hairMat('#5e3315', o, 0.8), cols = [hairMat('#7a4520', o, 0.6), hairMat('#b8763f', o, 0.5)];
    if (o.hat) { hairCap(g, '#6b3a17', o); return; }
    add(g, box(1.3, 0.06, 1.22), base, 0, TOP + 0.01, -0.02);
    [-1, 1].forEach((sd) => add(g, box(0.08, 0.32, 0.5), base, sd * 0.665, TOP - 0.22, -0.25));
    [-0.56, -0.37, -0.18, 0.01, 0.2, 0.39, 0.56].forEach((x, i) => {
      const w = (z) => Math.sin(z * 9 + i * 1.7) * 0.035;
      const pts = [[-0.66, TOP - 0.42], [-0.6, TOP - 0.05], [-0.3, TOP + 0.08], [0.1, TOP + 0.1], [0.45, TOP + 0.06], [0.68, TOP - 0.12], [0.72, TOP - 0.3]]
        .map(([z, y], k) => new THREE.Vector3(x + w(z) + (k > 3 ? (k - 3) * 0.07 : 0), y, z));
      add(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.09, 8), cols[i % 2]);
    });
  },
  h_moptop(g) {
    const m = std('#5e3b1c', { roughness: 0.85 });
    add(g, dome(0.86), m, 0, TOP - 0.3, -0.02, 0, 0, 0, [1, 0.8, 1]);
    add(g, box(1.42, 0.3, 1.36), m, 0, TOP - 0.1, -0.02);
    add(g, box(1.42, 0.32, 0.14), m, 0, TOP - 0.36, 0.64);
    [-1, 1].forEach((sd) => add(g, box(0.16, 0.75, 1.15), m, sd * 0.71, TOP - 0.55, -0.06));
    add(g, box(1.42, 0.85, 0.16), m, 0, TOP - 0.62, -0.65);
  },
  h_frost(g) {
    const m = hairCap(g, '#6b4a2a'), tip = std('#f5e08a', { roughness: 0.6 });
    [[-.45, -.35], [0, -.4], [.45, -.35], [-.3, .05], [.3, .05], [0, .3], [-.5, .3], [.5, .3]].forEach(([x, z], i) => {
      add(g, new THREE.ConeGeometry(0.15, 0.35, 4), m, x, TOP + 0.15, z, z * 0.5, i, -x * 0.5);
      add(g, new THREE.ConeGeometry(0.09, 0.2, 4), tip, x * 1.05, TOP + 0.38, z * 1.05, z * 0.5, i, -x * 0.5);
    });
  },
  h_mullet(g) {
    const m = hairCap(g, '#8a5a2b');
    add(g, box(1.4, 1.5, 0.18), m, 0, TOP - 1.0, -0.66);
    [-1, 1].forEach((sd) => add(g, box(0.14, 1.1, 0.5), m, sd * 0.69, TOP - 0.85, -0.38));
  },
  a_chemspecs(g) {
    const f = std('#1b1b1b', { roughness: 0.3 }), z = HEAD.d / 2 + 0.04, y = HEAD.y + 0.05;
    [-0.26, 0.26].forEach((x) => {
      add(g, box(0.44, 0.04, 0.04), f, x, y + 0.14, z); add(g, box(0.44, 0.04, 0.04), f, x, y - 0.14, z);
      add(g, box(0.04, 0.3, 0.04), f, x - 0.21, y, z); add(g, box(0.04, 0.3, 0.04), f, x + 0.21, y, z);
    });
    add(g, box(0.1, 0.04, 0.04), f, 0, y + 0.06, z);
    [-1, 1].forEach((sd) => add(g, box(0.03, 0.03, 0.7), f, sd * 0.66, y + 0.08, z - 0.35));
  },
  a_goatee(g) {
    const m = std('#5a4630', { roughness: 0.9 }), z = HEAD.d / 2 + 0.03;
    add(g, box(0.62, 0.1, 0.06), m, 0, HEAD.y - 0.18, z);
    [-1, 1].forEach((sd) => add(g, box(0.07, 0.28, 0.06), m, sd * 0.3, HEAD.y - 0.32, z));
    add(g, box(0.36, 0.26, 0.08), m, 0, HEAD.y - 0.5, z);
  },
  a_roundspecs(g) {
    const f = std('#2a1a10', { roughness: 0.4, metalness: 0.3 }), z = HEAD.d / 2 + 0.04, y = HEAD.y + 0.03;
    [-0.26, 0.26].forEach((x) => add(g, new THREE.TorusGeometry(0.19, 0.025, 8, 32), f, x, y, z));
    add(g, box(0.14, 0.03, 0.03), f, 0, y + 0.04, z);
    [-1, 1].forEach((sd) => add(g, box(0.03, 0.03, 0.7), f, sd * 0.66, y + 0.06, z - 0.35));
  },
  a_wrapshades(g) {
    const m = std('#0b0b0b', { roughness: 0.08, metalness: 0.5 });
    add(g, box(1.38, 0.26, 0.08), m, 0, HEAD.y + 0.06, HEAD.d / 2 + 0.05);
    [-1, 1].forEach((sd) => add(g, box(0.06, 0.2, 0.6), m, sd * 0.68, HEAD.y + 0.08, 0.35));
  },
  a_hockey(g) {
    const m = std('#efeadb', { roughness: 0.4 }), k = std('#1b1b1b'), r = std('#c21f2b');
    const z = HEAD.d / 2 + 0.06;
    add(g, new RoundedBoxGeometry(1.18, 1.18, 0.12, 3, 0.05), m, 0, HEAD.y, z);
    [-0.27, 0.27].forEach((x) => {
      add(g, box(0.34, 0.16, 0.04), k, x, HEAD.y + 0.05, z + 0.06);
      add(g, box(0.06, 0.16, 0.03), r, x - 0.07, HEAD.y + 0.42, z + 0.06, 0, 0, 0.6); add(g, box(0.06, 0.16, 0.03), r, x + 0.07, HEAD.y + 0.42, z + 0.06, 0, 0, -0.6);
    });
    [[0, -0.2], [-0.12, -0.35], [0.12, -0.35], [0, -0.45]].forEach(([x, y]) => add(g, new THREE.CylinderGeometry(0.035, 0.035, 0.05, 10), k, x, HEAD.y + y, z + 0.05, Math.PI / 2));
  },
  t_porkpie(g) {
    const m = std('#151515', { roughness: 0.6 });
    add(g, new THREE.CylinderGeometry(0.88, 0.88, 0.06, 40), m, 0, TOP + 0.02, 0);
    add(g, new THREE.CylinderGeometry(0.56, 0.6, 0.42, 40), m, 0, TOP + 0.24, 0);
    add(g, new THREE.CylinderGeometry(0.605, 0.605, 0.12, 40), std('#2c2c2c'), 0, TOP + 0.1, 0);
  },
  t_explorer(g) {
    const m = std('#7a5532', { roughness: 0.9 }), d = std('#5b3d22', { roughness: 0.9 });
    const h = new THREE.Group(); h.rotation.z = 0.08; g.add(h);
    add(h, new THREE.CylinderGeometry(1.02, 1.02, 0.06, 48), d, 0, TOP + 0.02, 0);
    add(h, new THREE.CylinderGeometry(0.5, 0.64, 0.6, 40), m, 0, TOP + 0.34, 0);
    add(h, new THREE.CylinderGeometry(0.645, 0.655, 0.14, 40), std('#2e1d10'), 0, TOP + 0.12, 0);
    add(h, box(0.22, 0.1, 0.7), d, 0, TOP + 0.62, 0);
  },
  t_plumber(g) {
    const m = std('#d81e1e'), d = std('#a81212');
    add(g, dome(0.8), m, 0, TOP, 0, 0, 0, 0, [1, 0.7, 1]);
    add(g, new THREE.CylinderGeometry(0.8, 0.8, 0.12, 32), d, 0, TOP + 0.02, 0);
    add(g, box(1.0, 0.07, 0.6), d, 0, TOP + 0.02, 0.92, 0.1);
    add(g, new THREE.CylinderGeometry(0.22, 0.22, 0.03, 24), std('#ffffff'), 0, TOP + 0.32, 0.66, Math.PI / 2 - 0.55);
  },
  t_wizard(g) {
    const m = std('#4b23b5', { roughness: 0.8 }), st = std('#ffe14d', { emissive: '#ffb800', emissiveIntensity: 0.8 });
    add(g, new THREE.CylinderGeometry(1.05, 1.05, 0.05, 48), std('#3a1a90', { roughness: 0.8 }), 0, TOP + 0.02, 0);
    add(g, new THREE.ConeGeometry(0.66, 1.3, 32), m, 0, TOP + 0.66, 0);
    add(g, new THREE.ConeGeometry(0.3, 0.6, 24), m, 0.22, TOP + 1.42, -0.05, 0, 0, -0.9);
    [[0.3, 0.55, 0.45], [-0.25, 0.85, 0.42], [0.1, 1.05, 0.33]].forEach(([x, y, z]) => add(g, new THREE.OctahedronGeometry(0.07), st, x, TOP + y, z));
  },
  t_bucket(g) {
    add(g, new THREE.CylinderGeometry(0.6, 0.74, 0.5, 32), std('#ff4fd8', { roughness: 0.8 }), 0, TOP + 0.3, 0);
    add(g, new THREE.CylinderGeometry(0.725, 0.725, 0.1, 32), std('#3ee0ff', { roughness: 0.8 }), 0, TOP + 0.12, 0);
    add(g, new THREE.CylinderGeometry(0.72, 1.05, 0.2, 32, 1, true), std('#ff4fd8', { roughness: 0.8, side: THREE.DoubleSide }), 0, TOP - 0.02, 0);
  },
  a_glove(g) {
    add(g, box(1.06, 0.42, 1.06), std('#f4f4f8', { roughness: 0.2, metalness: 0.4, emissive: '#cfe6ff', emissiveIntensity: 0.25 }), -1.5, 2.18, 0);
    const sp = std('#9fd0ff', { emissive: '#9fd0ff', emissiveIntensity: 1 });
    [[-1.3, 2.25, 0.54], [-1.65, 2.1, 0.54], [-1.45, 2.3, -0.54], [-2.04, 2.2, 0.2]].forEach(([x, y, z]) => add(g, new THREE.OctahedronGeometry(0.05), sp, x, y, z));
  },
  a_gauntlet(g) {
    add(g, box(1.08, 0.55, 1.08), gold(), 1.5, 2.25, 0);
    ['#ff3b3b', '#3b7bff', '#a24bff', '#ffe14d', '#3ee06b', '#ff8a1a'].forEach((c, i) =>
      add(g, new THREE.SphereGeometry(0.07, 12, 8), std(c, { emissive: c, emissiveIntensity: 0.8, roughness: 0.1 }), 1.2 + (i % 3) * 0.3, 2.35 - Math.floor(i / 3) * 0.2, 0.55));
  },
  a_lsblue(g) { saber(g, '#3fb4ff'); }, a_lsgreen(g) { saber(g, '#4fff6b'); }, a_lsred(g) { saber(g, '#ff3b3b'); },
  a_protonpack(g) {
    const m = std('#5c6168', { metalness: 0.5, roughness: 0.4 }), d = std('#3b3f45', { metalness: 0.4, roughness: 0.5 });
    add(g, box(1.6, 1.8, 0.62), m, 0, 3.0, -0.82);
    [-0.55, 0.55].forEach((x) => add(g, new THREE.CylinderGeometry(0.16, 0.16, 1.5, 16), d, x, 3.0, -1.18));
    add(g, box(0.18, 0.18, 0.06), std('#ff3b2f', { emissive: '#ff3b2f', emissiveIntensity: 1.2 }), -0.4, 3.6, -1.15);
    add(g, new THREE.TorusGeometry(0.4, 0.06, 8, 24, Math.PI), std('#222'), 0.85, 2.2, -0.5, 0, Math.PI / 2, Math.PI);
  },
  a_hoverboard(g) {
    add(g, new RoundedBoxGeometry(2.6, 0.14, 0.9, 3, 0.06), std('#ff5fa8', { roughness: 0.3 }), 0, -0.12, 0.05);
    add(g, box(0.6, 0.03, 0.5), std('#ffe14d'), -0.85, -0.04, 0.05); add(g, box(0.6, 0.03, 0.5), std('#3ee06b'), 0.85, -0.04, 0.05);
    const gl = add(g, new THREE.CylinderGeometry(1.2, 1.4, 0.04, 32), new THREE.MeshBasicMaterial({ color: '#ff9fd0', transparent: true, opacity: 0.35, depthWrite: false }), 0, -0.24, 0.05, 0, 0, 0, [1, 1, 0.45]); gl.castShadow = false;
  },
  // ---------- theme rewards ----------
  t_helmet(g) {
    const m = std('#13294b', { roughness: 0.25, metalness: 0.15 }), w = std('#ffffff', { roughness: 0.3 }), r = std('#c8102e', { roughness: 0.3 }), cage = std('#e8e8e8', { roughness: 0.35, metalness: 0.3 });
    add(g, dome(0.99), m, 0, HEAD.y + 0.12, -0.04, 0, 0, 0, [1, 1.02, 1.08]);
    add(g, new THREE.CylinderGeometry(0.99, 0.97, 0.62, 40, 1, true, 0.75, Math.PI * 2 - 1.5), Object.assign(m.clone(), { side: THREE.DoubleSide }), 0, HEAD.y - 0.19, -0.04);
    add(g, new THREE.TorusGeometry(1.005, 0.07, 8, 40, Math.PI), w, 0, HEAD.y + 0.12, -0.04, 0, Math.PI / 2, 0, [1, 1.02, 1.08]);
    add(g, new THREE.TorusGeometry(1.01, 0.025, 8, 40, Math.PI), r, 0, HEAD.y + 0.12, -0.04, 0, Math.PI / 2, 0, [1, 1.03, 1.09]);
    [-1, 1].forEach((sd) => {
      add(g, new THREE.CylinderGeometry(0.14, 0.14, 0.06, 20), std('#0a1a33'), sd * 0.99, HEAD.y - 0.05, 0, 0, 0, Math.PI / 2);
      add(g, box(0.08, 0.08, 0.5), cage, sd * 0.6, HEAD.y - 0.18, 0.7);
      add(g, box(0.08, 0.08, 0.5), cage, sd * 0.6, HEAD.y - 0.42, 0.7);
    });
    add(g, box(1.28, 0.08, 0.08), cage, 0, HEAD.y - 0.18, 0.94);
    add(g, box(1.16, 0.08, 0.08), cage, 0, HEAD.y - 0.42, 0.94);
    add(g, box(0.08, 0.34, 0.08), cage, 0, HEAD.y - 0.3, 0.94);
  },
  t_fluoro(g) {
    const frame = std('#d8d3c0', { roughness: 0.6 }), tube = std('#fffbe0', { emissive: '#fff6c8', emissiveIntensity: 1.6, roughness: 0.3 });
    add(g, box(1.7, 0.16, 0.7), frame, 0, TOP + 1.05, 0);
    add(g, new THREE.CylinderGeometry(0.07, 0.07, 1.5, 12), tube, 0, TOP + 0.95, 0.15, 0, 0, Math.PI / 2);
    add(g, new THREE.CylinderGeometry(0.07, 0.07, 1.5, 12), tube, 0, TOP + 0.95, -0.15, 0, 0, Math.PI / 2);
    [-0.6, 0.6].forEach((x) => add(g, new THREE.CylinderGeometry(0.012, 0.012, 0.9, 6), std('#6b6248'), x, TOP + 1.55, 0));
    const glow = add(g, new THREE.ConeGeometry(1.1, 0.95, 32, 1, true), new THREE.MeshBasicMaterial({ color: '#fff6c8', transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide }), 0, TOP + 0.45, 0); glow.castShadow = false;
  },
  t_fedora(g) {
    const m = std('#4a3426', { roughness: 0.85 }), d = std('#2c1f16', { roughness: 0.85 });
    add(g, new THREE.CylinderGeometry(1.0, 1.0, 0.06, 48), d, 0, TOP + 0.02, 0, 0, 0, 0, [1, 1, 0.92]);
    add(g, new THREE.CylinderGeometry(0.5, 0.64, 0.62, 40), m, 0, TOP + 0.35, 0);
    add(g, new THREE.CylinderGeometry(0.645, 0.655, 0.14, 40), std('#141414', { roughness: 0.6 }), 0, TOP + 0.12, 0);
    add(g, box(0.22, 0.1, 0.7), d, 0, TOP + 0.64, 0);
  },
  t_bubble(g) {
    const glass = new THREE.MeshPhysicalMaterial({ color: '#cfeeff', roughness: 0.05, metalness: 0, transparent: true, opacity: 0.28, clearcoat: 1, depthWrite: false, side: THREE.DoubleSide });
    const b = add(g, new THREE.SphereGeometry(1.08, 40, 28), glass, 0, HEAD.y + 0.08, 0); b.castShadow = false; b.renderOrder = 2;
    const hl = add(g, new THREE.SphereGeometry(0.22, 16, 12), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55, depthWrite: false }), -0.45, HEAD.y + 0.62, 0.72, 0, 0, 0.6, [1.4, 0.6, 0.3]); hl.castShadow = false;
    add(g, new THREE.TorusGeometry(0.72, 0.1, 12, 40), std('#9fb8c8', { metalness: 0.5, roughness: 0.3 }), 0, 4.0, 0, Math.PI / 2);
  },
  a_vicesh(g) {
    const lens = std('#ff3d8b', { emissive: '#ff5a3d', emissiveIntensity: 0.6, roughness: 0.1, metalness: 0.3 }), fr = std('#f5f5f5', { roughness: 0.3, metalness: 0.5 });
    [-0.26, 0.26].forEach((x) => { add(g, box(0.46, 0.27, 0.06), lens, x, HEAD.y + 0.1, HEAD.d / 2 + 0.04); add(g, box(0.5, 0.04, 0.07), fr, x, HEAD.y + 0.25, HEAD.d / 2 + 0.04); });
    add(g, box(0.12, 0.04, 0.05), fr, 0, HEAD.y + 0.18, HEAD.d / 2 + 0.04);
    [-1, 1].forEach((sd) => add(g, box(0.05, 0.05, 0.72), fr, sd * 0.68, HEAD.y + 0.18, 0.28));
  },
  a_visor(g) {
    const v = std('#1f6fff', { emissive: '#1f6fff', emissiveIntensity: 0.9, roughness: 0.1, transparent: true, opacity: 0.9 });
    add(g, box(1.42, 0.3, 0.1), v, 0, HEAD.y + 0.12, HEAD.d / 2 + 0.06);
    add(g, box(1.2, 0.05, 0.04), std('#bfe1ff', { emissive: '#9fd0ff', emissiveIntensity: 1 }), 0, HEAD.y + 0.2, HEAD.d / 2 + 0.12);
    [-1, 1].forEach((sd) => add(g, box(0.08, 0.2, 1.1), std('#1a1a22', { roughness: 0.3 }), sd * 0.7, HEAD.y + 0.12, 0.05));
  },
  a_gasmask(g) {
    const m = std('#3b3f36', { roughness: 0.75 }), lens = std('#9fb2a0', { roughness: 0.1, metalness: 0.3 }), k = std('#1d1d1d', { roughness: 0.5 });
    add(g, box(1.12, 0.95, 0.22), m, 0, HEAD.y - 0.08, HEAD.d / 2 + 0.06);
    [-0.3, 0.3].forEach((x) => {
      add(g, new THREE.CylinderGeometry(0.21, 0.21, 0.1, 24), k, x, HEAD.y + 0.1, HEAD.d / 2 + 0.17, Math.PI / 2);
      add(g, new THREE.CylinderGeometry(0.16, 0.16, 0.11, 24), lens, x, HEAD.y + 0.1, HEAD.d / 2 + 0.18, Math.PI / 2);
    });
    add(g, new THREE.CylinderGeometry(0.22, 0.25, 0.42, 24), std('#5c6152', { roughness: 0.6, metalness: 0.2 }), 0, HEAD.y - 0.38, HEAD.d / 2 + 0.32, Math.PI / 2);
    add(g, new THREE.CylinderGeometry(0.2, 0.2, 0.04, 24), k, 0, HEAD.y - 0.38, HEAD.d / 2 + 0.54, Math.PI / 2);
    [-1, 1].forEach((sd) => add(g, box(0.06, 0.16, 1.2), k, sd * 0.68, HEAD.y + 0.05, -0.05));
  },
  a_ring(g) {
    const m = std('#7bff3a', { emissive: '#6cff2a', emissiveIntensity: 1.4, roughness: 0.3 });
    for (let i = 0; i < 4; i++) { const t = add(g, new THREE.TorusGeometry(2.2, 0.07, 10, 40, Math.PI / 2 - 0.14), m, 0, 2.05, 0, Math.PI / 2, 0, i * Math.PI / 2 + 0.07); t.castShadow = false; }
  },
  a_lightbars(g) {
    const m = std('#7cc3ff', { emissive: '#4aa8ff', emissiveIntensity: 1.3, roughness: 0.3 });
    [-1, 1].forEach((sd) => [[-0.45, 2.0], [-0.1, 2.5], [0.25, 2.2], [0.6, 1.7]].forEach(([a, len]) => {
      const px = sd * 0.5, py = 3.6, dx = Math.cos(a) * sd, dy = Math.sin(a);
      add(g, box(len, 0.11, 0.08), m, px + dx * (len / 2 + 0.3), py + dy * (len / 2 + 0.3), -0.75, 0, 0, sd * a);
    }));
  },
  a_star(g) {
    const s = new THREE.Shape();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.17 : 0.4, a = (i / 10) * Math.PI * 2 + Math.PI / 2; const x = Math.cos(a) * r, y = Math.sin(a) * r; i ? s.lineTo(x, y) : s.moveTo(x, y); }
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2 });
    add(g, geo, std('#ffe14d', { emissive: '#ffb800', emissiveIntensity: 0.9, metalness: 0.3, roughness: 0.3 }), 1.15, TOP + 0.75, 0.3, 0, -0.4, 0.2);
    const orbit = add(g, new THREE.TorusGeometry(1.25, 0.015, 6, 64), new THREE.MeshBasicMaterial({ color: '#c9b8ff', transparent: true, opacity: 0.6 }), 0, TOP + 0.65, 0, Math.PI / 2 - 0.25, 0, 0.2); orbit.castShadow = false;
    [[-1.0, TOP + 0.9, 0.4, 0.06], [0.4, TOP + 1.1, -0.8, 0.05], [-0.6, TOP + 0.45, -1.0, 0.045]].forEach(([x, y, z, r]) =>
      add(g, new THREE.SphereGeometry(r, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffffff' }), x, y, z));
  },
  // ---------- Christmas (12 Days of Johnny) ----------
  t_santa(g) {
    const red = std('#d41f2b', { roughness: 0.85 }), fur = std('#f6f6f6', { roughness: 1 });
    add(g, dome(0.88), red, 0, TOP - 0.22, 0, 0, 0, 0, [1, 0.72, 0.97]);
    // the floppy point leans over to one side
    const tip = new THREE.Group(); tip.position.set(0.05, TOP + 0.28, -0.05); tip.rotation.z = -0.75; g.add(tip);
    add(tip, new THREE.ConeGeometry(0.5, 1.05, 32), red, 0, 0.5, 0);
    add(tip, new THREE.SphereGeometry(0.19, 20, 14), fur, 0, 1.05, 0);
    add(g, new THREE.CylinderGeometry(0.93, 0.93, 0.3, 40), fur, 0, TOP - 0.2, 0, 0, 0, 0, [1, 1, 0.98]);
  },
  t_antlers(g) {
    add(g, new THREE.TorusGeometry(0.7, 0.05, 8, 32, Math.PI), std('#3b2a1a'), 0, HEAD.y, 0, 0, 0, 0, [1, 0.96, 1]);
    const m = std('#8a5a2b', { roughness: 0.8 }), j = (p) => add(g, new THREE.SphereGeometry(0.075, 12, 8), m, ...p);
    [-1, 1].forEach((sd) => {
      const b = [sd * 0.42, TOP - 0.02, 0], top = [sd * 0.8, TOP + 0.85, 0], mid = [sd * 0.58, TOP + 0.38, 0], hi = [sd * 0.7, TOP + 0.62, 0];
      stick(g, m, b, top, 0.075); j(top);
      stick(g, m, mid, [sd * 0.3, TOP + 0.78, 0.05], 0.06); j([sd * 0.3, TOP + 0.78, 0.05]);
      stick(g, m, hi, [sd * 1.08, TOP + 0.98, 0], 0.055); j([sd * 1.08, TOP + 0.98, 0]);
      stick(g, m, top, [sd * 0.66, TOP + 1.12, -0.02], 0.05);
      add(g, new THREE.SphereGeometry(0.1, 14, 10), std('#d41f2b', { roughness: 0.3 }), sd * 0.44, TOP + 0.02, 0.06);
    });
  },
  a_rudolph(g) {
    add(g, new THREE.SphereGeometry(0.15, 24, 16), std('#e3101e', { emissive: '#ff1a1a', emissiveIntensity: 0.9, roughness: 0.2 }), 0, HEAD.y - 0.12, HEAD.d / 2 + 0.08);
  },
  a_machete(g) {
    const x = -1.5, z = 0.62;
    add(g, new THREE.CylinderGeometry(0.08, 0.08, 0.45, 12), std('#3a2414', { roughness: 0.8 }), x, 2.05, z);
    add(g, box(0.3, 0.06, 0.1), std('#555', { metalness: 0.6, roughness: 0.4 }), x, 1.8, z);
    const steel = std('#d3d9df', { metalness: 0.35, roughness: 0.3 });
    add(g, box(0.24, 1.4, 0.04), steel, x + 0.03, 1.08, z);
    add(g, box(0.17, 0.28, 0.04), steel, x - 0.01, 0.36, z, 0, 0, -0.45);
  },
  a_candycane(g) {
    const w = std('#ffffff', { roughness: 0.25 }), r = std('#e3101e', { roughness: 0.25 }), x = -1.3, z = 0.6;
    for (let i = 0; i < 10; i++) add(g, new THREE.CylinderGeometry(0.075, 0.075, 0.19, 14), i % 2 ? r : w, x, 0.75 + i * 0.19, z);
    for (let i = 0; i < 6; i++) add(g, new THREE.TorusGeometry(0.22, 0.075, 10, 8, Math.PI / 6), i % 2 ? w : r, x - 0.22, 2.6, z, 0, 0, i * Math.PI / 6);
    add(g, new THREE.CylinderGeometry(0.075, 0.075, 0.16, 14), w, x - 0.44, 2.52, z);
  },
  a_lights(g) {
    const pts = [[0, 4.06, -0.45], [0.72, 4.05, -0.3], [0.74, 4.05, 0.2], [0.62, 3.98, 0.52], [0.3, 3.72, 0.56], [0, 3.64, 0.56], [-0.3, 3.72, 0.56], [-0.62, 3.98, 0.52], [-0.74, 4.05, 0.2], [-0.72, 4.05, -0.3]].map((p) => new THREE.Vector3(...p));
    const path = new THREE.CatmullRomCurve3(pts, true);
    add(g, new THREE.TubeGeometry(path, 96, 0.03, 6, true), std('#1f4d2a'));
    for (let i = 0; i < 14; i++) {
      const p = path.getPoint(i / 14), c = XCOLS[i % 5];
      const b = add(g, new THREE.SphereGeometry(0.075, 12, 10), std(c, { emissive: c, emissiveIntensity: 1.3, roughness: 0.2 }), p.x * 1.04, p.y - 0.07, p.z * 1.04, 0, 0, 0, [1, 1.4, 1]);
      b.castShadow = false;
    }
  },
  a_present(g) {
    const red = std('#d41f2b', { roughness: 0.5 }), gd = std('#ffc928', { roughness: 0.35, metalness: 0.3 });
    add(g, box(1.5, 1.5, 0.9), red, 0, 3.0, -0.98);
    add(g, box(0.26, 1.53, 0.93), gd, 0, 3.0, -0.98);
    add(g, box(1.53, 0.26, 0.93), gd, 0, 3.0, -0.98);
    [-1, 1].forEach((sd) => add(g, new THREE.TorusGeometry(0.2, 0.06, 10, 24), gd, sd * 0.2, 3.9, -0.98, 0, 0, sd * 0.6));
    add(g, new THREE.SphereGeometry(0.1, 12, 8), gd, 0, 3.8, -0.98);
    [-1, 1].forEach((sd) => {
      const strap = std('#9e0f1d', { roughness: 0.6 });
      add(g, box(0.2, 0.06, 1.08), strap, sd * 0.76, 4.03, -0.02);
      add(g, box(0.2, 1.2, 0.06), strap, sd * 0.72, 3.42, 0.53);
    });
  },
  a_beard(g) {
    const m = std('#f6f6f6', { roughness: 1 }), z = HEAD.d / 2;
    add(g, new THREE.SphereGeometry(1, 28, 18), m, 0, HEAD.y - 0.6, z - 0.14, 0, 0, 0, [0.7, 0.54, 0.32]);
    [-1, 1].forEach((sd) => {
      add(g, new THREE.SphereGeometry(1, 16, 10), std('#ffffff', { roughness: 1 }), sd * 0.17, HEAD.y - 0.2, z + 0.12, 0, 0, sd * 0.3, [0.22, 0.08, 0.08]);
    });
  },
  a_wings(g) {
    const s = new THREE.Shape();
    s.moveTo(0, 0); s.bezierCurveTo(0.6, 1.4, 1.8, 1.9, 2.3, 1.2); s.bezierCurveTo(1.9, 1.0, 2.0, 0.6, 1.6, 0.45);
    s.bezierCurveTo(1.7, 0.1, 1.3, -0.1, 1.0, -0.15); s.bezierCurveTo(0.9, -0.5, 0.4, -0.5, 0, 0);
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 });
    const m = std('#ffffff', { roughness: 0.9 });
    add(g, geo, m, 0.25, 3.3, -0.6, 0, -0.45, 0);
    add(g, geo, m, -0.25, 3.3, -0.6, 0, Math.PI + 0.45, 0);
  }
};

// ---------- build an avatar ----------
export async function build(wear, T) {
  const g = new THREE.Group(), skin = wear.skin || '#f5c542';
  const [face, torsoT, armT, legT, backT] = await Promise.all([
    svgTexture(T(wear, 'face'), 256, 232), svgTexture(T(wear, 'torso'), 256, 256),
    svgTexture(T(wear, 'arm'), 96, 256), svgTexture(T(wear, 'leg'), 128, 256), svgTexture(T(wear, 'back') || T(wear, 'torso'), 256, 256)
  ]);
  const skinM = std(skin);
  const tex = (t) => t ? std('#ffffff', { map: t }) : skinM;
  const edge = (t, fb) => std(t && t.userData.edge ? t.userData.edge : fb);
  // head: face printed on the front
  add(g, new RoundedBoxGeometry(HEAD.w, HEAD.h, HEAD.d, 3, 0.16), [skinM, skinM, skinM, skinM, tex(face), skinM], 0, HEAD.y, 0);
  // torso: shirt on front and back, shirt colour on the sides
  const tSide = edge(torsoT, skin);
  add(g, new THREE.BoxGeometry(2, 2, 1), [tSide, tSide, tSide, tSide, tex(torsoT), tex(backT || torsoT)], 0, 3, 0);
  // arms + legs wear the sleeve / pants texture all the way round
  const armM = tex(armT), legM = tex(legT), armTop = edge(armT, skin), legTop = edge(legT, skin);
  [-1.5, 1.5].forEach((x) => add(g, new THREE.BoxGeometry(1, 2, 1), [armM, armM, armTop, skinM, armM, armM], x, 3, 0));
  [-0.5, 0.5].forEach((x) => add(g, new THREE.BoxGeometry(0.98, 2, 1), [legM, legM, legTop, legM, legM, legM], x, 1, 0));
  const cut = COVER[wear.hat], o = { hat: cut != null, clip: cut ? new THREE.Plane(new THREE.Vector3(0, -1, 0), cut) : null };
  g.userData.clip = o.clip ? [o.clip, cut] : null;
  [wear.hat === 't_helmet' || wear.hat === 't_wizard' ? null : wear.hair, wear.hat].concat(wear.acc || []).forEach((id) => { if (MODELS[id]) MODELS[id](g, o); });
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
  return g;
}

function stage(renderer, w, h) {
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#ffffff', '#40364f', 1.6));
  const sun = new THREE.DirectionalLight('#ffffff', 2.2); sun.position.set(4, 9, 7); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 8, bottom: -2 });
  scene.add(sun);
  const rim = new THREE.DirectionalLight('#9fc4ff', 1.1); rim.position.set(-6, 5, -6); scene.add(rim);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(2.6, 48), new THREE.ShadowMaterial({ opacity: 0.35 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const cam = new THREE.PerspectiveCamera(28, w / h, 0.1, 100);
  return { scene, cam };
}
function frame(cam, head) {
  if (head) { cam.position.set(0, HEAD.y + 0.35, 5.2); cam.lookAt(0, HEAD.y + 0.2, 0); }
  else { cam.position.set(0, 3.5, 16.5); cam.lookAt(0, 3.0, 0); }
}

// ---------- live view: drag to spin ----------
export function createView(T) {
  const canvas = document.createElement('canvas'); canvas.className = 'jgav3d';
  canvas.style.cssText = 'width:100%;height:100%;display:block;touch-action:pan-y;cursor:grab';
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.localClippingEnabled = true;
  const { scene, cam } = stage(renderer, 1, 1); frame(cam);
  let model = null, ry = 0.5, vel = 0, drag = false, lastX = 0, idle = 0, alive = true, ver = 0;
  canvas.addEventListener('pointerdown', (e) => { drag = true; lastX = e.clientX; canvas.setPointerCapture(e.pointerId); canvas.style.cursor = 'grabbing'; });
  canvas.addEventListener('pointermove', (e) => { if (!drag) return; const dx = e.clientX - lastX; lastX = e.clientX; vel = dx * 0.012; ry += vel; idle = 0; });
  const up = () => { drag = false; canvas.style.cursor = 'grab'; };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  function size() {
    const r = canvas.getBoundingClientRect(), w = Math.max(1, r.width), h = Math.max(1, r.height);
    if (canvas.width !== Math.round(w * renderer.getPixelRatio()) || canvas.height !== Math.round(h * renderer.getPixelRatio())) {
      renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
    }
  }
  const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;
  function loop(t) {
    if (!alive) return; requestAnimationFrame(loop);
    if (!canvas.isConnected) return;
    size();
    if (!drag) { vel *= 0.94; ry += vel; if (++idle > 120 && !reduce) ry += 0.004; }
    if (model) {
      model.rotation.y = ry; model.position.y = reduce ? 0 : Math.sin(t / 900) * 0.05;
      const c = model.userData.clip; if (c) c[0].constant = c[1] + model.position.y;
    }
    renderer.render(scene, cam);
  }
  requestAnimationFrame(loop);
  return {
    canvas,
    async update(wear) {
      const v = ++ver, g = await build(wear, T);
      if (v !== ver) return;
      if (model) scene.remove(model);
      model = g; scene.add(g);
    },
    dispose() { alive = false; renderer.dispose(); }
  };
}

// ---------- still pictures (item thumbnails, headshots) ----------
let snapR = null, snapS = null;
export async function snapshot(wear, T, opts = {}) {
  const size = opts.size || 160;
  if (!snapR) {
    const c = document.createElement('canvas');
    snapR = new THREE.WebGLRenderer({ canvas: c, antialias: true, alpha: true, preserveDrawingBuffer: true });
    snapR.shadowMap.enabled = true; snapR.outputColorSpace = THREE.SRGBColorSpace; snapR.toneMapping = THREE.ACESFilmicToneMapping; snapR.localClippingEnabled = true;
    snapS = stage(snapR, 1, 1);
  }
  snapR.setPixelRatio(1); snapR.setSize(size, size, false);
  snapS.cam.aspect = 1; snapS.cam.updateProjectionMatrix(); frame(snapS.cam, opts.head);
  const g = await build(wear, T); g.rotation.y = opts.ry != null ? opts.ry : 0.45;
  if (opts.back) g.rotation.y = Math.PI + 0.5;
  snapS.scene.add(g); snapR.render(snapS.scene, snapS.cam);
  const url = snapR.domElement.toDataURL('image/png');
  snapS.scene.remove(g);
  g.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
  return url;
}
