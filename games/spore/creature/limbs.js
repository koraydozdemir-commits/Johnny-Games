/**
 * Limbs: one kind of appendage for legs, arms, tails and tentacles. Pure data, no THREE.
 *
 * A limb is a chain of joints, drawn and edited much like the spine:
 *   { t, angle, splay, nodes: [{ x, y, r }], end }
 *   t, angle   where it grows from the body (as for parts: t 0 tail .. 1 head; angle 0 top, +-PI/2 flank, PI belly)
 *   splay      how far the chain leans out sideways, in radians (negative leans in, under the body)
 *   nodes      the joints in the limb's own side view: x forward, y up, from the root (0, 0) outwards; r = thickness
 *   end        what it ends in: a foot (a leg), a hand (an arm), or nothing (a tail or tentacle)
 * A limb off the body's midline comes as a mirrored pair; one on the midline (top or belly) is single.
 *
 * What a limb is follows from its end: with a foot it walks, with a hand it reaches, with nothing it sways.
 * The presets below are only starting shapes: every joint can be moved afterwards.
 */
import { DEFAULT_HAND, creaturePart, modernPartId } from "./parts.js";
export { DEFAULT_HAND };

export const LIMB = { maxLimbs: 5, minNodes: 2, maxNodes: 6, minR: 0.025, maxR: 0.3, maxReach: 3.4, minSegment: 0.07, minAngleOffMid: 0.3 };
/** Where legs and arms sit around the body unless placed elsewhere. */
export const LEG_ANGLE = 2.15;
export const ARM_ANGLE_DEFAULT = 1.4;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const num = (v, fallback) => (Number.isFinite(v) ? v : fallback);

/** A direction from straight down, swinging forward: heading 0 hangs, PI/2 points forward, -PI/2 backward. */
const step = (h) => [Math.sin(h), -Math.cos(h)];
/**
 * Joints from a list of bones, each [length, heading, radius at its far end]. Headings are absolute.
 * @param {number} r0 radius at the root
 * @param {number[][]} bones
 */
export function chain(r0, bones) {
  const nodes = [{ x: 0, y: 0, r: r0 }];
  let x = 0,
    y = 0;
  for (const [len, h, r] of bones) {
    const [dx, dy] = step(h);
    x += dx * len;
    y += dy * len;
    nodes.push({ x: +x.toFixed(3), y: +y.toFixed(3), r });
  }
  return nodes;
}
/** The segments of a chain: length and heading of each bone. */
export function segmentsOf(nodes) {
  const out = [];
  for (let i = 1; i < nodes.length; i++) {
    const dx = nodes[i].x - nodes[i - 1].x,
      dy = nodes[i].y - nodes[i - 1].y;
    out.push({ len: Math.hypot(dx, dy), heading: Math.atan2(dx, -dy) });
  }
  return out;
}
/** How far below the root the chain reaches (0 if it never goes below it). */
export const reachDown = (nodes) => Math.max(0, ...nodes.map((n) => -n.y));
/** The whole chain's length along its bones. */
export const lengthOf = (nodes) => segmentsOf(nodes).reduce((s, g) => s + g.len, 0);

/** A leg as the game drew it before limbs were customisable: thigh, shin, ankle, with knees pushed by `bend`. */
export function legNodes(length = 1.1, bend = 0, thick = 0.12) {
  const u = 0.18 + bend * 0.4,
    k = -0.42 - bend * 0.7,
    a = 0.24 + bend * 0.3;
  const reach = 1.05 * Math.cos(u) + Math.cos(u + k) + 0.55 * Math.cos(u + k + a);
  const seg = Math.max(0.12, (length * 0.95 - 0.04) / reach);
  return chain(thick * 1.02, [
    [1.05 * seg, u, thick * 0.74],
    [seg, u + k, thick * 0.5],
    [0.55 * seg, u + k + a, thick * 0.42],
  ]);
}
/** An arm as drawn before: upper arm and forearm, raised and folded by `bend`. */
export function armNodes(length = 1, bend = 0, thick = 0.13) {
  const u = 0.3 + bend * 0.45,
    k = 0.95 + bend * 0.55,
    L = length * 1.8; // a length of 1 is an arm about as long as a leg
  return chain(thick * 1.02, [
    [L * 0.5, u, thick * 0.8],
    [L * 0.46, u + k, thick * 0.62],
  ]);
}

/** Starting shapes. `end` is the kind of thing it ends in by default: "foot", "hand" or null. */
export const LIMB_PRESETS = [
  { id: "stubby", name: "Stubby Legs", desc: "Short, sturdy legs close to the ground.", end: "foot", t: 0.3, angle: LEG_ANGLE, splay: -0.1, nodes: () => chain(0.15, [[0.3, 0.1, 0.12], [0.3, -0.2, 0.1]]) },
  { id: "walker", name: "Walking Legs", desc: "Plain legs that carry you along.", end: "foot", t: 0.3, angle: LEG_ANGLE, splay: -0.12, nodes: () => legNodes(1.1, 0) },
  { id: "bent", name: "Springy Legs", desc: "Knees pushed forward, ready to spring.", end: "foot", t: 0.3, angle: LEG_ANGLE, splay: -0.12, nodes: () => legNodes(1.2, 0.7) },
  { id: "long", name: "Long Legs", desc: "Tall, slim legs that stride far.", end: "foot", t: 0.3, angle: LEG_ANGLE, splay: -0.1, nodes: () => legNodes(1.8, 0.1, 0.085) },
  { id: "spindly", name: "Spindly Legs", desc: "Knees held high, then straight down.", end: "foot", t: 0.3, angle: 1.9, splay: 0.35, nodes: () => chain(0.1, [[0.55, 2.2, 0.08], [0.8, 0.35, 0.06], [0.7, -0.05, 0.045]]) },
  { id: "arms", name: "Arms", desc: "Arms for reaching and holding.", end: "hand", t: 0.72, angle: ARM_ANGLE_DEFAULT, splay: 0.32, nodes: () => armNodes(1, 0) },
  { id: "longArms", name: "Long Arms", desc: "A great reach, with a joint to spare.", end: "hand", t: 0.72, angle: ARM_ANGLE_DEFAULT, splay: 0.32, nodes: () => chain(0.13, [[0.8, 0.35, 0.11], [0.8, 1.2, 0.09], [0.65, 1.5, 0.075]]) },
  { id: "stubArms", name: "Short Arms", desc: "Small arms held close.", end: "hand", t: 0.74, angle: ARM_ANGLE_DEFAULT, splay: 0.25, nodes: () => armNodes(0.7, 0.2, 0.12) },
  { id: "tentacle", name: "Tentacle", desc: "A soft limb with no end part. Add one, or let it curl.", end: null, t: 0.74, angle: 1.2, splay: 0.4, nodes: () => chain(0.13, [[0.5, 0.4, 0.11], [0.5, 0.9, 0.09], [0.5, 1.4, 0.07], [0.5, 1.9, 0.05], [0.45, 2.4, 0.03]]) },
  { id: "tail", name: "Tail", desc: "A tail to balance and sway.", end: null, t: 0.02, angle: 0, splay: 0, nodes: () => chain(0.14, [[0.5, -1.7, 0.11], [0.5, -1.9, 0.08], [0.45, -2.2, 0.05], [0.35, -2.5, 0.03]]) },
  { id: "longTail", name: "Long Tail", desc: "A long whip of a tail.", end: null, t: 0.02, angle: 0, splay: 0, nodes: () => chain(0.13, [[0.55, -1.6, 0.1], [0.55, -1.8, 0.08], [0.55, -2.0, 0.065], [0.5, -2.2, 0.05], [0.45, -2.4, 0.035]]) },
];
export const limbPreset = (id) => LIMB_PRESETS.find((p) => p.id === id) || null;

/** The foot every new leg starts with and the hand every new arm starts with. */
export const DEFAULT_FOOT = "foot_hoof_1";

/** A new limb from a preset, with `end` as the id of its foot or hand (or null). */
export function limbFromPreset(preset, { t, angle, end } = {}) {
  const p = typeof preset === "string" ? limbPreset(preset) : preset;
  return { t: t ?? p.t, angle: angle ?? p.angle, splay: p.splay, nodes: p.nodes(), end: end !== undefined ? end : p.end === "foot" ? DEFAULT_FOOT : p.end === "hand" ? DEFAULT_HAND : null };
}

/** True when the limb sits off the body's top and belly lines (so it is a mirrored pair unless made one-sided). */
export const limbOffMid = (l) => l.angle > LIMB.minAngleOffMid && l.angle < Math.PI - LIMB.minAngleOffMid;
/** True when the limb comes as a mirrored pair. */
export const limbPaired = (l) => limbOffMid(l) && !l.solo;
/** Which sides a limb grows on: [1, -1] for a pair, [1] for a one-sided limb, [0] on the midline. */
export const limbSides = (l) => (limbPaired(l) ? [1, -1] : limbOffMid(l) ? [1] : [0]);
/** What a limb is, from what it ends in: "leg" (a foot), "arm" (a hand) or "tail" (nothing). */
export function limbRole(l) {
  const slot = l?.end ? creaturePart(l.end)?.slot : null;
  return slot === "foot" ? "leg" : slot === "hand" ? "arm" : "tail";
}
/** A leg that reaches the ground: a foot on a chain that hangs well below its root. */
export const limbGrounded = (l) => limbRole(l) === "leg" && reachDown(l.nodes) > 0.25;
export const LIMB_ROLE_NAME = { leg: "Legs", arm: "Arms", tail: "Tail" };

/** Scale a limb's chain: `k` along its length, `thick` across it. */
export function scaleNodes(nodes, k = 1, thick = 1) {
  return nodes.map((n, i) => ({ x: +(n.x * k).toFixed(3), y: +(n.y * k).toFixed(3), r: i === 0 ? n.r * thick : clamp(n.r * thick, LIMB.minR, LIMB.maxR) }));
}

/** Clamp and repair one limb so it can always be drawn. */
export function validateLimb(raw) {
  const l = raw || {};
  const t = clamp(num(l.t, 0.5), 0, 1);
  const angle = clamp(Math.abs(num(l.angle, LEG_ANGLE)), 0, Math.PI);
  // Near the top or belly line a limb is single, so snap it onto the midline.
  const snapped = angle <= LIMB.minAngleOffMid ? 0 : angle >= Math.PI - LIMB.minAngleOffMid ? Math.PI : angle;
  let src = (Array.isArray(l.nodes) ? l.nodes : []).filter((n) => n && Number.isFinite(n.x) && Number.isFinite(n.y));
  if (src.length < LIMB.minNodes) src = legNodes(1.1, 0);
  const nodes = [{ x: 0, y: 0, r: clamp(num(src[0].r, 0.12), LIMB.minR, LIMB.maxR) }];
  for (const n of src.slice(1)) {
    const prev = nodes.at(-1);
    const x = clamp(n.x, -LIMB.maxReach, LIMB.maxReach),
      y = clamp(n.y, -LIMB.maxReach, LIMB.maxReach);
    if (Math.hypot(x - prev.x, y - prev.y) < LIMB.minSegment) continue; // joints may not sit on top of each other
    nodes.push({ x: +x.toFixed(3), y: +y.toFixed(3), r: clamp(num(n.r, 0.06), LIMB.minR, LIMB.maxR) });
    if (nodes.length >= LIMB.maxNodes) break;
  }
  if (nodes.length < LIMB.minNodes) nodes.push(...legNodes(0.5, 0).slice(1, 2));
  const part = l.end ? creaturePart(l.end) : null;
  const end = part && (part.slot === "foot" || part.slot === "hand") ? modernPartId(l.end) : null;
  const out = { t, angle: snapped, splay: clamp(num(l.splay, 0), -0.7, 1.2), nodes, end };
  // A one-sided limb: only the left one of what would be a pair (as with one-sided parts).
  if (l.solo === true && snapped > 0 && snapped < Math.PI) out.solo = true;
  return out;
}
