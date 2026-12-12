// Johnny Disaster multiplayer server (Cloudflare Worker + one Durable Object per server).
// Deployed as the "johnny-disaster" Worker: wss://johnny-disaster.johnnygames.workers.dev/world/<n>
// There are no rooms: everyone joins world w1, and w2, w3... only fill up once the one before is full.
// The world runs the round loop (intermission -> map -> warning -> disaster -> survivors) and picks the map,
// the disasters and a random seed. Every client works out the disasters from that seed, moves itself and
// tells the world when it dies; the world decides who survived each round.

const MAX_PLAYERS = 20, TICK_MS = 100;
// index order must match MAPS and DISASTERS in games/Johnny Disaster.html
const MAPS = 8;
const DUR = [50, 55, 45, 60, 55, 50, 50, 55, 55, 50, 60]; // seconds per disaster
const PH = { inter: 18000, map: 10000, warn: 6000, end: 8000 };
const num = (v, lo, hi) => { v = +v; return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : 0; };
const r2 = (v) => Math.round(v * 100) / 100;

// keep names friendly: the site is used by kids at school
const RUDE = /f+u+c+k|sh[i1]t|b[i1]tch|c+u+n+t|n[i1]gg|f[a@]g|d[i1]ck|puss(y|ie)|c[o0]ck|slut|wh[o0]re|bastard|a+ss+h[o0]le|retard|p[o0]rn|s[e3]x|nazi|rap(e|ist)|penis|vagina|boob|tits/gi;
// control and zero-width / direction characters (built from codes so the source stays plain ASCII)
const CTRL = new RegExp('[' + [[0, 31], [127, 159], [0x200b, 0x200f], [0x202a, 0x202e]].map(([a, b]) => String.fromCharCode(a) + '-' + String.fromCharCode(b)).join('') + ']', 'g');
function cleanChat(t) {
  t = String(t || '').replace(CTRL, '').replace(/\s+/g, ' ').trim().slice(0, 120);
  // no links, no rude words (shown as #### like Roblox)
  return t.replace(/\b(https?:\/\/|www\.)\S+|\b[\w-]+\.(com|net|org|io|gg|xyz|co|uk|me|tv|app)\b\S*/gi, (w) => '#'.repeat(w.length)).replace(RUDE, (w) => '#'.repeat(w.length));
}
function cleanName(n) {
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

export class World {
  constructor(state, env) {
    this.players = new Map(); this.nextId = 1; this.timer = null;
    this.ph = 'inter'; this.phEnd = Date.now() + PH.inter; this.map = -1; this.lastMap = -1; this.dis = []; this.seed = 1; this.round = 0;
    this.q = []; // extra disasters bought from the Disaster Machine, waiting to start: [disaster, buyer name]
    this.veh = {}; this.btns = {}; // where driven vehicles were left, and Launch Land buttons pressed this round
  }
  async fetch(req) {
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('Johnny Disaster world', { status: 200 });
    const pair = new WebSocketPair(), client = pair[0], ws = pair[1];
    ws.accept();
    if (this.players.size >= MAX_PLAYERS) { ws.send(JSON.stringify({ t: 'full' })); ws.close(1000, 'full'); return new Response(null, { status: 101, webSocket: client }); }
    const p = { id: this.nextId++, ws, name: 'Player', wear: null, ready: false, surv: 0, pos: [0, 42, -110], yaw: 0, an: 0, g: 0, v: [0, 0],
      alive: true, inRound: false, car: 0, msgs: 0, msgWin: Date.now() };
    if (!this.players.size) { this.ph = 'inter'; this.phEnd = Date.now() + PH.inter; this.map = -1; this.dis = []; }
    this.players.set(p.id, p);
    ws.addEventListener('message', (e) => { try { this.onMsg(p, JSON.parse(e.data)); } catch (err) {} });
    const bye = () => this.leave(p);
    ws.addEventListener('close', bye); ws.addEventListener('error', bye);
    if (!this.timer) this.timer = setInterval(() => this.tick(), TICK_MS);
    return new Response(null, { status: 101, webSocket: client });
  }
  send(p, m) { try { p.ws.send(typeof m === 'string' ? m : JSON.stringify(m)); } catch (e) {} }
  all(m, except) { const s = JSON.stringify(m); for (const p of this.players.values()) if (p.ready && p !== except) this.send(p, s); }
  pub(p) { return { id: p.id, name: p.name, wear: p.wear, surv: p.surv, pos: p.pos, yaw: p.yaw, alive: p.alive }; }
  phase(extra) { return Object.assign({ t: 'ph', ph: this.ph, left: Math.max(0, this.phEnd - Date.now()), map: this.map, dis: this.ph === 'warn' ? this.dis.concat(this.q.map((x) => x[0])) : this.ph === 'dis' || this.ph === 'end' ? this.dis : [], seed: this.seed, round: this.round }, extra || {}); }
  pubQ() { return this.q.map((x) => [x[0], x[1]]); }
  leave(p) {
    if (!this.players.has(p.id)) return;
    this.players.delete(p.id);
    if (p.ready) this.all({ t: 'leave', id: p.id });
    if (!this.players.size && this.timer) { clearInterval(this.timer); this.timer = null; }
  }
  onMsg(p, m) {
    const now = Date.now();
    if (now - p.msgWin > 1000) { p.msgWin = now; p.msgs = 0; }
    if (++p.msgs > 40) return;
    if (!m || typeof m.t !== 'string') return;
    if (m.t === 'hello' && !p.ready) {
      p.name = cleanName(m.name); p.wear = cleanWear(m.wear); p.surv = Math.round(num(m.surv, 0, 1e6)); p.ready = true;
      const taken = new Set([...this.players.values()].filter((o) => o !== p && o.ready).map((o) => o.name.toLowerCase()));
      if (taken.has(p.name.toLowerCase())) { let i = 2; while (taken.has((p.name.slice(0, 15) + ' ' + i).toLowerCase())) i++; p.name = p.name.slice(0, 15) + ' ' + i; }
      this.send(p, { t: 'welcome', id: p.id, name: p.name, players: [...this.players.values()].filter((o) => o.ready).map((o) => this.pub(o)), ph: this.phase(), q: this.pubQ(), veh: this.veh, btns: Object.keys(this.btns) });
      this.all({ t: 'join', p: this.pub(p) }, p);
      return;
    }
    if (!p.ready) return;
    if (m.t === 's') {
      if (Array.isArray(m.p)) p.pos = [num(m.p[0], -400, 400), num(m.p[1], -60, 300), num(m.p[2], -400, 400)];
      if (Array.isArray(m.v)) p.v = [num(m.v[0], -60, 60), num(m.v[1], -60, 60)];
      p.yaw = num(m.y, -1e4, 1e4); p.an = Math.round(num(m.a, 0, 9)); p.g = Math.round(num(m.g, 0, 3));
      // one driver per vehicle: whoever got in first keeps it
      let c = Math.round(num(m.c, 0, 16));
      if (c && [...this.players.values()].some((o) => o !== p && o.car === c)) { c = 0; this.send(p, { t: 'taken' }); }
      p.car = c;
      if (c) this.veh[c - 1] = [r2(p.pos[0]), r2(p.pos[1]), r2(p.pos[2]), r2(p.yaw)];
      return;
    }
    if (m.t === 'die') {
      if (!p.alive) return;
      p.alive = false; p.inRound = false; p.car = 0;
      this.all({ t: 'die', id: p.id, why: Math.round(num(m.why, 0, 20)) }, p);
      return;
    }
    if (m.t === 'spawn') { p.alive = true; this.all({ t: 'spawn', id: p.id }, p); return; }
    if (m.t === 'buy') {
      // no limit on how many can stack; the client takes the Johnny Bucks once this says ok
      if (now - (p.buyT || 0) < 500) return this.send(p, { t: 'bought', ok: false });
      p.buyT = now;
      const d = this.randomExtra();
      this.q.push([d, p.name]);
      this.send(p, { t: 'bought', ok: true });
      this.all({ t: 'q', q: this.pubQ(), by: p.name, d });
      return;
    }
    if (m.t === 'btn') {
      const b = ['red', 'yellow', 'blue'].includes(m.b) ? m.b : null;
      if (!b || this.btns[b] || this.ph === 'inter') return;
      this.btns[b] = true;
      this.all({ t: 'btn', b }, p);
      return;
    }
    if (m.t === 'chat') {
      // one message a second, everyone in the room sees it (the sender too, so they see the filtered text)
      if (now - (p.chatT || 0) < 900) return;
      const text = cleanChat(m.m); if (!text) return;
      p.chatT = now;
      this.all({ t: 'chat', id: p.id, n: p.name, m: text });
      return;
    }
    if (m.t === 'ping') return this.send(p, { t: 'pong', c: m.c });
  }
  // a random disaster, preferring ones that aren't already stacked
  randomExtra() {
    const have = this.q.map((x) => x[0]).concat(this.ph === 'map' || this.ph === 'warn' ? this.dis : []);
    const n = DUR.map((_, i) => have.filter((d) => d === i).length), low = Math.min(...n), pool = n.map((c, i) => c === low ? i : -1).filter((i) => i >= 0);
    return pool[Math.floor(Math.random() * pool.length)];
  }
  next(now) {
    if (this.ph === 'inter') {
      // a map that wasn't played last time, 1 disaster (sometimes 2)
      let map = Math.floor(Math.random() * MAPS); if (map === this.lastMap) map = (map + 1 + Math.floor(Math.random() * (MAPS - 1))) % MAPS;
      this.map = this.lastMap = map;
      const a = Math.floor(Math.random() * DUR.length); this.dis = [a];
      this.veh = {}; this.btns = {};
      for (const p of this.players.values()) p.car = 0;
      if (Math.random() < 0.18) { let b = Math.floor(Math.random() * DUR.length); if (b === a) b = (b + 1) % DUR.length; this.dis.push(b); }
      this.seed = 1 + Math.floor(Math.random() * 2e9); this.round++;
      this.ph = 'map'; this.phEnd = now + PH.map;
      for (const p of this.players.values()) if (p.ready) { p.inRound = true; p.alive = true; }
    } else if (this.ph === 'map') { this.ph = 'warn'; this.phEnd = now + PH.warn; }
    else if (this.ph === 'warn') {
      this.dis = this.dis.concat(this.q.map((x) => x[0])); this.q = []; this.all({ t: 'q', q: [] });
      this.ph = 'dis'; this.phEnd = now + Math.max(...this.dis.map((d) => DUR[d])) * 1000; }
    else if (this.ph === 'dis') {
      const surv = [];
      for (const p of this.players.values()) if (p.ready && p.inRound && p.alive) { surv.push(p.id); p.surv++; }
      for (const p of this.players.values()) p.inRound = false;
      this.ph = 'end'; this.phEnd = now + PH.end;
      this.all(this.phase({ surv }));
      return;
    } else { this.ph = 'inter'; this.phEnd = now + PH.inter; this.map = -1; this.dis = []; }
    this.all(this.phase());
  }
  tick() {
    const now = Date.now();
    if (now >= this.phEnd) this.next(now);
    const ps = [];
    for (const p of this.players.values()) if (p.ready) ps.push([p.id, r2(p.pos[0]), r2(p.pos[1]), r2(p.pos[2]), r2(p.yaw), p.an, r2(p.v[0]), r2(p.v[1]), p.alive ? 1 : 0, p.g, p.car]);
    if (ps.length > 1) this.all({ t: 'snap', ps, left: Math.max(0, this.phEnd - now) });
  }
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const m = url.pathname.match(/^\/world\/(w[1-9])$/);
    if (!m) return new Response('Johnny Disaster server', { status: url.pathname === '/' ? 200 : 404, headers: { 'access-control-allow-origin': '*' } });
    return env.WORLDS.get(env.WORLDS.idFromName(m[1])).fetch(req);
  }
};
