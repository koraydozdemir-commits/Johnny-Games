/**
 * Graspers: hands that go on the ends of arms (slot "hand"). They unlock Strike (every grasper gives
 * some) and Pose. Models point along +x, with fingers curling down (-y).
 */
import { THREE, box, by, cone, curved, cyl, digit, gradX, leaf, palm, shade, spread, sphere, torus } from "./kit.js";

const skin = (c, k = 0.95) => shade(c, k);

const nimble = (c, s) => {
  const out = [palm(skin(c), by(s, 0.13, 0.14, 0.15, 0.15))];
  if (s === 0) out.push(...[-1, 0, 1].map((z) => sphere(0.055, skin(c, 0.85), { x: 0.2, y: -0.03, z: z * 0.09, sy: 0.8 }, 10)));
  if (s === 1) out.push(...[-1, 0, 1].map((z) => digit(z * 0.07, 0.22, 0.035, skin(c), skin(c, 0.8), 0.4, z * 0.02)));
  if (s === 2) out.push(...[-1.5, -0.5, 0.5, 1.5].map((z) => digit(z * 0.055, 0.36, 0.028, skin(c), skin(c, 0.8), 0.7, z * 0.03)), digit(-0.12, 0.2, 0.03, skin(c), skin(c, 0.8), 0.5, -0.1));
  if (s === 3) out.push(...spread(6, -0.12, 0.12).flatMap((z) => [digit(z, 0.42, 0.02, skin(c), 0xffe0f0, 0.9, z * 0.4, 0.008, { segments: 18 }), sphere(0.02, 0xfff0a0, { x: 0.42, y: -0.32, z: z * 1.4 }, 6)]), torus(0.13, 0.012, 0xffe8a0, { x: 0.12, ry: Math.PI / 2 }));
  return out;
};

const clawRow = (c, s) => {
  const col = by(s, 0xd8ccb0, 0xe8e0c8, 0xd0c0a0, 0x3a2030),
    tip = by(s, 0xffffff, 0xffffff, 0xfff0d8, 0xff4a4a);
  const out = [palm(skin(c), 0.14)];
  const n = by(s, 3, 3, 4, 4),
    L = by(s, 0.26, 0.4, 0.5, 0.66);
  spread(n, -0.11, 0.11).forEach((z, i) => out.push(curved([[0.12, 0.0, z], [0.12 + L * 0.45, 0.0, z], [0.12 + L * 0.85, -L * 0.28, z], [0.12 + L, -L * (s === 3 ? 0.8 : 0.55), z]], by(s, 0.045, 0.05, 0.055, 0.07), 0.004, col, tip, { segments: 16 })));
  if (s >= 2) out.push(...[-1, 1].map((k) => curved([[0.1, 0.06, k * 0.14], [0.22, 0.16, k * 0.2], [0.3, 0.1, k * 0.24]], 0.03, 0.004, col, tip)));
  if (s === 3) out.push(torus(0.15, 0.02, 0x7a2a3a, { x: 0.04, ry: Math.PI / 2 }), ...[-1, 1].map((k) => cone(0.04, 0.2, 0x3a2030, { x: 0.0, y: 0.12, z: k * 0.1, rz: 0.9 }, 6)));
  return out;
};

const pincer = (c, s) => {
  const col = by(s, 0xd89a6a, 0xd05a3a, 0xa03a2a, 0x5a2a4a),
    tip = by(s, 0xf0c8a0, 0xf09a6a, 0xe07a50, 0xc070a0);
  const L = by(s, 0.34, 0.5, 0.6, 0.78),
    W = by(s, 0.08, 0.13, 0.16, 0.2);
  const out = [palm(skin(c, 0.9), 0.15)];
  // A fixed thumb and a moving finger, both curved toward each other.
  out.push(curved([[0.1, 0, W * 0.8], [0.1 + L * 0.5, -0.02, W * 1.0], [0.1 + L * 0.9, 0, W * 0.5], [0.1 + L, 0, 0.0]], W * 0.9, 0.012, col, tip, { segments: 18 }));
  out.push(curved([[0.1, 0, -W * 0.8], [0.1 + L * 0.5, 0.0, -W * 1.0], [0.1 + L * 0.85, 0, -W * 0.55], [0.1 + L * 0.95, 0, -0.01]], W * 0.7, 0.012, col, tip, { segments: 18 }));
  if (s >= 2) out.push(...spread(4, 0.18, L * 0.85).flatMap((x) => [cone(0.02, 0.07, 0xfff0d8, { x: x + 0.1, y: 0, z: W * 0.1, rz: 0, ry: -1.4 }, 5), cone(0.02, 0.07, 0xfff0d8, { x: x + 0.1, y: 0, z: -W * 0.1, rz: 0, ry: 1.4 }, 5)]));
  if (s === 3) out.push(...spread(5, 0.12, 0.55).flatMap((x) => [cone(0.035, 0.14, 0xe8d0f0, { x, y: W * 0.9, z: W * 0.8, rz: 1.1 }, 5), cone(0.035, 0.14, 0xe8d0f0, { x, y: W * 0.9, z: -W * 0.8, rz: 1.1 }, 5)]), torus(0.16, 0.022, 0xd0a0e0, { x: 0.06, ry: Math.PI / 2 }));
  return out;
};

const bladeArm = (c, s) => {
  const L = by(s, 0.34, 0.6, 0.76, 1.0),
    w = by(s, 0.07, 0.1, 0.12, 0.1);
  const col = by(s, 0xc8bca0, 0xb0c0a0, 0xa0d070, 0xdfe8f0),
    tip = by(s, 0xffffff, 0xf4ffe0, 0xe8ffc0, 0xffffff);
  const out = [palm(skin(c, 0.9), 0.12)];
  const sh = new THREE.Shape();
  sh.moveTo(0, -w * 0.6);
  sh.quadraticCurveTo(L * 0.5, -w * 1.2, L, by(s, -0.06, -0.14, -0.2, -0.36));
  sh.quadraticCurveTo(L * 0.62, w * 0.2, 0, w * 0.6);
  out.push({ geometry: new THREE.ExtrudeGeometry(sh, { depth: 0.035, bevelEnabled: false, curveSegments: 18 }).translate(0, 0, -0.018).translate(0.08, 0, 0), colorAt: gradX(col, tip, 0, L) });
  if (s >= 2) out.push(...spread(s === 2 ? 5 : 3, 0.2, L * 0.8).map((x) => cone(0.025, 0.08, tip, { x: x + 0.08, y: w * 0.2 - x * 0.1, z: 0, rz: Math.PI / 2 + 0.3 }, 4)));
  if (s === 1) out.push(cone(0.04, 0.2, col, { x: 0.12, y: 0.1, z: 0, rz: 1.0 }, 6));
  if (s === 3) out.push(...[-1, 1].map((k) => box(0.8, 0.012, 0.012, 0xffffff, { x: 0.5, y: -0.07, z: k * 0.012, rz: -0.15 })), torus(0.12, 0.018, 0x8a8ad0, { x: 0.04, ry: Math.PI / 2 }), sphere(0.045, 0x8a8ad0, { x: 0.08, y: 0.12 }, 8));
  return out;
};

const mitt = (c, s) => {
  const out = [];
  if (s === 0) out.push(leaf(0.4, 0.14, skin(c, 0.92), skin(c, 0.8), { x: 0.0, y: -0.02, rz: 0 }, 0.5, 0.05), ...[-1, 0, 1].map((z) => sphere(0.03, 0xe8b8c0, { x: 0.38, y: 0, z: z * 0.08 }, 6)));
  if (s === 1) out.push(palm(skin(c), 0.18), ...spread(4, -0.14, 0.14).map((z) => sphere(0.05, 0xe8b8c0, { x: 0.26, y: -0.02, z, sy: 0.8 }, 8)), sphere(0.09, 0xe8b8c0, { x: 0.17, y: -0.1, sy: 0.5, sz: 1.2 }, 10));
  if (s === 2) out.push(palm(skin(c), 0.14), ...spread(5, -0.2, 0.2).flatMap((z) => [digit(z * 0.4, 0.44, 0.022, skin(c), 0xffc0e0, 0.5, z * 0.7), leaf(0.2, 0.03, 0xff90c0, 0xffe0f0, { x: 0.36, y: -0.1, z: z * 1.1, rz: -0.5 }, 0.5)]));
  if (s === 3) out.push(palm(skin(c), 0.15), ...spread(5, -0.22, 0.22).flatMap((z, i) => [digit(z * 0.4, 0.52, 0.02, skin(c), 0xffe0f0, 0.45, z * 0.8, 0.008), torus(0.03, 0.007, 0xffe070, { x: 0.28, y: -0.1, z: z * 0.5 }), sphere(0.03, i % 2 ? 0x60e0ff : 0xff70c0, { x: 0.5, y: -0.2, z: z * 1.1 }, 8)]));
  return out;
};

const tentacleHand = (c, s) => {
  const n = by(s, 2, 3, 5, 6),
    L = by(s, 0.35, 0.55, 0.7, 0.85);
  const col = by(s, 0xd070a0, 0xc060a0, 0x9060c0, 0x5a50b0),
    tip = by(s, 0xff90c0, 0xffa0d0, 0xd0a0ff, 0x60e0ff);
  const out = [palm(skin(c, 0.9), 0.12)];
  spread(n, -0.14, 0.14).forEach((z, i) => {
    out.push(curved([[0.1, 0, z * 0.5], [0.1 + L * 0.4, 0.05 * (i % 2 ? -1 : 1), z], [0.1 + L * 0.7, -0.14, z * 1.3], [0.1 + L, -0.05 - 0.15 * (i % 2), z * 1.5]], by(s, 0.045, 0.05, 0.055, 0.07), 0.008, col, tip, { segments: 20, sway: 0.0 }));
    if (s >= 2) out.push(...spread(4, 0.3, 0.85).map((t) => sphere(0.022 + s * 0.004, 0xffe0f0, { x: 0.1 + L * t, y: -0.14 * t * t - 0.03, z: z * (0.5 + t), sx: 1.0 }, 6)));
  });
  if (s === 3) out.push(...spread(n, -0.14, 0.14).map((z, i) => sphere(0.035, 0x90f0ff, { x: 0.1 + L, y: -0.05 - 0.15 * (i % 2), z: z * 1.5 }, 8)));
  return out;
};

const fist = (c, s) => {
  const r = by(s, 0.17, 0.21, 0.28, 0.34);
  const col = by(s, shade(c, 0.9), 0x8a8a90, 0x6a6a70, 0x4a4048);
  const out = [sphere(r, col, { x: r * 0.8, sy: 0.9 }, 16)];
  if (s >= 1) out.push(...spread(4, -r * 0.7, r * 0.7).map((z) => sphere(r * 0.28, shade(col, 1.15), { x: r * 1.55, y: 0.0, z }, 8)));
  if (s === 2) out.push(box(r * 1.6, r * 1.5, r * 1.9, 0x7a7a80, { x: r * 1.6, y: 0.0 }), ...[-1, 1].map((k) => box(r * 0.5, r * 1.7, r * 0.2, 0xa0a0a8, { x: r * 1.6, y: 0.0, z: k * r * 0.95 })));
  if (s === 3) out.push(...spread(6, 0, Math.PI * 2).slice(0, 6).map((a) => cone(r * 0.2, r * 0.8, 0x6a5a58, { x: r * 1.1, y: Math.cos(a) * r * 0.9, z: Math.sin(a) * r * 0.9, rz: Math.cos(a) * 1.0, rx: -Math.sin(a) * 1.0 }, 5)), ...spread(5, 0.2, 1.2).map((t) => box(0.015, r * 0.5, 0.015, 0xff7a30, { x: r * 1.55, y: (t - 0.7) * r * 0.9, z: t * r * 0.3, rx: t })), torus(r * 0.7, 0.03, 0xff8a40, { x: r * 1.6, ry: Math.PI / 2 }));
  return out;
};

const talonHand = (c, s) => {
  const col = by(s, 0x5a4a3a, 0x8a6a40, 0xd8a840, 0x4a70d0),
    tip = by(s, 0x1a1512, 0x3a2a1a, 0x2a2a2a, 0xe0f8ff);
  const L = by(s, 0.3, 0.38, 0.46, 0.55);
  const out = [palm(skin(c, 0.85), 0.13)];
  spread(by(s, 3, 4, 4, 5), -0.12, 0.12).forEach((z) => out.push(curved([[0.1, 0.0, z], [0.1 + L * 0.5, 0.02, z * 1.1], [0.1 + L * 0.9, -L * 0.15, z * 1.2], [0.1 + L, -L * 0.45, z * 1.2]], by(s, 0.04, 0.045, 0.05, 0.055), 0.005, col, tip, { segments: 14 })));
  if (s >= 2) out.push(...spread(6, -0.1, 0.1).map((z) => leaf(0.2, 0.03, 0xf0e8d8, 0xb09070, { x: -0.1, y: 0.04, z, rz: 0.4 }, 0.5)));
  if (s === 3) out.push(...spread(5, -0.14, 0.14).map((z) => box(0.2, 0.012, 0.012, 0x90e0ff, { x: 0.3, y: 0.06, z: z * 1.3 })), torus(0.13, 0.018, 0x90e0ff, { x: 0.06, ry: Math.PI / 2 }));
  return out;
};

const featherHand = (c, s) => {
  const out = [palm(skin(c), 0.11)];
  const n = by(s, 3, 5, 7, 9),
    L = by(s, 0.34, 0.45, 0.58, 0.8);
  const base = by(s, 0xd8c8a0, 0x8ab0a0, 0xe0a0c0, 0x2a7ad0),
    tip = by(s, 0xffffff, 0xe0ffe8, 0xfff0f8, 0x40d0a0);
  spread(n, -by(s, 0.5, 0.7, 0.9, 1.1), by(s, 0.5, 0.7, 0.9, 1.1)).forEach((k, i) => {
    out.push(leaf(L, by(s, 0.03, 0.035, 0.05, 0.06), base, tip, { x: 0.08, y: 0, z: 0, ry: k * 1.0 }, 0.45, 0.02));
    if (s === 3) out.push(sphere(0.03, 0xf0d040, { x: 0.08 + Math.cos(k) * L * 0.72, y: 0.012, z: -Math.sin(k) * L * 0.72 }, 8), sphere(0.018, 0x1a3a7a, { x: 0.08 + Math.cos(k) * L * 0.72, y: 0.02, z: -Math.sin(k) * L * 0.72 }, 6));
  });
  return out;
};

const spikeFist = (c, s) => {
  const r = by(s, 0.17, 0.19, 0.2, 0.24);
  const col = by(s, shade(c, 0.9), 0x8a6a50, 0x7a7a88, 0x5a4a60);
  const out = [sphere(r, col, { x: r * 0.8, sy: 0.9 }, 16)];
  const ring = (n, len, rr, x, color, y0 = 0) => spread(n, 0, Math.PI * 2).slice(0, n).map((a) => cone(rr, len, color, { x, y: Math.cos(a) * r * 0.85 + y0, z: Math.sin(a) * r * 0.85, rz: Math.cos(a) * 1.3 - 0.0, rx: -Math.sin(a) * 1.3 }, 5));
  if (s === 0) out.push(...spread(5, 0, Math.PI * 2).slice(0, 5).map((a) => sphere(0.04, 0xe8dfc8, { x: r * 1.7, y: Math.cos(a) * r * 0.5, z: Math.sin(a) * r * 0.5 }, 6)));
  if (s === 1) out.push(...ring(6, 0.18, 0.04, r * 1.2, 0xe8dfc8), cone(0.05, 0.22, 0xe8dfc8, { x: r * 1.7, rz: 0 }, 6));
  if (s === 2) out.push(...ring(8, 0.28, 0.045, r * 1.1, 0xdfe0ea), cyl(r * 0.9, r * 0.9, 0.12, 0x5a5a6a, { x: -0.04 }, 18), cone(0.06, 0.34, 0xf0f0ff, { x: r * 1.7 }, 6));
  if (s === 3) out.push(...ring(8, 0.3, 0.04, r * 0.9, 0xff90a0), ...ring(8, 0.24, 0.035, r * 1.4, 0xffc0c0, 0.0).map((p) => p), ...[-1, 1].map((k) => cone(0.05, 0.3, 0xff6a80, { x: r * 1.6, z: k * 0.1, rz: 0 }, 5)), torus(r * 1.0, 0.03, 0x3a2a40, { x: 0.0, ry: Math.PI / 2 }));
  return out;
};


export const HAND_ROWS = [
  { id: "nimble", names: ["Soft Paws", "Finger Paws", "Clever Hands", "Weaver Hands"], desc: ["Simple padded hands.", "Little fingers that can hold and poke.", "Long bendy fingers that gesture beautifully.", "Many fine fingers, weaving signals through the air."], model: nimble },
  { id: "claw", names: ["Hook Claws", "Raptor Claws", "Slasher Claws", "Reaper Claws"], desc: ["Curved claws for scratching and climbing.", "Long sickle claws that slash.", "A fist of long curved blades.", "Dark scythe claws that gleam red at the tips."], model: clawRow },
  { id: "pincer", names: ["Nip Pincers", "Crab Pincers", "Crusher Claws", "Titan Pincers"], desc: ["Tiny pincers that nip.", "Chunky pincers that clamp down hard.", "Toothed crushers that crack shells.", "Huge spiked pincers. Nothing escapes."], model: pincer },
  { id: "blade", names: ["Thorn Blades", "Scythes", "Mantis Blades", "Gleam Scythes"], desc: ["Sharp thorns at the wrist.", "Curved scythes that fold close.", "Saw-edged mantis blades.", "Long, gleaming blades thin as thought."], model: bladeArm },
  { id: "mitt", names: ["Flipper Mitts", "Padded Mitts", "Dancer Hands", "Grace Hands"], desc: ["Flat paddles that wave about.", "Soft round mitts with little toes.", "Fan-like hands with ribbons to wave.", "Long elegant fingers laced with jewels."], model: mitt },
  { id: "tentacle", names: ["Wriggle Tips", "Tentacle Hands", "Octo Arms", "Kraken Grips"], desc: ["Two wiggly tips that curl round things.", "Three supple tentacles.", "Five tentacles lined with suckers.", "Six great tentacles, tipped with glowing light."], model: tentacleHand },
  { id: "fist", names: ["Knuckle Fists", "Stone Fists", "Hammer Fists", "Quake Fists"], desc: ["Round fists that thump.", "Knuckled fists as hard as rock.", "Great blocky hammers.", "Cracked fists that glow with the force of a quake."], model: fist },
  { id: "talon", names: ["Pick Talons", "Hawk Grips", "Eagle Talons", "Thunder Talons"], desc: ["Sharp toes for picking and holding.", "Curved grips that hold on tight.", "Feathered wrists over great golden talons.", "Crackling blue talons that spark on a strike."], model: talonHand },
  { id: "plume", names: ["Feather Tips", "Quill Hands", "Plume Hands", "Peacock Hands"], desc: ["Three feathers at the wrist.", "A neat fan of quills.", "A wide fan of soft plumes.", "A huge shimmering fan with watching eyes."], model: featherHand },
  { id: "spikefist", names: ["Stud Fists", "Thorn Gloves", "Spike Gauntlets", "Hedgehog Gauntlets"], desc: ["Round fists with hard studs.", "Fists bristling with thorns.", "Armoured gauntlets with long spikes.", "A fist covered in dense spikes."], model: spikeFist },
];
