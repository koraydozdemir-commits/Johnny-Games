/**
 * Mouths: 10 rows of 4. A mouth sets the diet and brings Bite and Sing. Each step along a row is the
 * same idea grown into something stranger, with a clearly different outline.
 * Rows: 3 carnivore (fang, hook, mandible), 4 omnivore (snuffler, bill, tongue, tusker), 3 herbivore
 * (nibbler, millstone, piper).
 */
import { matrixOf, bell, box, by, cone, curved, cyl, gradX, lathe, leaf, muzzle, shade, socket, spread, sphere, torus } from "./kit.js";

/** Upper and lower jaw as two lathes along +x, tinted toward `gum` at the front. */
const jaws = (c, { len = 0.5, r = 0.2, hu = 0.55, hl = 0.45, gum = 0x8f3b3b, gap = 0, wide = 1 }) => [
  { geometry: lathe([[0.04, len], [r * 0.7, len * 0.8], [r, len * 0.3], [r, 0]]), colorAt: gradX(shade(c, 0.85), gum, 0, len), matrix: matrixOf({ y: 0.06 + gap, sy: hu, sz: wide }) },
  { geometry: lathe([[0.03, len * 0.9], [r * 0.62, len * 0.7], [r * 0.85, len * 0.25], [r * 0.85, 0]]), colorAt: gradX(shade(c, 0.7), shade(gum, 0.8), 0, len), matrix: matrixOf({ y: -0.1 - gap, sy: hl, sz: wide }) },
];
/** A row of cone teeth along both sides, pointing down (upper jaw) or up (lower jaw). */
const teeth = (n, x0, x1, z, y, len, r, color, up = false) =>
  spread(n, x0, x1).flatMap((x, i) => [-1, 1].map((s) => cone(r, len * (1 - 0.15 * (i % 2)), color, { x, y, z: s * (z - (i / n) * z * 0.35), rz: up ? Math.PI / 2 : -Math.PI / 2 }, 6)));
const ivory = 0xfff6e0;

const fang = (c, s) => {
  const len = by(s, 0.5, 0.56, 0.62, 0.7),
    r = by(s, 0.17, 0.19, 0.22, 0.28);
  const out = [...jaws(c, { len, r, hu: by(s, 0.6, 0.6, 0.62, 0.8), hl: by(s, 0.45, 0.45, 0.5, 0.7), gum: by(s, 0x8f4a4a, 0x7a3a46, 0x6e2a36, 0x4a1020), gap: by(s, 0, 0.01, 0.03, 0.07) }), socket(c, r + 0.03)];
  if (s === 0) out.push(...[-1, 1].map((z) => cone(0.03, 0.16, ivory, { x: 0.32, y: -0.04, z: z * 0.1, rz: -Math.PI / 2 })));
  if (s === 1) out.push(...[-1, 1].map((z) => curved([[0.32, -0.02, z * 0.11], [0.42, -0.14, z * 0.12], [0.46, -0.34, z * 0.12]], 0.04, 0.004, ivory, 0xffffff)), ...teeth(4, 0.14, 0.42, 0.11, -0.04, 0.06, 0.018, ivory));
  if (s === 2) out.push(...[-1, 1].map((z) => curved([[0.3, 0, z * 0.14], [0.46, -0.2, z * 0.16], [0.52, -0.5, z * 0.15], [0.46, -0.66, z * 0.13]], 0.055, 0.004, 0xf0e2c0, 0xffffff, { segments: 18 })), ...teeth(5, 0.12, 0.5, 0.15, -0.05, 0.08, 0.02, ivory), ...teeth(4, 0.14, 0.46, 0.13, -0.15, 0.06, 0.018, ivory, true));
  if (s === 3)
    out.push(
      ...[-1, 1].map((z) => curved([[0.3, 0, z * 0.2], [0.5, -0.22, z * 0.24], [0.6, -0.56, z * 0.22], [0.5, -0.8, z * 0.18]], 0.07, 0.004, 0xe8d8b0, 0xffffff, { segments: 18 })),
      ...[-1, 1].map((z) => curved([[0.3, -0.25, z * 0.2], [0.5, -0.1, z * 0.24], [0.62, 0.16, z * 0.2]], 0.045, 0.004, 0xcdbd95, 0xfff4d6)),
      ...teeth(7, 0.1, 0.62, 0.22, -0.06, 0.1, 0.026, ivory),
      ...teeth(6, 0.12, 0.58, 0.2, -0.22, 0.09, 0.024, ivory, true),
      ...spread(3, -0.14, 0.14).map((z) => cone(0.05, 0.2, 0x3b2a2a, { x: 0.52, y: 0.2, z, rz: Math.PI / 2 }, 5)),
    );
  return out;
};

const hook = (c, s) => {
  const tip = by(s, 0xf0c070, 0xffd070, 0xe8e0d0, 0xfff2c8);
  const len = by(s, 0.46, 0.56, 0.62, 0.78);
  const out = [socket(c, by(s, 0.2, 0.22, 0.25, 0.3))];
  // Upper beak: a thick curved tube that hooks down at the tip.
  out.push(curved([[0, 0.02], [len * 0.45, 0.06], [len * 0.85, 0.02], [len * 1.02, by(s, -0.12, -0.2, -0.28, -0.36)]], by(s, 0.17, 0.19, 0.21, 0.26), 0.012, shade(c, 0.8), by(s, 0xc58a35, 0xe0a030, 0x9a9a90, 0xff9a30), { radial: 14, segments: 18 }));
  out.push({ geometry: lathe([[0.03, len * 0.8], [0.1, len * 0.55], [0.15, len * 0.2], [0.15, 0]]), colorAt: gradX(shade(c, 0.7), tip, 0, len), matrix: matrixOf({ y: by(s, -0.1, -0.11, -0.12, -0.15), sy: 0.5 }) });
  if (s >= 1) out.push(...[-1, 1].map((z) => sphere(0.045, 0xe8b830, { x: 0.12, y: 0.15, z: z * 0.1, sx: 1.2 }, 8)), ...[-1, 1].map((z) => sphere(0.02, 0x3a2a10, { x: 0.15, y: 0.17, z: z * 0.1 }, 6)));
  if (s >= 2) out.push(...teeth(5, 0.15, len * 0.85, 0.07, 0.0, 0.05, 0.014, 0xd8d0c0, false), ...[-1, 1].map((z) => box(0.4, 0.04, 0.05, shade(c, 0.5), { x: 0.2, y: 0.22, z: z * 0.14, rz: -0.12 })));
  if (s === 3) out.push(...spread(4, 0.0, 0.3).map((x, i) => leaf(0.3 - i * 0.04, 0.04, 0xff8a30, 0xffe0a0, { x: x - 0.1, y: 0.28 + i * 0.02, rz: 0.5 + i * 0.12 }, 0.5)), cone(0.07, 0.4, 0xffb040, { x: 0.15, y: 0.12, rz: 0.12 }, 6));
  return out;
};

const mandible = (c, s) => {
  const out = [sphere(by(s, 0.17, 0.19, 0.22, 0.26), shade(c, 0.6), { x: 0.1, sx: 0.9, sy: 0.7 }), socket(c, 0.22)];
  const spreadZ = by(s, 0.14, 0.18, 0.22, 0.26),
    len = by(s, 0.4, 0.55, 0.62, 0.7);
  const dark = by(s, 0x4a2a1c, 0x3a2a24, 0x2a1a1a, 0x1a1020),
    lite = by(s, 0xc98a4a, 0xd8c8a0, 0xd05a3a, 0xff8a4a);
  for (const z of [-1, 1]) {
    if (s === 1) {
      // Flat scissor blades that cross.
      out.push(leaf(len, 0.05, dark, lite, { x: 0.1, y: 0.0, z: z * 0.1, rz: 0, ry: z * -0.35 }, 0.55, 0.03));
    } else out.push(curved([[0.12, 0, z * 0.1], [0.3, 0, z * spreadZ], [len * 0.9, 0, z * (spreadZ * 0.5)], [len, 0, -z * 0.02]], by(s, 0.07, 0.07, 0.09, 0.11), 0.01, dark, lite, { segments: 18 }));
    if (s >= 2) out.push(...spread(4, 0.28, len * 0.9).map((x) => cone(0.018, 0.07, lite, { x, y: 0, z: z * (spreadZ * 0.8 - (x - 0.28) * 0.5), rz: 0, ry: -z * 1.2 }, 5)));
    if (s === 3) out.push(curved([[0.18, -0.08, z * 0.06], [0.34, -0.2, z * 0.16], [0.5, -0.28, z * 0.14], [0.6, -0.2, z * 0.06]], 0.045, 0.006, 0x2a1a1a, 0xe8a040), curved([[0.12, 0.1, z * 0.1], [0.24, 0.2, z * 0.16], [0.3, 0.3, z * 0.12]], 0.03, 0.006, 0x2a1a1a, 0x8a5a30));
    if (s === 0) out.push(curved([[0.18, -0.08, z * 0.06], [0.3, -0.18, z * 0.1], [0.36, -0.28, z * 0.08]], 0.025, 0.008, 0x3a2216, 0x8a5a30));
  }
  return out;
};

const snuffler = (c, s) => {
  const len = by(s, 0.42, 0.56, 0.54, 0.7),
    r = by(s, 0.17, 0.18, 0.25, 0.34);
  const out = [muzzle(len, r * 1.2, r * 0.9, gradX(shade(c, 0.95), shade(c, 0.8), 0, len), { sy: by(s, 0.9, 0.85, 0.8, 0.85) }, 0.32), sphere(r * 0.5, 0xe0909a, { x: len + r * 0.1, sx: 0.5, sy: 0.9 }, 14)];
  out.push(...[-1, 1].map((z) => sphere(0.03 + s * 0.006, 0x3a1a1a, { x: len + r * 0.38, y: 0.02, z: z * r * 0.22 }, 8)));
  if (s >= 1) out.push(...[-1, 1].flatMap((z) => spread(3, 0.0, 0.1).map((y) => curved([[len * 0.8, y - 0.02, z * 0.1], [len * 1.05, y - 0.05, z * 0.22], [len * 1.2, y - 0.1, z * 0.3]], 0.007, 0.002, 0xffffff, 0xcccccc))));
  if (s >= 2) out.push(...[-1, 1].map((z) => cone(0.045, 0.2, ivory, { x: len * 0.55, y: -r * 0.7, z: z * r * 0.7, rz: -Math.PI / 2 + 0.5 }, 6)), muzzle(len * 0.55, r * 1.1, r * 0.95, 0xd0a8a0, { y: -r * 0.55, sy: 0.35, sz: 1.1 }, 0.4));
  if (s === 3) out.push(...spread(3, 0.12, 0.5).map((x) => torus(r * (1.18 - x * 0.28), 0.02, shade(c, 0.7), { x, ry: Math.PI / 2 })), ...[-1, 1].map((z) => curved([[len * 0.55, -r * 0.7, z * r * 0.9], [len * 0.95, -r * 0.1, z * r * 1.3], [len * 1.0, r * 0.7, z * r * 1.15]], 0.05, 0.006, 0xeadfc0, 0xffffff)), ...[-1, 1].map((z) => sphere(r * 0.45, shade(c, 0.9), { x: len * 0.35, y: r * 0.5, z: z * r * 0.95, sx: 1.2 })));
  return out;
};

const bill = (c, s) => {
  const wide = by(s, 1.5, 1.7, 1.5, 1.8),
    len = by(s, 0.5, 0.56, 0.6, 0.64);
  const col = by(s, 0xe8a24a, 0xd8b050, 0xf0a0a8, 0x62b8d8),
    tipc = by(s, 0xffd27a, 0xfff0a0, 0xffe0e0, 0xf8f0ff);
  const out = [muzzle(len, 0.2, 0.2, gradX(col, tipc, 0, len), { y: 0.05, sy: 0.3, sz: wide }, 0.35), muzzle(len * 0.9, 0.18, 0.18, gradX(shade(col, 0.8), tipc, 0, len), { y: -0.05, sy: 0.24, sz: wide }, 0.35), socket(c, 0.22)];
  out.push(...[-1, 1].map((z) => sphere(0.022, 0x4a2a10, { x: 0.14, y: 0.12, z: z * 0.06 }, 8)));
  if (s === 1) out.push(...spread(5, 0.12, len * 0.85).map((x) => box(0.014, 0.02, 0.56, shade(col, 0.7), { x, y: 0.12 })), sphere(0.05, 0xfff0a0, { x: len, y: 0.03, sy: 0.5 }, 8));
  if (s === 2) out.push(muzzle(0.22, 0.28, 0.3, gradX(0xffc0c8, 0xffeef0, 0, 0.22), { x: len - 0.08, y: 0.04, sy: 0.18, sz: 1.5 }, 0.4), ...[-1, 1].map((z) => sphere(0.03, 0xe08090, { x: 0.2, y: 0.12, z: z * 0.14 }, 6)));
  if (s === 3) out.push(sphere(0.2, 0xff8aa0, { x: 0.08, y: -0.26, sx: 1.1, sy: 0.9, sz: 0.95 }), ...spread(4, 0.12, 0.5).map((x, i) => box(0.04, 0.012, 0.6, i % 2 ? 0xfff0f8 : 0x3a98c0, { x, y: 0.1 })), ...[-1, 1].map((z) => leaf(0.3, 0.04, 0xff7a98, 0xffd0e0, { x: 0.1, y: 0.2, z: z * 0.22, rz: 0.6, ry: z * 0.5 })));
  return out;
};

const tongueRow = (c, s) => {
  const lips = [{ geometry: lathe([[0.12, 0.26], [0.17, 0.16], [0.2, 0.04], [0.19, 0]]), color: shade(c, 0.9), matrix: matrixOf({ sy: 0.8 }) }, sphere(0.06, 0x7a2a32, { x: 0.26, y: -0.02, sx: 0.5 }, 10)];
  const pts = by(s, [[0.22, -0.02], [0.34, -0.04], [0.4, -0.02]], [[0.22, -0.02], [0.5, -0.06], [0.78, -0.02], [0.96, 0.12], [0.98, 0.3]], [[0.22, -0.02], [0.52, -0.1], [0.8, -0.04], [1.0, 0.1]], [[0.22, -0.02], [0.5, -0.08], [0.72, 0.02], [0.84, 0.2], [0.84, 0.42]]);
  const out = [...lips, curved(pts, 0.05, 0.034, 0xd9607a, 0xff9aae, { segments: 22 })];
  const end = pts.at(-1);
  if (s === 0) out.push(sphere(0.07, 0xff7a96, { x: end[0], y: end[1] }, 10));
  if (s === 1) out.push(sphere(0.06, 0xff7a96, { x: end[0], y: end[1] + 0.04 }, 10));
  if (s === 2) out.push(...[-1, 1].map((z) => curved([[end[0], end[1], 0], [end[0] + 0.1, end[1] + 0.05, z * 0.06], [end[0] + 0.18, end[1] + 0.04, z * 0.12]], 0.03, 0.004, 0xff7a96, 0xffd0e0)), ...[-1, 1].flatMap((z) => spread(3, 0.0, 0.2).map((x) => cone(0.02, 0.07, 0xe0d0c0, { x: x + 0.04, y: 0.02, z: z * 0.15, rz: -Math.PI / 2 }, 5))));
  if (s === 3) out.push(...spread(6, 0, Math.PI * 2).slice(0, 6).map((a) => leaf(0.2, 0.05, 0xff6a9a, 0xffe6f2, { x: end[0], y: end[1] + 0.06, z: 0, rx: a, rz: 1.0 })), sphere(0.05, 0xfff0a0, { x: end[0], y: end[1] + 0.06 }, 10), sphere(0.2, 0xffb0d0, { x: end[0], y: end[1] + 0.06, sx: 0.1, sy: 1, sz: 1 }, 10));
  return out;
};

const tusker = (c, s) => {
  const r = by(s, 0.22, 0.24, 0.27, 0.34),
    len = by(s, 0.42, 0.46, 0.52, 0.62);
  const out = [muzzle(len, r * 1.1, r * 0.95, gradX(shade(c, 0.9), shade(c, 0.75), 0, len), { sy: 0.85 }, 0.2), socket(c, r + 0.02)];
  // The nose disc.
  out.push(cyl(r * 0.8, r * 0.75, 0.07, by(s, 0xe0a0a0, 0xd89090, 0xc08080, 0xa87070), { x: len - 0.03, sz: 1.0, sy: 0.9 }, 20), ...[-1, 1].map((z) => sphere(0.028, 0x3a1a1a, { x: len + 0.05, y: 0.03, z: z * r * 0.32 }, 8)));
  if (s >= 1) out.push(...[-1, 1].map((z) => cone(0.035, 0.14, ivory, { x: len * 0.6, y: -r * 0.75, z: z * r * 0.78, rz: Math.PI / 2 - 0.2 }, 6)));
  if (s === 2) out.push(...[-1, 1].map((z) => curved([[len * 0.5, -r * 0.7, z * r * 0.85], [len * 0.85, -r * 0.8, z * r * 1.05], [len * 1.05, -r * 0.2, z * r * 1.05], [len * 1.0, r * 0.5, z * r * 0.95]], 0.06, 0.008, 0xf0e4c4, 0xffffff)), ...[-1, 1].map((z) => sphere(0.04, 0x2a1a1a, { x: len * 0.7, y: r * 0.55, z: z * r * 0.55 }, 8)));
  if (s === 3) out.push(...[-1, 1].map((z) => curved([[len * 0.4, -r * 0.7, z * r * 1.0], [len * 0.9, -r * 1.3, z * r * 1.35], [len * 1.5, -r * 0.7, z * r * 1.2], [len * 1.65, r * 0.9, z * r * 0.85]], 0.09, 0.01, 0xe8dcb8, 0xffffff, { segments: 20 })), ...spread(3, 0.12, 0.4).map((x) => torus(r * 1.1, 0.02, shade(c, 0.6), { x, ry: Math.PI / 2 })), ...[-1, 1].map((z) => sphere(0.045, 0x1a1210, { x: len * 0.7, y: r * 0.6, z: z * r * 0.6 }, 8)));
  return out;
};

const nibble = (c, s) => {
  const col = by(s, 0xe0b04a, 0x8fc25a, 0xa8d060, 0xe8a850),
    tip = by(s, 0xffe090, 0xf4fbe0, 0xf8ffe0, 0xfff0c0);
  const out = [socket(c, by(s, 0.19, 0.2, 0.23, 0.3))];
  if (s === 0) out.push(muzzle(0.5, 0.2, 0.17, gradX(0xe0b04a, 0xffe090, 0, 0.5), { y: 0.05, sy: 0.7 }, 0.45), muzzle(0.38, 0.16, 0.12, gradX(0xc58a35, 0xf0c070, 0, 0.38), { y: -0.08, sy: 0.5 }, 0.45));
  else {
    const L = by(s, 0.5, 0.7, 0.76, 0.84),
      w = by(s, 0.1, 0.12, 0.17, 0.26);
    for (const sign of [1, -1]) {
      out.push(leaf(L, w, col, tip, { y: sign * 0.07, rz: sign * -0.12, ry: sign * 0.0 }, 0.45, 0.05));
      if (s >= 2) out.push(...spread(s === 2 ? 5 : 8, 0.22, L * 0.92).map((x) => cone(0.022, 0.07, tip, { x, y: sign * 0.07, z: sign * w * (1.1 - x / L) * 1.1, rz: 0, ry: sign * Math.PI / 2 }, 5)));
    }
    out.push(sphere(0.17, shade(c, 0.9), { x: 0.06, sx: 1.1, sy: 0.8 }), cyl(0.03, 0.03, 0.16, 0x4a5a30, { x: 0.2, rx: Math.PI / 2 }));
  }
  if (s === 3) out.push(...spread(7, -0.22, 0.22).map((z) => cone(0.016, 0.12, 0xfff0c0, { x: 0.78, y: 0.08, z, rz: -Math.PI / 2 }, 5)), ...[-1, 1].map((z) => sphere(0.08, shade(c, 0.85), { x: 0.1, y: -0.12, z: z * 0.2 })));
  return out;
};

const millstone = (c, s) => {
  const r = by(s, 0.27, 0.29, 0.31, 0.37),
    len = by(s, 0.46, 0.5, 0.54, 0.62);
  const tooth = by(s, 0xe9e0c8, 0xeae0c8, 0xece2cc, 0xf0e6d0);
  const out = [muzzle(len, r * 1.1, r, gradX(shade(c, 0.92), shade(c, 0.78), 0, len), { y: 0.06, sy: 0.55, sz: 1.2 }, 0.25), muzzle(len * 0.92, r, r * 0.9, gradX(shade(c, 0.8), shade(c, 0.68), 0, len), { y: -0.1, sy: 0.45, sz: 1.2 }, 0.25), socket(c, r)];
  if (s === 0) out.push(...spread(5, -0.26, 0.26).flatMap((z) => [box(0.09, 0.05, 0.075, tooth, { x: len - 0.1, y: 0.0, z }), box(0.09, 0.05, 0.075, 0xd8cdb0, { x: len - 0.1, y: -0.07, z })]));
  if (s === 1) out.push(...[-1, 1].flatMap((z) => [0.0, -0.08].map((y, k) => cyl(0.1, 0.1, 0.05, k ? 0xdcd0b4 : tooth, { x: len * 0.35, y, z: z * r * 0.9, rz: Math.PI / 2 }, 16))), ...spread(5, -0.26, 0.26).map((z) => box(0.06, 0.05, 0.06, tooth, { x: len - 0.08, y: -0.03, z })));
  if (s === 2) out.push(...[-1, 1].flatMap((z) => spread(4, 0.1, len * 0.9).flatMap((x) => [box(0.07, 0.07, 0.12, tooth, { x, y: 0.0, z: z * r * 0.95 }), box(0.04, 0.08, 0.1, 0xbfb49a, { x, y: -0.03, z: z * r * 0.95 })])), ...[-1, 1].map((z) => sphere(0.17, shade(c, 0.85), { x: len * 0.3, y: -0.04, z: z * r * 1.05, sx: 1.3 })));
  if (s === 3) out.push(...[-1, 1].flatMap((z) => [0.04, -0.12].map((y, k) => cyl(0.18, 0.18, 0.07, k ? 0xe0d4ba : tooth, { x: len * 0.45, y, z: z * r * 0.95, rz: Math.PI / 2 }, 24))), ...[-1, 1].flatMap((z) => spread(8, 0, Math.PI * 2).slice(0, 8).flatMap((a) => [box(0.04, 0.05, 0.03, 0xb0a488, { x: len * 0.45 + Math.cos(a) * 0.18, y: 0.07, z: z * r * 0.95 + Math.sin(a) * 0.18 })])), torus(r * 1.2, 0.03, shade(c, 0.6), { x: len * 0.25, ry: Math.PI / 2 }), ...spread(5, -0.26, 0.26).map((z) => box(0.1, 0.06, 0.08, tooth, { x: len - 0.08, y: -0.03, z })));
  return out;
};

const piper = (c, s) => {
  const out = [socket(c, by(s, 0.2, 0.22, 0.26, 0.3))];
  const col = by(s, 0xe9b85c, 0x9ad0a0, 0xe0a050, 0xd080c8),
    tip = by(s, 0xfff0b8, 0xf0ffe0, 0xffe0a0, 0xffe0ff);
  const holes = (x0, x1, z = 0, y = 0.06) => spread(3, x0, x1).map((x) => sphere(0.022, 0x3a3020, { x, y, z }, 6));
  if (s === 0) out.push({ geometry: lathe([[0.04, 0.9], [0.05, 0.6], [0.08, 0.3], [0.16, 0.06], [0.15, 0]]), colorAt: gradX(col, tip, 0, 0.9) }, torus(0.05, 0.02, tip, { x: 0.9, ry: Math.PI / 2 }), ...holes(0.35, 0.65));
  if (s === 1)
    out.push(...[-1, 1].flatMap((z) => [{ geometry: lathe([[0.03, 0.78 + z * 0.12], [0.04, 0.5], [0.06, 0.25], [0.1, 0]]), colorAt: gradX(col, tip, 0, 0.9), matrix: matrixOf({ z: z * 0.09 }) }, torus(0.04, 0.014, tip, { x: 0.78 + z * 0.12, z: z * 0.09, ry: Math.PI / 2 }), ...holes(0.3, 0.6, z * 0.09, 0.05)]));
  if (s === 2) {
    out.push(curved([[0, 0], [0.3, -0.02], [0.52, -0.1], [0.62, -0.28]], 0.16, 0.12, shade(c, 0.95), shade(c, 0.75), { segments: 18 }));
    // The bell follows the trunk's end direction (down and a little forward).
    out.push(bell(0.34, 0.11, 0.3, col, { x: 0.62, y: -0.28, rz: -1.2 }), torus(0.3, 0.025, tip, { x: 0.62 + Math.cos(-1.2) * 0.34, y: -0.28 + Math.sin(-1.2) * 0.34, rz: -1.2 + Math.PI / 2, ry: Math.PI / 2 }));
  }
  if (s === 3) {
    out.push(curved([[0, 0], [0.3, 0.02], [0.5, -0.04], [0.6, -0.2]], 0.18, 0.13, shade(c, 0.95), shade(c, 0.75), { segments: 18 }));
    out.push(...spread(5, -0.7, 0.7).map((k, i) => bell(0.34 + (2 - Math.abs(i - 2)) * 0.14, 0.05, 0.1 + (2 - Math.abs(i - 2)) * 0.02, i % 2 ? tip : col, { x: 0.55, y: -0.18, z: k * 0.17, rz: -0.9 + k * 0.1, ry: -k * 0.25 })));
    out.push(sphere(0.12, shade(c, 0.8), { x: 0.58, y: -0.2 }, 10));
  }
  return out;
};


export const MOUTH_ROWS = [
  { id: "fang", diet: "meat", names: ["Needle Fangs", "Viper Fangs", "Saber Jaws", "Dread Maw"], desc: ["Two sharp fangs that bite fast.", "Long hollow fangs hooked at the tip.", "Great curved sabres: one bite ends a fight.", "A cavernous maw with a throat full of teeth."], model: fang },
  { id: "hook", diet: "meat", names: ["Hook Beak", "Raptor Bill", "Rend Beak", "Gale Beak"], desc: ["A small beak with a mean hook.", "A bright-eyed bill that snaps shut.", "A serrated beak that rips meat from bone.", "A huge two-tone beak crowned with fire."], model: hook },
  { id: "mandible", diet: "meat", names: ["Pincer Chomp", "Scissor Jaws", "Reaper Mandibles", "Hive Tyrant Jaws"], desc: ["Little pincers that nip and hold.", "Flat blades that cross like scissors.", "Curved saw-edged mandibles.", "Four jaws, snapping in turns."], model: mandible },
  { id: "snuffler", diet: "omni", names: ["Snuffle Snout", "Truffle Hound", "Gourmand's Muzzle", "Bellow Maw"], desc: ["A soft nose that eats just about anything.", "Whiskered and always finding something.", "A wide muzzle with chewing plates.", "A huge barrel jaw that rumbles the ground."], model: snuffler },
  { id: "bill", diet: "omni", names: ["Duck Bill", "Gleaner Bill", "Spoonbill", "Crooner Bill"], desc: ["A flat bill for dabbling.", "A ridged bill that sifts seeds and grubs.", "A spoon-tipped bill that scoops anything.", "A bill with a singing sac, loud and proud."], model: bill },
  { id: "tongue", diet: "omni", names: ["Lick Tongue", "Whip Tongue", "Lasher", "Siren Tongue"], desc: ["A short curious tongue.", "Long, fast and bulbed at the tip.", "A forked tongue edged with tiny barbs.", "A glowing flower of a tongue that draws a crowd."], model: tongueRow },
  { id: "tusker", diet: "omni", names: ["Chomp Snout", "Grinding Snout", "Boar Snout", "Mammoth Maw"], desc: ["A blunt snout with a flat chewing disc.", "Broad grinding plates for anything tough.", "Curled tusks and a mean temper.", "Huge swept tusks. Nobody argues."], model: tusker },
  { id: "nibbler", diet: "plant", names: ["Nibble Beak", "Sprout Shears", "Leaf Cutters", "Harvester Beak"], desc: ["A small beak for fruit and leaves.", "Two blades that snip stems cleanly.", "Serrated cutters that strip a branch.", "A broad comb-toothed scoop that harvests whole bushes."], model: nibble },
  { id: "millstone", diet: "plant", names: ["Grinder Plates", "Millstone Mouth", "Cud Crusher", "Titan Mill"], desc: ["Broad flat teeth that grind greens.", "Round stone-like molars.", "A heavy jaw that chews and chews.", "A huge grinding wheel of a mouth."], model: millstone },
  { id: "piper", diet: "plant", names: ["Flute Beak", "Reed Piper", "Trumpet Trunk", "Choir Trunk"], desc: ["A long hollow beak that carries a tune.", "Twin reeds that play harmony.", "A trunk with a flared, booming bell.", "A trunk crowned with a whole choir of pipes."], model: piper },
];
