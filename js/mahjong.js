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
  // ui: { update(game), ask(game, options, seat) → Promise, say(seat, text) }。human(seat) = 这个位子现在是不是真人。delay = 电脑想牌的毫秒数
  constructor({ ui, human = s => s === 0, delay = 600, rng = Math.random, slip = 0 }) {
    Object.assign(this, { ui, human, delay, rng, slip });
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
      if (this.human(s)) act = await this.ui.ask(this, { kind: 'self', ...(draw ? this.selfOptions(s) : { hu: false, gang: [] }) }, s);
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
      await Promise.all([1, 2, 3].map(async k => { // 几个真人同时问，不用一个等一个
        const q = (s + k) % 4, o = this.claimOptions(q, t, s);
        if (!o.hu && !o.peng && !o.chi.length) return;
        want[q] = this.human(q) ? await this.ui.ask(this, { kind: 'claim', tile: t, from: s, ...o }, q) : this.aiClaim(q, t, o);
      }));
      if (this.dead) return this.over;
      const find = ty => [1, 2, 3].map(k => (s + k) % 4).find(q => want[q] && ty.includes(want[q].type));
      let q = find(['hu']);
      if (q !== undefined) { this.river[s].pop(); this.hands[q].push(t); this.win(q, { zimo: false, from: s }); break; }
      q = find(['peng', 'gang']); if (q === undefined) q = find(['chi']);
      if (q === undefined) { this.turn = (s + 1) % 4; draw = true; if (!this.human(s)) await this.wait(.35); continue; }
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

// 把「我看到的牌局」画在 root 里。v 见 mahjong-room.js 的 viewOf：0 号永远是自己，1 右 2 对 3 左
export class MahjongTable {
  constructor(root, { esc, sound, onAnswer, onAgain, onSay }) {
    Object.assign(this, { root, esc, sound, onAnswer }); this.pick = this.hint = this.opt = null; this.askId = this.done = 0;
    root.innerHTML = `<div class="mj"><div class="mj-op" data-s="2"></div><div class="mj-op side" data-s="3"></div><div class="mj-pool"></div><div class="mj-op side" data-s="1"></div><div class="mj-me"><div class="mj-info"></div><div class="mj-melds"></div><div class="mj-hand"></div><div class="mj-acts"></div></div></div>
      <div class="mj-chat" hidden><div class="mj-log"></div><div class="tc-row"><input maxlength="40" placeholder="和牌友说句话…" autocomplete="off" enterkeyhint="send"><button class="btn sm gold">发送</button></div></div>`;
    const inp = root.querySelector('.mj-chat input'), go = () => { const v = inp.value.trim(); inp.value = ''; if (v) onSay(v); };
    root.querySelector('.mj-chat button').onclick = go; inp.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); go(); } });
    this.onAgain = onAgain;
  }
  q(s) { return this.root.querySelector(s); }
  flash(seat, text) { const el = document.createElement('div'); el.className = 'mj-flash s' + seat; el.textContent = text; this.root.firstChild.appendChild(el); setTimeout(() => el.remove(), 900); this.sound('claim'); }
  chat(seat, name, text) {
    const el = document.createElement('div'); el.className = 'mj-say s' + seat; el.textContent = text; this.root.firstChild.appendChild(el); setTimeout(() => el.remove(), 3500);
    const log = this.q('.mj-log'), d = document.createElement('div'); d.innerHTML = `<b>${this.esc(name)}：</b>${this.esc(text)}`; log.appendChild(d); while (log.children.length > 3) log.firstChild.remove(); this.sound('tile');
  }
  tile(t, cls = '', attr = '') { return `<span class="mjt ${cls}" ${attr}>${t < 0 ? '' : tileSVG(t)}</span>`; }
  meldHTML(ms) { return ms.map(m => `<span class="mj-meld">${m.tiles.map((t, i) => this.tile(m.dark && (i === 0 || i === 3) ? -1 : t, m.dark && (i === 0 || i === 3) ? 'xs back' : 'xs')).join('')}</span>`).join(''); }
  render(v) {
    this.v = v; const q = s => this.q(s), open = !!v.over, who = s => (v.human[s] ? '🟢 ' : '') + this.esc(v.names[s]);
    for (const s of [1, 2, 3]) q(`.mj-op[data-s="${s}"]`).innerHTML = `<b class="${v.turn === s && !open ? 'on' : ''}">${who(s)}</b><div class="mj-backs">${open && v.show ? v.show[s].map(t => this.tile(t, 'xs')).join('') : this.tile(-1, 'xs back').repeat(v.cnt[s])}</div><div>${this.meldHTML(v.melds[s])}</div>`;
    q('.mj-pool').innerHTML = [2, 3, 1, 0].map(s => `<div class="mj-river"><i>${s ? this.esc([...v.names[s]].slice(0, 2).join('')) : '我'}</i>${v.river[s].map((t, i) => this.tile(t, 'xs' + (v.last && v.last.seat === s && i === v.river[s].length - 1 ? ' last' : ''))).join('')}</div>`).join('') + `<div class="mj-left">还剩 ${v.left} 张</div>`;
    q('.mj-melds').innerHTML = this.meldHTML(v.melds[0]); q('.mj-chat').hidden = !v.human.slice(1).some(x => x);
    const a = v.ask && v.ask.id !== this.done ? v.ask : null;
    if (!a) { if (this.opt || !open) q('.mj-acts').innerHTML = ''; this.opt = null; this.askId = 0; this.end = 0; }
    else if (a.id !== this.askId) { this.askId = a.id; this.opt = a; this.pick = this.hint = null; this.end = a.left ? Date.now() + a.left * 1000 : 0; this.showActs(a); if (v.human.slice(1).some(x => x)) this.sound('turn'); }
    this.drawHand(); if (open && !q('.mj-end')) this.showEnd(v);
  }
  drawHand() {
    const v = this.v, box = this.q('.mj-hand'), hand = [...v.hand]; let extra = null;
    if (v.drawn != null && v.turn === 0 && !v.over && hand.includes(v.drawn)) extra = hand.splice(hand.lastIndexOf(v.drawn), 1)[0];
    hand.sort((a, b) => a - b);
    const can = this.opt && this.opt.kind === 'self', all = extra == null ? hand : [...hand, extra];
    box.innerHTML = all.map((t, i) => this.tile(t, `me${can ? ' can' : ''}${this.pick === i ? ' up' : ''}${this.hint === t && can ? ' hint' : ''}${extra != null && i === all.length - 1 ? ' new' : ''}`, `data-i="${i}" data-t="${t}"`)).join('');
    if (can) box.querySelectorAll('.mjt').forEach(el => el.onclick = () => { const i = +el.dataset.i; if (this.pick === i) this.answer({ type: 'discard', tile: +el.dataset.t }); else { this.pick = i; this.drawHand(); } });
    const c = toCounts(all), n = v.melds[0].length, s = all.length % 3 === 1 ? shanten(c, n) : Math.min(...[...new Set(all)].map(t => { c[t]--; const k = shanten(c, n); c[t]++; return k; }));
    this.info = v.over ? '' : can ? '轮到你：点一下选牌，再点一下打出' + (s === 0 ? ' · 可以听牌了！' : '') : (s <= 0 ? '🎯 你听牌了！' : `再凑 ${s} 张就听牌`) + (this.opt || !v.human[v.turn] || !v.turn ? '' : ` · 等 ${v.names[v.turn]} 出牌`);
    this.clock();
  }
  clock() { const el = this.q('.mj-info'); if (!el || !this.v) return; const k = this.end && this.opt ? Math.max(0, Math.ceil((this.end - Date.now()) / 1000)) : 0; const s = this.info + (k ? ` · ⏳ ${k} 秒` : ''); if (el.textContent !== s) el.textContent = s; el.classList.toggle('hurry', k > 0 && k <= 6); }
  showActs(opt) {
    const v = this.v, acts = this.q('.mj-acts'), list = [];
    if (opt.hu) list.push(['胡！', { type: 'hu' }, 'gold']);
    if (opt.kind === 'self') opt.gang.forEach(t => list.push([`杠 ${tileName(t)}`, { type: 'gang', tile: t }]));
    else {
      if (opt.gang) list.push(['杠', { type: 'gang' }]);
      if (opt.peng) list.push(['碰', { type: 'peng' }]);
      opt.chi.forEach(need => list.push([`吃 ${need.map(tileName).join(' ')}`, { type: 'chi', need }]));
      list.push(['过', { type: 'pass' }]);
    }
    acts.innerHTML = (opt.kind === 'claim' ? `<span class="mj-ask">${this.esc(v.names[opt.from])} 打出 ${tileName(opt.tile)}</span>` : '') + list.map((l, i) => `<button class="btn sm ${l[2] || ''}" data-i="${i}">${l[0]}</button>`).join('') + (opt.kind === 'self' ? '<button class="btn sm" data-hint>💡 帮我看看</button>' : '');
    acts.querySelectorAll('[data-i]').forEach(b => b.onclick = () => this.answer(list[+b.dataset.i][1]));
    const h = acts.querySelector('[data-hint]'); if (h) h.onclick = () => { const seen = toCounts([...this.v.river.flat(), ...this.v.melds.flat().flatMap(m => m.tiles)]); this.hint = bestDiscard(this.v.hand, this.v.melds[0].length, seen).t; this.drawHand(); };
  }
  answer(a) { if (!this.opt) return; const id = this.askId; this.done = id; this.opt = null; this.q('.mj-acts').innerHTML = ''; this.drawHand(); this.onAnswer(id, a); }
  showEnd(v) {
    const o = v.over, el = document.createElement('div'); el.className = 'mj-end';
    el.innerHTML = `<b>${o.seat < 0 ? '流局，牌摸完了' : o.seat === 0 ? '🎉 你胡了！' : `${this.esc(v.names[o.seat])} 胡了`}</b>${o.seat >= 0 ? `<div>${o.zimo ? '自摸' : `${this.esc(v.names[o.from])} 放炮`} · ${o.fans.map(([n, k]) => `${this.esc(n)} ${k} 番`).join('、')} · 共 ${o.total} 番</div>` : ''}<div class="mj-prize"></div>${v.host ? '<button class="btn gold">再来一局</button>' : '<div class="note">等桌主开下一局…</div>'}`;
    this.q('.mj-acts').replaceChildren(el); const b = el.querySelector('button'); if (b) b.onclick = () => this.onAgain();
    el.scrollIntoView({ block: 'nearest' });
  }
  prize(text) { const p = this.q('.mj-prize'); if (p) p.textContent = text; }
}
