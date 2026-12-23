// ============================================================================
// 拜年麻将：136 张，吃 / 碰 / 杠 / 胡 / 七对，一局定输赢
// 牌的编号：0-8 一到九万，9-17 筒，18-26 条，27-33 东南西北中发白
// 只算番、赢了送福气；输了不扣，过年图个热闹
// ============================================================================
const N = 34;
const NUM = '一二三四五六七八九', HONOR = '东南西北中发白';
export const tileName = t => t < 27 ? NUM[t % 9] + '万筒条'[Math.floor(t / 9)] : HONOR[t - 27];
const toCounts = list => { const c = new Array(N).fill(0); for (const t of list) c[t]++; return c; };
const sum = c => c.reduce((a, b) => a + b, 0);

// 离听牌还差几张（-1 = 已经胡了）。melds = 已经吃碰杠的组数
export function shanten(c, melds = 0) {
  let best = 8;
  const dfs = (i, m, t, pair) => {
    while (i < N && !c[i]) i++;
    if (i >= N) { const tt = Math.min(t, 4 - m); best = Math.min(best, 8 - 2 * m - tt - pair); return; }
    const suit = i < 27, r = i % 9;
    if (c[i] >= 3 && m < 4) { c[i] -= 3; dfs(i, m + 1, t, pair); c[i] += 3; }
    if (suit && r < 7 && c[i + 1] && c[i + 2] && m < 4) { c[i]--; c[i + 1]--; c[i + 2]--; dfs(i, m + 1, t, pair); c[i]++; c[i + 1]++; c[i + 2]++; }
    if (c[i] >= 2 && !pair) { c[i] -= 2; dfs(i, m, t, 1); c[i] += 2; }
    if (m + t < 4) {
      if (c[i] >= 2) { c[i] -= 2; dfs(i, m, t + 1, pair); c[i] += 2; }
      if (suit && r < 8 && c[i + 1]) { c[i]--; c[i + 1]--; dfs(i, m, t + 1, pair); c[i]++; c[i + 1]++; }
      if (suit && r < 7 && c[i + 2]) { c[i]--; c[i + 2]--; dfs(i, m, t + 1, pair); c[i]++; c[i + 2]++; }
    }
    const k = c[i]; c[i] = 0; dfs(i + 1, m, t, pair); c[i] = k; // 剩下的当孤张
  };
  dfs(0, melds, 0, 0);
  if (!melds) { const p = c.filter(x => x >= 2).length, kinds = c.filter(x => x).length; best = Math.min(best, 6 - p + Math.max(0, 7 - kinds)); }
  return best;
}
export const isWin = (c, melds = 0) => sum(c) + melds * 3 === 14 && shanten(c, melds) === -1;

// 能不能全用顺子 / 全用刻子拆开（算番用）
function splits(c, kind) {
  const go = i => {
    while (i < N && !c[i]) i++;
    if (i >= N) return true;
    if (kind === 'pung') { if (c[i] !== 3) return false; c[i] = 0; const ok = go(i); c[i] = 3; return ok; }
    if (i >= 27 || i % 9 > 6 || !c[i + 1] || !c[i + 2]) return false;
    c[i]--; c[i + 1]--; c[i + 2]--; const ok = go(i); c[i]++; c[i + 1]++; c[i + 2]++; return ok;
  };
  for (let p = 0; p < N; p++) if (c[p] >= 2) { c[p] -= 2; const ok = go(0); c[p] += 2; if (ok) return true; }
  return false;
}
export function fanOf(c, melds, { zimo = false, last = false } = {}) {
  const out = [['胡牌', 1]], all = [...c]; melds.forEach(m => m.tiles.forEach(t => all[t]++));
  const suits = new Set(), hasHonor = all.slice(27).some(x => x); for (let i = 0; i < 27; i++) if (all[i]) suits.add(Math.floor(i / 9));
  const seven = !melds.length && c.every(x => x % 2 === 0);
  if (suits.size <= 1) out.push(hasHonor ? (suits.size ? ['混一色', 3] : ['字一色', 8]) : ['清一色', 6]);
  if (seven && !splits(c, 'chow')) out.push(['七对', 4]);
  else if (melds.every(m => m.type !== 'chi') && splits(c, 'pung')) out.push(['对对胡', 3]);
  else if (melds.every(m => m.type === 'chi') && splits(c, 'chow')) out.push(['平胡', 1]);
  for (let t = 31; t < 34; t++) if (all[t] >= 3) out.push([HONOR[t - 27] + (t === 31 ? '（红中）' : t === 32 ? '（发财）' : '（白板）'), 1]);
  const g = melds.filter(m => m.type === 'gang').length; if (g) out.push([`杠 ×${g}`, g]);
  if (!melds.length) out.push(['门清', 1]);
  if (zimo) out.push(['自摸', 1]);
  if (last) out.push(['海底捞月', 1]);
  return out;
}

// ---------------- 电脑玩家 ----------------
export function bestDiscard(hand, melds, seen) {
  const c = toCounts(hand); let best = null;
  for (let t = 0; t < N; t++) if (c[t]) {
    c[t]--;
    const s = shanten(c, melds);
    let v = s * 100;
    // 同样的向听数：留下进张多的，先打孤张和字牌
    if (!best || s <= best.s) {
      let ukeire = 0;
      for (let d = 0; d < N; d++) { const left = 4 - c[d] - (seen ? seen[d] : 0); if (left > 0 && (c[d] || (d < 27 && ((d % 9 && c[d - 1]) || (d % 9 < 8 && c[d + 1]) || (d % 9 > 1 && c[d - 2]) || (d % 9 < 7 && c[d + 2]))) )) { c[d]++; if (shanten(c, melds) < s) ukeire += left; c[d]--; } }
      v -= ukeire;
      if (t >= 27) v -= .5;
    }
    c[t]++;
    if (!best || v < best.v) best = { t, v, s };
  }
  return best;
}

export class MahjongGame {
  // seats: 4 个名字，0 号是你。ui: { update(game), ask(game, options) → Promise, say(seat, text) }。delay = 电脑想牌的毫秒数
  constructor({ names, ui, delay = 600, rng = Math.random, slip = 0 }) {
    Object.assign(this, { names, ui, delay, rng, slip });
    this.dead = false;
    const wall = []; for (let t = 0; t < N; t++) for (let i = 0; i < 4; i++) wall.push(t);
    for (let i = wall.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [wall[i], wall[j]] = [wall[j], wall[i]]; }
    this.wall = wall; this.hands = [[], [], [], []]; this.melds = [[], [], [], []]; this.river = [[], [], [], []];
    for (let i = 0; i < 13; i++) for (const h of this.hands) h.push(wall.pop());
    this.hands.forEach(h => h.sort((a, b) => a - b));
    this.turn = Math.floor(rng() * 4); this.drawn = null; this.last = null; this.over = null;
  }
  wait(k = 1) { return this.delay ? new Promise(r => setTimeout(r, this.delay * k)) : null; }
  seen() { const s = new Array(N).fill(0); this.river.flat().forEach(t => s[t]++); this.melds.flat().forEach(m => m.tiles.forEach(t => s[t]++)); return s; }
  take(seat, tiles) { for (const t of tiles) { const i = this.hands[seat].indexOf(t); this.hands[seat].splice(i, 1); } }

  selfOptions(seat) {
    const c = toCounts(this.hands[seat]), m = this.melds[seat];
    return {
      hu: isWin(c, m.length),
      gang: this.wall.length ? [...Array(N).keys()].filter(t => c[t] === 4 || (c[t] === 1 && m.some(x => x.type === 'peng' && x.tiles[0] === t))) : []
    };
  }
  claimOptions(seat, t, from) {
    const c = toCounts(this.hands[seat]), m = this.melds[seat].length, o = { hu: false, peng: c[t] >= 2, gang: c[t] === 3 && this.wall.length > 0, chi: [] };
    c[t]++; o.hu = isWin(c, m); c[t]--;
    if (seat === (from + 1) % 4 && t < 27) for (const a of [t - 2, t - 1, t]) if (a >= 0 && Math.floor(a / 9) === Math.floor(t / 9) && a % 9 <= 6) { const need = [a, a + 1, a + 2].filter(x => x !== t); if (need.every(x => c[x])) o.chi.push(need); }
    return o;
  }
  aiSelf(seat) {
    const o = this.selfOptions(seat), m = this.melds[seat].length;
    if (o.hu) return { type: 'hu' };
    const c = toCounts(this.hands[seat]);
    for (const t of o.gang) { const s0 = shanten(c, m), k = c[t]; c[t] = 0; const s1 = shanten(c, k === 4 ? m + 1 : m); c[t] = k; if (s1 <= s0) return { type: 'gang', tile: t }; }
    return { type: 'discard', tile: bestDiscard(this.hands[seat], m, this.seen()).t };
  }
  aiClaim(seat, t, o) {
    if (o.hu) return { type: 'hu' };
    const c = toCounts(this.hands[seat]), m = this.melds[seat].length, s0 = shanten(c, m);
    if (o.gang) { c[t] -= 3; const s = shanten(c, m + 1); c[t] += 3; if (s <= s0) return { type: 'gang' }; }
    if (o.peng) { c[t] -= 2; const s = shanten(c, m + 1); c[t] += 2; if (s < s0 || (s === s0 && t >= 31)) return { type: 'peng' }; }
    for (const need of o.chi) { need.forEach(x => c[x]--); const s = shanten(c, m + 1); need.forEach(x => c[x]++); if (s < s0) return { type: 'chi', need }; }
    return { type: 'pass' };
  }
  win(seat, { zimo, from }) {
    const fans = fanOf(toCounts(this.hands[seat]), this.melds[seat], { zimo, last: !this.wall.length });
    this.over = { seat, zimo, from, fans, total: fans.reduce((a, [, n]) => a + n, 0) };
  }

  async play() {
    let draw = true;
    while (!this.over && !this.dead) {
      const s = this.turn;
      if (draw) {
        if (!this.wall.length) { this.over = { seat: -1, fans: [], total: 0 }; break; }
        this.drawn = this.wall.pop(); this.hands[s].push(this.drawn);
      } else this.drawn = null;
      this.ui.update(this);
      let act;
      if (s === 0) act = await this.ui.ask(this, { kind: 'self', ...(draw ? this.selfOptions(0) : { hu: false, gang: [] }) });
      else { await this.wait(); act = draw ? this.aiSelf(s) : { type: 'discard', tile: bestDiscard(this.hands[s], this.melds[s].length, this.seen()).t };
        if (act.type === 'discard' && this.rng() < this.slip) act.tile = this.hands[s][Math.floor(Math.random() * this.hands[s].length)]; } // 长辈会让一让你，偶尔乱打一张
      if (this.dead) break;
      if (act.type === 'hu') { this.win(s, { zimo: true }); break; }
      if (act.type === 'gang') {
        const t = act.tile, old = this.melds[s].find(x => x.type === 'peng' && x.tiles[0] === t);
        if (old) { this.take(s, [t]); old.type = 'gang'; old.tiles.push(t); } else { this.take(s, [t, t, t, t]); this.melds[s].push({ type: 'gang', tiles: [t, t, t, t], dark: true }); }
        this.hands[s].sort((a, b) => a - b); this.ui.say(s, '杠！'); draw = true; continue;
      }
      const t = act.tile; this.take(s, [t]); this.hands[s].sort((a, b) => a - b); this.river[s].push(t); this.last = { seat: s, tile: t }; this.drawn = null;
      this.ui.update(this); this.ui.say(s, tileName(t), true);

      // 其他人要不要：胡 > 碰/杠 > 吃
      const want = {};
      for (let k = 1; k < 4; k++) {
        const q = (s + k) % 4, o = this.claimOptions(q, t, s);
        if (!o.hu && !o.peng && !o.chi.length) continue;
        want[q] = q === 0 ? await this.ui.ask(this, { kind: 'claim', tile: t, from: s, ...o }) : this.aiClaim(q, t, o);
        if (this.dead) return this.over;
      }
      const find = ty => [1, 2, 3].map(k => (s + k) % 4).find(q => want[q] && ty.includes(want[q].type));
      let q = find(['hu']);
      if (q !== undefined) { this.river[s].pop(); this.hands[q].push(t); this.win(q, { zimo: false, from: s }); break; }
      q = find(['peng', 'gang']); if (q === undefined) q = find(['chi']);
      if (q === undefined) { this.turn = (s + 1) % 4; draw = true; if (s !== 0) await this.wait(.35); continue; }
      const w = want[q]; this.river[s].pop();
      if (w.type === 'chi') { this.take(q, w.need); this.melds[q].push({ type: 'chi', tiles: [...w.need, t].sort((a, b) => a - b), got: t }); this.ui.say(q, '吃！'); draw = false; }
      if (w.type === 'peng') { this.take(q, [t, t]); this.melds[q].push({ type: 'peng', tiles: [t, t, t] }); this.ui.say(q, '碰！'); draw = false; }
      if (w.type === 'gang') { this.take(q, [t, t, t]); this.melds[q].push({ type: 'gang', tiles: [t, t, t, t] }); this.ui.say(q, '杠！'); draw = true; }
      this.turn = q; this.last = null; this.ui.update(this); await this.wait(.6);
    }
    if (this.over) this.ui.update(this);
    return this.over;
  }
}

// ---------------- 牌面（SVG）和桌面 ----------------
const DOTS = { 1: [[1, 1]], 2: [[1, 0], [1, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [2, 0], [0, 2], [2, 2]], 5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]], 6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]], 7: [[0, -.15], [1, .15], [2, .45], [.3, 1.35], [1.7, 1.35], [.3, 2.1], [1.7, 2.1]], 8: [[.3, -.2], [1.7, -.2], [.3, .53], [1.7, .53], [.3, 1.27], [1.7, 1.27], [.3, 2], [1.7, 2]], 9: [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2]] };
const STICKS = { 2: [[1, 0], [1, 1]], 3: [[1, 0], [.4, 1], [1.6, 1]], 4: [[.4, 0], [1.6, 0], [.4, 1], [1.6, 1]], 5: [[.2, 0], [1.8, 0], [1, .5], [.2, 1], [1.8, 1]], 6: [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]], 7: [[1, -.12, .72], [0, .5, .72], [1, .5, .72], [2, .5, .72], [0, 1.12, .72], [1, 1.12, .72], [2, 1.12, .72]], 8: [[-.1, 0], [.6, 0], [1.3, 0], [2.1, 0], [-.1, 1], [.6, 1], [1.3, 1], [2.1, 1]], 9: [[0, -.12, .72], [1, -.12, .72], [2, -.12, .72], [0, .5, .72], [1, .5, .72], [2, .5, .72], [0, 1.12, .72], [1, 1.12, .72], [2, 1.12, .72]] };
const faceCache = {};
export function tileSVG(t) {
  if (faceCache[t]) return faceCache[t];
  const R = '#c8102e', G = '#1f7a3a', B = '#1f4fa3', n = t % 9 + 1, txt = (s, x, y, size, c) => `<text x="${x}" y="${y}" font-size="${size}" fill="${c}" text-anchor="middle" font-weight="700" font-family="STKaiti,KaiTi,'Noto Serif SC',serif">${s}</text>`;
  let g = '';
  if (t < 9) g = txt(NUM[n - 1], 30, 34, 30, '#1c1c2a') + txt('萬', 30, 70, 32, R);
  else if (t < 18) {
    const r = n === 1 ? 20 : n <= 4 ? 9.5 : 7.6;
    g = DOTS[n].map(([x, y], i) => { const cx = 15 + x * 15, cy = 18 + y * 22, c = n === 1 ? R : n === 7 ? (i < 3 ? G : R) : [B, G, R][(n + Math.floor(y * 1.01) + i) % 3]; return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${c}" stroke-width="${r * .32}"/><circle cx="${cx}" cy="${cy}" r="${r * .42}" fill="${c}"/>`; }).join('');
  } else if (t < 27) {
    if (n === 1) g = `<path d="M30 12c10 4 14 14 9 24l8 24-12-10-5 20-5-20-12 10 8-24c-5-10-1-20 9-24z" fill="${G}"/><circle cx="30" cy="24" r="6" fill="#fff"/><circle cx="30" cy="24" r="3" fill="${R}"/><path d="M30 40v26" stroke="${R}" stroke-width="3"/>`;
    else g = STICKS[n].map(([x, y, k = 1], i) => { const cx = 15 + x * 15, cy = 24 + y * 32, h = 13 * k, c = (n === 5 && i === 2) || (n === 7 && i === 0) || (n === 9 && i % 3 === 1) ? R : i % 2 ? B : G; return `<rect x="${cx - 3}" y="${cy - h}" width="6" height="${h * 2}" rx="3" fill="${c}"/><path d="M${cx - 4} ${cy}h8" stroke="#fff" stroke-width="1.6"/>`; }).join('');
  } else if (t === 33) g = `<rect x="13" y="14" width="34" height="52" rx="3" fill="none" stroke="${B}" stroke-width="4"/><rect x="19" y="20" width="22" height="40" fill="none" stroke="${B}" stroke-width="1.5"/>`;
  else g = txt(t === 32 ? '發' : HONOR[t - 27], 30, 56, 44, t === 31 ? R : t === 32 ? G : '#1c1c2a');
  return faceCache[t] = `<svg viewBox="0 0 60 80" aria-label="${tileName(t)}">${g}</svg>`;
}

// 把一局画在 root 里。onDone(over, close) 在一局结束时调用
export class MahjongTable {
  constructor(root, { names, esc, say, sound, onDone }) { Object.assign(this, { root, names, esc, sayOut: say, sound, onDone }); this.start(); }
  start() {
    this.pick = null; this.pend = null; this.hint = null;
    this.root.innerHTML = `<div class="mj"><div class="mj-op" data-s="2"></div><div class="mj-op side" data-s="3"></div><div class="mj-pool"></div><div class="mj-op side" data-s="1"></div><div class="mj-me"><div class="mj-info"></div><div class="mj-melds"></div><div class="mj-hand"></div><div class="mj-acts"></div></div></div>`;
    this.game = new MahjongGame({ names: this.names, ui: this, slip: .22 });
    this.game.play().then(o => { if (o && !this.game.dead) { this.showEnd(o); this.onDone(o); } });
  }
  close() { this.game.dead = true; if (this.pend) { this.pend({ type: 'pass' }); this.pend = null; } }
  say(seat, text, quiet) { this.sayOut(seat, text, quiet); if (!quiet) this.flash(seat, text); else this.sound('tile'); }
  flash(seat, text) { const el = document.createElement('div'); el.className = 'mj-flash s' + seat; el.textContent = text; this.root.firstChild.appendChild(el); setTimeout(() => el.remove(), 900); this.sound('claim'); }
  tile(t, cls = '', attr = '') { return `<span class="mjt ${cls}" ${attr}>${t < 0 ? '' : tileSVG(t)}</span>`; }
  meldHTML(ms) { return ms.map(m => `<span class="mj-meld">${m.tiles.map((t, i) => this.tile(m.dark && (i === 0 || i === 3) ? -1 : t, m.dark && (i === 0 || i === 3) ? 'xs back' : 'xs')).join('')}</span>`).join(''); }
  update(g) {
    this.g = g; const q = s => this.root.querySelector(s); if (!q('.mj-pool')) return;
    const open = !!g.over;
    for (const s of [1, 2, 3]) q(`.mj-op[data-s="${s}"]`).innerHTML = `<b class="${g.turn === s && !open ? 'on' : ''}">${this.esc(g.names[s])}</b><div class="mj-backs">${open ? g.hands[s].slice().sort((a, b) => a - b).map(t => this.tile(t, 'xs')).join('') : g.hands[s].map(() => this.tile(-1, 'xs back')).join('')}</div><div>${this.meldHTML(g.melds[s])}</div>`;
    q('.mj-pool').innerHTML = [2, 3, 1, 0].map(s => `<div class="mj-river"><i>${s ? this.esc(g.names[s].slice(0, 2)) : '我'}</i>${g.river[s].map((t, i) => this.tile(t, 'xs' + (g.last && g.last.seat === s && i === g.river[s].length - 1 ? ' last' : ''))).join('')}</div>`).join('') + `<div class="mj-left">还剩 ${g.wall.length} 张</div>`;
    q('.mj-melds').innerHTML = this.meldHTML(g.melds[0]);
    this.drawHand();
  }
  drawHand() {
    const g = this.g, box = this.root.querySelector('.mj-hand'), hand = [...g.hands[0]]; let extra = null;
    if (g.drawn != null && g.turn === 0 && !g.over) { extra = hand.splice(hand.lastIndexOf(g.drawn), 1)[0]; }
    hand.sort((a, b) => a - b);
    const can = this.opt && this.opt.kind === 'self', all = extra == null ? hand : [...hand, extra];
    box.innerHTML = all.map((t, i) => this.tile(t, `me${can ? ' can' : ''}${this.pick === i ? ' up' : ''}${this.hint === t && can ? ' hint' : ''}${extra != null && i === all.length - 1 ? ' new' : ''}`, `data-i="${i}" data-t="${t}"`)).join('');
    if (can) box.querySelectorAll('.mjt').forEach(el => el.onclick = () => { const i = +el.dataset.i; if (this.pick === i) this.answer({ type: 'discard', tile: +el.dataset.t }); else { this.pick = i; this.drawHand(); } });
    const c = toCounts(all), n = g.melds[0].length, s = all.length % 3 === 1 ? shanten(c, n) : Math.min(...[...new Set(all)].map(t => { c[t]--; const v = shanten(c, n); c[t]++; return v; }));
    this.root.querySelector('.mj-info').textContent = g.over ? '' : can ? '轮到你：点一下选牌，再点一下打出' + (s === 0 ? ' · 可以听牌了！' : '') : s <= 0 ? '🎯 你听牌了！' : `再凑 ${s} 张就听牌`;
  }
  ask(g, opt) {
    this.opt = opt; this.pick = null; this.hint = null; this.drawHand();
    const acts = this.root.querySelector('.mj-acts'), list = [];
    if (opt.hu) list.push(['胡！', { type: 'hu' }, 'gold']);
    if (opt.kind === 'self') { opt.gang.forEach(t => list.push([`杠 ${tileName(t)}`, { type: 'gang', tile: t }])); }
    else {
      if (opt.gang) list.push(['杠', { type: 'gang' }]);
      if (opt.peng) list.push(['碰', { type: 'peng' }]);
      opt.chi.forEach(need => list.push([`吃 ${need.map(tileName).join(' ')}`, { type: 'chi', need }]));
      list.push(['过', { type: 'pass' }]);
    }
    acts.innerHTML = (opt.kind === 'claim' ? `<span class="mj-ask">${this.esc(g.names[opt.from])} 打出 ${tileName(opt.tile)}</span>` : '') + list.map((l, i) => `<button class="btn sm ${l[2] || ''}" data-i="${i}">${l[0]}</button>`).join('') + (opt.kind === 'self' ? '<button class="btn sm" data-hint>💡 帮我看看</button>' : '');
    acts.querySelectorAll('[data-i]').forEach(b => b.onclick = () => this.answer(list[+b.dataset.i][1]));
    const h = acts.querySelector('[data-hint]'); if (h) h.onclick = () => { this.hint = bestDiscard(g.hands[0], g.melds[0].length, g.seen()).t; this.drawHand(); };
    return new Promise(r => this.pend = r);
  }
  answer(a) { const p = this.pend; if (!p) return; this.pend = null; this.opt = null; this.root.querySelector('.mj-acts').innerHTML = ''; p(a); }
  showEnd(o) {
    const el = document.createElement('div'); el.className = 'mj-end';
    el.innerHTML = `<b>${o.seat < 0 ? '流局，牌摸完了' : o.seat === 0 ? '🎉 你胡了！' : `${this.esc(this.names[o.seat])} 胡了`}</b>${o.seat >= 0 ? `<div>${o.zimo ? '自摸' : `${this.esc(this.names[o.from])} 放炮`} · ${o.fans.map(([n, k]) => `${n} ${k} 番`).join('、')} · 共 ${o.total} 番</div>` : ''}<div class="mj-prize"></div><button class="btn gold">再来一局</button>`;
    this.root.querySelector('.mj-acts').replaceChildren(el); el.querySelector('button').onclick = () => this.start();
    el.scrollIntoView({ block: 'nearest' });
  }
  prize(text) { const p = this.root.querySelector('.mj-prize'); if (p) p.textContent = text; }
}
