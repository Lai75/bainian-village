// ============================================================================
// 拜年村 2.0 · 多人实时联机与全村屋子同步引擎 (Triple-Layer Zero-Config Multiplayer)
// 支持三层自动切换/协同：
//   1. 本地服务器 / Cloudflare Worker API (/api/ping + /api/sync 持久化存档)
//   2. 公共免配置实时网络 (MQTT over WSS 多节点自动容灾 + Retain 屋子保留，GitHub Pages 直接可用)
//   3. BroadcastChannel 同机多开毫秒级直连同步
// ============================================================================

import { cleanEvent, cleanHouse, cleanPlayer, MAX_HOUSES } from './clean.js';

const MAX_PLAYERS = 60;
const BROKERS = [
  'wss://broker.emqx.io:8084/mqtt',
  'wss://broker.hivemq.com:8884/mqtt',
  'wss://test.mosquitto.org:8081/mqtt'
];

const ruid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

export class VillageNet {
  constructor(opts) {
    this.me = opts.me;                 // () => current player profile & house snapshot
    this.roomId = (opts.roomId || '2027').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24) || '2027';
    this.serverUrl = opts.serverUrl || '';
    this.onPlayers = opts.onPlayers || (() => {});
    this.onHouses = opts.onHouses || (() => {});
    this.onEvent = opts.onEvent || (() => {});
    this.onStatus = opts.onStatus || (() => {});

    this.players = new Map();          // id -> remote presence state
    this.houses = new Map();           // id -> house record
    this.seenEvt = new Set();          // deduplicate events across transports
    this.evtSeq = 0;

    this.mode = 'connecting';          // 'server' | 'relay' | 'local' | 'connecting'
    this.modeLabel = '连接村落中…';
    this.apiBase = null;
    this.clients = [];                 // 每个公共服务器一条连接，顺序同 BROKERS
    this.helloAt = 0; this.helloEid = ''; this.beatAt = 0;
    this.bc = null;
    this.disposed = false;
    this._timers = [];

    this._loadCachedHouses();
  }

  _cacheKey() {
    return `bn_village_houses_${this.roomId}`;
  }

  _loadCachedHouses() {
    try {
      const raw = localStorage.getItem(this._cacheKey());
      if (!raw) return;
      const obj = JSON.parse(raw);
      if (obj && typeof obj === 'object') {
        for (const raw of Object.values(obj).slice(0, MAX_HOUSES)) {
          const h = cleanHouse(raw); if (h) this.houses.set(h.id, h);
        }
      }
    } catch (e) {}
  }

  _saveCachedHouses() {
    try {
      const out = {};
      // Keep up to 60 most recently updated houses in local cache
      const list = [...this.houses.values()].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)).slice(0, 60);
      for (const h of list) out[h.id] = h;
      localStorage.setItem(this._cacheKey(), JSON.stringify(out));
    } catch (e) {}
  }

  async start() {
    this._setupBroadcastChannel();
    this._setStatus('connecting', '正在连接拜年村…');

    // 1. Probe custom server or local serve.ps1 API
    const apiOk = await this._probeServer();
    if (apiOk) {
      this.mode = 'server';
      this._setStatus('online', this.serverUrl ? '☁️ 云端村落已连接' : '🏠 本地联机服已连接');
      await this._initialServerLoad();
      this._startServerLoop();
    } else {
      // 2. Connect to Serverless WebSocket Relay (works directly on GitHub Pages!)
      this._connectRelays();
    }

    // Prune stale online players every 2s
    this._timers.push(setInterval(() => this._pruneStalePlayers(), 2000));

    // Cleanly announce leave on tab close
    window.addEventListener('beforeunload', () => {
      this.sendEvent({ type: 'leave', fromId: this.me().id });
    });

    // Publish our initial house right away
    this.publishMyHouse();
    if (this.houses.size) this.onHouses(this.getAllHouses());
  }

  _setStatus(state, label, mode = this.mode) {
    this.mode = mode;
    this.state = state;
    this.modeLabel = label;
    this.onStatus({ state, label, mode: this.mode, roomId: this.roomId, onlineCount: this.getOnlineCount() });
  }

  getOnlineCount() {
    return 1 + this.players.size;
  }

  getAllHouses() {
    return [...this.houses.values()].sort((a, b) => (a.lot ?? 999) - (b.lot ?? 999));
  }

  getRemotePlayers() {
    return [...this.players.values()];
  }

  // Pick next free residential lot >= 0 (or validate preferred lot)
  allocateLot(myId, preferredLot = null) {
    const taken = new Map(); // lot -> ownerId
    for (const [id, h] of this.houses.entries()) {
      if (id !== myId && typeof h.lot === 'number' && h.lot >= 0) {
        taken.set(h.lot, id);
      }
    }
    if (preferredLot !== null && preferredLot >= 0 && !taken.has(preferredLot)) {
      return preferredLot;
    }
    const existing = this.houses.get(myId);
    if (existing && typeof existing.lot === 'number' && existing.lot >= 0 && !taken.has(existing.lot)) {
      return existing.lot;
    }
    let lot = 0;
    while (taken.has(lot)) lot++;
    return lot;
  }

  isLotTaken(lot, myId) {
    for (const [id, h] of this.houses.entries()) {
      if (id !== myId && h.lot === lot) return h;
    }
    return null;
  }

  // -------------------- Transport 1: Server API (serve.ps1 / Cloudflare Worker) --------------------
  async _probeServer() {
    const candidates = [];
    if (this.serverUrl) candidates.push(this.serverUrl.replace(/\/+$/, ''));
    if (location.protocol.startsWith('http')) candidates.push(location.origin);

    for (const base of candidates) {
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 900);
        const res = await fetch(`${base}/api/ping?room=${encodeURIComponent(this.roomId)}`, { signal: ctrl.signal });
        clearTimeout(timer);
        if (res.ok) {
          const data = await res.json();
          if (data && data.ok) {
            this.apiBase = base;
            return true;
          }
        }
      } catch (e) {}
    }
    return false;
  }

  async _initialServerLoad() {
    try {
      const res = await fetch(`${this.apiBase}/api/state?room=${encodeURIComponent(this.roomId)}&since=0`);
      if (!res.ok) return;
      const data = await res.json();
      if (data.seq) this.evtSeq = data.seq;
      if (Array.isArray(data.houses)) {
        let changed = false;
        for (const h of data.houses) {
          if (this._mergeHouse(h)) changed = true;
        }
        if (changed) {
          this._saveCachedHouses();
          this.onHouses(this.getAllHouses());
        }
      }
      if (Array.isArray(data.players)) {
        this._ingestPlayersList(data.players);
      }
    } catch (e) {}
  }

  _startServerLoop() {
    let busy = false;
    this._timers.push(setInterval(async () => {
      if (busy || this.disposed || !this.apiBase) return;
      busy = true;
      try {
        const snap = this._myPresenceSnapshot();
        const res = await fetch(`${this.apiBase}/api/sync?room=${encodeURIComponent(this.roomId)}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            player: snap,
            since: this.evtSeq
          })
        });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.players)) this._ingestPlayersList(data.players);
          if (Array.isArray(data.houses)) {
            let hc = false;
            for (const h of data.houses) {
              if (this._mergeHouse(h)) hc = true;
            }
            if (hc) {
              this._saveCachedHouses();
              this.onHouses(this.getAllHouses());
            }
          }
          if (Array.isArray(data.events)) {
            for (const ev of data.events) this._handleIncomingEvent(ev);
          }
          if (typeof data.seq === 'number') this.evtSeq = Math.max(this.evtSeq, data.seq);
        }
      } catch (e) {}
      busy = false;
    }, 280));
  }

  // -------------------- Transport 2: BroadcastChannel (Same-device tabs) --------------------
  _setupBroadcastChannel() {
    if (typeof BroadcastChannel === 'undefined') return;
    try {
      this.bc = new BroadcastChannel(`bainian_village_${this.roomId}`);
      this.bc.onmessage = (ev) => {
        const msg = ev.data;
        if (!msg || typeof msg !== 'object') return;
        this._routePacket(msg);
      };
      // Periodic presence ping over BroadcastChannel
      this._timers.push(setInterval(() => {
        if (!this.bc) return;
        this.bc.postMessage({ kind: 'pos', data: this._myPresenceSnapshot() });
      }, 200));
      // Ask sibling tabs for their houses & state
      setTimeout(() => {
        if (this.bc) this.bc.postMessage({ kind: 'hello', fromId: this.me().id });
      }, 120);
    } catch (e) {}
  }

  // -------------------- Transport 3: Serverless MQTT over WSS (GitHub Pages Ready!) --------------------
  // 几个公共服务器一起连：只连一个的话，两个人连到不同的服务器，同村号也互相看不见
  async _connectRelays() {
    if (this.disposed) return;
    let connect;
    try {
      const mqttMod = await import('https://cdn.jsdelivr.net/npm/mqtt@5.10.3/+esm');
      connect = mqttMod.connect || (mqttMod.default && mqttMod.default.connect);
    } catch (e) {}
    if (!connect) return this._setStatus('local', '🏡 单机/同机多窗联机模式', 'local');
    BROKERS.forEach((url, i) => this._openBroker(connect, url, i));
    // 都连不上就先当单机玩，后台继续重连
    setTimeout(() => { if (this.mode === 'connecting') this._setStatus('local', '🏡 单机/同机多窗联机模式', 'local'); }, 9000);
    this._timers.push(setInterval(() => this._sendMqttPos(), 200));
  }

  _openBroker(connect, url, i) {
    const baseTopic = `bainian_v2/${this.roomId}`;
    let client;
    try {
      client = connect(url, {
        clientId: `bn_${this.me().id}_${Math.random().toString(36).slice(2, 6)}`,
        clean: true,
        connectTimeout: 8000,
        reconnectPeriod: 10000,
        keepalive: 30,
        will: { // b = 只是从这个服务器断线，人可能还在别的服务器上
          topic: `${baseTopic}/evt`,
          payload: JSON.stringify({ eid: ruid(), type: 'leave', fromId: this.me().id, b: i, ts: Date.now() }),
          qos: 0,
          retain: false
        }
      });
    } catch (e) { return; }
    this.clients[i] = client;

    client.on('connect', () => {
      this._setStatus('online', `🌐 实时联机在线 · 村号 #${this.roomId}`, 'relay');
      client.subscribe([`${baseTopic}/pos/+`, `${baseTopic}/house/+`, `${baseTopic}/evt`], { qos: 0 });
      // Publish our house with retain:true so future visitors see our house!
      this._publishMqttHouse(this.me().house);
      // 几个服务器先后连上时用同一个 eid，邻居只回一次
      if (Date.now() - this.helloAt > 10000) { this.helloAt = Date.now(); this.helloEid = ruid(); }
      this._publishMqtt('evt', { eid: this.helloEid, type: 'hello', fromId: this.me().id, ts: Date.now() });
    });

    client.on('message', (topic, payload) => {
      try {
        const str = new TextDecoder().decode(payload);
        if (!str) return;
        const data = JSON.parse(str);
        if (topic.includes('/pos/')) this._routePacket({ kind: 'pos', data }, i);
        else if (topic.includes('/house/')) this._routePacket({ kind: 'house', data });
        else if (topic.endsWith('/evt')) this._routePacket({ kind: 'evt', data });
      } catch (e) {}
    });

    client.on('offline', () => {
      if (this.mode === 'relay' && !this._online().length) this._setStatus('connecting', '网络波动，重连村落中…');
    });
    client.on('error', () => {}); // 连不上会自己重试，不用报错
  }

  _online() { return this.clients.map((c, i) => i).filter(i => this.clients[i].connected); }

  _publishMqtt(sub, data, retain = false, to = this._online()) {
    const text = JSON.stringify(data);
    for (const i of to) try { this.clients[i].publish(`bainian_v2/${this.roomId}/${sub}`, text, { qos: 0, retain }); } catch (e) {}
  }

  _publishMqttHouse(house) { if (house) this._publishMqtt(`house/${house.id}`, house, true); }

  _publishMqttEvt(ev) { this._publishMqtt('evt', ev); }

  // 每秒在所有服务器报到一次；每秒 5 次的走动位置只发到够让大家都收到的那几个，省流量
  _sendMqttPos() {
    const on = this._online(), beat = Date.now() - this.beatAt > 900;
    const to = beat ? on : this._fastBrokers(on);
    if (!to.length) return;
    if (beat) this.beatAt = Date.now();
    const snap = this._myPresenceSnapshot();
    this._publishMqtt(`pos/${snap.id}`, snap, false, to);
  }

  _fastBrokers(on) {
    const covered = new Set(), now = Date.now();
    return on.filter(i => {
      let need = false;
      for (const [id, p] of this.players) if (now - (p.via?.[i] || 0) < 7500 && !covered.has(id)) { covered.add(id); need = true; }
      return need;
    });
  }

  // -------------------- Routing & State Merging --------------------
  _myPresenceSnapshot() {
    const m = this.me();
    return {
      id: m.id,
      name: m.name,
      title: m.title || '拜年新手',
      avatar: m.avatar,
      suit: m.suit || null,
      x: +(m.x || 0).toFixed(2),
      z: +(m.z || 0).toFixed(2),
      ry: +(m.ry || 0).toFixed(3),
      sp: +(m.sp || 0).toFixed(2),
      where: m.where || 'street',
      pose: m.pose || '',
      lot: m.house ? m.house.lot : 0,
      ts: Date.now()
    };
  }

  _routePacket(pkt, broker = -1) { // broker = 从第几个公共服务器来，-1 是同机窗口
    const myId = this.me().id;
    if (pkt.kind === 'pos' && pkt.data) {
      const p = cleanPlayer(pkt.data);
      if (!p || p.id === myId) return;
      const now = Date.now(), prev = this.players.get(p.id);
      const via = { ...prev?.via, ...(broker >= 0 ? { [broker]: now } : {}) };
      p.ts = Number.isFinite(pkt.data.ts) ? pkt.data.ts : 0;
      // 同一个人的位置会从几个服务器来，慢的那份是旧位置，用了人会往回跳
      if (prev && p.ts && p.ts <= prev.ts && prev.ts - p.ts < 10000) { prev.via = via; prev.lastSeen = now; return; }
      p.via = via; p.lastSeen = now;
      const isFirst = !prev;
      if (isFirst && this.players.size >= MAX_PLAYERS) return;
      this.players.set(p.id, p);
      this.onPlayers(this.getRemotePlayers());
      if (isFirst) this._refreshStatusCount();
    } else if (pkt.kind === 'house' && pkt.data) {
      if (this._mergeHouse(pkt.data)) {
        this._saveCachedHouses();
        this.onHouses(this.getAllHouses());
      }
    } else if (pkt.kind === 'hello') {
      if (pkt.fromId === myId) return;
      // Share our presence & house to newcomer
      const h = this.me().house;
      if (this.bc) {
        this.bc.postMessage({ kind: 'pos', data: this._myPresenceSnapshot() });
        if (h) this.bc.postMessage({ kind: 'house', data: h });
      }
      this._publishMqttHouse(h);
    } else if (pkt.kind === 'evt' && pkt.data) {
      this._handleIncomingEvent(pkt.data);
    }
  }

  _ingestPlayersList(list) {
    const myId = this.me().id;
    const now = Date.now();
    let countChanged = false;
    const seen = new Set();
    for (const raw of list.slice(0, MAX_PLAYERS)) {
      const p = cleanPlayer(raw);
      if (!p || p.id === myId) continue;
      seen.add(p.id);
      if (!this.players.has(p.id)) countChanged = true;
      p.lastSeen = now;
      this.players.set(p.id, p);
    }
    for (const id of [...this.players.keys()]) {
      if (!seen.has(id) && now - (this.players.get(id).lastSeen || 0) > 6500) {
        this.players.delete(id);
        countChanged = true;
      }
    }
    this.onPlayers(this.getRemotePlayers());
    if (countChanged) this._refreshStatusCount();
  }

  _pruneStalePlayers() {
    const now = Date.now();
    let removed = false;
    for (const [id, p] of this.players.entries()) {
      if (now - (p.lastSeen || 0) > 7500) {
        this.players.delete(id);
        removed = true;
      }
    }
    if (removed) {
      this.onPlayers(this.getRemotePlayers());
      this._refreshStatusCount();
    }
  }

  _refreshStatusCount() {
    this.onStatus({
      state: this.state,
      label: this.modeLabel,
      mode: this.mode,
      roomId: this.roomId,
      onlineCount: this.getOnlineCount()
    });
  }

  _mergeHouse(raw) {
    const incoming = cleanHouse(raw);
    if (!incoming) return false;
    const prev = this.houses.get(incoming.id);
    if (!prev && this.houses.size >= MAX_HOUSES && incoming.id !== this.me().id) return false;
    // Avoid overwriting newer house record with stale snapshot, but merge wishes/packets additively
    if (prev) {
      const mergedWishes = this._mergeById(prev.wishes || [], incoming.wishes || [], 30);
      const mergedPackets = this._mergePackets(prev.packets || [], incoming.packets || [], 20);
      const newer = (incoming.updatedAt || 0) >= (prev.updatedAt || 0) ? incoming : prev;
      const next = {
        ...prev,
        ...newer,
        heat: Math.max(prev.heat || 0, incoming.heat || 0),
        wishes: mergedWishes,
        packets: mergedPackets
      };
      // Check Lot conflict: if another older house already owns this lot, bump the newer joiner
      this._resolveLotConflicts(next);
      const changed = JSON.stringify(prev) !== JSON.stringify(next);
      if (changed) this.houses.set(incoming.id, next);
      return changed;
    } else {
      const next = {
        wishes: [],
        packets: [],
        heat: 0,
        lv: 1,
        decor: [],
        ...incoming
      };
      this._resolveLotConflicts(next);
      this.houses.set(incoming.id, next);
      return true;
    }
  }

  _resolveLotConflicts(house) {
    if (typeof house.lot !== 'number' || house.lot < 0) house.lot = 0;
    for (const [otherId, other] of this.houses.entries()) {
      if (otherId === house.id) continue;
      if (other.lot === house.lot) {
        // Earlier createdAt/id wins the lot; newcomer shifts to next free lot
        const houseCreated = house.createdAt || house.updatedAt || Infinity;
        const otherCreated = other.createdAt || other.updatedAt || 0;
        if (houseCreated > otherCreated || (houseCreated === otherCreated && house.id > otherId)) {
          house.lot = this.allocateLot(house.id, null);
        }
      }
    }
  }

  _mergeById(a, b, limit = 30) {
    const map = new Map();
    for (const item of [...a, ...b]) {
      if (item && item.id) map.set(item.id, item);
    }
    return [...map.values()].sort((x, y) => (x.t || 0) - (y.t || 0)).slice(-limit);
  }

  _mergePackets(a, b, limit = 20) {
    const map = new Map();
    for (const item of [...a, ...b]) {
      if (!item || !item.id) continue;
      const old = map.get(item.id);
      map.set(item.id, old && old.claimed ? old : item);
    }
    return [...map.values()].sort((x, y) => (x.t || 0) - (y.t || 0)).slice(-limit);
  }

  _handleIncomingEvent(raw) {
    const ev = cleanEvent(raw);
    if (!ev) return;
    if (ev.eid) {
      if (this.seenEvt.has(ev.eid)) return;
      this.seenEvt.add(ev.eid);
      if (this.seenEvt.size > 600) {
        const first = this.seenEvt.values().next().value;
        this.seenEvt.delete(first);
      }
    }

    const myId = this.me().id;

    if (ev.type === 'hello' && ev.fromId !== myId) {
      const h = this.me().house;
      if (h) this._publishMqttHouse(h);
      return;
    }

    if (ev.type === 'leave' && ev.fromId && ev.fromId !== myId) {
      const via = this.players.get(ev.fromId)?.via;
      if (via && Number.isInteger(ev.b)) { // 只断了一个服务器：别的服务器上还在就不算离开
        delete via[ev.b];
        if (Object.values(via).some(t => Date.now() - t < 7500)) return;
      }
      if (this.players.delete(ev.fromId)) {
        this.onPlayers(this.getRemotePlayers());
        this._refreshStatusCount();
      }
      return;
    }

    // Apply house mutation events (wishes, heat boost, red packet drop) locally as well
    if (ev.type === 'house_ix' && ev.targetId) {
      const h = this.houses.get(ev.targetId);
      if (h) {
        if (ev.ix === 'wish' && ev.wish) {
          h.wishes = this._mergeById(h.wishes || [], [ev.wish], 30);
          h.heat = (h.heat || 0) + 8;
        } else if (ev.ix === 'heat') {
          h.heat = (h.heat || 0) + (ev.amount || 5);
        } else if (ev.ix === 'hb' && ev.packet) {
          h.packets = this._mergePackets(h.packets || [], [ev.packet], 20);
          h.heat = (h.heat || 0) + 15;
        }
        h.updatedAt = Date.now();
        this.houses.set(ev.targetId, h);
        this._saveCachedHouses();
        if (this.mode === 'relay') this._publishMqttHouse(h);
        this.onHouses(this.getAllHouses());
      }
    }

    if (ev.fromId !== myId) {
      this.onEvent(ev);
    }
  }

  // -------------------- Public Actions --------------------
  async publishMyHouse(customHouse) {
    const h = customHouse || this.me().house;
    if (!h || !h.id) return;
    h.updatedAt = Date.now();
    this._mergeHouse(h);
    const merged = this.houses.get(h.id) || h;
    this._saveCachedHouses();
    this.onHouses(this.getAllHouses());

    if (this.bc) this.bc.postMessage({ kind: 'house', data: merged });
    this._publishMqttHouse(merged);

    if (this.apiBase) {
      try {
        await fetch(`${this.apiBase}/api/house?room=${encodeURIComponent(this.roomId)}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(merged)
        });
      } catch (e) {}
    }
    return merged;
  }

  async sendEvent(ev) {
    const full = { eid: ruid(), ts: Date.now(), ...ev };
    this.seenEvt.add(full.eid);

    // Apply local house_ix immediately if applicable
    if (full.type === 'house_ix' && full.targetId) {
      const h = this.houses.get(full.targetId);
      if (h) {
        if (full.ix === 'wish' && full.wish) {
          h.wishes = this._mergeById(h.wishes || [], [full.wish], 30);
          h.heat = (h.heat || 0) + 8;
        } else if (full.ix === 'heat') {
          h.heat = (h.heat || 0) + (full.amount || 5);
        } else if (full.ix === 'hb' && full.packet) {
          h.packets = this._mergePackets(h.packets || [], [full.packet], 20);
          h.heat = (h.heat || 0) + 15;
        }
        h.updatedAt = Date.now();
        this.houses.set(full.targetId, h);
        this._saveCachedHouses();
        this._publishMqttHouse(h);
        this.onHouses(this.getAllHouses());
      }
    }

    if (this.bc) this.bc.postMessage({ kind: 'evt', data: full });
    this._publishMqttEvt(full);

    if (this.apiBase) {
      try {
        await fetch(`${this.apiBase}/api/event?room=${encodeURIComponent(this.roomId)}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(full)
        });
      } catch (e) {}
    }
    return full;
  }

  markPacketClaimed(ownerId, packetId) {
    const h = this.houses.get(ownerId);
    if (!h || !Array.isArray(h.packets)) return;
    const p = h.packets.find(x => x.id === packetId);
    if (p) {
      p.claimed = true;
      h.updatedAt = Date.now();
      this.publishMyHouse(h);
    }
  }
}
