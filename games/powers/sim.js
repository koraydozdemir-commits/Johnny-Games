// Johnny Powers rules. Shared by the multiplayer server (workers/johnny-powers/worker.js) and the
// offline mode in games/Johnny Powers.html, so online and offline play by exactly the same rules.
// The Sim owns stats, training, health, knockouts, reputation, quests and meteors. Clients move themselves.

export const STATS = [
  { k: 'fists', name: 'Strength', icon: '👊', c: '#ff6b4a' },
  { k: 'grit', name: 'Endurance', icon: '🛡️', c: '#4ad991' },
  { k: 'mind', name: 'Mind', icon: '🧠', c: '#c58bff' },
  { k: 'speed', name: 'Speed', icon: '⚡', c: '#ffd84a' },
  { k: 'leap', name: 'Jump', icon: '🦘', c: '#57c7ff' }
];
export const SAFE_R = 22, ISLAND = 165, MAX_HP = 100, RESPAWN_MS = 4000, NEWBIE = 500;
export const METEOR_EVERY = 150000, METEOR_LIFE = 50000, METEOR_REACH = 9;
// training spots. punch: hit the thing. pool: just stand in it (hurts below req). mind: meditate on it.
export const SPOTS = [
  { id: 'bags', t: 'punch', stat: 'fists', name: 'Punch Bags', x: -40, z: 0, y: 0, r: 8, req: 0, m: 2 },
  { id: 'tyres', t: 'punch', stat: 'fists', name: 'Scrapyard Tyres', x: -96, z: -26, y: 0, r: 9, req: 150, m: 8 },
  { id: 'spike', t: 'punch', stat: 'fists', name: 'The Big Spike', x: 0, z: -105, y: 0, r: 8, req: 5000, m: 40 },
  { id: 'ice', t: 'pool', stat: 'grit', name: 'Ice Bath', x: 40, z: 0, y: 0, r: 6, req: 0, m: 2 },
  { id: 'sea', t: 'pool', stat: 'grit', name: 'Freezing Cove', x: 112, z: 28, y: 0, r: 11, req: 150, m: 8 },
  { id: 'fryer', t: 'pool', stat: 'grit', name: 'Chipper Vat', x: 82, z: -72, y: 0, r: 8, req: 4000, m: 35 },
  { id: 'reactor', t: 'pool', stat: 'grit', name: 'Lava Crater', x: 112, z: -108, y: 0, r: 9, req: 80000, m: 140 },
  { id: 'garden', t: 'mind', stat: 'mind', name: 'Quiet Garden', x: 0, z: 42, y: 0, r: 8, req: 0, m: 2 },
  { id: 'hill', t: 'mind', stat: 'mind', name: 'Lookout Hill', x: -84, z: 82, y: 6, r: 8, req: 150, m: 8 },
  { id: 'roof', t: 'mind', stat: 'mind', name: 'Tower Roof', x: 74, z: 82, y: 26, r: 8, req: 4000, m: 35 },
  { id: 'sky', t: 'mind', stat: 'mind', name: 'Sky Ring', x: -30, z: -30, y: 62, r: 10, req: 50000, m: 140 },
  { id: 'track', t: 'run', stat: 'speed', name: 'Running Track', x: 0, z: 112, y: 0, r: 30, req: 0, m: 3 },
  { id: 'tramp', t: 'jump', stat: 'leap', name: 'Trampolines', x: 36, z: 36, y: 0, r: 8, req: 0, m: 4 }
];
export const SPOT = Object.fromEntries(SPOTS.map((s) => [s.id, s]));
export const POWERS = [
  { id: 'blast', name: 'Energy Blast', icon: '☄️', need: { mind: 100 } },
  { id: 'dash', name: 'Dash', icon: '💨', need: { speed: 250 } },
  { id: 'fly', name: 'Flight', icon: '🕊️', need: { leap: 800, mind: 800 } },
  { id: 'warp', name: 'Map Warp', icon: '🌀', need: { speed: 3000 } },
  { id: 'vanish', name: 'Vanish', icon: '👻', need: { mind: 8000 } },
  { id: 'slam', name: 'Meteor Slam', icon: '💥', need: { fists: 15000 } }
];
export const has = (st, id) => Object.entries(POWERS.find((p) => p.id === id).need).every(([k, v]) => st[k] >= v);
export const RANKS = [[0, 'Nobody', '#cfd6e4'], [500, 'Local Legend', '#7ee08a'], [5000, 'Hero of the Estate', '#57c7ff'], [50000, 'City Guardian', '#c58bff'], [500000, 'Titan', '#ffb02e'], [5000000, 'Unreal', '#ff4d6d'], [50000000, 'Final Boss', '#ffffff']];
export const total = (st) => st.fists + st.grit + st.mind + st.speed + st.leap;
export const rankOf = (t) => { let i = 0; for (let j = 0; j < RANKS.length; j++) if (t >= RANKS[j][0]) i = j; return i; };
export const awakenCost = (n) => 100000 * Math.pow(5, n);
// Coach Johnny's goals, in order. spot: where the arrow points.
export const QUESTS = [
  { text: 'Punch the bags', stat: 'fists', n: 30, spot: 'bags', give: 20 },
  { text: 'Sit in the Ice Bath', stat: 'grit', n: 60, spot: 'ice', give: 30 },
  { text: 'Meditate in the Quiet Garden', stat: 'mind', n: 100, spot: 'garden', give: 40 },
  { text: 'Run the track', stat: 'speed', n: 250, spot: 'track', give: 80 },
  { text: 'Hit the Scrapyard Tyres', stat: 'fists', n: 500, spot: 'tyres', give: 150 },
  { text: 'Brave the Freezing Cove', stat: 'grit', n: 800, spot: 'sea', give: 200 },
  { text: 'Bounce on the trampolines', stat: 'leap', n: 800, spot: 'tramp', give: 200 },
  { text: 'Train your Mind until you can fly', stat: 'mind', n: 1500, spot: 'hill', give: 400 },
  { text: 'Become strong enough for the Big Spike', stat: 'fists', n: 5000, spot: 'tyres', give: 1500 },
  { text: 'Take on the Big Spike', stat: 'fists', n: 25000, spot: 'spike', give: 5000 },
  { text: 'Reach the Tower Roof and focus', stat: 'mind', n: 50000, spot: 'roof', give: 10000 },
  { text: 'Survive the Lava Crater', stat: 'grit', n: 200000, spot: 'reactor', give: 40000 }
];
// Game passes, bought with Johnny Bucks
export const PASSES = {
  double: { name: 'Double Gains', icon: '✌️', price: 1500, desc: 'All your training counts twice.' },
  auto: { name: 'Auto Train', icon: '🤖', price: 900, desc: 'Keeps punching or meditating by itself while you stand on a spot.' },
  gold: { name: 'Gold Aura', icon: '🌟', price: 700, desc: 'A golden glow and gold blasts. Looks only.' }
};
// Tokens buy a multiplier for one stat at a time: each step doubles it (same ladder as SPTS)
export const COSTS = [100, 200, 500, 1000, 2000, 5000, 10000, 20000, 35000, 50000, 100000, 200000, 500000, 1e6, 2e6, 5e6, 1e7, 2e7, 5e7, 1e8];
export const TOKENS_PER_MIN = 50, KO_TOKENS = 25, METEOR_TOKENS = 3;
export const QUEST_TOKENS = [20, 30, 50, 100, 150, 200, 250, 500, 750, 1000, 2000, 5000];
// time spent outside the plaza also finishes a daily and a weekly goal
export const TIMED = { day: { name: 'Daily', secs: 600, tokens: 100, ms: 864e5 }, week: { name: 'Weekly', secs: 3600, tokens: 1000, ms: 6048e5 } };
export const fmtN = (n) => { n = Math.floor(n); const u = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi']; let i = 0; while (n >= 1000 && i < u.length - 1) { n /= 1000; i++; } return i ? (n < 10 ? n.toFixed(2) : n < 100 ? n.toFixed(1) : Math.floor(n)) + u[i] : '' + n; };

const num = (v, lo, hi) => { v = +v; return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : 0; };
const RUDE = /f+u+c+k|sh[i1]t|b[i1]tch|c+u+n+t|n[i1]gg|f[a@]g|d[i1]ck|puss(y|ie)|c[o0]ck|slut|wh[o0]re|bastard|a+ss+h[o0]le|retard|p[o0]rn|s[e3]x|nazi|rap(e|ist)|penis|vagina|boob|tits/gi;
const clean = (t, n) => String(t || '').replace(/[\u0000-\u001f\u007f-\u009f​-‏‪-‮]/g, '').replace(/\s+/g, ' ').trim().slice(0, n).replace(RUDE, (w) => '*'.repeat(w.length));
function cleanWear(w) {
  if (!w || typeof w !== 'object') return null;
  const s = (v) => typeof v === 'string' ? v.slice(0, 24) : undefined;
  const o = { skin: s(w.skin), face: s(w.face), hair: s(w.hair), hat: s(w.hat), shirt: s(w.shirt), pants: s(w.pants), acc: Array.isArray(w.acc) ? w.acc.slice(0, 6).map(s).filter(Boolean) : [] };
  if (o.skin && !/^#[0-9a-f]{6}$/i.test(o.skin)) o.skin = undefined;
  return o;
}
const BOTS = [['Turbo Tim', 40], ['Big Brick', 900], ['Laser Lisa', 6000], ['Mega Mo', 200], ['Dizzy Dan', 0], ['Zappy Zoe', 2500], ['Noob Ned', 10]];

export class Sim {
  // out.send(id, msg) to one player, out.all(msg, exceptId) to everyone who is ready
  constructor(out, opts = {}) {
    this.out = out; this.players = new Map(); this.nextId = 1; this.max = opts.max || 24;
    this.meteor = null; this.nextMeteor = Date.now() + (opts.firstMeteor || 60000); this.last = Date.now(); this.meT = 0;
  }
  join() {
    if (this.players.size >= this.max) return null;
    const p = { id: this.nextId++, name: 'Player', wear: null, ready: false, alive: true, hp: MAX_HP, pos: [0, 0, 8], yaw: 0, an: 0, fly: 0, hidden: 0,
      st: { fists: 0, grit: 0, mind: 0, speed: 0, leap: 0 }, rep: 0, awaken: 0, quest: 0, kos: 0, tokens: 0, tm: { fists: 0, grit: 0, mind: 0, speed: 0, leap: 0 }, out: 0, day: { id: 0, s: 0 }, week: { id: 0, s: 0 }, passes: {}, mode: '', dead: 0, hurtT: 0, punchT: 0, blastT: 0, slamT: 0, jumpT: 0, chatT: 0, msgs: 0, msgWin: 0, bot: false };
    this.players.set(p.id, p); return p;
  }
  leave(id) { const p = this.players.get(id); if (!p) return; this.players.delete(id); if (p.ready) this.out.all({ t: 'leave', id }); }
  addBots(n) {
    for (let i = 0; i < n; i++) {
      const p = this.join(); if (!p) return; const [name, base] = BOTS[i % BOTS.length];
      p.bot = true; p.ready = true; p.name = name; p.botSeed = i;
      for (const s of STATS) p.st[s.k] = Math.floor(base * (0.6 + Math.random() * 0.8));
      const a = i / n * 6.283; p.pos = [Math.cos(a) * 12, 0, Math.sin(a) * 12];
      this.out.all({ t: 'join', p: this.pub(p) }, p.id);
    }
  }
  pub(p) { return { id: p.id, name: p.name, wear: p.wear, pos: p.pos, yaw: p.yaw, bot: p.bot, alive: p.alive, pw: total(p.st), rep: p.rep, gold: !!p.passes.gold, seed: p.botSeed || 0 }; }
  me(p) { this.out.send(p.id, { t: 'me', st: p.st, tokens: p.tokens, tm: p.tm, out: p.out, day: p.day, week: p.week, rep: p.rep, awaken: p.awaken, quest: p.quest, kos: p.kos, hp: Math.round(p.hp) }); }
  mult(p) { return (1 + p.awaken * 0.75) * (p.passes.double ? 2 : 1); }
  spotAt(p, type) {
    const [x, y, z] = p.pos;
    return SPOTS.find((s) => s.t === type && Math.hypot(x - s.x, z - s.z) < s.r && Math.abs(y - s.y) < (type === 'mind' ? 4 : 7));
  }
  nearMeteor(p) { const m = this.meteor; return m && Math.hypot(p.pos[0] - m.x, p.pos[2] - m.z) < METEOR_REACH && p.pos[1] < 8; }
  gain(p, k, spotM, quiet) {
    const v = spotM * this.mult(p) * Math.pow(2, p.tm[k]);
    p.st[k] = Math.min(1e18, p.st[k] + v);
    if (!quiet && !p.bot) this.out.send(p.id, { t: 'gain', k, v });
    const q = QUESTS[p.quest];
    if (q && p.st[q.stat] >= q.n && !p.bot) {
      p.tokens += QUEST_TOKENS[p.quest]; const tk = QUEST_TOKENS[p.quest]; p.quest++; p.st[q.stat] += q.give * this.mult(p);
      this.out.send(p.id, { t: 'quest', text: q.text, give: q.give * this.mult(p), stat: q.stat, tokens: tk }); this.me(p);
    }
  }
  msg(id, m) {
    const p = this.players.get(id); if (!p || !m || typeof m.t !== 'string') return;
    const now = Date.now();
    if (now - p.msgWin > 1000) { p.msgWin = now; p.msgs = 0; }
    if (++p.msgs > 45) return;
    if (m.t === 'hello' && !p.ready) {
      p.name = clean(m.name, 18) || 'Player'; p.wear = cleanWear(m.wear); p.passes = this.passes(m.passes);
      // progress is saved on the player's device
      const s = m.save && typeof m.save === 'object' ? m.save : {};
      for (const x of STATS) p.st[x.k] = num(s.st && s.st[x.k], 0, 1e18);
      p.rep = num(s.rep, -100, 100) | 0; p.awaken = num(s.awaken, 0, 20) | 0; p.quest = num(s.quest, 0, QUESTS.length) | 0; p.kos = num(s.kos, 0, 1e9) | 0;
      p.tokens = num(s.tokens, 0, 1e12); p.out = num(s.out, 0, 60);
      for (const x of STATS) p.tm[x.k] = num(s.tm && s.tm[x.k], 0, COSTS.length) | 0;
      for (const k in TIMED) p[k] = { id: num(s[k] && s[k].id, 0, 1e9) | 0, s: num(s[k] && s[k].s, 0, TIMED[k].secs) };
      p.ready = true;
      this.out.send(p.id, { t: 'welcome', id: p.id, players: [...this.players.values()].filter((q) => q.ready).map((q) => this.pub(q)), meteor: this.meteor });
      this.me(p); this.out.all({ t: 'join', p: this.pub(p) }, p.id); return;
    }
    if (!p.ready) return;
    if (m.t === 's') {
      if (!p.alive || !Array.isArray(m.p)) return;
      const old = p.pos; p.pos = [num(m.p[0], -200, 200), num(m.p[1], -5, 140), num(m.p[2], -200, 200)];
      p.yaw = num(m.y, -10, 10); p.an = num(m.a, 0, 9) | 0; p.fly = m.f ? 1 : 0; p.mode = m.m === 'med' || m.m === 'push' ? m.m : '';
      p.hidden = m.h && has(p.st, 'vanish') ? 1 : 0;
      // speed trains by covering ground
      p.run = (p.run || 0) + Math.min(6, Math.hypot(p.pos[0] - old[0], p.pos[2] - old[2]));
      if (p.run >= 8) { p.run -= 8; const t = this.spotAt(p, 'run'); this.gain(p, 'speed', t ? t.m : 1); }
    } else if (m.t === 'jump') {
      if (now - p.jumpT < 450 || !p.alive) return; p.jumpT = now;
      const s = this.spotAt(p, 'jump'); this.gain(p, 'leap', s ? s.m : 1);
    } else if (m.t === 'punch') {
      if (now - p.punchT < 280 || !p.alive) return; p.punchT = now; p.hidden = 0;
      this.out.all({ t: 'fx', k: 'punch', id: p.id }, p.id);
      const tgt = this.players.get(m.id);
      if (tgt && this.dist(p, tgt) < 5.5 && this.canFight(p, tgt)) return this.hit(p, tgt, 12 * Math.sqrt((p.st.fists + 10) / (tgt.st.grit + 10)));
      if (this.nearMeteor(p)) { p.tokens += METEOR_TOKENS; return this.gain(p, 'fists', 60); }
      const s = this.spotAt(p, 'punch');
      if (s && p.st.fists < s.req) return this.note(p, 'Needs ' + fmtN(s.req) + ' Strength', 1);
      this.gain(p, 'fists', s ? s.m : 1);
    } else if (m.t === 'blast') {
      if (now - p.blastT < 700 || !p.alive || !has(p.st, 'blast') || !Array.isArray(m.to)) return; p.blastT = now; p.hidden = 0;
      this.out.all({ t: 'fx', k: 'blast', id: p.id, to: m.to.slice(0, 3).map((v) => num(v, -250, 250)) }, p.id);
      const tgt = this.players.get(m.id);
      if (tgt && this.dist(p, tgt) < 70) this.hit(p, tgt, 10 * Math.sqrt((p.st.mind + 10) / ((tgt.st.grit + tgt.st.mind) / 2 + 10)));
    } else if (m.t === 'slam') {
      if (now - p.slamT < 6000 || !p.alive || !has(p.st, 'slam')) return; p.slamT = now;
      this.out.all({ t: 'fx', k: 'slam', id: p.id }, p.id);
      for (const t of this.players.values()) if (t !== p && t.ready && this.dist(p, t) < 14) this.hit(p, t, 22 * Math.sqrt((p.st.fists + 10) / (t.st.grit + 10)));
    } else if (m.t === 'awaken') {
      if (total(p.st) < awakenCost(p.awaken)) return this.note(p, 'You need ' + fmtN(awakenCost(p.awaken)) + ' total power', 1);
      p.awaken++; for (const x of STATS) p.st[x.k] = 0; this.me(p);
      this.out.all({ t: 'sys', m: '🌌 ' + p.name + ' Awakened! (x' + p.awaken + ')' });
    } else if (m.t === 'buy') {
      if (!STATS.some((x) => x.k === m.k)) return;
      const cost = COSTS[p.tm[m.k]];
      if (cost === undefined || p.tokens < cost) return this.note(p, 'Not enough tokens', 1);
      p.tokens -= cost; p.tm[m.k]++; this.me(p);
    } else if (m.t === 'passes') p.passes = this.passes(m.passes);
    else if (m.t === 'chat') {
      const text = clean(m.m, 120); if (!text || now - p.chatT < 800) return; p.chatT = now;
      this.out.all({ t: 'chat', n: p.name, m: text });
    } else if (m.t === 'ping') this.out.send(p.id, { t: 'pong', c: m.c });
  }
  passes(v) { const o = {}; for (const k in PASSES) if (v && v[k]) o[k] = true; return o; }
  note(p, m, bad) { if (!p.bot) this.out.send(p.id, { t: 'note', m, bad }); }
  dist(a, b) { return Math.hypot(a.pos[0] - b.pos[0], a.pos[1] - b.pos[1], a.pos[2] - b.pos[2]); }
  safe(p) { return Math.hypot(p.pos[0], p.pos[2]) < SAFE_R && p.pos[1] < 20; }
  // newcomers and anyone in the plaza can't fight or be fought, so a punch near them still trains
  canFight(a, b) { return a !== b && b.alive && b.ready && !this.safe(a) && !this.safe(b) && total(a.st) >= NEWBIE && total(b.st) >= NEWBIE; }
  hit(by, t, dmg) {
    if (!t.alive || !t.ready || by === t) return;
    if (this.safe(by) || this.safe(t)) return this.note(by, 'No fighting in the plaza', 1);
    if (total(t.st) < NEWBIE) return this.note(by, t.name + ' is too new to fight', 1);
    if (total(by.st) < NEWBIE) return this.note(by, 'Reach ' + NEWBIE + ' power before you can fight', 1);
    dmg = Math.max(1, Math.min(100, dmg)); t.hp -= dmg; t.hurtT = Date.now(); t.foe = by.id;
    this.out.all({ t: 'hp', id: t.id, hp: Math.max(0, Math.round(t.hp)), by: by.id, dmg: Math.round(dmg) });
    if (t.hp > 0) return;
    t.alive = false; t.dead = Date.now() + RESPAWN_MS; by.kos++; by.tokens += KO_TOKENS;
    // taking down a villain is heroic; picking on someone far weaker is villainy
    if (t.rep < -10) by.rep = Math.min(100, by.rep + 12);
    else if (total(t.st) < total(by.st) / 3) by.rep = Math.max(-100, by.rep - 10);
    else by.rep = Math.min(100, by.rep + 3);
    this.out.all({ t: 'ko', id: t.id, by: by.id }); if (!by.bot) this.me(by);
  }
  // tokens for every minute spent outside the plaza, plus the daily and weekly goals
  earn(p, secs, now) {
    if (this.safe(p)) return;
    p.out += secs; if (p.out >= 60) { p.out -= 60; p.tokens += TOKENS_PER_MIN; }
    for (const k in TIMED) {
      const T = TIMED[k], id = Math.floor(now / T.ms);
      if (p[k].id !== id) p[k] = { id, s: 0 };
      if (p[k].s >= T.secs) continue;
      p[k].s += secs;
      if (p[k].s >= T.secs) { p.tokens += T.tokens; this.note(p, '🪙 ' + T.name + ' goal done: +' + T.tokens + ' tokens'); }
    }
  }
  botThink(p, dt, now) {
    let tx, tz, s;
    if (this.meteor && p.botSeed % 2 === 0) { tx = this.meteor.x + 4; tz = this.meteor.z; }
    else {
      if (!p.goal || now > p.goalT) {
        const ok = SPOTS.filter((q) => q.y === 0 && q.t !== 'run' && p.st[q.stat] >= q.req);
        p.goal = ok[(Math.random() * ok.length) | 0]; p.goalT = now + 25000 + Math.random() * 20000;
      }
      s = p.goal; const a = p.botSeed * 2.4; tx = s.x + Math.cos(a) * s.r * 0.55; tz = s.z + Math.sin(a) * s.r * 0.55;
    }
    // fight back if someone hit them recently
    const foe = now - p.hurtT < 6000 && this.players.get(p.foe);
    if (foe && foe.alive && !this.safe(foe)) { tx = foe.pos[0]; tz = foe.pos[2]; }
    const dx = tx - p.pos[0], dz = tz - p.pos[2], d = Math.hypot(dx, dz), reach = foe && foe.alive ? 3 : 0.8;
    p.pos[1] = 0;
    if (d > reach) { const v = Math.min(d, 11 * dt); p.pos[0] += dx / d * v; p.pos[2] += dz / d * v; p.yaw = Math.atan2(dx, dz); p.an = 1; return; }
    p.an = 0;
    if (now < (p.actT || 0)) return; p.actT = now + 500 + Math.random() * 400;
    if (foe && foe.alive && this.dist(p, foe) < 5) { p.an = 4; this.out.all({ t: 'fx', k: 'punch', id: p.id }); this.hit(p, foe, 8 * Math.sqrt((p.st.fists + 10) / (foe.st.grit + 10))); return; }
    if (!s) { this.out.all({ t: 'fx', k: 'punch', id: p.id }); this.gain(p, 'fists', 60, 1); return; }
    p.yaw = Math.atan2(s.x - p.pos[0], s.z - p.pos[2]);
    if (s.t === 'punch') this.out.all({ t: 'fx', k: 'punch', id: p.id });
    if (s.t === 'mind') p.an = 5;
    this.gain(p, s.stat, s.m, 1);
  }
  tick(now = Date.now()) {
    const dt = Math.min(0.3, Math.max(0, (now - this.last) / 1000)); this.last = now;
    if (!this.meteor && now >= this.nextMeteor) {
      const a = Math.random() * 6.283, r = 52 + Math.random() * 14;
      this.meteor = { x: Math.round(Math.cos(a) * r), z: Math.round(Math.sin(a) * r), end: now + METEOR_LIFE, life: METEOR_LIFE };
      this.out.all({ t: 'meteor', m: this.meteor });
    } else if (this.meteor && now >= this.meteor.end) { this.meteor = null; this.nextMeteor = now + METEOR_EVERY; this.out.all({ t: 'meteor', m: null }); }
    const half = now - this.meT > 500; if (half) this.meT = now;
    for (const p of this.players.values()) {
      if (!p.ready) continue;
      if (!p.alive) {
        if (now >= p.dead) { p.alive = true; p.hp = MAX_HP; const a = Math.random() * 6.283; p.pos = [Math.cos(a) * 9, 0, Math.sin(a) * 9]; p.goal = null; this.out.all({ t: 'spawn', id: p.id, pos: p.pos }); }
        continue;
      }
      if (p.bot) this.botThink(p, dt, now);
      if (now - p.hurtT > 4000) p.hp = Math.min(MAX_HP, p.hp + 12 * dt);
      // continuous training (twice a second)
      if (half && !p.bot) {
        const pool = this.spotAt(p, 'pool');
        if (pool) {
          if (p.st.grit < pool.req) {
            p.hp -= Math.min(30, 6 + 20 * (1 - p.st.grit / pool.req)); p.hurtT = now;
            this.note(p, 'Too harsh! Needs ' + fmtN(pool.req) + ' Endurance', 1);
            if (p.hp <= 0) { p.alive = false; p.dead = now + RESPAWN_MS; this.out.all({ t: 'ko', id: p.id, by: 0 }); continue; }
          } else this.gain(p, 'grit', pool.m * 1.5);
        }
        const still = p.an !== 1;
        if (p.mode === 'push' && still) this.gain(p, 'grit', 0.7);
        if (p.mode === 'med' && still) {
          const s = this.spotAt(p, 'mind');
          if (s && p.st.mind < s.req) this.note(p, 'Needs ' + fmtN(s.req) + ' Mind', 1);
          this.gain(p, 'mind', (s && p.st.mind >= s.req ? s.m : 1) * 1.5);
        }
      }
      if (half && !p.bot) { this.earn(p, 0.5, now); this.me(p); }
    }
    const r = (v) => Math.round(v * 100) / 100;
    return { t: 'snap', ps: [...this.players.values()].filter((p) => p.ready).map((p) => [p.id, r(p.pos[0]), r(p.pos[1]), r(p.pos[2]), r(p.yaw), p.an, p.alive ? 1 : 0, Math.round(p.hp), Math.round(total(p.st)), p.rep, p.hidden, p.fly]) };
  }
}
