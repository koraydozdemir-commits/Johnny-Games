// Dole Simulator rules. Shared by the multiplayer server (workers/dole-simulator/worker.js) and the offline
// mode in games/Dole Simulator.html, so online and offline play by exactly the same rules.
// The Sim owns money, copper, the dole, Suspicion, heat, the Gardai, the trains and the scrapyard price.
// Clients move themselves and ask the Sim to do things (collect dole, graft, sell, buy); it checks every ask.
// Map: a fictional northside Dublin estate. Darndeel (west) and Coalock (east). North is -z.

// ---------------- the map (shared so the server can do line of sight and Garda routes) ----------------
export const BOUNDS = { x0: -128, x1: 128, z0: -118, z1: 252 };   // the estate is the north end; the town runs south of it (17 Dec 2026)
export const RAIL_Z = -108;
// road bands [x0, z0, x1, z1]
export const ROADS = [
  [-128, -64, 128, -56], [-128, -4, 128, 4], [-128, 56, 128, 64],
  [-84, -64, -76, 64], [-4, -64, 4, 64], [76, -64, 84, 64],
  // the town: High Street, the industrial road and the seafront road, and the roads down to them
  [-128, 96, 128, 104], [-128, 176, 128, 184], [-128, 236, 128, 244],
  [-84, 64, -76, 184], [-4, 64, 4, 244], [76, 64, 84, 184]
];
// houses: { x0, z0, x1, z1 } is the house itself, door is a point in the front garden, face is the way the front faces
export const HOUSES = [];
function rowZ(x, n, zHouse0, face, area, boarded = []) {
  // a terrace along x, fronts facing -z (face -1) or +z (face +1)
  for (let i = 0; i < n; i++) {
    const x0 = x + i * 6, h = { x0, x1: x0 + 6, z0: zHouse0, z1: zHouse0 + 8, face: [0, face], area, boarded: boarded.includes(i) };
    h.door = [x0 + 3, face < 0 ? zHouse0 - 2 : zHouse0 + 10];
    h.gate = face < 0 ? zHouse0 - 4 : zHouse0 + 12; // where the garden meets the footpath
    HOUSES.push(h);
  }
}
function rowX(z, n, xHouse0, face, area, boarded = []) {
  // a terrace along z, fronts facing -x (face -1) or +x (face +1)
  for (let i = 0; i < n; i++) {
    const z0 = z + i * 6, h = { x0: xHouse0, x1: xHouse0 + 8, z0, z1: z0 + 6, face: [face, 0], area, boarded: boarded.includes(i) };
    h.door = [face < 0 ? xHouse0 - 2 : xHouse0 + 10, z0 + 3];
    h.gate = face < 0 ? xHouse0 - 4 : xHouse0 + 12;
    HOUSES.push(h);
  }
}
// Darndeel first: new players get a gaff there before Coalock fills up
rowZ(-72, 11, 10, -1, 'Darndeel');          // B3 north row, facing the main road
rowZ(-72, 11, 42, 1, 'Darndeel', [8]);        // B3 south row, facing the south road (one boarded-up: a trap house)
rowX(-54, 8, -98, 1, 'Darndeel');           // A2, facing the west avenue
rowX(6, 8, -98, 1, 'Darndeel', [4]);          // A3 (one boarded-up: a trap house)
rowZ(8, 11, 10, -1, 'Coalock', [3, 6, 8]);  // C3 north row (boarded-up houses, one of them a trap house)
rowZ(8, 11, 42, 1, 'Coalock');              // C3 south row
rowX(-54, 8, 90, -1, 'Coalock');            // D2, facing the east avenue
// big buildings [x0, z0, x1, z1, height, name]
export const BUILDINGS = [
  [8, -44, 72, -14, 8, 'shops'],        // the shopping centre (shopfronts face the car park, south)
  [92, 10, 120, 40, 7, 'station'],      // Garda station
  [-50, -90, -34, -76, 5, 'exchange'],  // phone exchange
  [108, -80, 120, -70, 3.2, 'office']   // scrapyard office
];
// ---- walls ----
// SOLIDS block a Garda's view (anything about head height). WALLS stop them moving (SOLIDS plus low walls,
// see-through fences and parked cars). These mirror what the client draws and collides the player with.
export const SOLIDS = [], WALLS = [];
const tall = (x0, z0, x1, z1) => { const b = [Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1)]; SOLIDS.push(b); WALLS.push(b); };
const low = (x0, z0, x1, z1) => WALLS.push([Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1)]);
for (const h of HOUSES) {
  tall(h.x0, h.z0, h.x1, h.z1);
  // garden walls and back fence, in the house's own coordinates (u along the terrace, v into the house)
  const [fx, fz] = h.face;
  const U = fz ? [1, 0] : [0, 1], V = fz ? [0, -fz] : [-fx, 0];
  const o = fz ? [h.x0, fz < 0 ? h.z0 : h.z1] : [fx < 0 ? h.x0 : h.x1, h.z0];
  const L = (add, u0, v0, u1, v1) => add(o[0] + U[0] * u0 + V[0] * v0, o[1] + U[1] * u0 + V[1] * v0, o[0] + U[0] * u1 + V[0] * v1, o[1] + U[1] * u1 + V[1] * v1);
  L(low, 0, -4.2, 2.3, -3.9); L(low, 3.7, -4.2, 6, -3.9); L(low, -0.1, -4, 0.1, 0);
  L(tall, 0, 13.9, 6, 14.1); L(tall, -0.05, 8, 0.05, 14);
}
for (const b of BUILDINGS) tall(b[0], b[1], b[2], b[3]);
// building site hoardings (each has one gate)
for (const [x0, z0, x1, z1] of [[-124, -98, -84, -66], [6, -98, 76, -66]]) {
  const w = x0 < 0;
  tall(x0, z0 - 0.15, x1, z0 + 0.15); tall(x0 - 0.15, z0, x0 + 0.15, z1);
  if (w) { tall(x0, z1 - 0.15, x1, z1 + 0.15); tall(x1 - 0.15, z0, x1 + 0.15, -80); tall(x1 - 0.15, -72, x1 + 0.15, z1); }
  else { tall(x1 - 0.15, z0, x1 + 0.15, z1); tall(x0, z1 - 0.15, 36, z1 + 0.15); tall(44, z1 - 0.15, x1, z1 + 0.15); }
}
// scrapyard
tall(86, -98.15, 124, -97.85); tall(85.85, -98, 86.15, -66); tall(123.85, -98, 124.15, -66); tall(86, -66.15, 96, -65.85); tall(106, -66.15, 124, -65.85);
// site cabins and the gang lock-up
for (const [x, z] of [[-120, -96], [-108, -96], [66, -96], [54, -96]]) tall(x, z, x + 7, z + 3);
tall(-29, -41, -23, -38);
// low or see-through: rail palisade, lookout wall, parked squad cars and cars at the shops, the burnt-out car
for (const [a, b] of [[-128, -101.6], [-98.4, -41.6], [-38.4, 18.4], [21.6, 98.4], [101.6, 128]]) low(a, -102.04, b, -101.96);
low(-59, -30.3, -53, -29.7);
for (let k = 0; k < 3; k++) low(98.8 + k * 7, 45.6, 101.2 + k * 7, 50.4);
for (const x of [14.5, 29.5, 44.5, 59.5]) low(x - 2.3, -7.8, x + 2.3, -5.8);
low(-21.5, -50.2, -18.5, -45.8);
// the bonfire pile, the scrap heaps and the cable drums on the building sites
low(-42.6, -36.6, -37.4, -31.4);
for (const b of [[110.7,-88.3,115.3,-83.7], [103.6,-94.2,105.9,-91.8], [95.2,-85.2,99.8,-80.6], [111,-89.5,115,-85.5], [117.5,-94.6,121.9,-90.1], [107.1,-83.4,110.9,-79.6], [92.4,-96.5,97.6,-91.3], [112.7,-86.6,117.7,-81.7], [103.6,-96.9,108.3,-92.3], [93.8,-88.8,98.9,-83.8], [115.8,-91.8,120.2,-87.4], [91.1,-92.8,95.2,-88.7], [111.4,-92.2,114.1,-89.6], [89.3,-86.4,94.3,-81.4], [112.6,-91.2,115.4,-88.8]]) low(...b);
for (const [x, z] of [[-112, -88], [-98, -74], [-116, -72], [18, -88], [36, -78], [58, -90], [66, -72]]) low(x - 0.6, z - 0.9, x + 0.6, z + 0.9);


// ---------------- the town (17 Dec 2026) ----------------
// South of the estate: High Street, the retail park, the canal and park, the industrial estate, the motorway
// (in a cutting, crossed by bridges) and the seafront. Everything here is shared so the server can do line of sight.
export const TOWN_WALLS = [];
const bx = (x0, z0, x1, z1) => [Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1)];
const tallT = (...a) => { const b = bx(...a); SOLIDS.push(b); WALLS.push(b); TOWN_WALLS.push(b); };
const lowT = (...a) => { const b = bx(...a); WALLS.push(b); TOWN_WALLS.push(b); };
// buildings: [x0, z0, x1, z1, height, name, face (-1 north, +1 south, 0 none), sign colour, kind]
export const TOWN_B = [];
// shops you walk up to: where you stand is "at"
export const TOWN_SHOPS = [];
function townShop(id, name, col, b, h, face, kind, o = {}) {
  const [x0, z0, x1, z1] = b;
  TOWN_B.push([x0, z0, x1, z1, h, name, face, col, kind]); tallT(x0, z0, x1, z1);
  const s = Object.assign({ id, name, col, kind, face, b: [x0, z0, x1, z1, h], at: [(x0 + x1) / 2, face < 0 ? z0 - 0.9 : z1 + 1.6] }, o);
  TOWN_SHOPS.push(s); return s;
}
export const shopById = (id) => TOWN_SHOPS.find((s) => s.id === id);
// High Street, south side (fronts face north onto the road)
townShop('centro', 'Centro', '#e0262d', [-72, 106.5, -60, 120.5], 5.2, -1, 'shop', { till: 1 });
townShop('pharma', 'Pharma Plus', '#1f9d63', [-60, 106.5, -48, 120.5], 5.2, -1, 'shop', { till: 1 });
townShop('vape', 'Cloud Nine Vapes', '#7b3fe0', [-48, 106.5, -36, 120.5], 5.2, -1, 'shop', { till: 1 });
townShop('pawn', 'Gold & Loan Pawn', '#c79a12', [-36, 106.5, -24, 120.5], 5.2, -1, 'pawn', { till: 1 });
townShop('credit', 'Northside Credit Union', '#1b5fb5', [-24, 106.5, -12, 120.5], 5.6, -1, 'bank', {});
townShop('clothes', 'Trackie Palace', '#e07b12', [12, 106.5, 30, 120.5], 5.2, -1, 'clothes', {});
townShop('booth', 'The Booth', '#15151a', [30, 106.5, 48, 120.5], 5.2, -1, 'studio', {});
townShop('agent', 'Key Properties', '#2a7f9e', [48, 106.5, 66, 120.5], 5.2, -1, 'agent', {});
townShop('spar', 'Sparr', '#1c8a3c', [88, 106.5, 106, 120.5], 5.4, -1, 'shop', { till: 1 });
townShop('chipper', 'Tony\'s Chipper', '#d9a21b', [-122, 106.5, -104, 120.5], 5, -1, 'shop', { till: 1 });
townShop('bookies', 'Paddy Winnings', '#0f7a3a', [108, 106.5, 124, 120.5], 5, -1, 'shop', { till: 1 });
// the retail park (north of High Street, fronts face the car park)
townShop('super', 'SuperSave', '#d62828', [12, 70, 44, 86], 7.5, 1, 'shop', { till: 1, canopy: 1 });
townShop('tech', 'Techbox', '#0b57d0', [48, 70, 72, 86], 6.5, 1, 'shop', { till: 1, canopy: 1 });
// petrol station, chop shop, pub
townShop('petrol', 'Cofflan Fuels', '#0d7a3a', [100, 130, 122, 140], 4, -1, 'shop', { till: 1 });
townShop('chop', 'Dazzer\'s Motors', '#4a4f57', [10, 134, 34, 148], 5.5, -1, 'chop', {});
townShop('pub', 'The Salty Dog', '#8a4b1f', [10, 222, 38, 233.5], 6, 1, 'pub', {});
// the industrial estate: warehouses (fronts face the industrial road) and the cash-in-transit depot
townShop('wh1', 'Hollis Haulage', '#59626b', [-70, 162, -30, 174], 8, 1, 'warehouse', {});
townShop('wh2', 'Pallet World', '#6b5a3f', [-24, 162, -8, 174], 8, 1, 'warehouse', {});
townShop('wh3', 'Eurofreight', '#3f5a6b', [10, 162, 40, 174], 8, 1, 'warehouse', {});
townShop('wh4', 'DJ Wholesale', '#6b3f4a', [46, 162, 70, 174], 8, 1, 'warehouse', {});
townShop('wh5', 'Murphy Cash & Carry', '#4a6b3f', [-70, 188, -30, 202], 8, -1, 'warehouse', {});
townShop('wh6', 'Tech Returns Ltd', '#3f3f6b', [-24, 188, -8, 202], 8, -1, 'warehouse', {});
townShop('cit', 'SecureCash', '#1a1a1a', [10, 188, 50, 202], 6.5, -1, 'cit', {});
// plain buildings: the town flats and a row of seafront amusements
for (const [x0, z0, x1, z1, h, n] of [[-70, 70, -46, 90, 12, 'flats'], [-42, 70, -12, 90, 12, 'flats'], [-70, 224, -22, 233.5, 5, 'amusements']]) { TOWN_B.push([x0, z0, x1, z1, h, n, 0, '#8d97a1', 'plain']); tallT(x0, z0, x1, z1); }
// petrol station canopy pillars and pumps
tallT(94, 116, 94.6, 116.6); tallT(120, 116, 120.6, 116.6); tallT(94, 125, 94.6, 125.6); tallT(120, 125, 120.6, 125.6);
export const PUMPS = [[99, 120.5], [107, 120.5], [115, 120.5]];
for (const [x, z] of PUMPS) lowT(x - 0.5, z - 0.4, x + 0.5, z + 0.4);
// the cash-in-transit depot compound and the chop shop yard
tallT(8, 186, 52, 186.3); tallT(8, 186, 8.3, 204); tallT(51.7, 186, 52, 204); tallT(8, 203.7, 52, 204);
tallT(8, 132.7, 8.3, 150); tallT(35.7, 132.7, 36, 150); tallT(8, 149.7, 36, 150);
// ---- the canal and the motorway: both run in a cutting and can only be crossed at the bridges ----
export const CANAL = [150, 158], MOTORWAY = [206, 222];
export const BRIDGES_CANAL = [[-106, -102], [-86, -74], [-6, 6], [40, 44], [74, 86]];   // [x0, x1]: the road bridges are wider than the road
export const BRIDGES_MWAY = [[-106, -102], [-6, 6], [56, 60]];
function wallGaps(z0, z1, gaps) {
  let x = BOUNDS.x0;
  for (const [a, b] of gaps) { if (a > x) lowT(x, z0, a, z1); x = b; }
  if (x < BOUNDS.x1) lowT(x, z0, BOUNDS.x1, z1);
}
wallGaps(CANAL[0], CANAL[1], BRIDGES_CANAL); wallGaps(MOTORWAY[0], MOTORWAY[1], BRIDGES_MWAY);
// the park (west) with hedges that hide you from the Gardai, and the sea wall
export const HEDGES = [
  [-122, 72, -104, 73], [-110, 80, -109, 94], [-124, 84, -116, 85], [-100, 70, -99, 84],
  [-120, 112, -100, 113], [-100, 112, -99, 128], [-124, 128, -108, 129], [-112, 128, -111, 144], [-104, 136, -92, 137], [-96, 118, -95, 132],
  [-122, 162, -106, 163], [-112, 162, -111, 176], [-100, 166, -90, 167]
];
for (const h of HEDGES) tallT(...h);
// the sea starts past the beach; a low wall keeps you on the sand
export const SEA_Z = 250;
lowT(BOUNDS.x0, SEA_Z, BOUNDS.x1, BOUNDS.z1 + 1);
// where the town's bonfires could go: the beach
export const BEACH_FIRES = [[-80, 247], [0, 247], [84, 247]];
// ATMs: [x, z, name]. Phase 2 hangs the robbing off these.
export const ATMS = [[-14, 105.6, 'Credit Union ATM'], [43.5, 87.4, 'SuperSave ATM'], [118, 129.1, 'Petrol station ATM'], [34, 235.1, 'Salty Dog ATM'], [11, -12.6, 'Estate ATM']];
export const TOWN_POI = [
  ['🛒', 'SuperSave', 28, 89.6], ['💻', 'Techbox', 60, 89.6], ['🏪', 'Centro', -66, 105.6], ['🌳', 'Sparr', 97, 105.6], ['💊', 'Pharma Plus', -54, 105.6], ['💨', 'Cloud Nine Vapes', -42, 105.6],
  ['💍', 'Gold & Loan Pawn', -30, 105.6], ['🏦', 'Credit Union', -18, 105.6], ['👕', 'Trackie Palace', 21, 105.6], ['🎤', 'The Booth', 39, 105.6], ['🔑', 'Key Properties', 57, 105.6],
  ['⛽', 'Petrol station', 111, 129.1], ['🔧', 'Chop shop', 22, 133.1], ['🍺', 'The Salty Dog', 24, 235.1], ['🏭', 'Industrial estate', 0, 180], ['💼', 'SecureCash depot', 30, 187.1],
  ['🌳', 'The Park', -108, 120], ['🌉', 'Motorway bridge', 0, 214], ['🏖️', 'Seafront', 0, 247]
];

// does the segment a->b pass through a box? (2D slab test, each box grown by r)
function hits(list, ax, az, bx, bz, r = 0) {
  const dx = bx - ax, dz = bz - az;
  let t = 1;
  for (const s of list) {
    let t0 = 0, t1 = t;
    if (Math.abs(dx) < 1e-9) { if (ax <= s[0] - r || ax >= s[2] + r) continue; }
    else { let ta = (s[0] - r - ax) / dx, tb = (s[2] + r - ax) / dx; if (ta > tb) [ta, tb] = [tb, ta]; t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); if (t0 >= t1) continue; }
    if (Math.abs(dz) < 1e-9) { if (az <= s[1] - r || az >= s[3] + r) continue; }
    else { let ta = (s[1] - r - az) / dz, tb = (s[3] + r - az) / dz; if (ta > tb) [ta, tb] = [tb, ta]; t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); if (t0 >= t1) continue; }
    t = t0;
  }
  return t;
}
export const blocked = (ax, az, bx, bz) => hits(SOLIDS, ax, az, bx, bz) < 1;
export const walled = (ax, az, bx, bz, r = 0) => hits(WALLS, ax, az, bx, bz, r) < 1;
// how far you can see from (x, z) facing yaw before something is in the way
export function sightLen(x, z, yaw, max) { return max * hits(SOLIDS, x, z, x + Math.sin(yaw) * max, z + Math.cos(yaw) * max); }

// ---- what a Garda can see: a cone in front of them, plus anyone right beside them. Walls block both. ----
export const VIEW = { foot: { range: 26, half: 1.05 }, car: { range: 28, half: 0.85 } };
export const NEAR = 5;
export const viewOf = (kind) => (kind ? VIEW.car : VIEW.foot);
export function inView(kind, x, z, yaw, tx, tz) {
  const V = viewOf(kind), d = Math.hypot(tx - x, tz - z);
  if (d >= V.range) return false;
  if (d > NEAR) { const a = Math.atan2(tx - x, tz - z) - yaw; if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) > V.half) return false; }
  return !blocked(x, z, tx, tz);
}

// ---- walking and driving round walls: A* on a 1 m grid ----
const GW = 256, GH = 372, GX0 = -128, GZ0 = -118;
export const FOOT_R = 0.35, CAR_R = 1.2;
const grids = {};
function grid(r) {
  if (grids[r]) return grids[r];
  const g = new Uint8Array(GW * GH);
  for (const b of WALLS) {
    for (let j = Math.max(0, Math.floor(b[1] - r - GZ0)); j < Math.min(GH, Math.ceil(b[3] + r - GZ0)); j++) {
      for (let i = Math.max(0, Math.floor(b[0] - r - GX0)); i < Math.min(GW, Math.ceil(b[2] + r - GX0)); i++) {
        const x = GX0 + i + 0.5, z = GZ0 + j + 0.5;
        if (x > b[0] - r && x < b[2] + r && z > b[1] - r && z < b[3] + r) g[j * GW + i] = 1;
      }
    }
  }
  return (grids[r] = g);
}
let ROAD_CELLS = null;
function roadCells() {
  if (ROAD_CELLS) return ROAD_CELLS;
  ROAD_CELLS = new Uint8Array(GW * GH);
  for (const b of ROADS) for (let j = b[1] - GZ0; j < b[3] - GZ0; j++) for (let i = b[0] - GX0; i < b[2] - GX0; i++) if (i >= 0 && i < GW && j >= 0 && j < GH) ROAD_CELLS[j * GW + i] = 1;
  return ROAD_CELLS;
}
const cellOf = (x, z) => Math.max(0, Math.min(GH - 1, Math.floor(z - GZ0))) * GW + Math.max(0, Math.min(GW - 1, Math.floor(x - GX0)));
const centre = (c) => [GX0 + (c % GW) + 0.5, GZ0 + Math.floor(c / GW) + 0.5];
function freeCell(g, c) {
  if (!g[c]) return c;
  const ci = c % GW, cj = Math.floor(c / GW);
  for (let d = 1; d < 8; d++) for (let j = -d; j <= d; j++) for (let i = -d; i <= d; i++) {
    const x = ci + i, y = cj + j;
    if (x >= 0 && x < GW && y >= 0 && y < GH && !g[y * GW + x]) return y * GW + x;
  }
  return c;
}
// waypoints from (ax, az) to (bx, bz). If there's no way in, ends as close as it can get.
export function findPath(ax, az, bx, bz, car) {
  const r = car ? CAR_R : 0.2, g = grid(r), road = car ? roadCells() : null;
  if (!walled(ax, az, bx, bz, r)) return [[bx, bz]];
  const start = freeCell(g, cellOf(ax, az)), goal = cellOf(bx, bz), gi = goal % GW, gj = Math.floor(goal / GW);
  const done = new Uint8Array(GW * GH), cost = new Float64Array(GW * GH).fill(Infinity), prev = new Int32Array(GW * GH).fill(-1);
  const h = (c) => Math.hypot((c % GW) - gi, Math.floor(c / GW) - gj);
  const heap = [[h(start), start]];
  let budget = 9000; // cells to try before settling for "as close as I got", so a lost cause stays cheap
  const push = (v) => { let i = heap.push(v) - 1; while (i) { const q = (i - 1) >> 1; if (heap[q][0] <= v[0]) break; heap[i] = heap[q]; i = q; } heap[i] = v; };
  const pop = () => {
    const top = heap[0], v = heap.pop();
    if (heap.length) { let i = 0; for (;;) { let k = i * 2 + 1; if (k >= heap.length) break; if (k + 1 < heap.length && heap[k + 1][0] < heap[k][0]) k++; if (heap[k][0] >= v[0]) break; heap[i] = heap[k]; i = k; } heap[i] = v; }
    return top;
  };
  cost[start] = 0;
  let best = start, bh = h(start);
  while (heap.length && budget > 0) {
    const c = pop()[1];
    if (done[c]) continue;
    done[c] = 1; budget--;
    const hc = h(c);
    if (hc < bh) { bh = hc; best = c; }
    if (c === goal) break;
    const ci = c % GW, cj = Math.floor(c / GW);
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const x = ci + di, y = cj + dj;
      if ((!di && !dj) || x < 0 || x >= GW || y < 0 || y >= GH) continue;
      const n = y * GW + x;
      if (g[n] || done[n] || (di && dj && (g[cj * GW + x] || g[y * GW + ci]))) continue;
      const nc = cost[c] + (di && dj ? 1.414 : 1) * (road && !road[n] ? 1.6 : 1);
      if (nc < cost[n]) { cost[n] = nc; prev[n] = c; push([nc + h(n) * 1.3, n]); }
    }
  }
  const cells = [];
  for (let c = best; c !== start && c >= 0; c = prev[c]) cells.unshift(c);
  const pts = cells.map(centre);
  if (best === goal && pts.length && !g[goal]) pts[pts.length - 1] = [bx, bz];
  // cut out the zig-zags: skip ahead to the furthest point there's a clear line to
  const out = [];
  let from = [ax, az];
  for (let k = 0; k < pts.length; k++) {
    let far = k;
    for (let m = k + 1; m < pts.length && m < k + 14; m++) if (!walled(from[0], from[1], pts[m][0], pts[m][1], r)) far = m;
    out.push(pts[far]); from = pts[far]; k = far;
  }
  return out;
}
// shove a point of radius r back out of any wall it has got into; true if it had
export function pushOut(o, r) {
  let hit = false;
  for (const b of WALLS) {
    const cx = Math.max(b[0], Math.min(b[2], o.x)), cz = Math.max(b[1], Math.min(b[3], o.z));
    const dx = o.x - cx, dz = o.z - cz, d2 = dx * dx + dz * dz;
    if (d2 >= r * r) continue;
    hit = true;
    if (d2 > 1e-10) { const d = Math.sqrt(d2); o.x = cx + dx / d * r; o.z = cz + dz / d * r; }
    else {
      const e = [o.x - b[0], b[2] - o.x, o.z - b[1], b[3] - o.z], m = Math.min(...e);
      if (m === e[0]) o.x = b[0] - r; else if (m === e[1]) o.x = b[2] + r; else if (m === e[2]) o.z = b[1] - r; else o.z = b[3] + r;
    }
  }
  return hit;
}

// places you go to do things
export const POST = [18, -10];        // An Posta
export const BIKE = [67, -10];        // Kujo & Bits
export const SCRAP = [101, -76];      // scrapyard weighbridge
export const CELLS_OUT = [86, 24];    // where you walk out after a night in the cells
export const SHOPS = [[18, 'An Pósta', '#1f8a4c'], [31, 'Charlie\'s Chipper', '#c9302c'], [44, 'Lucky Bets', '#1b5fb5'], [56, 'The Offie', '#7a3fa0'], [67, 'Kujo & Bits', '#e07b12']];
// copper: [x, z, kind]
export const COPPER_KINDS = [
  { name: 'Building site', verb: 'Pull the cable', icon: '🏗️', kg: [3, 6], ms: 2200, risk: 0.2, back: [60, 100], tip: 'The site alarm went off!' },
  { name: 'Boarded-up house', verb: 'Strip the pipes', icon: '🏚️', kg: [4, 7], ms: 2800, risk: 0.12, back: [80, 120], tip: 'A nosy neighbour rang the Gardaí!' },
  { name: 'Rail line', verb: 'Cut the signal cable', icon: '🚆', kg: [6, 10], ms: 3500, risk: 0.35, back: [70, 110], tip: 'The rail cameras caught you!' },
  { name: 'Phone box', verb: 'Rip out the wires', icon: '📞', kg: [2, 4], ms: 1800, risk: 0.25, back: [45, 80], tip: 'Someone saw you at the phone box!' }
];
export const COPPER = [
  [-112, -88, 0], [-98, -74, 0], [-116, -72, 0],                       // building site (Darndeel)
  [18, -88, 0], [36, -78, 0], [58, -90, 0], [66, -72, 0],              // building site (Coalock)
  [29, 8, 1], [59, 8, 1],                                              // boarded-up houses
  [-100, -108, 2], [-40, -108, 2], [20, -108, 2], [100, -108, 2],      // rail line, by the holes in the fence
  [-42, -73.5, 3], [-73, -32, 3], [5.6, 32, 3], [74.4, -30, 3]         // the exchange and green phone boxes
];
// holes in the rail fence (x centres)
export const RAIL_HOLES = [-100, -40, 20, 100];
// road graph for Garda routes: 7 columns x 6 rows (the estate roads, then High Street, the industrial road and the seafront road)
const GX = [-124, -80, -40, 0, 40, 80, 124], GZ = [-60, 0, 60, 100, 180, 240];
export const NODES = [];
export const ADJ = [];
for (const z of GZ) for (const x of GX) NODES.push([x, z]);
for (let i = 0; i < NODES.length; i++) ADJ.push([]);
const link = (a, b) => { ADJ[a].push(b); ADJ[b].push(a); };
for (let r = 0; r < 6; r++) for (let c = 0; c < 6; c++) link(r * 7 + c, r * 7 + c + 1);
for (const c of [1, 3, 5]) for (let r = 0; r < 4; r++) link(r * 7 + c, (r + 1) * 7 + c);
link(4 * 7 + 3, 5 * 7 + 3);   // only the main road crosses the motorway to the seafront

// ---------------- the game ----------------
export const DAY_MS = 90000, WEEK_MS = DAY_MS * 7;
export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const DOLE = 220;
export const QUEUE_MS = 4000;          // the post office queue minigame takes at least this long
export const CELLS_MS = 8000;          // a night in the cells
export const FOOT_CARRY = 6;
// vehicles: index is what clients report; bit is what you own
export const VEH = [
  null,
  { id: 'kujo', name: 'Kujo', icon: '🛴', price: 0, speed: 10, carry: 12, bit: 1, desc: 'Your trusty e-scooter. Slow, small bag, but it gets you around.' },
  { id: 'pro', name: 'Kujo Pro', icon: '🛴', price: 1500, speed: 13, carry: 18, bit: 2, desc: 'Faster, bigger battery, bigger bag for copper.' },
  { id: 'sukkon', name: 'Suk-Kon', icon: '🏍️', price: 6000, speed: 17, carry: 28, bit: 4, desc: 'Light electric dirt bike. Rapid, carries loads — but the dole inspector will notice.' },
  { id: 'hatch', name: 'Used hatchback', icon: '🚗', price: 4000, speed: 14, carry: 60, bit: 8, car: 1, col: '#8a2b2b', desc: 'Ninety thousand on the clock and a dodgy clutch. Fits a load of copper.' },
  { id: 'van', name: 'Transit-style van', icon: '🚐', price: 9000, speed: 13, carry: 120, bit: 16, car: 1, col: '#e9ecef', desc: 'The copper-run special. Slow to turn, carries a skipful.' },
  { id: 'rz3', name: 'Audex RZ3', icon: '🏎️', price: 45000, speed: 25, carry: 20, bit: 32, car: 1, col: '#7a8088', desc: 'The endgame flex. Fastest thing on the estate. The dole inspector will lose his mind.' },
  { id: 'moped', name: 'Moped', icon: '🛵', price: 900, speed: 12, carry: 14, bit: 64, desc: 'A 50cc with a rattly exhaust. Cheap, loud, and every young lad on the estate has had a go.' },
  { id: 'scrambler', name: 'Scrambler', icon: '🏍️', price: 7500, speed: 16, carry: 22, bit: 128, off: 1.4, desc: 'Built for the fields and the park: it flies over grass and mud. A bit slower than the Suk-Kon on the road.' }
];
export const isCar = (k) => !!(VEH[k] && VEH[k].car);
export const carryOf = (own) => { let c = FOOT_CARRY; for (const v of VEH) if (v && (own & v.bit)) c = Math.max(c, v.carry); return c; };
// scrap price changes every in-game day (euro per kg); the same for everyone
export function priceOn(day) {
  let h = (day * 2654435761) >>> 0; h ^= h >>> 15; h = Math.imul(h, 2246822519) >>> 0; h = (h ^ (h >>> 13)) >>> 0;
  const r = (h % 1000) / 1000;
  return Math.round((9 + Math.sin(day * 0.9) * 3 + r * 5) * 10) / 10; // about 6..17
}
// the dole inspector's interview. Each answer: [text, score]; 4+ out of 6 gets your payment back
export const QUESTIONS = [
  ['We\'ve had reports of you on a very expensive electric bike. Explain.', [['It\'s me cousin\'s. I\'m only minding it for him.', 2], ['Wha? I don\'t even know what a bike is.', 1], ['Yeah it\'s mine, paid cash. Deadly, isn\'t it?', 0]]],
  ['Your neighbour says you leave the house every night with a bag of tools.', [['I\'m doing a night course. Woodwork.', 2], ['Me neighbour\'s a curtain-twitcher and a liar.', 1], ['Copper doesn\'t graft itself, bud.', 0]]],
  ['Are you available for, and genuinely seeking, work?', [['Every single day. I\'ve a CV and everything.', 2], ['Depends what the work is like, to be fair.', 1], ['Seeking it? I\'m hiding from it.', 0]]],
  ['Why were you seen at the scrapyard four times this week?', [['Clearing out me nan\'s shed. She has a lot of stuff.', 2], ['I just like the smell of it.', 1], ['Prices were mad this week, I\'d be stupid not to.', 0]]],
  ['How did you pay for that brand new tracksuit?', [['Christmas present from me ma.', 2], ['Wha tracksuit?', 1], ['Same way I pay for everything. Cash.', 0]]],
  ['Do you have any income apart from your payment?', [['Not a cent. I\'m living on beans.', 2], ['Does a tenner off me nan count?', 1], ['Define "income".', 0]]],
  ['A photo of you counting cash was posted online. Care to comment?', [['That\'s Monopoly money. Family games night.', 2], ['That\'s not me, that\'s me twin.', 1], ['Rate the photo though, it\'s a good one.', 0]]]
];
export const IV_PASS = 4;

// ---- angle grinders + locked bikes ----
// Grinders come in 3 levels. Each one has 100% charge; tough locks burn through more than one.
// A grinder can only cut locks up to one level above its own.
export const GRINDERS = [null,
  { name: 'Grinder', price: 120, desc: 'Cheap and cheerful. Cuts cable locks, struggles with D-locks.' },
  { name: 'Pro grinder', price: 450, desc: 'Cordless, bigger disc. Gets through D-locks and chains.' },
  { name: 'Beast grinder', price: 1400, desc: 'Industrial. Nothing on the estate stops it — but it\'s LOUD.' }];
export const LOCKS = [null,
  { name: 'cable lock', col: '#9aa3ad' }, { name: 'D-lock', col: '#f2c22e' },
  { name: 'chain', col: '#5a5f66' }, { name: 'alarmed disc lock', col: '#d23a2a' }];
export const MAX_GRINDERS = 9;
export const cutCost = (L, G) => Math.round(35 * L / G * (L > G ? 1.6 : 1));        // % of a grinder's charge
export const cutMs = (L, G) => Math.round((1200 + 1800 * L) / (0.6 + 0.4 * G));
export const canCut = (L, G) => G > 0 && L <= G + 1;
// what you can carry: counts per grinder level and the charge left in the one you're using
export function grinderPower(gr, gc, G) { return gr[G] > 0 ? (gr[G] - 1) * 100 + gc[G] : 0; }
export function bestGrinder(gr) { for (let g = 3; g >= 1; g--) if (gr[g] > 0) return g; return 0; }
// where bikes get left locked up: outside the shops and in front gardens
export const BIKE_SPOTS = [];
for (const x of [25, 38, 50, 62]) BIKE_SPOTS.push([x, -12.6, Math.PI / 2, 'shops']);
for (const i of [2, 6, 9, 15, 19, 24, 33, 41, 52, 58, 63, 66]) {
  const h = HOUSES[i]; if (!h || h.boarded) continue;
  let x, z;
  if (h.face[1]) { x = h.x0 + 1.2; z = (h.face[1] < 0 ? h.z0 : h.z1) + h.face[1] * 2; }
  else { x = (h.face[0] < 0 ? h.x0 : h.x1) + h.face[0] * 2; z = h.z0 + 1.2; }
  BIKE_SPOTS.push([x, z, h.face[1] ? Math.PI / 2 : 0, 'garden']);
}
// rep: who you are around the estate. Money buys things, rep unlocks them.
export const RANKS = [[0, 'Scumbag'], [60, 'Runner'], [180, 'Known'], [450, 'Head'], [1000, 'Legend'], [2200, 'Kingpin']];
export const rankOf = (rep) => { let r = 0; for (let i = 0; i < RANKS.length; i++) if (rep >= RANKS[i][0]) r = i; return r; };
export const VEH_RANK = [0, 0, 0, 2, 1, 2, 4, 1, 3];   // the dealers only sell to people with a name: Suk-Kon needs Known, the RZ3 Legend   // the Suk-Kon dealer only sells to people who are Known
export const FENCE = [0, 120, 450, 1600]; // what the lad out the back of Kujo & Bits gives you for a hot bike
// how many people are about: 0 quiet .. 1 packed (the client shows this too)
export function crowdAt(x, z) {
  let c = 0;
  if (x > 4 && x < 76 && z > -20 && z < 0) c += 0.65;            // shops, An Posta, car park
  if (x > 84 && x < 124 && z > 4 && z < 52) c += 1;               // right outside the Garda station
  let n = 0; for (const h of HOUSES) if (!h.boarded && Math.hypot(h.door[0] - x, h.door[1] - z) < 18) n++;
  c += Math.min(0.45, n * 0.05);                                  // houses with people at the windows
  if (z > 94 && z < 124 && x > -74 && x < 68) c += 0.6;            // High Street
  if (z > 66 && z < 96 && x > 8 && x < 76) c += 0.5;             // the retail park and its car park
  if (z > 108 && z < 142 && x > 88 && x < 126) c += 0.35;        // the petrol station
  if (z > 215 && z < 252 && x > -72 && x < 40) c += 0.5;         // the pub and the seafront
  if (z > 160 && z < 204) c *= 0.25;                              // the industrial estate: dead after dark
  if (z < -64) c *= 0.3;                                          // sites, wasteland, rail line: nobody about
  return Math.min(1, c);
}
// ----- robbing -----
// phones you can snatch off people walking about (fictional models), and what the fixer in the chipper gives for them
export const PHONES = [null, ['Brick', 25], ['Gnome A12', 70], ['yPhone 13', 180], ['yPhone 15 Pro', 420]];
export const MAX_PHONES = 6;
export const FENCE_SPOT = [31, -10];          // the back of Charlie's Chipper
// ----- the bookies -----
export const BOOKIES = [44, -10];
export const RUNNERS = [['Northside Nora', 2], ['Gee-Eyed Gerry', 3], ['Dole Day Dancer', 4], ['Sham Rock', 6], ['Sketchy Steve', 10]];
export const STAKES = [10, 50, 100, 500];
export const SCRATCH = 5;
// ----- the gaff -----
export const UPG = [['shed', '🛖 Shed', 800, 'Keep up to 80 kg of copper at home'], ['gym', '🏋️ Home gym', 600, 'Sprint for twice as long'], ['garage', '🚘 Garage', 2500, 'Out of sight, out of mind: your stash raises half the Suspicion'], ['tv', '📺 Massive telly', 900, 'Everyone\'s talking about it: +15 rep'], ['ext', '🧱 Extension', 5000, 'A proper gaff now: +40 rep']];
export const UPG_REP = [0, 0, 0, 15, 40];
export const SHED_KG = 80, TOPUP = 20, TOPUP_DAYS = 7, MAX_POWER = 28;
// ----- dealing (abstract "packages") -----
export const SUPPLIER = [-30, -22];
// ----- Koray Mc: a shady man with glocks. Personal one from your pocket, a gang one from the gang stash -----
export const GLOCK_SPOT = [-56, -6], GLOCK_SOLO = 25000, GLOCK_GANG = 50000, GLOCK_FIGHT = 1.2, GLOCK_MUG = 1.5;
export const STICK_RANGE = 6, STICK_PCT = 0.35, STICK_MAX = 800, STICK_COOL = 30000;   // armed: rob someone from across the road
export const SHOOT_WINDOW = 10000, SHOOT_RANGE = 14, SHOOT_COOL = 20000, WOUND_MS = 60000;   // armed: answer back after a mug, or after a filmed loss
export const GLOCK_DEAL = 1.2, PROTECT_CUT = 0.3;   // armed dealers sell dearer; armed gangs tax rival dealers on their corners
export const PRESS_PCT = 0.08, PRESS_MAX = 1500, PRESS_COOL = 300000;   // armed: lean on a rival hideout for a cut of their stash
export const CORNERS = [[-6, -6], [-86, 6], [86, -6], [-6, 58], [-40, 60], [40, 60], [-80, -60], [80, -60]];
// ----- Sulky Sunday: a shared race on the green every few minutes, bet at the rail -----
export const SULKY = { at: [-22, 24], x0: -16, x1: 34, z0: 20.2, lane: 1.7 };
export const SK_BET_MS = 40000, SK_GAP_MS = 80000, SK_SETTLE_MS = 15500;
// ----- legit (cash-in-hand) jobs: small money, and you look like you're making an effort -----
export const JOBS = [[-30, 30, 'Litter-picking for the community scheme', '🧹', 6000, 30], [10, 30, 'Weeding the community garden', '🌱', 8000, 45], [50, 30, 'Painting the youth club', '🎨', 10000, 65]];
export const JOB_COOL = 45000;
// ----- gangs, turf and mugging -----
// hideouts: you can't start a gang until you claim one. They're boarded-up, abandoned, and first come first served.
export const HQS = [
  { n: 'The Lock-up', k: 'lockup', at: [-26, -34], ic: '🏴', cost: 250, cap: 6, d: 'A lock-up garage behind the green. Roller door, one bulb, and nobody asks questions.' },
  { n: 'Trap house, Coalock', k: 'trap', at: [47, 8], ic: '🏚️', cost: 150, cap: 4, d: 'Boarded-up since the landlord did a runner. Back door still opens.' },
  { n: 'Trap house, Darndeel', k: 'trap', at: [-21, 52], ic: '🏚️', cost: 150, cap: 4, d: 'Smashed window, mattress in the front room, a very loyal pigeon.' },
  { n: 'Trap house, The Flats', k: 'trap', at: [-88, 33], ic: '🏚️', cost: 150, cap: 4, d: 'Quiet end of the avenue. Nobody has lived here in years.' },
  { n: 'The Old Flats', k: 'flats', at: [-115, -22], ic: '🏢', cost: 400, cap: 10, d: 'A derelict apartment block with room for a proper crew. The lift hasn\'t worked since 2009.' },
  { n: 'The Old Boozer', k: 'pub', at: [111, -26], ic: '🍺', cost: 600, cap: 10, d: 'A shut-down pub with a cellar, a back room and a cracking sign. Biggest hideout around.' }
];
export const GANG_HQ = HQS[0].at;
// ----- inside the hideouts -----
// Each hideout has a room of its own, built far off the south edge of the map. You walk in through the door, and everyone
// in the gang can hang out on the couches, smoke and drink in there. Furniture: [kind, x, z, w, d, yaw] in world coordinates.
export const INN_Z1 = 400;
export const HQ_ROOMS = HQS.map((H, i) => {
  const [w, d] = { lockup: [14, 10], trap: [12, 10], flats: [16, 12], pub: [20, 12] }[H.k], ox = -82 + (i % 3) * 62, oz = 330 + Math.floor(i / 3) * 34, X = (u) => ox + u, Z = (v) => oz + v;
  const fur = [['tv', X(w / 2), Z(0.5), 3.4, 0.5, 0], ['couch', X(w * 0.3), Z(d * 0.62), 4.4, 1.7, Math.PI], ['couch', X(w * 0.7), Z(d * 0.62), 4.4, 1.7, Math.PI], ['table', X(w / 2), Z(d * 0.36), 3, 1.5, 0],
    ['armchair', X(2), Z(d * 0.36), 1.6, 1.6, Math.PI / 2], ['fridge', X(w - 1), Z(1.2), 1.3, 1.3, Math.PI], ['speaker', X(1), Z(1), 0.9, 0.9, 0], ['speaker', X(w - 3.2), Z(0.8), 0.9, 0.9, 0]];
  if (H.k === 'pub' || H.k === 'flats') fur.push(['bar', X(w - 1.2), Z(d * 0.5), 1.2, 6, 0], ['couch', X(w * 0.5), Z(d * 0.86), 6, 1.7, Math.PI], ['armchair', X(w - 4), Z(d * 0.36), 1.6, 1.6, -Math.PI / 2]);
  if (H.k === 'lockup') fur.push(['crate', X(w - 1.2), Z(d - 1.6), 1.6, 1.6, 0], ['crate', X(1.2), Z(d - 1.4), 1.4, 1.4, 0]);
  const seats = []; for (const f of fur) { const n = f[0] === 'couch' ? Math.round(f[3] / 1.5) : f[0] === 'armchair' ? 1 : 0; for (let j = 0; j < n; j++) { const o = n === 1 ? 0 : -f[3] / 2 + (j + 0.5) * f[3] / n; seats.push([f[1] + Math.cos(f[5]) * o, f[2] - Math.sin(f[5]) * o, f[5]]); } }
  return { i, ox, oz, w, d, spawn: [X(w / 2), Z(d - 2.2)], exit: [X(w / 2), Z(d - 0.9)], fur, seats };
});
export const inRoom = (i, x, z) => { const r = HQ_ROOMS[i]; return !!r && x > r.ox - 1 && x < r.ox + r.w + 1 && z > r.oz - 1 && z < r.oz + r.d + 1; };
export const DRINKS = [['Can of cider', '🍺', 3, 0.6], ['Pint of stout', '🍺', 4, 0.8], ['Vodka shot', '🥃', 5, 1], ['Naggin of whiskey', '🥃', 9, 2], ['Bottle of tonic wine', '🍷', 8, 2.5]];
export const DRUNK_MAX = 8, DRUNK_DECAY_MS = 45000;
export const SMOKES = [['Joint', '🚬', 0], ['THC pen', '🖊️', 2], ['Fast gas', '🎈', 1]];
SOLIDS.push([-124, -40, -106, -24], [104, -40, 118, -28]);
export const HQ_UP = [400, 1000, 2500], HQ_UP_NAMES = ['Steel door', 'Safe room', 'Fortified'], HQ_CAP_UP = 2, HQ_PAY = 20, HQ_LAPSE = 6 * 3600000, HQ_KICK_MS = 600000, HQ_REACH = 5;
export const HQ_UP_TXT = ['+2 spaces (10 max) and €20 a day to every member', '+2 more spaces (10 max) and another €20 a day each', '+2 more spaces (10 max) and another €20 a day each'];
export const TURF_NAMES = ['The Crossroads', 'Darndeel Lane', 'Coalock Park', 'The Flats', 'The Back Road', 'Parkside', 'Site Road', 'Scrapyard Lane'];
export const TURF_R = 12, TURF_NEED = 45, TURF_PAY = 60;
// ----- gang tags -----
// Spray your gang's emblem on a wall to mark turf. A rival can spray over it. Every corner has its own tag board, and
// there's a tag spot on the back of most buildings in town.
export const TAG_MS = 4000, TAG_COOL = 6000, TAG_PUSH = 10, TAG_REP = 2, TAG_OVER_REP = 4;
export const TAG_SPOTS = [];   // [x, z, nx, nz, name]  (nx,nz = the way the wall faces)
export const TAG_BOARDS = [];
for (const c of [[-6, -6], [-86, 6], [86, -6], [-6, 58], [-40, 60], [40, 60], [-80, -60], [80, -60]]) {
  let cx = c[0], bz = c[1] + 7.5;
  const hit = (x, z) => WALLS.some((w) => x + 3.2 > w[0] && x - 3.2 < w[2] && z + 0.4 > w[1] && z - 0.4 < w[3]) || ROADS.some((r) => x + 3.4 > r[0] && x - 3.4 < r[2] && z + 0.9 > r[1] && z - 0.9 < r[3]);   // never in a wall or in the road
  find: for (const off of [7.5, -7.5, 9.5, -9.5, 11.5, -11.5, 14, -14, 17, -17, 20, -20]) for (const dx of [0, -4, 4, -6, 6, -8, 8]) { if (!hit(c[0] + dx, c[1] + off)) { cx = c[0] + dx; bz = c[1] + off; break find; } }
  TAG_BOARDS.push([cx - 3, bz - 0.2, cx + 3, bz + 0.2]);
  const b = TAG_BOARDS[TAG_BOARDS.length - 1]; WALLS.push(b); SOLIDS.push(b);
  TAG_SPOTS.push([cx, bz - 0.45, 0, -1, 'the tag board']);
}
for (const b of TOWN_B) {
  const [x0, z0, x1, z1, h, name, face, col, kind] = b;
  if (kind === 'cabin' || kind === 'amusements' || (x1 - x0) < 10) continue;
  const back = face > 0 ? -1 : 1;   // the front faces +z when face>0, so the back is at z0
  TAG_SPOTS.push([(x0 + x1) / 2 + ((TAG_SPOTS.length % 3) - 1) * 2, back > 0 ? z1 + 0.45 : z0 - 0.45, 0, back, name]);
}
// ----- turf wars -----
// A gang is never bigger than GANG_MAX. Every corner a gang holds pays each member TURF_PAY a game day, and every
// extra corner adds EMPIRE_BONUS to the whole take. The boss spends the gang stash to upgrade corners: an upgraded
// corner pays more (TURF_MULT) and is harder to take (TURF_NEED_LVL more push per level). A little of every
// corner's take goes into the stash too, so there's something to upgrade with.
export const GANG_MAX = 10;
export const TURF_UP = [200, 600, 1500], TURF_UP_NAMES = ['Lookouts', 'Dealers on the wall', 'Stronghold'];
export const TURF_MULT = [1, 1.3, 1.7, 2.2], TURF_NEED_LVL = 25, TURF_STASH = 40, EMPIRE_BONUS = 0.1;
export const SNAP_REP_MS = 90000;
export const TURF_WIN = 20, TURF_WAR_MS = 30000;
export const TURF_FLIP_STASH = 150;   // taking a corner off a rival: their stash pays you 150 a level (the corner's level + 1) out of the shop
export const GRANKS = [['Runner', '🏃', 'Sprays tags 40% faster and takes 10% more off tills and houses'], ['Driller', '🔫', 'Takes 20% more on a stick-up and swings turf fights by 25% more'], ['Leader', '👑', 'Runs the stash, the corners, the ranks and the alliances']];
export const ALLY_MS = 3600000, ALLY_ASK_MS = 180000, BEEF_COOL = 300000, GRANK_MAX_DRILL = 3;
export const GRANK_TILL = 1.1, GRANK_STICK = 1.2, GRANK_FIGHT = 1.25, RUNNER_SPRAY = 0.6;
export const AIM_ARC = 0.55;   // radians either side of where you're aiming that still counts as a hit
// what a gang's corners pay in one game day, given the level of each corner it holds
export function turfIncome(lvls) {
  const n = lvls.length; if (!n) return { n: 0, pay: 0, stash: 0 };
  let pay = 0, stash = 0; for (const l of lvls) { const m = TURF_MULT[Math.max(0, Math.min(TURF_MULT.length - 1, l | 0))]; pay += TURF_PAY * m; stash += TURF_STASH * m; }
  const e = 1 + EMPIRE_BONUS * (n - 1);
  return { n, pay: Math.round(pay * e), stash: Math.round(stash * e) };
}
export const MUG_PCT = 0.25, MUG_MAX = 400, MUG_COOL = 20000, MUG_IMMUNE = 90000;
// ----- emblems: little badges players design for themselves and their gang -----
// Swear words are fine on an emblem (it's a gang badge, not the school chat), but slurs are not.
export const EMB_SHAPES = 6, EMB_GLYPHS = 18, EMB_MAX = 10, EMB_TEXT = 16;
const unrot = (s) => s.replace(/[a-z]/g, (c) => String.fromCharCode((c.charCodeAt(0) - 84) % 26 + 97));
const SLUR_STEMS = unrot('avtt sntt jrgonpx gbjryurnq enturnq genaal genaavr furznyr avtabt xlxr wvtnobb').split(' ');
const SLUR_WORDS = new Set(unrot('xvxr xvxrf fcvp fcvpx fcvpf puvax puvaxf puvaxl tbbx tbbxf pbba pbbaf qnexvr qnexl qnexvrf cnxv cnxvf cvxrl cvxrlf tlccb tlcb tlcbf tlccbf xanpxre xanpxref snt sntf snttvg qlxr qlxrf gneq gneqf ergneq ergneqf ergneqrq zbat zbatf zbatbybvq fcnm fcnfgvp lvq lvqf urro urrof fnzob arteb artebrf pbbyvr jbc jbcf qntb qntbf cbynpx gnvt gnvtf ornare ornaref avten avtenf anmv anmvf urvy xxx').split(' '));
const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', 9: 'g', '@': 'a', '$': 's', '!': 'i', '|': 'i', '+': 't' };
export function hasSlur(t) {
  const raw = String(t || '');
  if (/1\s*4\s*8\s*8/.test(raw)) return true;
  const s = raw.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[013457989@$!|+]/g, (c) => LEET[c] || c);
  const words = s.split(/[^a-z]+/).filter(Boolean).map((w) => w.replace(/(.)\1{2,}/g, '$1$1'));
  const flat = s.replace(/[^a-z]/g, '').replace(/(.)\1{2,}/g, '$1$1');
  return words.some((w) => SLUR_WORDS.has(w)) || SLUR_WORDS.has(flat) || SLUR_STEMS.some((x) => flat.includes(x));
}
const HEXC = /^#[0-9a-f]{6}$/i;
// [glyph, x, y, size, rotation, colour] — or [99, x, y, size, rotation, colour, 'TEXT'] for letters and numbers
export function cleanEmblem(e) {
  if (!e || typeof e !== 'object') return null;
  const col = (c, d) => (typeof c === 'string' && HEXC.test(c) ? c.toLowerCase() : d);
  const out = { b: num(e.b, 0, EMB_SHAPES - 1) | 0, c1: col(e.c1, '#222222'), c2: col(e.c2, '#ffffff'), l: [] };
  for (const q of (Array.isArray(e.l) ? e.l.slice(0, EMB_MAX) : [])) {
    if (!Array.isArray(q)) continue;
    const k = q[0] === 99 ? 99 : num(q[0], 0, EMB_GLYPHS - 1) | 0;
    const row = [k, Math.round(num(q[1], -60, 60) * 10) / 10, Math.round(num(q[2], -60, 60) * 10) / 10, Math.round(num(q[3], 6, 120)), Math.round(num(q[4], -360, 360)), col(q[5], '#ffffff')];
    if (k === 99) {
      const t = String(q[6] || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9 !?&.'*+#-]/g, '').replace(/\s+/g, ' ').trim().slice(0, EMB_TEXT);
      if (!t) continue; row.push(t);
    }
    out.l.push(row);
  }
  return out;
}
// true if any slur shows up in the letters on the emblem, even when it's split over several text layers
export function emblemSlur(e) {
  if (!e || !Array.isArray(e.l)) return false;
  const tx = e.l.filter((q) => q[0] === 99 && q[6]);
  const byX = tx.slice().sort((a, b) => a[1] - b[1] || a[2] - b[2]), byY = tx.slice().sort((a, b) => a[2] - b[2] || a[1] - b[1]);
  const c = [...tx.map((q) => q[6]), tx.map((q) => q[6]).join(''), byX.map((q) => q[6]).join(''), byY.map((q) => q[6]).join(''), tx.map((q) => q[6]).join(' ')];
  return c.some(hasSlur);
}

// ----- knocks (one-on-one fights) and the MMA gym -----
export const GYM = [-10, -33];
export const MMA_XP = [0, 20, 50, 90, 140, 200, 280, 380, 500, 650, 830];
export const MMA_BELT = ['No belt', 'White belt', 'White belt', 'Blue belt', 'Blue belt', 'Purple belt', 'Purple belt', 'Brown belt', 'Brown belt', 'Black belt', 'Black belt'];
export const mmaLvl = (xp) => { let l = 0; for (let i = 0; i < MMA_XP.length; i++) if (xp >= MMA_XP[i]) l = i; return l; };
export const classFee = (lvl) => 20 + 12 * lvl;
export const KN = { HP: 100, PICK: 6000, ANIM: 2000, ROUNDS: 14, REACH: 4, WATCH: 26, ASK: 15000, COOL: 30000, CLASS_COOL: 20000, REP: 8 };
// 0 jab, 1 haymaker, 2 kick, 3 takedown, 4 guard, 5 slip.  d = damage, c = stamina it costs (guard and slip give some back), k = kind
export const MOVES = [
  { n: 'Jab', ic: '👊', d: 8, c: 6, k: 'strike', tip: 'Fast. Stuffs takedowns' },
  { n: 'Haymaker', ic: '💥', d: 19, c: 17, k: 'strike', tip: 'Huge. Breaks guards. Dodge it and you pay' },
  { n: 'Kick', ic: '🦵', d: 13, c: 11, k: 'strike', tip: 'Catches people slipping' },
  { n: 'Takedown', ic: '🤼', d: 13, c: 15, k: 'grapple', tip: 'Beats guards. A jab stuffs it' },
  { n: 'Guard', ic: '🛡️', d: 0, c: -14, k: 'defend', tip: 'Soaks strikes, wins stamina back' },
  { n: 'Slip', ic: '💨', d: 0, c: -5, k: 'defend', tip: 'Dodges punches. Counters a haymaker' }
];
// DMG[mine][theirs] = how much of my move lands when they throw that one
export const DMG = [
  [1, 1, 1, 1.6, 0.3, 0],
  [0.5, 1, 1, 1, 0.7, 0],
  [1, 1, 1, 0.5, 0.35, 1],
  [0, 0.8, 1.1, 0.6, 1.3, 0.5],
  [0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0]
];
export const COUNTER = 12;
// one round: fa/fb = { lvl, st }, ma/mb = the moves.  Returns the damage each fighter takes.
export function knRound(fa, fb, ma, mb, rng = Math.random) {
  const f = [fa, fb], mv = [ma, mb], out = { dmg: [0, 0], crit: [0, 0], ctr: -1, gas: [0, 0], whiff: [0, 0] };
  for (let i = 0; i < 2; i++) {
    const me = f[i], you = f[1 - i], M = MOVES[mv[i]], their = mv[1 - i];
    let dmg = 0;
    if (M.d > 0) {
      const mult = DMG[mv[i]][their];
      if (mult > 0) {
        const gas = me.st < M.c ? 0.5 : 1; if (gas < 1) out.gas[i] = 1;
        dmg = M.d * mult * gas * (1 + 0.045 * me.lvl) * (1 - 0.03 * you.lvl) * (me.gun ? GLOCK_FIGHT : 1) * (0.88 + rng() * 0.24);
        if (rng() < 0.03 + 0.012 * me.lvl) { dmg *= 1.5; out.crit[i] = 1; }
      } else out.whiff[i] = 1;
    } else if (mv[i] === 5 && their === 1) { dmg = COUNTER * (1 + 0.045 * me.lvl) * (1 - 0.03 * you.lvl) * (0.9 + rng() * 0.2); out.ctr = i; }
    out.dmg[1 - i] += dmg >= 0.5 ? Math.max(1, Math.round(dmg)) : 0;
  }
  return out;
}
// ----- the dole diary: little goals that pay out, checked on the server when claimed -----
const rk = (p) => rankOf(p.rep);
export const GOALS = [
  ['Collect your dole', (p) => p.stats.dole >= 1, 50, 0],
  ['Sell 20 kg of copper', (p) => p.stats.kg >= 20, 80, 0],
  ['Buy an angle grinder', (p) => p.gr.some((x, i) => i && x > 0), 60, 0],
  ['Nick a bike', (p) => p.stats.bikes >= 1, 100, 5],
  ['Lose the Gardaí', (p) => p.stats.esc >= 1, 100, 5],
  ['Become a Runner', (p) => rk(p) >= 1, 150, 0],
  ['Do 3 odd jobs for the scheme', (p) => (p.stats.jobs || 0) >= 3, 120, 0],
  ['Join a gang', (p) => !!p.gang, 150, 5],
  ['Flog 5 phones', (p) => (p.stats.phones || 0) >= 5, 150, 0],
  ['Shift 10 packages', (p) => (p.stats.deals || 0) >= 10, 200, 0],
  ['Rob a till', (p) => (p.stats.robs || 0) >= 1, 200, 5],
  ['Hold a 10 second wheelie', (p) => (p.stats.wh || 0) >= 10, 200, 10],
  ['Upgrade the gaff', (p) => p.up > 0, 250, 0],
  ['Win €100 on the horses', (p) => (p.stats.won || 0) >= 100, 250, 0],
  ['Get Known', (p) => rk(p) >= 2, 300, 0],
  ['Become a Legend', (p) => rk(p) >= 4, 1000, 0],
];
export const goalsReady = (p, claimed) => GOALS.reduce((m, g, i) => (!(claimed >> i & 1) && g[1](p) ? m | 1 << i : m), 0);
export const PARKA_RANK = 4; // Legend — the goose-down parka for the avatar
export const PEACE_COST = 300;
// how two gangs feel about each other, as a name (rep -100..100)
export const REL_TIERS = [[-80, '☠️ Mortal Blood Enemy'], [-60, '🔥 Sworn Enemy'], [-40, '😡 Bitter Rivals'], [-20, '😠 Beefing'], [-5, '🙄 Bad Blood'], [5, ''], [20, '🙂 Cordial'], [40, '😎 Friendly'], [60, '🤙 Tight'], [80, '🤝 Allies'], [101, '🩸 Blood Brothers']];
export const relTier = (v) => { for (const [t, n] of REL_TIERS) if (v < t) return n; return REL_TIERS[REL_TIERS.length - 1][1]; };
export const TURF_ATK_MS = 600000, TURF_ATK_COST = 150, TURF_CLAIM_COST = 50, REL_HOSTILE = -30, REL_WAR = -70;   // taking a corner is a decision: the boss declares it, it costs stash, and only then does standing there push
export const FEUD_MS = 600000, FEUD_PCT = 0.4, FEUD_MAX = 800;
export function cleanTag(t) { t = String(t || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4); return t.length < 2 || new RegExp(RUDE.source, 'i').test(t) ? '' : t; }
// ----- estate life -----
export const BONFIRE = [-40, -34], BONFIRE_GOAL = 30, BONFIRE_LIT_MS = 45000;
export const PALLETS = [[-118, -80], [-100, -96], [30, -92], [60, -80], [-60, -100], [-10, -90], [80, 56], [-120, 30], [124, -40], [0, 66]];
export const PALLET_BACK = [60000, 110000];
// ----- Bonfire Night: a big event every so often. Pallets turn up three times as fast, it only takes 20 to light the green,
// the fire burns for three minutes, the beach fires on the seafront light up with it, and the rep for being there doubles -----
export const BN_EVERY = 1500000, BN_FIRST = 240000, BN_MS = 300000, BN_GOAL = 20, BN_LIT_MS = 180000, BN_RADIUS = 45;
// ----- Drill Studio: record a track, climb the chart, film a video -----
export const STUDIO_FEE = 150, STUDIO_COOL = 90000, TRACK_MAX = 3, TRACK_ALL = 40, VIDEO_MS = 20000, VIDEO_COOL = 300000, VIDEO_REACH = 12, VOTE_ROYALTY = 8;
export const BEATS = [['Cold Winter', 140, '#6aa6ff'], ['Pressure', 142, '#ff5a5a'], ['Slide Season', 144, '#b46bff']];
export const CHART_PAY = [500, 300, 150];
export const SNAP_MAX = 6, SNAP_LEN = 14000;
export const LENDER_HOUSE = 5, LENDER = [-39, 8]; // Mags's gaff in Darndeel — nobody else gets it
export const LOANS = [500, 1000, 2000], LOAN_RATE = 1.5, LOAN_DAYS = 2;
export const LOOKOUT = [-56, -30], LOOKOUT_COST = 50; // the young lads on the wall by the green
export const PK_COST = 40, MAX_PK = 24, DEAL_RANK = 1;
// ----- product: joints, fast gas and THC pens replace the old generic packages -----
// Each one has its own price, its own buyers (they only turn up at certain spots) and its own risk of an undercover Garda.
export const DEAL_SPOTS = [...CORNERS, [20, 93.6], [50, 236], [-18, 141]];
export const VAPE_BACK = [-42, 122.6];
export const DEAL_NAMES = [...TURF_NAMES, 'High Street', 'The Seafront', 'The Retail Park'];
export const PRODUCTS = [
  { k: 'joint', n: 'Joints', ic: '🚬', cost: 14, sell: [34, 50], rank: 1, cap: 20, risk: 0.05, heat: 1, rep: 1, plug: 'plug', spots: null, d: 'Cheap and everywhere. Everyone wants one, nobody pays much.' },
  { k: 'gas', n: 'Fast gas', ic: '🎈', cost: 30, sell: [62, 86], rank: 1, cap: 15, risk: 0.1, heat: 1, rep: 2, plug: 'plug', spots: [2, 5, 9, 10], d: 'The party crowd: the parks, the seafront and the retail park.' },
  { k: 'pen', n: 'THC pens', ic: '🖊️', cost: 58, sell: [118, 160], rank: 2, cap: 8, risk: 0.18, heat: 2, rep: 4, plug: 'vape', spots: [0, 1, 3, 4, 8, 10], d: 'Top dollar, but the Gardaí are watching the vape shops. Buy them out the back of Cloud Nine.' }
];
// ----- the clothes shop: tracksuits, chains and trainers. Style makes your deals and your tracks pay a bit more -----
export const CLOTHES = [
  { id: 0, s: 0, n: 'Grey trackie', p: 80, r: 0, c: '#8a8f98', t: 1 }, { id: 1, s: 0, n: 'Navy trackie', p: 120, r: 0, c: '#1d2f5c', t: 1 },
  { id: 2, s: 0, n: 'Red trackie', p: 160, r: 1, c: '#b3201c', t: 2 }, { id: 3, s: 0, n: 'Black drill fit', p: 420, r: 3, c: '#121212', t: 4 },
  { id: 4, s: 1, n: 'Silver chain', p: 250, r: 1, c: '#cfd6de', t: 2 }, { id: 5, s: 1, n: 'Gold chain', p: 900, r: 2, c: '#ffcf3a', t: 3 }, { id: 6, s: 1, n: 'Iced-out chain', p: 3500, r: 4, c: '#9fe8ff', t: 4 },
  { id: 7, s: 2, n: 'White runners', p: 90, r: 0, c: '#f2f2f2', t: 1 }, { id: 8, s: 2, n: 'Black Airs', p: 180, r: 1, c: '#1a1a1a', t: 2 }, { id: 9, s: 2, n: 'Limited drops', p: 650, r: 3, c: '#ff7a1a', t: 4 }
];
export const CLOTHES_SLOTS = ['Tracksuit', 'Chain', 'Trainers'];
export const styleOf = (fw) => (fw || []).reduce((a, id) => a + (CLOTHES[id] ? CLOTHES[id].t : 0), 0);
export const STYLE_DEAL = 0.02;   // every style point is +2% on a deal
// ----- Key Properties: buy a flat, keep a safe in it, collect rent, kit it out -----
export const PROPS = [null,
  { n: 'Bedsit', p: 3000, r: 1, door: [-62, 91.6], safe: 2000, rent: 40, d: 'One room, a kettle and a lock that works.' },
  { n: 'Two-bed flat', p: 12000, r: 2, door: [-34, 91.6], safe: 10000, rent: 120, d: 'Proper kitchen, proper sofa, and a window onto the High Street.' },
  { n: 'Penthouse', p: 45000, r: 4, door: [-20, 91.6], safe: 50000, rent: 350, d: 'Top floor of the block. Nobody gets up here without being buzzed in.' }];
export const PUPS = [{ n: 'Steel door', p: 600, d: 'Gardaí need longer to give your gaff the once-over — you pay 25% less when you are caught' }, { n: 'Bigger safe', p: 1500, d: 'The safe holds three times as much' }, { n: 'Sound system', p: 2000, d: '+30% rent and your drill tracks sound better' }];
export const PROP_REFUND = 0.5;
// ----- the fixer's wanted list: a car or bike somebody has ordered -----
export const ORDER_MS = 600000, ORDER_GAP = 150000;
export const TILL_MS = 6000, TILL_RANK = 3, TILL_COOL = 240000;
export const PEDS = 20;
// ---- things to rob (Dec 2026) ----
// [x, z, name, kind, hold ms, min rank, cooldown ms, min pay, max pay, heat once it's done, rep, chance the alarm goes off as you start, what sets it off, house index]
export const PAY_MULT = [1, 1.1, 1.25, 1.5, 1.9, 2.4];   // everything pays more the higher your rank
export const ROB_KIND = { till: ['💰', 'Rob the till at'], atm: ['🏧', 'Rip open'], house: ['🏠', 'Burgle'], warehouse: ['📦', 'Break into'] };
export const TILLS = [[56, -10, 'The Offie', 'till', TILL_MS, TILL_RANK, TILL_COOL, 250, 700, 2, 12, 1, 'hit the panic button!']];
for (const sh of TOWN_SHOPS) {
  if (sh.till) TILLS.push([sh.at[0], sh.at[1], sh.name, 'till', 5500, 2, 200000, 180, 520, 2, 10, 1, 'hit the panic button!']);
  if (sh.kind === 'warehouse') TILLS.push([sh.at[0], sh.at[1], sh.name, 'warehouse', 11000, 3, 480000, 700, 1600, 3, 28, 1, 'alarm went off!']);
}
for (const a of ATMS) TILLS.push([a[0], a[1], a[2], 'atm', 9000, 2, 420000, 400, 1100, 3, 18, 1, 'alarm is screaming!']);
// houses: anyone's front door, unless it's a player's gaff or the loan shark's
for (let i = 0; i < HOUSES.length; i++) { const h = HOUSES[i]; if (h.boarded || i === 5) continue; TILLS.push([h.door[0], h.door[1], h.area + ' house', 'house', 5000, 0, 150000, 60, 220, 1, 4, 0.45, 'A neighbour rang the Gardaí!', i]); }
// ---- parked cars you can nick (Dec 2026): better cars have better locks ----
export const CAR_LOCK = { 4: { ms: 4000, alarm: 0.2, rank: 1 }, 5: { ms: 6500, alarm: 0.35, rank: 2 }, 6: { ms: 11000, alarm: 0.6, rank: 4 } };
export const CAR_FENCE = { 4: 900, 5: 1700, 6: 7500 }, CHOP_PCT = 0.65, CHOP_MS = 6000;
export const CAR_FIXER = [-40, 139.6], CHOP = shopById('chop').at;
export const PARKED = [];   // [x, z, yaw, pool of kinds it can be, colour index]
const park = (x, z, yaw, pool) => PARKED.push([x, z, yaw, pool, PARKED.length % 6]);
for (const j of [0, 1, 3, 4, 6, 8, 9, 11, 12, 13]) park(12.25 + 4.5 * j, 91.9, Math.PI, [4, 4, 4, 5]);         // the retail park
for (const j of [0, 2, 3, 6, 8, 10, 12]) park(-67.75 + 4.5 * j, 128.7, 0, [4, 4, 4, 6]);                       // the town car park
for (const j of [1, 4, 5, 9, 11, 13]) park(-67.75 + 4.5 * j, 143.4, Math.PI, [4, 4, 5, 6]);
park(103, 123.5, 0, [4]); park(111, 123.5, 0, [4, 5]); park(94, 135, 0.3, [6]);                                  // the petrol station
park(-73, 167, 0, [5]); park(-73, 171.5, 0, [5]); park(64, 194, 0, [5]); park(64, 198.5, 0, [5, 4]);          // the industrial estate
for (const x of [46, 51, 56, 61]) park(x, 228, 0, [4, 4, 6]);                                                  // outside the pub
park(-66, -50, Math.PI / 2, [4]); park(-12, -50, Math.PI / 2, [4]);                                             // a couple on the estate to start with
// the fixer's cabin in the town car park
TOWN_B.push([-44, 134, -36, 138, 3.2, 'The Fixer', 1, '#2a2a2a', 'cabin']); tallT(-44, 134, -36, 138);
// where it's hard going and where it's mud and grass (scramblers fly off-road)
const HARD = [[6, 88, 76, 94.2], [-72, 124, -8, 148], [8, 124, 36, 134], [88, 108, 126, 142], [-74, 159, 74, 174], [-74, 186, 56, 204], [-128, 246, 128, 249], [-130, -10, 130, 0]];
export function offRoad(x, z) {
  for (const r of ROADS) if (x > r[0] - 2.4 && x < r[2] + 2.4 && z > r[1] - 2.4 && z < r[3] + 2.4) return false;
  for (const h of HARD) if (x > h[0] && x < h[2] && z > h[1] && z < h[3]) return false;
  for (const b of TOWN_B) if (x > b[0] - 1 && x < b[2] + 1 && z > b[1] - 1 && z < b[3] + 1) return false;
  return true;
}
// ---- heists (Dec 2026) ----
export const HEIST_ROLES = { driver: ['🚗', 'Driver', 'Keep a car at the door when it goes down. +40% on the take, and you get paid even if you do nothing else.'], lookout: ['👀', 'Lookout', 'Stay within 35 m. The Gardaí take longer to get there.'], inside: ['🧤', 'Inside man', 'Does the job itself: holds the vault, the shutter or the van door.'] };
export const SCOUT_MS = 8000, SCOUT_R = 28, HEIST_HOURLY_CAP = 9000, HEIST_OVER_KEEP = 0.25;   // case the joint first; past the cap you only keep a quarter (laundering costs)
export const HEIST_SPLIT = { inside: 0.45, driver: 0.2, lookout: 0.15 };   // what's left goes in the gang stash
export const HEISTS = [
  { id: 'cu', n: 'Credit Union', ic: '🏦', at: shopById('credit').at, rank: 3, ms: 14000, pay: [3500, 6000], heat: 4, cool: 600000, verb: 'Crack the vault', d: 'The vault out the back. The heaviest Garda response in town.' },
  { id: 'wh', n: 'Warehouse job', ic: '📦', at: shopById('wh3').at, rank: 2, ms: 12000, pay: [2200, 4000], heat: 3, cool: 480000, verb: 'Rip up the shutter', d: 'A lorry-load of electronics at Eurofreight. Quiet at night.' },
  { id: 'cit', n: 'Cash-in-transit van', ic: '🚐', van: 1, armed: 1, rank: 4, ms: 10000, pay: [5500, 9000], heat: 5, cool: 600000, verb: 'Blow the van doors', d: 'Hit the SecureCash van while it is stopped. The inside man needs to be armed.' }
];
export const CIT_STOPS = [[-18, 100, 'the Credit Union'], [28, 100, 'SuperSave'], [60, 100, 'Techbox'], [96, 100, 'the petrol station'], [30, 180, 'the SecureCash depot']];
// where a walker is: along a road edge, on one side's footpath
export function pedPos(a, b, t, side) {
  const A = NODES[a], B = NODES[b], L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, f = Math.min(1, t / L);
  const x = A[0] + (B[0] - A[0]) * f, z = A[1] + (B[1] - A[1]) * f;
  return A[1] === B[1] ? [x, z + side * 5] : [x + side * 5, z];
}
export const crowdLabel = (c) => c < 0.15 ? ['Quiet spot', 0] : c < 0.45 ? ['A few people about', 1] : c < 0.8 ? ['Busy — risky', 2] : ['Packed — very risky', 3];
// heat: what the Gardai send for each level
// 0 = on foot, 1 = squad car, 2 = the helicopter, 3 = the Response Unit van
const GARDA_FERGIE = ['Ah lads, not again. Everyone on the scumbag, will ye?', 'Right, who nicked the thing this time? Get after them.', 'Ah here, stop running, I have a bad knee. Still nicking you though.', 'Fergie to all units: cut him off at the shops, and I want a Twix.'];
const GARDA_ELAINE = ['All units: take them down. No excuses and no warnings.', 'This is Garda Elaine. I want them in a cell tonight.', 'They think they can run? Lock down the roads. Now.', 'Elaine here. Nobody gets away from me. Move.'];
let _radioT = new WeakMap(); const now_ok = (p) => { const t = Date.now(), l = _radioT.get(p) || 0; if (t - l < 20000) return false; _radioT.set(p, t); return true; };
export const HEAT_SQUAD = [[], [0], [0, 1], [0, 0, 1, 1], [0, 0, 1, 1, 2], [0, 0, 1, 1, 1, 2, 3]];
export const MAX_HEAT = 5;
// dealer uniform templates a gang boss can pick. inc = multiplier on the corners' daily take, cost = upkeep per dealer per day out of the stash
export const UNIFORMS = {
  scum: { n: 'Scumbags', inc: 0.9, cost: 5 }, bikes: { n: 'Lads on Bikes', inc: 1, cost: 8 }, hivis: { n: 'Hi-Vis Jackets', inc: 1, cost: 12 },
  street: { n: 'Streetwear', inc: 1.15, cost: 20 }, pro: { n: 'Professional', inc: 1.3, cost: 45 }, mil: { n: 'Military', inc: 1.05, cost: 60 }
};
export const UNI_NOTES = { scum: 'cheap, blends in, soft', bikes: 'cheap, quick getaways', hivis: 'looks like council workers', street: 'sells more, draws rivals', pro: 'mafia: best income, hard men', mil: 'armoured, scary, costly' };
// the impound lot behind the Garda station: a vehicle you were riding when you got nicked ends up here until you pay
export const IMPOUND_AT = [106, 44];
export const impFee = (k, heat) => Math.round(Math.max(30, VEH[k].price * 0.12) * (1 + 0.25 * heat));
export const GARDA_SHOT_RANGE = 16, GARDA_SHOT_COOL = 2500;
export const HELI_MS = 50000;   // the helicopter has to go back and refuel after this long
export const loseMs = (h) => 9000 + h * 3000; // out of sight this long and they give up
// Garda top speeds in m/s. Cars used to be 15 and 19; the Kujo does 10.
export const SPEED = { patrol: 2.2, foot: 6.5, car: 9.5, van: 11 };
export const DEBT_MAX = 3000;               // Mags's book never goes past this, however late you are
// only signed-in Johnny Games admin accounts (or the admin password) pass this
export async function verifyAdmin(cred) {
  if (typeof cred !== 'string' || cred.length < 8 || cred.length > 256) return false;
  try {
    const r = await fetch('https://wnxauvllhjklhpjksvuz.supabase.co/functions/v1/jg-accounts', { method: 'POST', headers: { apikey: 'sb_publishable_kTrhj6QAHhLLrdva03Neuw_21MKNymV', 'content-type': 'application/json' }, body: JSON.stringify({ action: 'admin_check', admin: cred }) });
    return !!(await r.json()).ok;
  } catch (e) { return false; }
}
// trains: one every TRAIN_GAP, alternating direction
export const TRAIN_GAP = 70000, TRAIN_SPEED = 34, TRAIN_LEN = 52;
export function trainHead(ms, dir) { const d = ms / 1000 * TRAIN_SPEED; return dir > 0 ? -175 + d : 175 - d; }
export const TRAIN_MS = (350 / TRAIN_SPEED) * 1000 + 2000;

const r2 = (v) => Math.round(v * 100) / 100;
const num = (v, lo, hi) => { v = +v; return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : 0; };
const rnd = (a, b) => a + Math.random() * (b - a);
const near = (p, q, r) => Math.hypot(p[0] - q[0], p[1] - q[1]) <= r;
const nearHQ = (pos, r) => HQS.some((h) => near(pos, h.at, r));

// keep names and chat friendly: the site is used by kids at school
const RUDE = /f+u+c+k|sh[i1]t|b[i1]tch|c+u+n+t|n[i1]gg|f[a@]g|d[i1]ck|puss(y|ie)|c[o0]ck|slut|wh[o0]re|bastard|a+ss+h[o0]le|retard|p[o0]rn|s[e3]x|nazi|rap(e|ist)|penis|vagina|boob|tits/gi;
const CTRL = new RegExp('[' + [[0, 31], [127, 159], [0x200b, 0x200f], [0x202a, 0x202e]].map(([a, b]) => String.fromCharCode(a) + '-' + String.fromCharCode(b)).join('') + ']', 'g');
export function cleanChat(t) {
  t = String(t || '').replace(CTRL, '').replace(/\s+/g, ' ').trim().slice(0, 120);
  return t.replace(/\b(https?:\/\/|www\.)\S+|\b[\w-]+\.(com|net|org|io|gg|xyz|co|uk|me|tv|app)\b\S*/gi, (w) => '#'.repeat(w.length)).replace(RUDE, (w) => '#'.repeat(w.length));
}
export function cleanName(n) {
  n = String(n || '').replace(/[^\p{L}\p{N} _.\-]/gu, '').trim().slice(0, 18).replace(RUDE, (w) => '*'.repeat(w.length));
  return n || 'Player';
}
function cleanWear(w) {
  if (!w || typeof w !== 'object') return null;
  const s = (v) => typeof v === 'string' ? v.slice(0, 24) : undefined;
  const out = { skin: s(w.skin), face: s(w.face), hair: s(w.hair), hat: s(w.hat), shirt: s(w.shirt), pants: s(w.pants), acc: [] };
  if (Array.isArray(w.acc)) out.acc = w.acc.slice(0, 6).map(s).filter(Boolean);
  if (out.skin && !/^#[0-9a-f]{6}$/i.test(out.skin)) out.skin = undefined;
  return out;
}
export function nearestNode(x, z, needClear) {
  let best = 0, bd = 1e9;
  for (let i = 0; i < NODES.length; i++) {
    const d = Math.hypot(NODES[i][0] - x, NODES[i][1] - z) + (needClear && blocked(x, z, NODES[i][0], NODES[i][1]) ? 400 : 0);
    if (d < bd) { bd = d; best = i; }
  }
  return best;
}
export class Sim {
  // out.send(id, msg) to one player, out.all(msg, exceptId) to everyone who is ready
  constructor(out, opts = {}) {
    this.out = out; this.players = new Map(); this.nextId = opts.firstId || 1; this.max = opts.max || 24;
    this.t0 = Date.now() - 2 * DAY_MS - DAY_MS * 0.1; // start on a Wednesday morning
    this.gardai = []; this.gid = 1; this.blocks = []; this.blkId = 1;
    this.copper = COPPER.map(() => ({ on: true, back: 0 }));
    this.bikes = BIKE_SPOTS.map(() => this.newBike());
    this.peds = []; for (let i = 0; i < PEDS; i++) this.peds.push(this.newPed(i));
    this.tills = TILLS.map(() => 0);
    this.cars = PARKED.map((c) => ({ k: c[3][Math.floor(Math.random() * c[3].length)], on: 1, back: 0 }));
    this.heists = new Map(); this.hcool = {}; this.cit = { x: CIT_STOPS[4][0], z: CIT_STOPS[4][1], yaw: Math.PI / 2, i: 4, stop: 1, until: Date.now() + 20000, path: [] };
    this.feed = []; this.feedN = 1;
    this.fights = new Map(); this.fightN = 1; this.kreq = new Map(); this.gemb = {}; this.guni = {}; this.hq = HQS.map(() => this.hqBlank());
    this.sk = { ph: 'idle', next: Date.now() + 20000, bets: [], win: -1, times: [], t0: 0 };
    this.turf = CORNERS.map(() => ({ own: '', prog: {}, lvl: 0, warT: 0 })); this.turfT = 0;
    this.tags = TAG_SPOTS.map(() => ''); this.allies = {}; this.grel = {}; this.relT = Date.now() + 300000; this.wins = {}; this.orders = []; this.orderT = Date.now() + 60000; this.orderN = 1; this.bn = 0; this.bnT = Date.now() + BN_FIRST; this.tracks = []; this.trackN = 1; this.chartDay = -1;
    this.pallets = PALLETS.map(() => 0); this.fire = 0; this.litT = 0;
    this.train = { at: Date.now() + 20000, dir: 1 };
    this.lastTick = Date.now(); this.dayT = 0;
    for (let i = 0; i < 2; i++) this.addGarda(0, null, NODES[[9, 11][i]]); // two foot patrols walking the beat
  }
  newBike(now = 0) {
    const r = Math.random(), k = r < 0.55 ? 1 : r < 0.85 ? 2 : 3;
    const L = Math.min(4, k + (Math.random() < 0.5 ? 0 : 1));
    return { on: !now, k, L, back: now ? now + rnd(90, 150) * 1000 : 0 };
  }
  newPed(i) {
    const a = Math.floor(Math.random() * NODES.length), n = ADJ[a], b = n[Math.floor(Math.random() * n.length)];
    return { id: i, a, b, t: Math.random() * 30, side: Math.random() < 0.5 ? -1 : 1, st: 0, ft: 0, back: 0, spd: rnd(1.1, 1.7), x: 0, z: 0, yaw: 0 };
  }
  movePed(d, now, dt) {
    if (d.st === 3) { if (now > d.back) d.st = 0; return; } // shot: lying there
    if (d.st === 1 && now > d.ft) d.st = 2;
    if (d.st === 2 && now > d.back) d.st = 0;
    const A = NODES[d.a], B = NODES[d.b], L = Math.hypot(B[0] - A[0], B[1] - A[1]);
    d.t += (d.st === 1 ? 5.5 : d.spd) * dt;
    if (d.t >= L) { const n = ADJ[d.b].filter((k) => k !== d.a); const nx = n.length ? n[Math.floor(Math.random() * n.length)] : d.a; d.a = d.b; d.b = nx; d.t = 0; }
    const [x, z] = pedPos(d.a, d.b, d.t, d.side);
    if (Math.hypot(x - d.x, z - d.z) > 0.01) d.yaw = Math.atan2(x - d.x, z - d.z);
    d.x = x; d.z = z;
  }
  feedList() { return this.feed.map((f) => [f.i, f.n, f.m, f.by.size, f.at]); }
  skInfo() { const k = this.sk, now = Date.now(); return { ph: k.ph, win: k.win, times: k.times, in: k.ph === 'bet' ? Math.max(0, k.end - now) : k.ph === 'run' ? Math.max(0, now - k.t0) : Math.max(0, k.next - now) }; }
  skTick(now) {
    const k = this.sk;
    if (k.ph === 'idle' && now > k.next) { k.ph = 'bet'; k.end = now + SK_BET_MS; k.bets = []; this.out.all({ t: 'sk', ...this.skInfo() }); }
    else if (k.ph === 'bet' && now > k.end) {
      const w = RUNNERS.map((r) => 1 / r[1]), tot = w.reduce((a, b) => a + b, 0);
      let x = Math.random() * tot, win = 0; for (let i = 0; i < w.length; i++) { x -= w[i]; if (x <= 0) { win = i; break; } }
      k.win = win; k.times = RUNNERS.map((r, i) => i === win ? 10.5 : 11.2 + Math.random() * 3); k.ph = 'run'; k.t0 = now;
      this.out.all({ t: 'sk', ...this.skInfo() });
    } else if (k.ph === 'run' && now > k.t0 + SK_SETTLE_MS) {
      for (const b of k.bets) { const p = this.players.get(b.id); if (!p) continue; const got = b.h === k.win ? b.amt * RUNNERS[b.h][1] : 0; if (got) { p.cash += got; p.stats.won += got - b.amt; } this.out.send(p.id, { t: 'skres', win: k.win, got, amt: b.amt }); this.me(p); }
      k.ph = 'idle'; k.next = now + SK_GAP_MS; k.bets = []; this.out.all({ t: 'sk', ...this.skInfo() });
    }
  }
  // ---- heists ----
  heistOf(p) { return p.gang ? this.heists.get(p.gang) || null : null; }
  heistAt(h) { return HEISTS[h.d].van ? [this.cit.x, this.cit.z] : HEISTS[h.d].at; }
  heistView(h) {
    const roles = {}; for (const r in h.roles) { const q = h.roles[r] ? this.players.get(h.roles[r]) : null; roles[r] = q ? [q.id, q.name] : 0; }
    const at = this.heistAt(h);
    return { d: h.d, st: h.st, by: h.by, cased: h.cased ? 1 : 0, scout: Math.round((h.scout || 0) / SCOUT_MS * 100), roles, left: h.st === 'live' ? Math.max(0, h.until - Date.now()) : 0, at: [r2(at[0]), r2(at[1])] };
  }
  heistPush(h, why) {
    const v = h ? this.heistView(h) : null, g = h ? h.gang : why && why.g;
    for (const q of this.players.values()) if (q.ready && q.gang === g) this.out.send(q.id, { t: 'heist', h: v, why: why && why.m || '' });
  }
  heistEnd(h, why, done) {
    this.heists.delete(h.gang);
    for (const id of Object.values(h.roles)) { const q = id && this.players.get(id); if (q) q.hold = null; }
    for (const q of this.players.values()) if (q.ready && q.gang === h.gang) this.out.send(q.id, { t: 'heist', h: null, why: why || '', done: done ? 1 : 0 });
  }
  citTick(now, dt) {
    const c = this.cit;
    if (c.stop) { if (now > c.until) { c.i = (c.i + 1) % CIT_STOPS.length; const T = CIT_STOPS[c.i]; c.path = findPath(c.x, c.z, T[0], T[1], true); c.stop = 0; } return; }
    while (c.path.length > 1 && Math.hypot(c.path[0][0] - c.x, c.path[0][1] - c.z) < 2) c.path.shift();
    const w = c.path[0] || CIT_STOPS[c.i], dx = w[0] - c.x, dz = w[1] - c.z, d = Math.hypot(dx, dz);
    if (d > 0.01) { c.yaw = Math.atan2(dx, dz); const st = Math.min(d, 8 * dt); c.x += dx / d * st; c.z += dz / d * st; }
    const T = CIT_STOPS[c.i];
    if (Math.hypot(T[0] - c.x, T[1] - c.z) < 2.5) { c.stop = 1; c.until = now + (c.i === 4 ? 25000 : 50000); c.path = []; }
  }
  heistTick(now) {
    for (const h of [...this.heists.values()]) {
      const D = HEISTS[h.d];
      if (this.hqIdx(h.gang) < 0) { this.heistEnd(h, 'The gang fell apart'); continue; }
      if (h.st === 'plan' && !h.cased) { // scouting: someone from the gang has to stand near the target for a bit
        const at = this.heistAt(h), dt = Math.min(500, now - (h.scT || now)); h.scT = now;
        const eye = [...this.players.values()].some((q) => q.ready && q.gang === h.gang && !q.home && q.cells < now && near(q.pos, at, SCOUT_R));
        if (eye) { h.scout = Math.min(SCOUT_MS, (h.scout || 0) + dt); if (h.scout >= SCOUT_MS) { h.cased = 1; this.heistPush(h, { g: h.gang, m: '👀 Scouted — you know the guards\' routine. Pick your crew.' }); } else if (now > (h.scPush || 0)) { h.scPush = now + 1500; this.heistPush(h); } }
      }
      if (h.st !== 'live') continue;
      if (now > h.until) { this.heistEnd(h, 'The job went cold'); continue; }
      const ins = this.players.get(h.roles.inside);
      if (!ins || ins.cells > now || ins.home) { this.heistEnd(h, 'The inside man is out of the picture'); continue; }
      if (ins.hold && ins.hold.watched && !ins.hold.ramped && now - ins.hold.t > D.ms * 0.5) { ins.hold.ramped = 1; this.setHeat(ins, Math.max(ins.heat, D.heat - 1), 'the Gardaí are on their way'); }
      if (now > (h.pushT || 0)) { h.pushT = now + 2000; this.heistPush(h); }
    }
  }
  turfList() { return this.turf.map((t) => t.own); }
  turfLvls() { return this.turf.map((t) => t.lvl); }
  turfAtk() { const n = Date.now(), o = []; this.turf.forEach((T, i) => { for (const g in (T.atk || {})) if (T.atk[g] > n) o.push([i, g, Math.round((T.atk[g] - n) / 1000)]); }); return o; }
  turfAll() { this.out.all({ t: 'turfs', s: this.turfList(), l: this.turfLvls(), a: this.turfAtk() }); }
  palletList() { const now = Date.now(); return this.pallets.map((t) => now > t ? 1 : 0).join(''); }
  carList() { return this.cars.map((c) => (c.on ? c.k : 0)); }
  tillList() { const now = Date.now(); return this.tills.map((t) => (now > t ? 1 : 0)).join(''); }
  bikeList() { return this.bikes.map((b) => [b.on ? b.k : 0, b.L]); }
  get size() { return this.players.size; }
  clock(now = Date.now()) { return now - this.t0; }
  day(now = Date.now()) { return Math.floor(this.clock(now) / DAY_MS); }
  join() {
    if (this.players.size >= this.max) return null;
    const p = { id: this.nextId++, name: 'Player', wear: null, ready: false, pos: [0, 0], yaw: 0, an: 0, v: [0, 0], veh: 0,
      cash: 0, stash: 0, kg: 0, own: 1, susp: 0, cut: false, doleAt: 0, heat: 0, home: false, homeT: 0, seenIn: false, cells: 0, stun: 0,
      lastSeen: 0, house: -1, qStart: 0, graft: null, grind: null, gr: [0, 0, 0, 0], gc: [0, 100, 100, 100], hot: 0, hotT: 0, snaps: [], recT: 0, vid: null, inn: -1, drunk: 0, drunkT: 0, pd: [0, 0, 0], fo: 0, fw: [-1, -1, -1], prop: 0, pup: 0, vault: 0, rep: 0, phones: [], rob: null, up: 0, shed: 0, power: 7, gang: '', mugT: 0, mugImm: 0, pk: 0, buyer: null, buyT: 0, pallet: 0, debt: 0, debtDue: 0, look: 0, shadesT: 0, ivNext: 0, msgs: 0, msgWin: Date.now(), chatT: 0, susT: 0, parka: 0, pw: 1, goals: 0, emb: null, hq: -1, mma: 0, fight: 0, knT: 0, clsT: 0, rec: false, embT: 0, stats: { dole: 0, kg: 0, esc: 0, caught: 0, bikes: 0, wh: 0, kw: 0 } };
    this.players.set(p.id, p);
    return p;
  }
  dn(p) { return p.gang ? '[' + p.gang + '] ' + p.name : p.name; }
  pub(p) { return { id: p.id, name: this.dn(p), wear: p.wear, pos: p.pos, yaw: p.yaw, veh: p.veh, heat: p.heat, house: p.house, home: p.home && p.inn < 0, pa: p.parka && p.pw ? 1 : 0, em: p.emb, rc: p.rec ? 1 : 0, fw: p.fw }; }
  leave(id) {
    const p = this.players.get(id); if (!p) return;
    { const h = this.heistOf(p); if (h) { if (h.roles.inside === p.id || h.by === p.id) this.heistEnd(h, p.name + ' left the job'); else { for (const k in h.roles) if (h.roles[k] === p.id) h.roles[k] = 0; this.heistPush(h); } } }
    this.kLeave(p); if (p.rec) this.recOff(p); this.kreq.delete(id); for (const [k, r] of this.kreq) if (r.from === id) this.kreq.delete(k);
    this.players.delete(id);
    for (const h of this.hq) h.req.delete(id);
    if (p.ready && p.gang) { const hi = this.hqIdx(p.gang); if (hi >= 0) { if (this.hq[hi].lead === id) this.hqPromote(hi); this.hq[hi].seen = Date.now(); this.hqSync(hi); } }
    for (const g of this.gardai) if (g.tgt === id) this.release(g);
    if (p.ready) this.out.all({ t: 'leave', id });
  }
  freeHouse() {
    const used = new Set([...this.players.values()].map((p) => p.house)); used.add(LENDER_HOUSE);
    for (let i = 0; i < HOUSES.length; i++) if (!HOUSES[i].boarded && !used.has(i)) return i;
    let i = Math.floor(Math.random() * 20); if (i === LENDER_HOUSE) i++; return i;
  }
  me(p, extra) {
    this.out.send(p.id, Object.assign({ t: 'me', cash: Math.floor(p.cash), stash: Math.floor(p.stash), kg: r2(p.kg), own: p.own, susp: Math.round(p.susp), cut: p.cut ? 1 : 0,
      dole: Math.max(0, p.doleAt - Date.now()), heat: p.heat, stats: p.stats, gr: p.gr, gc: p.gc.map(Math.round), hot: p.hot, inn: p.inn, drunk: r2(p.drunk), pd: p.pd, fo: p.fo, fw: p.fw, prop: p.prop, pup: p.pup, vault: Math.floor(p.vault), rep: Math.floor(p.rep), phones: p.phones, up: p.up, shed: r2(p.shed), power: p.power, pk: p.pk, gang: p.gang, parka: p.parka, pw: p.pw, goals: p.goals, mma: p.mma, emb: p.emb, hq: p.gang ? this.hqIdx(p.gang) : -1, hqd: this.hqSave(p), imp: p.imp | 0, impf: Object.keys(p.impH || {}).filter((k) => (p.imp | 0) & VEH[k].bit).map((k) => [+k, impFee(+k, p.impH[k])]), gun: p.gun ? 1 : 0, armed: this.armed(p) ? 1 : 0, pallet: p.pallet, debt: Math.ceil(p.debt), debtDue: p.debt ? Math.max(0, p.debtDue - Date.now()) : 0, look: Math.max(0, p.look - Date.now()) }, extra || {}));
  }
  addRep(p, n, why) {
    const was = rankOf(p.rep); p.rep = Math.max(0, Math.min(1e6, p.rep + n)); const now = rankOf(p.rep);
    if (now !== was) this.out.send(p.id, { t: 'rank', r: now, up: now > was ? 1 : 0 });
    else if (why && n) this.out.send(p.id, { t: 'rep', n: Math.round(n), why });
    this.parkaCheck(p);
  }
  parkaCheck(p) {
    if (p.parka || !p.ready || rankOf(p.rep) < PARKA_RANK) return;
    p.parka = 1; p.pw = 1; this.out.send(p.id, { t: 'parkaun' }); this.out.all({ t: 'parka', id: p.id, on: 1 }); this.me(p);
  }
  note(p, m, bad) { this.out.send(p.id, { t: 'note', m, bad: bad ? 1 : 0 }); }
  addSusp(p, n, why) {
    if (n <= 0) return;
    const was = p.susp; p.susp = Math.min(100, p.susp + n);
    if (why) this.note(p, '👀 Suspicion +' + Math.round(p.susp - was) + ' — ' + why, 1);
    if (p.susp >= 100 && !p.cut) { p.cut = true; this.out.send(p.id, { t: 'cut' }); }
  }
  // ---------- heat and the Gardai ----------
  // cap: petty crime can raise you to this many stars and no further (repeats never stack past it)
  setHeat(p, h, why, cap) {
    if (cap != null) h = Math.min(h, Math.max(cap, p.heat));
    h = Math.max(0, Math.min(MAX_HEAT, h));
    if (h === 0) p.changed = false;
    if (h === p.heat) return;
    const up = h > p.heat; p.heat = h;
    if (h > 0) p.lastSeen = Date.now();
    this.out.all({ t: 'heat', id: p.id, h, why: why || '' });
    if (!up) { for (const g of this.gardai) if (g.tgt === p.id) this.release(g); return; }
    for (const g of this.gardai) if (g.tgt === p.id) { g.last = [p.pos[0], p.pos[1]]; g.look = 0; g.path = []; }
    // the two Garda bosses talk on the radio: Fergie is the goofy one, Elaine is ruthless
    if (why && h >= 1 && now_ok(p)) { const E = h >= 3, L = E ? GARDA_ELAINE : GARDA_FERGIE; this.out.send(p.id, { t: 'chat', id: 0, n: E ? '👮‍♀️ Garda Elaine' : '👮 Garda Fergie', m: L[Math.floor(Math.random() * L.length)] }); }
    // send what this level needs (gardai already chasing count towards it)
    const want = HEAT_SQUAD[h].slice();
    for (const g of this.gardai) if (g.tgt === p.id) { const i = want.indexOf(g.kind); if (i >= 0) want.splice(i, 1); }
    for (const k of want) this.addGarda(k, p);
    this.blockade(p, h);
    this.me(p);
  }
  // 3 stars and up: squad cars across the road ahead of you (one at 3, two at 4 and 5)
  blockade(p, h) {
    if (h < 3 || p.home) return;
    const have = this.blocks.filter((b) => b.p === p.id).length, need = h >= 4 ? 2 : 1;
    for (let k = have; k < need; k++) {
      const c = NODES.map((n, i) => [i, Math.hypot(n[0] - p.pos[0], n[1] - p.pos[1])]).filter((q) => q[1] > 40 && q[1] < 95 && !this.blocks.some((b) => Math.hypot(b.x - NODES[q[0]][0], b.z - NODES[q[0]][1]) < 25));
      if (!c.length) break;
      const n = NODES[c[Math.floor(Math.random() * c.length)][0]];
      this.blocks.push({ id: this.blkId++, p: p.id, x: n[0], z: n[1], yaw: Math.random() < 0.5 ? 0 : Math.PI / 2, until: Date.now() + 150000 });
    }
    this.blkSync();
  }
  blkSync() { this.out.all({ t: 'blk', b: this.blocks.map((b) => [b.id, r2(b.x), r2(b.z), r2(b.yaw)]) }); }
  addGarda(kind, target, at) {
    let x, z;
    if (at) { x = at[0]; z = at[1]; }
    else {
      // come in from a road node out of sight, 45-110 m away (squad cars come from the station end when they can)
      const c = NODES.map((n, i) => [i, Math.hypot(n[0] - target.pos[0], n[1] - target.pos[1])]).filter((q) => q[1] > 45 && q[1] < 110);
      const pick = c.length ? c[Math.floor(Math.random() * c.length)][0] : nearestNode(target.pos[0] + 60, target.pos[1]);
      x = NODES[pick][0]; z = NODES[pick][1];
    }
    const g = { id: this.gid++, kind, fuel: Date.now() + HELI_MS, x, z, yaw: 0, spd: 0, tgt: target ? target.id : 0, st: target ? 1 : 0, path: [], pathT: 0, grab: 0, last: target ? [target.pos[0], target.pos[1]] : null, look: 0, bye: 0, home: at || null, wait: 0, see: 0, arrive: Date.now() + 25000 };
    g.hp = kind === 0 ? 3 : 999; g.shotT = 0;
    this.gardai.push(g);
    return g;
  }
  release(g) {
    if (g.home) { g.tgt = 0; g.st = 0; g.path = []; g.last = null; return; } // patrols go back on the beat
    g.tgt = 0; g.st = 2; g.bye = Date.now() + 2500;
  }
  canSee(g, p) {
    if (p.home || p.cells) return false;
    if (g.kind === 2) return Math.hypot(g.x - p.pos[0], g.z - p.pos[1]) < 46; // nowhere to hide from the helicopter
    return inView(g.kind, g.x, g.z, g.yaw, p.pos[0], p.pos[1]);
  }
  // A snap is worth a little rep, more with a gang mate in the shot, in the hideout, on your own turf, fresh off a job or with
  // the Gardaí behind you. Balanced so it can't be farmed: one rewarded snap a minute and a half, six per 20 minutes.
  snapRep(p, mateId, now) {
    if (!p.ready || p.cells > now) return;
    if (now - (p.snapRepT || 0) < SNAP_REP_MS) return this.note(p, '📸 Nice snap — give it a minute before the next one counts for rep');
    if (now - (p.snapWin || 0) > 1200000) { p.snapWin = now; p.snapN = 0; }
    if ((p.snapN | 0) >= 6) return this.note(p, '📸 Your followers are snapped out — rep resets in a while');
    let r = 1; const why = ['a snap'];
    const mate = mateId ? this.players.get(mateId) : null, near = mate && mate.ready && mate !== p && Math.hypot(mate.pos[0] - p.pos[0], mate.pos[1] - p.pos[1]) < 9;
    if (near) {
      if (p.gang && mate.gang === p.gang) { r += 2; why.push('with your crew'); if (now - (mate.snapMateT || 0) > SNAP_REP_MS) { mate.snapMateT = now; this.addRep(mate, 1, 'in a crew snap'); this.me(mate); } }
      else { r += 1; why.push('with ' + mate.name); }
    }
    if (p.inn >= 0) { r += 2; why.push('in the hideout'); }
    if (p.gang) { const c = CORNERS.findIndex((q) => Math.hypot(q[0] - p.pos[0], q[1] - p.pos[1]) < TURF_R); if (c >= 0 && this.turf[c].own === p.gang) { r += 1; why.push('on your turf'); } }
    if (now - (p.robT || 0) < 120000) { r += 3; why.push('fresh off a job'); }
    if (p.veh && VEH[p.veh]) { const k = VEH[p.veh].id, f = { kujo: 2, pro: 3, moped: 2, sukkon: 5, scrambler: 5, hatch: 1, van: 1, rz3: 8 }[k] || 1; r += f; why.push(f >= 5 ? 'flexing on the ' + VEH[p.veh].name : 'on the ' + VEH[p.veh].name); }
    if (p.inn < 0 && this.gardai.some((g) => g.st !== 2 && Math.hypot(g.x - p.pos[0], g.z - p.pos[1]) < 14)) { r += 3; why.push('with the Gardaí in the background'); }
    r = Math.min(r, 12); p.snapRepT = now; p.snapN = (p.snapN | 0) + 1;
    this.addRep(p, r, why.join(' · ')); this.me(p);
  }
  seenBy(p) { for (const g of this.gardai) if (g.st !== 2 && this.canSee(g, p)) return g; return null; }
  moveGarda(g, now, dt) {
    const p = g.tgt ? this.players.get(g.tgt) : null;
    if (g.kind === 2) { // the helicopter flies straight over and circles
      if (g.st !== 2 && now > g.fuel) { if (p) this.note(p, '🚁 The helicopter\'s gone back to refuel — now\'s your chance'); this.release(g); g.bye = now + 6000; }
      let goal = g.st === 2 ? [g.x + Math.sin(g.yaw) * 50, g.z + Math.cos(g.yaw) * 50] : p ? (this.canSee(g, p) ? p.pos : (g.last || p.pos)) : null;
      if (p && g.st === 1 && this.canSee(g, p)) g.last = [p.pos[0], p.pos[1]];
      if (goal) { const dx = goal[0] - g.x, dz = goal[1] - g.z, d = Math.hypot(dx, dz); g.yaw = Math.atan2(dx, dz); g.spd = d < 6 && g.st !== 2 ? 4 : 20; }
      g.x += Math.sin(g.yaw) * g.spd * dt; g.z += Math.cos(g.yaw) * g.spd * dt;
      return;
    }
    let goal = null;
    const car = g.kind > 0;
    // head for a point, going round walls
    const headFor = (x, z) => {
      if (now > g.pathT || !g.path.length) { g.pathT = now + (car ? 700 : 500); g.path = findPath(g.x, g.z, x, z, car); }
      while (g.path.length > 1 && Math.hypot(g.path[0][0] - g.x, g.path[0][1] - g.z) < (car ? 2.5 : 0.7)) g.path.shift();
      return g.path[0] || null;
    };
    if (g.st === 2) { // leaving
      g.spd = Math.max(0, g.spd - dt * 8);
    } else if (p && g.st === 1) {
      // they only know where you were when somebody last saw you
      if (this.canSee(g, p)) { g.last = [p.pos[0], p.pos[1]]; g.look = 0; }
      const h = HOUSES[p.house];
      if (p.home && p.seenIn && h) g.last = [h.door[0] + h.face[0] * 5, h.door[1] + h.face[1] * 5]; // wait outside the gaff
      if (g.last && Math.hypot(g.last[0] - g.x, g.last[1] - g.z) > (car ? 3 : 1)) {
        goal = headFor(g.last[0], g.last[1]);
        // as near as they can get (a car can't follow you into a garden): stop and look
        if (goal && g.path.length === 1 && Math.hypot(goal[0] - g.x, goal[1] - g.z) < (car ? 2.5 : 0.7)) goal = null;
      }
      if (!goal) { // nothing there: turn on the spot having a look, then try a spot nearby
        g.yaw += dt * 1.1; g.look += dt; g.path = [];
        if (g.look > 3 && g.last && !this.canSee(g, p)) { g.look = 0; g.last = NODES[nearestNode(g.last[0] + rnd(-30, 30), g.last[1] + rnd(-30, 30))].slice(); }
      }
    } else {
      // on patrol: wander along the beat
      if (!g.beat) { const a = nearestNode(g.x, g.z, true); g.beat = { at: a, from: -1 }; }
      let n = NODES[g.beat.at];
      if (Math.hypot(n[0] - g.x, n[1] - g.z) < 1.5) {
        const nb = ADJ[g.beat.at].filter((k) => k !== g.beat.from), k = nb.length ? nb[Math.floor(Math.random() * nb.length)] : g.beat.from;
        g.beat = { at: k, from: g.beat.at }; n = NODES[k]; g.path = [];
      }
      goal = headFor(n[0], n[1]);
    }
    const top = g.kind === 3 ? SPEED.van : car ? SPEED.car : g.st === 1 ? SPEED.foot : SPEED.patrol;
    if (goal) {
      const dx = goal[0] - g.x, dz = goal[1] - g.z, d = Math.hypot(dx, dz), want = Math.atan2(dx, dz);
      if (car) { // turns like a car, slows right down for corners
        const df = Math.atan2(Math.sin(want - g.yaw), Math.cos(want - g.yaw));
        g.yaw += Math.max(-2.4 * dt, Math.min(2.4 * dt, df));
        const target = d < 1 ? 0 : top * Math.max(0.2, Math.cos(df));
        g.spd += Math.max(-20 * dt, Math.min(5 * dt, target - g.spd));
      } else { g.yaw = want; g.spd = d < 0.3 ? 0 : Math.min(top, d / dt); }
    } else g.spd = Math.max(0, g.spd - dt * 10);
    // small steps, so nothing can jump through a thin wall
    const o = { x: g.x, z: g.z }, steps = Math.max(1, Math.ceil(g.spd * dt / 0.3));
    let bumped = false;
    for (let i = 0; i < steps; i++) {
      o.x += Math.sin(g.yaw) * g.spd * dt / steps; o.z += Math.cos(g.yaw) * g.spd * dt / steps;
      if (pushOut(o, car ? CAR_R : FOOT_R)) bumped = true;
    }
    if (bumped && car) g.spd = Math.min(g.spd, 4);
    g.x = Math.max(BOUNDS.x0, Math.min(BOUNDS.x1, o.x)); g.z = Math.max(BOUNDS.z0, Math.min(BOUNDS.z1, o.z));
  }
  catchCheck(g, now, dt) {
    if (g.st === 2 || g.kind === 2) return;
    // patrols that spot a wanted player join the chase; patrols that see a crime are handled in graft()
    if (!g.tgt) {
      for (const p of this.players.values()) if (p.ready && p.heat > 0 && this.canSee(g, p) && Math.hypot(g.x - p.pos[0], g.z - p.pos[1]) < 25) { g.tgt = p.id; g.st = 1; break; }
      if (!g.tgt) return;
    }
    const p = this.players.get(g.tgt); if (!p || p.home || p.cells) { g.grab = 0; return; }
    const d = Math.hypot(g.x - p.pos[0], g.z - p.pos[1]), sp = Math.hypot(p.v[0], p.v[1]);
    // no knocking you over or lifting you through a wall
    if (walled(g.x, g.z, p.pos[0], p.pos[1])) { g.grab = 0; return; }
    if (g.kind && p.veh && !isCar(p.veh) && d < 2.8 && g.spd > 6 && now > p.stun) {
      // a squad car knocks you off your scooter
      p.stun = now + 2200; p.veh = 0; g.spd = 2;
      this.out.all({ t: 'knock', id: p.id, g: g.id });
      return;
    }
    const reach = g.kind ? 3 : 1.6;
    if (d < reach && (sp < 6.5 || now < p.stun)) { g.grab += dt; if (g.grab >= (g.kind ? 0.9 : 0.6)) this.caught(p, g); }
    else g.grab = Math.max(0, g.grab - dt);
  }
  caught(p, g) {
    { const k = p.veh, heat = p.heat; if (k && VEH[k] && (p.own & VEH[k].bit) && k !== p.hot) { p.imp = (p.imp | 0) | VEH[k].bit; (p.impH = p.impH || {})[k] = heat; this.note(p, '🚔 The ' + VEH[k].name + ' was seized — pay €' + impFee(k, heat) + ' at the impound lot behind the station', 1); } }
    p.tagS = null; p.pd = [0, 0, 0]; p.pk = 0; p.buyer = null;
    const lost = Math.floor(p.cash), kg = r2(p.kg);
    p.cash = 0; p.kg = 0; p.cells = Date.now() + CELLS_MS; p.stats.caught++; this.addRep(p, -20); p.veh = 0; p.graft = null; p.grind = null; p.hot = 0; p.phones = []; p.rob = null; p.hold = null; p.wire = null; p.chop = 0; p.pk = 0; p.buyer = null; p.pallet = 0;
    this.addSusp(p, 6);
    this.out.all({ t: 'caught', id: p.id, by: g ? g.id : 0, cash: lost, kg });
    p.heat = 0; this.out.all({ t: 'heat', id: p.id, h: 0, why: 'caught' });
    for (const o of this.gardai) if (o.tgt === p.id) this.release(o);
    this.me(p);
  }
  // ---------- hideouts: claim one to start a gang, then run the gang from it ----------
  hqBlank() { return { rk: {}, areq: {}, beefT: 0, own: '', lead: 0, open: 1, lvl: 0, cash: 0, gun: 0, req: new Map(), kick: {}, seen: 0 }; }
  // how gang a feels about gang b, -100..100. Mugging, tag-overs, beating their lads and moving on their corners make them hate you.
  rel(a, b) { return this.grel[a + '>' + b] || 0; }
  relAdd(victim, aggressor, n) {
    if (!victim || !aggressor || victim === aggressor) return;
    const k = victim + '>' + aggressor, v = Math.max(-100, Math.min(100, (this.grel[k] || 0) + n)); this.grel[k] = v;
    const now = Date.now(), fk = [victim, aggressor].sort().join('|'); this.feuds = this.feuds || {};
    if (v <= REL_WAR && !((this.feuds[fk] || 0) > now) && now > (this.autoFeudT || 0)) { this.autoFeudT = now + 120000; this.feuds[fk] = now + FEUD_MS; delete this.allies[fk]; this.out.all({ t: 'chat', id: 0, n: '⚔️', m: '[' + victim + '] have had enough of [' + aggressor + '] — it\'s war for 10 minutes!' }); this.out.all({ t: 'feud', a: victim, b: aggressor, ms: FEUD_MS }); this.turfSync(victim, aggressor); }
  }
  relView(g) { const o = new Set(); for (const k in this.grel) { const [a, b] = k.split('>'); if (a === g) o.add(b); else if (b === g) o.add(a); } return [...o].map((x) => [x, this.rel(x, g), this.rel(g, x)]).filter((r) => Math.abs(r[1]) >= 3 || Math.abs(r[2]) >= 3).sort((a, b) => Math.min(a[1], a[2]) - Math.min(b[1], b[2])).slice(0, 6); }
  friendly(a, b) { return !!a && !!b && (a === b || (this.allies[[a, b].sort().join('|')] || 0) > Date.now()); }
  grank(p) { const i = p.gang ? this.hqIdx(p.gang) : -1; if (i < 0) return -1; const h = this.hq[i]; return h.lead === p.id ? 2 : (h.rk[(p.name || '').toLowerCase()] ? 1 : 0); }
  tagList() { return this.tags.join(','); }
  bang(p, hit) { this.out.all({ t: 'bang', id: p.id, x: r2(p.pos[0]), z: r2(p.pos[1]), hit: hit ? 1 : 0 }); }
  trackList(p) { const sc = (t) => t.q / 10 + t.votes.size * 3 + t.vb; return this.tracks.slice().sort((a, b) => sc(b) - sc(a)).slice(0, 10).map((t) => [t.id, t.title, t.by, t.beat, Math.round(sc(t)), p && t.votes.has(p.name.toLowerCase()) ? 1 : 0, t.q, t.vid ? 1 : 0]); }
  bnTick(now) {
    if (this.bn && now > this.bn && this.bn !== -1) { this.bn = -1; this.out.all({ t: 'bn', ms: 0 }); this.out.all({ t: 'chat', id: 0, n: '🔥', m: 'Bonfire night is over. See you next time.' }); }
    if (now < this.bnT || ![...this.players.values()].some((q) => q.ready)) return;
    this.bnT = now + BN_EVERY; this.bn = now + BN_MS; this.fire = 0; this.litT = 0; this.pallets = PALLETS.map(() => 0);
    this.out.all({ t: 'bn', ms: BN_MS, goal: BN_GOAL }); this.out.all({ t: 'pallets', s: this.palletList() }); this.out.all({ t: 'fire', n: 0, lit: 0, goal: BN_GOAL, bn: BN_MS });
    this.out.all({ t: 'chat', id: 0, n: '🔥', m: 'BONFIRE NIGHT! Pallets everywhere — only ' + BN_GOAL + ' to light the green. Five minutes. Bring the lot.' });
    this.out.all({ t: 'sms', from: 'The Lads', ic: '🔥', body: 'Bonfire night is on! Grab pallets and get them to the green — the fire burns for 3 minutes and everyone there gets double rep.' });
  }
  chartTick(now) {
    const d = this.day(now); if (this.chartDay === d) return; const first = this.chartDay === -1; this.chartDay = d; if (first || !this.tracks.length) return;
    const top = this.trackList(null).slice(0, 3);
    top.forEach((r, n) => { const o = [...this.players.values()].find((q) => q.ready && q.name === r[2]); if (o) { o.cash += CHART_PAY[n]; this.addRep(o, 6 - n * 2, 'on the drill chart'); this.out.send(o.id, { t: 'sms', from: 'Drill Chart', ic: '🎤', body: '"' + r[1] + '" finished #' + (n + 1) + ' on the chart — €' + CHART_PAY[n] + ' in your pocket.' }); this.me(o); } });
    this.out.all({ t: 'chat', id: 0, n: '🎤', m: 'Drill chart: #1 is "' + top[0][1] + '" by ' + top[0][2] });
    this.tracks.forEach((t) => { t.vb = Math.max(0, t.vb - 2); }); this.tracks = this.tracks.filter((t) => t.votes.size || t.q > 30 || this.tracks.length < 12).slice(-TRACK_ALL);
  }
  soberUp(p, now) { if (p.drunk > 0) { const d = Math.floor((now - p.drunkT) / DRUNK_DECAY_MS); if (d > 0) { p.drunk = Math.max(0, p.drunk - d); p.drunkT += d * DRUNK_DECAY_MS; } } }
  ejectInn(p) {
    const H = HQS[p.inn]; p.inn = -1; p.sit = -1; p.home = false; p.pos = [H.at[0], H.at[1] + 1.8];
    this.out.send(p.id, { t: 'left', pos: p.pos });
  }
  orderList() { const n = Date.now(); return this.orders.filter((o) => o.exp > n).map((o) => [o.id, o.k, o.bonus, Math.round((o.exp - n) / 1000)]); }
  orderTick(now) {
    if (now < this.orderT) return; this.orderT = now + ORDER_GAP; this.orders = this.orders.filter((o) => o.exp > now);
    if (this.orders.length >= 2 || ![...this.players.values()].some((q) => q.ready)) return;
    const k = [4, 4, 5, 5, 6][Math.floor(Math.random() * 5)], bonus = Math.round(CAR_FENCE[k] * (0.4 + Math.random() * 0.5));
    this.orders.push({ id: this.orderN++, k, bonus, exp: now + ORDER_MS });
    this.out.all({ t: 'orders', l: this.orderList() }); this.out.all({ t: 'sms', from: 'Dazzer (the fixer)', ic: '🔧', body: 'Lad, I need a ' + VEH[k].name + '. +€' + bonus + ' on top if you bring it to me in the next 10 mins. No questions.' });
  }
  armed(p) { if (p.gun) return true; const i = p.gang ? this.hqIdx(p.gang) : -1; return i >= 0 && !!this.hq[i].gun; }
  hqIdx(tag) { if (!tag) return -1; for (let i = 0; i < this.hq.length; i++) if (this.hq[i].own === tag) return i; return -1; }
  hqMembers(i) { const o = this.hq[i].own; return o ? [...this.players.values()].filter((q) => q.ready && q.gang === o) : []; }
  hqCap(i) { return Math.min(GANG_MAX, HQS[i].cap + HQ_CAP_UP * this.hq[i].lvl); }
  hqPub(i) { const h = this.hq[i], L = h.lead ? this.players.get(h.lead) : null; return { i, g: h.own, ln: L ? L.name : '', n: this.hqMembers(i).length, cap: this.hqCap(i), open: h.open, lvl: h.lvl }; }
  hqList() { return this.hq.map((_, i) => this.hqPub(i)); }
  // gangs outlive a server restart: the Worker saves this to Durable Object storage and hands it back to a fresh Sim
  exportGangs() {
    const now = Date.now(), live = (o) => { const r = {}; for (const k in o) if (o[k] > now) r[k] = o[k]; return r; };
    return {
      v: 1,
      hq: this.hq.map((h, i) => { if (!h.own) return null; const ms = this.hqMembers(i); const ln = (this.players.get(h.lead)?.name || h.leadN || '').toLowerCase(); h.leadN = ln; return { own: h.own, leadN: ln, open: h.open ? 1 : 0, lvl: h.lvl | 0, cash: Math.floor(h.cash || 0), gun: h.gun ? 1 : 0, rk: h.rk, kick: live(h.kick || {}), seen: ms.length ? now : h.seen || now }; }),
      turf: this.turf.map((t) => ({ own: t.own, lvl: t.lvl | 0 })),
      guni: this.guni, gemb: this.gemb, wins: this.wins, tags: this.tags,
      allies: live(this.allies), feuds: live(this.feuds || {}), grel: this.grel
    };
  }
  importGangs(d) {
    if (!d || d.v !== 1) return;
    const now = Date.now(), WEEK = 7 * 86400000, KEEP = 14 * 86400000;
    (d.hq || []).forEach((o, i) => {
      if (!o || !o.own || i >= this.hq.length || now - (o.seen || 0) > KEEP) return;
      this.hq[i] = Object.assign(this.hqBlank(), { own: o.own, lead: 0, leadN: o.leadN || '', leadWait: now + WEEK, open: o.open ? 1 : 0, lvl: o.lvl | 0, cash: o.cash || 0, gun: o.gun ? 1 : 0, rk: o.rk || {}, kick: o.kick || {}, seen: o.seen || now });
    });
    const owns = new Set(this.hq.map((h) => h.own).filter(Boolean));
    (d.turf || []).forEach((t, k) => { if (this.turf[k] && t && owns.has(t.own)) { this.turf[k].own = t.own; this.turf[k].lvl = t.lvl | 0; } });
    for (const g of owns) { if (d.guni && d.guni[g]) this.guni[g] = d.guni[g]; if (d.gemb && d.gemb[g]) this.gemb[g] = d.gemb[g]; if (d.wins && d.wins[g]) this.wins[g] = d.wins[g]; }
    (d.tags || []).forEach((g, k) => { if (k < this.tags.length && owns.has(g)) this.tags[k] = g; });
    const both = (k) => k.split('|').every((g) => owns.has(g));
    for (const k in d.allies || {}) if (both(k)) this.allies[k] = d.allies[k];
    this.feuds = this.feuds || {}; for (const k in d.feuds || {}) if (both(k)) this.feuds[k] = d.feuds[k];
    for (const k in d.grel || {}) if (k.split('>').every((g) => owns.has(g))) this.grel[k] = d.grel[k];
  }
  // the old boss gets the keys back by name; anyone else only after a week of waiting
  hqLead(h, p, now) {
    if (h.lead && this.players.get(h.lead)) return;
    const n = (p.name || '').toLowerCase();
    if (!h.leadN || h.leadN === n || now > (h.leadWait || 0)) { h.lead = p.id; h.leadN = n; }
  }
  hqSave(p) { const i = p.gang ? this.hqIdx(p.gang) : -1; return i < 0 ? null : { lvl: this.hq[i].lvl, cash: this.hq[i].cash, gun: this.hq[i].gun ? 1 : 0 }; }
  // tell everyone the public state, and the members the private bits (stash, who's in, who's asking)
  hqSync(i) {
    const h = this.hq[i]; this.out.all({ t: 'hq', h: this.hqPub(i) });
    if (!h.own) return;
    const ms = this.hqMembers(i), turf = this.turf.filter((T) => T.own === h.own).length;
    const info = { t: 'hqd', i, rel: this.relView(h.own), cash: h.cash, lvl: h.lvl, gun: h.gun ? 1 : 0, open: h.open, lead: h.lead, turf, tl: this.turf.map((T, k) => (T.own === h.own ? [k, T.lvl] : null)).filter(Boolean), m: ms.map((q) => ({ id: q.id, n: q.name, rep: Math.floor(q.rep), l: mmaLvl(q.mma), r: h.lead === q.id ? 2 : (h.rk[q.name.toLowerCase()] ? 1 : 0) })), tags: this.tags.filter((o) => o === h.own).length, wins: this.wins[h.own] || 0, al: this.alliesOf(h.own), ask: Object.keys(h.areq).filter((k) => h.areq[k] > Date.now()), feud: this.feudsOf(h.own) };
    for (const q of ms) { const x = Object.assign({}, info); if (q.id === h.lead) x.req = [...h.req].map(([id, n]) => ({ id, n })); this.out.send(q.id, x); this.me(q); }
  }
  alliesOf(g) { const n = Date.now(), o = []; for (const k in this.allies) if (this.allies[k] > n) { const [a, b] = k.split('|'); if (a === g) o.push(b); else if (b === g) o.push(a); } return o; }
  feudsOf(g) { const n = Date.now(), o = []; for (const k in (this.feuds || {})) if (this.feuds[k] > n) { const [a, b] = k.split('|'); if (a === g) o.push([b, Math.round((this.feuds[k] - n) / 1000)]); else if (b === g) o.push([a, Math.round((this.feuds[k] - n) / 1000)]); } return o; }
  gangBoard() {
    const rows = [];
    this.hq.forEach((h, i) => { if (!h.own) return; const ms = this.hqMembers(i), corners = this.turf.filter((T) => T.own === h.own), rep = ms.reduce((a, q) => a + q.rep, 0), tags = this.tags.filter((o) => o === h.own).length;
      rows.push({ g: h.own, n: ms.length, c: corners.length, w: this.wins[h.own] || 0, tg: tags, sc: Math.round(corners.reduce((a, T) => a + 100 + 40 * T.lvl, 0) + (this.wins[h.own] || 0) * 25 + tags * 10 + rep / 50) }); });
    return rows.sort((a, b) => b.sc - a.sc).slice(0, 10);
  }
  hqAdd(p, i) {
    const h = this.hq[i]; p.gang = h.own; p.hq = i; this.hqLead(h, p, Date.now()); h.seen = Date.now();
    this.out.all({ t: 'gang', id: p.id, n: this.dn(p), g: p.gang }); this.out.send(p.id, { t: 'gangd', g: p.gang, hq: HQS[i].n });
    if (this.gemb[p.gang]) this.out.send(p.id, { t: 'gemb', g: p.gang, e: this.gemb[p.gang].e });
    if (this.guni[p.gang]) this.out.send(p.id, { t: 'guni', g: p.gang, u: this.guni[p.gang] });
    for (const [k, r] of this.hq.entries()) r.req.delete(p.id);
    this.hqSync(i);
  }
  // p stops being in their gang (left, kicked, or the gang folded)
  hqOut(p, why) {
    const i = this.hqIdx(p.gang); if (i < 0) { p.gang = ''; return; }
    const h = this.hq[i]; p.gang = ''; p.hq = -1;
    this.out.all({ t: 'gang', id: p.id, n: this.dn(p), g: '' }); this.out.send(p.id, { t: 'gangd', g: '', why: why || '' }); this.me(p);
    if (h.lead === p.id) this.hqPromote(i);
    if (!this.hqMembers(i).length) { if (why !== 'gone') this.hqFree(i, 'The last one out locked up'); } else this.hqSync(i);
  }
  hqPromote(i) {
    const h = this.hq[i], ms = this.hqMembers(i).filter((q) => q.id !== h.lead).sort((a, b) => b.rep - a.rep);
    h.lead = ms.length ? ms[0].id : 0;
    if (ms.length) this.out.all({ t: 'chat', id: 0, n: '🏴', m: ms[0].name + ' is running [' + h.own + '] now' });
  }
  hqFree(i, why) {
    const h = this.hq[i], tag = h.own; if (!tag) return;
    for (const q of this.hqMembers(i)) { q.gang = ''; q.hq = -1; this.out.all({ t: 'gang', id: q.id, n: this.dn(q), g: '' }); this.out.send(q.id, { t: 'gangd', g: '', why: why || 'Your gang folded' }); this.me(q); }
    let lost = false; for (const T of this.turf) { delete T.prog[tag]; if (T.own === tag) { T.own = ''; T.prog = {}; T.lvl = 0; lost = true; } }
    if (lost) this.turfAll();
    let tg = false; this.tags = this.tags.map((o) => { if (o === tag) { tg = true; return ''; } return o; }); if (tg) this.out.all({ t: 'tags', s: this.tagList() });
    for (const k of Object.keys(this.allies)) if (k.split('|').includes(tag)) delete this.allies[k];
    delete this.wins[tag];
    delete this.gemb[tag]; this.out.all({ t: 'gemb', g: tag, e: null }); delete this.guni[tag]; this.out.all({ t: 'guni', g: tag, u: null });
    this.hq[i] = this.hqBlank(); this.hqSync(i);
    this.out.all({ t: 'chat', id: 0, n: '🏚️', m: '[' + tag + '] gave up ' + HQS[i].n + ' — it\'s up for grabs again' });
  }
  hqMsg(p, m, now) {
    const i = m.i | 0, H = HQS[i], h = this.hq[i], a = m.a;
    if (a === 'leave') { if (p.gang) this.hqOut(p, 'You left your gang'); return; }
    if (!H) return;
    const here = near(p.pos, H.at, HQ_REACH), lead = h.own && h.own === p.gang && h.lead === p.id;
    if (p.veh && a !== 'x') return this.note(p, 'Get off the bike first', 1);
    switch (a) {
      case 'claim': {
        if (!here || h.own) return;
        if (p.gang) return this.note(p, 'Leave your gang before you start another one', 1);
        const tag = cleanTag(m.tag); if (!tag) return this.note(p, 'Pick a gang tag of 2–4 letters or numbers', 1);
        if (this.hqIdx(tag) >= 0 || this.hq.some((o) => o.own === tag)) return this.note(p, '[' + tag + '] is already taken', 1);
        if (p.cash < H.cost) return this.note(p, 'You need €' + H.cost + ' to get the place sorted', 1);
        p.cash -= H.cost; this.hq[i] = Object.assign(this.hqBlank(), { own: tag, lead: p.id, seen: now }); p.gang = tag; p.hq = i;
        this.out.all({ t: 'gang', id: p.id, n: this.dn(p), g: tag }); this.out.send(p.id, { t: 'gangd', g: tag, hq: H.n, fresh: 1 });
        this.addRep(p, 10, 'took over ' + H.n);
        this.out.all({ t: 'chat', id: 0, n: '🏴', m: '[' + tag + '] have taken over ' + H.n + '!' });
        const f = { i: this.feedN++, n: '🏴 ' + tag, m: 'just took over ' + H.n, by: new Set(), at: now }; this.feed.push(f); if (this.feed.length > 30) this.feed.shift(); this.out.all({ t: 'feed', add: [f.i, f.n, f.m, 0, f.at] });
        this.hqSync(i); this.me(p); return;
      }
      case 'join': {
        if (!here || !h.own) return;
        if (p.gang) return this.note(p, 'Leave your gang first', 1);
        if (h.kick[p.name.toLowerCase()] > now) return this.note(p, 'They\'ve told you to stay away for now', 1);
        if (this.hqMembers(i).length >= this.hqCap(i)) return this.note(p, '[' + h.own + '] is full', 1);
        if (h.open) { this.hqAdd(p, i); this.out.all({ t: 'chat', id: 0, n: '🏴', m: p.name + ' joined [' + h.own + ']' }); return; }
        const L = h.lead ? this.players.get(h.lead) : null;
        if (!L || !L.ready) return this.note(p, 'Nobody\'s in to let you in — come back later', 1);
        h.req.set(p.id, p.name); this.note(p, 'You knocked. [' + h.own + '] will decide', 0); this.out.send(L.id, { t: 'hqreq', n: p.name }); this.hqSync(i); return;
      }
      case 'ans': {
        if (!lead) return;
        const id = m.id | 0, q = this.players.get(id); if (!h.req.has(id)) return; h.req.delete(id);
        if (m.yes && q && q.ready && !q.gang && !q.fight && this.hqMembers(i).length < this.hqCap(i)) { this.hqAdd(q, i); this.out.all({ t: 'chat', id: 0, n: '🏴', m: q.name + ' joined [' + h.own + ']' }); }
        else if (q) this.out.send(q.id, { t: 'note', m: '[' + h.own + '] said no', bad: 1 });
        this.hqSync(i); return;
      }
      case 'open': { if (!lead || !here) return; h.open = m.on ? 1 : 0; if (h.open) h.req.clear(); this.hqSync(i); return; }
      case 'kick': {
        if (!lead || !here) return;
        const q = this.players.get(m.id | 0); if (!q || q === p || q.gang !== h.own) return;
        h.kick[q.name.toLowerCase()] = now + HQ_KICK_MS; this.out.send(q.id, { t: 'note', m: 'You\'ve been kicked out of [' + h.own + ']', bad: 1 });
        this.hqOut(q, 'You were kicked out'); return;
      }
      case 'lead': {
        if (!lead || !here) return;
        const q = this.players.get(m.id | 0); if (!q || q === p || q.gang !== h.own) return;
        h.lead = q.id; this.out.all({ t: 'chat', id: 0, n: '🏴', m: q.name + ' is running [' + h.own + '] now' }); this.hqSync(i); return;
      }
      case 'dep': {
        if (!here || !h.own || h.own !== p.gang) return;
        const n = Math.min(Math.floor(num(m.n, 0, 1e6)), Math.floor(p.cash), 250000 - h.cash); if (n < 1) return;
        p.cash -= n; h.cash += n; this.me(p); this.hqSync(i); return;
      }
      case 'wd': {
        if (!lead || !here) return;
        const n = Math.min(Math.floor(num(m.n, 0, 1e6)), h.cash); if (n < 1) return;
        h.cash -= n; p.cash += n; this.me(p); this.hqSync(i); return;
      }
      case 'up': {
        if (!lead || !here || h.lvl >= HQ_UP.length) return;
        const c = HQ_UP[h.lvl]; if (h.cash < c) return this.note(p, 'The stash needs €' + c + ' for that', 1);
        h.cash -= c; h.lvl++; this.out.all({ t: 'chat', id: 0, n: '🏴', m: '[' + h.own + '] upgraded ' + HQS[i].n + ' — ' + HQ_UP_NAMES[h.lvl - 1] });
        this.hqSync(i); return;
      }
      case 'disband': { if (!lead || !here) return; this.hqFree(i, 'You handed the keys back'); return; }
    }
  }
  // ---------- turf wars ----------
  turfNeed(T) { return TURF_NEED + TURF_NEED_LVL * T.lvl; }
  turfSync(...tags) { for (const t of tags) { const hi = this.hqIdx(t); if (hi >= 0) this.hqSync(hi); } }
  // the boss spends the gang stash to upgrade a corner the gang holds
  turfMsg(p, m) {
    const i = m.i | 0, T = this.turf[i]; if (!T || (m.a !== 'up' && m.a !== 'take')) return;
    const hi = this.hqIdx(p.gang); if (hi < 0) return;
    const h = this.hq[hi];
    if (m.a === 'take') {
      const now = Date.now(); T.atk = T.atk || {};
      if (h.lead !== p.id) return this.note(p, 'Only the boss can decide to take a corner', 1);
      if (T.own === p.gang) return this.note(p, 'That corner\'s already yours', 1);
      if (this.friendly(T.own, p.gang)) return this.note(p, 'That\'s an ally\'s corner', 1);
      if (!near(p.pos, CORNERS[i], TURF_R)) return this.note(p, 'Stand on the corner to claim it', 1);
      if ((T.atk[p.gang] || 0) > now) return this.note(p, 'You\'re already moving on this corner', 1);
      if (now < (T.atkCool && T.atkCool[p.gang] || 0)) return this.note(p, 'Give it a few minutes before you go again', 1);
      const cost = T.own ? TURF_ATK_COST : TURF_CLAIM_COST; if (h.cash < cost) return this.note(p, 'The stash needs €' + cost + ' to get the lads out for this', 1);
      h.cash -= cost; T.atk[p.gang] = now + TURF_ATK_MS; T.atkCool = T.atkCool || {}; T.atkCool[p.gang] = now + TURF_ATK_MS + 180000;
      if (T.own) { this.relAdd(T.own, p.gang, -12); this.out.all({ t: 'chat', id: 0, n: '⚔️', m: '[' + p.gang + '] are coming for [' + T.own + '] at ' + TURF_NAMES[i] + ' — 10 minutes!' }); for (const q of this.hqMembers(this.hqIdx(T.own))) this.note(q, '⚠️ [' + p.gang + '] declared on ' + TURF_NAMES[i] + ' — get down there', 1); }
      else this.out.all({ t: 'chat', id: 0, n: '🏴', m: '[' + p.gang + '] are staking a claim on ' + TURF_NAMES[i] });
      this.turfAll(); this.hqSync(hi); return;
    }
    if (h.lead !== p.id) return this.note(p, 'Only the boss decides what happens to the corners', 1);
    if (T.own !== p.gang) return this.note(p, 'That corner isn\'t yours', 1);
    if (T.lvl >= TURF_UP.length) return;
    const c = TURF_UP[T.lvl]; if (h.cash < c) return this.note(p, 'The stash needs €' + c + ' for that', 1);
    h.cash -= c; T.lvl++;
    this.out.all({ t: 'chat', id: 0, n: '🏴', m: '[' + h.own + '] put ' + TURF_UP_NAMES[T.lvl - 1] + ' on ' + TURF_NAMES[i] });
    this.turfAll(); this.hqSync(hi);
  }
  // has anybody got enough push to take this corner?
  turfCheck(i, now) {
    const T = this.turf[i], need = this.turfNeed(T);
    let g = '', best = 0; for (const k in T.prog) if (k !== T.own && T.prog[k] >= need && T.prog[k] > best) { g = k; best = T.prog[k]; }
    if (g) this.turfFlip(i, g, now);
  }
  turfFlip(i, g, now) {
    const T = this.turf[i], old = T.own;
    if (old) this.relAdd(old, g, -25); T.atk = {};
    T.own = g; T.prog = {}; T.lvl = old ? Math.max(0, T.lvl - 1) : 0; // whatever the old gang built is half wrecked
    if (old) { const k = [old, g].sort().join('|'); this.feuds = this.feuds || {}; this.feuds[k] = now + FEUD_MS; this.out.all({ t: 'chat', id: 0, n: '⚔️', m: '[' + old + '] and [' + g + '] are at war for 10 minutes!' }); this.out.all({ t: 'feud', a: old, b: g, ms: FEUD_MS }); }
    this.out.all({ t: 'chat', id: 0, n: '🏴', m: '[' + g + '] took over ' + TURF_NAMES[i] + '!' });
    this.wins[g] = (this.wins[g] || 0) + 1;
    const gi = this.hqIdx(g); if (old && gi >= 0) { const prize = TURF_FLIP_STASH * (T.lvl + 1); this.hq[gi].cash = Math.min(250000, this.hq[gi].cash + prize); for (const q of this.hqMembers(gi)) { this.addRep(q, 10, 'took ' + TURF_NAMES[i]); this.note(q, '🏴 ' + TURF_NAMES[i] + ' is yours — €' + prize + ' for the stash, +10 rep', 0); } }
    this.turfAll(); this.turfSync(old, g);
  }
  // two rivals standing on a corner that's being fought over: returns the corner, or -1
  turfWar(a, b) {
    if (!a.gang || !b.gang || this.friendly(a.gang, b.gang)) return -1;
    const i = CORNERS.findIndex((c) => near(a.pos, c, TURF_R) && near(b.pos, c, TURF_R)); if (i < 0) return -1;
    const T = this.turf[i];
    return T.own === a.gang || T.own === b.gang || T.prog[a.gang] || T.prog[b.gang] ? i : -1;
  }
  // a knock between two gangs on a corner swings the war: the winner's crew pushes in and the loser's gets pushed back
  turfFight(at, W, L, how, now) {
    if (!W || !L || !W.gang || !L.gang || this.friendly(W.gang, L.gang)) return;
    const i = CORNERS.findIndex((c) => near(at, c, TURF_R + 4)); if (i < 0) return;
    const T = this.turf[i]; if (T.own !== W.gang && T.own !== L.gang && !T.prog[W.gang] && !T.prog[L.gang]) return;
    const swing = Math.round(TURF_WIN * (how === 'ko' ? 1.5 : how === 'forfeit' ? 0.5 : 1) * (this.grank(W) >= 1 ? GRANK_FIGHT : 1));
    if (T.own !== W.gang) T.prog[W.gang] = (T.prog[W.gang] || 0) + swing;
    const left = (T.prog[L.gang] || 0) - swing; if (left > 0) T.prog[L.gang] = left; else delete T.prog[L.gang];
    this.out.all({ t: 'chat', id: 0, n: '⚔️', m: this.dn(W) + ' beat ' + this.dn(L) + ' on ' + TURF_NAMES[i] + (T.own === L.gang ? ' — [' + W.gang + '] are closing in' : T.own === W.gang ? ' — [' + W.gang + '] held the corner' : '') });
    this.turfCheck(i, now);
  }
  // ---------- gangs' emblems ----------
  guniList() { const o = {}; for (const k in this.guni) o[k] = this.guni[k]; return o; }
  gembList() { const o = {}; for (const k in this.gemb) o[k] = this.gemb[k].e; return o; }
  // ---------- knocks and the gym ----------
  fightOf(p) { return p.fight ? this.fights.get(p.fight) : null; }
  fsend(f, m) {
    for (const id of f.ids) if (id) this.out.send(id, m);
    const spec = [];
    for (const q of this.players.values()) if (q.ready && !f.ids.includes(q.id) && !q.home && near(q.pos, f.at, KN.WATCH)) spec.push(q);
    for (const q of spec) {
      if (!f.seen.has(q.id)) { f.seen.add(q.id); this.out.send(q.id, Object.assign(this.fhead(f), { t: 'kspec' })); }
      this.out.send(q.id, m);
    }
    return spec;
  }
  fhead(f) {
    const P = f.ids.map((id) => (id ? this.players.get(id) : null));
    return { f: f.id, kind: f.kind, ids: f.ids, names: P.map((q, i) => (q ? this.dn(q) : 'Coach Dessie')), lvl: f.lvl, hp: f.hp, st: f.st, mx: f.mx, em: P.map((q) => (q ? q.emb : null)), at: f.at, pos: f.pos, rd: f.rd, rec: f.rec.size + f.film };
  }
  startFight(a, b, kind) {
    const now = Date.now(), id = this.fightN++;
    const la = mmaLvl(a.mma), lb = b ? mmaLvl(b.mma) : la;
    const at = kind === 'class' ? [GYM[0], GYM[1] + 3.4] : [(a.pos[0] + b.pos[0]) / 2, (a.pos[1] + b.pos[1]) / 2];
    const mx = [100 + 4 * la, 100 + 4 * lb];
    let film = 0, nearPeds = 0;
    if (kind === 'knock') for (const d of this.peds) if (Math.hypot(d.x - at[0], d.z - at[1]) < 20) { nearPeds++; if (Math.random() < 0.2) film++; }
    const f = { id, kind, ids: [a.id, b ? b.id : 0], hp: [KN.HP, KN.HP], mx, st: mx.slice(), lvl: [la, lb], rd: 0, rec: new Set(), film: Math.min(3, film), nearPeds, at, pos: [[at[0] - 1.1, at[1]], [at[0] + 1.1, at[1]]], ch: [null, null], lk: [false, false], start: 0, dl: 0, last: [-1, -1], afk: [0, 0], seen: new Set(), done: false, t0: now };
    this.fights.set(id, f);
    for (const [i, q] of [a, b].entries()) if (q) { q.fight = id; q.pos = [f.pos[i][0], f.pos[i][1]]; q.v = [0, 0]; q.veh = 0; q.graft = null; q.grind = null; if (q.rec) this.recOff(q); }
    this.fsend(f, Object.assign(this.fhead(f), { t: 'kstart' }));
    for (const id of f.ids) if (id) f.seen.add(id);
    if (kind === 'knock' && (f.film || nearPeds > 3)) this.out.all({ t: 'chat', id: 0, n: '🥊', m: this.dn(a) + ' and ' + this.dn(b) + ' are having a knock' + (f.film ? ' — and people are filming it' : '') + '!' });
    this.kRound(f, now);
    return f;
  }
  kRound(f, now) {
    f.rd++; f.start = now + (f.rd === 1 ? 2200 : KN.ANIM + 300); f.dl = f.start + KN.PICK; f.ch = [null, null]; f.lk = [false, false];
    if (!f.ids[1]) { f.ch[1] = this.coachPick(f); f.lk[1] = true; }
    this.fsend(f, { t: 'kround', f: f.id, n: f.rd, in: f.start - now, ms: KN.PICK, hp: f.hp, st: f.st });
    for (let i = 0; i < 2; i++) if (f.ids[i] && Math.random() < 0.07 * f.lvl[i] && f.ids[1 - i] === 0) this.out.send(f.ids[i], { t: 'kread', f: f.id, k: MOVES[f.ch[1 - i]].k });
  }
  coachPick(f) {
    const st = f.st[1], hp = f.hp[1], last = f.last[0], r = Math.random();
    if (st < 18) return r < 0.6 ? 4 : r < 0.8 ? 5 : 0;
    if (last >= 0 && r < 0.12 + 0.03 * f.lvl[1]) { // read your last move and punish it
      return [5, 5, 3, 0, 3, 2][last];   // the best answer to what you did last
    }
    const w = [3, 2, 2.4, 1.6, 1.8, 1.4]; let t = w.reduce((a, b) => a + b), x = Math.random() * t;
    for (let i = 0; i < 6; i++) { x -= w[i]; if (x <= 0) return i; }
    return 0;
  }
  kMove(p, m) {
    const f = this.fightOf(p); if (!f || f.done) return;
    const i = f.ids.indexOf(p.id), now = Date.now(); if (i < 0 || f.lk[i] || now < f.start - 150 || now > f.dl + 300) return;
    const mv = m.mv | 0; if (mv < 0 || mv > 5) return;
    f.ch[i] = mv; f.lk[i] = true; f.afk[i] = 0;
    // a skilled fighter sometimes clocks what the other one is about to do
    const o = f.ids[1 - i];
    if (o && !f.lk[1 - i] && Math.random() < 0.07 * f.lvl[1 - i]) this.out.send(o, { t: 'kread', f: f.id, k: MOVES[mv].k });
    this.out.send(p.id, { t: 'klock', f: f.id });
    if (f.lk[0] && f.lk[1]) this.kResolve(f, now);
  }
  kResolve(f, now) {
    if (f.done) return;
    for (let i = 0; i < 2; i++) if (f.ch[i] == null) { f.ch[i] = 4; f.afk[i]++; }
    const gp = f.ids.map((id) => (id ? this.players.get(id) : null));
    const A = { lvl: f.lvl[0], st: f.st[0], gun: gp[0] && this.armed(gp[0]) }, B = { lvl: f.lvl[1], st: f.st[1], gun: gp[1] && this.armed(gp[1]) };
    const r = knRound(A, B, f.ch[0], f.ch[1]);
    for (let i = 0; i < 2; i++) {
      f.hp[i] = Math.max(0, f.hp[i] - r.dmg[i]);
      f.st[i] = Math.max(0, Math.min(f.mx[i], f.st[i] - MOVES[f.ch[i]].c + 4 + 0.4 * f.lvl[i]));
    }
    f.last = f.ch.slice();
    const m = { t: 'kres', f: f.id, n: f.rd, mv: f.ch.slice(), dmg: r.dmg, crit: r.crit, ctr: r.ctr, gas: r.gas, hp: f.hp, st: f.st.map(Math.round) };
    this.fsend(f, m);
    let end = null;
    if (f.hp[0] <= 0 || f.hp[1] <= 0) end = f.hp[0] <= 0 && f.hp[1] <= 0 ? (r.dmg[0] === r.dmg[1] ? ['draw', -1] : ['ko', r.dmg[0] < r.dmg[1] ? 0 : 1]) : ['ko', f.hp[0] <= 0 ? 1 : 0];
    else if (f.afk[0] >= 3 || f.afk[1] >= 3) end = ['forfeit', f.afk[0] >= 3 ? 1 : 0];
    else if (f.rd >= KN.ROUNDS) end = f.hp[0] === f.hp[1] ? ['draw', -1] : ['dec', f.hp[0] > f.hp[1] ? 0 : 1];
    if (end) { f.done = true; f.endAt = now + KN.ANIM + 100; f.endHow = end; }
    else this.kRound(f, now);
  }
  kEnd(f, how, win) {
    if (f.endFinal) return; f.endFinal = true; f.done = true;
    const now = Date.now(), P = f.ids.map((id) => (id ? this.players.get(id) : null));
    const lose = win < 0 ? -1 : 1 - win;
    const res = { t: 'kend', f: f.id, how, win, rd: f.rd, rep: [0, 0], xp: [0, 0], lv: [0, 0], w: 0, r: 0, mult: 1, hp: f.hp };
    if (how !== 'abort') {
      for (let i = 0; i < 2; i++) {
        const q = P[i]; if (!q) continue;
        const gain = f.kind === 'class' ? (win === i ? 16 : win < 0 ? 12 : 9) : (win === i ? 8 : win < 0 ? 6 : 5);
        const was = mmaLvl(q.mma); q.mma = Math.min(MMA_XP[10], q.mma + gain); res.xp[i] = gain; res.lv[i] = mmaLvl(q.mma);
        if (res.lv[i] > was) this.out.send(q.id, { t: 'mmaup', lv: res.lv[i], belt: MMA_BELT[res.lv[i]] });
      }
    }
    if (f.kind === 'knock' && how !== 'abort') {
      // the crowd decides how much this is worth: everyone watching, and especially anyone filming
      let w = 0; for (const q of this.players.values()) if (q.ready && !f.ids.includes(q.id) && !q.home && near(q.pos, f.at, KN.WATCH)) w++;
      w += Math.min(6, Math.floor(f.nearPeds / 2));
      const r = f.rec.size + f.film;
      const mult = 1 + 0.18 * Math.min(w, 12) + 0.7 * Math.min(r, 6);
      res.w = w; res.r = r; res.mult = Math.round(mult * 100) / 100;
      if (win >= 0) {
        const under = f.lvl[win] < f.lvl[lose] ? 1.25 : 1;
        let amt = Math.round(KN.REP * mult * under * (how === 'dec' ? 0.7 : how === 'forfeit' ? 0.6 : 1));
        amt = Math.max(2, Math.min(80, amt));
        res.rep[win] = amt; res.rep[lose] = -amt;
        if (P[win] && P[lose] && P[win].gang && P[lose].gang) this.relAdd(P[lose].gang, P[win].gang, -3);
        if (P[win]) { this.addRep(P[win], amt, 'won a knock'); P[win].stats.kw = (P[win].stats.kw || 0) + 1; }
        if (P[lose]) this.addRep(P[lose], -amt, 'lost a knock');
        this.turfFight(f.at, P[win], P[lose], how, now);
        if (r >= 1 && P[lose] && P[win] && this.armed(P[lose])) { P[lose].shootAt = { id: P[win].id, until: now + SHOOT_WINDOW, kind: 'cam', d: amt }; this.out.send(P[lose].id, { t: 'shootoffer', id: P[win].id, n: this.dn(P[win]), ms: SHOOT_WINDOW }); }
        if (r >= 1) {
          const f2 = { i: this.feedN++, n: '🎥 Footage', m: (P[win] ? this.dn(P[win]) : '?') + (how === 'ko' ? ' knocked out ' : ' beat ') + (P[lose] ? this.dn(P[lose]) : '?') + ' — ' + r + ' filming, ' + w + ' watching', by: new Set(), at: now };
          this.feed.push(f2); if (this.feed.length > 30) this.feed.shift(); this.out.all({ t: 'feed', add: [f2.i, f2.n, f2.m, 0, f2.at] });
        }
        if (w + r >= 2) this.out.all({ t: 'chat', id: 0, n: '🥊', m: (P[win] ? this.dn(P[win]) : '?') + (how === 'ko' ? ' put ' : ' beat ') + (P[lose] ? this.dn(P[lose]) : '?') + (how === 'ko' ? ' on the deck' : ' on points') + ' — ' + (w + r) + ' saw it' + (r ? ', ' + r + ' filming' : '') + '.' });
      } else for (const q of P) if (q) this.addRep(q, 1, 'a draw');
      if (w + r >= 3 && Math.random() < Math.min(0.6, 0.1 * w + 0.2 * r)) for (const q of P) if (q) this.setHeat(q, Math.max(1, q.heat), 'Someone rang the Gards on the knock!');
    }
    for (const q of P) if (q) { q.fight = 0; q.knT = now + KN.COOL; }
    for (const id of f.rec) { const q = this.players.get(id); if (q) { q.rec = false; this.out.all({ t: 'krec', id, on: 0 }); } }
    this.fsend(f, res);
    for (const q of P) if (q) this.me(q);
    this.fights.delete(f.id);
  }
  recOff(p) { p.rec = false; for (const f of this.fights.values()) f.rec.delete(p.id); this.out.all({ t: 'krec', id: p.id, on: 0 }); }
  tickFights(now) {
    for (const [id, r] of this.kreq) if (now > r.at + KN.ASK) { this.kreq.delete(id); this.out.send(r.from, { t: 'kno', why: 'nobody answered' }); this.out.send(id, { t: 'kgone' }); }
    for (const f of [...this.fights.values()]) {
      if (f.endFinal) continue;
      if (f.done) { if (now >= f.endAt) this.kEnd(f, f.endHow[0], f.endHow[1]); continue; }
      const P = f.ids.map((id) => (id ? this.players.get(id) : null));
      if (!P[0] || !P[0].ready || P[0].cells > now || (f.ids[1] && (!P[1] || !P[1].ready || P[1].cells > now))) { this.kEnd(f, 'abort', -1); continue; }
      if (now >= f.dl) this.kResolve(f, now);
    }
  }
  kLeave(p) {
    const f = this.fightOf(p); if (!f || f.done) return;
    const i = f.ids.indexOf(p.id); f.done = true; f.endAt = 0; f.endHow = ['forfeit', 1 - i];
    this.kEnd(f, 'forfeit', 1 - i);
  }
  // ---------- messages ----------
  msg(id, m) {
    const p = this.players.get(id); if (!p || !m || typeof m.t !== 'string') return;
    const now = Date.now();
    if (now - p.msgWin > 1000) { p.msgWin = now; p.msgs = 0; }
    if (++p.msgs > 45) return;
    if (m.t === 'hello' && !p.ready) {
      p.name = cleanName(m.name); p.wear = cleanWear(m.wear); p.bot = !!m.bot;
      const taken = new Set([...this.players.values()].filter((o) => o !== p && o.ready).map((o) => o.name.toLowerCase()));
      if (taken.has(p.name.toLowerCase())) { let i = 2; while (taken.has((p.name.slice(0, 15) + ' ' + i).toLowerCase())) i++; p.name = p.name.slice(0, 15) + ' ' + i; }
      // progress is saved on the player's device for now (until it's tied to Johnny Games accounts)
      const s = m.save && typeof m.save === 'object' ? m.save : {};
      p.cash = Math.floor(num(s.cash, 0, 50000)); p.stash = Math.floor(num(s.stash, 0, 250000)); p.own = (num(s.own, 0, 255) | 0) | 1;
      p.kg = Math.min(carryOf(p.own), num(s.kg, 0, 60)); p.susp = num(s.susp, 0, 100); p.cut = !!s.cut && p.susp >= 100;
      p.doleAt = now + num(s.dole, 0, WEEK_MS);
      const st = s.stats || {}; p.stats = { dole: num(st.dole, 0, 1e6) | 0, kg: Math.round(num(st.kg, 0, 1e8)), esc: num(st.esc, 0, 1e6) | 0, caught: num(st.caught, 0, 1e6) | 0, bikes: num(st.bikes, 0, 1e6) | 0, phones: num(st.phones, 0, 1e6) | 0, robs: num(st.robs, 0, 1e6) | 0, deals: num(st.deals, 0, 1e6) | 0, jobs: num(st.jobs, 0, 1e6) | 0, won: num(st.won, 0, 1e9) | 0, wh: num(st.wh, 0, 60), kw: num(st.kw, 0, 1e6) | 0 };
      const gr = Array.isArray(s.gr) ? s.gr : [], gc = Array.isArray(s.gc) ? s.gc : [];
      p.gr = [0, 1, 2, 3].map((i) => (i ? num(gr[i], 0, MAX_GRINDERS) | 0 : 0));
      p.gc = [0, 1, 2, 3].map((i) => (i ? (gc[i] == null ? 100 : num(gc[i], 1, 100)) : 0));
      p.hot = num(s.hot, 0, 6) | 0;
      p.up = num(s.up, 0, 31) | 0; p.shed = num(s.shed, 0, SHED_KG); p.power = num(s.power == null ? 7 : s.power, 0, MAX_POWER) | 0; p.pd = Array.isArray(s.pd) && s.pd.length === 3 ? s.pd.map((v, k) => num(v, 0, PRODUCTS[k].cap) | 0) : [num(s.pk, 0, 20) | 0, 0, 0]; p.pk = p.pd[0] + p.pd[1] + p.pd[2];
      p.fo = num(s.fo, 0, 1023) | 0; p.fw = Array.isArray(s.fw) && s.fw.length === 3 ? s.fw.map((id, k) => { id = id | 0; return CLOTHES[id] && CLOTHES[id].s === k && (p.fo >> id & 1) ? id : -1; }) : [-1, -1, -1];
      p.prop = num(s.prop, 0, 3) | 0; p.pup = num(s.pup, 0, 7) | 0; p.vault = num(s.vault, 0, 1e6); if (p.prop && p.vault > PROPS[p.prop].safe * (p.pup & 2 ? 3 : 1)) p.vault = PROPS[p.prop].safe * (p.pup & 2 ? 3 : 1);
      p.gang = cleanTag(s.gang); p.hq = -1; p.parka = s.parka || rankOf(num(s.rep, 0, 1e6)) >= PARKA_RANK ? 1 : 0; p.pw = s.pw === 0 ? 0 : 1; p.goals = num(s.goals, 0, 65535) | 0; p.mma = num(s.mma, 0, MMA_XP[10]) | 0;
      if (p.gang) { // a gang only exists while it holds a hideout; whoever's first back after a restart takes the keys
        let gi = this.hqIdx(p.gang); const si = Number.isInteger(s.hq) && s.hq >= 0 && s.hq < HQS.length ? s.hq : -1;
        if (gi < 0 && si >= 0 && !this.hq[si].own) { const d = s.hqd || {}; this.hq[si] = Object.assign(this.hqBlank(), { own: p.gang, lead: p.id, seen: now, lvl: num(d.lvl, 0, HQ_UP.length) | 0, cash: Math.floor(num(d.cash, 0, 250000)), gun: d.gun ? 1 : 0 }); gi = si; }
        const hh = gi >= 0 ? this.hq[gi] : null;
        if (!hh || (hh.kick[(p.name || '').toLowerCase()] > now) || this.hqMembers(gi).length >= this.hqCap(gi)) p.gang = '';
        else { p.hq = gi; this.hqLead(hh, p, now); hh.seen = now; }
      }
      p.emb = cleanEmblem(s.emb); if (p.emb && (!p.emb.l.length || emblemSlur(p.emb))) p.emb = null;
      if (p.gang && s.gemb && !this.gemb[p.gang]) { const ge = cleanEmblem(s.gemb); if (ge && ge.l.length && !emblemSlur(ge)) this.gemb[p.gang] = { e: ge, by: 0 }; }
      p.gun = s.gun ? 1 : 0; p.debt = Math.ceil(num(s.debt, 0, DEBT_MAX)); p.debtDue = p.debt ? now + num(s.debtDue, 0, LOAN_DAYS * DAY_MS) : 0; p.look = now + num(s.look, 0, DAY_MS);
      p.phones = (Array.isArray(s.phones) ? s.phones : []).slice(0, MAX_PHONES).map((k) => num(k, 1, PHONES.length - 1) | 0);
      p.rep = num(s.rep, 0, 1e6);
      p.house = this.freeHouse();
      const h = HOUSES[p.house]; p.pos = [h.door[0], h.door[1]];
      p.ready = true;
      this.out.send(p.id, { t: 'welcome', id: p.id, name: p.name, house: p.house, clk: this.clock(now), players: [...this.players.values()].filter((o) => o.ready).map((o) => this.pub(o)),
        copper: this.copper.map((c) => (c.on ? 1 : 0)).join(''), bikes: this.bikeList(), tills: this.tillList(), cars: this.carList(), sk: this.skInfo(), feed: this.feedList(), gemb: this.gembList(), guni: this.guniList(), tags: this.tagList(), orders: this.orderList(), hq: this.hqList(), turfs: this.turfList(), tlv: this.turfLvls(), pallets: this.palletList(), fire: this.fire, lit: Math.max(0, this.litT - now), bn: Math.max(0, this.bn - now), tracks: this.trackList(null), train: { in: this.train.at - now, dir: this.train.dir } });
      this.me(p);
      this.out.all({ t: 'join', p: this.pub(p) }, p.id);
      if (p.gang && this.gemb[p.gang]) this.out.all({ t: 'gemb', g: p.gang, e: this.gemb[p.gang].e }, p.id);
      if (p.hq >= 0) this.hqSync(p.hq);
      return;
    }
    if (!p.ready) return;
    const busy = p.cells > now || !!p.fight;
    switch (m.t) {
      case 's': {
        if (busy) return;
        if (Array.isArray(m.p) && p.inn >= 0) { const r = HQ_ROOMS[p.inn]; p.pos = [num(m.p[0], r.ox + 0.4, r.ox + r.w - 0.4), num(m.p[1], r.oz + 0.4, r.oz + r.d - 0.4)]; }
        else if (Array.isArray(m.p) && !p.home) p.pos = [num(m.p[0], BOUNDS.x0 - 5, BOUNDS.x1 + 5), num(m.p[1], BOUNDS.z0 - 5, BOUNDS.z1 + 5)];
        if (Array.isArray(m.v)) p.v = [num(m.v[0], -40, 40), num(m.v[1], -40, 40)];
        p.yaw = num(m.y, -1e4, 1e4); p.an = Math.round(num(m.a, 0, 9));
        const veh = Math.round(num(m.veh, 0, VEH.length - 1));
        p.veh = veh && p.inn < 0 && ((p.own & VEH[veh].bit) || veh === p.hot) && !((p.imp | 0) & VEH[veh].bit && veh !== p.hot) && now > p.stun ? veh : 0;
        return;
      }
      case 'gs': { // graft start
        const i = m.i | 0, c = COPPER[i]; if (!c || busy || p.home) return;
        p.graft = { i, t: now };
        return;
      }
      case 'graft': {
        const i = m.i | 0, c = COPPER[i], st = this.copper[i]; if (!c || busy || p.home) return;
        const K = COPPER_KINDS[c[2]];
        if (!p.graft || p.graft.i !== i || now - p.graft.t < K.ms * 0.8) return; p.graft = null;
        if (!near(p.pos, c, 4)) return this.note(p, 'Too far away');
        if (!st.on) return this.note(p, 'Someone\'s already stripped that one. It\'ll be back later.');
        const cap = carryOf(p.own);
        if (p.kg >= cap - 0.05) return this.note(p, 'Your bag is full (' + cap + ' kg) — sell it at the scrapyard', 1);
        const kg = Math.min(cap - p.kg, Math.round(rnd(K.kg[0], K.kg[1]) * 10) / 10);
        p.kg = r2(p.kg + kg); st.on = false; st.back = now + rnd(K.back[0], K.back[1]) * 1000;
        this.out.all({ t: 'copper', s: this.copper.map((q) => (q.on ? 1 : 0)).join(''), by: p.id, i, kg });
        // was anyone watching?
        let seen = null;
        seen = this.seenBy(p);
        if (seen) { if (!seen.tgt) { seen.tgt = p.id; seen.st = 1; } this.setHeat(p, Math.max(1, p.heat), 'A Garda saw you!', 1); }
        else if (Math.random() < K.risk) this.setHeat(p, Math.max(1, p.heat), K.tip, 1);
        else if (p.heat) this.setHeat(p, p.heat + 1, 'Grafting while wanted!', 1);
        this.me(p);
        return;
      }
      case 'cs': { // start cutting a lock
        const i = m.i | 0, b = this.bikes[i], spot = BIKE_SPOTS[i]; if (!b || !b.on || busy || p.home) return;
        if (!near(p.pos, spot, 3.5)) return;
        const G = bestGrinder(p.gr);
        if (!G) return this.note(p, 'You need an angle grinder — Kujo & Bits sells them', 1);
        if (!canCut(b.L, G)) return this.note(p, 'That ' + LOCKS[b.L].name + ' is too tough for your ' + GRINDERS[G].name + '. You need a level ' + (b.L - 1) + '+ grinder.', 1);
        if (grinderPower(p.gr, p.gc, G) < cutCost(b.L, G)) return this.note(p, 'Not enough grinders — that lock needs ' + cutCost(b.L, G) + '% and you have ' + Math.round(grinderPower(p.gr, p.gc, G)) + '%', 1);
        if (p.hot) return this.note(p, 'Get rid of the hot bike you have first', 1);
        p.grind = { i, t: now, nt: now + 1000 };
        if (b.L === 4) this.note(p, '🚨 The alarm\'s going off!', 1);
        return;
      }
      case 'cx': p.grind = null; return; // stopped cutting
      case 'cut': {
        const i = m.i | 0, b = this.bikes[i], spot = BIKE_SPOTS[i]; if (!b || busy || p.home) return;
        const g = p.grind; p.grind = null;
        const G = bestGrinder(p.gr);
        if (!g || g.i !== i || !G || now - g.t < cutMs(b.L, G) * 0.8) return;
        if (!b.on) return this.note(p, 'Someone else got there first!');
        if (!near(p.pos, spot, 4) || !canCut(b.L, G) || p.hot) return;
        // burn through the grinders
        let cost = cutCost(b.L, G);
        if (grinderPower(p.gr, p.gc, G) < cost) return;
        while (cost > 0) { const use = Math.min(cost, p.gc[G]); p.gc[G] -= use; cost -= use; if (p.gc[G] <= 0.01) { p.gr[G]--; p.gc[G] = 100; } }
        b.on = false; b.back = now + rnd(90, 150) * 1000;
        p.hot = b.k; p.hotT = now; p.veh = b.k; p.stats.bikes++; this.addRep(p, 6 * b.L, 'nicked a bike');
        this.out.all({ t: 'bikes', b: this.bikeList(), by: p.id, i, k: b.k });
        this.me(p);
        return;
      }
      case 'trick': {
        // wheelies: the client times them, so the server keeps the payout small and spaced out
        if (busy || !p.veh || isCar(p.veh) || now - (p.trickT || 0) < 1200) return;
        p.trickT = now;
        const d = num(m.d, 0, 30), sc = num(m.s, 0, d * 260);
        let r = Math.min(25, Math.round(sc / 50));
        if (m.sq && !p.heat) {
          const g = this.gardai.find((g) => (g.kind === 1 || g.kind === 3) && g.st !== 2 && this.canSee(g, p));
          if (g) { r += 10; this.setHeat(p, 1, 'Wheelie past a squad car!'); g.tgt = p.id; g.st = 1; }
        }
        if (r > 0) this.addRep(p, r, 'wheelie');
        if (d > (p.stats.wh || 0)) p.stats.wh = d;
        if (d >= 3 && d > (this.bestWh || 0)) { this.bestWh = d; this.out.all({ t: 'chat', id: 0, n: '🏆', m: p.name + ' just pulled the longest wheelie on the estate: ' + d.toFixed(1) + 's' }); }
        this.me(p);
        return;
      }
      case 'cshoot': { // shooting a civilian in the open: the worst thing short of a Garda
        const d = this.peds[m.i | 0]; if (!d || d.st === 3 || !this.armed(p) || busy || p.home || p.inn >= 0 || p.veh >= 3) return;
        if (now - (p.gsT || 0) < GARDA_SHOT_COOL || Math.hypot(d.x - p.pos[0], d.z - p.pos[1]) > GARDA_SHOT_RANGE) return;
        p.gsT = now; d.st = 3; d.back = now + 120000; this.bang(p, 1); this.addRep(p, -12, 'shot a civilian');
        this.setHeat(p, Math.max(4, p.heat), 'You shot a civilian!'); this.me(p); return;
      }
      case 'snatch': {
        const d = this.peds[m.i | 0];
        if (!d || busy || p.home || d.st !== 0 || p.veh >= 3 || Math.hypot(d.x - p.pos[0], d.z - p.pos[1]) > 3.2) return;
        if (p.phones.length >= MAX_PHONES) return this.note(p, 'Your pockets are full of phones — flog them in the chipper', 1);
        const r = Math.random(), k = r < 0.3 ? 1 : r < 0.65 ? 2 : r < 0.9 ? 3 : 4;
        p.phones.push(k); p.stats.phones++;
        d.st = 1; d.ft = now + 4000; d.back = now + 90000;
        // turn and run the way they came
        const A = NODES[d.a], B = NODES[d.b], L = Math.hypot(B[0] - A[0], B[1] - A[1]); [d.a, d.b] = [d.b, d.a]; d.t = Math.max(0, L - d.t);
        this.out.send(p.id, { t: 'snatched', k });
        this.addRep(p, 4, 'snatched a phone');
        const g = this.seenBy(p);
        if (g) { if (!g.tgt) { g.tgt = p.id; g.st = 1; } this.setHeat(p, Math.max(2, p.heat), 'A Garda saw you snatch a phone!'); }
        else {
          let wit = 0; for (const o of this.peds) if (o !== d && Math.hypot(o.x - p.pos[0], o.z - p.pos[1]) < 14) wit++;
          if (Math.random() < 0.1 + crowdAt(p.pos[0], p.pos[1]) * 0.35 + wit * 0.1) this.setHeat(p, Math.max(1, p.heat), 'They rang the Gardaí on someone else\'s phone!', 1);
        }
        this.me(p);
        return;
      }
      case 'flog': {
        const pw = near(p.pos, shopById('pawn').at, 6); if (busy || !p.phones.length || (!pw && !near(p.pos, FENCE_SPOT, 6))) return;
        let got = 0; for (const k of p.phones) got += Math.round(PHONES[k][1] * (pw ? 1.15 : 1));
        const n = p.phones.length; p.phones = []; p.cash += got;
        this.addRep(p, n, 'flogged phones');
        this.out.send(p.id, { t: 'flogged', n, got }); this.me(p);
        return;
      }
      case 'rs': {
        const i = m.i | 0, T = TILLS[i]; if (!T || busy || p.veh || !near(p.pos, T, 5) || p.hold) return;
        if (T[13] != null && this.players.size && [...this.players.values()].some((q) => q.ready && q.house === T[13])) return this.note(p, 'Somebody lives there — rob another house', 1);
        if (rankOf(p.rep) < T[5]) return this.note(p, 'You\'re not a big enough name for that yet — you need to be a ' + RANKS[T[5]][1], 1);
        if (now < this.tills[i]) return this.note(p, 'It\'s been done recently. Come back later.');
        p.rob = { i, t: now };
        if (Math.random() < T[11]) this.setHeat(p, Math.max(1, p.heat), T[2] + ' ' + T[12]);
        return;
      }
      case 'rx': p.rob = null; return;
      case 'rob': {
        const i = m.i | 0, T = TILLS[i], R0 = p.rob; p.rob = null;
        if (!T || busy || !R0 || R0.i !== i || now - R0.t < T[4] * 0.8 || !near(p.pos, T, 6) || now < this.tills[i]) return;
        const got = Math.round(rnd(T[7], T[8]) * PAY_MULT[rankOf(p.rep)] * (this.grank(p) === 0 ? GRANK_TILL : 1));
        p.cash += got; p.stats.robs++; this.tills[i] = now + T[6];
        if (T[3] !== 'house' || Math.random() < 0.35) this.setHeat(p, Math.max(T[9], p.heat + (T[3] === 'house' ? 0 : 1)), 'Robbed ' + T[2] + '!');
        p.robT = Date.now(); this.addRep(p, T[10], 'robbed ' + (T[3] === 'till' ? 'a till' : T[3] === 'atm' ? 'an ATM' : T[3] === 'house' ? 'a gaff' : 'a warehouse'));
        this.out.send(p.id, { t: 'robbed', i, got }); this.out.all({ t: 'tills', s: this.tillList() }); this.me(p);
        return;
      }
      // ---- heists: a gang plans a job, picks roles, and the inside man does it ----
      case 'hget': { const h = this.heistOf(p); this.out.send(p.id, { t: 'heist', h: h ? this.heistView(h) : null }); return; }
      case 'hplan': {
        const d = m.d | 0, D = HEISTS[d]; if (!D || busy || !p.gang || this.hqIdx(p.gang) < 0 || this.heists.has(p.gang)) return;
        if (rankOf(p.rep) < D.rank) return this.note(p, 'You need to be a ' + RANKS[D.rank][1] + ' to run that job', 1);
        if (now < (this.hcool[D.id] || 0)) return this.note(p, 'They\'ve beefed up security after the last one. Give it a while.', 1);
        const h = { gang: p.gang, d, st: 'plan', by: p.id, roles: { driver: 0, lookout: 0, inside: 0 }, until: 0 };
        this.heists.set(p.gang, h); this.heistPush(h); return;
      }
      case 'hrole': {
        const h = this.heistOf(p); if (!h || h.st !== 'plan' || busy) return;
        const r = String(m.r || ''); for (const k in h.roles) if (h.roles[k] === p.id) h.roles[k] = 0;
        if (r && r in h.roles && !h.roles[r]) h.roles[r] = p.id;
        this.heistPush(h); return;
      }
      case 'hgo': {
        const h = this.heistOf(p); if (!h || h.st !== 'plan' || h.by !== p.id) return;
        if (!h.roles.inside) return this.note(p, 'You need an inside man', 1);
        if (Object.values(h.roles).filter(Boolean).length < 2) return this.note(p, 'Get at least two people on the job', 1);
        if (!h.cased) return this.note(p, 'Scope the place first — get someone from the gang near the target for a few seconds', 1);
        h.st = 'live'; h.until = now + 240000; h.pushT = 0; this.heistPush(h);
        for (const id of Object.values(h.roles)) { const q = id && this.players.get(id); if (q) this.note(q, '🕵️ The job is on: ' + HEISTS[h.d].n + '. You\'ve four minutes.'); }
        return;
      }
      case 'hcancel': { const h = this.heistOf(p); if (h && h.by === p.id) this.heistEnd(h, 'The planner called it off'); return; }
      case 'hs': {
        const h = this.heistOf(p); if (!h || h.st !== 'live' || h.roles.inside !== p.id || busy || p.veh || p.hold) return;
        const D = HEISTS[h.d], at = this.heistAt(h);
        if (!near(p.pos, at, D.van ? 6 : 5)) return;
        if (D.van && !this.cit.stop) return this.note(p, 'The van\'s moving — wait for it to stop', 1);
        if (D.armed && !this.armed(p)) return this.note(p, 'The guards won\'t back down unless you\'re armed', 1);
        const look = h.roles.lookout ? this.players.get(h.roles.lookout) : null, watched = !!look && near(look.pos, at, 35);
        p.hold = { t: now, watched };
        // the alarm: a lookout buys time, otherwise everyone near the job gets the full response at once
        this.setHeat(p, Math.max(p.heat, watched ? 2 : D.heat), D.n + ' — the alarm\'s going!');
        for (const id of Object.values(h.roles)) { const q = id && id !== p.id && this.players.get(id); if (q && near(q.pos, at, 40)) this.setHeat(q, Math.max(q.heat, watched ? 1 : Math.max(1, D.heat - 1)), 'the job\'s gone loud'); }
        return;
      }
      case 'hx': p.hold = null; return;
      case 'hdo': {
        const h = this.heistOf(p), hold = p.hold; p.hold = null;
        if (!h || h.st !== 'live' || h.roles.inside !== p.id || !hold || busy) return;
        const D = HEISTS[h.d], at = this.heistAt(h);
        if (now - hold.t < D.ms * 0.85 || !near(p.pos, at, D.van ? 8 : 6)) return;
        let total = rnd(D.pay[0], D.pay[1]) * PAY_MULT[rankOf(p.rep)];
        const drv = h.roles.driver ? this.players.get(h.roles.driver) : null, lk = h.roles.lookout ? this.players.get(h.roles.lookout) : null;
        const driven = !!drv && isCar(drv.veh) && near(drv.pos, at, 20);
        if (driven) total *= 1.4;
        total = Math.round(total);
        const pay = new Map(); pay.set(p, Math.round(total * HEIST_SPLIT.inside)); let left = total - pay.get(p);
        if (drv) { const v = Math.round(total * HEIST_SPLIT.driver); pay.set(drv, v); left -= v; }
        if (lk) { const v = Math.round(total * HEIST_SPLIT.lookout); pay.set(lk, v); left -= v; }
        const hi = this.hqIdx(h.gang); if (hi >= 0) { this.hq[hi].cash = Math.min(250000, this.hq[hi].cash + left); this.hqSync(hi); }
        for (const [q, v0] of pay) { // the take is capped per hour per player: past it, laundering eats most of it
          if (now - (q.hWin || 0) > 3600000) { q.hWin = now; q.hEarn = 0; }
          const room = Math.max(0, HEIST_HOURLY_CAP - (q.hEarn || 0)), v = v0 <= room ? v0 : room + Math.round((v0 - room) * HEIST_OVER_KEEP); q.hEarn = (q.hEarn || 0) + v; pay.set(q, v);
          if (v < v0) this.note(q, '💸 You\'ve been at it all hour — the fence kept ' + (v0 - v) + ' for laundering it', 1);
        }
        for (const [q, v] of pay) { q.cash += v; q.stats.robs++; q.robT = Date.now(); this.addRep(q, q === p ? 60 : 30, 'pulled off the ' + D.n); this.out.send(q.id, { t: 'heistdone', d: h.d, got: v, total, driven: driven ? 1 : 0, you: q === p ? 'inside' : q === drv ? 'driver' : 'lookout' }); this.me(q); }
        this.setHeat(p, Math.max(D.heat, p.heat + 1), 'Pulled off the ' + D.n + '!');
        for (const q of pay.keys()) if (q !== p) this.setHeat(q, Math.max(q.heat, Math.max(1, D.heat - 2)), 'The cash is hot — get clear of the Gardaí');
        this.hcool[D.id] = now + D.cool; this.heistEnd(h, '', 1);
        return;
      }
      case 'ws': { // hotwire a parked car
        const i = m.i | 0, c = this.cars[i], P = PARKED[i]; if (!c || !c.on || busy || p.home || p.veh || !near(p.pos, P, 4.4)) return;
        const L = CAR_LOCK[c.k];
        if (p.hot) return this.note(p, 'Get rid of the hot ' + (isCar(p.hot) ? 'car' : 'bike') + ' you have first', 1);
        if (rankOf(p.rep) < L.rank) return this.note(p, 'That ' + VEH[c.k].name + ' has a lock you can\'t beat yet — you need to be a ' + RANKS[L.rank][1], 1);
        p.wire = { i, t: now };
        if (Math.random() < L.alarm + crowdAt(p.pos[0], p.pos[1]) * 0.15) this.setHeat(p, Math.max(p.heat, c.k === 6 ? 2 : 1), 'The car alarm went off!');
        return;
      }
      case 'wx': p.wire = null; return;
      case 'wire': {
        const i = m.i | 0, c = this.cars[i], P = PARKED[i], w = p.wire; p.wire = null;
        if (!c || !w || w.i !== i || busy || p.home || p.hot) return;
        const L = CAR_LOCK[c.k]; if (now - w.t < L.ms * 0.8 || !near(p.pos, P, 5)) return;
        if (!c.on) return this.note(p, 'Someone else got there first!');
        c.on = 0; c.back = now + rnd(150, 260) * 1000;
        p.hot = c.k; p.hotT = now; p.veh = c.k; p.stats.bikes++; this.addRep(p, 8 * (c.k - 3), 'nicked a car');
        this.out.all({ t: 'cars', c: this.carList(), by: p.id, i, k: c.k }); this.me(p);
        return;
      }
      case 'fixc': { // sell the hot car to the fixer
        if (busy || !isCar(p.hot) || !near(p.pos, CAR_FIXER, 7)) return;
        const k = p.hot; let got = Math.round(CAR_FENCE[k] * PAY_MULT[rankOf(p.rep)]), bonus = 0;
        const oi = this.orders.findIndex((o) => o.k === k && o.exp > now); if (oi >= 0) { bonus = Math.round(this.orders[oi].bonus * PAY_MULT[rankOf(p.rep)]); got += bonus; this.orders.splice(oi, 1); this.out.all({ t: 'orders', l: this.orderList() }); }
        p.cash += got; p.hot = 0; p.veh = p.own & VEH[k].bit ? k : 0;
        if (Math.random() < 0.3) this.setHeat(p, Math.max(1, p.heat), 'Someone clocked the handover!');
        this.out.send(p.id, { t: 'fixed', k, got, bonus }); this.me(p); return;
      }
      case 'keepc': { // get it resprayed and keep it
        if (busy || !isCar(p.hot) || !near(p.pos, CAR_FIXER, 7)) return;
        const k = p.hot; if (p.own & VEH[k].bit) return this.note(p, 'You already have one of those — sell it');
        p.own |= VEH[k].bit; p.hot = 0;
        if (k === 6) this.addSusp(p, 8, 'an Audex RZ3 turned up at your gaff');
        this.out.send(p.id, { t: 'kept', k }); this.me(p); return;
      }
      case 'chs': { if (busy || !isCar(p.hot) || !near(p.pos, CHOP, 8)) return; p.chop = now; return; }
      case 'chx': p.chop = 0; return;
      case 'chop': { // strip it for parts: less money, but no questions and no heat
        const t = p.chop; p.chop = 0;
        if (!t || busy || !isCar(p.hot) || !near(p.pos, CHOP, 9) || now - t < CHOP_MS * 0.8) return;
        const k = p.hot, got = Math.round(CAR_FENCE[k] * CHOP_PCT * PAY_MULT[rankOf(p.rep)]);
        p.cash += got; p.hot = 0; p.veh = p.own & VEH[k].bit ? k : 0; this.addRep(p, 6, 'stripped a car for parts');
        this.out.send(p.id, { t: 'chopped', k, got }); this.me(p); return;
      }
      case 'fence': { // sell the hot bike out the back of Kujo & Bits
        if (isCar(p.hot)) return this.note(p, 'Cars go to the fixer or the chop shop in town', 1);
        if (busy || !p.hot || !near(p.pos, BIKE, 8)) return;
        const got = FENCE[p.hot]; p.cash += got; const k = p.hot; p.hot = 0; if (!(p.own & VEH[k].bit)) p.veh = 0; else p.veh = k;
        this.out.send(p.id, { t: 'fenced', k, got }); this.me(p);
        return;
      }
      case 'keep': { // keep the hot bike for yourself
        if (isCar(p.hot)) return this.note(p, 'Cars go to the fixer in town', 1);
        if (busy || !p.hot || !near(p.pos, BIKE, 8)) return;
        const k = p.hot; if (p.own & VEH[k].bit) return this.note(p, 'You already have one of those — sell it');
        p.own |= VEH[k].bit; p.hot = 0;
        if (k === 3) this.addSusp(p, 8, 'a Suk-Kon turned up at your gaff');
        this.out.send(p.id, { t: 'kept', k }); this.me(p);
        return;
      }
      case 'buyg': {
        const k = m.k | 0, G = GRINDERS[k]; if (!G || busy || !near(p.pos, BIKE, 8)) return;
        if (p.gr[k] >= MAX_GRINDERS) return this.note(p, 'You can\'t carry any more of those');
        if (p.cash < G.price) return this.note(p, 'You need €' + (G.price - Math.floor(p.cash)).toLocaleString() + ' more in your pocket', 1);
        p.cash -= G.price; if (!p.gr[k]) p.gc[k] = 100; p.gr[k]++;
        this.out.send(p.id, { t: 'boughtg', k }); this.me(p);
        return;
      }
      case 'qs': { if (near(p.pos, POST, 7) && !busy) p.qStart = now; return; } // joined the post office queue
      case 'dole': {
        if (busy || !near(p.pos, POST, 7)) return;
        if (now < p.doleAt) return this.note(p, 'Your payment isn\'t due yet');
        if (p.cut) return this.out.send(p.id, { t: 'cut' });
        if (!p.qStart || now - p.qStart < QUEUE_MS) return; p.qStart = 0;
        // the inspector is watching who turns up flashing it
        let s = 0; const why = [];
        if (p.cash > 400) { s += Math.min(30, Math.round((p.cash - 400) / 60)); why.push('carrying a big roll of cash'); }
        if (p.veh === 6) { s += 45; why.push('pulling up in an RZ3'); } else if (p.veh === 3) { s += 18; why.push('pulling up on a Suk-Kon'); } else if (p.veh === 2) { s += 4; } else if (p.veh === 4 || p.veh === 5) { s += 5; why.push('driving to sign on'); }
        { const f = (p.up & 4) ? 0.5 : 1; if (p.stash > 20000) { s += Math.round(14 * f); why.push('word is you\'re loaded'); } else if (p.stash > 6000) s += Math.round(6 * f); }
        this.addSusp(p, s, why.length ? why.join(', ') : '');
        if (p.cut) return this.me(p);
        p.cash += DOLE; p.doleAt = now + WEEK_MS; p.stats.dole++; this.addRep(p, 3, 'signed on');
        this.out.send(p.id, { t: 'paid', amt: DOLE });
        this.me(p);
        return;
      }
      case 'iv': { // the inspector's interview
        if (busy || !p.cut || !near(p.pos, POST, 7)) return;
        if (now < p.ivNext) return this.note(p, 'The inspector won\'t see you again until tomorrow');
        if (!Array.isArray(m.q) || !Array.isArray(m.a) || m.q.length !== 3 || m.a.length !== 3) return;
        if (new Set(m.q).size !== 3) return;
        let sc = 0;
        for (let k = 0; k < 3; k++) { const q = QUESTIONS[m.q[k] | 0], a = q && q[1][m.a[k] | 0]; if (!a) return; sc += a[1]; }
        const pass = sc >= IV_PASS;
        if (pass) { p.cut = false; p.susp = 45; this.addRep(p, 15, 'talked your way past the inspector'); } else p.ivNext = now + DAY_MS;
        this.out.send(p.id, { t: 'ivr', pass: pass ? 1 : 0, sc });
        this.me(p);
        return;
      }
      case 'sell': {
        if (busy || !near(p.pos, SCRAP, 8)) return;
        if (p.kg <= 0) return this.note(p, 'You\'ve no copper to sell');
        const price = priceOn(this.day(now)), got = Math.round(p.kg * price);
        p.stats.kg += Math.round(p.kg); p.cash += got; this.addRep(p, Math.max(1, Math.round(p.kg / 3)), 'weighed in copper');
        this.out.send(p.id, { t: 'sold', kg: r2(p.kg), price, got }); p.kg = 0;
        this.me(p);
        return;
      }
      case 'buy': {
        const k = m.k | 0, V = VEH[k]; if (!V || busy || !near(p.pos, BIKE, 8)) return;
        if (p.own & V.bit) return;
        if (rankOf(p.rep) < VEH_RANK[k]) return this.note(p, 'The dealer won\'t sell to you yet — you need to be ' + RANKS[VEH_RANK[k]][1] + ' around the estate', 1);
        if (p.cash < V.price) return this.note(p, 'You need €' + (V.price - Math.floor(p.cash)).toLocaleString() + ' more in your pocket', 1);
        p.cash -= V.price; p.own |= V.bit;
        this.out.send(p.id, { t: 'bought', k });
        this.me(p);
        return;
      }
      case 'home': {
        const h = HOUSES[p.house]; if (!h || busy) return;
        if (m.on) {
          if (p.home || !near(p.pos, h.door, 4.5)) return;
          if ((p.kg > 2 || (p.hot && p.veh === p.hot)) && Math.random() < 0.35) this.addSusp(p, 5, 'the nosy neighbour saw what you brought home');
          p.home = true; p.homeT = now; p.veh = 0; p.seenIn = !!this.seenBy(p) && p.heat > 0;
          if (p.seenIn) this.note(p, '🚨 The Gardaí saw you go in! They\'re waiting outside…', 1);
        } else if (p.home) { p.home = false; p.pos = [h.door[0], h.door[1]]; }
        this.out.all({ t: 'home', id: p.id, on: p.home ? 1 : 0 });
        return;
      }
      case 'tracksuit': {
        // a fresh tracksuit: the description going round on the radio doesn't match any more
        if (!p.home || !p.heat || busy) return;
        if (p.changed) return this.note(p, 'You\'ve already changed once — they\'re onto that one too');
        p.changed = true; p.seenIn = false;
        this.setHeat(p, Math.max(0, p.heat - 2), 'changed');
        this.out.send(p.id, { t: 'changed', h: p.heat }); this.me(p);
        return;
      }
      case 'bet': {
        const h = m.h | 0, amt = STAKES.includes(m.amt) ? m.amt : 0;
        if (!RUNNERS[h] || !amt || busy || !near(p.pos, BOOKIES, 7) || now - (p.betT || 0) < 7000) return;
        if (p.cash < amt) return this.note(p, 'You need ' + amt + ' in your pocket for that bet', 1);
        p.betT = now; p.cash -= amt;
        // the bookies always wins in the end: each runner's chance is a bit worse than its price
        const w = RUNNERS.map((r) => 1 / r[1]), tot = w.reduce((a, b) => a + b, 0);
        let x = Math.random() * tot, win = 0; for (let i = 0; i < w.length; i++) { x -= w[i]; if (x <= 0) { win = i; break; } }
        const got = win === h ? amt * RUNNERS[h][1] : 0; p.cash += got; if (got) p.stats.won += got - amt;
        this.out.send(p.id, { t: 'race', h, win, amt, got }); this.me(p);
        return;
      }
      case 'scratch': {
        if (busy || !near(p.pos, BOOKIES, 7) || now - (p.scT || 0) < 700) return;
        if (p.cash < SCRATCH) return this.note(p, 'A scratch card is a fiver', 1);
        p.scT = now; p.cash -= SCRATCH;
        const r = Math.random(), got = r < 0.005 ? 1000 : r < 0.05 ? 100 : r < 0.15 ? 20 : r < 0.3 ? 5 : 0;
        p.cash += got; if (got) p.stats.won += got - SCRATCH;
        this.out.send(p.id, { t: 'scratched', got }); this.me(p);
        return;
      }
      case 'upg': {
        const k = m.k | 0, U = UPG[k]; if (!U || !p.home || (p.up & (1 << k))) return;
        if (p.cash < U[2]) return this.note(p, 'You need €' + (U[2] - Math.floor(p.cash)).toLocaleString() + ' more in your pocket', 1);
        p.cash -= U[2]; p.up |= 1 << k; if (UPG_REP[k]) this.addRep(p, UPG_REP[k], U[1]);
        this.out.send(p.id, { t: 'upgd', k }); this.me(p);
        return;
      }
      case 'shed': {
        if (!p.home || !(p.up & 1)) return;
        if (p.power <= 0) return this.note(p, 'The shed light\'s gone — top up the meter', 1);
        if (m.n > 0) { const n = Math.min(p.kg, SHED_KG - p.shed); p.kg = r2(p.kg - n); p.shed = r2(p.shed + n); }
        else { const n = Math.min(p.shed, carryOf(p.own) - p.kg); p.shed = r2(p.shed - n); p.kg = r2(p.kg + n); }
        this.me(p);
        return;
      }
      case 'topup': {
        if (!p.home || p.power >= MAX_POWER) return;
        if (p.cash < TOPUP) return this.note(p, 'You need a score for the meter', 1);
        p.cash -= TOPUP; p.power = Math.min(MAX_POWER, p.power + TOPUP_DAYS); this.me(p);
        return;
      }
      case 'glock': {
        if (busy || !near(p.pos, GLOCK_SPOT, 4.5)) return;
        if (m.a === 'gang') {
          const gi = p.gang ? this.hqIdx(p.gang) : -1, H = gi >= 0 ? this.hq[gi] : null;
          if (!H) return this.note(p, 'Koray Mc: "No gang, no gang discount."', 1);
          if (H.lead !== p.id) return this.note(p, 'Koray Mc: "I only deal with the boss for that one."', 1);
          if (H.gun) return this.note(p, 'Koray Mc: "Your lot are already tooled up."', 1);
          if (H.cash < GLOCK_GANG) return this.note(p, 'Koray Mc: "The gang stash needs €' + GLOCK_GANG.toLocaleString() + '."', 1);
          H.cash -= GLOCK_GANG; H.gun = 1;
          this.out.all({ t: 'chat', id: 0, n: '🔫', m: '[' + H.own + '] have gone and got themselves glocks' });
          this.hqSync(gi);
        } else {
          if (p.gun) return this.note(p, 'Koray Mc: "You already have one. Greedy."', 1);
          if (p.cash < GLOCK_SOLO) return this.note(p, 'Koray Mc: "That\'s €' + GLOCK_SOLO.toLocaleString() + ' on you. Come back."', 1);
          p.cash -= GLOCK_SOLO; p.gun = 1;
        }
        this.out.send(p.id, { t: 'glocked', a: m.a === 'gang' ? 'gang' : 'solo' }); this.me(p);
        return;
      }
      case 'buyp': {
        const k = m.k | 0, P = PRODUCTS[k]; if (!P || busy) return;
        const at = P.plug === 'vape' ? VAPE_BACK : SUPPLIER; if (!near(p.pos, at, 5.5)) return;
        if (rankOf(p.rep) < P.rank) return this.note(p, (P.plug === 'vape' ? 'Behind the counter: "Who are you?"' : 'Woga doesn\'t know you') + '. Come back when you\'re a ' + RANKS[P.rank][1], 1);
        const room = Math.min(P.cap - p.pd[k], MAX_PK - p.pk); if (room < 1) return this.note(p, 'You can\'t carry any more ' + P.n.toLowerCase(), 1);
        const n = Math.max(1, Math.min(room, m.n | 0)); if (p.cash < n * P.cost) return this.note(p, 'That\'s €' + n * P.cost + ' for ' + n, 1);
        p.cash -= n * P.cost; p.pd[k] += n; p.pk += n; this.out.send(p.id, { t: 'gotpk', n, k }); this.me(p);
        return;
      }
      case 'deal': {
        const b = p.buyer; if (!b || busy || !DEAL_SPOTS[b.i] || !near(p.pos, DEAL_SPOTS[b.i], 4)) return; const P = PRODUCTS[b.k]; if (!P || p.pd[b.k] < 1) return;
        p.buyer = null; p.pd[b.k]--; p.pk--;
        if (b.u) { this.setHeat(p, Math.max(2, p.heat + 1), 'That was an undercover Garda!'); this.out.send(p.id, { t: 'dealt', u: 1 }); }
        else {
          let got = Math.round(rnd(P.sell[0], P.sell[1])), tax = 0; const T = this.turf[b.i], o = T ? T.own : '';
          if (o && o === p.gang) got = Math.round(got * 1.25); else if (o && !this.friendly(o, p.gang)) { const oi = this.hqIdx(o); if (oi >= 0 && this.hq[oi].gun) { tax = Math.round(got * PROTECT_CUT); got = Math.round(got * 0.6); this.hq[oi].cash = Math.min(250000, this.hq[oi].cash + tax); } else got = Math.round(got * 0.8); }
          if (this.armed(p)) got = Math.round(got * GLOCK_DEAL);
          got = Math.round(got * (1 + STYLE_DEAL * styleOf(p.fw)) * (1 + 0.06 * rankOf(p.rep)));
          p.cash += got; p.stats.deals++; this.addRep(p, P.rep, 'shifted ' + P.n.toLowerCase()); this.out.send(p.id, { t: 'dealt', got, tax, k: b.k });
          if (b.i >= CORNERS.length && Math.random() < P.risk) this.setHeat(p, Math.max(P.heat, p.heat), 'Someone saw the handover on ' + DEAL_NAMES[b.i] + '!', 1);
        }
        this.me(p);
        return;
      }
      case 'skbet': {
        const k = this.sk, h = m.h | 0, amt = STAKES.includes(m.amt) ? m.amt : 0;
        if (k.ph !== 'bet' || !RUNNERS[h] || !amt || busy || !near(p.pos, SULKY.at, 8)) return;
        if (k.bets.some((b) => b.id === p.id)) return this.note(p, 'You\'ve already got a bet on this race');
        if (p.cash < amt) return this.note(p, 'You need ' + amt + ' in your pocket for that bet', 1);
        p.cash -= amt; k.bets.push({ id: p.id, h, amt }); this.out.send(p.id, { t: 'skok', h, amt }); this.me(p);
        return;
      }
      case 'plea': {
        if (!p.court) return; p.court = false;
        const c = m.c | 0; let msg, bad = 0;
        if (c === 0) { const f = Math.min(Math.floor(p.cash), 100); p.cash -= f; msg = f >= 100 ? 'Guilty. The judge fines you €100 and tells you to cop on.' : 'Guilty, and you couldn\'t pay. A bit of a mark against your name.'; if (f < 100) this.addRep(p, -10); }
        else if (c === 1) { if (Math.random() < 0.5) { msg = 'The judge buys it. Case dismissed — the other lad is raging.'; this.addRep(p, 4, 'walked'); } else { const f = Math.min(Math.floor(p.cash), 300); p.cash -= f; this.addRep(p, -15); msg = 'The judge did not buy it. €' + f + ' fine and a lecture.'; bad = 1; } }
        else { if (p.cash >= 250) { p.cash -= 250; msg = 'Your solicitor talks it out. Dismissed. That cost you €250.'; this.addRep(p, 2); } else { msg = 'You can\'t afford a solicitor — the duty one is useless. Guilty. €100 fine.'; p.cash = Math.max(0, p.cash - 100); bad = 1; } }
        this.out.send(p.id, { t: 'verdict', m: msg, bad }); this.me(p); return;
      }
      case 'js': {
        const J = JOBS[m.i | 0]; if (!J || busy || p.home || p.veh || p.heat || !near(p.pos, J, 4)) return;
        p.job = { i: m.i | 0, t: now }; return;
      }
      case 'jx': p.job = null; return;
      case 'job': {
        const i = m.i | 0, J = JOBS[i], j = p.job; p.job = null;
        if (!J || busy || !j || j.i !== i || now - j.t < J[4] * 0.8 || !near(p.pos, J, 5) || p.heat) return;
        if (now < (p.jobCool || 0)) return this.note(p, 'You\'ve done enough for now — come back in a bit');
        p.jobCool = now + JOB_COOL; p.cash += J[5]; p.stats.jobs = (p.stats.jobs | 0) + 1;
        p.susp = Math.max(0, p.susp - 3); this.addRep(p, 1, 'did an honest shift');
        this.out.send(p.id, { t: 'jobbed', got: J[5] }); this.me(p);
        return;
      }
      case 'goal': {
        const i = m.i | 0, g = GOALS[i];
        if (!g || (p.goals >> i & 1) || !g[1](p)) return;
        p.goals |= 1 << i; p.cash += g[2]; if (g[3]) this.addRep(p, g[3], 'diary goal');
        this.out.send(p.id, { t: 'goaled', i, cash: g[2], rep: g[3] }); this.me(p);
        return;
      }
      case 'parka': {
        if (!p.parka) return;
        p.pw = m.on ? 1 : 0; this.out.all({ t: 'parka', id: p.id, on: p.pw }); this.me(p);
        return;
      }
      case 'tgs': { // start spraying
        const i = m.i | 0, sp = TAG_SPOTS[i]; if (!sp || busy || p.veh || !p.gang || !near(p.pos, [sp[0] + sp[2] * 1.4, sp[1] + sp[3] * 1.4], 3.2)) return;
        if (this.tags[i] === p.gang) return this.note(p, 'That\'s already your tag', 1);
        if (now < (p.tagT || 0)) return this.note(p, 'Hold your horses — the paint\'s still wet', 1);
        p.tagS = { i, t: now }; return;
      }
      case 'tgx': p.tagS = null; return;
      case 'tag': {
        const i = m.i | 0, sp = TAG_SPOTS[i], S = p.tagS; p.tagS = null;
        if (!sp || busy || !S || S.i !== i || !p.gang || !near(p.pos, [sp[0] + sp[2] * 1.4, sp[1] + sp[3] * 1.4], 3.6)) return;
        if (now - S.t < TAG_MS * (this.grank(p) === 0 ? RUNNER_SPRAY : 1) - 300) return;
        if (this.tags[i] === p.gang) return;
        const old = this.tags[i]; if (old && this.friendly(old, p.gang)) return this.note(p, 'That\'s ' + (old === p.gang ? 'yours' : 'an ally\'s tag') + ' — leave it', 1);
        this.tags[i] = p.gang; p.tagT = now + TAG_COOL; this.out.all({ t: 'tags', s: this.tagList() });
        this.addRep(p, old ? TAG_OVER_REP : TAG_REP, old ? 'sprayed over [' + old + ']' : 'tagged a wall'); if (old && old !== p.gang) this.relAdd(old, p.gang, -4);
        const ci = i < CORNERS.length ? i : CORNERS.findIndex((c) => near(c, sp, TURF_R + 8));
        if (ci >= 0) { const T = this.turf[ci]; if (T.own !== p.gang && !this.friendly(T.own, p.gang) && ((T.atk || {})[p.gang] || 0) > now) { T.prog[p.gang] = (T.prog[p.gang] || 0) + TAG_PUSH; this.turfCheck(ci, now); } }
        if (old) { const oi = this.hqIdx(old); if (oi >= 0) for (const q of this.hqMembers(oi)) this.note(q, '🎨 [' + p.gang + '] sprayed over your tag at ' + sp[4], 1); }
        if (Math.random() < 0.25 || this.seenBy(p)) this.setHeat(p, Math.max(1, p.heat), 'Someone saw you spraying graffiti!', 1);
        this.out.send(p.id, { t: 'tagok', i, over: old ? 1 : 0 }); this.me(p); return;
      }
      case 'gdip': { // alliances, beefs, ranks (the boss only)
        const gi = p.gang ? this.hqIdx(p.gang) : -1; if (gi < 0) return; const h = this.hq[gi]; if (h.lead !== p.id) return this.note(p, 'That\'s the boss\'s call', 1);
        const g = cleanTag(m.g), oi = g ? this.hqIdx(g) : -1;
        if (m.a === 'rank') { const q = this.players.get(m.id | 0); if (!q || q.gang !== p.gang || q === p) return; const k = q.name.toLowerCase(); const dn = Object.values(h.rk).filter(Boolean).length;
          if (m.r) { if (dn >= GRANK_MAX_DRILL && !h.rk[k]) return this.note(p, 'Only ' + GRANK_MAX_DRILL + ' drillers per gang', 1); h.rk[k] = 1; } else delete h.rk[k];
          this.out.all({ t: 'chat', id: 0, n: '🏴', m: q.name + ' is ' + (m.r ? 'a driller' : 'a runner') + ' in [' + h.own + '] now' }); this.hqSync(gi); return; }
        if (oi < 0 || g === p.gang) return this.note(p, 'No gang called that', 1);
        const O = this.hq[oi], key = [p.gang, g].sort().join('|');
        if (m.a === 'ally') {
          if ((this.allies[key] || 0) > now) return;
          if ((this.feuds && this.feuds[key] || 0) > now) return this.note(p, 'You\'re at war with them — no deals till it cools off', 1);
          if (this.rel(g, p.gang) <= REL_HOSTILE || this.rel(p.gang, g) <= REL_HOSTILE) return this.note(p, 'There\'s too much bad blood — make peace first', 1);
          if (O.areq[p.gang] > now) return this.note(p, 'You already asked them', 1);
          if (h.areq[g] > now) { this.allies[key] = now + ALLY_MS; this.relAdd(g, p.gang, 15); this.relAdd(p.gang, g, 15); delete h.areq[g]; this.out.all({ t: 'chat', id: 0, n: '🤝', m: '[' + p.gang + '] and [' + g + '] are allies for the next hour' }); this.hqSync(gi); this.hqSync(oi); return; }
          O.areq[p.gang] = now + ALLY_ASK_MS; for (const q of this.hqMembers(oi)) this.note(q, '🤝 [' + p.gang + '] want an alliance — the boss can say yes', 0); this.hqSync(oi); this.note(p, 'Asked [' + g + '] — they have 3 minutes to say yes', 0); return;
        }
        if (m.a === 'break') { if (!(this.allies[key] > now)) return; delete this.allies[key]; this.out.all({ t: 'chat', id: 0, n: '💔', m: '[' + p.gang + '] ended their alliance with [' + g + ']' }); this.hqSync(gi); this.hqSync(oi); return; }
        if (m.a === 'peace') { // the bosses sit down: €300 from the stash buys the heat down and ends a feud
          if (h.lead !== p.id) return this.note(p, 'Only the boss can negotiate', 1);
          const bad = this.rel(g, p.gang) < 0 || this.rel(p.gang, g) < 0 || (this.feuds && this.feuds[key] > now); if (!bad) return this.note(p, 'No bad blood to sort out', 1);
          if (h.cash < PEACE_COST) return this.note(p, 'The stash needs €' + PEACE_COST + ' to smooth this over', 1);
          h.cash -= PEACE_COST; this.relAdd(g, p.gang, 25); this.relAdd(p.gang, g, 25); if (this.feuds && this.feuds[key] > now) { delete this.feuds[key]; this.out.all({ t: 'feud', a: p.gang, b: g, ms: 0 }); }
          this.out.all({ t: 'chat', id: 0, n: '🕊️', m: '[' + p.gang + '] and [' + g + '] sat down and sorted it out' }); this.hqSync(gi); this.hqSync(oi); return;
        }
        if (m.a === 'beef') {
          if (now < h.beefT) return this.note(p, 'You\'ve only just started a beef — wait a few minutes', 1);
          if (this.allies[key] > now) delete this.allies[key];
          h.beefT = now + BEEF_COOL; this.feuds = this.feuds || {}; this.feuds[key] = now + FEUD_MS;
          this.out.all({ t: 'chat', id: 0, n: '⚔️', m: '[' + p.gang + '] have started a beef with [' + g + '] — 10 minutes' }); this.out.all({ t: 'feud', a: p.gang, b: g, ms: FEUD_MS }); this.hqSync(gi); this.hqSync(oi); return;
        }
        return;
      }
      case 'cbuy': {
        const it = CLOTHES[m.id | 0]; if (!it || busy || !near(p.pos, shopById('clothes').at, 6)) return;
        if (p.fo >> it.id & 1) return this.note(p, 'You\'ve already got that', 1);
        if (rankOf(p.rep) < it.r) return this.note(p, 'Trackie Palace: "Not for you yet. Come back when you\'re a ' + RANKS[it.r][1] + '"', 1);
        if (p.cash < it.p) return this.note(p, 'That\'s €' + it.p, 1);
        p.cash -= it.p; p.fo |= 1 << it.id; p.fw[it.s] = it.id; this.out.all({ t: 'fit', id: p.id, w: p.fw }); this.out.send(p.id, { t: 'cbought', id: it.id }); this.me(p); return;
      }
      case 'cwear': {
        const sl = m.s | 0, id = m.id | 0; if (sl < 0 || sl > 2) return;
        if (id >= 0) { const it = CLOTHES[id]; if (!it || it.s !== sl || !(p.fo >> id & 1)) return; p.fw[sl] = id; } else p.fw[sl] = -1;
        this.out.all({ t: 'fit', id: p.id, w: p.fw }); this.me(p); return;
      }
      case 'pbuy': {
        const t = m.k | 0, D = PROPS[t]; if (!D || busy || !near(p.pos, shopById('agent').at, 6)) return;
        if (t <= p.prop) return this.note(p, 'You\'ve got better than that already', 1);
        if (rankOf(p.rep) < D.r) return this.note(p, 'Key Properties: "Mortgage? On your name? Come back when you\'re a ' + RANKS[D.r][1] + '"', 1);
        const back = p.prop ? Math.round(PROPS[p.prop].p * PROP_REFUND) : 0; if (p.cash + back < D.p) return this.note(p, 'That\'s €' + D.p + (back ? ' (you get €' + back + ' for the old one)' : ''), 1);
        p.cash += back - D.p; p.prop = t; this.out.send(p.id, { t: 'pbought', n: D.n }); this.me(p); return;
      }
      case 'pup': {
        const u = m.u | 0, U = PUPS[u], D = PROPS[p.prop]; if (!U || !D || busy || !near(p.pos, D.door, 4)) return;
        if (p.pup >> u & 1) return; if (p.cash < U.p) return this.note(p, 'That\'s €' + U.p, 1);
        p.cash -= U.p; p.pup |= 1 << u; this.me(p); return;
      }
      case 'pv': { // the safe
        const D = PROPS[p.prop]; if (!D || busy || !near(p.pos, D.door, 4)) return; const cap = D.safe * (p.pup & 2 ? 3 : 1), n = Math.max(0, Math.floor(m.n) || 0);
        if (m.a === 'in') { const x = Math.min(n, Math.floor(p.cash), cap - Math.floor(p.vault)); if (x < 1) return this.note(p, x < 1 && cap - p.vault < 1 ? 'The safe\'s full' : 'Nothing to put in', 1); p.cash -= x; p.vault += x; }
        else { const x = Math.min(n, Math.floor(p.vault)); if (x < 1) return; p.vault -= x; p.cash += x; }
        this.me(p); return;
      }
      case 'enter': {
        const i = m.i | 0, H = HQS[i], h = this.hq[i]; if (!H || !h || !h.own || busy || p.home || p.inn >= 0 || !near(p.pos, H.at, 5.5)) return; if (p.veh) return this.note(p, 'Hop off the bike first', 1);
        if (!(p.gang === h.own || this.friendly(p.gang, h.own) || h.open)) return this.note(p, 'The door\'s locked — [' + h.own + '] aren\'t letting anyone in', 1);
        if (p.heat) return this.note(p, 'You can\'t bring the Gards to their door', 1);
        const r = HQ_ROOMS[i]; p.inn = i; p.home = true; p.pos = [r.spawn[0], r.spawn[1]]; p.sit = -1; p.stun = 0;
        this.out.send(p.id, { t: 'entered', i, pos: p.pos }); this.out.all({ t: 'chat', id: 0, n: '🚪', m: this.dn(p) + ' went into ' + H.n, room: i }); return;
      }
      case 'exit': { if (p.inn < 0) return; this.ejectInn(p); return; }
      case 'sit': { // sit on a couch: m.s is the seat index in the room
        if (p.inn < 0) return; const r = HQ_ROOMS[p.inn], st = r.seats[m.s | 0]; if (!st) { p.sit = -1; return; }
        if (m.s < 0) { p.sit = -1; return; }
        if (!near(p.pos, st, 2.6)) return; for (const q of this.players.values()) if (q !== p && q.inn === p.inn && q.sit === (m.s | 0)) return this.note(p, 'Somebody\'s sitting there', 1);
        p.sit = m.s | 0; p.pos = [st[0], st[1]]; this.out.send(p.id, { t: 'sitok', s: p.sit, pos: p.pos, yaw: st[2] }); return;
      }
      case 'standup': p.sit = -1; return;
      case 'smoke': {
        const S = SMOKES[m.k | 0]; if (!S || busy) return; if (p.pd[S[2]] < 1) return this.note(p, 'You\'ve none of those on you', 1);
        p.pd[S[2]]--; p.pk--;
        if (p.inn >= 0) p.susp = Math.max(0, p.susp - (S[2] === 2 ? 5 : S[2] === 0 ? 3 : 1));
        else { // out in the open: the Gardaí do not love it
          const g = this.seenBy(p), crowd = crowdAt(p.pos[0], p.pos[1]), loud = S[2] === 0 ? 1 : S[2] === 2 ? 0.6 : 0.4;
          if (g) { if (!g.tgt) { g.tgt = p.id; g.st = 1; } this.setHeat(p, Math.max(1, p.heat), 'A Garda smelled the ' + S[0].toLowerCase() + '!', 1); }
          else if (Math.random() < (0.08 + crowd * 0.3) * loud) this.setHeat(p, Math.max(1, p.heat), 'Someone rang the Gardaí about the smell!', 1);
          else this.addSusp(p, Math.round(12 + 14 * loud), 'using in the open');
        }
        this.out.all({ t: 'use', id: p.id, k: 's' + (m.k | 0), x: r2(p.pos[0]), z: r2(p.pos[1]) }); this.out.send(p.id, { t: 'usedok', k: 's' + (m.k | 0) }); this.me(p); return;
      }
      case 'drink': {
        const D = DRINKS[m.k | 0], pub = near(p.pos, shopById('pub').at, 6); if (!D || busy) return;
        this.soberUp(p, now); if (p.drunk >= 7) return this.note(p, 'Barman: "You\'re cut off, lad. Go home."', 1);
        const cost = D[2] - (p.inn >= 0 && p.gang ? 0 : 0); if (p.cash < cost) return this.note(p, 'That\'s €' + cost, 1);
        p.cash -= cost; p.drunk = Math.min(DRUNK_MAX, p.drunk + D[3]); p.drunkT = now;
        if (p.inn < 0 && !pub) { // drinking in public: a fine waiting to happen
          const g = this.seenBy(p);
          if (g && p.drunk >= 3) { if (!g.tgt) { g.tgt = p.id; g.st = 1; } this.setHeat(p, Math.max(1, p.heat), 'A Garda caught you drunk in public!', 1); }
          else this.addSusp(p, 3 + Math.round(p.drunk), 'drinking in the street');
        }
        this.out.all({ t: 'use', id: p.id, k: 'd' + (m.k | 0), x: r2(p.pos[0]), z: r2(p.pos[1]) }); this.out.send(p.id, { t: 'drunk', v: r2(p.drunk), k: m.k | 0 }); this.me(p); return;
      }
      case 'drec': { // record a track
        const sh = shopById('booth'); if (busy || !near(p.pos, sh.at, 5)) return;
        const title = String(m.title || '').replace(/[^\p{L}\p{N} '!?.\-&]/gu, '').trim().slice(0, 22), bt = BEATS[m.beat | 0];
        if (!title || !bt) return this.note(p, 'Give the track a name', 1);
        if (now < p.recT) return this.note(p, 'The booth\'s booked — give it a minute', 1);
        if (this.tracks.filter((t) => t.by === p.name).length >= TRACK_MAX) return this.note(p, 'Three tracks is plenty — bin one first', 1);
        const fee = Math.round(STUDIO_FEE * (p.pup & 4 ? 0.7 : 1)); if (p.cash < fee) return this.note(p, 'The booth costs €' + fee, 1);
        const cap = 55 + 8 * rankOf(p.rep) + 2 * styleOf(p.fw) + (p.pup & 4 ? 6 : 0), q = Math.max(5, Math.min(cap, Math.min(100, Math.round(Number(m.q) || 0))));
        p.cash -= fee; p.recT = now + STUDIO_COOL; const t = { id: this.trackN++, title, by: p.name, beat: m.beat | 0, q, votes: new Set(), vb: 0, vid: 0, vidT: 0 };
        this.tracks.push(t); this.addRep(p, 2 + Math.floor(q / 25), 'dropped a track');
        this.out.send(p.id, { t: 'drecok', id: t.id, q, title }); this.out.all({ t: 'chart', l: this.trackList(null) });
        const f = { i: this.feedN++, n: '🎤 ' + this.dn(p), m: 'dropped "' + title + '" — ' + bt[0] + ' beat', by: new Set(), at: now }; this.feed.push(f); if (this.feed.length > 30) this.feed.shift(); this.out.all({ t: 'feed', add: [f.i, f.n, f.m, 0, f.at] });
        this.me(p); return;
      }
      case 'dvote': {
        const t = this.tracks.find((x) => x.id === (m.id | 0)); if (!t) return; const k = p.name.toLowerCase();
        if (t.by === p.name) return this.note(p, 'You can\'t vote for your own track', 1); if (t.votes.has(k)) return this.note(p, 'You\'ve voted for that already', 1);
        t.votes.add(k); const o = [...this.players.values()].find((q) => q.ready && q.name === t.by); if (o) { o.cash += VOTE_ROYALTY; this.addRep(o, 1, 'got a vote'); this.me(o); }
        this.addRep(p, 0.5); this.out.all({ t: 'chart', l: this.trackList(null) }); this.out.send(p.id, { t: 'chart', l: this.trackList(p) }); return;
      }
      case 'dchart': this.out.send(p.id, { t: 'chart', l: this.trackList(p) }); return;
      case 'dbin': { const i = this.tracks.findIndex((x) => x.id === (m.id | 0) && x.by === p.name); if (i < 0) return; this.tracks.splice(i, 1); this.out.all({ t: 'chart', l: this.trackList(null) }); this.out.send(p.id, { t: 'chart', l: this.trackList(p) }); return; }
      case 'vs': { // start filming a video
        const t = this.tracks.find((x) => x.id === (m.id | 0) && x.by === p.name); if (!t || busy || p.veh || p.heat) return this.note(p, p.heat ? 'Not with the Gards on you' : 'You need one of your own tracks', 1);
        if (now < t.vidT) return this.note(p, 'You only just filmed that one', 1);
        p.vid = { id: t.id, at: [p.pos[0], p.pos[1]], t: now }; this.out.send(p.id, { t: 'vsok', ms: VIDEO_MS }); return;
      }
      case 'vx': p.vid = null; return;
      case 'video': {
        const V = p.vid; p.vid = null; if (!V || busy || p.heat) return; const t = this.tracks.find((x) => x.id === V.id); if (!t) return;
        if (now - V.t < VIDEO_MS - 500 || !near(p.pos, V.at, VIDEO_REACH)) return this.note(p, 'You wandered off — the shot\'s ruined', 1);
        const crew = [...this.players.values()].filter((q) => q !== p && q.ready && !q.home && q.gang && q.gang === p.gang && near(q.pos, V.at, VIDEO_REACH)).length;
        const far = Math.hypot(V.at[0] - shopById('booth').at[0], V.at[1] - shopById('booth').at[1]) > 60 ? 2 : 0, bonus = 4 + crew * 3 + far + styleOf(p.fw) / 2;
        t.vb += bonus; t.vidT = now + VIDEO_COOL; t.vid = 1; this.addRep(p, 3 + crew, 'filmed a music video');
        const place = DEAL_NAMES.map((n, i) => [n, DEAL_SPOTS[i]]).concat(TOWN_POI.map((x) => [x[1], [x[2], x[3]]])).sort((a, b) => Math.hypot(a[1][0] - V.at[0], a[1][1] - V.at[1]) - Math.hypot(b[1][0] - V.at[0], b[1][1] - V.at[1]))[0][0];
        this.out.send(p.id, { t: 'videook', crew, bonus: Math.round(bonus), title: t.title, place }); this.out.all({ t: 'chart', l: this.trackList(null) });
        const f = { i: this.feedN++, n: '🎬 ' + this.dn(p), m: 'dropped the video for "' + t.title + '" shot at ' + place + (crew ? ' with ' + crew + ' of the gang' : ''), by: new Set(), at: now }; this.feed.push(f); if (this.feed.length > 30) this.feed.shift(); this.out.all({ t: 'feed', add: [f.i, f.n, f.m, 0, f.at] });
        this.me(p); return;
      }
      case 'snapfx': { if (now - (p.snapT || 0) < 3000) return; p.snapT = now; this.out.all({ t: 'snapfx', id: p.id, x: r2(p.pos[0]), z: r2(p.pos[1]) }); this.snapRep(p, m.mate | 0, now); return; }
      case 'snaps': {
        const l = Array.isArray(m.l) ? m.l.slice(-SNAP_MAX) : []; p.snaps = l.filter((x) => x && typeof x.img === 'string' && x.img.length < SNAP_LEN && /^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(x.img)).map((x) => ({ img: x.img, cap: String(x.cap || '').slice(0, 60), w: String(x.w || '').slice(0, 20), at: Number(x.at) || now })); return;
      }
      case 'prof': {
        const q = this.players.get(m.id | 0); if (!q || !q.ready) return;
        this.out.send(p.id, { t: 'prof', id: q.id, name: this.dn(q), rank: rankOf(q.rep), rep: Math.floor(q.rep), gang: q.gang, style: styleOf(q.fw), prop: q.prop, fw: q.fw, tracks: this.tracks.filter((x) => x.by === q.name).map((x) => [x.id, x.title, x.beat, x.q, x.votes.size, x.vid]), snaps: q.snaps });
        return;
      }
      case 'glb': this.out.send(p.id, { t: 'glb', l: this.gangBoard() }); return;
      case 'gang': { if (!m.tag && p.gang) this.hqOut(p, 'You left your gang'); else if (m.tag) this.note(p, 'Claim a hideout to start a gang', 1); return; }
      case 'hq': { if (!busy) this.hqMsg(p, m, now); return; }
      case 'turf': { if (!busy) this.turfMsg(p, m); return; }
      case 'stickup': {
        const q = this.players.get(m.id | 0);
        if (!q || q === p || !q.ready || busy || p.home || q.home || q.cells > now || q.fight || p.veh >= 3 || nearHQ(p.pos, 8) || !this.armed(p)) return;
        if (!near(p.pos, q.pos, STICK_RANGE)) return;
        if (this.friendly(p.gang, q.gang)) return this.note(p, p.gang === q.gang ? 'That\'s one of your own' : 'That\'s one of your allies', 1);
        if (now < (p.wounded || 0)) return this.note(p, 'You\'re in no state — give it a minute', 1);
        if (now < (p.stickT || 0)) return this.note(p, 'Give it a minute — word travels', 1);
        const feud = !!(p.gang && q.gang && this.feuds && (this.feuds[[p.gang, q.gang].sort().join('|')] || 0) > now);
        if (!feud && now < q.mugImm) return this.note(p, q.name + ' was only just robbed — nothing left worth taking', 1);
        const got = Math.min(STICK_MAX, Math.floor(q.cash * STICK_PCT * (this.grank(p) === 1 ? GRANK_STICK : 1)));
        if (got < 5) return this.note(p, q.name + ' has nothing on them', 1);
        p.stickT = now + STICK_COOL; p.mugT = now; q.mugImm = now + MUG_IMMUNE; q.cash -= got; p.cash += got;
        this.addRep(p, feud ? 8 : 4, 'stuck up ' + q.name);
        q.shootAt = { id: p.id, until: now + SHOOT_WINDOW, kind: 'back', amt: got };
        this.bang(p, 1); this.out.send(q.id, { t: 'mugged', by: this.dn(p), n: got, id: p.id, gun: 1, shoot: this.armed(q) ? 1 : 0, ms: SHOOT_WINDOW });
        this.out.send(p.id, { t: 'mugok', who: q.name, n: got, gun: 1 });
        if (Math.random() < 0.7 || this.seenBy(p)) this.setHeat(p, Math.max(3, p.heat), 'Someone saw you wave a glock at ' + q.name + '!', 3);
        this.me(p); this.me(q);
        return;
      }
      case 'shoot': {
        const sa = p.shootAt;
        if (!sa || busy || now > sa.until || !this.armed(p)) return;
        if (now - (p.shotT || 0) < SHOOT_COOL) return this.note(p, 'Easy — reload first', 1);
        const q = this.players.get(sa.id); p.shootAt = null;
        if (!q || !q.ready || q.home || q.fight || q.cells > now || !near(p.pos, q.pos, SHOOT_RANGE)) return this.note(p, 'They\'re long gone', 1);
        if (typeof m.y === 'number') { const dx = q.pos[0] - p.pos[0], dz = q.pos[1] - p.pos[1]; let d = Math.atan2(dx, dz) - m.y; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) > AIM_ARC && Math.hypot(dx, dz) > 2.5) { p.shootAt = sa; p.shotT = now - SHOOT_COOL + 1500; this.bang(p, 0); this.out.send(p.id, { t: 'shotmiss' }); return; } }
        this.bang(p, 1);
        p.shotT = now; q.wounded = now + WOUND_MS; q.stun = now + 2500; q.veh = 0;
        let n = 0;
        if (sa.kind === 'back') {
          n = Math.min(Math.floor(q.cash), sa.amt + 150); q.cash -= n; p.cash += n;
          this.addRep(p, 5, 'shot back at ' + q.name); this.addRep(q, -6, 'got shot at');
          this.out.all({ t: 'chat', id: 0, n: '🔫', m: this.dn(p) + ' shot back at ' + this.dn(q) + ' and took their money back' });
        } else {
          n = Math.round((sa.d || 8) * 1.5);
          this.addRep(p, n, 'shot ' + q.name + ' on camera'); this.addRep(q, -n, 'got shot on camera');
          const f2 = { i: this.feedN++, n: '🎥 Footage', m: this.dn(p) + ' lost the knock then pulled a glock on ' + this.dn(q) + ' — it\'s all on camera', by: new Set(), at: now };
          this.feed.push(f2); if (this.feed.length > 30) this.feed.shift(); this.out.all({ t: 'feed', add: [f2.i, f2.n, f2.m, 0, f2.at] });
        }
        this.setHeat(p, Math.max(4, p.heat), 'Shots fired!');
        this.out.send(q.id, { t: 'shot', by: this.dn(p) });
        this.out.send(p.id, { t: 'shotok', kind: sa.kind, n, who: q.name });
        this.me(p); this.me(q);
        return;
      }
      case 'press': {
        const i = m.i | 0, H = this.hq[i], D = HQS[i];
        if (!D || !H || !H.own || busy || p.veh || !this.armed(p) || !near(p.pos, D.at, 6)) return;
        if (this.friendly(H.own, p.gang)) return this.note(p, 'That\'s your own lot', 1);
        if (now < (p.wounded || 0)) return this.note(p, 'You\'re in no state — give it a minute', 1);
        if (now < (H.pressT || 0)) return this.note(p, '[' + H.own + '] have only just been leaned on', 1);
        const hard = !!H.gun;
        let take = Math.min(PRESS_MAX, Math.floor(H.cash * PRESS_PCT)); if (hard) take = Math.floor(take / 2);
        if (take < 20) return this.note(p, 'There\'s nothing in their stash worth the bother', 1);
        H.pressT = now + PRESS_COOL; H.cash -= take; p.cash += take; this.bang(p, 1);
        this.addRep(p, 6, 'leaned on [' + H.own + ']');
        this.out.all({ t: 'chat', id: 0, n: '🔫', m: this.dn(p) + ' turned up at ' + D.n + ' and leaned on [' + H.own + '] — ' + '€' + take + ' from their stash' });
        for (const q of this.hqMembers(i)) this.note(q, '🔫 ' + this.dn(p) + ' is at the door with a glock — they took €' + take + ' from the stash', 1);
        if (hard || Math.random() < 0.6 || this.seenBy(p)) this.setHeat(p, Math.max(hard ? 4 : 3, p.heat), 'Someone rang the Gards about a gunman at ' + D.n + '!');
        this.out.send(p.id, { t: 'pressok', n: take, g: H.own });
        this.hqSync(i); this.me(p);
        return;
      }
      case 'uni': { // the boss picks what the dealers wear
        const hi = this.hqIdx(p.gang); if (busy || hi < 0) return;
        if (this.hq[hi].lead && this.hq[hi].lead !== p.id) return this.note(p, 'Only your gang\'s boss picks the uniforms', 1);
        if (now - (p.uniT || 0) < 1500) return; p.uniT = now;
        const old = this.guni[p.gang] || { t: 'scum', c1: '', c2: '' }, hex = (c, d) => (typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c) ? c.toLowerCase() : c === '' ? '' : d);
        const u = { t: UNIFORMS[m.u] ? m.u : old.t, c1: m.c1 === undefined ? old.c1 : hex(m.c1, old.c1), c2: m.c2 === undefined ? old.c2 : hex(m.c2, old.c2) };
        this.guni[p.gang] = u; this.out.all({ t: 'guni', g: p.gang, u }); this.note(p, '👔 Dealers now wear: ' + UNIFORMS[u.t].n + ' — ' + UNI_NOTES[u.t], 1); return;
      }
      case 'impound': {
        const k = m.k | 0; if (!VEH[k] || busy || p.home || p.veh || !near(p.pos, IMPOUND_AT, 6) || !((p.imp | 0) & VEH[k].bit)) return;
        const fee = impFee(k, (p.impH || {})[k] || 0); if (p.cash < fee) return this.note(p, 'You need €' + fee + ' to get the ' + VEH[k].name + ' out', 1);
        p.cash -= fee; p.imp &= ~VEH[k].bit; this.note(p, '🔑 ' + VEH[k].name + ' released — €' + fee, 1); this.me(p); return;
      }
      case 'gshoot': { // an armed player shoots a Garda on foot: it takes a few shots, and the whole force comes for you
        const g = this.gardai.find((x) => x.id === (m.id | 0)); if (!g || !this.armed(p) || busy || p.home || p.inn >= 0) return;
        if (now - (p.gsT || 0) < GARDA_SHOT_COOL) return; if (g.kind !== 0 || Math.hypot(g.x - p.pos[0], g.z - p.pos[1]) > GARDA_SHOT_RANGE) return;
        p.gsT = now; g.hp -= 1; this.bang(p, 1);
        if (!g.tgt) { g.tgt = p.id; g.st = 1; }
        if (g.hp <= 0) { this.gardai = this.gardai.filter((x) => x !== g); this.out.all({ t: 'chat', id: 0, n: '🚨', m: 'GARDA DOWN! ' + this.dn(p) + ' shot a Garda — every unit is coming' }); this.setHeat(p, 5, 'You killed a Garda!'); this.addRep(p, -30); }
        else this.setHeat(p, Math.max(4, p.heat), 'Shots fired at the Gardaí!');
        this.me(p); return;
      }
      case 'mug': {
        const q = this.players.get(m.id | 0);
        if (!q || q === p || !q.ready || busy || p.home || q.home || q.cells > now || p.veh >= 3 || nearHQ(p.pos, 8)) return;
        if (!near(p.pos, q.pos, 2.8)) return;
        if (this.friendly(p.gang, q.gang)) return this.note(p, p.gang === q.gang ? 'That\'s one of your own' : 'That\'s one of your allies', 1);
        if (now < (p.wounded || 0)) return this.note(p, 'You\'re in no state — give it a minute', 1);
        if (now - p.mugT < MUG_COOL) return this.note(p, 'Give it a minute — you\'re too well known right now', 1);
        const feud = !!(p.gang && q.gang && this.feuds && (this.feuds[[p.gang, q.gang].sort().join('|')] || 0) > now);
        if (!feud && now < q.mugImm) return this.note(p, q.name + ' was only just robbed — nothing left worth taking', 1);
        const gm = this.armed(p) ? GLOCK_MUG : 1;
        const got = feud ? Math.min(FEUD_MAX * gm, Math.floor(q.cash * FEUD_PCT * gm)) : Math.min(MUG_MAX * gm, Math.floor(q.cash * MUG_PCT * gm));
        if (got < 5) return this.note(p, q.name + ' has nothing on them', 1);
        p.mugT = now; q.mugImm = now + MUG_IMMUNE; q.cash -= got; p.cash += got;
        this.addRep(p, feud ? 6 : 3, 'mugged ' + q.name); if (p.gang && q.gang) this.relAdd(q.gang, p.gang, -6);
        q.shootAt = { id: p.id, until: now + SHOOT_WINDOW, kind: 'back', amt: got };
        this.out.send(q.id, { t: 'mugged', by: this.dn(p), n: got, id: p.id, shoot: this.armed(q) ? 1 : 0, ms: SHOOT_WINDOW }); this.out.send(p.id, { t: 'mugok', who: q.name, n: got });
        if (Math.random() < 0.5 || this.seenBy(p)) this.setHeat(p, Math.max(2, p.heat), 'Someone saw you mug ' + q.name + '!', 2);
        this.me(p); this.me(q);
        return;
      }
      case 'emb': {
        if (busy || now - (p.embT || 0) < 2500) return;
        const e = cleanEmblem(m.e); if (!e || !e.l.length) return;
        if (emblemSlur(e)) return this.note(p, 'That text isn\'t allowed on an emblem', 1);
        p.embT = now;
        if (m.g) {
          const hi = this.hqIdx(p.gang); if (hi < 0) return this.note(p, 'Claim a hideout first', 1);
          if (this.hq[hi].lead && this.hq[hi].lead !== p.id) return this.note(p, 'Only your gang\'s leader can change the emblem', 1);
          this.gemb[p.gang] = { e, by: p.id };
          this.out.all({ t: 'gemb', g: p.gang, e });
        } else { p.emb = e; this.out.all({ t: 'emb', id: p.id, e }); this.me(p); }
        return;
      }
      case 'knock': {
        const q = this.players.get(m.id | 0);
        if (!q || q === p || !q.ready || busy || p.home || q.home || q.cells > now || q.fight) return;
        if (p.veh || q.veh) return this.note(p, 'Get off the bike first', 1);
        if (!near(p.pos, q.pos, KN.REACH)) return;
        if (this.friendly(p.gang, q.gang)) return this.note(p, p.gang === q.gang ? 'That\'s one of your own' : 'That\'s one of your allies', 1);
        if (p.heat > 0 || q.heat > 0) return this.note(p, 'Not with the Gards about', 1);
        if (now < (p.knT || 0) || now < (q.knT || 0)) return this.note(p, 'Catch your breath first', 1);
        if (this.kreq.has(q.id)) return this.note(p, 'They\'ve already been asked', 1);
        for (const r of this.kreq.values()) if (r.from === p.id) return this.note(p, 'Wait for an answer first', 1);
        if (this.turfWar(p, q) >= 0) { this.out.send(q.id, { t: 'note', m: 'Turf fight! ' + this.dn(p) + ' is on you', bad: 1 }); this.startFight(p, q, 'knock'); return; } // on a corner two gangs are fighting over, nobody gets to say no
        this.kreq.set(q.id, { from: p.id, at: now });
        this.out.send(q.id, { t: 'kreq', from: p.id, n: this.dn(p), lvl: mmaLvl(p.mma), rep: Math.floor(p.rep) });
        this.out.send(p.id, { t: 'kwait', n: this.dn(q), lvl: mmaLvl(q.mma) });
        return;
      }
      case 'kans': {
        const r = this.kreq.get(p.id); if (!r) return;
        this.kreq.delete(p.id);
        const a = this.players.get(r.from);
        if (!m.yes) { if (a) this.out.send(a.id, { t: 'kno', why: p.name + ' isn\'t up for it' }); return; }
        if (!a || !a.ready || a.fight || p.fight || busy || a.cells > now || a.home || p.home || !near(a.pos, p.pos, KN.REACH + 2) || a.heat > 0 || p.heat > 0) { if (a) this.out.send(a.id, { t: 'kno', why: 'it fell through' }); return; }
        this.startFight(a, p, 'knock');
        return;
      }
      case 'kmove': return this.kMove(p, m);
      case 'kquit': {
        const f = this.fightOf(p); if (!f || f.done) return;
        const i = f.ids.indexOf(p.id); if (i < 0) return;
        f.done = true; f.endAt = 0; this.kEnd(f, 'forfeit', 1 - i);
        return;
      }
      case 'krec': {
        if (busy || p.home || p.fight) return;
        if (!m.on) { if (p.rec) this.recOff(p); return; }
        let f = null; for (const x of this.fights.values()) if (x.kind === 'knock' && !x.done && near(p.pos, x.at, KN.WATCH)) f = x;
        if (!f) return this.note(p, 'Nothing to film', 1);
        if (f.rec.size >= 8) return;
        f.rec.add(p.id); p.rec = true; this.out.all({ t: 'krec', id: p.id, on: 1 });
        return;
      }
      case 'train': {
        if (busy || p.home || p.fight || p.veh || !near(p.pos, GYM, 5)) return;
        const lv = mmaLvl(p.mma), fee = classFee(lv);
        if (lv >= 10) return this.note(p, 'Nothing left to teach you — you\'re a black belt');
        if (p.heat > 0) return this.note(p, 'Not with the Gards on you', 1);
        if (now < (p.clsT || 0)) return this.note(p, 'Coach Dessie\'s getting his breath back', 1);
        if (p.cash < fee) return this.note(p, 'A class costs ' + fee + ' — you\'re short', 1);
        p.cash -= fee; p.clsT = now + KN.CLASS_COOL; this.me(p);
        this.startFight(p, null, 'class');
        return;
      }
      case 'pallet': {
        const i = m.i | 0, P = PALLETS[i];
        if (!P || busy || p.pallet || p.veh || now < this.pallets[i] || !near(p.pos, P, 3.5)) return;
        if (now < this.litT) return this.note(p, 'The bonfire\'s already going — enjoy it');
        p.pallet = 1; this.pallets[i] = now + rnd(PALLET_BACK[0], PALLET_BACK[1]) / (now < this.bn ? 3 : 1);
        this.out.all({ t: 'pallets', s: this.palletList() }); this.me(p);
        return;
      }
      case 'drop': {
        if (!p.pallet || busy || !near(p.pos, BONFIRE, 5.5)) return;
        const ev = now < this.bn; p.pallet = 0; this.fire++; this.addRep(p, ev ? 6 : 3, 'added to the bonfire');
        if (this.fire >= (ev ? BN_GOAL : BONFIRE_GOAL)) {
          this.fire = 0; this.litT = now + (ev ? BN_LIT_MS : BONFIRE_LIT_MS);
          for (const q of this.players.values()) if (q.ready && !q.home && near(q.pos, BONFIRE, 40)) this.addRep(q, ev ? 40 : 20, 'bonfire night');
          this.out.all({ t: 'chat', id: 0, n: '🔥', m: p.name + ' threw on the last pallet — the bonfire is LIT! Everyone to the green!' });
        }
        this.out.all({ t: 'fire', n: this.fire, lit: Math.max(0, this.litT - now), goal: now < this.bn ? BN_GOAL : BONFIRE_GOAL, bn: Math.max(0, this.bn - now) }); this.me(p);
        return;
      }
      case 'loan': {
        const amt = LOANS.includes(m.amt) ? m.amt : 0;
        if (!amt || busy || !near(p.pos, LENDER, 4.5)) return;
        if (p.debt > 0) return this.note(p, 'Mags: "You already owe me. Sort that first, love."', 1);
        p.cash += amt; p.debt = Math.ceil(amt * LOAN_RATE); p.debtDue = now + LOAN_DAYS * DAY_MS;
        this.out.send(p.id, { t: 'loaned', amt, owe: p.debt }); this.me(p);
        return;
      }
      case 'repay': {
        if (!p.debt || busy || !near(p.pos, LENDER, 4.5)) return;
        const n = Math.min(p.debt, Math.floor(p.cash)); if (!n) return this.note(p, 'You\'ve nothing on you to give her', 1);
        p.cash -= n; p.debt -= n;
        if (!p.debt) { p.debtDue = 0; this.addRep(p, 5, 'paid Mags back'); }
        this.out.send(p.id, { t: 'repaid', n, left: p.debt }); this.me(p);
        return;
      }
      case 'lookout': {
        if (busy || !near(p.pos, LOOKOUT, 5)) return;
        if (p.cash < LOOKOUT_COST) return this.note(p, 'The young lads want ' + LOOKOUT_COST + ' up front', 1);
        p.cash -= LOOKOUT_COST; p.look = Math.max(p.look, now) + DAY_MS;
        this.out.send(p.id, { t: 'lookout' }); this.me(p);
        return;
      }
      case 'stash': { // + puts cash in the stash at home, - takes it out
        if (!p.home) return;
        const n = Math.floor(num(m.n, -1e7, 1e7));
        if (n > 0) { const a = Math.min(n, Math.floor(p.cash)); p.cash -= a; p.stash += a; }
        else if (n < 0) { const a = Math.min(-n, Math.floor(p.stash)); p.stash -= a; p.cash += a; }
        this.me(p);
        return;
      }
      case 'post': {
        if (now - (p.postT || 0) < 6000) return this.note(p, 'Easy on the posting', 1);
        const text = cleanChat(m.m); if (!text) return;
        p.postT = now; const f = { i: this.feedN++, n: this.dn(p), m: text.slice(0, 90), by: new Set(), at: now };
        this.feed.push(f); if (this.feed.length > 30) this.feed.shift();
        this.out.all({ t: 'feed', add: [f.i, f.n, f.m, 0, f.at] });
        return;
      }
      case 'like': {
        const f = this.feed.find((x) => x.i === (m.i | 0)); if (!f || f.by.has(p.id)) return;
        f.by.add(p.id); this.out.all({ t: 'feed', like: f.i, l: f.by.size });
        return;
      }
      case 'chat': {
        if (now - p.chatT < 900) return;
        const text = cleanChat(m.m); if (!text) return;
        p.chatT = now; this.out.all({ t: 'chat', id: p.id, n: this.dn(p), m: text });
        return;
      }
      case 'admin': { // p.admin is only ever set by the server after verifyAdmin()
        if (!p.admin) return;
        this.out.send(p.id, { t: 'adminl', l: this.adminAct(m.a, m.id | 0, m.n) });
        return;
      }
      case 'ping': this.out.send(p.id, { t: 'pong', c: m.c }); return;
    }
  }
  // money and debt tools, used by the in-game admin panel and the website's. Returns everyone playing.
  adminAct(a, id, amt) {
    const who = id ? [this.players.get(id)] : [...this.players.values()];
    for (const q of who) {
      if (!q || !q.ready) continue;
      if (a === 'forgive' && q.debt) { q.debt = 0; q.debtDue = 0; this.note(q, '🛡️ An admin wiped your debt with Mags'); this.me(q); }
      if (a === 'give' && id) {
        // pocket up to 50,000 and the rest to the stash: the same limits a saved game is loaded with
        let n = Math.floor(num(amt, 0, 100000));
        const pocket = Math.max(0, Math.min(n, 50000 - Math.floor(q.cash))); n -= pocket;
        const stash = Math.max(0, Math.min(n, 250000 - Math.floor(q.stash)));
        q.cash += pocket; q.stash += stash;
        if (pocket + stash) { this.note(q, '🛡️ An admin gave you €' + (pocket + stash).toLocaleString()); this.me(q); }
      }
    }
    return [...this.players.values()].filter((q) => q.ready).map((q) => [q.id, q.name, Math.floor(q.cash), Math.floor(q.stash), Math.ceil(q.debt)]);
  }
  tick(now = Date.now()) {
    const dt = Math.min(0.25, (now - this.lastTick) / 1000) || 0.1; this.lastTick = now;
    this.tickFights(now);
    // trains
    if (now > this.train.at + TRAIN_MS) { this.train = { at: now + TRAIN_GAP - TRAIN_MS, dir: -this.train.dir }; this.out.all({ t: 'train', in: this.train.at - now, dir: this.train.dir }); }
    if (now > this.train.at) {
      const hx = trainHead(now - this.train.at, this.train.dir), tx = hx - this.train.dir * TRAIN_LEN;
      for (const p of this.players.values()) {
        if (!p.ready || p.home || p.cells > now || Math.abs(p.pos[1] - RAIL_Z) > 2.6) continue;
        if (p.pos[0] > Math.min(hx, tx) - 1.5 && p.pos[0] < Math.max(hx, tx) + 1.5) {
          const kg = r2(p.kg); p.kg = 0; p.veh = 0; p.stun = now + 1500;
          this.out.all({ t: 'train_hit', id: p.id, kg });
          const h = HOUSES[p.house]; if (h) this.out.send(p.id, { t: 'tp', p: h.door });
          p.pos = h ? h.door.slice() : [0, 0];
          this.me(p);
        }
      }
    }
    // copper comes back
    let cch = false;
    for (const c of this.copper) if (!c.on && now > c.back) { c.on = true; cch = true; }
    if (cch) this.out.all({ t: 'copper', s: this.copper.map((q) => (q.on ? 1 : 0)).join('') });
    // stolen bikes get replaced (someone else locks theirs up there)
    let bch = false;
    this.bikes.forEach((b, i) => { if (!b.on && now > b.back) { this.bikes[i] = this.newBike(); bch = true; } });
    if (bch) this.out.all({ t: 'bikes', b: this.bikeList() });
    // players: cells, hiding, losing the Gardai, Suspicion cooling off
    for (const p of this.players.values()) {
      if (!p.ready) continue;
      if (p.cells && now > p.cells) { p.cells = 0; p.pos = CELLS_OUT.slice(); this.out.all({ t: 'free', id: p.id, p: p.pos });
        if (p.stats.caught % 3 === 0) { p.court = true; this.out.send(p.id, { t: 'court' }); } }
      if (p.heat > 0) {
        if (this.seenBy(p)) p.lastSeen = now;
        // gardai still on their way over don't count as lost (they know roughly where you are)
        for (const g of this.gardai) if (g.tgt === p.id && g.arrive) { if (now > g.arrive - 10000 || Math.hypot(g.x - p.pos[0], g.z - p.pos[1]) < 30) g.arrive = 0; else p.lastSeen = now; }
        const hid = p.home && !p.seenIn && now - p.homeT > 3000;
        if (hid || now - p.lastSeen > loseMs(p.heat)) {
          p.stats.esc++; this.addRep(p, 10 * p.heat, 'got away from the Gardaí'); this.setHeat(p, 0, hid ? 'hid' : 'lost'); this.out.send(p.id, { t: 'lost', hid: hid ? 1 : 0 }); this.me(p);
        }
      }
      // grinding is noisy: the busier the spot and the longer you take, the likelier someone rings the Gardai
      if (p.grind && now > p.grind.nt) {
        p.grind.nt = now + 1000;
        const b = this.bikes[p.grind.i], secs = (now - p.grind.t) / 1000;
        const seen = this.seenBy(p);
        if (seen) { if (!seen.tgt) { seen.tgt = p.id; seen.st = 1; } if (!p.heat) this.setHeat(p, 2, 'A Garda caught you cutting a lock!'); }
        else if (!p.heat) {
          let others = 0; for (const o of this.players.values()) if (o !== p && o.ready && !o.home && Math.hypot(o.pos[0] - p.pos[0], o.pos[1] - p.pos[1]) < 25) others++;
          const crowd = crowdAt(p.pos[0], p.pos[1]);
          let chance = 0.015 + crowd * 0.1 + others * 0.03 + (b && b.L === 4 ? 0.12 : 0);
          if (secs > 4) chance *= 1 + (secs - 4) * 0.35; // taking too long
          if (Math.random() < chance) this.setHeat(p, crowd > 0.6 || (b && b.L === 4) ? 2 : 1, crowd > 0.3 ? 'Someone rang the Gardaí about the noise!' : 'The grinder was heard!');
        }
      }
      // riding a hot bike past the Gardai
      if (p.hot && p.veh === p.hot && !p.heat && now > p.hotT + 2000) {
        p.hotT = now + 1000;
        const g = this.gardai.find((q) => q.st !== 2 && this.canSee(q, p));
        if (g && Math.random() < 0.35) { if (!g.tgt) { g.tgt = p.id; g.st = 1; } this.setHeat(p, 1, 'That ' + (isCar(p.hot) ? 'car' : 'bike') + '\'s reported stolen!'); }
      }
      // Suspicion cools off slowly, unless you're flashing a Suk-Kon around the post office
      if (now > p.susT) {
        p.susT = now + 1000;
        if ((p.veh === 3 || p.veh === 6) && near(p.pos, POST, 30) && !p.cut) { this.addSusp(p, p.veh === 6 ? 3 : 1); if (Math.random() < 0.08) this.note(p, '👀 The dole inspector clocked your ' + VEH[p.veh].name + ' outside An Pósta', 1); }
        else if (!p.cut && p.susp > 0) p.susp = Math.max(0, p.susp - 6 / (DAY_MS / 1000));
      }
    }
    if (now > (this.palT || 0)) { this.palT = now + 4000; const s = this.palletList(); if (s !== this.palS) { this.palS = s; this.out.all({ t: 'pallets', s }); } }
    for (const p of this.players.values()) {
      if (!p.ready || p.home || p.cells > now || now < p.shadesT) continue;
      // lookout kids shout when a Garda is coming but hasn't clocked you yet
      if (p.look > now) {
        const g = this.gardai.find((g) => g.st !== 2 && !this.canSee(g, p) && Math.hypot(g.x - p.pos[0], g.z - p.pos[1]) < 60);
        if (g) { p.shadesT = now + 15000; this.out.send(p.id, { t: 'shades', k: g.kind, x: r2(g.x), z: r2(g.z) }); }
      }
      // Mags wants her money
      if (p.debt && now > p.debtDue && now > (p.magsT || 0)) {
        p.magsT = now + 20000;
        const take = Math.min(Math.floor(p.cash), p.debt);
        p.debt = Math.min(DEBT_MAX, Math.ceil((p.debt - take) * 1.1)); p.cash -= take;
        if (!p.debt) p.debtDue = 0; else p.debtDue = now + DAY_MS / 2;
        this.addRep(p, -10);
        this.out.send(p.id, { t: 'mags', took: take, left: p.debt }); this.me(p);
      }
    }
    this.skTick(now);
    if (now > this.turfT) {
      this.turfT = now + 1000;
      this.hq.forEach((h, i) => { if (!h.own) return; if (this.hqMembers(i).length) h.seen = now; else if (now - h.seen > HQ_LAPSE) this.hqFree(i, 'Squatters moved back in'); });
      if (now > this.relT) { this.relT = now + 300000; for (const k in this.grel) { const v = this.grel[k]; this.grel[k] = v > 0 ? Math.max(0, v - 5) : Math.min(0, v + 5); if (!this.grel[k]) delete this.grel[k]; } }
      this.turf.forEach((T, i) => {
        const here = {}, zone = [];
        for (const p of this.players.values()) if (p.ready && p.gang && !p.home && p.cells < now && near(p.pos, CORNERS[i], TURF_R)) { here[p.gang] = (here[p.gang] || 0) + 1; zone.push(p.id); }
        const tags = Object.keys(here).sort((a, b) => here[b] - here[a]);
        if (T.own) for (const id of zone) { const q = this.players.get(id); if (q && q.gang !== T.own && !this.friendly(T.own, q.gang) && now > (q.warnT || 0) && (this.rel(T.own, q.gang) <= REL_HOSTILE || ((this.feuds || {})[[T.own, q.gang].sort().join('|')] || 0) > now)) { q.warnT = now + 25000; this.note(q, '⚠️ This is [' + T.own + '] turf — they know exactly who you are', 1); } }
        // a gang with nobody on the corner slowly loses its grip on it
        for (const k of Object.keys(T.prog)) if (!here[k]) { T.prog[k] -= 1; if (T.prog[k] <= 0) delete T.prog[k]; }
        if (tags.length) {
          const top = tags[0], tie = tags.length > 1 && here[tags[1]] === here[top];
          if (!tie && top !== T.own && !this.friendly(top, T.own) && ((T.atk || {})[top] || 0) > now) {
            // the biggest crew on the corner pushes: 1 a second for every head they're up by, 3 at most. A tie is a standoff.
            const up = tags.length > 1 ? here[top] - here[tags[1]] : here[top], before = T.prog[top] || 0;
            T.prog[top] = before + Math.min(3, up);
            if (!before && T.own && now > T.warT) { T.warT = now + TURF_WAR_MS; this.out.all({ t: 'chat', id: 0, n: '⚔️', m: '[' + top + '] are moving on [' + T.own + '] at ' + TURF_NAMES[i] + '!' }); }
          } else if (!tie) for (const k of tags) if (k !== T.own && T.prog[k]) { T.prog[k] -= 2; if (T.prog[k] <= 0) delete T.prog[k]; } // the owners have the numbers: attackers get pushed back
          this.turfCheck(i, now);
          // tell whoever's on the corner how the fight is going
          if (Object.keys(T.prog).length) { const m = { t: 'twp', i, p: T.prog, need: this.turfNeed(T), own: T.own }; for (const id of zone) this.out.send(id, m); }
        }
      });
    }
    // corners: buyers walk up to whoever is standing on one with packages
    for (const p of this.players.values()) {
      if (!p.ready || now < p.buyT) continue;
      p.buyT = now + 1000;
      const ci = DEAL_SPOTS.findIndex((c) => near(p.pos, c, 3.5));
      if (p.buyer && (ci !== p.buyer.i || now > p.buyer.exp || !p.pk || p.pd[p.buyer.k] < 1)) { p.buyer = null; this.out.send(p.id, { t: 'buyer', gone: 1 }); }
      else if (!p.buyer && ci >= 0 && p.pk > 0 && !p.home && !p.veh && Math.random() < 0.2) {
        const opts = PRODUCTS.map((P, k) => k).filter((k) => p.pd[k] > 0 && (!PRODUCTS[k].spots || PRODUCTS[k].spots.includes(ci)));
        if (opts.length) { const k = opts[Math.floor(Math.random() * opts.length)]; p.buyer = { i: ci, k, u: Math.random() < PRODUCTS[k].risk, exp: now + 12000 }; this.out.send(p.id, { t: 'buyer', i: ci, k, hint: p.buyer.u && Math.random() < 0.6 ? 1 : 0 }); }
      }
    }
    // people walking about
    for (const d of this.peds) this.movePed(d, now, dt);
    if (now > (this.tillT || 0)) { this.tillT = now + 5000; const s = this.tillList(); if (s !== this.tillS) { this.tillS = s; this.out.all({ t: 'tills', s }); } }
    this.citTick(now, dt); this.heistTick(now); this.orderTick(now);
    if (now > (this.innT || 0)) { this.innT = now + 2000; for (const p of this.players.values()) { if (!p.ready) continue; this.soberUp(p, now); if (p.inn >= 0) { const h = this.hq[p.inn]; if (!h.own || !(p.gang === h.own || this.friendly(p.gang, h.own) || h.open) || p.heat) { this.note(p, 'You\'re not welcome in there any more', 1); this.ejectInn(p); } } } } this.bnTick(now); this.chartTick(now);
    for (let i = 0; i < this.cars.length; i++) { const c = this.cars[i]; if (!c.on && now > c.back) { const pool = PARKED[i][3]; c.k = pool[Math.floor(Math.random() * pool.length)]; c.on = 1; } }
    if (now > (this.carT || 0)) { this.carT = now + 3000; const s = this.carList().join(','); if (s !== this.carS) { this.carS = s; this.out.all({ t: 'cars', c: this.carList() }); } }
    // blockades: knock you off, or stop you cold, if you hit one; they go when the heat does
    if (this.blocks.length) {
      let ch = false;
      this.blocks = this.blocks.filter((b) => { const o = this.players.get(b.p); if (now > b.until || !o || o.heat < 3) { ch = true; return false; } return true; });
      for (const q of this.players.values()) { if (!q.ready || !q.veh || q.home || now < q.stun) continue; for (const b of this.blocks) if (Math.hypot(b.x - q.pos[0], b.z - q.pos[1]) < 3.6 && Math.hypot(q.v[0], q.v[1]) > 4) { q.stun = now + 2500; q.veh = 0; this.out.all({ t: 'knock', id: q.id, g: 0 }); this.note(q, '🚧 You hit a Garda blockade!', 1); this.me(q); break; } }
      if (ch) this.blkSync();
    }
    // the Gardai
    for (const g of this.gardai) { this.moveGarda(g, now, dt); this.catchCheck(g, now, dt); }
    this.gardai = this.gardai.filter((g) => !(g.st === 2 && now > g.bye));
    // once a game day, everyone gets their numbers (Suspicion has cooled)
    if (this.day(now) !== this.lastDay) {
      if (this.lastDay != null) {
        // what each gang's corners pay today: every member gets a cut and the stash gets a little too
        const take = {}, sync = [];
        for (let hi = 0; hi < this.hq.length; hi++) {
          const h = this.hq[hi]; if (!h.own) continue;
          const t = turfIncome(this.turf.filter((T) => T.own === h.own).map((T) => T.lvl)), U = UNIFORMS[(this.guni[h.own] || {}).t || 'scum'];
          const dealers = this.turf.filter((T) => T.own === h.own).reduce((a, T) => a + 1 + T.lvl, 0), up = Math.min(h.cash, U.cost * dealers);
          t.pay = Math.round(t.pay * U.inc); t.stash = Math.round(t.stash * U.inc); if (up > 0) { h.cash -= up; sync.push(hi); } take[h.own] = t;
          if (t.stash && this.hqMembers(hi).length) { h.cash = Math.min(250000, h.cash + t.stash); sync.push(hi); }
        }
        for (const p of this.players.values()) {
          if (p.ready && p.power > 0) p.power--;
          if (p.ready && p.prop) { const D = PROPS[p.prop], cap = D.safe * (p.pup & 2 ? 3 : 1), r = Math.round(D.rent * (p.pup & 4 ? 1.3 : 1)); p.vault = Math.min(cap, p.vault + r); this.out.send(p.id, { t: 'rent', n: r }); }
          if (p.ready && p.gang) { const t = take[p.gang] || { n: 0, pay: 0, stash: 0 }, hi = this.hqIdx(p.gang), bonus = hi >= 0 ? HQ_PAY * this.hq[hi].lvl : 0; if (t.pay || bonus) { p.cash += t.pay + bonus; this.out.send(p.id, { t: 'tax', n: t.pay + bonus, k: t.n, b: bonus, s: t.stash }); this.me(p); } }
        }
        for (const hi of sync) this.hqSync(hi);
      }
      this.lastDay = this.day(now);
    }
    if (now > this.dayT) { this.dayT = now + DAY_MS / 3; for (const p of this.players.values()) if (p.ready) this.me(p); this.out.all({ t: 'clk', clk: this.clock(now) }); }
    const ps = [];
    for (const p of this.players.values()) if (p.ready) ps.push([p.id, r2(p.pos[0]), r2(p.pos[1]), r2(p.yaw), p.an, p.veh, r2(p.v[0]), r2(p.v[1]), p.heat, p.home && p.inn < 0 ? 1 : 0, p.cells > now ? 1 : 0]);
    const gs = this.gardai.map((g) => [g.id, g.kind, r2(g.x), r2(g.z), r2(g.yaw), g.st, r2(g.spd)]);
    const pd = this.peds.map((d) => [d.id, r2(d.x), r2(d.z), r2(d.yaw), d.st]);
    return { t: 'snap', ps, gs, pd, cit: [r2(this.cit.x), r2(this.cit.z), r2(this.cit.yaw), this.cit.stop ? 1 : 0] };
  }
}
