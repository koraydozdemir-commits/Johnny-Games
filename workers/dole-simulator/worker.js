// Dole Simulator multiplayer server (Cloudflare Worker + one Durable Object per server).
// Deployed as the "dole-simulator" Worker: wss://dole-simulator.johnnygames.workers.dev/world/<n>
// Players pick a server (w1..w5) from the list in the game. Admins can shut one down and reopen it.
// All the game rules live in games/dole/sim.js, which the offline mode uses too.
import { Sim, verifyAdmin } from '../../games/dole/sim.js';

const MAX_PLAYERS = 24, TICK_MS = 100, SERVERS = ['w1', 'w2', 'w3', 'w4', 'w5'];

export class World {
  constructor(state, env) {
    this.socks = new Map(); this.timer = null;
    this.state = state; this.closed = false;
    this.sim = new Sim({
      send: (id, m) => this.send(id, m),
      all: (m, except) => { const s = JSON.stringify(m); for (const [id, ws] of this.socks) if (id !== except && this.sim.players.get(id)?.ready) this.raw(ws, s); }
    }, { max: MAX_PLAYERS });
    this.saveT = 0;
    // a shut server stays shut, even if Cloudflare restarts it; gangs come back too
    state.blockConcurrencyWhile(async () => {
      this.closed = !!(await state.storage.get('closed'));
      try { this.sim.importGangs(await state.storage.get('gangs')); } catch (e) {}
    });
  }
  saveGangs() { try { return this.state.storage.put('gangs', this.sim.exportGangs()); } catch (e) {} }
  raw(ws, s) { try { ws.send(s); } catch (e) {} }
  send(id, m) { const ws = this.socks.get(id); if (ws) this.raw(ws, JSON.stringify(m)); }
  info() { return { n: [...this.sim.players.values()].filter((p) => p.ready).length, max: MAX_PLAYERS, open: !this.closed }; }
  async setOpen(open) {
    this.closed = !open;
    await this.state.storage.put('closed', this.closed);
    if (open) return;
    for (const [id, ws] of this.socks) { this.send(id, { t: 'shut' }); this.sim.leave(id); try { ws.close(1000, 'shut'); } catch (e) {} }
    this.socks.clear();
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
  }
  async fetch(req) {
    const path = new URL(req.url).pathname;
    // these are only reachable from the code below: the public routes never pass them through
    if (path === '/_info') return Response.json(this.info());
    if (path === '/_open' || path === '/_close') { await this.setOpen(path === '/_open'); return Response.json(this.info()); }
    if (path === '/_act') { const b = await req.json(); return Response.json({ players: this.sim.adminAct(b.act, b.id | 0, b.n) }); }
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('Dole Simulator world', { status: 200 });
    const pair = new WebSocketPair(), client = pair[0], ws = pair[1];
    ws.accept();
    if (this.closed) { this.raw(ws, JSON.stringify({ t: 'shut' })); ws.close(1000, 'shut'); return new Response(null, { status: 101, webSocket: client }); }
    const p = this.sim.join();
    if (!p) { this.raw(ws, JSON.stringify({ t: 'full' })); ws.close(1000, 'full'); return new Response(null, { status: 101, webSocket: client }); }
    this.socks.set(p.id, ws);
    let asked = 0;
    ws.addEventListener('message', (e) => {
      try {
        const m = JSON.parse(e.data);
        if (m.t === 'adminAuth') {
          if (Date.now() - asked < 5000) return;
          asked = Date.now();
          verifyAdmin(m.cred).then((ok) => { if (!ok) return; p.admin = true; this.send(p.id, { t: 'adminok' }); });
          return;
        }
        this.sim.msg(p.id, m);
      } catch (err) {}
    });
    const bye = () => { if (!this.socks.has(p.id)) return; this.socks.delete(p.id); this.sim.leave(p.id); if (!this.socks.size && this.timer) { clearInterval(this.timer); this.timer = null; this.saveGangs(); } };
    ws.addEventListener('close', bye); ws.addEventListener('error', bye);
    if (!this.timer) this.timer = setInterval(() => this.tick(), TICK_MS);
    return new Response(null, { status: 101, webSocket: client });
  }
  tick() {
    const snap = this.sim.tick(Date.now());
    if (++this.saveT >= 300) { this.saveT = 0; this.saveGangs(); } // about every 30 s while anyone is on
    { const s = JSON.stringify(snap); for (const [id, ws] of this.socks) if (this.sim.players.get(id)?.ready) this.raw(ws, s); }
  }
}

const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST', 'access-control-allow-headers': 'content-type' };
const json = (body, status = 200) => Response.json(body, { status, headers: { ...CORS, 'cache-control': 'no-store' } });
const world = (env, w) => env.WORLDS.get(env.WORLDS.idFromName(w));
const ask = async (env, w, what) => ({ w, ...(await (await world(env, w).fetch('https://world/' + what)).json()) });

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    if (url.pathname === '/servers') return json({ servers: await Promise.all(SERVERS.map((w) => ask(env, w, '_info'))) });
    if (url.pathname === '/admin' && req.method === 'POST') {
      let b = null; try { b = await req.json(); } catch (e) {}
      const acting = b && ['list', 'give', 'forgive'].includes(b.act);
      if (!b || !SERVERS.includes(b.w) || (!acting && typeof b.open !== 'boolean')) return json({ error: 'Bad request' }, 400);
      if (!(await verifyAdmin(b.cred))) return json({ error: 'Admins only' }, 403);
      if (acting) return json(await (await world(env, b.w).fetch('https://world/_act', { method: 'POST', body: JSON.stringify({ act: b.act, id: b.id, n: b.n }) })).json());
      return json(await ask(env, b.w, b.open ? '_open' : '_close'));
    }
    const m = url.pathname.match(/^\/world\/(w[1-5])$/);
    if (!m) return new Response('Dole Simulator server', { status: url.pathname === '/' ? 200 : 404, headers: { 'access-control-allow-origin': '*' } });
    return world(env, m[1]).fetch(req);
  }
};
