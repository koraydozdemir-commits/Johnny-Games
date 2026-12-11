// Johnny Lockdown rules. Shared by the multiplayer server (workers/johnny-lockdown/worker.js) and the
// offline mode in games/Johnny Lockdown.html, so online and offline play by exactly the same rules.
// The Sim owns teams, health, arrests, escapes, keycards, cars and the prison clock. Clients move
// themselves and report what they hit; every hit is checked against the weapon's fire rate and range.

export const INMATE = 0, GUARD = 1, CRIM = 2;
export const TEAMS = [
  { name: 'Inmates', one: 'Inmate', c: '#ff8a1f', e: '🟠' },
  { name: 'Guards', one: 'Guard', c: '#2f8cff', e: '🔵' },
  { name: 'Criminals', one: 'Criminal', c: '#ff3b3b', e: '🔴' }
];
// kind: melee | cuffs | taser | gun. pass: only with that game pass.
export const WEAPONS = [
  { id: 'fists', name: 'Fists', icon: '👊', kind: 'melee', dmg: 9, rate: 2.4, range: 3.2 },
  { id: 'cuffs', name: 'Handcuffs', icon: '⛓️', kind: 'cuffs', rate: 1.5, range: 4.5 },
  { id: 'taser', name: 'Zapper', icon: '⚡', kind: 'taser', rate: 0.45, range: 20, mag: 1, reload: 2.2, spread: 0.004 },
  { id: 'pistol', name: 'J9 Pistol', icon: '🔫', kind: 'gun', dmg: 17, rate: 4, range: 85, mag: 15, reload: 1.4, spread: 0.008 },
  { id: 'shotgun', name: 'Block Pump', icon: '💥', kind: 'gun', dmg: 10, pellets: 6, rate: 1.1, range: 34, mag: 5, reload: 2.2, spread: 0.06 },
  { id: 'rifle', name: 'J-16 Rifle', icon: '🎯', kind: 'gun', dmg: 13, rate: 9, range: 120, mag: 30, reload: 2, spread: 0.012 },
  { id: 'carbine', name: 'Riot Carbine', icon: '🛡️', kind: 'gun', dmg: 19, rate: 7, range: 130, mag: 30, reload: 1.7, spread: 0.008, pass: 'riot' },
  { id: 'goldsmg', name: 'Gold Buzzer', icon: '💰', kind: 'gun', dmg: 12, rate: 13, range: 65, mag: 40, reload: 1.5, spread: 0.022, pass: 'boss' },
  // yard tools: hold one out and you're hostile. The hammer smashes cell toilets open.
  { id: 'hammer', name: 'Hammer', icon: '🔨', kind: 'melee', dmg: 16, rate: 1.4, range: 3.4, hostile: true },
  { id: 'knife', name: 'Knife', icon: '🔪', kind: 'melee', dmg: 12, rate: 2.6, range: 3.0, hostile: true },
  // a keycard you're holding out (only then do keycard doors open, and guards can see it)
  { id: 'keycard', name: 'Keycard', icon: '🔑', kind: 'card', hostile: true }
];
export const W = Object.fromEntries(WEAPONS.map((w, i) => [w.id, i]));
// Game passes, bought with Johnny Bucks in the game's shop
export const PASSES = {
  riot: { name: 'Riot Squad', icon: '🛡️', price: 1200, desc: 'Unlocks the Riot Carbine rack in the armory for guards, plus riot armour (take 25% less damage).' },
  boss: { name: 'Crime Boss', icon: '💰', price: 1200, desc: 'Criminals spawn with every hideout gun plus the Gold Buzzer, and boss armour (25% less damage).' },
  escape: { name: 'Escape Artist', icon: '🏃', price: 700, desc: 'Inmates sprint faster, climb fences twice as fast and can pick keycard locks.' }
};
// held weapons that make an inmate hostile (only while held out, not just carried)
export const isHostileItem = (Wp) => !!Wp && (Wp.kind === 'gun' || Wp.kind === 'taser' || !!Wp.hostile);
// one toilet per cell (cell i spans x -40+5i .. -35+5i); smash it with the hammer to reach the sewer
export const TOILETS = Array.from({ length: 8 }, (_, i) => [-40 + i * 5 + 4.2, -45.2]);
export const TOILET_HITS = 3, TOILET_FIX_MS = 150000;
// where the sewer comes out: a manhole past the north fence
export const SEWER_EXIT = [-18.3, -60];
export const MAX_HP = 100, RESPAWN_MS = 5000, STUN_MS = 2600, HOUR_MS = 12000;
// everything past the outer fence and wall counts as escaped
export const outside = (x, z) => x < -61.5 || x > 61.5 || z < -51.5 || z > 51.5;
// [x, z, yaw, kind] kind 0 police car, 1 getaway car
export const CARS = [[16, 34, Math.PI, 0], [22, 34, Math.PI, 0], [28, 34, Math.PI, 0], [-84, 146, Math.PI / 2, 1], [-84, 174, Math.PI / 2, 1], [-70, 160, Math.PI / 2, 1]];
// where the "someone lost a keycard" keycards turn up
export const KEY_SPOTS = [[-30, 20], [-44, 4], [22, -32], [30, -40], [-10, -30], [-36, -28], [4, 10], [-20, 30], [12, -14]];
// the prison day: [from hour, name, cells locked]
export const PERIODS = [[0, 'Lights Out', true], [6, 'Breakfast', false], [8, 'Yard Time', false], [11, 'Lunch', false], [13, 'Free Time', false], [17, 'Dinner', false], [19, 'Free Time', false], [22, 'Lights Out', true]];
export const hourOf = (clk) => ((clk / HOUR_MS) % 24 + 24) % 24;
export function period(h) { let p = PERIODS[0]; for (const q of PERIODS) if (h >= q[0]) p = q; return p; }
// flags a client reports about itself
export const F_HOSTILE = 2, F_TRESPASS = 4;
const r2 = (v) => Math.round(v * 100) / 100;
const num = (v, lo, hi) => { v = +v; return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : 0; };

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

export class Sim {
  // out.send(id, msg) to one player, out.all(msg, exceptId) to everyone who is ready
  constructor(out, opts = {}) {
    this.out = out; this.players = new Map(); this.nextId = opts.firstId || 1; this.max = opts.max || 24;
    this.t0 = Date.now() - 7 * HOUR_MS; // the day starts at 7am, just before breakfast
    this.cars = CARS.map((c, i) => ({ id: i, x: c[0], z: c[1], yaw: c[2], spd: 0, kind: c[3], d: 0, idle: 0 }));
    this.drops = []; this.dropId = 1; this.toilets = TOILETS.map(() => ({ hp: TOILET_HITS, fix: 0 })); this.keyT = Date.now() + 60000; this.clkT = 0;
  }
  get size() { return this.players.size; }
  clock(now = Date.now()) { return now - this.t0; }
  join() {
    if (this.players.size >= this.max) return null;
    const p = { id: this.nextId++, name: 'Player', wear: null, team: INMATE, hp: MAX_HP, alive: true, ready: false, passes: {}, card: false,
      pos: [-20, 0, -43], yaw: 0, an: 0, v: [0, 0], w: 0, f: 0, stun: 0, dead: 0, bad: 0, fire: {}, msgs: 0, msgWin: Date.now(), chatT: 0,
      arrests: 0, escapes: 0, kills: 0, bot: false };
    this.players.set(p.id, p);
    return p;
  }
  pub(p) { return { id: p.id, name: p.name, wear: p.wear, team: p.team, hp: Math.round(p.hp), alive: p.alive, card: p.card, pos: p.pos, yaw: p.yaw, w: p.w, f: p.f, bot: p.bot, a: p.arrests, e: p.escapes }; }
  guards() { let n = 0; for (const p of this.players.values()) if (p.ready && p.team === GUARD) n++; return n; }
  guardCap() { return Math.max(2, Math.ceil(this.players.size * 0.4)); }
  leave(id) {
    const p = this.players.get(id); if (!p) return;
    this.players.delete(id); this.freeCar(p);
    if (p.card) this.drop(p.pos, false);
    if (p.ready) this.out.all({ t: 'leave', id });
  }
  dist(a, b) { return Math.hypot(a.pos[0] - b.pos[0], a.pos[1] - b.pos[1], a.pos[2] - b.pos[2]); }
  armour(p) { return (p.team === GUARD && p.passes.riot) || (p.team === CRIM && p.passes.boss) ? 0.75 : 1; }
  toiletState() { return this.toilets.map((t) => (t.hp <= 0 ? 1 : 0)); }
  // k: 'card' (a keycard) or 'pistol' (a dead guard's J9)
  drop(pos, keySpawn, k = 'card') {
    const o = Math.random() * 6.28, r = k === 'pistol' ? 0.9 : 0;
    this.drops.push({ id: this.dropId++, k, x: r2(pos[0] + Math.cos(o) * r), y: r2(Math.max(0, pos[1])), z: r2(pos[2] + Math.sin(o) * r), t: k === 'pistol' ? Date.now() + 90000 : 0 });
    while (this.drops.length > 8) this.drops.shift();
    this.out.all({ t: 'drops', d: this.drops, spawn: keySpawn ? 1 : 0 });
  }
  freeCar(p) {
    for (const c of this.cars) if (c.d === p.id) { c.d = 0; c.spd = 0; this.out.all({ t: 'car', id: c.id, d: 0 }); }
  }
  spawn(p, why) {
    p.alive = true; p.hp = MAX_HP; p.hpSent = MAX_HP; p.stun = 0; p.card = false; p.f = 0; p.armed = false;
    this.out.all({ t: 'spawn', id: p.id, team: p.team, why: why || '' });
  }
  setTeam(p, team, why) {
    this.freeCar(p);
    if (p.card) { p.card = false; if (why !== 'arrest') this.drop(p.pos, false); }
    p.team = team; this.out.all({ t: 'team', id: p.id, team, why: why || '' });
  }
  kill(t, by, w) {
    if (!t.alive) return;
    t.alive = false; t.hp = 0; t.dead = Date.now() + RESPAWN_MS; this.freeCar(t);
    if (t.card) { t.card = false; this.drop(t.pos, false); }
    else if (t.team === GUARD && Math.random() < 0.45) this.drop(t.pos, false); // guards sometimes drop their keycard
    if (t.team === GUARD && t.armed) this.drop(t.pos, false, 'pistol'); // guards drop the pistol they took from the armory
    t.armed = false;
    this.out.all({ t: 'kill', id: t.id, by: by ? by.id : 0, w });
    if (!by || by === t) return;
    by.kills++;
    // guards must not shoot inmates who aren't doing anything wrong
    if (by.team === GUARD && t.team === INMATE && !(t.f & (F_HOSTILE | F_TRESPASS))) {
      by.bad++;
      if (by.bad >= 3) {
        by.bad = 0; this.setTeam(by, INMATE, 'fired'); this.spawn(by, 'fired');
      } else this.out.send(by.id, { t: 'note', m: '⚠ That inmate was innocent! ' + (3 - by.bad) + ' more and you lose your job.', bad: 1 });
    }
  }
  msg(id, m) {
    const p = this.players.get(id); if (!p || !m || typeof m.t !== 'string') return;
    const now = Date.now();
    if (now - p.msgWin > 1000) { p.msgWin = now; p.msgs = 0; }
    if (++p.msgs > 45) return;
    if (m.t === 'hello' && !p.ready) {
      p.name = cleanName(m.name); p.wear = cleanWear(m.wear); p.bot = !!m.bot;
      const ps = m.passes || {}; p.passes = { riot: !!ps.riot, boss: !!ps.boss, escape: !!ps.escape };
      const taken = new Set([...this.players.values()].filter((o) => o !== p && o.ready).map((o) => o.name.toLowerCase()));
      if (taken.has(p.name.toLowerCase())) { let i = 2; while (taken.has((p.name.slice(0, 15) + ' ' + i).toLowerCase())) i++; p.name = p.name.slice(0, 15) + ' ' + i; }
      let team = m.team === GUARD ? GUARD : INMATE, note = '';
      if (team === GUARD && this.guards() >= this.guardCap()) { team = INMATE; note = 'The Guards team is full, so you joined the Inmates.'; }
      p.team = team; p.ready = true;
      this.out.send(p.id, { t: 'welcome', id: p.id, name: p.name, team, clk: this.clock(now), players: [...this.players.values()].filter((o) => o.ready).map((o) => this.pub(o)),
        cars: this.cars.map((c) => [c.id, r2(c.x), r2(c.z), r2(c.yaw), r2(c.spd), c.d]), drops: this.drops, toilets: this.toiletState() });
      this.out.all({ t: 'join', p: this.pub(p) }, p.id);
      if (note) this.out.send(p.id, { t: 'note', m: note });
      return;
    }
    if (!p.ready) return;
    switch (m.t) {
      case 's': {
        if (Array.isArray(m.p)) p.pos = [num(m.p[0], -260, 260), num(m.p[1], -20, 80), num(m.p[2], -260, 260)];
        if (Array.isArray(m.v)) p.v = [num(m.v[0], -60, 60), num(m.v[1], -60, 60)];
        p.yaw = num(m.y, -1e4, 1e4); p.an = Math.round(num(m.a, 0, 9)); p.w = Math.round(num(m.w, 0, WEAPONS.length - 1)); p.f = Math.round(num(m.f, 0, 255));
        if (Array.isArray(m.c)) { const c = this.cars[m.c[0] | 0]; if (c && c.d === p.id) { c.x = num(m.c[1], -260, 260); c.z = num(m.c[2], -260, 260); c.yaw = num(m.c[3], -1e4, 1e4); c.spd = num(m.c[4], -60, 60); c.idle = 0; } }
        return;
      }
      case 'hit': {
        const t = this.players.get(m.to | 0), wi = m.w | 0, Wp = WEAPONS[wi];
        if (!t || !Wp || t === p || !p.alive || !t.alive || p.stun > now || Wp.kind === 'cuffs' || Wp.kind === 'card') return;
        if (Wp.pass && !p.passes[Wp.pass]) return;
        const last = p.fire[wi] || 0; if (now - last < 1000 / Wp.rate * 0.6) return;
        p.fire[wi] = now;
        if (this.dist(p, t) > Wp.range + 8) return;
        if (p.team === t.team && p.team !== INMATE) return; // no friendly fire for guards or criminals
        if (Wp.kind === 'taser') {
          if (t.team === GUARD) return;
          t.stun = now + STUN_MS; this.out.all({ t: 'stun', id: t.id, by: p.id, ms: STUN_MS });
          return;
        }
        const n = Math.max(1, Math.min(Wp.pellets || 1, m.n | 0));
        t.hp -= Wp.dmg * n * this.armour(t); t.hitT = now; t.hpSent = t.hp;
        this.out.all({ t: 'hp', id: t.id, hp: Math.max(0, Math.round(t.hp)), by: p.id, w: wi });
        if (t.hp <= 0) this.kill(t, p, wi);
        return;
      }
      case 'arrest': {
        const t = this.players.get(m.to | 0);
        if (!t || p.team !== GUARD || !p.alive || !t.alive || p.stun > now) return;
        if ((p.fire.cuffs || 0) > now - 500) return; p.fire.cuffs = now;
        if (this.dist(p, t) > 7) return this.out.send(p.id, { t: 'note', m: 'Too far away to arrest' });
        if (!(t.team === CRIM || (t.team === INMATE && (t.f & (F_HOSTILE | F_TRESPASS)))))
          return this.out.send(p.id, { t: 'note', m: 'You can only arrest criminals and hostile or trespassing inmates' });
        p.arrests++; t.card = false;
        this.out.all({ t: 'arrest', id: t.id, by: p.id });
        if (t.team !== INMATE) this.setTeam(t, INMATE, 'arrest'); else this.freeCar(t);
        this.spawn(t, 'arrest');
        return;
      }
      case 'esc': {
        if (Array.isArray(m.p)) p.pos = [num(m.p[0], -260, 260), num(m.p[1], -20, 80), num(m.p[2], -260, 260)];
        if (p.team !== INMATE || !p.alive || !outside(p.pos[0], p.pos[2])) return;
        p.escapes++; this.setTeam(p, CRIM, 'esc');
        return;
      }
      case 'arm': { // a guard took a gun from the armory, so they drop a pistol when they die
        if (p.team === GUARD && p.alive) p.armed = true;
        return;
      }
      case 'team': {
        const team = m.team === GUARD ? GUARD : INMATE;
        if (team === p.team) return;
        if (team === GUARD && this.guards() >= this.guardCap()) return this.out.send(p.id, { t: 'note', m: 'The Guards team is full (' + this.guardCap() + ' max). Try again later!' });
        this.setTeam(p, team, 'pick'); this.spawn(p, 'pick');
        return;
      }
      case 'reset': { if (p.alive) this.kill(p, null, 0); return; }
      case 'fall': {
        if (!p.alive || now - (p.fallT || 0) < 400) return; p.fallT = now;
        p.hp -= num(m.n, 0, 100); p.hitT = now; p.hpSent = p.hp; this.out.all({ t: 'hp', id: p.id, hp: Math.max(0, Math.round(p.hp)), by: 0, w: 0 });
        if (p.hp <= 0) this.kill(p, null, 0);
        return;
      }
      case 'passes': { const ps = m.passes || {}; p.passes = { riot: !!ps.riot, boss: !!ps.boss, escape: !!ps.escape }; return; }
      case 'pick': {
        if (Array.isArray(m.p)) p.pos = [num(m.p[0], -260, 260), num(m.p[1], -20, 80), num(m.p[2], -260, 260)];
        const i = this.drops.findIndex((d) => d.id === (m.id | 0)); if (i < 0 || p.team === GUARD || !p.alive) return;
        const d = this.drops[i]; if (Math.hypot(d.x - p.pos[0], d.z - p.pos[2]) > 5) return;
        if (d.k === 'pistol') {
          this.drops.splice(i, 1); this.out.all({ t: 'drops', d: this.drops }); this.out.send(p.id, { t: 'gotgun', w: W.pistol });
          return;
        }
        if (p.card) return;
        this.drops.splice(i, 1); p.card = true;
        this.out.all({ t: 'drops', d: this.drops }); this.out.all({ t: 'card', id: p.id, on: 1 });
        return;
      }
      case 'smash': {
        // a hammer blow on a cell toilet; three and it breaks open into the sewer
        const i = m.i | 0, T = TOILETS[i], tl = this.toilets[i];
        if (!T || !p.alive || p.stun > now || p.team === GUARD || p.w !== W.hammer || tl.hp <= 0) return;
        if (now - (p.smashT || 0) < 1000 / WEAPONS[W.hammer].rate * 0.6) return;
        if (Array.isArray(m.p)) p.pos = [num(m.p[0], -260, 260), num(m.p[1], -20, 80), num(m.p[2], -260, 260)];
        if (Math.hypot(T[0] - p.pos[0], T[1] - p.pos[2]) > 4) return;
        p.smashT = now; tl.hp--;
        if (tl.hp <= 0) { tl.fix = now + TOILET_FIX_MS; this.out.all({ t: 'toilets', b: this.toiletState(), by: p.id, i }); }
        else this.out.all({ t: 'toiletHit', i, hp: tl.hp });
        return;
      }
      case 'car': {
        const c = this.cars[m.id | 0]; if (!c) return;
        if (m.on) {
          if (c.d || !p.alive || p.stun > now) return this.out.send(p.id, { t: 'car', id: c.id, d: c.d, no: 1 });
          if (Math.hypot(c.x - p.pos[0], c.z - p.pos[2]) > 7) return this.out.send(p.id, { t: 'car', id: c.id, d: c.d, no: 1 });
          this.freeCar(p); c.d = p.id; c.idle = 0; this.out.all({ t: 'car', id: c.id, d: p.id });
        } else if (c.d === p.id) { c.d = 0; c.spd = 0; this.out.all({ t: 'car', id: c.id, d: 0, x: r2(c.x), z: r2(c.z), yaw: r2(c.yaw) }); }
        return;
      }
      case 'chat': {
        if (now - p.chatT < 900) return;
        const text = cleanChat(m.m); if (!text) return;
        p.chatT = now; this.out.all({ t: 'chat', id: p.id, n: p.name, team: p.team, m: text });
        return;
      }
      case 'fx': {
        // shots and punches, so everyone sees and hears them (purely visual)
        if (now - (p.fxT || 0) < 45 || !p.alive || !Array.isArray(m.a) || !Array.isArray(m.b)) return;
        p.fxT = now;
        const v = (a) => [num(a[0], -300, 300), num(a[1], -30, 90), num(a[2], -300, 300)].map(r2);
        this.out.all({ t: 'fx', id: p.id, w: Math.round(num(m.w, 0, WEAPONS.length - 1)), a: v(m.a), b: v(m.b) }, p.id);
        return;
      }
      case 'ping': this.out.send(p.id, { t: 'pong', c: m.c }); return;
    }
  }
  tick(now = Date.now()) {
    for (const p of this.players.values()) if (p.ready && !p.alive && p.dead && now >= p.dead) { p.dead = 0; if (p.team === CRIM) this.setTeam(p, INMATE, 'died'); this.spawn(p); }
    // a stray keycard turns up now and then, so inmates always have a way out
    if (now > this.keyT) {
      this.keyT = now + 120000;
      if (this.drops.filter((d) => d.k !== 'pistol').length < 2 && this.players.size) { const s = KEY_SPOTS[Math.floor(Math.random() * KEY_SPOTS.length)]; this.drop([s[0], 0, s[1]], true); }
    }
    // broken toilets get fixed after a while; dropped pistols disappear after 90 s
    for (const tl of this.toilets) if (tl.hp <= 0 && now > tl.fix) { tl.hp = TOILET_HITS; this.out.all({ t: 'toilets', b: this.toiletState() }); }
    if (this.drops.some((d) => d.t && now > d.t)) { this.drops = this.drops.filter((d) => !d.t || now <= d.t); this.out.all({ t: 'drops', d: this.drops }); }
    // abandoned cars drive themselves home after a while
    for (const c of this.cars) {
      if (c.d) continue; c.idle += 0.1;
      const h = CARS[c.id];
      if (c.idle > 150 && Math.hypot(c.x - h[0], c.z - h[1]) > 3) { c.x = h[0]; c.z = h[1]; c.yaw = h[2]; c.spd = 0; c.idle = 0; this.out.all({ t: 'car', id: c.id, d: 0, x: c.x, z: c.z, yaw: c.yaw }); }
    }
    // health slowly comes back after 8 seconds without getting hurt
    for (const p of this.players.values()) if (p.ready && p.alive && p.hp < MAX_HP && now - (p.hitT || 0) > 8000) {
      p.hp = Math.min(MAX_HP, p.hp + 0.4);
      if (p.hp - (p.hpSent || 0) >= 5 || p.hp === MAX_HP) { p.hpSent = p.hp; this.out.all({ t: 'hp', id: p.id, hp: Math.round(p.hp), by: 0, w: -1 }); }
    }
    if (now > this.clkT) { this.clkT = now + 10000; this.out.all({ t: 'clk', clk: this.clock(now) }); }
    const ps = [];
    for (const p of this.players.values()) if (p.ready) ps.push([p.id, r2(p.pos[0]), r2(p.pos[1]), r2(p.pos[2]), r2(p.yaw), p.an, r2(p.v[0]), r2(p.v[1]), p.alive ? 1 : 0, p.w, p.f | (p.card ? 1 : 0) | (p.stun > now ? 8 : 0), p.team]);
    const cs = this.cars.filter((c) => c.d).map((c) => [c.id, r2(c.x), r2(c.z), r2(c.yaw), r2(c.spd), c.d]);
    return { t: 'snap', ps, cs };
  }
}
