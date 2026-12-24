// ============================================================================
// 麻将桌联机：第一个坐下的人是「桌主」，牌局在桌主的电脑上跑，每个人只收到自己看得到的牌
// 缺人由街坊（电脑）补；朋友中途来可以接手街坊的位子，断线就由街坊代打
// 网络可能丢消息：状态每 2 秒重发，回答重发到桌主收到为止
// 消息都是 { type:'mj', act, w:哪间屋, ... }：st 桌子状态 / who 有没有人开桌 / join 坐下兼心跳 / v 牌局 / ans 出牌 / say 说话 / call 叫人 / bye 走了
// ============================================================================
import { MahjongGame, MahjongTable, bestDiscard } from './mahjong.js';

const LOST = 12000, T_SELF = 30, T_CLAIM = 12; // 多久没消息算断线（毫秒）；出牌、吃碰各有几秒
const uid = () => Math.random().toString(36).slice(2, 9);
const str = (s, n = 16) => String(s ?? '').slice(0, n);

/** 全村现在开着的桌子：哪间屋 → 状态 */
export const tables = new Map();
const fresh = t => t && Date.now() - t.at < LOST ? t : null;
export const tableAt = w => fresh(tables.get(w));
export const openTables = () => [...tables.values()].filter(t => fresh(t) && t.seats.some(s => !s));
const people = t => t.seats.filter(Boolean).length;
export function noteTable(ev) {
  if (!ev || typeof ev.w !== 'string' || !ev.fromId) return;
  if (ev.act === 'bye') { const t = tables.get(ev.w); if (t && t.host === ev.fromId) tables.delete(ev.w); }
  if (ev.act !== 'st' || !Array.isArray(ev.seats)) return;
  const t = { w: str(ev.w, 60), host: String(ev.fromId), hostName: str(ev.from), sid: str(ev.sid), play: !!ev.play, bots: (Array.isArray(ev.bots) ? ev.bots : []).slice(0, 4).map(n => str(n)), seats: [0, 1, 2, 3].map(i => ev.seats[i] && ev.seats[i].id ? { id: String(ev.seats[i].id), name: str(ev.seats[i].name) } : null), at: Date.now() };
  const old = fresh(tables.get(t.w)); if (!old || old.host === t.host || beats(t, old)) tables.set(t.w, t);
}
// 两个人同时开了桌：已经开打的 > 人多的 > 编号小的
const beats = (a, b) => a.play !== b.play ? a.play : people(a) !== people(b) ? people(a) > people(b) : a.host < b.host;

// ---- 别人传来的牌局先检查 ----
const T = t => Number.isInteger(t) && t >= 0 && t < 34, tl = (l, n = 40) => (Array.isArray(l) ? l : []).filter(T).slice(0, n), four = f => [0, 1, 2, 3].map(f);
const int = (v, a, b) => Math.max(a, Math.min(b, v | 0));
export function cleanView(v) {
  if (!v || typeof v !== 'object') return null; const at = (k, i) => Array.isArray(v[k]) ? v[k][i] : undefined, k = v.ask, o = v.over;
  return {
    n: +v.n || 0, round: v.round | 0, host: false, names: four(i => str(at('names', i))), ids: four(i => at('ids', i) ? String(at('ids', i)) : null), human: four(i => !!at('human', i)), seat: int(v.seat, 0, 3),
    hand: tl(v.hand, 14), cnt: four(i => int(at('cnt', i), 0, 14)), river: four(i => tl(at('river', i))), left: int(v.left, 0, 136), turn: int(v.turn, 0, 3), drawn: T(v.drawn) ? v.drawn : null,
    melds: four(i => (Array.isArray(at('melds', i)) ? at('melds', i) : []).slice(0, 4).map(m => ({ type: str(m && m.type, 5), dark: !!(m && m.dark), tiles: tl(m && m.tiles, 4) }))),
    last: v.last && T(v.last.tile) ? { seat: int(v.last.seat, 0, 3), tile: v.last.tile } : null, show: Array.isArray(v.show) ? four(i => tl(at('show', i), 14)) : null,
    ask: k ? { id: k.id | 0, kind: k.kind === 'self' ? 'self' : 'claim', tile: T(k.tile) ? k.tile : 0, from: int(k.from, 0, 3), hu: !!k.hu, peng: !!k.peng, gang: k.kind === 'self' ? tl(k.gang, 4) : !!k.gang, chi: (Array.isArray(k.chi) ? k.chi : []).slice(0, 3).map(c => tl(c, 2)), left: int(k.left, 0, 60) } : null,
    over: o ? { seat: int(o.seat, -1, 3), from: int(o.from, 0, 3), zimo: !!o.zimo, total: int(o.total, 0, 99), fans: (Array.isArray(o.fans) ? o.fans : []).slice(0, 12).map(f => [str(f && f[0]), int(f && f[1], 0, 20)]) } : null,
    fx: (Array.isArray(v.fx) ? v.fx : []).slice(-6).filter(Boolean).map(f => ({ id: f.id | 0, seat: int(f.seat, 0, 3), text: str(f.text, 6), quiet: !!f.quiet }))
  };
}

export class MahjongRoom {
  /** ctx: root, w, me:{id,name}, bots:[名字×3], send(ev), esc, sound(k), toast, online() 在线人数, call() 叫人, onSeats(seats, mySeat), onSpeak(id, name, text), onDone(over, 几位真人) */
  constructor(ctx) {
    Object.assign(this, ctx); this.role = 'seek'; this.seats = [null, null, null, null]; this.fxSeen = -1; this.fx = []; this.fxN = 0; this.askN = 0; this.pends = new Map(); this.round = 0; this.n = 0; this.table = null; this.doneRound = '';
    this.timer = setInterval(() => this.tick(), 500); this.seek();
  }
  out(act, o = {}) { this.send({ type: 'mj', act, w: this.w, ...o }); }
  // ---- 找桌子：有人开了就坐下，没有就自己开 ----
  seek() { this.role = 'seek'; this.table = null; this.view = null; this.fxSeen = -1; this.seekEnd = Date.now() + 1300; this.out('who'); this.lobby(); const t = tableAt(this.w); if (t && t.host !== this.me.id) this.follow(t); }
  follow(t) { this.stopGame(); this.role = 'guest'; this.host = t.host; this.sid = t.sid; this.lastSt = Date.now(); this.table = null; this.view = null; this.viewN = -1; this.fxSeen = -1; this.pendAns = null; this.takeSeats(t); this.joinT = Date.now(); this.out('join', { to: t.host }); }
  becomeHost() { this.role = 'host'; this.sid = uid(); this.host = this.me.id; this.seats = [{ id: this.me.id, name: this.me.name }, null, null, null]; this.play = false; this.names = ['', ...this.bots]; this.announce(); this.lobby(); this.onSeats(this.seatInfo(), 0); }
  announce() { this.stT = Date.now(); const ev = { sid: this.sid, play: !!this.play, seats: this.seats.map(s => s && { id: s.id, name: s.name }), bots: this.names }; noteTable({ act: 'st', w: this.w, fromId: this.me.id, from: this.me.name, ...ev }); this.out('st', ev); }
  seatInfo() { return this.seats.map((s, i) => s ? { id: s.id, name: s.name } : { id: null, name: (this.names || [])[i] || '街坊' }); }
  takeSeats(t) { this.seats = t.seats; this.names = t.bots; this.play = t.play; const i = this.seats.findIndex(s => s && s.id === this.me.id); this.mySeat = i; this.onSeats(this.seatInfo(), i); if (!this.play || i < 0) { this.table = null; this.lobby(); } }

  // ---- 收消息（tables 由 noteTable 先更新）----
  handle(ev) {
    if (ev.w !== this.w || !ev.fromId || ev.fromId === this.me.id) return; const id = String(ev.fromId);
    if (this.role === 'host') {
      if (ev.act === 'who') return this.announce();
      if (ev.act === 'st') { const t = tables.get(this.w); if (t && t.host !== this.me.id) { this.toast('这间屋已经有人开桌了，一起坐吧'); this.follow(t); } else this.announce(); return; }
      if (ev.act === 'join' && ev.to === this.me.id) return this.sit(id, str(ev.from) || '村民');
      const i = this.seats.findIndex(s => s && s.id === id); if (i < 1) return;
      if (ev.act === 'bye') return this.drop(i, '走开了');
      if (ev.act === 'ans') { const p = this.pends.get(i); if (p && p.id === ev.q && ev.sid === this.sid) { const a = this.legal(i, p.opt, ev.a); if (a) p.done(a); } this.push(i); }
    } else if (ev.act === 'st') {
      const t = tableAt(this.w); if (!t || t.host !== id) return;
      if (this.role === 'seek' || t.host !== this.host || t.sid !== this.sid) return this.follow(t); this.lastSt = Date.now(); this.takeSeats(t);
    } else if (this.role === 'guest' && id === this.host) {
      if (ev.act === 'bye') { this.toast('桌主走了，换人开桌'); return this.seek(); }
      if (ev.act === 'v' && ev.to === this.me.id && ev.sid === this.sid) { this.lastSt = Date.now(); const v = cleanView(ev.v); if (v && v.n > this.viewN) { this.viewN = v.n; this.show(v); } }
    }
    if (ev.act === 'say') { const i = this.seats.findIndex(s => s && s.id === id); if (i >= 0) this.heard(i, str(ev.text, 40)); }
  }
  // ---- 桌主：座位 ----
  sit(id, name) {
    let i = this.seats.findIndex(s => s && s.id === id);
    if (i >= 0) { this.seats[i].at = Date.now(); return; }
    i = this.seats.findIndex((s, k) => k && !s && this.was && this.was[k] === id); if (i < 0) i = this.seats.indexOf(null); if (i < 0) return this.announce();
    this.seats[i] = { id, name, at: Date.now() }; this.toast(this.play ? `${name} 来了，接手${this.names[i]}的牌` : `${name} 坐下来了！`); this.sound('claim'); this.changed(i);
  }
  drop(i, why) { const s = this.seats[i]; this.was = this.was || {}; this.was[i] = s.id; this.seats[i] = null; const p = this.pends.get(i); if (p) p.done(this.auto(i, p.opt)); this.toast(`${s.name} ${why}${this.play ? '，街坊先代打' : ''}`); this.changed(); }
  changed(i) { this.onSeats(this.seatInfo(), 0); this.announce(); if (this.play) { if (i) for (const p of this.pends.values()) if (!p.end) p.end = Date.now() + T_SELF * 1000; this.dirty(); } else this.lobby(); }
  // ---- 桌主：开局、问牌 ----
  start() {
    if (this.role !== 'host') return; this.stopGame(); this.play = true; this.round++; this.table = null; const human = s => !!this.seats[s];
    const ui = { update: () => this.dirty(), ask: (g, opt, s) => this.ask(opt, s), say: (seat, text, quiet) => { this.fx.push({ id: ++this.fxN, seat, text, quiet: !!quiet }); if (this.fx.length > 6) this.fx.shift(); this.dirty(); } };
    const g = this.game = new MahjongGame({ ui, human, slip: .22 }); this.announce(); g.play().then(() => { if (!g.dead) this.dirty(); });
  }
  stopGame() { if (this.game) { this.game.dead = true; for (const p of [...this.pends.values()]) p.done({ type: 'pass' }); this.game = null; } this.pends.clear(); }
  ask(opt, seat) {
    return new Promise(r => { const id = ++this.askN, solo = people(this) === 1; this.pends.set(seat, { id, opt, end: solo ? 0 : Date.now() + (opt.kind === 'self' ? T_SELF : T_CLAIM) * 1000, done: a => { this.pends.delete(seat); r(a); this.dirty(); } }); this.dirty(); });
  }
  legal(seat, o, a) {
    if (!a || typeof a !== 'object') return null; if (a.type === 'hu') return o.hu ? { type: 'hu' } : null;
    if (o.kind === 'self') return a.type === 'gang' && o.gang.includes(a.tile) ? { type: 'gang', tile: a.tile } : a.type === 'discard' && this.game.hands[seat].includes(a.tile) ? { type: 'discard', tile: a.tile } : null;
    if (a.type === 'chi') { const need = o.chi.find(c => Array.isArray(a.need) && c[0] === a.need[0] && c[1] === a.need[1]); return need ? { type: 'chi', need } : null; }
    return a.type === 'pass' || (a.type === 'peng' && o.peng) || (a.type === 'gang' && o.gang) ? { type: a.type } : null;
  }
  auto(seat, o) { if (o.hu) return { type: 'hu' }; return o.kind === 'claim' ? { type: 'pass' } : { type: 'discard', tile: bestDiscard(this.game.hands[seat], this.game.melds[seat].length, this.game.seen()).t }; }
  viewOf(me) { // 从 me 这个位子看出去；别人的手牌只给张数
    const g = this.game, info = this.seatInfo(), rel = s => (s - me + 4) % 4, all = f => four(i => f((me + i) % 4)), p = this.pends.get(me), o = g.over;
    return {
      n: this.n, round: this.round, host: me === 0, seat: me, names: all(s => info[s].name), ids: all(s => info[s].id), human: all(s => !!info[s].id), hand: g.hands[me], cnt: all(s => g.hands[s].length), melds: all(s => g.melds[s]), river: all(s => g.river[s]), left: g.wall.length,
      turn: rel(g.turn), drawn: g.turn === me ? g.drawn : null, last: g.last && { seat: rel(g.last.seat), tile: g.last.tile }, show: o ? all(s => [...g.hands[s]].sort((a, b) => a - b)) : null,
      over: o && { ...o, seat: o.seat < 0 ? -1 : rel(o.seat), from: o.from == null ? 0 : rel(o.from) }, fx: this.fx.map(f => ({ ...f, seat: rel(f.seat) })),
      ask: p ? { ...p.opt, id: p.id, from: p.opt.from == null ? 0 : rel(p.opt.from), left: p.end ? Math.max(1, Math.round((p.end - Date.now()) / 1000)) : 0 } : null
    };
  }
  dirty() { if (this.dq || this.closed) return; this.dq = true; setTimeout(() => { this.dq = false; if (this.closed || !this.game || this.role !== 'host') return; this.n++; this.show(JSON.parse(JSON.stringify(this.viewOf(0)))); this.seats.forEach((s, i) => i && s && this.push(i)); }, 40); }
  push(i) { if (this.game && this.seats[i]) { this.vT = Date.now(); this.out('v', { to: this.seats[i].id, sid: this.sid, v: this.viewOf(i) }); } }
  // ---- 画面 ----
  show(v) {
    this.view = v; if (!this.table || this.tRound !== v.round) { this.tRound = v.round; this.table = new MahjongTable(this.root, { esc: this.esc, sound: this.sound, onAnswer: (q, a) => this.answer(q, a), onAgain: () => this.start(), onSay: t => this.say(t) }); }
    if (this.pendAns && (!v.ask || v.ask.id !== this.pendAns.q)) this.pendAns = null;
    this.table.render(v); const top = v.fx.length ? v.fx[v.fx.length - 1].id : 0;
    if (this.fxSeen >= 0) for (const f of v.fx) if (f.id > this.fxSeen) { if (f.quiet) this.sound('tile'); else { this.table.flash(f.seat, f.text); this.onSpeak(v.ids[f.seat], v.names[f.seat], f.text); } } this.fxSeen = top;
    const key = this.sid + v.round; if (v.over && this.doneRound !== key) { this.doneRound = key; this.onDone(v.over, v.human.filter(Boolean).length, v); }
  }
  answer(q, a) { if (this.role === 'host') { const p = this.pends.get(0); if (p && p.id === q) p.done(this.legal(0, p.opt, a) || this.auto(0, p.opt)); } else { this.pendAns = { q, a, sid: this.sid }; this.ansT = Date.now(); this.out('ans', this.pendAns); } }
  say(text) { text = str(text, 40).trim(); const i = this.seats.findIndex(s => s && s.id === this.me.id); if (!text || i < 0) return; this.out('say', { text }); this.heard(i, text); }
  heard(i, text) { const s = this.seats[i], my = Math.max(0, this.seats.findIndex(q => q && q.id === this.me.id)); if (!text) return; if (this.table) this.table.chat((i - my + 4) % 4, s.name, text); this.onSpeak(s.id, s.name, text); }
  prize(t) { if (this.table) this.table.prize(t); }
  lobby() {
    if (this.table && this.play) return; const e = this.esc, seek = this.role === 'seek', host = this.role === 'host', n = people(this), full = this.role === 'guest' && this.mySeat < 0, info = this.seats;
    const html = seek ? '<div class="mj-lobby"><p class="mj-wait">🀄 正在看有没有人开桌…</p></div>' : `<div class="mj-lobby"><div class="mj-seats">${info.map((s, i) => `<div class="${s ? 'on' : ''}"><b>${s ? '🟢' : '🪑'}</b><span>${s ? e(s.name) + (s.id === this.me.id ? '（我）' : '') : '空位'}</span>${s && !i ? '<small>桌主</small>' : ''}</div>`).join('')}</div>
      <p class="mj-wait">${host ? n === 1 ? '等朋友来坐。朋友进到这间屋，按「打麻将」就会坐下' : `${n} 位真人到齐了吗？缺的位子由街坊补上` : full ? '这一桌坐满了，有人离开就轮到你' : this.play ? '正在入座…' : '坐好了！等桌主开打'}</p>
      ${host ? `<div class="mj-btns"><button class="btn ${n > 1 ? '' : 'gold'}" data-call>📣 叫村里的人来打（在线 ${this.online()} 人）</button><button class="btn ${n > 1 ? 'gold' : ''}" data-go>${n > 1 ? n === 4 ? '开打！' : `开打（${n} 位真人 + ${4 - n} 位街坊）` : '先和街坊打，朋友来了再接手'}</button></div>` : ''}</div>`;
    if (this.root.dataset.lobby === html && this.root.querySelector('.mj-lobby')) return; this.root.dataset.lobby = html; this.root.innerHTML = html;
    const c = this.root.querySelector('[data-call]'), g = this.root.querySelector('[data-go]'); if (g) g.onclick = () => this.start(); if (c) c.onclick = () => { if (Date.now() - (this.callT || 0) < 10000) return this.toast('刚刚叫过了，等一下下'); this.callT = Date.now(); this.call(); };
  }
  tick() {
    const now = Date.now(); if (this.closed) return; if (this.table) this.table.clock();
    if (this.role === 'seek') { if (now > this.seekEnd) { const t = tableAt(this.w); if (t && t.host !== this.me.id) this.follow(t); else this.becomeHost(); } }
    else if (this.role === 'host') {
      this.seats.forEach((s, i) => { if (i && s && now - s.at > LOST) this.drop(i, '断线了'); });
      for (const [i, p] of [...this.pends]) if (p.end && now > p.end + (i ? 1500 : 0)) p.done(this.auto(i, p.opt));
      if (now - this.stT > 2000) { this.announce(); if (!this.play) this.lobby(); this.seats.forEach((s, i) => i && s && this.push(i)); }
    } else {
      if (now - this.joinT > 2500) { this.joinT = now; this.out('join', { to: this.host }); }
      if (this.pendAns && now - this.ansT > 1200) { this.ansT = now; this.out('ans', this.pendAns); }
      if (now - this.lastSt > LOST) { this.toast('桌主断线了，换人开桌'); if (tables.get(this.w)?.host === this.host) tables.delete(this.w); this.seek(); }
    }
  }
  close() { if (this.closed) return; clearInterval(this.timer); if (this.role !== 'seek') this.out('bye'); this.stopGame(); this.closed = true; if (this.role === 'host') tables.delete(this.w); this.root.innerHTML = ''; delete this.root.dataset.lobby; }
}
