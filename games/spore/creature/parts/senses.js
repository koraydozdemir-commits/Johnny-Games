/**
 * Sensory organs: eyes and ears (slot "eye": sits on the upper head, mirrored to the other side).
 * Sight comes from eyes, hearing from ears. Some also give Charm or Pose. Without any eyes the world
 * goes grey and foggy, so the better the eyes, the clearer and further the view.
 */
import { THREE, box, by, cone, curved, cyl, eyeball, gradX, leaf, matrixOf, shade, spread, sphere, torus } from "./kit.js";

const stalk = (len, r0, r1, c, bend = 0.1) => curved([[0, 0, 0], [len * 0.4, bend * 0.5, 0], [len * 0.75, bend, 0], [len, bend * 0.7, 0]], r0, r1, shade(c, 0.9), shade(c, 0.78));

const lantern = (c, s) => {
  const r = by(s, 0.12, 0.17, 0.19, 0.25);
  const out = [sphere(r * 1.1, shade(c, 0.85), { x: -0.02, sx: 0.7, sy: 1, sz: 1 }, 14), ...eyeball(r, by(s, 0x4b7a9a, 0xffd060, 0x60e0d0, 0xb070ff))];
  if (s >= 1) out.push(torus(r * 0.95, 0.018, 0xfff0b0, { x: r * 0.3, ry: Math.PI / 2 }));
  if (s === 2) out.push(...spread(6, 0, Math.PI * 2).slice(0, 6).map((a) => sphere(0.022, 0xe0fffa, { x: r * 0.6, y: Math.cos(a) * r * 0.9, z: Math.sin(a) * r * 0.9 }, 6)));
  if (s === 3) out.push(torus(r * 1.35, 0.025, 0xffe8a8, { x: r * 0.2, ry: Math.PI / 2 }), torus(r * 1.7, 0.012, 0xfff6d8, { x: r * 0.1, ry: Math.PI / 2 }), ...spread(8, 0, Math.PI * 2).slice(0, 8).map((a) => cone(0.018, 0.1, 0xfff0b0, { x: r * 0.2, y: Math.cos(a) * r * 1.6, z: Math.sin(a) * r * 1.6, rz: Math.cos(a) * 1.57, rx: 0 }, 5)));
  return out;
};

const stalkEye = (c, s) => {
  const r = by(s, 0.1, 0.12, 0.13, 0.12);
  const len = by(s, 0.3, 0.5, 0.62, 0.7);
  const out = [stalk(len, 0.04, 0.03, c, 0.06), ...eyeball(r, by(s, 0x4b9fc0, 0x60c070, 0xe09040, 0xd060a0), { x: len + r * 0.4, y: 0.06 })];
  if (s === 2) out.push(stalk(len * 0.8, 0.035, 0.03, c, -0.1), ...eyeball(r, 0xe09040, { x: len * 0.8 + r * 0.4, y: -0.1, z: 0.0 }), sphere(0.05, shade(c, 0.8), { x: 0.0 }));
  if (s === 3) out.push(...[-1, 0, 1].flatMap((k) => [curved([[0, 0, 0], [len * 0.5, 0.05, k * 0.12], [len * 0.9, 0.18, k * 0.26]], 0.035, 0.025, shade(c, 0.9), shade(c, 0.75)), ...eyeball(0.085, 0xd060a0, { x: len * 0.9 + 0.05, y: 0.18, z: k * 0.26 })]), torus(0.07, 0.02, 0xffd878, { x: 0.02, ry: Math.PI / 2 }));
  return out.filter((p, i) => !(s === 3 && i < 2));
};

const compound = (c, s) => {
  const r = by(s, 0.12, 0.17, 0.2, 0.24);
  const col = by(s, 0x3a5a40, 0x2a6a50, 0x9a30a0, 0xd0a020);
  const out = [sphere(r * 0.9, shade(c, 0.8), { x: -0.02, sx: 0.7, sy: 1, sz: 1 })];
  const g = new THREE.IcosahedronGeometry(r, by(s, 0, 1, 1, 2)).scale(0.85, 1, 1);
  out.push({ geometry: g, colorAt: (x, y, z) => new THREE.Color(col).lerp(new THREE.Color(0xffffff), 0.12 + 0.2 * Math.abs(Math.sin((x + y * 3 + z * 5) * 40)) * (s + 1) * 0.25) });
  if (s >= 1) out.push(sphere(r * 0.28, 0xffffff, { x: r * 0.5, y: r * 0.45, z: r * 0.35 }, 8));
  if (s >= 2) out.push(torus(r * 1.0, 0.02, shade(c, 0.6), { x: -0.02, ry: Math.PI / 2 }), ...[-1, 1].map((k) => sphere(r * 0.25, 0xffffff, { x: r * 0.3, y: k * r * 0.2, z: -r * 0.7 }, 8)));
  if (s === 3) out.push(...spread(6, 0, Math.PI * 2).slice(0, 6).map((a) => cone(0.025, 0.1, 0xffd878, { x: 0.0, y: Math.cos(a) * r * 1.0, z: Math.sin(a) * r * 1.0, rz: Math.cos(a) * 1.3, rx: -Math.sin(a) * 1.3 }, 5)));
  return out;
};

const charmEye = (c, s) => {
  const r = by(s, 0.13, 0.17, 0.19, 0.22);
  const iris = by(s, 0x7a5a3a, 0x6a4a3a, 0x3a50a0, 0xb050d0);
  const out = [sphere(r * 1.1, shade(c, 0.85), { x: -0.02, sx: 0.7, sy: 1, sz: 1 }, 14), ...eyeball(r, iris, {}, 0x1a0e0e)];
  if (s >= 1) out.push(...spread(3, -0.5, 0.5).map((k) => ({ ...curved([[0.0, 0.0, k * r * 0.9], [0.02, r * 0.9, k * r * 1.1], [0.06, r * 1.35 + 0.03, k * r * 1.6]], 0.014, 0.003, 0x2a1a24, 0x4a3a44) })));
  if (s >= 2) out.push(...[1, -1].map((k) => sphere(r * 0.12, 0xffffff, { x: r * 0.95, y: -r * 0.2 * k, z: -r * 0.3 }, 6)), ...spread(4, 0, Math.PI * 2).slice(0, 4).map((a) => leaf(0.08, 0.012, 0xfff0a0, 0xffffff, { x: r * 1.0, y: 0.17 + Math.cos(a) * 0.1, z: Math.sin(a) * 0.1, rz: a, ry: Math.PI / 2 })));
  if (s === 3) out.push(...spread(8, 0, Math.PI * 2).slice(0, 8).map((a) => sphere(0.018, a > 3 ? 0xfff0a0 : 0xffc0ff, { x: r * 0.7, y: Math.cos(a) * r * 1.35, z: Math.sin(a) * r * 1.35 }, 6)), torus(r * 1.18, 0.016, 0xffa0f0, { x: r * 0.5, ry: Math.PI / 2 }));
  return out;
};

const slitEye = (c, s) => {
  const r = by(s, 0.12, 0.16, 0.18, 0.2);
  const iris = by(s, 0xc0a030, 0x60d060, 0xf0c020, 0xd8ff60);
  const out = [sphere(r * 1.1, shade(c, 0.8), { x: -0.02, sx: 0.7, sy: 1, sz: 1 }, 14), sphere(r, 0xf6f2dc, {}), sphere(r * 0.82, iris, { x: r * 0.3, sx: 0.6 }), box(0.012, r * 1.2, by(s, 0.04, 0.035, 0.03, 0.05), 0x0a0a0a, { x: r * 0.8 }), sphere(r * 0.12, 0xffffff, { x: r * 0.8, y: r * 0.3, z: r * 0.2 }, 6)];
  out.push(box(r * 0.8, 0.03, r * 2.1, shade(c, 0.6), { x: r * 0.25, y: r * 0.95, rz: by(s, 0, 0.1, 0.2, 0.25) }));
  if (s === 3) out.push(torus(r * 0.85, 0.022, 0xf0ff90, { x: r * 0.75, ry: Math.PI / 2 }), torus(r * 1.1, 0.012, 0xd8ff60, { x: r * 0.7, ry: Math.PI / 2 }));
  return out;
};

const feeler = (c, s) => {
  const col = by(s, 0x6a5a40, 0x8a6a40, 0x4a8a6a, 0x4a6ad0);
  const out = [sphere(0.07, shade(c, 0.8), { sx: 0.7, sy: 1, sz: 1 }, 10)];
  const L = by(s, 0.4, 0.7, 0.8, 0.95);
  for (const k of [-1, 1]) {
    out.push(curved([[0, 0, 0], [L * 0.4, 0.04, k * 0.1], [L * 0.8, 0.16, k * 0.2], [L, 0.32, k * 0.2]], 0.025, 0.008, shade(col, 0.8), col, { segments: 18 }));
    if (s === 1) out.push(...spread(5, 0.2, 0.9).map((t) => sphere(0.03, shade(col, 1.2), { x: L * t, y: t * t * 0.32 + 0.02, z: k * (0.2 * t) }, 6)));
    if (s === 2) out.push(...spread(8, 0.3, 1).flatMap((t) => [leaf(0.18, 0.025, col, 0xffe0f0, { x: L * t, y: t * t * 0.32, z: k * 0.2 * t, rz: 0.9, ry: 0 }, 0.5), leaf(0.18, 0.025, col, 0xffe0f0, { x: L * t, y: t * t * 0.32, z: k * 0.2 * t, rz: -0.2, ry: 0.4 }, 0.5)]));
    if (s === 3) out.push(torus(0.14, 0.015, 0xd0f0ff, { x: L, y: 0.34, z: k * 0.2, rz: 0.4 }), cyl(0.0, 0.14, 0.06, 0x8ab0ff, { x: L - 0.03, y: 0.32, z: k * 0.2, rz: 0.4 }, 16), sphere(0.03, 0xffffff, { x: L, y: 0.34, z: k * 0.2 }, 8));
  }
  return out.slice(0, s === 3 ? undefined : undefined);
};

const leafEar = (c, s) => {
  const L = by(s, 0.28, 0.5, 0.62, 0.9),
    w = by(s, 0.1, 0.14, 0.2, 0.3);
  const col = shade(c, 0.95),
    inner = by(s, 0xe0a0a0, 0xe8a0a8, 0xf0b0b8, 0xffc8d8);
  const out = [sphere(0.07, shade(c, 0.8), { sx: 0.6 }, 10), leaf(L, w, col, shade(c, 1.1), { rx: 0, rz: 0 }, 0.4, 0.03), leaf(L * 0.82, w * 0.7, inner, shade(inner, 1.1), { x: 0.02, y: 0.025, rz: 0 }, 0.4, 0.015)];
  if (s >= 2) out.push(...spread(3, -0.5, 0.5).map((k) => curved([[0.04, 0.03, 0], [L * 0.5, 0.034, k * w * 0.8], [L * 0.92, 0.03, k * w * 0.3]], 0.008, 0.004, shade(c, 0.7), shade(c, 0.9))));
  if (s === 3) out.push(...[-1, 1].map((k) => leaf(L * 0.9, w * 1.2, shade(c, 0.9), 0xd8fff0, { x: 0.03, y: -0.02, z: k * w * 0.4, rx: k * 0.5 }, 0.4, 0.02)), torus(0.06, 0.015, 0xffe8a0, { x: 0.02, ry: Math.PI / 2 }));
  return out;
};

const batEar = (c, s) => {
  const L = by(s, 0.2, 0.6, 0.5, 0.78);
  const out = [sphere(0.07, shade(c, 0.8), { sx: 0.6 }, 10)];
  if (s === 0) out.push(cone(0.1, L, shade(c, 0.9), { rz: 0 }, 10), cone(0.06, L * 0.7, 0xe0a0a0, { x: 0.02, y: 0.03 }, 8));
  if (s === 1) {
    const sh = new THREE.Shape();
    sh.moveTo(0, -0.12); sh.lineTo(L, 0); sh.lineTo(0, 0.12); sh.lineTo(0, -0.12);
    out.push({ geometry: new THREE.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: false }).translate(0, 0, -0.015).rotateX(-Math.PI / 2), colorAt: gradX(shade(c, 0.9), shade(c, 0.7), 0, L) }, leaf(L * 0.75, 0.07, 0xe8a0b0, 0xf0c0c8, { x: 0.02, y: 0.025 }, 0.45, 0.01));
  }
  if (s >= 2) {
    // A dish: a bowl lying on its side, open to the front (-y is forward on top mounts).
    const R = by(s, 0.2, 0.2, 0.26, 0.36);
    out.push(curved([[0, 0, 0], [0.08, 0.02, 0], [0.18, 0.04, 0]], 0.05, 0.04, shade(c, 0.85), shade(c, 0.9)));
    out.push({ geometry: new THREE.SphereGeometry(R, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.5).scale(1, 1.1, 1).translate(0.14 + R, 0.0, 0), colorAt: gradX(shade(c, 0.95), shade(c, 0.75), 0.1, 0.1 + R * 2) });
    out.push({ geometry: new THREE.SphereGeometry(R * 0.93, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.5).scale(1, 1.1, 1).translate(0.14 + R, -0.012, 0), color: 0xe8a8b8 });
  }
  if (s === 3) out.push(...[0.5, 0.7, 0.9].map((k) => torus(0.34 * k, 0.012, 0xfff0d0, { x: 0.5, y: -0.02, rx: Math.PI / 2 })), ...spread(7, -0.5, 0.5).map((k) => box(0.012, 0.012, 0.6, 0x8a5060, { x: 0.5 + k * 0.28, y: -0.02, z: 0 })), sphere(0.05, 0xffe0f0, { x: 0.5, y: -0.02 }, 8));
  return out;
};

const tuftEar = (c, s) => {
  const col = by(s, 0xd8c8a0, 0xc0a070, 0x9a7a50, 0xe0c0a0),
    tip = by(s, 0xfff0d0, 0x6a4a30, 0xf0e8d8, 0xff8a60);
  const out = [sphere(0.07, shade(c, 0.8), { sx: 0.6 }, 10)];
  if (s === 0) out.push(...[-1, 0, 1].map((k) => curved([[0, 0, k * 0.04], [0.14, 0.02, k * 0.08], [0.26, 0.0, k * 0.14]], 0.04, 0.004, col, tip)));
  if (s === 1) out.push(cone(0.1, 0.4, shade(c, 0.9), {}, 10), ...[-1, 0, 1].map((k) => curved([[0.36, 0, 0], [0.46, 0.0, k * 0.03], [0.56, 0.02, k * 0.08]], 0.02, 0.004, tip, 0x3a2a20)), cone(0.06, 0.28, 0xe0a0a0, { x: 0.02, y: 0.03 }, 8));
  if (s === 2) out.push(cone(0.09, 0.3, shade(c, 0.92), {}, 10), ...spread(5, -0.14, 0.14).map((k, i) => leaf(0.36 - Math.abs(k) * 0.9, 0.03, col, tip, { x: 0.12, y: 0.0, z: k * 0.6, rz: 0.0, ry: k * 2.2 }, 0.5, 0.02)));
  if (s === 3) out.push(cone(0.08, 0.24, shade(c, 0.9), {}, 10), ...spread(7, -0.9, 0.9).map((k, i) => leaf(0.62 - Math.abs(k) * 0.18, 0.045, i % 2 ? 0xffa060 : 0xff6a50, 0xfff0a0, { x: 0.1, y: -0.02, z: 0.0, rz: k * 0.25, ry: k * 0.95 }, 0.5, 0.02)), sphere(0.045, 0xffe090, { x: 0.12 }, 8));
  return out;
};

const gemEye = (c, s) => {
  const r = by(s, 0.07, 0.11, 0.12, 0.16);
  const col = by(s, 0xff7ab0, 0x7ad0ff, 0xa070ff, 0xffe070);
  const out = [sphere(r * 1.3, shade(c, 0.85), { x: -0.03, sx: 0.5 }, 12)];
  const gem = (rr, x, y, z, rot = 0) => ({ geometry: new THREE.OctahedronGeometry(rr, 0).scale(1.4, 1, 1), colorAt: (px, py) => new THREE.Color(col).lerp(new THREE.Color(0xffffff), 0.3 + 0.4 * Math.abs(Math.sin((px + py) * 18))), matrix: matrixOf({ x, y, z, rz: rot }) });
  if (s === 0) out.push(gem(r, r * 0.8, 0, 0));
  if (s === 1) out.push(gem(r, r * 0.9, 0, 0), torus(r * 1.35, 0.016, 0xfff0c0, { x: r * 0.2, ry: Math.PI / 2 }), ...spread(4, 0, Math.PI * 2).slice(0, 4).map((a) => sphere(0.02, 0xffffff, { x: r * 1.2, y: Math.cos(a) * r * 1.5, z: Math.sin(a) * r * 1.5 }, 6)));
  if (s === 2) out.push(gem(r * 1.2, r * 1.2, 0, 0), gem(r * 0.7, r * 0.9, r * 1.1, r * 1.0, 0.4), gem(r * 0.7, r * 0.9, -r * 0.9, -r * 1.1, -0.4), gem(r * 0.55, r * 0.8, r * 1.3, -r * 0.9, 0.9));
  if (s === 3) out.push(...eyeball(r * 1.1, col, { x: r * 1.5 }), torus(r * 2.0, 0.02, 0xffe8a0, { x: r * 1.5, ry: Math.PI / 2 }), torus(r * 2.0, 0.02, 0xffe8a0, { x: r * 1.5, rx: Math.PI / 2 }), torus(r * 2.4, 0.012, 0xfff6d0, { x: r * 1.5, ry: Math.PI / 2, rx: 0.9 }), ...spread(3, 0, Math.PI * 2).slice(0, 3).map((a) => gem(r * 0.45, r * 1.5, Math.cos(a) * r * 2.0, Math.sin(a) * r * 2.0)));
  return out;
};


export const SENSE_ROWS = [
  { id: "lantern", names: ["Button Eyes", "Lantern Eyes", "Prism Eyes", "Halo Gaze"], desc: ["Two plain round eyes.", "Big glassy eyes that gather light.", "Faceted eyes that split the world into colour.", "Great ringed eyes that glow softly. Nothing hides from them."], model: lantern },
  { id: "periscope", names: ["Peeper Stalks", "Periscope Eyes", "Swivel Scopes", "Crown Scopes"], desc: ["Eyes on little stalks.", "Long stalks that look over the grass.", "Forked stalks that watch two ways at once.", "A crown of eyes. Very hard to sneak past."], model: stalkEye },
  { id: "mosaic", names: ["Dot Eyes", "Mosaic Eyes", "Facet Domes", "Jewel Domes"], desc: ["Small dark domes that catch movement.", "Faceted eyes with a wide view.", "Big domes that see all around.", "Gleaming jewel eyes that spot everything."], model: compound },
  { id: "dazzle", names: ["Soft Eyes", "Doe Eyes", "Starry Eyes", "Dazzle Eyes"], desc: ["Round gentle eyes.", "Big eyes with long lashes that no one can say no to.", "Sparkling eyes full of stars.", "Eyes that glitter like a night sky."], model: charmEye },
  { id: "hunter", names: ["Slit Eyes", "Cat Eyes", "Hawk Eyes", "Night Eyes"], desc: ["Narrow eyes that squint at distant things.", "Green eyes that see in the gloom.", "A stern brow over eyes that never miss.", "Glowing eyes that turn night into day."], model: slitEye },
  { id: "feelers", names: ["Twitchers", "Feelers", "Plume Antennae", "Radar Antennae"], desc: ["Tiny twitching feelers.", "Long antennae that sense the air.", "Feathery antennae that taste the wind.", "Dish-tipped antennae that map the whole area."], model: feeler },
  { id: "leafear", names: ["Small Ears", "Leaf Ears", "Fan Ears", "Great Fans"], desc: ["Small round ears.", "Wide ears that catch every rustle.", "Veined fans that turn toward any sound.", "Enormous ears. You can hear a heartbeat a hill away."], model: leafEar },
  { id: "bat", names: ["Nub Ears", "Bat Ears", "Dish Ears", "Echo Dishes"], desc: ["Pointed little ears.", "Tall ears, folded and sharp.", "Cupped dishes that gather sound.", "Great ringed dishes that hear the whole valley."], model: batEar },
  { id: "tuft", names: ["Tufts", "Tuft Ears", "Feather Tufts", "Plume Ears"], desc: ["Fluffy tufts that twitch at sounds.", "Pointed ears topped with dark tufts.", "Owl-like tufts that fan out.", "Plumes of fire-bright feathers that turn heads."], model: tuftEar },
  { id: "gem", names: ["Brow Gem", "Sparkle Eye", "Crystal Eye", "Seer Eye"], desc: ["A tiny gem set in the brow.", "A cut gem that glitters in the light.", "A cluster of crystals that hum faintly.", "A floating eye in rings of light that sees everything."], model: gemEye },
];
