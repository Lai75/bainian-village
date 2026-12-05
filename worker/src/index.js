// ============================================================================
// 拜年村 2.0 · Cloudflare Workers + Durable Objects 免费云端服务端（可选进阶部署）
// Cloudflare 免费计划（Free Plan）每天支持 100,000 次免费请求，无需购买服务器！
// ============================================================================

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Content-Type': 'application/json; charset=utf-8'
};

export class VillageRoom {
  constructor(state) {
    this.state = state;
    this.players = new Map();
    this.events = [];
    this.seq = 1;
    this.houses = null;
  }

  async _ensureHouses() {
    if (!this.houses) {
      const saved = await this.state.storage.get('houses');
      this.houses = new Map(saved ? Object.entries(saved) : []);
    }
    return this.houses;
  }

  async _persistHouses() {
    const obj = Object.fromEntries(this.houses.entries());
    await this.state.storage.put('houses', obj);
  }

  _activePlayers() {
    const now = Date.now();
    const list = [];
    for (const [id, p] of this.players.entries()) {
      if (now - (p.serverTs || 0) <= 7500) list.push(p);
      else this.players.delete(id);
    }
    return list;
  }

  async fetch(request) {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    const url = new URL(request.url);
    const houses = await this._ensureHouses();

    if (url.pathname === '/api/ping') {
      return new Response(JSON.stringify({ ok: true, mode: 'cf-worker', ts: Date.now() }), { headers: CORS });
    }

    if (url.pathname === '/api/state') {
      return new Response(JSON.stringify({
        ok: true,
        seq: this.seq,
        houses: [...houses.values()],
        players: this._activePlayers()
      }), { headers: CORS });
    }

    if (url.pathname === '/api/sync' && request.method === 'POST') {
      const body = await request.json();
      const since = Number(body.since || 0);
      if (body.player && body.player.id) {
        this.players.set(body.player.id, { ...body.player, serverTs: Date.now() });
      }
      return new Response(JSON.stringify({
        ok: true,
        seq: this.seq,
        players: this._activePlayers(),
        houses: [...houses.values()],
        events: this.events.filter(e => e._seq > since)
      }), { headers: CORS });
    }

    if (url.pathname === '/api/house' && request.method === 'POST') {
      const h = await request.json();
      if (h && h.id) {
        houses.set(h.id, h);
        await this._persistHouses();
      }
      return new Response(JSON.stringify({ ok: true }), { headers: CORS });
    }

    if (url.pathname === '/api/event' && request.method === 'POST') {
      const ev = await request.json();
      this.seq++;
      const stored = { ...ev, _seq: this.seq };
      this.events.push(stored);
      if (this.events.length > 150) this.events.shift();

      if (ev.type === 'house_ix' && ev.targetId && houses.has(ev.targetId)) {
        const th = houses.get(ev.targetId);
        if (ev.ix === 'heat') th.heat = (th.heat || 0) + (ev.amount || 5);
        if (ev.ix === 'wish' && ev.wish) {
          th.wishes = [...(th.wishes || []), ev.wish].slice(-30);
          th.heat = (th.heat || 0) + 8;
        }
        if (ev.ix === 'hb' && ev.packet) {
          th.packets = [...(th.packets || []), ev.packet].slice(-20);
          th.heat = (th.heat || 0) + 15;
        }
        th.updatedAt = Date.now();
        houses.set(ev.targetId, th);
        await this._persistHouses();
      }
      return new Response(JSON.stringify({ ok: true, seq: this.seq }), { headers: CORS });
    }

    return new Response(JSON.stringify({ ok: false, error: 'Not found' }), { status: 404, headers: CORS });
  }
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) {
      return new Response('🧧 拜年村 2.0 云端联机服务运行中', { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    }
    const room = (url.searchParams.get('room') || '2027').slice(0, 24);
    const id = env.VILLAGE_ROOM.idFromName(room);
    return env.VILLAGE_ROOM.get(id).fetch(request);
  }
};
