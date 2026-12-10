// Johnny Shooter multiplayer server (Cloudflare Worker + one Durable Object per room).
// Deployed as the "johnny-shooter" Worker: wss://johnny-shooter.johnnygames.workers.dev/room/<name>
// Clients move themselves and report their hits; the room owns health, kills, respawns and the match clock,
// and checks every shot against the weapon's fire rate, damage and range.

const MAX_PLAYERS = 8, KILLS_TO_WIN = 20, MATCH_MS = 300000, BREAK_MS = 12000, RESPAWN_MS = 3200, PROT_MS = 1600, TICK_MS = 66;
const WEAPONS = [
  { dmg: 15, head: 1.8, rate: 8.5, pellets: 1, range: 90 },
  { dmg: 12, head: 1.5, rate: 1.3, pellets: 9, range: 32, falloff: true },
  { dmg: 90, head: 2.4, rate: 0.85, pellets: 1, range: 160 }
];
const SPAWNS = [[23, 23], [-23, 23], [23, -23], [-23, -23], [26, 3], [-26, -3], [3, -26], [-3, 26], [12, 12], [-12, -12], [12, -12], [-12, 12]];
const num = (v, lo, hi) => { v = +v; return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : 0; };
const r2 = (v) => Math.round(v * 100) / 100;

function cleanName(n) {
  n = String(n || '').replace(/[^\p{L}\p{N} _.\-]/gu, '').trim().slice(0, 18);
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

export class Room {
  constructor(state, env) {
    this.state = state; this.players = new Map(); this.nextId = 1; this.timer = null;
    this.matchEnd = Date.now() + MATCH_MS; this.over = false; this.restartAt = 0;
  }
  async fetch(req) {
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('Johnny Shooter room', { status: 200 });
    const pair = new WebSocketPair(), client = pair[0], ws = pair[1];
    ws.accept();
    if (this.players.size >= MAX_PLAYERS) { ws.send(JSON.stringify({ t: 'full' })); ws.close(1000, 'full'); return new Response(null, { status: 101, webSocket: client }); }
    const p = { id: this.nextId++, ws, name: 'Player', wear: null, ready: false, hp: 100, alive: false, kills: 0, deaths: 0, heads: 0,
      pos: [0, 0, 0], vel: [0, 0], yaw: 0, pitch: 0, w: 0, lastFire: 0, prot: 0, respawnAt: 0, msgs: 0, msgWin: Date.now() };
    if (this.players.size === 0) { this.matchEnd = Date.now() + MATCH_MS; this.over = false; }
    this.players.set(p.id, p);
    ws.addEventListener('message', (e) => { try { this.onMsg(p, JSON.parse(e.data)); } catch (err) {} });
    const bye = () => this.leave(p);
    ws.addEventListener('close', bye); ws.addEventListener('error', bye);
    if (!this.timer) this.timer = setInterval(() => this.tick(), TICK_MS);
    return new Response(null, { status: 101, webSocket: client });
  }
  send(p, m) { try { p.ws.send(typeof m === 'string' ? m : JSON.stringify(m)); } catch (e) {} }
  all(m, except) { const s = JSON.stringify(m); for (const p of this.players.values()) if (p.ready && p !== except) this.send(p, s); }
  pub(p) { return { id: p.id, name: p.name, wear: p.wear, hp: p.hp, alive: p.alive, kills: p.kills, deaths: p.deaths, heads: p.heads, pos: p.pos, yaw: p.yaw, w: p.w }; }
  leave(p) {
    if (!this.players.has(p.id)) return;
    this.players.delete(p.id);
    if (p.ready) this.all({ t: 'leave', id: p.id });
    if (!this.players.size && this.timer) { clearInterval(this.timer); this.timer = null; }
  }
  onMsg(p, m) {
    // flood guard: ~40 messages a second is far above what the game sends
    const now = Date.now();
    if (now - p.msgWin > 1000) { p.msgWin = now; p.msgs = 0; }
    if (++p.msgs > 40) return;
    if (!m || typeof m.t !== 'string') return;
    if (m.t === 'hello' && !p.ready) {
      p.name = cleanName(m.name); p.wear = cleanWear(m.wear); p.ready = true;
      // keep names unique in the room
      const taken = new Set([...this.players.values()].filter((o) => o !== p && o.ready).map((o) => o.name.toLowerCase()));
      if (taken.has(p.name.toLowerCase())) { let i = 2; while (taken.has((p.name + ' ' + i).toLowerCase())) i++; p.name = (p.name.slice(0, 15) + ' ' + i); }
      this.send(p, { t: 'welcome', id: p.id, name: p.name, players: [...this.players.values()].filter((o) => o.ready).map((o) => this.pub(o)),
        left: Math.max(0, this.matchEnd - now), over: this.over, killsToWin: KILLS_TO_WIN, max: MAX_PLAYERS });
      this.all({ t: 'join', p: this.pub(p) }, p);
      if (!this.over) this.spawn(p);
      return;
    }
    if (!p.ready) return;
    if (m.t === 's') {
      if (Array.isArray(m.p)) p.pos = [num(m.p[0], -40, 40), num(m.p[1], -10, 20), num(m.p[2], -40, 40)];
      if (Array.isArray(m.v)) p.vel = [num(m.v[0], -20, 20), num(m.v[1], -20, 20)];
      p.yaw = num(m.y, -1e4, 1e4); p.pitch = num(m.pi, -1.6, 1.6); p.w = Math.round(num(m.w, 0, 2));
      return;
    }
    if (m.t === 'f') return this.onFire(p, m, now);
    if (m.t === 'ping') return this.send(p, { t: 'pong', c: m.c });
  }
  onFire(p, m, now) {
    if (!p.alive || this.over) return;
    const wi = Math.round(num(m.w, 0, 2)), W = WEAPONS[wi];
    if (now - p.lastFire < 1000 / W.rate * 0.7) return; // faster than the gun can fire
    p.lastFire = now; p.w = wi;
    // tracers for everyone else
    const ends = Array.isArray(m.e) ? m.e.slice(0, 4).filter(Array.isArray).map((e) => [r2(num(e[0], -60, 60)), r2(num(e[1], -5, 30)), r2(num(e[2], -60, 60))]) : [];
    this.all({ t: 'shot', id: p.id, w: wi, e: ends }, p);
    if (!Array.isArray(m.h)) return;
    let pelletsLeft = W.pellets;
    const dealt = new Map();
    for (const h of m.h.slice(0, 9)) {
      const t = this.players.get(Math.round(num(h && h.id, 0, 1e6)));
      const n = Math.min(pelletsLeft, Math.max(1, Math.round(num(h && h.n, 1, 9))));
      if (!t || t === p || !t.alive || !t.ready || now < t.prot || n <= 0) continue;
      pelletsLeft -= n;
      const d = Math.hypot(t.pos[0] - p.pos[0], t.pos[1] - p.pos[1], t.pos[2] - p.pos[2]);
      if (d > W.range + 6) continue;
      let dmg = W.dmg * (h.head ? W.head : 1) * n;
      if (W.falloff) dmg *= Math.max(0.25, Math.min(1, 1.25 - d / 22));
      const prev = dealt.get(t) || { dmg: 0, head: false };
      dealt.set(t, { dmg: prev.dmg + dmg, head: prev.head || !!h.head });
    }
    for (const [t, x] of dealt) this.damage(t, x.dmg, p, x.head, now);
  }
  damage(t, dmg, by, head, now) {
    if (!t.alive) return;
    t.hp = Math.max(0, t.hp - dmg);
    this.all({ t: 'hit', by: by.id, to: t.id, dmg: Math.round(dmg), hp: Math.round(t.hp), head: !!head });
    if (t.hp > 0) return;
    t.alive = false; t.deaths++; t.respawnAt = now + RESPAWN_MS;
    by.kills++; if (head) by.heads++;
    this.all({ t: 'kill', by: by.id, to: t.id, head: !!head, k: by.kills });
    if (by.kills >= KILLS_TO_WIN) this.endMatch(now);
  }
  spawn(p) {
    let best = SPAWNS[0], bs = -1;
    for (const sp of SPAWNS) {
      let m = 1e9;
      for (const o of this.players.values()) if (o !== p && o.alive) m = Math.min(m, Math.hypot(o.pos[0] - sp[0], o.pos[2] - sp[1]));
      m += Math.random() * 6;
      if (m > bs) { bs = m; best = sp; }
    }
    p.pos = [best[0], 0, best[1]]; p.hp = 100; p.alive = true; p.prot = Date.now() + PROT_MS;
    this.all({ t: 'spawn', id: p.id, p: p.pos });
  }
  endMatch(now) {
    if (this.over) return;
    this.over = true; this.restartAt = now + BREAK_MS;
    const board = [...this.players.values()].filter((p) => p.ready).map((p) => [p.id, p.kills, p.deaths, p.heads]).sort((a, b) => b[1] - a[1] || a[2] - b[2]);
    this.all({ t: 'end', board, next: BREAK_MS });
  }
  tick() {
    const now = Date.now();
    if (!this.over && now >= this.matchEnd) this.endMatch(now);
    if (this.over && now >= this.restartAt) {
      this.over = false; this.matchEnd = now + MATCH_MS;
      for (const p of this.players.values()) { p.kills = p.deaths = p.heads = 0; p.alive = false; }
      this.all({ t: 'start', left: MATCH_MS });
      for (const p of this.players.values()) if (p.ready) this.spawn(p);
    }
    const ps = [];
    for (const p of this.players.values()) {
      if (!p.ready) continue;
      if (!p.alive && !this.over && p.respawnAt && now >= p.respawnAt) { p.respawnAt = 0; this.spawn(p); }
      ps.push([p.id, r2(p.pos[0]), r2(p.pos[1]), r2(p.pos[2]), r2(p.yaw), r2(p.pitch), p.w, p.alive ? 1 : 0, r2(p.vel[0]), r2(p.vel[1])]);
    }
    if (ps.length > 1) this.all({ t: 'snap', ps, left: Math.max(0, this.matchEnd - now) });
  }
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const m = url.pathname.match(/^\/room\/([a-z0-9-]{1,24})$/i);
    if (!m) return new Response('Johnny Shooter server', { status: url.pathname === '/' ? 200 : 404, headers: { 'access-control-allow-origin': '*' } });
    const id = env.ROOMS.idFromName(m[1].toLowerCase());
    return env.ROOMS.get(id).fetch(req);
  }
};
