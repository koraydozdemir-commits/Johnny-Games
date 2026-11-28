/**
 * Weapons (slots: head/back/side/tail). Give Bite / Charge / Strike / Spit. Models: +x outward, +y up.
 */
import { THREE, box, by, cone, curved, cyl, gradX, shade, spread, sphere, torus } from "./kit.js";

const horn = (c, s) => {
  const col = by(s, 0xe0d4b8, 0xb8a888, 0xe8e0d0, 0x6a4a30), tip = by(s, 0xffffff, 0xf0e8d0, 0xffffff, 0xf0d060);
  const out = [];
  if (s === 0) out.push(...[-1, 1].map((k) => cone(0.07, 0.24, col, { x: 0, y: 0.04, z: k * 0.1, rz: 0.3, rx: k * -0.3 }, 8)));
  if (s === 1) out.push(...[-1, 1].map((k) => curved([[0, 0.02, k * 0.1], [0.1, 0.16, k * 0.28], [0.3, 0.1, k * 0.36], [0.38, -0.08, k * 0.26]], 0.09, 0.015, col, tip, { segments: 24 })));
  if (s === 2) out.push(...[-1, 1].map((k) => curved([[0, 0.0, k * 0.1], [0.2, 0.2, k * 0.14], [0.5, 0.4, k * 0.14], [0.8, 0.52, k * 0.1]], 0.07, 0.006, col, tip, { segments: 24 })), cone(0.06, 0.3, col, { x: 0.05, y: 0.05, rz: 1.0 }, 6));
  if (s === 3) {
    out.push(...[-1, 1].flatMap((k) => {
      const main = curved([[0, 0, k * 0.12], [0.1, 0.3, k * 0.2], [0.3, 0.6, k * 0.35], [0.6, 0.8, k * 0.5]], 0.06, 0.01, col, tip, { segments: 24 });
      const t = [0.3, 0.5, 0.7, 0.9].map((u, i) => cone(0.025, 0.2 + i * 0.03, tip, { x: 0.05 + u * 0.5, y: 0.2 + u * 0.55, z: k * (0.16 + u * 0.34), rz: 0.4, rx: k * -0.6 }, 5));
      return [main, ...t];
    }), torus(0.12, 0.03, 0xf0d060, { x: 0.0, y: 0.06, rz: Math.PI / 2 }));
  }
  return out;
};

const spineSet = (c, s) => {
  const n = by(s, 3, 5, 7, 9), col = by(s, 0xe0d4b8, 0xd0c0a0, 0xe8e0e8, 0x60e0ff), L = by(s, 0.2, 0.3, 0.4, 0.5);
  const out = [];
  spread(n, -0.35, 0.35).forEach((z, i) => out.push(cone(0.04 + s * 0.006, L * (1 - Math.abs(z) * 0.8), col, { x: -Math.abs(z) * 0.3, y: 0.0, z: z * 1.4, rz: Math.PI / 2 - 0.3 + (z > 0 ? 0 : 0) }, 6)));
  if (s >= 2) out.push(sphere(0.08, shade(c, 0.9), { sy: 0.5, sx: 2 }, 10));
  if (s === 3) out.push(...spread(n, -0.35, 0.35).map((z) => sphere(0.025, 0xffffff, { x: -Math.abs(z) * 0.3 + 0.0, y: L * (1 - Math.abs(z) * 0.8), z: z * 1.4 }, 6)));
  return out;
};

const plate = (c, s) => {
  const col = by(s, 0xb0a090, 0x8a98a0, 0x6a7a90, 0x4a50a0), tip = by(s, 0xd8c8b0, 0xb0c0c8, 0x90a0d0, 0x80e0ff);
  const out = [];
  spread(by(s, 2, 3, 4, 5), -0.3, 0.3).forEach((z, i) => {
    const sh = new THREE.Shape(); sh.moveTo(-0.1, 0); sh.lineTo(0, 0.16 + s * 0.05); sh.lineTo(0.1, 0);
    out.push({ geometry: new THREE.ExtrudeGeometry(sh, { depth: 0.025, bevelEnabled: false }).rotateY(Math.PI / 2).translate(0, 0, 0).translate(0.0, 0, 0), colorAt: gradX(col, tip, -0.1, 0.1) });
  });
  const w = by(s, 0.35, 0.45, 0.55, 0.65);
  out.push(sphere(w * 0.45, col, { sy: 0.5, sx: 1.2, sz: 1.2 }, 14), torus(w * 0.4, 0.02, tip, { ry: 0 }));
  if (s >= 1) out.push(...spread(4, -w * 0.7, w * 0.7).map((z) => sphere(w * 0.2, tip, { x: 0.0, y: w * 0.15, z, sy: 0.5 }, 8)));
  if (s === 3) out.push(torus(w * 0.5, 0.02, 0x80e0ff, { y: w * 0.25 }));
  return out;
};

const spitter = (c, s) => {
  const col = by(s, 0xa0c070, 0x70b070, 0x40b090, 0x2090c0), glow = by(s, 0xe0ff90, 0xb0ff90, 0x80ffd0, 0x60e0ff), r = by(s, 0.1, 0.13, 0.16, 0.19);
  const out = [sphere(r, col, { sx: 1.2 }, 14)];
  out.push(cyl(r * 0.45, r * 0.3, 0.2 + s * 0.06, col, { x: r * 0.8 }, 12));
  out.push(sphere(r * 0.5, glow, { x: r * 0.7 + 0.2 + s * 0.06, sx: 0.4 }, 10));
  if (s >= 1) out.push(...spread(s + 2, -0.7, 0.7).map((z) => sphere(0.03, glow, { x: -0.02, y: r * 0.8, z: z * r }, 6)));
  if (s >= 2) out.push(torus(r * 0.6, 0.022, glow, { x: r * 0.8 + 0.1, ry: Math.PI / 2 }));
  if (s === 3) out.push(...spread(3, -0.5, 0.5).map((z) => cone(0.03, 0.12, glow, { x: r * 0.9, y: r * 0.5, z: z * r * 1.3, rz: 1.0 }, 5)));
  return out;
};

const tailClub = (c, s) => {
  const col = by(s, shade(c, 0.9), 0x8a7a6a, 0x6a6a74, 0x4a4a60), r = by(s, 0.14, 0.18, 0.22, 0.27);
  const out = [curved([[0, 0, 0], [0.2, 0, 0], [0.4, 0, 0]], 0.05, 0.05, shade(c, 0.95), shade(c, 0.95)), sphere(r, col, { x: 0.45 + r * 0.5, sx: 1.2 }, 16)];
  if (s >= 1) out.push(...spread(6, 0, 6.28).slice(0, 6).map((a) => cone(r * 0.25, r * 0.7, 0xe8dfc8, { x: 0.45 + r * 0.5, y: Math.cos(a) * r, z: Math.sin(a) * r, rz: Math.cos(a) * 1.3, rx: -Math.sin(a) * 1.3 }, 5)));
  if (s >= 2) out.push(torus(r * 0.8, 0.03, 0xa0a0b0, { x: 0.4, ry: Math.PI / 2 }), cone(r * 0.4, r * 1.2, 0xf0f0ff, { x: 0.45 + r * 1.5 }, 6));
  if (s === 3) out.push(torus(r * 1.0, 0.025, 0xff9040, { x: 0.45 + r * 0.5, ry: Math.PI / 2 }), ...spread(4, 0, 6.28).slice(0, 4).map((a) => sphere(0.03, 0xff9040, { x: 0.45 + r * 0.5, y: Math.cos(a) * r * 1.3, z: Math.sin(a) * r * 1.3 }, 6)));
  return out;
};

const stinger = (c, s) => {
  const col = by(s, 0xe0d0a0, 0xe0a050, 0xc03030, 0x7020a0), tip = by(s, 0xffffff, 0xfff0c0, 0xffd0d0, 0xc0ffd0);
  const L = by(s, 0.3, 0.4, 0.5, 0.62);
  const out = [curved([[0, 0, 0], [L * 0.4, 0.04, 0], [L * 0.8, 0.28 * L, 0], [L * 0.9, 0.55 * L, 0]], by(s, 0.06, 0.07, 0.08, 0.09), 0.006, col, tip, { segments: 22 }), sphere(0.08 + s * 0.015, shade(col, 0.9), { x: 0.0, sx: 1.2 }, 12)];
  if (s >= 2) out.push(sphere(0.05, tip, { x: L * 0.9, y: 0.55 * L + 0.05, sy: 0.7 }, 8));
  if (s === 3) out.push(...spread(3, 0.3, 0.9).map((t) => sphere(0.03, 0x70ff90, { x: L * t, y: 0.4 * L * t * t + 0.04, z: 0.07 }, 6)));
  return out;
};

const shoulderHorn = (c, s) => {
  const col = by(s, 0xe0d4b8, 0xc8b898, 0xd8d0e0, 0x6a4a30), tip = by(s, 0xffffff, 0xfff0d8, 0xffffff, 0xf0d060);
  const out = [];
  const n = by(s, 1, 2, 3, 4);
  spread(n, 0.1, by(s, 0.1, 0.4, 0.6, 0.8)).forEach((t, i) => out.push(curved([[0, 0, t * 0.3 - 0.1], [0.1, 0.1 + i * 0.03, t * 0.5], [0.22, 0.3 + i * 0.06, t * 0.55 + 0.1], [0.36, 0.44 + i * 0.08, t * 0.6 + 0.2]], 0.06 - i * 0.008, 0.008, col, tip, { segments: 18 })));
  out.push(sphere(0.11, shade(c, 0.9), { sx: 1.1, sy: 0.7 }, 12));
  if (s === 3) out.push(torus(0.12, 0.025, 0xf0d060, { x: 0.0, rz: Math.PI / 2 }));
  return out;
};

const gooLauncher = (c, s) => {
  const col = by(s, 0xc090d0, 0xa070d0, 0x7090e0, 0x40a0f0), glow = by(s, 0xf0c0ff, 0xd8a0ff, 0xa0c0ff, 0x70e8ff);
  const out = [sphere(0.12, col, { x: 0.0, sx: 1.1 }, 14)];
  out.push(...spread(by(s, 1, 2, 3, 4), -0.35, 0.35).map((z, i) => cyl(0.045, 0.03, 0.2 + i * 0.02, col, { x: 0.12, y: 0.06 + (i % 2) * 0.05, z: z, rz: -0.2 }, 10)));
  out.push(...spread(by(s, 1, 2, 3, 4), -0.35, 0.35).map((z, i) => sphere(0.04 + s * 0.008, glow, { x: 0.36 + i * 0.02, y: 0.08 + (i % 2) * 0.05, z }, 8)));
  if (s === 3) out.push(torus(0.16, 0.02, glow, { x: 0.05, ry: Math.PI / 2 }));
  return out;
};

const finBlade = (c, s) => {
  const col = by(s, 0xa0c8e0, 0x80b8e0, 0x6098e0, 0x4070e0), tip = by(s, 0xe0f4ff, 0xe0f8ff, 0xd0f0ff, 0xc0ffff);
  const L = by(s, 0.3, 0.45, 0.6, 0.78), H = by(s, 0.14, 0.2, 0.28, 0.34);
  const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.quadraticCurveTo(L * 0.5, H * 1.2, L, H * 0.2); sh.lineTo(L * 0.85, -H * 0.1); sh.quadraticCurveTo(L * 0.4, H * 0.1, 0, -0.02);
  const out = [{ geometry: new THREE.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: false, curveSegments: 16 }).translate(0, 0, -0.015), colorAt: gradX(col, tip, 0, L) }];
  if (s >= 2) out.push(...spread(4, 0.2, 0.9).map((t) => cone(0.02, 0.1, 0xffffff, { x: L * t, y: H * 1.0 * (1 - Math.abs(t - 0.5)) + 0.03, rz: 0.3 }, 4)));
  if (s === 3) out.push(...[-1, 1].map((k) => box(L, 0.012, 0.01, 0xffffff, { x: L * 0.5, y: H * 0.35, z: k * 0.02, rz: 0.1 })));
  return out;
};

const bonehead = (c, s) => {
  const col = by(s, 0xe0d4b8, 0xd0c0a0, 0xb8b0a0, 0x504048), r = by(s, 0.2, 0.24, 0.28, 0.33);
  const out = [sphere(r, col, { x: r * 0.3, sx: 1.0, sy: 0.75, sz: 1.1 }, 18)];
  if (s >= 1) out.push(...spread(5, -r * 0.8, r * 0.8).map((z) => sphere(r * 0.2, shade(col, 1.2), { x: r * 0.8, y: r * 0.3, z }, 8)));
  if (s >= 2) out.push(torus(r * 0.9, 0.04, shade(col, 0.8), { x: r * 0.2, y: r * 0.1, ry: Math.PI / 2 }), ...[-1, 1].map((k) => cone(r * 0.15, r * 0.6, 0xe8e0d0, { x: r * 0.3, y: r * 0.1, z: k * r, rz: 0.3, rx: k * -1.0 }, 6)));
  if (s === 3) out.push(...spread(8, 0, 6.28).slice(0, 8).map((a) => cone(r * 0.12, r * 0.5, 0x8a7a8a, { x: r * 0.3 + Math.cos(a) * r * 0.5, y: r * 0.55, z: Math.sin(a) * r * 0.9, rz: 0.1 }, 5)), sphere(r * 0.2, 0xff4a4a, { x: r * 0.9, y: r * 0.2, sx: 0.5 }, 8));
  return out;
};


export const WEAPON_ROWS = [
  { id: "horn", slot: "head", names: ["Nub Horns", "Ram Horns", "Lance Horns", "Crown Antlers"], desc: ["Two small bumps.", "Curled horns for butting.", "Long lances sweeping back.", "A great branching crown."], model: horn },
  { id: "spines", slot: "back", names: ["Prickles", "Quills", "Needle Spines", "Glass Spines"], desc: ["Little prickles along the back.", "A comb of stiff quills.", "Long needles that bristle.", "Clear spines that glow at the tips."], model: spineSet },
  { id: "plates", slot: "back", names: ["Back Scutes", "Bony Plates", "Armour Plates", "Crystal Shell"], desc: ["Hard little scales.", "Overlapping bony plates.", "Heavy plates that turn aside blows.", "A glittering shell of crystal."], model: plate },
  { id: "spitter", slot: "side", names: ["Spit Sac", "Acid Sac", "Venom Gland", "Storm Sac"], desc: ["A little sac that spits.", "A sac that spits sizzling acid.", "A gland that sprays venom far.", "A glowing sac that fires bolts."], model: spitter },
  { id: "club", slot: "back", rear: true, names: ["Tail Knob", "Spiked Club", "Mace Tail", "Hammer Tail"], desc: ["A round knob on the tail.", "A club studded with spikes.", "A great mace with a point.", "A glowing hammer. Mind your step."], model: tailClub },
  { id: "stinger", slot: "back", rear: true, names: ["Barb", "Stinger", "Scorpion Tail", "Wraith Sting"], desc: ["A small sharp barb.", "A curved stinger.", "A raised tail with a venomous point.", "A dark sting that drips green."], model: stinger },
  { id: "shoulder", slot: "side", names: ["Shoulder Tusk", "Shoulder Horns", "Raider Horns", "Warlord Horns"], desc: ["A tusk on each shoulder.", "Curved horns on the shoulders.", "A row of horns, rising.", "Great golden horns, banded in gold."], model: shoulderHorn },
  { id: "goo", slot: "side", names: ["Goo Pod", "Goo Gun", "Slime Cannon", "Plasma Launcher"], desc: ["A pod that flings a blob.", "Little barrels of sticky goo.", "A cluster of cannons.", "Glowing barrels that fire plasma."], model: gooLauncher },
  { id: "fin", slot: "side", names: ["Fin Blades", "Razor Fins", "Wave Cutters", "Tide Blades"], desc: ["Stiff fins with sharp edges.", "Slicing razor fins.", "Long curved cutters.", "Glassy blades that sing as they cut."], model: finBlade },
  { id: "bonehead", slot: "head", names: ["Thick Skull", "Bone Dome", "Ram Skull", "Anvil Skull"], desc: ["A thick skull for headbutts.", "A hard dome.", "A ringed skull with side horns.", "A crowned skull ridged with spikes."], model: bonehead },
];
