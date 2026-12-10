// Johnny Shooter multiplayer server (Cloudflare Worker + one Durable Object per room, plus one Lobby object).
// Deployed as the "johnny-shooter" Worker: wss://johnny-shooter.johnnygames.workers.dev/room/<name>
// GET /rooms lists the public rooms (the server browser). Rooms made from "Create room" are r-<code>; the
// first player to connect with ?create=1 sets the name, privacy, player cap, kills to win and match length.
// Clients move themselves and report their hits; the room owns health, kills, killstreaks, vehicles, respawns
// and the match clock, and checks every shot against the weapon's fire rate, damage and range.

const MAX_PLAYERS = 8, KILLS_TO_WIN = 20, MATCH_MS = 300000, REPORT_MS = 5000, BREAK_MS = 12000, RESPAWN_MS = 3200, PROT_MS = 1600, TICK_MS = 66;
// index must match WEAPONS in games/Johnny Shooter.html
const WEAPONS = [
  { dmg: 15, head: 1.8, rate: 8.5, pellets: 1, range: 90 },                    // 0 J-Blaster
  { dmg: 12, head: 1.5, rate: 1.3, pellets: 9, range: 32, falloff: true },     // 1 Boom Stick
  { dmg: 90, head: 2.4, rate: 0.85, pellets: 1, range: 160 },                  // 2 Johnny Rail
  { dmg: 10, head: 1.6, rate: 13, pellets: 1, range: 45 },                     // 3 Buzz SMG
  { dmg: 38, head: 2, rate: 2.8, pellets: 1, range: 75 },                      // 4 Hand Cannon
  { dmg: 130, rate: 1.1, radius: 4.5, explosive: true, streak: 'rockets' },    // 5 Rocket Launcher (killstreak)
  { dmg: 12, head: 1.5, rate: 18, pellets: 1, range: 70, streak: 'minigun' },  // 6 Mega Minigun (killstreak)
  { dmg: 120, rate: 0.9, radius: 5, explosive: true, tank: true },             // 7 Tank cannon
  { dmg: 150, rate: 4, ram: true }                                             // 8 kart ram
];
const STREAKS = { 3: 'rockets', 5: 'minigun', 7: 'tank' };
const ROCKETS = 3, MINIGUN_MS = 25000, TANK_MS = 25000, TANK_ARMOUR = 0.35;
const KART_HP = 200, KART_BACK_MS = 12000, W_KBOOM = 9; // karts can be shot up; a destroyed kart comes back after a while
const KART_HOMES = [[8, -26, 0], [-8, 26, Math.PI], [26, -8, -Math.PI / 2], [-26, 8, Math.PI / 2]];
const SPAWNS = [[23, 23], [-23, 23], [23, -23], [-23, -23], [26, 3], [-26, -3], [3, -26], [-3, 26], [12, 12], [-12, -12], [12, -12], [-12, 12]];
const TSPAWNS = [SPAWNS.filter((s) => s[1] < 0), SPAWNS.filter((s) => s[1] > 0)]; // team deathmatch: red on -z, blue on +z
const num = (v, lo, hi) => { v = +v; return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : 0; };
const r2 = (v) => Math.round(v * 100) / 100;

// keep names and room titles friendly: the site is used by kids at school
const RUDE = /f+u+c+k|sh[i1]t|b[i1]tch|c+u+n+t|n[i1]gg|f[a@]g|d[i1]ck|puss(y|ie)|c[o0]ck|slut|wh[o0]re|bastard|a+ss+h[o0]le|retard|p[o0]rn|s[e3]x|nazi|rap(e|ist)|penis|vagina|boob|tits/gi;
const tidy = (n) => n.replace(RUDE, (w) => '*'.repeat(w.length));
// control and zero-width / direction characters (built from codes so the source stays plain ASCII)
const CTRL = new RegExp('[' + [[0, 31], [127, 159], [0x200b, 0x200f], [0x202a, 0x202e]].map(([a, b]) => String.fromCharCode(a) + '-' + String.fromCharCode(b)).join('') + ']', 'g');
function cleanChat(t) {
  t = String(t || '').replace(CTRL, '').replace(/\s+/g, ' ').trim().slice(0, 120);
  // no links, no rude words (shown as #### like Roblox)
  return t.replace(/\b(https?:\/\/|www\.)\S+|\b[\w-]+\.(com|net|org|io|gg|xyz|co|uk|me|tv|app)\b\S*/gi, (w) => '#'.repeat(w.length)).replace(RUDE, (w) => '#'.repeat(w.length));
}
function cleanName(n) {
  n = tidy(String(n || '').replace(/[^\p{L}\p{N} _.\-]/gu, '').trim().slice(0, 18));
  return n || 'Player';
}
function cleanTitle(n) {
  return tidy(String(n || '').replace(/[^\p{L}\p{N} _.!?'&\-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 28));
}
const pick = (v, opts, d) => (opts.includes(+v) ? +v : d);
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
    this.state = state; this.env = env || {}; this.players = new Map(); this.nextId = 1; this.timer = null;
    this.rid = ''; this.cfg = { name: '', host: '', pub: true, max: MAX_PLAYERS, goal: KILLS_TO_WIN, time: MATCH_MS, mode: 'ffa' }; this.ts = [0, 0];
    this.matchEnd = Date.now() + MATCH_MS; this.over = false; this.restartAt = 0; this.reportAt = 0; this.reported = '';
    this.resetKarts();
  }
  // set the room up when its first player arrives (an empty room forgets its old settings)
  configure(rid, q) {
    this.rid = rid;
    const pubN = /^pub(\d+)$/.exec(rid), tdmN = /^tdm(\d+)$/.exec(rid);
    if (pubN) { this.cfg = { name: 'Johnny Arena ' + pubN[1], host: '', pub: true, max: MAX_PLAYERS, goal: KILLS_TO_WIN, time: MATCH_MS, mode: 'ffa' }; return false; }
    if (tdmN) { this.cfg = { name: 'Team Arena ' + tdmN[1], host: '', pub: true, max: MAX_PLAYERS, goal: 30, time: MATCH_MS, mode: 'tdm' }; return false; }
    const code = rid.startsWith('r-') ? rid.slice(2).toUpperCase() : '';
    if (q && q.get('create') === '1') {
      this.cfg = { name: cleanTitle(q.get('name')) || 'Room ' + code, host: '', pub: q.get('pub') !== '0',
        max: pick(q.get('max'), [2, 4, 6, 8], MAX_PLAYERS), goal: pick(q.get('goal'), [10, 20, 30, 50], KILLS_TO_WIN),
        time: pick(q.get('time'), [3, 5, 10], 5) * 60000, mode: q.get('mode') === 'tdm' ? 'tdm' : 'ffa' };
      return true;
    }
    // joined by code with nobody inside yet: a private room with the default rules
    this.cfg = { name: 'Room ' + code, host: '', pub: false, max: MAX_PLAYERS, goal: KILLS_TO_WIN, time: MATCH_MS, mode: 'ffa' };
    return false;
  }
  roomInfo() { const c = this.cfg; return { id: this.rid, code: this.rid.startsWith('r-') ? this.rid.slice(2).toUpperCase() : '', name: c.name, host: c.host, pub: c.pub, max: c.max, goal: c.goal, time: c.time, mode: c.mode }; }
  get tdm() { return this.cfg.mode === 'tdm'; }
  // tell the lobby how this room is doing, so the server browser can list it
  report(force) {
    const L = this.env.LOBBY; if (!L || !this.rid) return;
    const now = Date.now(), n = [...this.players.values()].filter((p) => p.ready).length;
    const info = Object.assign(this.roomInfo(), { n, over: this.over, left: Math.max(0, this.matchEnd - now) });
    const key = n + '|' + this.over + '|' + info.name;
    if (!force && key === this.reported && now < this.reportAt) return;
    this.reported = key; this.reportAt = now + REPORT_MS;
    try {
      const stub = L.get(L.idFromName('lobby'));
      const r = stub.fetch('https://lobby/update', { method: 'POST', body: JSON.stringify(info) });
      if (r && r.catch) r.catch(() => {});
    } catch (e) {}
  }
  resetKarts() { this.karts = KART_HOMES.map((h, i) => ({ id: i, x: h[0], z: h[1], yaw: h[2], d: 0, hp: KART_HP, dead: false, back: 0 })); }
  kartPos(k) { const d = k.d && this.players.get(k.d); return d ? [d.pos[0], d.pos[2]] : [k.x, k.z]; }
  // damage a kart; at zero it explodes, taking the driver and anyone close with it
  kartDamage(k, dmg, by, now, wi) {
    if (!k || k.dead || this.over) return;
    const driver = k.d ? this.players.get(k.d) : null;
    if (driver && (driver === by || now < driver.prot || (this.tdm && driver.team === by.team))) return;
    k.hp = Math.max(0, k.hp - dmg);
    this.all({ t: 'khp', v: k.id, hp: Math.round(k.hp), by: by.id });
    if (k.hp > 0) return;
    const [x, z] = this.kartPos(k);
    k.dead = true; k.back = now + KART_BACK_MS; k.x = x; k.z = z; k.d = 0;
    if (driver) driver.veh = null;
    this.all({ t: 'kboom', v: k.id, by: by.id, x: r2(x), z: r2(z) });
    if (driver && driver.alive) this.damage(driver, 999, by, false, now, W_KBOOM);
    for (const t of this.players.values()) {
      if (t === driver || !t.alive || !t.ready || now < t.prot) continue;
      const d = Math.hypot(t.pos[0] - x, t.pos[2] - z); if (d > 3.5) continue;
      this.damage(t, 60 * (1 - 0.7 * d / 3.5), t === by ? t : by, false, now, W_KBOOM);
    }
  }
  vehicles() {
    const now = Date.now(), out = this.karts.map((k) => ({ v: k.id, type: 'kart', x: r2(k.x), z: r2(k.z), yaw: r2(k.yaw), d: k.d, hp: Math.round(k.hp), dead: k.dead }));
    for (const p of this.players.values()) if (p.veh && p.veh.kind === 'tank') out.push({ v: 't' + p.id, type: 'tank', d: p.id, left: Math.max(0, p.veh.until - now) });
    return out;
  }
  async fetch(req) {
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('Johnny Shooter room', { status: 200 });
    const pair = new WebSocketPair(), client = pair[0], ws = pair[1];
    ws.accept();
    let created = false;
    if (this.players.size === 0) {
      let url = null; try { url = new URL(req.url); } catch (e) {}
      const m = url && /^\/room\/([a-z0-9-]{1,24})$/i.exec(url.pathname);
      created = this.configure(m ? m[1].toLowerCase() : this.rid, url ? url.searchParams : null);
    }
    if (this.players.size >= this.cfg.max) { ws.send(JSON.stringify({ t: 'full' })); ws.close(1000, 'full'); return new Response(null, { status: 101, webSocket: client }); }
    const p = { id: this.nextId++, ws, name: 'Player', wear: null, ready: false, hp: 100, alive: false, kills: 0, deaths: 0, heads: 0,
      pos: [0, 0, 0], vel: [0, 0], yaw: 0, pitch: 0, vy: 0, w: 0, lastFire: new Float64Array(WEAPONS.length), prot: 0, respawnAt: 0,
      msgs: 0, msgWin: Date.now(), streak: 0, rockets: 0, minigunUntil: 0, tankReady: false, veh: null, booms: 0, created };
    if (this.players.size === 0) { this.matchEnd = Date.now() + this.cfg.time; this.over = false; this.resetKarts(); }
    this.players.set(p.id, p);
    ws.addEventListener('message', (e) => { try { this.onMsg(p, JSON.parse(e.data)); } catch (err) {} });
    const bye = () => this.leave(p);
    ws.addEventListener('close', bye); ws.addEventListener('error', bye);
    if (!this.timer) this.timer = setInterval(() => this.tick(), TICK_MS);
    return new Response(null, { status: 101, webSocket: client });
  }
  send(p, m) { try { p.ws.send(typeof m === 'string' ? m : JSON.stringify(m)); } catch (e) {} }
  all(m, except) { const s = JSON.stringify(m); for (const p of this.players.values()) if (p.ready && p !== except) this.send(p, s); }
  pub(p) { return { id: p.id, name: p.name, wear: p.wear, hp: p.hp, alive: p.alive, kills: p.kills, deaths: p.deaths, heads: p.heads, pos: p.pos, yaw: p.yaw, w: p.w, team: p.team }; }
  leave(p) {
    if (!this.players.has(p.id)) return;
    this.dropVehicle(p);
    this.players.delete(p.id);
    if (p.ready) this.all({ t: 'leave', id: p.id });
    if (this.cfg.host === p.name) { const next = [...this.players.values()].find((o) => o.ready); if (next) this.cfg.host = next.name; }
    this.report(true);
    if (!this.players.size && this.timer) { clearInterval(this.timer); this.timer = null; }
  }
  // leave whatever vehicle the player is in (death, leaving, round end)
  dropVehicle(p) {
    const v = p.veh; if (!v) return;
    p.veh = null;
    if (v.kind === 'kart') {
      const k = this.karts[v.k]; if (k && k.d === p.id) { k.d = 0; k.x = num(p.pos[0], -29, 29); k.z = num(p.pos[2], -29, 29); k.yaw = p.vy; this.all({ t: 'veh', v: k.id, d: 0, x: r2(k.x), z: r2(k.z), yaw: r2(k.yaw) }); }
    } else this.all({ t: 'tankEnd', id: p.id });
  }
  onMsg(p, m) {
    // flood guard: the minigun plus movement is ~35 messages a second, so 60 is well above normal play
    const now = Date.now();
    if (now - p.msgWin > 1000) { p.msgWin = now; p.msgs = 0; }
    if (++p.msgs > 60) return;
    if (!m || typeof m.t !== 'string') return;
    if (m.t === 'hello' && !p.ready) {
      p.name = cleanName(m.name); p.wear = cleanWear(m.wear); p.ready = true;
      const taken = new Set([...this.players.values()].filter((o) => o !== p && o.ready).map((o) => o.name.toLowerCase()));
      if (taken.has(p.name.toLowerCase())) { let i = 2; while (taken.has((p.name.slice(0, 15) + ' ' + i).toLowerCase())) i++; p.name = p.name.slice(0, 15) + ' ' + i; }
      if (!this.cfg.host && !/^(pub|tdm)\d+$/.test(this.rid)) this.cfg.host = p.name;
      if (this.tdm) {
        // join the smaller team (a coin flip when they're even)
        const n = [0, 0]; for (const o of this.players.values()) if (o !== p && o.ready && o.team != null) n[o.team]++;
        p.team = n[0] === n[1] ? (Math.random() < 0.5 ? 0 : 1) : n[0] < n[1] ? 0 : 1;
      } else p.team = null;
      this.send(p, { t: 'welcome', id: p.id, name: p.name, players: [...this.players.values()].filter((o) => o.ready).map((o) => this.pub(o)),
        left: Math.max(0, this.matchEnd - now), over: this.over, killsToWin: this.cfg.goal, max: this.cfg.max, veh: this.vehicles(),
        room: this.roomInfo(), created: p.created, team: p.team, ts: this.ts });
      this.all({ t: 'join', p: this.pub(p) }, p);
      this.report(true);
      if (!this.over) this.spawn(p);
      return;
    }
    if (!p.ready) return;
    if (m.t === 's') {
      if (Array.isArray(m.p)) p.pos = [num(m.p[0], -40, 40), num(m.p[1], -10, 20), num(m.p[2], -40, 40)];
      if (Array.isArray(m.v)) p.vel = [num(m.v[0], -30, 30), num(m.v[1], -30, 30)];
      p.yaw = num(m.y, -1e4, 1e4); p.pitch = num(m.pi, -1.6, 1.6); p.w = Math.round(num(m.w, 0, WEAPONS.length - 1)); p.vy = num(m.vy, -1e4, 1e4);
      return;
    }
    if (m.t === 'f') return this.onFire(p, m, now);
    if (m.t === 'x') return this.onBoom(p, m, now);
    if (m.t === 'enter') {
      const k = this.karts[Math.round(num(m.v, -1, 99))];
      if (!k || k.d || k.dead || !p.alive || p.veh || this.over) return;
      if (Math.hypot(p.pos[0] - k.x, p.pos[2] - k.z) > 5) return;
      k.d = p.id; p.veh = { kind: 'kart', k: k.id }; p.vy = k.yaw;
      this.all({ t: 'veh', v: k.id, d: p.id, x: r2(k.x), z: r2(k.z), yaw: r2(k.yaw) });
      return;
    }
    if (m.t === 'exit') { if (p.veh && p.veh.kind === 'kart') this.dropVehicle(p); return; }
    if (m.t === 'tank') {
      if (!p.tankReady || !p.alive || p.veh || this.over) return;
      p.tankReady = false; p.veh = { kind: 'tank', until: now + TANK_MS };
      this.all({ t: 'tank', id: p.id, left: TANK_MS });
      return;
    }
    if (m.t === 'chat') {
      // one message a second, everyone in the room sees it (the sender too, so they see the filtered text)
      if (now - (p.chatT || 0) < 900) return;
      const text = cleanChat(m.m); if (!text) return;
      p.chatT = now;
      this.all({ t: 'chat', id: p.id, n: p.name, m: text, tm: p.team == null ? -1 : p.team });
      return;
    }
    if (m.t === 'ping') return this.send(p, { t: 'pong', c: m.c });
  }
  // may player p use weapon wi right now?
  allowed(p, wi, now) {
    const W = WEAPONS[wi];
    if (W.tank) return !!(p.veh && p.veh.kind === 'tank');
    if (p.veh && p.veh.kind === 'tank') return false;
    if (W.ram) return !!(p.veh && p.veh.kind === 'kart');
    if (W.streak === 'rockets') return p.rockets > 0;
    if (W.streak === 'minigun') return now < p.minigunUntil;
    return true;
  }
  onFire(p, m, now) {
    if (!p.alive || this.over) return;
    const wi = Math.round(num(m.w, 0, WEAPONS.length - 1)), W = WEAPONS[wi];
    if (!this.allowed(p, wi, now)) return;
    if (now - p.lastFire[wi] < 1000 / W.rate * 0.7) return; // faster than the gun can fire
    p.lastFire[wi] = now;
    if (W.ram) {
      // ramming someone with a kart: the target has to be right next to the driver
      const t = this.players.get(Math.round(num(m.h && m.h[0] && m.h[0].id, 0, 1e6)));
      if (!t || t === p || !t.alive || now < t.prot || (this.tdm && t.team === p.team)) return;
      if (Math.hypot(t.pos[0] - p.pos[0], t.pos[2] - p.pos[2]) > 4.5 || Math.hypot(p.vel[0], p.vel[1]) < 6) return;
      this.damage(t, W.dmg, p, false, now, wi);
      return;
    }
    if (!W.tank) p.w = wi;
    const ends = Array.isArray(m.e) ? m.e.slice(0, 4).filter(Array.isArray).map((e) => [r2(num(e[0], -80, 80)), r2(num(e[1], -5, 40)), r2(num(e[2], -80, 80))]) : [];
    this.all({ t: 'shot', id: p.id, w: wi, e: ends }, p);
    if (W.explosive) {
      if (W.streak === 'rockets') p.rockets--;
      p.booms = Math.min(4, p.booms + 1); // the explosion arrives as its own message when the rocket lands
      return;
    }
    if (!Array.isArray(m.h)) return;
    let pelletsLeft = W.pellets;
    const dealt = new Map();
    for (const h of m.h.slice(0, 9)) {
      if (h && h.k != null) {
        // pellets that hit a kart
        const k = this.karts[Math.round(num(h.k, -1, 99))], n = Math.min(pelletsLeft, Math.max(1, Math.round(num(h.n, 1, 9))));
        if (!k || k.dead || n <= 0) continue;
        pelletsLeft -= n;
        const [kx, kz] = this.kartPos(k), d = Math.hypot(kx - p.pos[0], kz - p.pos[2]);
        if (d > W.range + 6) continue;
        let dmg = W.dmg * n; if (W.falloff) dmg *= Math.max(0.25, Math.min(1, 1.25 - d / 22));
        this.kartDamage(k, dmg, p, now, wi);
        continue;
      }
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
    for (const [t, x] of dealt) this.damage(t, x.dmg, p, x.head, now, wi);
  }
  // a rocket or tank shell landed: splash damage worked out from the room's own idea of where everyone is
  onBoom(p, m, now) {
    if (p.booms <= 0 || !Array.isArray(m.p)) return;
    p.booms--;
    const wi = Math.round(num(m.w, 0, WEAPONS.length - 1)), W = WEAPONS[wi];
    if (!W.explosive) return;
    const x = num(m.p[0], -40, 40), y = num(m.p[1], -2, 25), z = num(m.p[2], -40, 40);
    if (Math.hypot(x - p.pos[0], z - p.pos[2]) > 170) return;
    this.all({ t: 'boom', id: p.id, w: wi, p: [r2(x), r2(y), r2(z)] }, p);
    for (const k of this.karts) {
      if (k.dead) continue;
      const [kx, kz] = this.kartPos(k), d = Math.hypot(kx - x, 0.6 - y, kz - z);
      if (d < W.radius + 1) this.kartDamage(k, W.dmg * 1.3 * (1 - 0.7 * Math.min(1, d / W.radius)), p, now, wi);
    }
    for (const t of this.players.values()) {
      if (t === p || !t.alive || !t.ready || now < t.prot) continue;
      const d = Math.hypot(t.pos[0] - x, t.pos[1] + 0.9 - y, t.pos[2] - z);
      if (d >= W.radius) continue;
      this.damage(t, W.dmg * (1 - 0.7 * d / W.radius), p, false, now, wi);
    }
  }
  damage(t, dmg, by, head, now, wi) {
    if (!t.alive || this.over) return;
    if (this.tdm && by !== t && by.team === t.team) return; // no friendly fire
    if (t.veh && t.veh.kind === 'tank') dmg *= TANK_ARMOUR;
    t.hp = Math.max(0, t.hp - dmg);
    this.all({ t: 'hit', by: by.id, to: t.id, dmg: Math.round(dmg), hp: Math.round(t.hp), head: !!head, w: wi });
    if (t.hp > 0) return;
    t.alive = false; t.deaths++; t.respawnAt = now + RESPAWN_MS;
    t.streak = 0; t.rockets = 0; t.minigunUntil = 0; t.tankReady = false;
    this.dropVehicle(t);
    const self = by === t;
    if (!self) { by.kills++; if (head) by.heads++; by.streak++; if (this.tdm) this.ts[by.team]++; }
    this.all({ t: 'kill', by: self ? 0 : by.id, to: t.id, head: !!head, k: by.kills, w: wi, s: by.streak, ts: this.tdm ? this.ts : undefined });
    if (self) return;
    const reward = STREAKS[by.streak];
    if (reward) {
      if (reward === 'rockets') by.rockets = ROCKETS;
      else if (reward === 'minigun') by.minigunUntil = now + MINIGUN_MS;
      else by.tankReady = true;
      this.all({ t: 'ks', id: by.id, kind: reward });
    }
    if (this.tdm ? this.ts[by.team] >= this.cfg.goal : by.kills >= this.cfg.goal) this.endMatch(now);
  }
  spawn(p) {
    const list = this.tdm ? TSPAWNS[p.team || 0] : SPAWNS;
    let best = list[0], bs = -1;
    for (const sp of list) {
      let m = 1e9;
      for (const o of this.players.values()) if (o !== p && o.alive && !(this.tdm && o.team === p.team)) m = Math.min(m, Math.hypot(o.pos[0] - sp[0], o.pos[2] - sp[1]));
      m += Math.random() * 6;
      if (m > bs) { bs = m; best = sp; }
    }
    p.pos = [best[0], 0, best[1]]; p.hp = 100; p.alive = true; p.prot = Date.now() + PROT_MS;
    this.all({ t: 'spawn', id: p.id, p: p.pos });
  }
  endMatch(now) {
    if (this.over) return;
    this.over = true; this.restartAt = now + BREAK_MS;
    for (const p of this.players.values()) this.dropVehicle(p);
    const board = [...this.players.values()].filter((p) => p.ready).map((p) => [p.id, p.kills, p.deaths, p.heads]).sort((a, b) => b[1] - a[1] || a[2] - b[2]);
    this.all({ t: 'end', board, next: BREAK_MS, ts: this.tdm ? this.ts : undefined, win: this.tdm ? (this.ts[0] === this.ts[1] ? -1 : this.ts[1] > this.ts[0] ? 1 : 0) : undefined });
    this.report(true);
  }
  tick() {
    const now = Date.now();
    if (!this.over && now >= this.matchEnd) this.endMatch(now);
    if (this.over && now >= this.restartAt) {
      this.over = false; this.matchEnd = now + this.cfg.time; this.resetKarts(); this.ts = [0, 0];
      for (const p of this.players.values()) { p.kills = p.deaths = p.heads = 0; p.alive = false; p.streak = 0; p.rockets = 0; p.minigunUntil = 0; p.tankReady = false; p.veh = null; p.booms = 0; }
      this.all({ t: 'start', left: this.cfg.time, veh: this.vehicles() });
      this.report(true);
      for (const p of this.players.values()) if (p.ready) this.spawn(p);
    }
    for (const k of this.karts) if (k.dead && now >= k.back) {
      const h = KART_HOMES[k.id]; k.dead = false; k.hp = KART_HP; k.d = 0; k.x = h[0]; k.z = h[1]; k.yaw = h[2];
      this.all({ t: 'veh', v: k.id, d: 0, x: k.x, z: k.z, yaw: r2(k.yaw), hp: KART_HP, back: 1 });
    }
    const ps = [];
    for (const p of this.players.values()) {
      if (!p.ready) continue;
      if (p.veh && p.veh.kind === 'tank' && now >= p.veh.until) this.dropVehicle(p);
      if (!p.alive && !this.over && p.respawnAt && now >= p.respawnAt) { p.respawnAt = 0; this.spawn(p); }
      ps.push([p.id, r2(p.pos[0]), r2(p.pos[1]), r2(p.pos[2]), r2(p.yaw), r2(p.pitch), p.w, p.alive ? 1 : 0, r2(p.vel[0]), r2(p.vel[1]), r2(p.vy)]);
    }
    if (ps.length > 1) this.all({ t: 'snap', ps, left: Math.max(0, this.matchEnd - now) });
    if (now >= this.reportAt) this.report(true);
  }
}

// One Lobby object keeps the list of public rooms. Rooms report every few seconds while anyone is in them,
// so a room that stops reporting (closed, crashed) drops off the list on its own.
export class Lobby {
  constructor(state, env) { this.rooms = new Map(); }
  async fetch(req) {
    const url = new URL(req.url), now = Date.now();
    if (req.method === 'POST' && url.pathname === '/update') {
      let r = null; try { r = await req.json(); } catch (e) {}
      if (!r || typeof r.id !== 'string') return new Response('bad', { status: 400 });
      if (!r.n || !r.pub) this.rooms.delete(r.id); else this.rooms.set(r.id, Object.assign(r, { at: now }));
      return new Response('ok');
    }
    const list = [];
    for (const [id, r] of this.rooms) {
      if (now - r.at > 16000) { this.rooms.delete(id); continue; }
      list.push({ id: r.id, code: r.code, name: r.name, host: r.host, n: r.n, max: r.max, goal: r.goal, time: r.time, mode: r.mode || 'ffa', over: !!r.over, left: Math.max(0, r.left - (now - r.at)) });
    }
    list.sort((a, b) => (b.n < b.max) - (a.n < a.max) || b.n - a.n || a.name.localeCompare(b.name));
    return new Response(JSON.stringify({ rooms: list.slice(0, 60) }), { headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'cache-control': 'no-store' } });
  }
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === '/rooms') {
      if (!env.LOBBY) return new Response('{"rooms":[]}', { headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' } });
      return env.LOBBY.get(env.LOBBY.idFromName('lobby')).fetch('https://lobby/list');
    }
    const m = url.pathname.match(/^\/room\/([a-z0-9-]{1,24})$/i);
    if (!m) return new Response('Johnny Shooter server', { status: url.pathname === '/' ? 200 : 404, headers: { 'access-control-allow-origin': '*' } });
    const id = env.ROOMS.idFromName(m[1].toLowerCase());
    return env.ROOMS.get(id).fetch(req);
  }
};
