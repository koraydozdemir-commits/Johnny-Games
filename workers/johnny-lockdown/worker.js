// Johnny Lockdown multiplayer server (Cloudflare Worker + one Durable Object per server).
// Deployed as the "johnny-lockdown" Worker: wss://johnny-lockdown.johnnygames.workers.dev/world/<n>
// There are no rooms: everyone joins world w1, and w2, w3... only fill up once the one before is full.
// All the game rules live in games/lockdown/sim.js, which the offline mode uses too.
import { Sim } from '../../games/lockdown/sim.js';

const MAX_PLAYERS = 24, TICK_MS = 100;

export class World {
  constructor(state, env) {
    this.socks = new Map(); this.timer = null;
    this.sim = new Sim({
      send: (id, m) => this.send(id, m),
      all: (m, except) => { const s = JSON.stringify(m); for (const [id, ws] of this.socks) if (id !== except && this.sim.players.get(id)?.ready) this.raw(ws, s); }
    }, { max: MAX_PLAYERS });
  }
  raw(ws, s) { try { ws.send(s); } catch (e) {} }
  send(id, m) { const ws = this.socks.get(id); if (ws) this.raw(ws, JSON.stringify(m)); }
  async fetch(req) {
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('Johnny Lockdown world', { status: 200 });
    const pair = new WebSocketPair(), client = pair[0], ws = pair[1];
    ws.accept();
    const p = this.sim.join();
    if (!p) { this.raw(ws, JSON.stringify({ t: 'full' })); ws.close(1000, 'full'); return new Response(null, { status: 101, webSocket: client }); }
    this.socks.set(p.id, ws);
    ws.addEventListener('message', (e) => { try { this.sim.msg(p.id, JSON.parse(e.data)); } catch (err) {} });
    const bye = () => { if (!this.socks.has(p.id)) return; this.socks.delete(p.id); this.sim.leave(p.id); if (!this.socks.size && this.timer) { clearInterval(this.timer); this.timer = null; } };
    ws.addEventListener('close', bye); ws.addEventListener('error', bye);
    if (!this.timer) this.timer = setInterval(() => this.tick(), TICK_MS);
    return new Response(null, { status: 101, webSocket: client });
  }
  tick() {
    const snap = this.sim.tick(Date.now());
    if (this.sim.size > 1 || snap.cs.length) { const s = JSON.stringify(snap); for (const [id, ws] of this.socks) if (this.sim.players.get(id)?.ready) this.raw(ws, s); }
  }
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const m = url.pathname.match(/^\/world\/(w[1-9])$/);
    if (!m) return new Response('Johnny Lockdown server', { status: url.pathname === '/' ? 200 : 404, headers: { 'access-control-allow-origin': '*' } });
    return env.WORLDS.get(env.WORLDS.idFromName(m[1])).fetch(req);
  }
};
