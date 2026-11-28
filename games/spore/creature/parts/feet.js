/**
 * Feet (slot "foot"): attach to legs; control Speed, Jump, Dance. Models: sole toward -y, toes toward +x.
 */
import { THREE, box, by, cone, curved, cyl, leaf, shade, spread, sphere, torus } from "./kit.js";

const pad = (c, r, o = {}) => sphere(r, shade(c, 0.9), { x: r * 0.7, y: -r * 0.2, sy: 0.55, sx: 1.2, ...o }, 14);

const hoof = (c, s) => {
  const col = by(s, 0xd8c8a8, 0xb08a60, 0x6a5040, 0x30304a), r = by(s, 0.17, 0.2, 0.23, 0.27);
  const out = [pad(c, r)];
  if (s === 0) out.push(...[-1, 0, 1].map((z) => sphere(0.045, col, { x: r * 1.55, y: -0.06, z: z * 0.1 }, 8)));
  if (s === 1) out.push(...[-1, 1].map((z) => sphere(0.08, col, { x: r * 1.2, y: -0.07, z: z * 0.09, sy: 0.7 }, 10)));
  if (s >= 2) out.push(cyl(r * 0.95, r * 1.05, 0.16, col, { x: r * 0.8, y: -0.1, rz: 0 }, 16), torus(r * 0.95, 0.025, shade(col, 1.3), { x: r * 0.8, y: 0.0, rz: Math.PI / 2 }));
  if (s === 3) out.push(...spread(6, -0.6, 0.6).map((a) => cone(0.03, 0.14, 0x90b0ff, { x: r * 0.8 + Math.cos(a) * r, y: -0.02, z: Math.sin(a) * r, rz: 1.5 }, 5)), torus(r * 1.1, 0.012, 0x90b0ff, { x: r * 0.8, y: -0.1, rz: Math.PI / 2 }));
  return out;
};

const webbed = (c, s) => {
  const out = [pad(c, 0.1)];
  const n = by(s, 3, 3, 4, 5), L = by(s, 0.26, 0.36, 0.44, 0.52);
  const col = by(s, 0x8ac0a0, 0x60b0c0, 0x4090d0, 0x2060d0), tip = by(s, 0xc0e8d0, 0xa0e0f0, 0x80d0ff, 0x70fff0);
  spread(n, -0.7, 0.7).forEach((a) => out.push(curved([[0.05, -0.05, 0], [L * 0.5, -0.07, Math.sin(a) * L * 0.5], [L, -0.08, Math.sin(a) * L]], 0.03, 0.01, col, tip)));
  const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(L, -L * 0.8); sh.quadraticCurveTo(L * 1.1, 0, L, L * 0.8); sh.lineTo(0, 0);
  out.push({ geometry: new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2).translate(0.05, -0.07, 0), colorAt: () => new THREE.Color(tip) });
  if (s === 3) out.push(...spread(5, -0.7, 0.7).map((a) => sphere(0.03, 0xffffff, { x: L * 0.8, y: -0.05, z: Math.sin(a) * L * 0.8 }, 6)));
  return out;
};

const talonFoot = (c, s) => {
  const col = by(s, 0xd0b890, 0xe0c070, 0xe8a030, 0xff6030), L = by(s, 0.3, 0.38, 0.46, 0.56);
  const out = [pad(c, 0.09)];
  spread(by(s, 3, 3, 4, 4), -0.7, 0.7).forEach((a) => out.push(curved([[0.05, -0.04, 0], [L * 0.5, -0.06, Math.sin(a) * L * 0.45], [L * 0.9, -0.05, Math.sin(a) * L * 0.8], [L, -0.15, Math.sin(a) * L * 0.85]], 0.04, 0.004, col, 0x2a2018, { segments: 14 })));
  out.push(curved([[-0.02, -0.05, 0], [-0.12, -0.08, 0], [-0.17, -0.18, 0]], 0.035, 0.004, col, 0x2a2018));
  if (s === 3) out.push(torus(0.1, 0.02, 0xffa040, { x: 0.02, y: 0.06, rz: Math.PI / 2 }));
  return out;
};

const spring = (c, s) => {
  const col = by(s, 0xd0d0d8, 0xe0c060, 0xf0a0c0, 0x70e0ff);
  const out = [pad(c, 0.14)];
  const turns = by(s, 2, 3, 4, 5), h = by(s, 0.2, 0.28, 0.36, 0.44);
  const pts = []; for (let i = 0; i <= turns * 10; i++) { const t = i / (turns * 10), a = t * turns * Math.PI * 2; pts.push([0.1 + Math.cos(a) * 0.09, 0.05 + t * h, Math.sin(a) * 0.09]); }
  out.push(curved(pts, 0.018, 0.018, col, shade(col, 1.2), { segments: 40 }));
  if (s >= 2) out.push(sphere(0.05, shade(col, 1.2), { x: 0.1, y: 0.1 + h, sy: 0.7 }, 10));
  if (s === 3) out.push(...spread(4, 0, 6.28).map((a) => sphere(0.025, 0xffffff, { x: 0.1 + Math.cos(a) * 0.18, y: 0.2 + 0.1 * Math.sin(a * 2), z: Math.sin(a) * 0.18 }, 6)));
  return out;
};

const sprinter = (c, s) => {
  const col = by(s, shade(c, 0.9), 0x5a5a60, 0x2a2a40, 0xff5a30), L = by(s, 0.3, 0.38, 0.46, 0.58);
  const out = [sphere(0.1, shade(c, 0.9), { x: 0.14, y: -0.02, sx: 1.9, sy: 0.55, sz: 0.9 }, 14)];
  spread(3, -0.08, 0.08).forEach((z) => out.push(cone(0.035, 0.13, 0xf0f0e8, { x: 0.3, y: -0.05, z }, 6)));
  if (s >= 1) out.push(...[-1, 1].map((k) => box(L, 0.03, 0.03, col, { x: L * 0.5, y: -0.09, z: k * 0.09 })));
  if (s >= 2) out.push(...spread(5, -0.12, 0.12).map((z) => cone(0.025, 0.1, shade(col, 1.5), { x: 0.0, y: -0.1, z, rz: Math.PI / 2 + 0.2 }, 4)));
  if (s === 3) out.push(...[-1, 1].map((k) => leaf(0.5, 0.05, 0xff5a30, 0xffe070, { x: -0.1, y: 0.05, z: k * 0.12, rz: 2.8 }, 0.5)));
  return out;
};

const stomper = (c, s) => {
  const col = by(s, shade(c, 0.85), 0x8a7a6a, 0x6a6a74, 0x504058), r = by(s, 0.2, 0.26, 0.32, 0.38);
  const out = [sphere(r, col, { x: r * 0.6, y: -r * 0.2, sy: 0.6, sx: 1.2 }, 14)];
  out.push(...spread(by(s, 3, 3, 4, 5), -0.7, 0.7).map((a) => sphere(r * 0.3, shade(col, 1.25), { x: r * 1.55, y: -r * 0.1, z: Math.sin(a) * r * 0.8, sy: 0.8 }, 8)));
  if (s >= 2) out.push(box(r * 0.5, r * 0.5, r * 1.8, shade(col, 0.8), { x: r * 0.6, y: -r * 0.55 }), ...spread(4, -0.7, 0.7).map((z) => cone(r * 0.15, r * 0.5, 0xe0dcd0, { x: r * 1.1, y: r * 0.1, z: z * r * 1.1, rz: -0.2 }, 5)));
  if (s === 3) out.push(torus(r * 1.0, 0.04, 0xff8a40, { x: r * 0.6, y: -r * 0.55, rz: Math.PI / 2 }), ...spread(5, -1, 1).map((z) => box(0.02, 0.18, 0.02, 0xff8a40, { x: r * 0.6, y: -r * 0.9, z: z * r * 0.7 })));
  return out;
};

const dancer = (c, s) => {
  const col = by(s, 0xf0b0d0, 0xe090e0, 0xc090ff, 0xffe070);
  const out = [sphere(0.08, shade(c, 0.9), { x: 0.14, y: -0.02, sx: 1.8, sy: 0.55 }, 12)];
  out.push(...spread(3, -0.06, 0.06).map((z) => sphere(0.03, col, { x: 0.3, y: -0.03, z }, 6)));
  if (s >= 1) out.push(curved([[0.0, -0.01, 0], [-0.18, 0.1, 0.0], [-0.28, 0.0, 0.12], [-0.32, -0.12, 0.1]], 0.035, 0.01, col, 0xffffff));
  if (s >= 2) out.push(...[-1, 1].map((k) => curved([[0.0, 0.0, k * 0.05], [-0.2, 0.14, k * 0.1], [-0.4, 0.0, k * 0.2]], 0.02, 0.005, col, 0xffffff)), torus(0.08, 0.014, col, { x: 0.0, y: 0.08, rz: Math.PI / 2 }));
  if (s === 3) out.push(...spread(6, 0, 6.28).slice(0, 6).map((a, i) => sphere(0.03, [0xffe070, 0xff70c0, 0x70e0ff][i % 3], { x: Math.cos(a) * 0.3 + 0.1, y: 0.1 + 0.1 * Math.sin(a), z: Math.sin(a) * 0.3 }, 6)), torus(0.1, 0.014, 0xffe070, { x: 0.1, y: 0.0, rz: Math.PI / 2 }));
  return out;
};

const climber = (c, s) => {
  const col = by(s, 0xc0b090, 0x90b070, 0x50b070, 0x30d0a0), L = by(s, 0.28, 0.36, 0.44, 0.54);
  const out = [pad(c, 0.09)];
  spread(by(s, 3, 4, 5, 5), -0.8, 0.8).forEach((a) => {
    const z = Math.sin(a) * L, x = Math.cos(a) * L * 0.8 + 0.05;
    out.push(curved([[0.05, 0, 0], [x * 0.7, 0.02, z * 0.7], [x, -0.02, z]], 0.035, 0.03, col, shade(col, 1.2)), sphere(0.045 + s * 0.006, shade(col, 1.3), { x, y: -0.04, z, sy: 0.45 }, 10));
  });
  if (s === 3) out.push(...spread(5, -0.8, 0.8).map((a) => sphere(0.015, 0xffffff, { x: Math.cos(a) * L * 0.8 + 0.05, y: -0.07, z: Math.sin(a) * L }, 5)));
  return out;
};

const snowshoe = (c, s) => {
  const col = by(s, 0xf0f0ff, 0xe0f0ff, 0xc0e8ff, 0xa0f0ff), W = by(s, 0.16, 0.22, 0.28, 0.34);
  const out = [pad(c, 0.1, { z: 0 })];
  const sh = new THREE.Shape(); sh.absellipse(0, 0, W * 1.3, W, 0, Math.PI * 2);
  out.push({ geometry: new THREE.ExtrudeGeometry(sh, { depth: 0.04, bevelEnabled: false, curveSegments: 20 }).rotateX(Math.PI / 2).translate(W * 0.9, -0.09, 0), colorAt: () => new THREE.Color(col) });
  if (s >= 1) out.push(...spread(4, -0.7, 0.7).map((z) => cone(0.03, 0.12, 0xffffff, { x: W * 2.1, y: -0.08, z: z * W }, 5)));
  if (s >= 2) out.push(torus(W, 0.018, 0x90d0f0, { x: W * 0.9, y: -0.07, rz: Math.PI / 2 }));
  if (s === 3) out.push(...spread(7, 0, 6.28).slice(0, 7).map((a) => cone(0.02, 0.14, 0xffffff, { x: W * 0.9 + Math.cos(a) * W * 1.1, y: -0.06, z: Math.sin(a) * W, rz: 0, ry: -a }, 4)));
  return out;
};

const cloven = (c, s) => {
  const col = by(s, 0x8a7a6a, 0x6a5a4a, 0x4a3a30, 0x2a1a2a), r = by(s, 0.1, 0.12, 0.14, 0.16);
  const out = [];
  out.push(...[-1, 1].map((k) => sphere(r, col, { x: r * 1.1, y: -r * 0.3, z: k * r * 0.9, sx: 1.5, sy: 0.7 }, 12)));
  out.push(sphere(r * 0.9, shade(c, 0.9), { x: r * 0.4, y: -r * 0.1, sy: 0.7 }, 10));
  if (s >= 1) out.push(...[-1, 1].map((k) => sphere(0.04, col, { x: -0.04, y: -0.04, z: k * r * 1.2 }, 6)));
  if (s >= 2) out.push(...[-1, 1].map((k) => cone(0.03, 0.14, 0xe8dfc8, { x: r * 2.2, y: -r * 0.2, z: k * r * 0.9, rz: -0.3 }, 5)));
  if (s === 3) out.push(...[-1, 1].map((k) => torus(r * 1.1, 0.014, 0xff7a40, { x: r * 1.1, y: -r * 0.1, z: k * r * 0.9, rz: Math.PI / 2 })), sphere(0.045, 0xff7a40, { x: -0.02, y: -0.02 }, 8));
  return out;
};


export const FOOT_ROWS = [
  { id: "hoof", names: ["Round Pads", "Toe Pads", "Bounce Hooves", "Thunder Hooves"], desc: ["Soft round pads.", "Padded feet with two little toes.", "Springy hooves with a bounce in them.", "Crackling hooves that ring on the ground."], model: hoof },
  { id: "webbed", names: ["Paddle Toes", "Flipper Feet", "Fan Feet", "Tide Flippers"], desc: ["Toes joined by a little web.", "Wide flippers for paddling.", "Broad fans that push water aside.", "Shimmering flippers that glide."], model: webbed },
  { id: "talon", names: ["Pick Toes", "Perch Talons", "Hunter Talons", "Ember Talons"], desc: ["Long toes with little claws.", "Strong toes that grip anything.", "Powerful talons that spring forward.", "Glowing talons, hot to the touch."], model: talonFoot },
  { id: "spring", names: ["Coil Feet", "Spring Feet", "Boing Feet", "Rocket Springs"], desc: ["A little coil under each foot.", "Bouncy springs.", "Tall springs that launch you high.", "Great glowing coils, full of stored energy."], model: spring },
  { id: "sprinter", names: ["Paw Feet", "Cat Paws", "Racer Paws", "Blaze Paws"], desc: ["Quick little paws.", "Long light paws built for dashing.", "Spiked racing paws.", "Paws trailing a ribbon of flame."], model: sprinter },
  { id: "stomper", names: ["Stump Feet", "Stomper Feet", "Boulder Feet", "Quake Feet"], desc: ["Big flat stumps.", "Heavy stompers with thick toes.", "Armoured boulder feet.", "Massive feet that shake the ground."], model: stomper },
  { id: "dancer", names: ["Twinkle Toes", "Ribbon Toes", "Swirl Toes", "Festival Feet"], desc: ["Dainty feet that tap.", "Feet trailing a bright ribbon.", "Twin ribbons that swirl as you dance.", "A glittering ring of lights follows each step."], model: dancer },
  { id: "climber", names: ["Grip Toes", "Sticky Toes", "Gecko Pads", "Cling Pads"], desc: ["Toes with a little grip.", "Round sticky pads on every toe.", "Big pads that stick to anything.", "Fine-haired pads, wonderfully clingy."], model: climber },
  { id: "snowshoe", names: ["Wide Feet", "Snow Paddles", "Drift Shoes", "Glacier Shoes"], desc: ["Broad feet that don't sink.", "Wide paddles for soft ground.", "Wide webbed shoes with spiked tips.", "Frosty, spiny shoes that skate on anything."], model: snowshoe },
  { id: "cloven", names: ["Split Toes", "Goat Hooves", "Cliff Hooves", "Ember Hooves"], desc: ["Toes split in two.", "Sure-footed little hooves.", "Hooves with sharp front points.", "Dark hooves lit by a glowing core."], model: cloven },
];
