/* The surface of a world: land your ship, skim the ground, mine ore, beam up creatures, take off.
   A scene of its own (like the star map), so main.js only swaps scenes. The ground, colours, plants
   and sky all come from the planet's own profile (see terrain.js and ecolib/planet-profile.js). */
import * as THREE from "three";
import { Particles, glowSprite, rockGeos } from "./space.js";
import { makeCity, makeCritter } from "./cities.js";
import { MUZZLES } from "./ship.js";
import { planetProfile } from "../ecolib/planet-profile.js";
import { makeTerrain, landingSpot, scatter, oreIn, originFor, sunAt, hash2 } from "./terrain.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = THREE.MathUtils.clamp;
const CELL = 2.5, N = 128, HALF = (N * CELL) / 2, SNAP = 20; // a 320-unit window of ground, rebuilt as you move
const MAX_PROPS = 900;
const HOVER = 5.5;
const MINED = new Map(); // ore already taken this visit to the page: "seed/planet/site" -> Set of ids
const LIN = Array.from({ length: 256 }, (_, i) => {
  const c = i / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
});
const lin = (c) => LIN[Math.max(0, Math.min(255, Math.round(c * 255)))];
const hex = (n) => new THREE.Color(n);
const mixHex = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t);

const SKY_VERT = `varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
const SKY_FRAG = /* glsl */ `
uniform vec3 uSun,uHorizon,uZenith,uSunCol; uniform float uDens,uBright,uWarm; varying vec3 vD;
void main(){
  vec3 d=normalize(vD); float e=max(d.y,0.); float sd=max(dot(d,uSun),0.);
  vec3 col=mix(uHorizon,uZenith,pow(e,.5))*uBright;
  col+=uSunCol*(pow(sd,90.)*1.6+pow(sd,8.)*.28)*min(uDens,1.2);
  col+=vec3(1.,.5,.22)*uWarm*pow(1.-e,4.)*(.25+.75*pow(sd,2.))*.7*min(uDens,1.5);
  float a=clamp(uDens*.9,0.,1.)*(1.-.1*e);
  gl_FragColor=vec4(col,a);
}`;

/** @param {object} o  sky, environment, ship, sound, toast, S, pointers, keys, look (all owned by main.js) */
export function createSurface({ sky, environment, ship, sound, toast, S, pointers, keys, look }) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.3, 12000);
  scene.environment = environment;
  scene.environmentIntensity = 0.55;
  scene.fog = new THREE.Fog(0x000000, 60, 150);
  const sunLight = new THREE.DirectionalLight(0xfff0dd, 3);
  const hemi = new THREE.HemisphereLight(0x9fc0e8, 0x5a4a38, 0.7);
  scene.add(sunLight, sunLight.target, hemi);
  const particles = new Particles(900);
  scene.add(particles.points);

  /* ---- ground ---- */
  const VN = N + 1;
  const pos = new Float32Array(VN * VN * 3), col = new Float32Array(VN * VN * 3), nor = new Float32Array(VN * VN * 3);
  const H = new Float32Array(VN * VN);
  for (let j = 0; j < VN; j++)
    for (let i = 0; i < VN; i++) {
      const k = (j * VN + i) * 3;
      pos[k] = (i - N / 2) * CELL;
      pos[k + 2] = (j - N / 2) * CELL;
    }
  const idx = new Uint32Array(N * N * 6);
  for (let j = 0, n = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const a = j * VN + i, b = a + 1, c = a + VN, d = c + 1;
      idx.set([a, c, b, b, c, d], n);
      n += 6;
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  geo.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.boundingSphere = new THREE.Sphere(V(), HALF * 1.5);
  const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0 }));
  ground.frustumCulled = false;
  scene.add(ground);

  const atmoDome = new THREE.Mesh(new THREE.SphereGeometry(8000, 32, 20), new THREE.ShaderMaterial({
    vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, transparent: true, depthWrite: false,
    uniforms: { uSun: { value: V(0, 1, 0) }, uHorizon: { value: new THREE.Color() }, uZenith: { value: new THREE.Color() }, uSunCol: { value: new THREE.Color() }, uDens: { value: 1 }, uBright: { value: 1 }, uWarm: { value: 0 } },
  }));
  atmoDome.renderOrder = -0.5;
  atmoDome.frustumCulled = false;
  scene.add(atmoDome);
  const sunSprite = glowSprite(0xfff0d0, 700, 1);
  sunSprite.renderOrder = 1;
  scene.add(sunSprite);

  const liquid = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ transparent: true, roughness: 0.08, metalness: 0.25 }));
  liquid.visible = false;
  scene.add(liquid);

  /* ---- beam ---- */
  const beamMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform float uTime; varying vec2 vUv; void main(){ float rings=pow(.5+.5*sin(vUv.y*38.-uTime*11.),4.); float a=.07+rings*.3+.05*sin(vUv.x*50.+uTime*3.); gl_FragColor=vec4(vec3(.2,1.2,1.0)*a*(.7-.35*smoothstep(.75,1.,vUv.y)),1.); }`,
  });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 3.4, 1, 32, 1, true).translate(0, -0.5, 0), beamMat);
  const beamSpot = glowSprite(0x4affd0, 9, 0.7);
  beam.visible = beamSpot.visible = false;
  scene.add(beam, beamSpot);

  const boltGeo = new THREE.CylinderGeometry(0.09, 0.09, 4.5, 6).rotateX(Math.PI / 2);
  const boltMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 0.7, 1.6) });
  const oreMat = new THREE.MeshStandardMaterial({ color: 0x2affd0, emissive: new THREE.Color(0.1, 1.4, 1.0), emissiveIntensity: 1, roughness: 0.25, metalness: 0.3, flatShading: true });
  const oreGeo = new THREE.OctahedronGeometry(1, 0);
  const flashLight = new THREE.PointLight(0xffa860, 0, 90, 1.2);
  scene.add(flashLight);

  /* ---- state ---- */
  let active = false, T = null, info = null, profile = null, siteKey = "";
  let t = 0, day = 0, spot = null, cityPos = null, cityPad = null;
  let propMeshes = [], propMats = [], cityGroup = null, ring = null;
  let cx = 1e9, cz = 1e9;
  const P = { x: 0, y: 0, z: 0, yaw: 0, tilt: 0, bank: 0, speed: 0, hover: 0, descent: 1, landed: true, idle: 0 };
  const cam = { off: V(), aim: V(), ready: false };
  const ores = new Map(), critters = [], bolts = [];
  let cool = 0, spawnT = 0, beamSaid = 0, serviceT = 0, gesture = false, hues = [], livingWorld = false, where = "";
  const o = new THREE.Object3D();
  const dummy = V();

  /* ---- rebuilding the window of ground around (x, z) ---- */
  const avoid = () => {
    const a = [{ x: spot.x, z: spot.z, r: 14 }];
    if (cityPos) a.push({ x: cityPos.x, z: cityPos.z, r: 40 });
    return a;
  };
  function rebuild(x, z) {
    cx = Math.round(x / SNAP) * SNAP;
    cz = Math.round(z / SNAP) * SNAP;
    ground.position.set(cx, 0, cz);
    for (let j = 0; j < VN; j++)
      for (let i = 0; i < VN; i++) H[j * VN + i] = T.h(cx + (i - N / 2) * CELL, cz + (j - N / 2) * CELL);
    const inv = 1 / (2 * CELL);
    for (let j = 0; j < VN; j++)
      for (let i = 0; i < VN; i++) {
        const k = j * VN + i, p = k * 3;
        const hl = H[j * VN + Math.max(i - 1, 0)], hr = H[j * VN + Math.min(i + 1, N)];
        const hd = H[Math.max(j - 1, 0) * VN + i], hu = H[Math.min(j + 1, N) * VN + i];
        const nx = (hl - hr) * inv, nz = (hd - hu) * inv, l = Math.hypot(nx, 1, nz);
        nor[p] = nx / l;
        nor[p + 1] = 1 / l;
        nor[p + 2] = nz / l;
        pos[p + 1] = H[k];
        const c = T.colorAt(H[k], Math.hypot(nx, nz), cx + pos[p], cz + pos[p + 2]);
        col[p] = lin(c[0]);
        col[p + 1] = lin(c[1]);
        col[p + 2] = lin(c[2]);
      }
    for (const n of ["position", "color", "normal"]) geo.attributes[n].needsUpdate = true;
    placeProps();
    syncOre();
  }
  function placeProps() {
    const list = scatter(T, cx, cz, HALF, avoid());
    const byKind = {};
    for (const p of list) (byKind[p.kind] ||= []).push(p);
    const c = new THREE.Color();
    for (const m of propMeshes) {
      const items = byKind[m.userData.kind] || [];
      const n = Math.min(items.length, MAX_PROPS);
      for (let i = 0; i < n; i++) {
        const p = items[i];
        const sc = m.userData.kind === "rock" ? 0.9 + p.s * 1.8 : p.s * (m.userData.kind === "tree" ? 1.3 : 1);
        o.position.set(p.x, p.y - 0.15, p.z);
        o.rotation.set(0, p.rot, 0);
        o.scale.set(sc, sc * (m.userData.kind === "rock" ? 0.7 : 0.9 + p.v * 0.3), sc);
        o.updateMatrix();
        m.setMatrixAt(i, o.matrix);
        m.setColorAt(i, c.setScalar(0.78 + 0.44 * p.v));
      }
      m.count = n;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }
  function syncOre() {
    const mined = MINED.get(siteKey);
    const want = new Map(oreIn(T, cx, cz, HALF, avoid()).filter((r) => !mined.has(r.id)).map((r) => [r.id, r]));
    for (const [id, m] of ores) if (!want.has(id)) (scene.remove(m.mesh), scene.remove(m.glow), ores.delete(id));
    for (const [id, r] of want) {
      if (ores.has(id)) continue;
      const mesh = new THREE.Group();
      for (let i = 0; i < 4; i++) {
        const s = i === 0 ? 1.7 : 0.6 + hash2(r.x | 0, i, 5) * 0.7;
        const c = new THREE.Mesh(oreGeo, oreMat);
        c.scale.set(s * 0.55, s * 1.5, s * 0.55);
        c.position.set(i ? Math.cos(i * 2.1) * 1.4 : 0, s * 1.05, i ? Math.sin(i * 2.1) * 1.4 : 0);
        c.rotation.set((hash2(i, r.z | 0, 7) - 0.5) * 0.7, i, (hash2(i, r.x | 0, 9) - 0.5) * 0.7);
        mesh.add(c);
      }
      mesh.position.set(r.x, r.y - 0.2, r.z);
      const glow = glowSprite(0x3affd8, 11, 0.5);
      glow.position.set(r.x, r.y + 2, r.z);
      scene.add(mesh, glow);
      ores.set(id, { ...r, mesh, glow });
    }
  }

  /* ---- plants, rocks, crystals: one instanced mesh per part ---- */
  function buildProps() {
    const v = profile.vegetation, ter = profile.terrain;
    const mat = (color, extra = {}) => {
      const m = new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, flatShading: true, ...extra });
      propMats.push(m);
      return m;
    };
    const leaf = mat(v.leaf), leaf2 = mat(v.leaf2), trunk = mat(v.trunk), fungus = mat(v.fungus, { emissive: mixHex(v.fungus, 0x000000, 0.7), roughness: 0.6 });
    const succ = mat(mixHex(v.leaf, 0x5a8a4a, 0.4)), crystal = mat(mixHex(ter.mineralColor, 0xcfd8ff, 0.5), { roughness: 0.15, metalness: 0.4, emissive: mixHex(ter.mineralColor, 0x000000, 0.65) });
    const flower = mat(v.flower, { emissive: mixHex(v.flower, 0x000000, 0.45), roughness: 0.5 });
    const stone = mat(ter.rock, { vertexColors: true, roughness: 0.95 });
    const R = THREE;
    const KINDS = {
      tree: [[new R.CylinderGeometry(0.22, 0.36, 3.2, 6).translate(0, 1.6, 0), trunk], [new R.IcosahedronGeometry(2.2, 1).scale(1, 0.85, 1).translate(0, 4.5, 0), leaf]],
      shrub: [[new R.IcosahedronGeometry(1.1, 1).scale(1, 0.7, 1).translate(0, 0.6, 0), leaf2]],
      fungus: [[new R.CylinderGeometry(0.35, 0.5, 2.4, 7).translate(0, 1.2, 0), trunk], [new R.SphereGeometry(1.9, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.65, 1).translate(0, 2.3, 0), fungus]],
      cactus: [[new R.CapsuleGeometry(0.55, 3.2, 4, 8).translate(0, 2.2, 0), succ], [new R.CapsuleGeometry(0.3, 1.1, 3, 6).rotateZ(1.25).translate(0.9, 2.6, 0), succ]],
      spire: [[new R.ConeGeometry(1.1, 6.5, 5).translate(0, 3.2, 0), crystal], [new R.ConeGeometry(0.7, 4, 5).rotateZ(0.35).translate(1.1, 1.9, 0.3), crystal]],
      alien: [[new R.CylinderGeometry(0.12, 0.3, 4.5, 5).translate(0, 2.2, 0), trunk], [new R.IcosahedronGeometry(1, 1).translate(0, 4.9, 0), flower]],
      rock: [[rockGeos[0], stone]],
    };
    for (const [kind, parts] of Object.entries(KINDS))
      for (const [g, m] of parts) {
        const mesh = new THREE.InstancedMesh(g, m, MAX_PROPS);
        mesh.userData.kind = kind;
        mesh.userData.own = g !== rockGeos[0];
        mesh.frustumCulled = false;
        mesh.count = 0;
        scene.add(mesh);
        propMeshes.push(mesh);
      }
  }

  /* ---- critters (living worlds) ---- */
  const landAt = (x, z) => {
    const y = T.h(x, z);
    return !(T.liquid && y < T.sea + 0.8) && T.slope(x, z) < 0.55;
  };
  function updateCritters(dt) {
    // Keep a few wandering near the ship.
    if (livingWorld && critters.length < 9 && Math.random() < dt * 1.2) {
      const a = Math.random() * 6.283, d = 40 + Math.random() * 70;
      const x = P.x + Math.cos(a) * d, z = P.z + Math.sin(a) * d;
      const far = cityPos && Math.hypot(x - cityPos.x, z - cityPos.z) < 30;
      if (landAt(x, z) && !far) {
        const g = makeCritter(hues[Math.floor(Math.random() * hues.length)]);
        g.scale.setScalar(1.6);
        scene.add(g);
        critters.push({ g, x, z, y: T.h(x, z), h: Math.random() * 6.283, ph: Math.random() * 6, turn: 1 + Math.random() * 3, lift: null });
      }
    }
    for (let i = critters.length - 1; i >= 0; i--) {
      const c = critters[i];
      if (c.lift) continue;
      c.turn -= dt;
      if (c.turn <= 0) (c.h += (Math.random() - 0.5) * 2.4), (c.turn = 1.5 + Math.random() * 3.5);
      const nx = c.x + Math.sin(c.h) * 2.2 * dt, nz = c.z + Math.cos(c.h) * 2.2 * dt;
      if (landAt(nx, nz)) (c.x = nx), (c.z = nz);
      else c.h += 2.4;
      c.y = T.h(c.x, c.z);
      const hop = Math.abs(Math.sin(t * 5 + c.ph)) * 0.35;
      c.g.position.set(c.x, c.y + 0.85 + hop, c.z);
      c.g.rotation.y = c.h;
      if (Math.hypot(c.x - P.x, c.z - P.z) > 150) (scene.remove(c.g), critters.splice(i, 1));
    }
  }

  /* ---- bolts, ore, beam ---- */
  function explode(p, size = 1, color = 0xff9a3a) {
    const v = V();
    for (let i = 0; i < 40; i++) {
      v.randomDirection().multiplyScalar((3 + Math.random() * 16) * Math.sqrt(size));
      particles.spawn(p, v, i % 3 ? color : 0xffe9b0, (0.3 + Math.random() * 0.7) * size, 0.4 + Math.random() * 0.8);
    }
    flashLight.position.copy(p);
    flashLight.intensity = 40 * size;
  }
  function fire(forward) {
    let target = null, best = 170;
    const to = V();
    for (const r of ores.values()) {
      to.set(r.x - P.x, r.y + 1.5 - P.y, r.z - P.z);
      const d = to.length();
      if (d < best && to.divideScalar(d).dot(forward) > 0.93) (best = d), (target = r);
    }
    for (const m of MUZZLES) {
      const from = ship.body.localToWorld(m.clone());
      const dir = target ? V(target.x, target.y + 1.5, target.z).sub(from).normalize() : forward.clone();
      const mesh = new THREE.Mesh(boltGeo, boltMat);
      mesh.position.copy(from);
      mesh.lookAt(from.clone().add(dir));
      scene.add(mesh);
      bolts.push({ mesh, v: dir.multiplyScalar(240 + P.speed), life: 1.4 });
    }
    sound.tone(1300, 180, 0.14, "sawtooth", 0.07);
  }
  function updateBolts(dt) {
    const prev = V(), seg = new THREE.Line3(), near = V(), at = V();
    for (let i = bolts.length - 1; i >= 0; i--) {
      const b = bolts[i];
      prev.copy(b.mesh.position);
      b.mesh.position.addScaledVector(b.v, dt);
      b.life -= dt;
      seg.set(prev, b.mesh.position);
      let hit = false;
      for (const [id, r] of ores) {
        at.set(r.x, r.y + 1.5, r.z);
        seg.closestPointToPoint(at, true, near);
        if (near.distanceTo(at) < 3.2) {
          MINED.get(siteKey).add(id);
          scene.remove(r.mesh, r.glow);
          ores.delete(id);
          explode(at, 1.6, 0x4affd8);
          S.ore += r.amount;
          toast("+" + r.amount + " ore");
          sound.boom(0.35);
          hit = true;
          break;
        }
      }
      const p = b.mesh.position;
      if (!hit && p.y < T.h(p.x, p.z)) (explode(p, 0.5, 0xc9a070), (hit = true));
      if (hit || b.life <= 0) (scene.remove(b.mesh), bolts.splice(i, 1));
    }
  }
  function updateBeam(dt) {
    const want = S.beam || keys.has("KeyB");
    const gy = Math.max(T.h(P.x, P.z), T.sea);
    const alt = P.y - gy;
    const on = want && !P.landed && P.descent >= 1 && alt < 30;
    beam.visible = beamSpot.visible = on;
    sound.beam(on);
    if (on) {
      beam.position.set(P.x, P.y - 0.6, P.z);
      beam.scale.set(1, alt + 0.6, 1);
      beamSpot.position.set(P.x, gy + 0.4, P.z);
      beamMat.uniforms.uTime.value = t;
      spawnT -= dt;
      if (spawnT <= 0) {
        // The nearest creature inside the beam's reach.
        let best = null, bd = 10;
        for (const c of critters) {
          const d = Math.hypot(c.x - P.x, c.z - P.z);
          if (!c.lift && d < bd) (bd = d), (best = c);
        }
        if (best) {
          best.lift = { k: 0, from: best.g.position.clone(), wob: Math.random() * 6 };
          spawnT = 1.1;
          sound.tone(300 + Math.random() * 200, 900, 0.3, "sine", 0.08);
        } else if (t > beamSaid) {
          toast(livingWorld ? "Hover over a creature to beam it up" : "Nothing living here");
          beamSaid = t + 3;
          spawnT = 1;
        } else spawnT = 0.3;
      }
      if (Math.random() < dt * 40) particles.spawn(V(P.x + (Math.random() - 0.5) * 5, gy + 0.5, P.z + (Math.random() - 0.5) * 5), V(0, 8, 0), 0x5affd8, 0.5, 1.1);
    }
    for (const c of critters) {
      if (!c.lift) continue;
      const l = c.lift;
      l.k += (dt / 2.2) * (on ? 1 : -1.6);
      if (l.k >= 1) {
        scene.remove(c.g);
        critters.splice(critters.indexOf(c), 1);
        S.specimens++;
        toast("Specimen aboard");
        sound.tone(700, 1400, 0.2, "triangle", 0.12);
        continue;
      }
      if (l.k <= 0) {
        c.lift = null;
        continue;
      }
      c.g.position.lerpVectors(l.from, dummy.set(P.x, P.y - 0.8, P.z), l.k * l.k * 0.6 + l.k * 0.4);
      c.g.rotation.set(Math.sin(t * 2 + l.wob) * 0.5, t * 1.4 + l.wob, Math.cos(t * 1.7 + l.wob) * 0.4);
    }
  }

  /* ---- sky and light for the time of day ---- */
  function setSky() {
    const A = profile.atmosphere, L = profile.lighting;
    const sun = sunAt(day, (info.surfaceSeed % 628) / 100);
    const dens = Math.min(A.density, 1.6);
    const warm = clamp((0.5 - sun.el) / 0.35, 0, 1);
    const bright = 0.5 + 0.5 * clamp((sun.el - 0.1) / 0.5, 0, 1);
    const horizon = mixHex(mixHex(A.day, 0xffffff, 0.3), A.dusk, warm);
    const zenith = mixHex(A.day, A.night, warm * 0.6).multiplyScalar(0.8);
    const u = atmoDome.material.uniforms;
    u.uSun.value.set(sun.dir.x, sun.dir.y, sun.dir.z);
    u.uHorizon.value.copy(horizon);
    u.uZenith.value.copy(zenith);
    u.uSunCol.value.set(L.sun);
    u.uDens.value = dens;
    u.uBright.value = bright;
    u.uWarm.value = warm * dens;
    atmoDome.visible = dens > 0.01;
    sunLight.color.set(L.sun).lerp(hex(0xff9a5a), warm * 0.5);
    sunLight.intensity = (1.5 + 2.2 * L.sunIntensity * Math.sin(sun.el)) * (dens > 0.01 ? 1 : 1.3);
    sunLight.position.set(sun.dir.x, sun.dir.y, sun.dir.z).multiplyScalar(200).add(camera.position);
    sunLight.target.position.copy(camera.position);
    hemi.color.copy(mixHex(L.hemi, A.day, 0.3));
    hemi.groundColor.set(L.ground);
    hemi.intensity = (0.25 + 0.55 * Math.min(dens, 1)) * bright;
    sunSprite.position.copy(camera.position).addScaledVector(V(sun.dir.x, sun.dir.y, sun.dir.z), 7000);
    sunSprite.material.color.set(L.sun);
    sunSprite.scale.setScalar(dens > 0.01 ? 800 : 500);
    // The air in the distance takes the colour of the horizon; an airless world fades into darkness.
    scene.fog.color.copy(dens > 0.01 ? horizon.clone().multiplyScalar(bright) : hex(0x020308));
    scene.fog.near = dens > 0.01 ? 30 + 40 / Math.max(0.6, A.haze) : 85;
    scene.fog.far = 152;
    sky.position.copy(camera.position);
    atmoDome.position.copy(camera.position);
  }

  /* ---- entering and leaving ---- */
  function enter({ body: b, star, dir, seed }) {
    info = b.info;
    profile = planetProfile(info, { star, seed });
    T = makeTerrain(profile, info.surfaceSeed, originFor(dir));
    siteKey = seed + "/" + info.id + "/" + T.origin.ox + "," + T.origin.oz;
    if (!MINED.has(siteKey)) MINED.set(siteKey, new Set());
    spot = landingSpot(T, 0, 0);
    spot.y = T.addPad(spot.x, spot.z, 8, 17).y; // a level place to touch down
    cityPos = null;
    if (info.homeworld) {
      const c = landingSpot(T, spot.x + 95, spot.z + 20);
      cityPad = T.addPad(c.x, c.z, 17, 36);
      cityPos = { x: c.x, z: c.z, y: cityPad.y };
      cityGroup = makeCity(8);
      cityGroup.position.set(c.x, cityPad.y, c.z);
      scene.add(cityGroup);
    }
    // A glowing ring marks where you came down.
    ring = new THREE.Mesh(new THREE.RingGeometry(4.6, 5.1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 1.5, 1.3), transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
    ring.position.set(spot.x, spot.y + 0.15, spot.z);
    scene.add(ring);
    livingWorld = (info.biodiversity || 0) > 0;
    const base = (info.surfaceSeed % 997) / 997;
    hues = info.homeworld ? [0.08, 0.78, 0.93, 0.14] : [base, (base + 0.12) % 1, (base + 0.5) % 1];
    day = (info.surfaceSeed % 100) / 100;
    scene.add(sky);
    buildProps();
    scene.add(ship.group);
    P.x = spot.x;
    P.z = spot.z;
    P.y = spot.y + 60;
    P.yaw = cityPos ? Math.atan2(cityPos.x - spot.x, cityPos.z - spot.z) : ((info.surfaceSeed % 628) / 100) % 6.283;
    P.speed = P.tilt = P.bank = P.idle = 0;
    P.hover = 1.3;
    P.descent = 0;
    P.landed = true;
    serviceT = 0;
    gesture = false;
    cam.ready = false;
    look.yaw = look.pitch = 0;
    look.zoom = 1;
    cx = cz = 1e9;
    rebuild(spot.x, spot.z);
    liquid.visible = !!T.liquid;
    if (T.liquid) {
      const m = liquid.material;
      m.dispose();
      liquid.material = T.liquid.kind === "lava"
        ? new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 0.75, 0.12), transparent: false })
        : new THREE.MeshStandardMaterial({ color: T.liquid.color, transparent: true, opacity: T.liquid.opacity, roughness: T.liquid.kind === "ice" ? 0.25 : 0.08, metalness: 0.25 });
      liquid.position.y = T.sea;
    }
    where = "Landing on " + info.name;
    active = true;
    update(0.001);
  }

  function exit() {
    active = false;
    sound.beam(false);
    scene.remove(ship.group);
    scene.remove(sky);
    for (const m of propMeshes) (scene.remove(m), m.dispose());
    for (const g of new Set(propMeshes.filter((m) => m.userData.own).map((m) => m.geometry))) g.dispose();
    for (const m of propMats) m.dispose();
    propMeshes = [];
    propMats = [];
    for (const r of ores.values()) scene.remove(r.mesh, r.glow);
    ores.clear();
    for (const c of critters) scene.remove(c.g);
    critters.length = 0;
    for (const l of bolts) scene.remove(l.mesh);
    bolts.length = 0;
    if (cityGroup) (scene.remove(cityGroup), (cityGroup = null));
    if (ring) (scene.remove(ring), ring.geometry.dispose(), ring.material.dispose(), (ring = null));
    beam.visible = beamSpot.visible = false;
    T = null;
    return { yaw: P.yaw };
  }

  /* ---- each frame ---- */
  function update(dt) {
    t += dt;
    day += dt / profile.lighting.dayLength;
    const portrait = Math.max(1, 0.85 / camera.aspect);
    if (pointers.size >= 2) gesture = true;
    else if (!pointers.size) gesture = false;
    const p = pointers.size === 1 && !gesture ? [...pointers.values()][0] : null;
    const kx = (keys.has("KeyA") || keys.has("ArrowLeft") ? 1 : 0) - (keys.has("KeyD") || keys.has("ArrowRight") ? 1 : 0);
    const thrust = keys.has("KeyW") || keys.has("ArrowUp");
    const boost = S.boost || keys.has("Space") || keys.has("ShiftLeft");
    const touching = p && !p.look;
    const manual = !!(touching || kx || thrust || boost) && P.descent >= 1;

    /* landing: come down on the ring, then wait on the ground */
    if (P.descent < 1) {
      P.descent = Math.min(1, P.descent + dt / 2.6);
      const e = 1 - Math.pow(1 - P.descent, 3);
      P.y = spot.y + 1.3 + 58 * (1 - e);
      P.speed = 0;
      if (P.descent >= 1) (where = "Landed on " + info.name), toast("Landed. Hold to fly low over the ground", 4), sound.tone(220, 110, 0.3, "triangle", 0.12);
      if (Math.random() < dt * 60) particles.spawn(V(P.x + (Math.random() - 0.5) * 5, spot.y + 0.6, P.z + (Math.random() - 0.5) * 5), V((Math.random() - 0.5) * 14, 2, (Math.random() - 0.5) * 14), 0x6a6258, 0.8, 1.1, 1.5);
    }
    if (manual) (P.landed = false), (P.idle = 0);
    else P.idle += dt;

    /* steering and speed */
    let yawRate = 0, target = 0;
    if (manual) {
      let want = P.yaw;
      if (touching) {
        const ndc = V((p.x / innerWidth) * 2 - 1, -(p.y / innerHeight) * 2 + 1, 0.5);
        const ray = ndc.unproject(camera).sub(camera.position).normalize();
        want = Math.atan2(ray.x, ray.z);
        look.yaw *= 1 - dt * 2;
        look.pitch *= 1 - dt * 2;
        target = 38;
      }
      if (kx) want = P.yaw + kx * 0.7;
      if (thrust) target = 38;
      if (boost) target = 120;
      let dy = want - P.yaw;
      dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      const turn = clamp(dy * 3, -1.8, 1.8) * dt;
      P.yaw += turn;
      yawRate = turn / Math.max(dt, 1e-4);
    }
    if (S.beam || keys.has("KeyB")) target *= 0.45;
    P.speed += (target - P.speed) * Math.min(1, dt * (target > P.speed ? 1.8 : 2.8));
    S.speed = P.speed;
    const fx = Math.sin(P.yaw), fz = Math.cos(P.yaw);
    P.x += fx * P.speed * dt;
    P.z += fz * P.speed * dt;
    if (Math.abs(P.x - cx) > SNAP || Math.abs(P.z - cz) > SNAP) rebuild(P.x, P.z);

    /* follow the ground */
    const here = T.h(P.x, P.z), ahead = T.h(P.x + fx * 7, P.z + fz * 7), ahead2 = T.h(P.x + fx * 16, P.z + fz * 16);
    const floor = Math.max(here, ahead, ahead2 - 1, T.sea);
    if (P.descent >= 1) {
      P.hover += ((P.landed ? 1.3 : HOVER + (boost ? 3 : 0)) - P.hover) * Math.min(1, dt * 3);
      const wantY = floor + P.hover;
      P.y += (wantY - P.y) * Math.min(1, dt * (wantY > P.y ? 6 : 3.5));
      if (P.y < floor + 1.2 && !P.landed) P.y = floor + 1.2;
      if (P.landed) P.y = Math.max(here, T.sea) + 1.3 + (P.hover - 1.3);
    }
    const slopeAhead = Math.atan2(ahead - here, 7);
    P.tilt += (clamp(slopeAhead * 0.8, -0.4, 0.4) + P.speed * 0.0012 - P.tilt) * Math.min(1, dt * 3);
    P.bank += (clamp(-yawRate * 0.55, -0.75, 0.75) - P.bank) * Math.min(1, dt * 4);
    ship.group.position.set(P.x, P.y, P.z);
    ship.group.rotation.set(-(P.tilt + (P.descent < 1 ? 0.1 : 0)), P.yaw, 0, "YXZ");
    ship.body.rotation.z = P.bank + Math.sin(t * 0.8) * 0.02;
    ship.body.position.y = Math.sin(t * 1.3) * 0.12;
    ship.update(t, clamp(Math.sqrt(P.speed / 90), 0.12, 1.5) * (P.landed ? 0.35 : 1) + (P.descent < 1 ? 0.7 : 0));
    ship.group.updateMatrixWorld(true);
    sound.engine(clamp(P.speed / 200, 0, 1) * (P.descent < 1 ? 0.6 : 1) + (P.descent < 1 ? 0.2 : 0));

    /* camera */
    const dist = 13 * portrait * look.zoom * (1 + clamp(P.speed - 60, 0, 120) / 700);
    const cyaw = P.yaw + look.yaw, elev = clamp(0.34 + look.pitch * 0.9, 0.05, 1.3);
    const want = V(-Math.sin(cyaw) * Math.cos(elev), Math.sin(elev), -Math.cos(cyaw) * Math.cos(elev)).multiplyScalar(dist);
    const aim = V(fx * 6 * Math.max(0, 1 - Math.abs(look.yaw)), 1.5, fz * 6 * Math.max(0, 1 - Math.abs(look.yaw)));
    if (!cam.ready) (cam.off.copy(want), cam.aim.copy(aim), (cam.ready = true));
    cam.off.lerp(want, Math.min(1, dt * 5));
    cam.aim.lerp(aim, Math.min(1, dt * 6));
    camera.position.set(P.x + cam.off.x, P.y + cam.off.y, P.z + cam.off.z);
    const camFloor = Math.max(T.h(camera.position.x, camera.position.z), T.sea) + 2.4;
    if (camera.position.y < camFloor) camera.position.y = camFloor;
    camera.lookAt(P.x + cam.aim.x, P.y + cam.aim.y, P.z + cam.aim.z);
    camera.updateMatrixWorld();
    setSky();
    ground.material.envMapIntensity = 0.5;
    if (T.liquid) {
      liquid.position.set(Math.round(camera.position.x / 30) * 30, T.sea, Math.round(camera.position.z / 30) * 30);
      if (T.liquid.kind === "lava") liquid.material.color.setRGB(2.4 + Math.sin(t * 1.3) * 0.3, 0.65 + Math.sin(t * 2.1) * 0.12, 0.1);
    }
    ring?.scale.setScalar(1 + Math.sin(t * 2.2) * 0.04);
    if (ring) ring.visible = Math.hypot(P.x - spot.x, P.z - spot.z) < 260;

    /* things to do */
    cool -= dt;
    if ((S.fire || keys.has("KeyF")) && cool <= 0 && P.descent >= 1) (fire(V(fx, -0.02, fz).normalize()), (cool = 0.19));
    updateBolts(dt);
    updateCritters(dt);
    updateBeam(dt);
    // Home's pad: your people refit the ship.
    serviceT -= dt;
    if (cityPos && serviceT <= 0 && Math.hypot(P.x - cityPos.x, P.z - cityPos.z) < 32 && (S.hull < 100 || S.charge < 100)) {
      S.hull = 100;
      S.charge = 100;
      serviceT = 60;
      toast("Your people refit the ship: hull and charge restored", 4);
      sound.tone(400, 800, 0.4, "sine", 0.1);
    }
    // Dust kicked up by a low, fast ship; engine glow on the ground.
    if (P.speed > 20 && P.y - here < 9 && Math.random() < dt * 45) particles.spawn(V(P.x - fx * 2 + (Math.random() - 0.5) * 3, here + 0.4, P.z - fz * 2 + (Math.random() - 0.5) * 3), V(-fx * 6, 2, -fz * 6), 0x6e665a, 0.7, 1, 1.4);
    particles.update(dt);
    flashLight.intensity *= Math.max(0, 1 - dt * 6);
    if (P.descent >= 1) where = P.landed ? "Landed on " + info.name : "Flying over " + info.name;
    return where;
  }

  /* ---- the little radar, in the map's canvas: you in the middle, the way you face upward ---- */
  function drawRadar(mx) {
    mx.clearRect(0, 0, 200, 200);
    const R = 135, k = 90 / R, fx = Math.sin(P.yaw), fz = Math.cos(P.yaw);
    mx.strokeStyle = "rgba(120,220,255,.2)";
    mx.lineWidth = 1;
    for (const r of [R / 3, (2 * R) / 3, R]) (mx.beginPath(), mx.arc(100, 100, r * k, 0, 7), mx.stroke());
    const to = (x, z) => {
      const dx = x - P.x, dz = z - P.z;
      return [100 + (-dx * fz + dz * fx) * k, 100 - (dx * fx + dz * fz) * k, Math.hypot(dx, dz)];
    };
    const dot = (x, z, color, size, sq) => {
      const [sx, sy, d] = to(x, z);
      if (d > R) return;
      mx.fillStyle = color;
      if (sq) mx.fillRect(sx - size, sy - size, size * 2, size * 2);
      else (mx.beginPath(), mx.arc(sx, sy, size, 0, 7), mx.fill());
    };
    if (cityPos) dot(cityPos.x, cityPos.z, "#ffd24a", 6, true);
    dot(spot.x, spot.z, "rgba(150,255,235,.9)", 3.5);
    for (const r of ores.values()) dot(r.x, r.z, "#3affd8", 3.5, true);
    for (const c of critters) dot(c.x, c.z, "#ff9ad0", 3);
    mx.fillStyle = "#fff";
    mx.beginPath();
    mx.moveTo(100, 89);
    mx.lineTo(108, 110);
    mx.lineTo(100, 105);
    mx.lineTo(92, 110);
    mx.fill();
  }

  function resize(ratio) {
    camera.aspect = innerWidth / innerHeight;
    camera.fov = camera.aspect < 0.8 ? 68 : 55;
    camera.updateProjectionMatrix();
    particles.points.material.uniforms.uH.value = (innerHeight * ratio) / (2 * Math.tan(camera.fov / 114.6));
  }
  resize(1);

  return {
    scene, camera, enter, exit, update, drawRadar, resize,
    get active() { return active; },
    get state() { return { P, T, info, profile, ores, critters, spot, cityPos, siteKey }; },
  };
}
