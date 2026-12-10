/**
 * Builds a land creature from a creature record: a round body swept along a side-profile spine,
 * legs whose feet always reach the ground, jointed arms with hands, eyes that blink and look about,
 * and parts oriented to the surface. Returns a small rig that walks, bobs, performs abilities,
 * flinches and dies.
 *
 * Local frame: +x is forward (head), +y is up, +z is the creature's left. Ground is y = 0.
 */
import * as THREE from "three";
import { getMembraneTexture, getPartMaterial } from "../gfx/materials.js";
import { spineSamples, vivid } from "../gfx/body.js";
import { creaturePart, partGeometry } from "./parts.js";
import { limbGrounded, limbOffMid, limbRole, limbSides } from "./limbs.js";
import { EYE_SPECS, buildEye } from "./eyes.js";

const UP = new THREE.Vector3(0, 1, 0);
/** Translucent copies of shared materials, for sneaking (made once, on first use). */
const ghostCopies = new WeakMap();
function ghostOf(mat) {
  if (!ghostCopies.has(mat)) {
    const g = mat.clone();
    g.transparent = true;
    g.opacity = 0.42;
    ghostCopies.set(mat, g);
  }
  return ghostCopies.get(mat);
}

/** A vertebra's width (side to side, as a share of its girth) at spine fraction u, eased between vertebrae. */
function widthAt(spine, u) {
  const f = Math.min(spine.length - 1.0001, Math.max(0, u * (spine.length - 1)));
  const i = Math.floor(f),
    k = f - i,
    e = k * k * (3 - 2 * k);
  return (spine[i].w || 1) + ((spine[i + 1].w || 1) - (spine[i].w || 1)) * e;
}
/**
 * Which way a spot on the body faces "forward" for eyes and mouths: along the spine where it runs
 * forward, but straight ahead where it climbs (an upright torso still looks ahead, not at the sky).
 */
export function facingOf(tan) {
  return new THREE.Vector3(1.5 + Math.max(0, tan.x) * tan.x, Math.max(0, tan.x) * tan.y, 0).normalize();
}

/** Sweep the spine as a round body. Also returns a surface lookup used to seat legs and parts. */
function sweepBody(spine, rings, around) {
  const samples = spineSamples(
    spine.map((n) => ({ x: n.x, y: n.y, r: n.r })),
    rings,
  ).map((s) => ({ p: new THREE.Vector3(s.p.x, s.p.y, 0), tan: new THREE.Vector3(s.tan.x, s.tan.y, 0).normalize(), r: s.r, w: widthAt(spine, s.u) }));
  const head = samples.at(-1),
    tail = samples.at(0);
  const caps = 6,
    profile = [];
  for (let i = caps; i > 0; i--) {
    const k = i / caps;
    profile.push({ p: tail.p.clone().addScaledVector(tail.tan, -tail.r * 0.9 * k), tan: tail.tan, r: tail.r * Math.sqrt(1 - k * k) + 0.002, w: tail.w });
  }
  profile.push(...samples);
  for (let i = 1; i <= caps; i++) {
    const k = i / caps;
    profile.push({ p: head.p.clone().addScaledVector(head.tan, head.r * 0.9 * k), tan: head.tan, r: head.r * Math.sqrt(1 - k * k) + 0.002, w: head.w });
  }
  // The skin's pattern runs along the body by distance travelled, so an upright or curled body is
  // patterned as evenly as a long flat one.
  const along = [0];
  for (let i = 1; i < profile.length; i++) along.push(along[i - 1] + profile[i].p.distanceTo(profile[i - 1].p));
  const minX = 0,
    maxX = Math.max(0.01, along.at(-1)),
    maxR = Math.max(...profile.map((p) => p.r * Math.max(1, p.w)));
  const xs = profile.map((p) => p.p.x),
    ys = profile.map((p) => p.p.y + p.r * 0.9);
  const bounds = { minX: Math.min(...xs), maxX: Math.max(...xs), top: Math.max(...ys), bottom: Math.min(...profile.map((p) => p.p.y - p.r * 0.9)) };
  const pos = [],
    uv = [],
    belly = [],
    idx = [];
  const n = new THREE.Vector3(),
    v = new THREE.Vector3();
  profile.forEach((s, i) => {
    n.set(-s.tan.y, s.tan.x, 0).normalize(); // "up" across the spine
    for (let j = 0; j <= around; j++) {
      const a = (j / around) * Math.PI * 2;
      v.copy(s.p).addScaledVector(n, Math.cos(a) * s.r * 0.9);
      v.z += Math.sin(a) * s.r * s.w;
      pos.push(v.x, v.y, v.z);
      uv.push(along[i] / maxX, 0.5 + v.z / (2 * maxR));
      // 0 on the back and flanks, rising to 1 on the underside.
      const c = Math.cos(a);
      belly.push(Math.min(1, Math.max(0, (-c - 0.05) / 0.6)) ** 1.3);
    }
  });
  for (let i = 0; i < profile.length - 1; i++)
    for (let j = 0; j < around; j++) {
      const a = i * (around + 1) + j,
        b = a + around + 1;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.setAttribute("aBelly", new THREE.Float32BufferAttribute(belly, 1));
  geometry.setIndex(idx);
  geometry.computeVertexNormals();

  /** Point and outward normal on the body at spine fraction t (0 tail .. 1 head) and angle (0 top, +PI/2 left). */
  const surface = (t, angle) => {
    const f = Math.min(samples.length - 1.001, Math.max(0, t * (samples.length - 1)));
    const i = Math.floor(f),
      k = f - i;
    const a = samples[i],
      b = samples[i + 1];
    const p = a.p.clone().lerp(b.p, k),
      tan = a.tan.clone().lerp(b.tan, k).normalize(),
      r = a.r + (b.r - a.r) * k,
      w = a.w + (b.w - a.w) * k;
    const up = new THREE.Vector3(-tan.y, tan.x, 0).normalize();
    // The normal of the (elliptical) cross-section, so parts stand straight out of a wide or narrow body.
    const normal = up
      .clone()
      .multiplyScalar(Math.cos(angle) / 0.9)
      .add(new THREE.Vector3(0, 0, Math.sin(angle) / w))
      .normalize();
    const point = p.clone().addScaledVector(up, Math.cos(angle) * r * 0.9);
    point.z += Math.sin(angle) * r * w;
    return { point, normal, tan, r, w, centre: p, up };
  };
  /** The nearest point on the spine's centre line to a body-local point: { t, centre, r, w, up }. */
  const nearest = (q) => {
    let best = 0,
      bestD = Infinity;
    samples.forEach((s, i) => {
      const d = (s.p.x - q.x) ** 2 + (s.p.y - q.y) ** 2 + q.z * q.z;
      if (d < bestD) ((bestD = d), (best = i));
    });
    const s = samples[best];
    return { t: best / (samples.length - 1), centre: s.p, r: s.r, w: s.w, tan: s.tan, up: new THREE.Vector3(-s.tan.y, s.tan.x, 0).normalize(), dist: Math.sqrt(bestD) };
  };
  return { geometry, surface, nearest, head, tail, minX, maxX, maxR, bounds, samples };
}

/** Parts this far off the spine's top or belly line have a mirror twin (see format.js). */
export const offMidline = (angle) => Math.abs(angle) > 0.15 && Math.abs(angle) < Math.PI - 0.15;

/** Orient a part so its +x points along `outward`, keeping it as upright as possible. */
function orient(obj, outward, fallbackUp) {
  const x = outward.clone().normalize();
  let y = UP.clone().addScaledVector(x, -UP.dot(x));
  if (y.lengthSq() < 1e-4) y = fallbackUp.clone().addScaledVector(x, -fallbackUp.dot(x));
  y.normalize();
  const z = new THREE.Vector3().crossVectors(x, y);
  obj.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
}

/**
 * A limb segment hanging down from y = 0: a smooth taper from r0 to r1 with a gentle muscle swell and
 * rounded ends, so one segment melts into the next at a knee or elbow without a ball joint between.
 */
export function limbBoneGeometry(r0, r1, len, bulge = 0.14) {
  const pts = [];
  const cap = Math.min(r1, len * 0.3);
  pts.push(new THREE.Vector2(0.001, -len - cap * 0.95));
  for (let i = 1; i <= 3; i++) {
    const a = (i / 3) * (Math.PI / 2);
    pts.push(new THREE.Vector2(r1 * Math.sin(a), -len - cap * 0.95 * Math.cos(a)));
  }
  const n = 8;
  for (let i = n - 1; i >= 0; i--) {
    const t = i / n; // 0 at the top
    const r = (r0 + (r1 - r0) * t) * (1 + bulge * Math.sin(Math.PI * Math.min(1, t * 1.25)) * (1 - t * 0.4));
    pts.push(new THREE.Vector2(r, -len * t));
  }
  const topCap = r0 * 0.9;
  for (let i = 1; i <= 3; i++) {
    const a = (i / 3) * (Math.PI / 2);
    pts.push(new THREE.Vector2(r0 * Math.cos(a), topCap * Math.sin(a)));
  }
  return new THREE.LatheGeometry(pts, 12);
}

/**
 * A limb's chain of bones as nested groups, one per segment: group i sits at joint i and turns about z,
 * so bending a joint carries every bone after it. Bones are thick lathes that melt into each other.
 * @param {{x:number,y:number,r:number}[]} nodes joints in the limb's own side view (x forward, y up)
 * @returns {{ root: THREE.Group, joints: THREE.Group[], tip: THREE.Group, segs: {len:number, heading:number}[], base: number[] }}
 *   root is the attach point (lean it out with rotation.x); tip sits at the far end, where a foot or hand goes
 */
/**
 * Give a limb piece the body's own paint: its UVs sample the body texture around where the limb grows
 * (u along the body at `u0`, v round the bone), and it has no belly tint of its own.
 */
function paintLikeBody(geo, u0, along = 0) {
  const pos = geo.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i),
      a = Math.atan2(z, x);
    uv[i * 2] = THREE.MathUtils.clamp(u0 + 0.05 * Math.cos(a) - 0.05 * (y + along), 0.02, 0.98);
    uv[i * 2 + 1] = 0.5 + 0.38 * Math.sin(a);
  }
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  geo.setAttribute("aBelly", new THREE.BufferAttribute(new Float32Array(pos.count), 1));
}
export function buildChain(nodes, material, disposables, { side = 1, paired = true, u0 = 0.5 } = {}) {
  const root = new THREE.Group();
  const segs = [];
  for (let i = 1; i < nodes.length; i++) {
    const dx = nodes[i].x - nodes[i - 1].x,
      dy = nodes[i].y - nodes[i - 1].y;
    segs.push({ len: Math.hypot(dx, dy), heading: Math.atan2(dx, -dy) });
  }
  // The root mass: a rounded shoulder or haunch sunk into the flank so the limb grows out of the body.
  const r0 = nodes[0].r;
  const massGeo = new THREE.SphereGeometry(r0 * 1.5, 12, 9);
  paintLikeBody(massGeo, u0);
  disposables.push(massGeo);
  const mass = new THREE.Mesh(massGeo, material);
  mass.scale.set(1, 1.15, 0.9);
  mass.position.set(0, r0 * 0.1, paired ? -side * r0 * 0.4 : 0);
  root.add(mass);
  const joints = [],
    base = [];
  let parent = root,
    prev = 0;
  segs.forEach((g, i) => {
    const joint = new THREE.Group();
    joint.rotation.order = "ZXY"; // bend in the limb's plane first, then lean out of it
    joint.position.y = i === 0 ? 0 : -segs[i - 1].len;
    joint.rotation.z = g.heading - prev;
    base.push(joint.rotation.z);
    prev = g.heading;
    const geo = limbBoneGeometry(nodes[i].r, nodes[i + 1].r, g.len, i === 0 ? 0.2 : 0.1);
    paintLikeBody(geo, u0, segs.slice(0, i).reduce((s, q) => s + q.len, 0));
    disposables.push(geo);
    joint.add(new THREE.Mesh(geo, material));
    parent.add(joint);
    joints.push(joint);
    parent = joint;
  });
  const tip = new THREE.Group();
  tip.position.y = -segs.at(-1).len;
  parent.add(tip);
  return { root, joints, tip, segs, base };
}

/** A foot or hand on the end of a limb: hands are modelled along +x from the wrist, so they turn to hang along the bone. */
export function endMesh(endId, colors, nodes, headingEnd, mirrored) {
  const def = creaturePart(endId);
  const mesh = new THREE.Mesh(partGeometry(endId, colors.base), getPartMaterial());
  if (def?.slot === "hand") mesh.rotation.z = -Math.PI / 2;
  else mesh.rotation.z = -headingEnd; // a foot sole faces the ground when the limb is at rest
  const len = nodes.reduce((sum, n, i) => (i ? sum + Math.hypot(n.x - nodes[i - 1].x, n.y - nodes[i - 1].y) : 0), 0);
  // Hands grow with the arm's length, and with a thick wrist (so a big claw needs a stout arm).
  mesh.scale.setScalar(def?.slot === "hand" ? Math.min(2.2, Math.max(0.7, 0.75 + len * 0.25, Math.min(1.5, 0.75 + len * 0.25) * (nodes.at(-1).r / 0.08))) : Math.min(1.5, Math.max(0.8, nodes[0].r / 1.02 / 0.1)));
  if (!mirrored) return mesh;
  // The far side's end is a true mirror image.
  const holder = new THREE.Group();
  holder.scale.z = -1;
  holder.add(mesh);
  holder.userData.mesh = mesh;
  return holder;
}

/** A limb on its own in its rest pose, for catalogue thumbnails: { object, dispose }. */
export function buildLimbPreview(limb, color) {
  const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(vivid(color)).multiplyScalar(0.86), roughness: 0.58 });
  const disposables = [mat];
  const chain = buildChain(limb.nodes, mat, disposables, { paired: false });
  if (limb.end) chain.tip.add(endMesh(limb.end, { base: color }, limb.nodes, chain.segs.at(-1).heading, false));
  return { object: chain.root, dispose: () => disposables.forEach((d) => d.dispose()) };
}

/** How long each move's animation lasts, in seconds. Social moves are little performances. */
export const ABILITY_TIME = { bite: 0.6, strike: 0.6, charge: 0.6, spit: 0.6, sing: 1.5, dance: 1.7, charm: 1.5, pose: 1.4, talk: 1.6, eat: 1.4, dig: 1.2, wave: 1.1 };

/**
 * @param {object} record creature record
 * @param {{ quality?: string, seed?: number }} opts
 */
export function buildCreatureBody(record, opts = {}) {
  const quality = opts.quality || "medium";
  const detail = quality === "low" ? [22, 10] : quality === "medium" ? [32, 14] : [44, 18];
  const sweep = sweepBody(record.spine, detail[0], detail[1]);
  const length = sweep.bounds.maxX - sweep.bounds.minX;
  const skinLength = sweep.maxX - sweep.minX;
  const colors = record.colors;
  const texture = getMembraneTexture({
    base: vivid(colors.base),
    pattern: colors.pattern,
    accent: colors.accent,
    kind: record.pattern,
    strokes: [],
    extent: { minX: sweep.minX, maxX: sweep.maxX, minY: -sweep.maxR, maxY: sweep.maxR, width: skinLength, height: 2 * sweep.maxR },
    size: quality === "low" ? 256 : 512,
    seed: opts.seed || 3,
  });
  const skin = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.55, metalness: 0.02, emissive: 0x000000 });
  // Belly colour: blended in by how far round the underside each point of the body is.
  const bellyUniform = { value: new THREE.Color(vivid(colors.belly ?? colors.base)) };
  skin.onBeforeCompile = (shader) => {
    shader.uniforms.uBelly = bellyUniform;
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nattribute float aBelly;\nvarying float vBelly;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvBelly = aBelly;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 uBelly;\nvarying float vBelly;")
      .replace("#include <map_fragment>", "#include <map_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, uBelly * (0.82 + 0.18 * diffuseColor.rgb / max(max(diffuseColor.r, diffuseColor.g), max(diffuseColor.b, 0.001))), vBelly * 0.92);")
      // The underside faces away from the sky; a little bounce light keeps the belly colour readable.
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += uBelly * vBelly * 0.3;");
  };
  skin.customProgramCacheKey = () => "creature-skin-belly2";
  // Limbs wear the body's own skin and paint (see paintLikeBody), so painting the creature paints them too.
  const root = new THREE.Group(); // placed in the world
  const body = new THREE.Group(); // bobs, leans and plays abilities
  root.add(body);
  const torso = new THREE.Mesh(sweep.geometry, skin);
  torso.castShadow = false;
  body.add(torso);

  /*
   * Limbs: legs, arms, tails and tentacles are all one chain (see limbs.js). A leg that reaches the
   * ground carries the body, so the body is lifted to the tallest one and shorter legs are stretched
   * to meet the ground. Whatever a limb ends in decides how it moves: a foot walks, a hand reaches
   * and performs, nothing at all sways like a tail.
   */
  const disposables = [sweep.geometry, skin];
  const sides = limbSides;
  const attachOf = (l, side) => {
    if (l.t <= 0.03 && !limbOffMid(l)) return { point: sweep.tail.p.clone().addScaledVector(sweep.tail.tan, -sweep.tail.r * 0.8), normal: sweep.tail.tan.clone().negate(), r: sweep.tail.r };
    if (l.t >= 0.97 && !limbOffMid(l)) return { point: sweep.head.p.clone().addScaledVector(sweep.head.tan, sweep.head.r * 0.75), normal: sweep.head.tan.clone(), r: sweep.head.r };
    const s = sweep.surface(l.t, side * l.angle);
    return { point: s.point.addScaledVector(s.normal, -l.nodes[0].r * 0.4), normal: s.normal, r: s.r };
  };
  const limbRigs = [];
  (record.limbs || []).forEach((l, index) => {
    for (const side of sides(l)) limbRigs.push({ l, index, side, at: attachOf(l, side), role: limbRole(l), grounded: limbGrounded(l) });
  });
  // Body height: the tallest grounded leg sets it. With none, the belly rests on the ground.
  const drop = (rig) => -rig.l.nodes.at(-1).y * Math.cos(rig.l.splay);
  const grounded = limbRigs.filter((r) => r.grounded);
  // The body never sinks into the ground: if it hangs lower than the legs reach, the legs stretch.
  const clear = -sweep.bounds.bottom;
  let lift;
  if (grounded.length) lift = Math.max(clear + 0.03, ...grounded.map((r) => drop(r) + 0.04 - r.at.point.y));
  else lift = clear;
  body.position.y = lift;
  const limbMeshes = [];
  const walkers = [],
    reachers = [],
    swayers = [],
    endMeshes = [];
  for (const rig of limbRigs) {
    let nodes = rig.l.nodes;
    if (rig.grounded) {
      // Every foot reaches the ground, however tall the body stands.
      const k = (lift + rig.at.point.y - 0.04) / (drop(rig) || 1);
      nodes = nodes.map((n) => ({ ...n, y: n.y * k }));
    }
    const chain = buildChain(nodes, skin, disposables, { side: rig.side, paired: rig.side !== 0, u0: rig.l.t });
    chain.root.traverse((m) => m.isMesh && ((m.userData.limbIndex = rig.index), limbMeshes.push(m)));
    chain.root.position.copy(rig.at.point);
    chain.root.rotation.x = -rig.side * rig.l.splay;
    if (rig.l.end) {
      const mirrored = rig.side < 0;
      const em = endMesh(rig.l.end, colors, nodes, chain.segs.at(-1).heading, mirrored);
      chain.tip.add(em);
      endMeshes.push(em.userData.mesh || em);
      rig.end = em.userData.mesh || em;
    }
    body.add(chain.root);
    Object.assign(rig, { chain, nodes, phase: rig.index * 0.6 + (rig.side > 0 ? Math.PI : 0), walkPhase: rig.index * Math.PI * 0.5 + (rig.side > 0 ? 0 : Math.PI), splay: rig.l.splay });
    (rig.grounded ? walkers : rig.role === "tail" ? swayers : reachers).push(rig);
  }
  // Long-legged bodies stride slower and swing less; short-legged ones patter quickly (so legs never over-reach).
  const avgSeg = walkers.length ? walkers.reduce((sum, r) => sum + drop(r) / 2.3, 0) / walkers.length : 0.6;
  const strideK = Math.min(1.35, Math.max(0.6, Math.sqrt(0.6 / Math.max(0.15, avgSeg))));
  /** How each joint folds in a crouch: the hip tips forward, the knee folds back, the ankle forward again. */
  const foldOf = (j) => (j === 0 ? 0.35 : j % 2 === 1 ? -0.75 : 0.4);
  const reachWith = (rig, crouch) => {
    let fold = 0,
      y = 0;
    rig.chain.segs.forEach((g, j) => {
      fold += foldOf(j);
      y += g.len * Math.cos(g.heading + crouch * fold);
    });
    return y;
  };
  // How far the body drops in a full crouch, so the feet stay planted.
  const crouchDrop = walkers.length ? walkers.reduce((sum, r) => sum + (reachWith(r, 0) - reachWith(r, 1)), 0) / walkers.length : 0;

  /** Pose every reaching limb: walking swing, a pose for each ability, on top of the shape it was designed in. */
  function poseArms(moving, k, held, swell, ability) {
    for (const arm of reachers) {
      let u = Math.sin(anim.phase + arm.phase) * 0.4 * moving,
        kk = 0,
        w = 0,
        splay = 0;
      const s = arm.side || 1;
      if (ability === "strike") {
        // Wind up, then a raking slash forward and down.
        const swing = k < 0.35 ? -k / 0.35 : Math.sin(((k - 0.35) / 0.65) * Math.PI);
        u += swing * 1.6;
        kk -= Math.max(0, swing) * 0.8;
      } else if (ability === "bite" || ability === "charge") {
        u -= swell * 0.5; // arms tucked back out of the way
      } else if (ability === "sing") {
        // Arms spread wide, swaying with the song.
        u += held * 0.9;
        kk -= held * 0.6;
        splay += held * (0.9 + Math.sin(k * Math.PI * 4 + s) * 0.15);
      } else if (ability === "dance") {
        // Alternating waves overhead.
        u += swell * (1.7 + Math.sin(k * Math.PI * 6 + (s > 0 ? 0 : Math.PI)) * 0.6);
        kk -= swell * 0.4;
        splay += swell * 0.4;
      } else if (ability === "charm") {
        // Hands brought together under the chin, a shy little wave.
        u += held * 1.2;
        kk += held * 0.5;
        splay -= held * 0.25;
        w += held * Math.sin(k * Math.PI * 8) * 0.4;
      } else if (ability === "pose") {
        // Both arms flung up high.
        u += held * 2.6;
        kk -= held * 0.85;
        splay += held * 0.35;
      } else if (ability === "spit") {
        u += swell * 0.4;
      } else if (ability === "talk") {
        // One hand gestures while it speaks.
        if (s > 0) (u += held * (0.9 + Math.sin(k * Math.PI * 5) * 0.35)), (kk -= held * 0.5);
      } else if (ability === "eat") {
        // Food brought up to the mouth, again and again.
        u += held * (1 + Math.max(0, Math.sin(k * Math.PI * 6)) * 0.5);
        kk += held * 0.9;
      } else if (ability === "dig") {
        // Paws scrabbling at the ground, left and right in turn.
        u -= held * 0.2;
        u += Math.sin(k * Math.PI * 8 + (s > 0 ? 0 : Math.PI)) * 0.5 * held;
      } else if (ability === "wave") {
        // One arm up and waving.
        if (s > 0) (u += held * 2.3), (kk -= held * 0.3), (w += held * Math.sin(k * Math.PI * 6) * 0.6);
      }
      // While sneaking the arms stay drawn in; in the air they spread for balance.
      u -= anim.crouch * 0.25;
      splay += anim.airK * 0.5;
      const js = arm.chain.joints,
        n = js.length;
      js.forEach((j, i) => {
        // The shoulder swings, the elbow folds, the wrist turns; any joints between follow the elbow.
        const d = i === 0 ? u : i === n - 1 && n > 2 ? w : i === 1 ? kk : kk * 0.5;
        j.rotation.z = arm.chain.base[i] + d;
      });
      arm.chain.root.rotation.x = -arm.side * (arm.splay + splay);
    }
  }
  /** Tails and tentacles sway, a little more when moving, each joint a beat behind the one before. */
  function poseSway(moving) {
    for (const t of swayers) {
      const amp = 0.14 + 0.16 * moving;
      t.chain.joints.forEach((j, i) => {
        j.rotation.x = Math.sin(anim.t * (1.7 + moving * 2.2) - i * 0.75 + t.phase) * amp * (0.6 + i * 0.25);
        j.rotation.z = t.chain.base[i] + Math.sin(anim.t * 1.3 - i * 0.6 + t.phase) * 0.05 * (1 + i * 0.3);
      });
    }
  }

  /*
   * Eyes: little rigs (see eyes.js). They sit forward-facing in the skin, blink now and then and look
   * at whatever the creature is interested in.
   */
  const eyes = [];
  const lidMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(vivid(colors.base)).multiplyScalar(0.92), roughness: 0.55, side: THREE.DoubleSide });
  const stalkMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(vivid(colors.base)).multiplyScalar(0.85), roughness: 0.6 });
  disposables.push(lidMat, stalkMat);
  const eyeMats = { lidMat, stalkMat, compound: partGeometry("bugEyes", colors.base), compoundMat: getPartMaterial() };
  const look = { target: null, yaw: 0, pitch: 0, toYaw: 0, toPitch: 0, wander: 1, blink: 0, nextBlink: 1 + Math.random() * 3, double: false, sleep: 0, sleepTarget: 0 };

  const tmpV = new THREE.Vector3();
  /** Blinking, and turning the eyes toward the target (or glancing about when there is none). */
  function updateEyes(dt) {
    if (!eyes.length) return;
    // Blink every few seconds, sometimes twice; a closed eye takes about a tenth of a second.
    look.nextBlink -= dt;
    if (look.nextBlink <= 0 && look.blink === 0) look.blink = 0.001;
    if (look.blink > 0) {
      look.blink += dt / 0.16;
      if (look.blink >= 1) {
        look.blink = 0;
        look.double = !look.double && Math.random() < 0.25;
        look.nextBlink = look.double ? 0.12 : 2 + Math.random() * 4;
      }
    }
    // Asleep, the lids close slowly and stay shut.
    look.sleep += (look.sleepTarget - look.sleep) * Math.min(1, dt * 2.5);
    const lid = Math.max(look.sleep, look.blink > 0 ? Math.sin(look.blink * Math.PI) : 0);
    // Where to look: at the target if there is one, otherwise a new idle glance every second or two.
    if (look.target) {
      root.updateMatrixWorld();
      tmpV.copy(look.target);
      body.worldToLocal(tmpV);
      tmpV.sub(gazeFrom);
      look.toYaw = THREE.MathUtils.clamp(Math.atan2(tmpV.z, tmpV.x), -0.75, 0.75);
      look.toPitch = THREE.MathUtils.clamp(Math.atan2(tmpV.y, Math.hypot(tmpV.x, tmpV.z)), -0.45, 0.45);
    } else if ((look.wander -= dt) <= 0) {
      look.wander = 0.8 + Math.random() * 2.2;
      look.toYaw = (Math.random() - 0.5) * 0.9;
      look.toPitch = (Math.random() - 0.5) * 0.35;
    }
    // Eyes snap to a new point quickly, the way real eyes do.
    const ease = Math.min(1, dt * 14);
    look.yaw += (look.toYaw - look.yaw) * ease;
    look.pitch += (look.toPitch - look.pitch) * ease;
    for (const e of eyes) {
      e.rig.setBlink(lid);
      // A mirrored eye sees the world flipped left to right.
      e.rig.setGaze(e.mirror ? -look.yaw : look.yaw, look.pitch);
    }
  }

  /* Parts */
  const partMeshes = [];
  let mouth = new THREE.Vector3(sweep.maxX, sweep.head.p.y, 0);
  const place = (id, point, outward, scale, index, mirror = false, roll = 0) => {
    const mesh = new THREE.Mesh(partGeometry(id, colors.base), getPartMaterial());
    mesh.userData.partIndex = index;
    mesh.userData.partId = id;
    mesh.position.copy(point);
    orient(mesh, outward, new THREE.Vector3(1, 0, 0));
    if (roll) mesh.rotateX(roll); // turn about its own outward axis
    mesh.scale.setScalar(scale);
    mesh.userData.baseQuat = mesh.quaternion.clone();
    mesh.userData.glider = (creaturePart(id)?.abilities.glide || 0) > 0;
    mesh.userData.mirror = mirror;
    if (mirror) {
      // A true mirror image of the other side, not a rotated copy (three.js flips the winding for us).
      const holder = new THREE.Group();
      holder.scale.z = -1;
      holder.add(mesh);
      body.add(holder);
    } else body.add(mesh);
    partMeshes.push(mesh);
    if (creaturePart(id)?.slot === "eye") {
      // Baked eyes still blink (squash shut) and glance about (a small turn), like the rigged ones.
      const base = mesh.quaternion.clone(),
        k0 = mesh.scale.clone(),
        q = new THREE.Quaternion(),
        e = new THREE.Euler();
      eyes.push({
        mirror,
        rig: {
          setBlink: (k) => mesh.scale.set(k0.x, k0.y * (1 - 0.9 * k), k0.z),
          setGaze: (yaw, pitch) => mesh.quaternion.copy(base).premultiply(q.setFromEuler(e.set(0, yaw * 0.5, pitch * 0.5, "YXZ"))),
        },
      });
    }
    return mesh;
  };
  /** Where a part sits and which way it faces. Near the head tip parts face forward, near the tail backward. */
  const mount = (def, t, angle) => {
    if (def.slot === "mouth" && t >= 0.97) return { point: sweep.head.p.clone().addScaledVector(sweep.head.tan, sweep.head.r * 0.75), out: sweep.head.tan.clone(), tip: true };
    if (def.slot !== "mouth" && t <= 0.03 && Math.abs(angle) < 0.7) return { point: sweep.tail.p.clone().addScaledVector(sweep.tail.tan, -sweep.tail.r * 0.8), out: sweep.tail.tan.clone().negate(), tip: true };
    const s = sweep.surface(t, angle);
    const out = s.normal.clone();
    if (def.slot === "eye" || def.slot === "mouth") out.addScaledVector(facingOf(s.tan), def.slot === "eye" ? 0.8 : 1.2);
    if (t > 0.88) out.addScaledVector(def.slot === "eye" || def.slot === "mouth" ? facingOf(sweep.head.tan) : sweep.head.tan, (t - 0.88) * 6);
    if (t < 0.12) out.addScaledVector(sweep.tail.tan, -(0.12 - t) * 6);
    return { point: s.point, out: out.normalize(), tip: false };
  };
  /** An eye rig at a mount point, looking forward along the body (a little outward), upright. */
  const placeEye = (id, point, normal, scale, index, mirror) => {
    const spec = EYE_SPECS[id];
    const rig = buildEye(id, eyeMats);
    const g = rig.group;
    g.scale.setScalar(scale);
    // Seated part-way into the skin so it bulges out like an eye, not stuck on like a marble.
    g.position.copy(point).addScaledVector(normal, spec.stalk ? -0.02 : spec.r * scale * 0.5);
    const fwd = new THREE.Vector3(1, 0, 0).addScaledVector(normal, 0.45);
    fwd.y = Math.max(fwd.y * 0.4, -0.1);
    fwd.normalize();
    // Basis: +x = look direction, +y = as close to world-up as possible.
    const zAxis = new THREE.Vector3().crossVectors(fwd, UP).normalize();
    const yAxis = new THREE.Vector3().crossVectors(zAxis, fwd).normalize();
    g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(fwd, yAxis, zAxis));
    rig.meshes.forEach((m) => {
      m.userData.partIndex = index;
      m.userData.partId = id;
      m.userData.eye = true;
      m.userData.mirror = mirror;
      partMeshes.push(m);
    });
    if (mirror) {
      const holder = new THREE.Group();
      holder.scale.z = -1;
      holder.add(g);
      body.add(holder);
    } else body.add(g);
    eyes.push({ rig, mirror });
  };
  (record.parts || []).forEach((p, index) => {
    const def = creaturePart(p.id);
    if (!def) return;
    let scale = p.scale || 1;
    if (EYE_SPECS[p.id]) {
      const s = sweep.surface(p.t, p.angle);
      placeEye(p.id, s.point, s.normal, scale, index, false);
      if (!p.solo && offMidline(p.angle)) placeEye(p.id, s.point, s.normal, scale, index, true);
      return;
    }
    const m = mount(def, p.t, p.angle);
    if (def.slot === "mouth" && m.tip) scale *= Math.max(0.8, sweep.head.r * 2.2);
    place(p.id, m.point, m.out, scale, index, false, p.roll || 0);
    if (def.slot === "mouth") mouth = m.point.clone().addScaledVector(m.out, 0.35);
    // Anything off the midline gets its mirror twin on the other flank, unless it was made one-sided.
    if (!m.tip && !p.solo && offMidline(p.angle)) place(p.id, m.point, m.out, scale, index, true, p.roll || 0);
  });
  mouth.y += lift;
  // Eyes judge directions from the head.
  const gazeFrom = new THREE.Vector3(sweep.head.p.x, sweep.head.p.y, 0);

  /**
   * Strange is fine, nonsense isn't: a limb whose joints sink deep inside the body (rather than growing
   * out of it) is flagged, so the editor can show it in red. Indexes into record.limbs.
   */
  function findProblems() {
    const bad = new Set();
    const q = new THREE.Vector3();
    for (const rig of limbRigs) {
      const c = Math.cos(-rig.side * rig.splay),
        sn = Math.sin(-rig.side * rig.splay);
      const pts = [];
      rig.nodes.forEach((n, i) => {
        if (i === 0) return;
        const a = rig.nodes[i - 1];
        pts.push([(a.x + n.x) / 2, (a.y + n.y) / 2], [n.x, n.y]);
      });
      // Skip the stretch right by the shoulder or hip, which always sits in the skin.
      const reach0 = (rig.nodes[0].r || 0.1) * 2.2 + rig.at.r * 0.5;
      for (const [x, y] of pts) {
        if (Math.hypot(x, y) < reach0) continue;
        q.set(rig.at.point.x + x, rig.at.point.y + y * c, rig.at.point.z + y * sn);
        const near = sweep.nearest(q);
        const d = q.clone().sub(near.centre);
        // Across the body (u, z) and, past either end of the spine, along it into the rounded cap (a).
        const u = d.dot(near.up) / (near.r * 0.9),
          z = d.z / (near.r * near.w),
          a = d.dot(near.tan) / (near.r * 0.9);
        if (u * u + z * z + a * a < 0.55) {
          bad.add(rig.index);
          break;
        }
      }
    }
    return [...bad];
  }

  /* Rig */
  const anim = { t: 0, turn: 0, phase: 0, ability: null, abilityT: 0, hit: 0, dead: -1, lod: 1, crouch: 0, crouchTarget: 0, air: null, airK: 0 };
  // Sneaking turns the creature see-through; parts get their own translucent copy of the shared material.
  let ghostParts = null;
  const flapAxis = new THREE.Vector3(0, 0, 1),
    flapQuat = new THREE.Quaternion();
  const red = new THREE.Color(0.6, 0.05, 0.05);
  return {
    root,
    body,
    length,
    height: lift + sweep.bounds.top,
    radius: Math.max(sweep.maxR, length / 2),
    /** Mouth position in the creature's local frame, for eating and biting. */
    mouthLocal: mouth,
    legCount: walkers.length,
    /** For the editor: the torso and part meshes to hit-test, and the surface lookup (body-local). */
    torso,
    partMeshes,
    limbMeshes,
    /** Limbs that pass through the body (indexes into record.limbs): shown in red in the editor. */
    problems: findProblems(),
    surface: sweep.surface,
    nearest: sweep.nearest,
    extent: { minX: sweep.bounds.minX, maxX: sweep.bounds.maxX, top: sweep.bounds.top, lift },
    /** @param {number} dt @param {number} [speed] metres/second @param {number} [turn] turn rate, rad/second (leans into turns) */
    update(dt, speed = 0, turn = 0) {
      anim.t += dt;
      anim.turn += (Math.max(-3, Math.min(3, turn)) - anim.turn) * Math.min(1, dt * 6);
      if (anim.dead >= 0) {
        anim.dead = Math.min(1, anim.dead + dt * 1.4);
        root.rotation.z = anim.dead * 1.4;
        root.position.y -= dt * 0.4 * anim.dead;
        return;
      }
      anim.crouch += (anim.crouchTarget - anim.crouch) * Math.min(1, dt * 8);
      anim.airK += ((anim.air ? 1 : 0) - anim.airK) * Math.min(1, dt * 10);
      const inAir = anim.airK > 0.05;
      // Dancing kicks the legs as if running on the spot.
      const dancing = anim.ability === "dance" ? Math.sin(Math.min(1, anim.abilityT / ABILITY_TIME.dance) * Math.PI) : 0;
      const moving = inAir ? 0 : Math.max(Math.min(1, speed / 3), dancing);
      // Sneaking creatures take shorter, slower steps.
      anim.phase += dt * (((2.5 + speed * 2.2) * (1 - anim.crouch * 0.35)) / strideK + dancing * 9);
      if (anim.lod > 0) {
        const tuckK = anim.airK * (anim.air === "glide" ? -0.9 : 0.6);
        walkers.forEach((leg) => {
          const s = Math.sin(anim.phase + leg.walkPhase);
          const lift = Math.max(0, Math.cos(anim.phase + leg.walkPhase));
          const swing = 0.55 * strideK;
          leg.chain.joints.forEach((j, i) => {
            // The hip swings; the knee folds as the foot comes forward and the ankle follows through, so the foot lifts clear.
            let d = anim.crouch * foldOf(i);
            if (i === 0) d += s * swing * moving + tuckK;
            else if (i === 1) d += -lift * 0.9 * strideK * moving - anim.airK * 0.5;
            else d += (i % 2 ? -1 : 1) * (lift * 0.5 * moving) - (i === 2 ? s * 0.12 * moving : 0);
            j.rotation.z = leg.chain.base[i] + d;
          });
        });
        poseSway(moving);
      }
      // Gliders spread and beat their wings.
      if (anim.lod > 0)
        partMeshes.forEach((m) => {
          if (!m.userData.glider) return;
          const flap = anim.air === "glide" ? Math.sin(anim.phase * 2.2) * 0.35 * anim.airK - 0.2 * anim.airK : 0;
          m.quaternion.copy(m.userData.baseQuat).multiply(flapQuat.setFromAxisAngle(flapAxis, flap));
        });
      let bob = (Math.abs(Math.sin(anim.phase)) * 0.08 * moving + Math.sin(anim.phase * 0.35) * 0.02) * (1 - anim.airK) - anim.crouch * crouchDrop;
      let lean = Math.sin(anim.phase) * 0.03 * moving,
        lunge = 0,
        spin = 0,
        roll = 0,
        pulse = 1;
      let armK = 0,
        armHeld = 0,
        armSwell = 0,
        armAbility = null;
      if (anim.ability) {
        anim.abilityT += dt;
        const k = Math.min(1, anim.abilityT / (ABILITY_TIME[anim.ability] || 0.6)),
          swell = Math.sin(k * Math.PI),
          // Eases in, holds, eases out: for moves that strike a pose.
          hold = Math.min(1, k * 5, (1 - k) * 4),
          held = hold * hold * (3 - 2 * hold);
        // Bites and strikes rear back first, then snap forward: a readable wind-up.
        if (anim.ability === "bite" || anim.ability === "strike") (lunge = swell * 0.5 - 0.16 * Math.max(0, 1 - k * 4)), (lean = -0.12 * Math.max(0, 1 - k * 4) + swell * 0.1);
        else if (anim.ability === "charge") lunge = swell * 0.8;
        else if (anim.ability === "spit") (lean = swell * 0.25), (pulse = 1 + swell * 0.08);
        else if (anim.ability === "sing") {
          // Head thrown back, swaying from side to side, chest swelling on each note.
          lean = held * 0.42;
          roll = held * Math.sin(k * Math.PI * 4) * 0.16;
          pulse = 1 + held * (0.05 + 0.06 * Math.abs(Math.sin(k * Math.PI * 6)));
          bob += held * 0.12;
        } else if (anim.ability === "dance") {
          // Three bouncing hops rocking side to side, the last one a full twirl.
          bob += Math.abs(Math.sin(k * Math.PI * 3)) * 0.55 * Math.min(1, (1 - k) * 6);
          roll = Math.sin(k * Math.PI * 3) * 0.3 * (1 - k);
          const twirl = Math.max(0, (k - 0.55) / 0.45);
          spin = twirl * twirl * (3 - 2 * twirl) * Math.PI * 2 + Math.sin(k * Math.PI * 6) * 0.25 * (1 - twirl);
        } else if (anim.ability === "charm") {
          // A coy bow, a wiggle of the whole body, then a happy little hop.
          lean = -held * 0.22 + Math.max(0, Math.sin((k - 0.72) * Math.PI * 3.5)) * 0.2 * (k > 0.72 ? 1 : 0);
          spin = held * Math.sin(k * Math.PI * 7) * 0.32;
          roll = held * Math.sin(k * Math.PI * 3.5) * 0.12;
          if (k > 0.72) bob += Math.sin(((k - 0.72) / 0.28) * Math.PI) * 0.4;
          pulse = 1 + held * 0.04;
        } else if (anim.ability === "talk") {
          // Little nods and tilts of the head.
          lean = held * (0.08 + Math.sin(k * Math.PI * 6) * 0.06);
          roll = held * Math.sin(k * Math.PI * 2) * 0.06;
        } else if (anim.ability === "eat") {
          // Head dips to the food in quick bites.
          lean = -held * (0.12 + Math.max(0, Math.sin(k * Math.PI * 6)) * 0.12);
        } else if (anim.ability === "dig") {
          // Nose down, rocking as it digs.
          lean = -held * 0.3;
          lunge = held * 0.12;
          roll = held * Math.sin(k * Math.PI * 8) * 0.07;
          bob -= held * 0.06;
        } else if (anim.ability === "wave") {
          lean = held * 0.12;
          roll = held * Math.sin(k * Math.PI * 3) * 0.05;
        } else if (anim.ability === "pose") {
          // Rear up tall, puff out and hold it with a proud shiver.
          lean = held * 0.62;
          bob += held * 0.35;
          pulse = 1 + held * 0.13;
          roll = held * Math.sin(k * Math.PI * 14) * 0.035;
        }
        armK = k;
        armHeld = held;
        armSwell = swell;
        armAbility = anim.ability;
        if (k >= 1) anim.ability = null;
      }
      if (anim.lod > 0) {
        poseArms(moving, armK, armHeld, armSwell, armAbility);
        updateEyes(dt);
      }
      if (anim.air === "glide") lean += -0.12 * anim.airK + Math.sin(anim.phase * 0.7) * 0.04;
      // Standing still it breathes and shifts its weight; running it leans into turns.
      const idle = 1 - moving;
      pulse += Math.sin(anim.t * 1.8) * 0.012 * idle;
      lean += Math.sin(anim.t * 0.6) * 0.012 * idle;
      roll += -anim.turn * 0.045 * Math.min(1, 0.3 + speed / 5) * (1 - anim.airK);
      lean += anim.crouch * 0.06; // head low when stalking
      body.position.set(lunge, lift + bob, 0);
      body.rotation.set(roll, spin, lean);
      body.scale.setScalar(pulse);
      if (anim.hit > 0) {
        anim.hit = Math.max(0, anim.hit - dt * 4);
        skin.emissive.copy(red).multiplyScalar(anim.hit);
      } else if (skin.emissive.r) skin.emissive.setRGB(0, 0, 0);
    },
    playAbility(kind) {
      anim.ability = kind;
      anim.abilityT = 0;
    },
    hit() {
      anim.hit = 1;
    },
    die() {
      if (anim.dead < 0) anim.dead = 0;
    },
    get dead() {
      return anim.dead >= 1;
    },
    /** Something to look at (a world position), or null to glance about. */
    lookAt(worldPos) {
      look.target = worldPos ? (look.target || new THREE.Vector3()).copy(worldPos) : null;
    },
    /** The near-side hand (or wrist), for holding things; null with no arms. */
    handAnchor() {
      const arm = limbRigs.find((r) => r.role === "arm" && r.side >= 0);
      return arm ? arm.chain.tip : null;
    },
    armCount: limbRigs.filter((r) => r.role === "arm" && r.side >= 0).length,
    /** Sneaking pose: 0 standing, 1 full crouch. Eases in over a few frames. */
    /** Asleep: eyes shut and the body settles low. Pass false to wake. */
    setSleep(on) {
      look.sleepTarget = on ? 1 : 0;
      anim.crouchTarget = on ? 1 : 0;
    },
    setCrouch(v) {
      anim.crouchTarget = v;
    },
    /** "jump", "glide" or null while on the ground. */
    setAir(mode) {
      anim.air = mode;
    },
    /** See-through while sneaking. */
    setGhost(on) {
      const opacity = on ? 0.42 : 1;
      for (const mat of [skin]) {
        mat.transparent = on;
        mat.opacity = opacity;
        mat.needsUpdate = true;
      }
      if (on && !ghostParts) {
        const shared = getPartMaterial();
        ghostParts = shared.clone();
        ghostParts.onBeforeCompile = shared.onBeforeCompile;
        ghostParts.customProgramCacheKey = () => "spore-part-ghost";
        ghostParts.transparent = true;
        ghostParts.opacity = 0.42;
        disposables.push(ghostParts);
      }
      const partMat = on ? ghostParts : getPartMaterial();
      partMeshes.forEach((m) => {
        if (!m.userData.eye) return (m.material = partMat);
        // Eye pieces have their own materials; swap each for its see-through twin.
        m.userData.solidMat ||= m.material;
        m.material = on ? ghostOf(m.userData.solidMat) : m.userData.solidMat;
      });
      endMeshes.forEach((m) => (m.material = partMat));
    },
    /**
     * World positions of every limb's joints (for the editor's handles): one entry per side of every limb.
     * @returns {{limb:number, side:number, role:string, nodes:THREE.Vector3[]}[]} nodes run from the root out to the tip
     */
    joints() {
      root.updateMatrixWorld(true);
      const at = (o) => o.getWorldPosition(new THREE.Vector3());
      return limbRigs.map((r) => ({ limb: r.index, side: r.side, role: r.role, nodes: [at(r.chain.joints[0]), ...r.chain.joints.slice(1).map(at), at(r.chain.tip)] }));
    },
    /** 0 = far: hide small parts and freeze legs. */
    setLOD(level) {
      if (level === anim.lod) return;
      anim.lod = level;
      partMeshes.forEach((m) => (m.visible = level > 0));
    },
    dispose() {
      root.removeFromParent();
      disposables.forEach((d) => d.dispose());
    },
  };
}
