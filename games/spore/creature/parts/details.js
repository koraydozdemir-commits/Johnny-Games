/**
 * Details (slots: back/side/tail/head). Mostly cosmetic; wings give Glide, glands give Sneak.
 */
import { THREE, box, by, cone, curved, gradX, leaf, shade, spread, sphere, torus } from "./kit.js";

const wing = (c, s) => {
  const base = by(s, 0xe0c0a0, 0xd0a080, 0xf0e0f0, 0x60d0b0), tip = by(s, 0xf4dcc0, 0xe8c0a0, 0xffffff, 0xc080ff);
  const out = [];
  const L = by(s, 0.3, 0.55, 0.75, 0.95);
  if (s === 0) out.push(...[-1, 1].map((k) => leaf(L, 0.1, base, tip, { x: 0, y: 0.04, z: k * 0.08, rz: 0.9, rx: k * -0.6 }, 0.5, 0.02)));
  if (s === 1) out.push(...[-1, 1].map((k) => {
    const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.quadraticCurveTo(L * 0.3, L * 0.7, L * 0.9, L * 0.4); sh.lineTo(L * 0.6, L * 0.1); sh.lineTo(L * 0.35, L * 0.2); sh.lineTo(0, 0);
    return { geometry: new THREE.ShapeGeometry(sh).translate(0, 0, 0).rotateX(k > 0 ? 0 : Math.PI).rotateY(k * 0.9), colorAt: gradX(base, tip, 0, L) };
  }));
  if (s === 2) out.push(...[-1, 1].flatMap((k) => spread(7, 0.0, 1.0).map((t, i) => leaf(L * (1 - t * 0.4), 0.07, base, tip, { x: 0, y: 0.05 + t * 0.3, z: k * 0.1, ry: k * (0.9 + t * 0.2), rz: 0.9 - t * 0.7 }, 0.5, 0.02))));
  if (s === 3) out.push(...[-1, 1].flatMap((k) => [...spread(9, 0.0, 1.0).map((t) => leaf(L * (1 - t * 0.35), 0.08, base, tip, { x: 0, y: 0.06 + t * 0.4, z: k * 0.1, ry: k * (0.8 + t * 0.2), rz: 1.0 - t * 0.9 }, 0.5, 0.02)), sphere(0.04, 0xffe070, { x: 0.2, y: 0.4, z: k * 0.5 }, 6)]), torus(0.14, 0.02, 0xffe070, { y: 0.02, rz: Math.PI / 2 }));
  return out;
};

const gland = (c, s) => {
  const col = by(s, 0xc0b090, 0x90a0b0, 0x7080c0, 0x6050c0), glow = by(s, 0xe0d8b0, 0xc0d8f0, 0xa0b8ff, 0xe0a0ff), r = by(s, 0.09, 0.11, 0.13, 0.15);
  const out = [sphere(r, col, { sy: 0.8 }, 14), ...spread(by(s, 2, 3, 4, 6), -0.5, 0.5).map((z) => sphere(0.025, glow, { x: r * 0.8, y: r * 0.3, z: z * r }, 6))];
  if (s >= 2) out.push(torus(r * 0.9, 0.02, glow, { ry: Math.PI / 2 }), ...spread(3, -0.5, 0.5).map((z) => cone(0.025, 0.12, glow, { y: r * 0.8, z: z * r, rz: 0.1 }, 5)));
  if (s === 3) out.push(...spread(6, 0, 6.28).slice(0, 6).map((a) => sphere(0.03, glow, { x: Math.cos(a) * r * 1.8, y: Math.sin(a) * r * 1.8 }, 6)));
  return out;
};

const fins = (c, s) => {
  const col = by(s, 0x80b8d0, 0x60a8d8, 0x4090e0, 0x2070e0), tip = by(s, 0xc0e8f0, 0xa0e0f8, 0x80d8ff, 0x70fff8);
  const L = by(s, 0.34, 0.5, 0.66, 0.82), H = by(s, 0.2, 0.3, 0.4, 0.5);
  const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.quadraticCurveTo(L * 0.2, H, L * 0.5, H * 0.9); sh.quadraticCurveTo(L * 0.8, H * 0.6, L, 0); sh.lineTo(0, 0);
  const out = [{ geometry: new THREE.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: false, curveSegments: 20 }).translate(0, 0, -0.015), colorAt: gradX(col, tip, 0, L) }];
  out.push(...spread(by(s, 3, 4, 6, 8), 0.1, 0.9).map((t) => box(0.012, H * 0.85 * (1 - Math.abs(t - 0.45) * 0.8), 0.04, shade(col, 0.8), { x: L * t, y: H * 0.42 * (1 - Math.abs(t - 0.45) * 0.8) })));
  if (s === 3) out.push(...spread(5, 0.1, 0.9).map((t) => sphere(0.025, 0xffffff, { x: L * t, y: H * 0.8 * (1 - Math.abs(t - 0.45)) , z: 0.03 }, 6)));
  return out;
};

const crest = (c, s) => {
  const base = by(s, 0xe0b070, 0xe06060, 0x60b0e0, 0xff60b0), tip = by(s, 0xffe0a0, 0xffa0a0, 0xc0f0ff, 0xffe070);
  const n = by(s, 3, 5, 7, 9), L = by(s, 0.3, 0.4, 0.55, 0.7);
  const out = spread(n, -0.7, 0.7).map((a, i) => leaf(L * (1 - Math.abs(a) * 0.3), 0.04 + s * 0.008, base, tip, { x: 0, y: 0.02, z: a * 0.1, rz: Math.PI / 2 - a * 0.5, rx: -a * 0.5 }, 0.5, 0.01));
  if (s === 3) out.push(...spread(n, -0.7, 0.7).map((a) => sphere(0.03, 0x60f0ff, { x: -Math.sin(a * 0.5) * L * 0.9, y: Math.cos(a * 0.5) * L * 0.9, z: a * 0.3 }, 6)));
  return out;
};

const frill = (c, s) => {
  const base = by(s, 0xe0b090, 0xe08060, 0xc060a0, 0x7060d0), tip = by(s, 0xffe0c0, 0xffc080, 0xff90d0, 0x90f0ff);
  const R = by(s, 0.3, 0.42, 0.55, 0.7);
  const sh = new THREE.Shape(); sh.absarc(0, 0, R, -Math.PI * 0.7, Math.PI * 0.7, false); sh.lineTo(0, 0);
  const out = [{ geometry: new THREE.ShapeGeometry(sh, 24).rotateY(Math.PI / 2).translate(0, 0, 0), colorAt: gradX(base, tip, -0.1, R) }];
  out.push(...spread(by(s, 5, 7, 9, 11), -Math.PI * 0.6, Math.PI * 0.6).map((a) => cone(0.03, R * 0.5, tip, { x: -0.0, y: Math.cos(a) * R * 0.5, z: Math.sin(a) * R * 0.5, rz: Math.cos(a) * 1.5, rx: -Math.sin(a) * 1.5 }, 4)));
  if (s === 3) out.push(torus(R * 0.7, 0.02, 0xffe070, { ry: Math.PI / 2 }), sphere(0.06, 0x60f0ff, { x: 0.02, y: 0, sx: 0.4 }, 10));
  return out;
};

const plumes = (c, s) => {
  const base = by(s, 0xd8c8a0, 0x80b0c0, 0xe080a0, 0x2a7ad0), tip = by(s, 0xffffff, 0xe0ffe8, 0xffe0f0, 0x40d0a0);
  const n = by(s, 3, 5, 7, 9), L = by(s, 0.4, 0.6, 0.8, 1.0);
  const out = [sphere(0.07, shade(c, 0.9), { sx: 1.3 }, 10)];
  spread(n, -0.5, 0.5).forEach((a) => out.push(leaf(L, 0.045 + s * 0.01, base, tip, { x: 0.03, y: 0.0, z: 0, ry: a * 0.8, rz: 0.3 + Math.abs(a) * 0.2 }, 0.5, 0.01)));
  if (s === 3) out.push(...spread(n, -0.5, 0.5).map((a) => sphere(0.04, 0xf0d040, { x: 0.03 + Math.cos(a * 0.8) * L * 0.8, y: 0.2, z: -Math.sin(a * 0.8) * L * 0.8 }, 8)));
  return out;
};

const glowOrgan = (c, s) => {
  const col = by(s, 0xd0c070, 0x70d0a0, 0x50c0f0, 0xd070ff), r = by(s, 0.07, 0.09, 0.11, 0.13);
  const stalk = by(s, 0.12, 0.22, 0.32, 0.42);
  const out = [curved([[0, 0, 0], [0.04, stalk * 0.5, 0.02], [0.08, stalk, 0]], 0.025, 0.015, shade(c, 0.9), shade(c, 1.1))];
  out.push(sphere(r, col, { x: 0.08, y: stalk + r * 0.6 }, 14), sphere(r * 0.5, 0xffffff, { x: 0.08, y: stalk + r * 0.6 }, 10));
  if (s >= 2) out.push(...spread(4, 0, 6.28).slice(0, 4).map((a) => sphere(0.025, col, { x: 0.08 + Math.cos(a) * r * 1.7, y: stalk + r * 0.6 + Math.sin(a) * r * 1.7 }, 6)));
  if (s === 3) out.push(torus(r * 1.4, 0.014, col, { x: 0.08, y: stalk + r * 0.6, ry: Math.PI / 2 }));
  return out;
};

const gems = (c, s) => {
  const cols = [0xff60a0, 0x60e0ff, 0xffe060, 0xa0ff80];
  const n = by(s, 2, 3, 5, 7);
  const out = spread(n, -0.35, 0.35).map((z, i) => {
    const r = 0.045 + s * 0.012 - Math.abs(z) * 0.04;
    return cone(r, r * 1.8, cols[(i + s) % 4], { x: 0, y: 0.0, z: z * 1.6, rz: Math.PI / 2 - 0.0 }, by(s, 4, 5, 6, 6));
  });
  out.push(sphere(0.06 + s * 0.02, shade(c, 0.9), { sx: 1.1, sy: 0.5, sz: 2.4 }, 12));
  if (s >= 2) out.push(...spread(n, -0.35, 0.35).map((z, i) => torus(0.04 + s * 0.006, 0.008, 0xfff0b0, { x: 0.0, z: z * 1.6, ry: Math.PI / 2 })));
  return out;
};

const sail = (c, s) => {
  const base = by(s, 0xd0a070, 0xe08060, 0x60a0d0, 0xa060e0), tip = by(s, 0xf0d0a0, 0xffc090, 0xa0e0ff, 0xffa0f0);
  const L = by(s, 0.4, 0.55, 0.7, 0.9), H = by(s, 0.25, 0.4, 0.55, 0.7);
  const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.quadraticCurveTo(L * 0.2, H, L * 0.5, H * 0.95); sh.quadraticCurveTo(L * 0.85, H * 0.8, L, 0);
  sh.lineTo(0, 0);
  const out = [{ geometry: new THREE.ExtrudeGeometry(sh, { depth: 0.025, bevelEnabled: false, curveSegments: 20 }).translate(-0.0, 0, -0.012), colorAt: gradX(base, tip, 0, L) }];
  out.push(...spread(by(s, 4, 6, 8, 10), 0.08, 0.92).map((t) => box(0.012, H * (0.85 - Math.abs(t - 0.4) * 0.5), 0.04, shade(base, 0.8), { x: L * t, y: H * (0.42 - Math.abs(t - 0.4) * 0.25) })));
  if (s === 3) out.push(...spread(5, 0.15, 0.85).map((t) => sphere(0.04, 0xffffff, { x: L * t, y: H * 0.7 * (1 - Math.abs(t - 0.4)), z: 0.03 }, 8)));
  return out;
};

const moss = (c, s) => {
  const out = [sphere(0.1 + s * 0.02, 0x6a8a4a, { sy: 0.6, sx: 1.3 }, 12)];
  const n = by(s, 3, 4, 5, 7);
  const cols = [0xff80b0, 0xffe070, 0xa080ff, 0xff9040, 0x80e0ff];
  spread(n, -0.6, 0.6).forEach((a, i) => {
    out.push(curved([[0, 0.02, a * 0.1], [0.03, 0.12 + s * 0.02, a * 0.15], [0.05, 0.2 + s * 0.04, a * 0.2]], 0.014, 0.01, 0x4a8a3a, 0x70b050));
    const r = 0.04 + s * 0.01;
    out.push(sphere(r * 0.5, 0xfff0a0, { x: 0.05, y: 0.22 + s * 0.04, z: a * 0.2 }, 8));
    out.push(...spread(5, 0, 6.28).slice(0, 5).map((p) => sphere(r, cols[(i + s) % 5], { x: 0.05, y: 0.22 + s * 0.04 + Math.cos(p) * r * 1.3, z: a * 0.2 + Math.sin(p) * r * 1.3, sx: 0.5 }, 8)));
  });
  if (s >= 2) out.push(...spread(4, -0.7, 0.7).map((z) => leaf(0.2, 0.05, 0x4a8a3a, 0x80c060, { x: 0.0, y: 0.04, z: z * 0.2, rz: 0.4, rx: z }, 0.5, 0.01)));
  return out;
};


export const DETAIL_ROWS = [
  { id: "wings", slot: "back", names: ["Flap Stubs", "Skin Wings", "Feather Wings", "Aurora Wings"], desc: ["Tiny stubs that flutter.", "Wide leathery wings.", "Soft feathered wings.", "Huge wings of shimmering light."], model: wing },
  { id: "glands", slot: "side", names: ["Musk Glands", "Mist Glands", "Veil Glands", "Shade Glands"], desc: ["Small glands with a faint smell.", "Glands that puff a little mist.", "Glands that cloud the air.", "Glands that bleed a deep shadow."], model: gland },
  { id: "fins", slot: "back", names: ["Ridge Fin", "Back Fin", "Sail Fin", "Wave Fin"], desc: ["A low ridge down the back.", "A neat back fin.", "A tall ribbed fin.", "A shimmering fin that ripples."], model: fins },
  { id: "crest", slot: "head", names: ["Tuft Crest", "Feather Crest", "Fan Crest", "Royal Crest"], desc: ["A little tuft of feathers.", "A row of bright feathers.", "A wide fan of feathers.", "A tall crown of feathers."], model: crest },
  { id: "frill", slot: "head", names: ["Neck Ruff", "Frill", "Sun Frill", "Halo Frill"], desc: ["A small ruff around the neck.", "A scalloped frill.", "A large frill like the rising sun.", "A great frill ringed with light."], model: frill },
  { id: "plumes", slot: "back", rear: true, names: ["Tail Tuft", "Tail Plumes", "Long Plumes", "Peacock Train"], desc: ["A tuft at the end of the tail.", "A spray of soft plumes.", "Long trailing plumes.", "A huge train with watching eyes."], model: plumes },
  { id: "glow", slot: "head", names: ["Glow Bulb", "Lure Light", "Lantern Lure", "Star Lure"], desc: ["A small bulb that glows.", "A lure that bobs gently.", "A bright dangling lantern.", "A lure like a tiny star."], model: glowOrgan },
  { id: "gems", slot: "back", names: ["Gem Studs", "Gem Row", "Crystal Row", "Prism Row"], desc: ["A few shiny studs.", "A row of bright gems.", "A ridge of crystal.", "A ridge of crystals ringed in gold."], model: gems },
  { id: "sail", slot: "back", names: ["Ridge Sail", "Desert Sail", "Sky Sail", "Dream Sail"], desc: ["A low ridged sail.", "A broad warm-coloured sail.", "A tall sail of cool blue.", "A tall violet sail dotted with light."], model: sail },
  { id: "moss", slot: "back", names: ["Moss Patch", "Bud Garden", "Flower Meadow", "Bloom Garden"], desc: ["A patch of soft moss.", "Moss with a few buds.", "A little meadow of flowers.", "A rich garden in full bloom."], model: moss },
];
