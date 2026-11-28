/**
 * Small building blocks for the part models (pure functions: no randomness, no clock). Piece space:
 * the attach point is the origin, +x points outward from the body, +y is up, z is across.
 * Every model builder takes (bodyColor, step) with step 0..3 and returns a list of pieces for
 * `mergePieces`. Because nothing here is random, the same part id is the same shape on every save.
 */
import * as THREE from "three";
import { matrixOf, taperedTube } from "../../gfx/geom-utils.js";

export { THREE, matrixOf };
export const shade = (hex, k) => new THREE.Color(hex).multiplyScalar(k).getHex();
export const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t);
export const mixHex = (a, b, t) => mix(a, b, t).getHex();
const clamp01 = (v) => Math.min(1, Math.max(0, v));
/** Colour running from `base` to `tip` along x. */
export const gradX = (base, tip, x0, x1) => (x) => mix(base, tip, clamp01((x - x0) / (x1 - x0 || 1)));
export const gradY = (base, tip, y0, y1) => (x, y) => mix(base, tip, clamp01((y - y0) / (y1 - y0 || 1)));
/** A thin flat piece (fin, wing, web, feather) visible from both sides. */
export const flat = (shape, depth = 0.02) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 14 }).translate(0, 0, -depth / 2);
/** Lathe along +x from [radius, length] pairs given root to tip. */
export const lathe = (profile, seg = 18) => new THREE.LatheGeometry(profile.map(([r, l]) => new THREE.Vector2(r, l)).reverse(), seg).rotateZ(-Math.PI / 2);
/** A curved, tapering tube (horn, claw, tentacle) with a root-to-tip gradient. */
export const curved = (pts, r0, r1, base, tip, o = {}) => ({
  geometry: taperedTube(
    pts.map(([x, y, z = 0]) => new THREE.Vector3(x, y, z)),
    (t) => r0 + (r1 - r0) * t,
    { radial: o.radial || 10, segments: o.segments || 14, swayAmp: o.sway || 0 },
  ),
  colorAt: gradX(base, tip, pts[0][0], pts.at(-1)[0] === pts[0][0] ? pts[0][0] + 0.001 : pts.at(-1)[0]),
  swayMax: o.sway || undefined,
});
/** Tube with the gradient running along y instead (for things that grow upward). */
export const curvedY = (pts, r0, r1, base, tip, o = {}) => ({ ...curved(pts, r0, r1, base, tip, o), colorAt: gradY(base, tip, pts[0][1], pts.at(-1)[1] === pts[0][1] ? pts[0][1] + 0.001 : pts.at(-1)[1]) });
export const sphere = (r, color, m, seg = 16) => ({ geometry: new THREE.SphereGeometry(r, seg, Math.round(seg * 0.75)), color, matrix: matrixOf(m || {}) });
export const box = (w, h, d, color, m) => ({ geometry: new THREE.BoxGeometry(w, h, d), color, matrix: matrixOf(m || {}) });
/** A cone pointing along +x (rotate with the matrix for other directions). */
export const cone = (r, len, color, m, seg = 8) => ({ geometry: new THREE.ConeGeometry(r, len, seg).rotateZ(-Math.PI / 2).translate(len / 2, 0, 0), color, matrix: matrixOf(m || {}) });
export const cyl = (r0, r1, len, color, m, seg = 12) => ({ geometry: new THREE.CylinderGeometry(r1, r0, len, seg).rotateZ(-Math.PI / 2).translate(len / 2, 0, 0), color, matrix: matrixOf(m || {}) });
export const torus = (r, tube, color, m, arc = Math.PI * 2) => ({ geometry: new THREE.TorusGeometry(r, tube, 8, 18, arc), color, matrix: matrixOf(m || {}) });
/** A fleshy socket so a head part blends into the body. */
export const socket = (c, r = 0.21) => sphere(r, shade(c, 0.88), { sx: 0.6, sy: 1, sz: 1 });
/** A glossy eye: white, iris, pupil, highlight. */
export const eyeball = (r, iris, m = {}, pupil = 0x0d0d10) => [
  sphere(r, 0xfbfbf6, m),
  // The iris and pupil are flat caps a little proud of the white, so they show from the front.
  sphere(r * 0.62, iris, { ...m, x: (m.x || 0) + r * 0.9, sx: 0.3, sy: 1, sz: 1 }),
  sphere(r * 0.3, pupil, { ...m, x: (m.x || 0) + r * 1.03, sx: 0.3, sy: 1, sz: 1 }),
  sphere(r * 0.14, 0xffffff, { ...m, x: (m.x || 0) + r * 1.0, y: (m.y || 0) + r * 0.32, z: (m.z || 0) + r * 0.22 }, 8),
];
/** `n` evenly spaced values from a to b. */
export const spread = (n, a, b) => Array.from({ length: n }, (_, i) => (n === 1 ? (a + b) / 2 : a + ((b - a) * i) / (n - 1)));
/** A feather/leaf/petal outline along +x: length, max half-width, and how far along the widest point is. */
export function leafShape(len, w, at = 0.4) {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.quadraticCurveTo(len * at, w * 1.5, len, 0);
  s.quadraticCurveTo(len * at, -w * 1.5, 0, 0);
  return s;
}
export const leaf = (len, w, color, tipColor, m, at = 0.4, depth = 0.02) => ({ geometry: flat(leafShape(len, w, at), depth).rotateX(-Math.PI / 2), colorAt: gradX(color, tipColor || color, 0, len), matrix: matrixOf(m || {}) });
/** Pick the n-th of a list by step. */
export const by = (step, ...vals) => vals[Math.min(vals.length - 1, step)];

/** A closed, rounded muzzle profile (root to tip) for `lathe`: radius r0 at the root, r1 at the dome start. */
export function rounded(len, r0, r1, dome = 0.3, n = 16) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const base = r0 + (r1 - r0) * Math.min(1, t / (1 - dome));
    const u = Math.max(0, (t - (1 - dome)) / dome);
    out.push([base * Math.sqrt(Math.max(0, 1 - u * u)), len * t]);
  }
  return out;
}
/** A rounded muzzle lathe, flattened and widened with sy / sz. */
export const muzzle = (len, r0, r1, color, m = {}, dome = 0.3) => ({ geometry: lathe(rounded(len, r0, r1, dome), 20), ...(typeof color === "function" ? { colorAt: color } : { color }), matrix: matrixOf(m) });
/** An open flared bell (trumpet) along +x. */
export const bell = (len, r0, r1, color, m) => ({ geometry: new THREE.CylinderGeometry(r1, r0, len, 20, 1, true).rotateZ(-Math.PI / 2).translate(len / 2, 0, 0), color, matrix: matrixOf(m || {}) });

/** A finger/claw/tentacle that leaves the palm along +x and curls toward -y (down). */
export const digit = (z, len, r0, base, tip, curl = 0.3, spreadZ = 0, r1 = r0 * 0.5, o = {}) =>
  curved([[0, 0, z], [len * 0.45, -curl * len * 0.12, z + spreadZ * 0.4], [len * 0.8, -curl * len * 0.4, z + spreadZ * 0.8], [len, -curl * len * 0.75, z + spreadZ]], r0, r1, base, tip, o);
/** A palm: a flattened blob at the end of the arm. */
export const palm = (c, r, m = {}) => sphere(r, c, { x: r * 0.5, sx: 1.1, sy: 0.8, sz: 1.1, ...m }, 14);
