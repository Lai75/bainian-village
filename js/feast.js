// 庙前的大圆桌：坐下、夹菜、干杯、聊天、一起捞生、抬头看烟花。同桌的真人会同步
import * as THREE from 'three';
import { model } from './models.js';
import { DISHES, TALKS } from './home-data.js';
import { pickReply, lineOf } from './table-talk.js';

// ---------------- 内容表：想改吉祥话，改这里 ----------------
// 捞生下料：[料, 吉祥话, 颜色]
export const TOSS = [
  ['🐟 鱼生', '年年有余！', '#ff9a7a'], ['🥕 红萝卜丝', '鸿运当头！', '#ff7a1a'], ['🥬 青萝卜丝', '青春常驻！', '#5aa83a'],
  ['🤍 白萝卜丝', '步步高升！', '#f6f2e4'], ['🥜 花生碎', '金银满屋！', '#d8a048'], ['🍯 酸梅酱、薄脆', '甜甜蜜蜜，满地黄金！', '#ffd34a']
];
const YELL = ['捞起！捞起！', '风生水起！', '步步高升！', '大吉大利！', 'Huat ah！', '发啊！！', '再高一点！', '越捞越旺！'];
// 捞多高（米）→ [最低高度, 说法, 夜空写什么字, 多几点福气]
const LEVELS = [[9, '捞到天上去啦！今年一路发到尾！', '发福旺', 12], [5, '风生水起！好高好旺！', '发旺', 8], [2.5, '步步高升，好彩头！', '发', 4], [0, '慢慢捞，福气也慢慢来！', '福', 0]];
const CHEER = ['干杯！新年快乐！', '饮胜！！', '身体健康！', '恭喜发财！', '一起发！'];
const TASTE = ['，太好吃了！', '，好香！', '，再来一口！', '，有妈妈的味道。'];
const THANKS = ['哎哟，这么乖！你也吃！', '谢谢！你自己也夹啊！', '有你夹的特别香！', '够了够了，碗都满了！'];
const CHIME = ['对对对！', '哈哈哈！', '说得好，干杯！', '来，先吃菜！', '我也是这样想！'];

const NICK = ['阿福', '阿旺', '阿乐', '阿宝', '阿吉', '阿满', '阿喜', '阿顺']; // 同桌街坊的称呼
const STEP = 1.35, ADD = TOSS.length * STEP, LIFT = 9, VIEW = [.8, 1.25, 1.05, -.8]; // VIEW = 每张桌坐下时镜头的方向
const SPOT = [[-4.7, -10.9], [-11.4, -12.9], [-10.4, -15.9], [12.6, -14.9]]; // 从哪里走近桌子
const rand = a => a[Math.random() * a.length | 0], clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------------- 会飞的菜丝 ----------------
class Shreds {
  constructor(scene, x, z) {
    this.g = new THREE.Group(); this.g.position.set(x, 1.0, z); scene.add(this.g);
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(.4, .28, .05, 28), new THREE.MeshStandardMaterial({ color: '#fbf6ea', roughness: .4 })); this.g.add(plate);
    this.n = TOSS.length * 26; this.m = new THREE.InstancedMesh(new THREE.BoxGeometry(.022, .022, .17), new THREE.MeshStandardMaterial({ roughness: .7 }), this.n); this.m.frustumCulled = false; this.g.add(this.m);
    const c = new THREE.Color(); this.s = [];
    for (let i = 0; i < this.n; i++) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * .3; this.s.push({ h: [Math.sin(a) * r, .05 + (.3 - r) * .42 * Math.random() + .02, Math.cos(a) * r], p: new THREE.Vector3(0, -9, 0), v: new THREE.Vector3(), r: new THREE.Euler(Math.random() * .6, a * 3, Math.random() * .6), w: 0, on: false }); this.m.setColorAt(i, c.set(TOSS[i % TOSS.length][2])); }
  }
  add(k) { this.s.forEach((q, i) => { if (i % TOSS.length === k) { q.on = true; q.p.set(q.h[0], 1 + Math.random() * .5, q.h[2]); q.v.set(0, 0, 0); } }); }
  toss(power) { for (const q of this.s) { if (q.p.y > q.h[1] + .25 || Math.random() < .25) continue; const vy = 2.4 + Math.random() * power, t = vy * 2 / 6; q.v.set((q.h[0] * 3 - q.p.x) / t + (Math.random() - .5) * .5, vy, (q.h[2] * 3 - q.p.z) / t + (Math.random() - .5) * .5); q.w = (Math.random() - .5) * 14; } }
  update(dt) {
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), zero = new THREE.Vector3();
    this.s.forEach((q, i) => {
      if (q.on) { q.v.y -= 6 * dt; q.p.addScaledVector(q.v, dt); q.r.x += q.w * dt; if (q.p.y < q.h[1]) { q.p.set(...q.h); q.v.set(0, 0, 0); q.w = 0; } }
      this.m.setMatrixAt(i, M.compose(q.p, Q.setFromEuler(q.r), q.on ? one : zero));
    }); this.m.instanceMatrix.needsUpdate = true;
  }
  dispose() { this.g.removeFromParent(); this.g.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); this.m.dispose(); }
}

/** ctx 见 index.html 里 new Feast(...) */
export class Feast {
  constructor(ctx) {
    Object.assign(this, ctx); this.seat = null; this.shows = new Map(); this.plates = new Map(); this.finale = 0; this.look = 0; this.give = 'me'; this.log = []; this.last = []; this.shift = 0;
    this.zoneList = this.street.tableAt.map(([x, z], t) => { const zn = { key: 'feast_' + t, kind: 'feast', pos: new THREE.Vector3(SPOT[t][0], 0, SPOT[t][1]), r: 1.8, title: '年夜饭大圆桌', obj: this.street.tableObj[t], t }; this.zones.push(zn); return zn; });
    this.street.quiet = p => this.shows.size > 0 || this.talking || (this.seat && !this.street.diners.some(d => d.p === p && d.t === this.seat.t)); // 坐下后只听自己这桌；捞生时大家只喊吉祥话
    this.ui.bar.querySelector('#feastTap').addEventListener('pointerdown', e => { e.preventDefault(); this.tap(); });
    const { chat, input } = this.ui; chat.querySelector('#tcClose').onclick = () => this.closeTalk();
    const go = () => { const v = input.value; input.value = ''; this.say(v); }; chat.querySelector('#tcSend').onclick = () => { go(); input.focus(); };
    input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); go(); } if (e.key === 'Escape') this.closeTalk(); });
    const vv = window.visualViewport, kb = () => { chat.style.setProperty('--kb', Math.max(0, innerHeight - vv.height - vv.offsetTop) + 'px'); chat.style.setProperty('--vh', vv.height + 'px'); this.scroll(); }; if (vv) { vv.addEventListener('resize', kb); vv.addEventListener('scroll', kb); } // 手机键盘弹出来时，聊天框跟着往上
  }
  get talking() { return !this.ui.chat.hidden; }
  // ---- 座位 ----
  at(t, i, r = 1.38) { const [x, z] = this.street.tableAt[t], a = i / 8 * Math.PI * 2 + t * .4; return { x: x + Math.sin(a) * r, z: z + Math.cos(a) * r, a }; }
  sitters() { return this.remotes().filter(rp => rp.where === 'street' && rp.chara.pose === 'sit'); }
  friendAt(t, i) { const s = this.at(t, i); return this.sitters().find(rp => Math.hypot(rp.tx - s.x, rp.tz - s.z) < .4); }
  dinerAt(t, i) { return this.street.diners.find(d => d.t === t && d.i === i && !d.p.away); }
  friends(t) { let n = 0; for (let i = 0; i < 8; i++) if (this.friendAt(t, i)) n++; return n; }
  pick(t) { // 先挑空位里看得到你脸的；坐满了，街坊会让位给你
    const yaw = VIEW[t], score = i => -Math.cos(this.at(t, i).a - yaw) + (this.street.diners.some(d => d.t === t && d.i === i) ? -9 : 0) + (this.friendAt(t, (i + 1) % 8) || this.friendAt(t, (i + 7) % 8) ? 2 : 0); // 尽量坐在朋友旁边
    return [...Array(8).keys()].filter(i => !this.friendAt(t, i)).sort((a, b) => score(b) - score(a))[0];
  }
  place(t, i) { const s = this.at(t, i), P = this.player; this.seat = { t, i }; P.pos.set(s.x, 0, s.z); P.root.rotation.y = P.targetYaw = s.a + Math.PI; P.pose = 'sit'; P.sitY = .04; P.speed = 0; P.out = this.zoneList[t].pos.clone(); }
  sit(t) {
    const i = this.pick(t); if (i == null) return this.toast('这一桌坐满了，去旁边那桌吧');
    this.log = []; this.last = []; this.place(t, i); this.cam.enter(VIEW[t], t === 3 ? .76 : 1); this.player.play('wave', 1); this.player.say('大家新年好！'); this.sfx.ding();
    const near = this.street.diners.filter(d => d.t === t && !d.p.away); setTimeout(() => near.length && this.street.say(rand(near).p, rand(['来来来，坐！', '就等你开动了！', '快坐，菜要凉了！'])), 900);
    if (!this.tipped) { this.tipped = true; this.toast('可以夹菜、干杯、聊天。按「捞生」全桌一起来！'); }
    this.refresh();
  }
  // 站起来（自己按的，或走路、进屋等任何原因）之后收尾
  left() { this.seat = null; this.player.dining = false; this.cam.leave(); document.body.classList.remove('louing'); this.ui.bar.hidden = true; this.ui.modal.hidden = true; this.closeTalk(); this.look = 0; this.refresh(); }
  acts(t) {
    if (!this.seat) return [['🪑', '坐下', () => this.sit(t), .4]];
    if (this.shows.has(this.seat.t) || this.talking) return [];
    return [['🥗', '捞生', () => this.begin()], ['🥢', '夹菜', () => this.openFood()], ['🥂', '干杯', () => this.cheer(), 1.6], ['💬', '聊天', () => this.openTalk()], ['🧍', '起来', () => { this.standUp(); this.left(); }, .3]];
  }
  send(act, o = {}) { this.net(({ type: 'feast', act, t: this.seat.t, i: this.seat.i, ...o })); }

  // ---- 夹菜 ----
  // 可以夹菜给谁：左右两边的人，加上同桌的所有朋友
  sides() { const { t, i } = this.seat; return [[-1, '左边'], [1, '右边'], [2], [3], [4], [5], [6]].map(([d, side]) => { const j = (i + d + 8) % 8, f = this.friendAt(t, j), n = this.dinerAt(t, j); return (f || (side && n)) && { j, f, n, name: f ? f.data.name : side + '的街坊' }; }).filter(Boolean); }
  openFood() {
    const to = [{ id: 'me', name: '自己吃' }, ...this.sides().map(s => ({ id: s.j, name: '夹给' + s.name }))]; if (!to.some(q => q.id === this.give)) this.give = 'me';
    const { title, body, modal } = this.ui; title.textContent = '🥢 想吃哪一道？';
    body.innerHTML = `<div class="chips feast-to">${to.map(q => `<button class="chip ${q.id === this.give ? 'on' : ''}" data-to="${q.id}">${this.esc(q.name)}</button>`).join('')}</div><div class="feast-food">${Object.entries(DISHES).map(([k, d]) => `<button data-d="${k}"><img src="${this.thumb('dish_' + k)}" alt=""><b>${d.name}</b></button>`).join('')}</div>`;
    body.querySelectorAll('[data-to]').forEach(b => b.onclick = () => { this.give = b.dataset.to === 'me' ? 'me' : +b.dataset.to; body.querySelectorAll('[data-to]').forEach(q => q.classList.toggle('on', q === b)); });
    body.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { modal.hidden = true; this.eat(b.dataset.d); });
    modal.hidden = false;
  }
  eat(k) {
    if (!this.seat) return; const { t, i } = this.seat, d = DISHES[k], to = this.give === 'me' ? i : this.give, side = this.sides().find(s => s.j === to);
    this.player.play('eat', 1.5); this.sfx.pop(); this.serve(t, to, k);
    if (to === i || !side) setTimeout(() => this.player.say(d.name + rand(TASTE)), 900); else { this.player.say(`来，吃${d.name}！`); if (side.n) setTimeout(() => this.street.say(side.n.p, rand(THANKS)), 1300); }
    this.toast(`「${d.mean}」`); this.reward('feast_eat', 2, 5); this.mark('eat');
    this.send('eat', { d: k, to, toId: side && side.f ? side.f.data.id : '' });
  }
  serve(t, i, k) { // 盘子里真的多一道菜，过一会儿吃完
    const key = t + ':' + i, old = this.plates.get(key); if (old) old.m.removeFromParent();
    const s = this.at(t, i, .78), m = model('dish_' + k); m.scale.setScalar(.62); m.position.set(s.x, 1.5, s.z); m.rotation.y = s.a; this.street.g.add(m); this.plates.set(key, { m, age: 0 });
  }
  // ---- 干杯、聊天 ----
  cheer(remote) {
    const t = remote ? remote.t : this.seat.t; for (const c of this.charas(t)) c.play('cheer', 1.4); const n = this.npcs(t); n.forEach(p => { p.toss = 1.4; p.lift = false; });
    this.sfx.clink(); const [x, z] = this.street.tableAt[t]; this.burst(new THREE.Vector3(x, 1.7, z), ['#ffd36b', '#fff3c4'], 40, 2, .16, .9, -2);
    if (n.length) setTimeout(() => this.street.say(rand(n), rand(CHEER)), 300);
    if (!remote) { this.player.say(rand(CHEER)); this.reward('feast_cheer', 2, 3); this.send('cheer'); }
  }
  openTalk() {
    if (!this.seat) return; const { chat, chips, input } = this.ui, list = TALKS.map((q, k) => [Math.random(), k]).sort((a, b) => a[0] - b[0]).map(q => q[1]);
    chips.innerHTML = list.map(k => `<button data-k="${k}">${this.esc(TALKS[k].q)}</button>`).join(''); chips.scrollLeft = 0;
    chips.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { if (!this.seat) return; const k = +b.dataset.k, a = Math.random() * TALKS[k].a.length | 0, who = Math.random() * 8 | 0; this.talk(this.player, this.seat.t, k, a, who, this.meName()); this.send('talk', { k, a, who }); this.reward('feast_talk', 2, 5); this.mark('talk'); });
    chat.hidden = false; document.body.classList.add('tabletalk'); this.draw(); this.refresh(); if (matchMedia('(pointer: fine)').matches) input.focus();
  }
  closeTalk() { if (!this.talking) return; this.ui.input.blur(); this.ui.chat.hidden = true; document.body.classList.remove('tabletalk'); this.refresh(); }
  // 自己打的字：同桌朋友看得到，街坊会接话。有朋友在时，街坊只在听懂话题时才插嘴
  say(raw) {
    const text = String(raw || '').trim().slice(0, 60); if (!text || !this.seat) return; const { t } = this.seat, n = this.npcs(t).length;
    let re = n ? pickReply(text, this.last[t]) : null; if (re && this.friends(t) && !re.known && re.b < 0) re = null;
    if (re) { const keep = re.b >= 0 && this.last[t]; re = { r: re.r, a: re.a, b: re.b, who: keep ? keep.who : Math.random() * 8 | 0 }; }
    this.heard(t, this.player, this.meName(), text, re); this.send('say', { text, re }); this.reward('feast_talk', 2, 5); this.mark('talk');
  }
  heard(t, c, name, text, re) {
    const mine = this.seat && this.seat.t === t; c.say(text, 3800); this.line(name, text); if (mine) this.put(name, text, c === this.player ? 'me' : 'fr');
    const ans = re && lineOf(re); this.last[t] = ans ? { r: re.r | 0, a: re.a | 0, b: re.b == null ? -1 : re.b | 0, who: re.who & 7 } : null; if (ans) this.reply(t, re.who & 7, ans.replace('{n}', () => name), 1100 + ans.length * 45);
  }
  reply(t, who, text, wait) { setTimeout(() => { const n = this.street.diners.filter(d => d.t === t && !d.p.away); if (!n.length || this.shows.has(t) || this.inRoom()) return; const d = n[who % n.length]; this.street.say(d.p, text, 4200); if (this.seat && this.seat.t === t) this.put(NICK[(t * 3 + d.i) % 8], text, 'np'); }, wait); }
  put(name, text, kind) { this.log.push({ name, text, kind }); if (this.log.length > 40) this.log.shift(); if (this.talking) this.draw(); }
  draw() { this.ui.log.innerHTML = this.log.map(m => `<div class="tc-m ${m.kind}">${m.kind === 'me' ? '' : `<small>${this.esc(m.name)}</small>`}<span>${this.esc(m.text)}</span></div>`).join('') || '<p class="tc-empty">打字说句话，同桌的人会回你</p>'; this.scroll(); }
  scroll() { this.ui.log.scrollTop = 1e6; }
  talk(c, t, k, a, who, name = '朋友') { // 点现成的问题：每台电脑都由同一个位置的街坊回答
    c.say(TALKS[k].q, 2800); if (this.seat && this.seat.t === t) this.put(String(name).slice(0, 20), TALKS[k].q, c === this.player ? 'me' : 'fr'); this.last[t] = null; const n = this.npcs(t).length;
    if (n) this.reply(t, who, TALKS[k].a[a], 1500); if (n > 1) this.reply(t, who + 1, CHIME[(k + a) % CHIME.length], 4600);
  }
  npcs(t) { return this.street.diners.filter(d => d.t === t && !d.p.away).map(d => d.p); }
  charas(t) { const l = this.seat && this.seat.t === t ? [this.player] : []; for (let i = 0; i < 8; i++) { const f = this.friendAt(t, i); if (f) l.push(f.chara); } return l; }

  // ---- 捞生 ----
  begin() { if (!this.seat || this.shows.has(this.seat.t)) return; this.start(this.seat.t); this.send('lou'); this.player.say('来来来，大家一起捞生！'); this.sfx.gong(); }
  start(t) { if (this.shows.has(t)) return; const [x, z] = this.street.tableAt[t]; this.shows.set(t, { t, age: 0, step: -1, mine: 0, sent: 0, sendT: 0, counts: new Map(), auto: 0, yell: 0, sh: new Shreds(this.street.g, x, z) }); if (this.seat && this.seat.t === t) { this.ui.modal.hidden = true; this.closeTalk(); } this.refresh(); }
  tap() { const s = this.seat && this.shows.get(this.seat.t); if (!s || s.age < ADD || s.age > ADD + LIFT || s.mine >= 110) return; s.mine++; this.lift(s); this.sfx.tap(this.height(s)); this.player.play('lift', .45); }
  height(s) { let n = s.mine; for (const v of s.counts.values()) n += v; return Math.min(18.8, .8 + n * .1); }
  lift(s) { s.sh.toss(1.2 + this.height(s) * .28); }
  runShow(s, dt) {
    s.age += dt; s.sh.update(dt); const me = this.seat && this.seat.t === s.t, { bar, text, fill, tap } = this.ui, n = this.npcs(s.t); if (me && !s.done) { bar.hidden = false; document.body.classList.add('louing'); }
    if (s.age < ADD) {
      const k = Math.floor(s.age / STEP);
      if (k !== s.step) { s.step = k; s.sh.add(k); this.sfx.pop(); n.forEach(p => { p.toss = .5; p.lift = false; }); if (n.length) this.street.say(n[k % n.length], TOSS[k][1], 1500); }
      if (me) { text.innerHTML = `<b>${TOSS[k][0]}</b> ${TOSS[k][1]}`; fill.style.width = (s.age / ADD * 100) + '%'; tap.hidden = true; }
    } else if (s.age < ADD + LIFT) {
      if (s.step < 99) { s.step = 99; this.sfx.drum(); if (me) this.ui.buzz(40); }
      n.forEach(p => { p.toss = .3; p.lift = true; }); s.auto -= dt; if (s.auto < 0) { s.auto = .55; this.lift(s); }
      s.yell -= dt; if (s.yell < 0) { s.yell = 1.1; if (n.length) this.street.say(rand(n), rand(YELL), 1100); }
      for (const c of this.charas(s.t)) if (c !== this.player && !c.action) c.play('lift', .45);
      const h = this.height(s); if (me) { text.innerHTML = `<b>捞到 ${h.toFixed(1)} 米！</b> 还有 ${Math.ceil(ADD + LIFT - s.age)} 秒`; fill.style.width = Math.min(100, h * 10) + '%'; tap.hidden = false; }
    } else if (s.age > ADD + LIFT + 1 && !s.done) { s.done = true; this.finish(s, me, n); }
    else if (me && !s.done) { text.innerHTML = '<b>停！看看捞多高……</b>'; tap.hidden = true; }
    if (me && s.mine !== s.sent && (s.sendT -= dt) < 0) { s.sendT = 1; s.sent = s.mine; this.send('n', { n: s.mine }); }
    if (s.done && s.age > ADD + LIFT + 14) { s.sh.dispose(); this.shows.delete(s.t); this.refresh(); }
  }
  finish(s, me, n) {
    const h = this.height(s), L = LEVELS.find(l => h >= l[0]); this.sfx.gong(); this.finale = 13; this.glyphs = [...L[2]]; this.fwT = .3; this.glyphT = 3.4; this.fwRate = h > 5 ? .45 : .7;
    n.forEach((p, i) => { p.toss = 2.4; p.lift = true; setTimeout(() => this.street.say(p, i % 2 ? '哇，看天上！' : 'Huat ah！！'), i * 260); });
    if (!me) return; const f = this.friends(s.t); document.body.classList.remove('louing'); this.ui.bar.hidden = true; this.ui.tap.hidden = true; this.player.play('lift', 1.4); this.player.say('Huat ah！！', 2600);
    this.reward('lou_feast', 18 + L[3] + f * 5, 1, 2); this.mark('lousang'); this.toast(`捞到 ${h.toFixed(1)} 米：${L[1]}${f ? ` 和 ${f} 位朋友一起捞，更旺！` : ''}`); this.ui.buzz([60, 50, 60, 50, 160]);
  }
  // ---- 别人传来的 ----
  handle(ev, rp) {
    const t = ev.t | 0; if (this.inRoom() || t < 0 || t > 3) return; const mine = this.seat && this.seat.t === t, i = ev.i & 7;
    if (ev.act === 'lou') { this.start(t); if (rp) rp.chara.say('来来来，大家一起捞生！'); if (mine) { this.sfx.gong(); this.toast(`${ev.from || '朋友'} 开始捞生，一起来！`); } }
    else if (ev.act === 'n') { const s = this.shows.get(t); if (s && !s.done && s.counts.size < 8) { const v = clamp(ev.n | 0, 0, 110); if (v > (s.counts.get(ev.fromId) || 0)) { s.counts.set(ev.fromId, v); this.lift(s); } } }
    else if (ev.act === 'cheer') this.cheer({ t });
    else if (ev.act === 'say' && rp) { const text = String(ev.text || '').slice(0, 60); if (text) { this.heard(t, rp.chara, String(ev.from || '朋友').slice(0, 20), text, ev.re && typeof ev.re === 'object' ? ev.re : null); if (mine) this.sfx.pop(); } }
    else if (ev.act === 'talk' && rp && TALKS[ev.k] && TALKS[ev.k].a[ev.a]) this.talk(rp.chara, t, ev.k, ev.a, Math.abs(ev.who | 0), ev.from);
    else if (ev.act === 'eat' && Object.hasOwn(DISHES, ev.d)) {
      const d = DISHES[ev.d], to = ev.to & 7; this.serve(t, to, ev.d); if (rp) { rp.chara.play('eat', 1.5); rp.chara.say(to === i ? d.name + TASTE[0] : `来，吃${d.name}！`); }
      if (ev.toId === this.meId() && mine) { this.toast(`🥢 ${ev.from} 夹了${d.name}给你：「${d.mean}」`); this.sfx.ding(); this.reward('feast_got', 2, 5); setTimeout(() => this.player.say(rand(THANKS)), 1200); }
    }
  }
  update(dt) {
    if (this.inRoom()) { for (const s of this.shows.values()) s.sh.dispose(); this.shows.clear(); if (this.seat) this.left(); this.finale = 0; return; }
    const P = this.player; if (this.seat && (P.pose !== 'sit' || Math.hypot(P.pos.x - this.at(this.seat.t, this.seat.i).x, P.pos.z - this.at(this.seat.t, this.seat.i).z) > .5)) this.left();
    if (this.seat) { // 两个人同时抢同一张椅子：编号小的留下，另一个换位
      P.dining = true; const f = this.friendAt(this.seat.t, this.seat.i); if (f && f.data.id < this.meId()) { const j = this.pick(this.seat.t); if (j != null) this.place(this.seat.t, j); }
    }
    for (const rp of this.remotes()) { rp.chara.dining = false; }
    for (const d of this.street.diners) d.p.away = (this.seat && this.seat.t === d.t && this.seat.i === d.i) || !!this.friendAt(d.t, d.i);
    for (const rp of this.sitters()) if (this.street.tableAt.some(([x, z]) => Math.hypot(rp.tx - x, rp.tz - z) < 1.7)) { rp.chara.dining = true; rp.chara.sitY = .04; }
    for (const [k, p] of this.plates) { p.age += dt; p.m.position.y = Math.max(.82, 1.5 - p.age * 1.6); if (p.age > 7) { p.m.scale.multiplyScalar(.9); if (p.age > 7.5) { p.m.removeFromParent(); this.plates.delete(k); } } }
    for (const s of [...this.shows.values()]) this.runShow(s, dt);
    if (this.finale > 0) {
      this.finale -= dt; if ((this.fwT -= dt) < 0) { this.fwT = this.fwRate * (.6 + Math.random() * .8); this.sky(); }
      if (this.glyphs.length && (this.glyphT -= dt) < 0) { this.glyphT = 2.9; this.sky(this.glyphs.shift()); }
    }
    this.shift += ((this.talking ? 1 : 0) - this.shift) * Math.min(1, dt * 5);
    this.look += ((this.seat && this.finale > 0 ? 1 : 0) - this.look) * Math.min(1, dt * 1.6);
  }
}
