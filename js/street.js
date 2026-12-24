// 新马年货夜市：天空、店屋、摊子、灯笼、圆桌和街上的人。模型来自 tools/blender/street.py
// 数量多的东西（灯笼、光晕、红纸、椰树）都合并成一次绘制，手机才跑得动
import * as THREE from 'three';
import { model, tintMat, staticChibi } from './models.js';

// ---------------- 内容表：想改摊子名字、叫卖词，改这里 ----------------
export const STALLS = {
  bakkwa:  { name: '香肉干', call: ['肉干现烤！香喷喷！', '来来来，试吃免费！', '买两斤送半斤咯！'], tip: '炭火慢慢烤，甜甜咸咸。过年送礼，一定要有它！' },
  cookies: { name: '年饼铺', call: ['黄梨塔、蜂窝饼！', '年饼五罐一百！', '自家做的，好吃！'], tip: '黄梨就是「旺来」。家里摆一罐，客人来了旺旺旺！' },
  candy:   { name: '糖果王', call: ['糖果随便秤！', '瓜子花生，甜甜蜜蜜！', '小朋友，来吃糖！'], tip: '新年吃糖，一整年嘴巴都甜。' },
  couplet: { name: '春联福字', call: ['春联福字，现场写！', '贴福字，福气到！', '买春联咯！'], tip: '福字倒着贴，就是「福到了」。' },
  kumquat: { name: '年桔花卉', call: ['年桔大粒又靓！', '银柳一把十块！', '买桔回家，大吉大利！'], tip: '桔子要成双成对送，好事才会成双。' },
  lantern: { name: '灯笼世家', call: ['大红灯笼高高挂！', '灯笼最后几个了！', '照亮你家门口！'], tip: '挂红灯笼，年兽看到就不敢来。' },
  drinks:  { name: '凉茶甘蔗水', call: ['凉茶！甘蔗水！', '吃太多肉干，喝杯凉茶！', '冰的，冰的！'], tip: '过年热气重，喝杯菊花茶，明天继续吃。' },
  toys:    { name: '炮竹玩具', call: ['仙女棒！风车！', '好玩的在这里！', '砰砰砰，好热闹！'], tip: '在别人家门口放鞭炮很旺，不过放满十下会着火哦。' }
};
const TALK = ['来，吃多一点！', '哈哈哈，真的吗？', '你几时结婚啊？', '干杯！', '今年一定发！', '这个鱼很鲜！', '小孩长这么高了！', '等下去看烟花！', '好久没有这样坐着聊天了。'];
const KINDS = Object.keys(STALLS), SHOP = ['shop_a', 'shop_b', 'shop_c'];
const SHOP_WALLS = ['#bfe0d6', '#f6c9b8', '#f5e0a8', '#c9d8f0', '#e6cfe6', '#f3dcb0'], SHOP_ROOF = ['#9a4a30', '#8b3a2a', '#7a4436'];

const FAR = matchMedia('(pointer: coarse)').matches ? 26 : 34; // 超过这个距离的配角不画
const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
// 固定的随机数：每个人看到的街都一样
function seeded(n) { return () => { n = (n * 1664525 + 1013904223) >>> 0; return n / 4294967296; }; }

// ---------------- 天空 + 远处的组屋和城市 ----------------
function makeSky() {
  const g = new THREE.Group(), r = seeded(7);
  const sky = canvasTex(1024, 1024, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h * .56); gr.addColorStop(0, '#0a0c2a'); gr.addColorStop(.45, '#1a1c4c'); gr.addColorStop(.72, '#43295e'); gr.addColorStop(.9, '#8a4258'); gr.addColorStop(1, '#c06a4a');
    c.fillStyle = gr; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 420; i++) { const y = r() * h * .4; c.fillStyle = `rgba(255,${230 + r() * 25 | 0},${200 + r() * 55 | 0},${(.25 + r() * .7) * (1 - y / h / .45)})`; const s = r() < .08 ? 2.6 : 1.3; c.fillRect(r() * w, y, s, s); }
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 20), new THREE.MeshBasicMaterial({ map: sky, side: THREE.BackSide, fog: false, depthWrite: false })); dome.renderOrder = -3; g.add(dome);
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ fog: false, depthWrite: false, transparent: true, map: canvasTex(256, 256, c => { const gr = c.createRadialGradient(128, 128, 30, 128, 128, 128); gr.addColorStop(0, 'rgba(255,236,190,.55)'); gr.addColorStop(1, 'rgba(255,200,140,0)'); c.fillStyle = gr; c.fillRect(0, 0, 256, 256); c.fillStyle = '#fff3d2'; c.beginPath(); c.arc(128, 128, 44, 0, 7); c.fill(); c.fillStyle = 'rgba(214,190,150,.35)'; for (const [x, y, q] of [[112, 116, 11], [142, 138, 14], [136, 108, 7]]) { c.beginPath(); c.arc(x, y, q, 0, 7); c.fill(); } }) }));
  moon.scale.setScalar(52); moon.position.set(-62, 92, -190); moon.renderOrder = -2; g.add(moon);
  // 天际线：一整圈画在一张图上
  const W = 4096, H = 512, city = canvasTex(W, H, c => {
    const win = (x, y, w, h, sx, sy, p, cols) => { for (let i = x + 3; i < x + w - 3; i += sx) for (let j = y + 5; j < H - 60; j += sy) if (r() < p) { c.fillStyle = cols[r() * cols.length | 0]; c.fillRect(i, j, sx * .5, sy * .48); } };
    for (let x = 0; x < W;) { const w = 26 + r() * 46, h = 120 + r() * 210; c.fillStyle = `rgb(${46 + r() * 14 | 0},${32 + r() * 10 | 0},${74 + r() * 16 | 0})`; c.fillRect(x, H - h, w, h); win(x, H - h, w, h, 7, 9, .34, ['#ffd48a', '#8ac0ff', '#ffb070', '#c8b0ff']); if (r() < .3) { c.fillStyle = '#ff5a4a'; c.fillRect(x + w / 2 - 1, H - h - 14, 3, 14); } x += w + r() * 24; }
    const mark = (x, f) => { c.save(); c.translate(x, H); f(); c.restore(); };
    for (const x of [500, 2560]) mark(x, () => { c.fillStyle = '#3a2c62'; for (const s of [-1, 1]) { c.fillRect(s * 34 - 17, -300, 34, 300); c.fillRect(s * 34 - 12, -350, 24, 60); c.fillRect(s * 34 - 7, -388, 14, 50); c.beginPath(); c.moveTo(s * 34 - 5, -386); c.lineTo(s * 34, -455); c.lineTo(s * 34 + 5, -386); c.fill(); c.fillStyle = '#fff0c0'; for (let j = -340; j < -60; j += 8) c.fillRect(s * 34 - 14, j, 28, 3); c.fillStyle = '#3a2c62'; } c.fillStyle = '#ffe6a8'; c.fillRect(-20, -210, 40, 7); }); // 双峰塔
    for (const x of [1500, 3560]) mark(x, () => { for (const s of [-1, 0, 1]) { c.fillStyle = '#40305f'; c.beginPath(); c.moveTo(s * 74 - 24, 0); c.lineTo(s * 74 - 14, -240); c.lineTo(s * 74 + 14, -240); c.lineTo(s * 74 + 24, 0); c.fill(); c.fillStyle = '#ffd89a'; for (let j = -230; j < -60; j += 9) c.fillRect(s * 74 - 12, j, 24, 3); } c.fillStyle = '#6a5288'; c.beginPath(); c.moveTo(-130, -258); c.quadraticCurveTo(0, -236, 140, -266); c.lineTo(126, -240); c.lineTo(-116, -240); c.fill(); c.fillStyle = '#bfe6ff'; c.fillRect(-110, -246, 226, 3); }); // 三座塔顶着一条船
    for (let x = -20; x < W;) { // 前排组屋：一层层走廊灯
      const w = 130 + r() * 120, h = 105 + r() * 75, tone = ['#5a3a58', '#4a3a62', '#63424f'][r() * 3 | 0]; c.fillStyle = tone; c.fillRect(x, H - h, w, h); c.fillStyle = ['#c86a5a', '#5a8a9a', '#d8a45a'][r() * 3 | 0]; c.fillRect(x, H - h, 12, h); c.fillRect(x + w * .5, H - h - 12, 26, 12);
      for (let j = H - h + 9; j < H - 40; j += 13) { c.fillStyle = 'rgba(255,214,150,.28)'; c.fillRect(x + 14, j, w - 18, 3); for (let i = x + 17; i < x + w - 9; i += 11) if (r() < .62) { c.fillStyle = ['#ffd890', '#ffeecb', '#ffb468', '#ff7a5a'][r() * 4 | 0]; c.fillRect(i, j + 4, 6, 6); } }
      x += w + 16 + r() * 60;
    }
    c.fillStyle = '#1c1830'; for (let x = 0; x < W; x += 13) { c.beginPath(); c.arc(x, H - 14, 24 + r() * 26, 0, 7); c.fill(); }
  });
  city.wrapS = THREE.RepeatWrapping;
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(170, 170, 56, 48, 1, true), new THREE.MeshBasicMaterial({ map: city, side: THREE.BackSide, transparent: true, fog: false, depthWrite: false })); ring.position.y = 22; ring.renderOrder = -1; g.add(ring);
  return g;
}

// ---------------- 店屋 ----------------
// 返回 { g, R }，R.paint 换墙、瓦、门的颜色
export function makeShop(k, colors) {
  const g = new THREE.Group(), body = model(SHOP[((k % 3) + 3) % 3], colors); g.add(body);
  return { g, body, paint: c => body.traverse(o => { if (o.isMesh && c[o.userData.slot]) o.material = tintMat(c[o.userData.slot]); }) };
}

const soft = canvasTex(64, 64, c => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.3, 'rgba(255,255,255,.42)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
const LANTERN_COL = ['#ffffff', '#ffffff', '#ffffff', '#ffd9a0', '#ff9ac0'];

/** 整条街。ctx = { scene, colliders, zones, randomAvatar, plaque(文字)→mesh, makeBub()→气泡, burst } */
export class Street {
  constructor(ctx) {
    Object.assign(this, ctx); this.uT = { value: 0 };
    this.g = new THREE.Group(); this.scene.add(this.g); this.dyn = new THREE.Group(); this.g.add(this.dyn);
    this.sky = makeSky(); this.scene.add(this.sky);
    this.fillers = new Map(); this.taken = new Set(); this.gaps = new Set(); this.people = []; this.stalls = []; this.pools = []; this.maxZ = 0;
    this.roadTex = canvasTex(1024, 512, (c, w, h) => { // 宽 14.8 米：骑楼砖、水沟、中间石板
      const r = seeded(3), px = w / 14.8; c.fillStyle = '#7d6a62'; c.fillRect(0, 0, w, h);
      for (let j = 0; j < 8; j++) for (let i = -1; i < 9; i++) { const v = 118 + r() * 34 | 0; c.fillStyle = `rgb(${v},${v * .86 | 0},${v * .78 | 0})`; const x = 3.2 * px + i * 74 + (j % 2) * 37; c.fillRect(Math.max(x + 1.5, 3.2 * px), j * 64 + 1.5, 71, 61); }
      for (const s of [0, 1]) { const x = s ? w - 3.2 * px : 0; for (let j = 0; j < 16; j++) for (let i = 0; i < 7; i++) { const a = (i + j) % 2; c.fillStyle = a ? '#b8674a' : '#a5583f'; c.fillRect(x + i * 31.7 + 1, j * 32 + 1, 30, 30); c.fillStyle = 'rgba(255,220,170,.18)'; if (a) c.fillRect(x + i * 31.7 + 11, j * 32 + 11, 10, 10); } const q = s ? w - 3.2 * px : 3.2 * px - 18; c.fillStyle = '#4a3f3c'; c.fillRect(q, 0, 18, h); c.fillStyle = '#8f837a'; for (let j = 0; j < 32; j++) c.fillRect(q + 3, j * 16 + 2, 12, 9); }
    });
    this.roadTex.wrapS = this.roadTex.wrapT = THREE.RepeatWrapping;
    this.road = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: this.roadTex, roughness: .82 })); this.road.receiveShadow = true; this.g.add(this.road);
    const plazaTex = canvasTex(1024, 1024, (c, w) => {
      const r = seeded(9), R = w / 2; c.fillStyle = '#5d4c48'; c.fillRect(0, 0, w, w); c.translate(R, R);
      for (let k = 0; k < 13; k++) { const n = 6 + k * 6, r0 = k * R / 13, r1 = (k + 1) * R / 13; for (let i = 0; i < n; i++) { const a = i / n * 6.2832 + k * .3, b = a + 6.2832 / n - 3 / (r1 + 9), v = 112 + r() * 34 | 0; c.fillStyle = k === 4 || k === 9 ? (i % 2 ? '#a8452f' : '#c9843f') : `rgb(${v},${v * .86 | 0},${v * .77 | 0})`; c.beginPath(); c.arc(0, 0, r1 - 2, a, b); c.arc(0, 0, r0 + 1, b, a, true); c.fill(); } }
    });
    const plaza = new THREE.Mesh(new THREE.CircleGeometry(17, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: plazaTex, roughness: .85 })); plaza.position.set(0, .012, -21); plaza.receiveShadow = true; this.g.add(plaza);
    this.light = new THREE.PointLight(0xffa860, 26, 17, 1.35); this.scene.add(this.light); // 跟着你走的暖光；另一盏真灯在客厅
    this.tables();
    // 广场外围的矮墙，挡住空地
    for (let i = 0; i < 5; i++) { this.add('alley', -17.2, -10 - i * 4.7, Math.PI / 2); if (i) this.add('alley', 17.2, -12 - i * 4.7, -Math.PI / 2); }
    for (const s of [-1, 1]) for (const x of [9.6, 14.3]) this.add('alley', s * x, -32.5);
  }
  add(name, x, z, ry = 0, parent = this.g) { const m = model(name); m.position.set(x, 0, z); m.rotation.y = ry; parent.add(m); return m; }
  person(x, z, ry, o = {}) {
    const p = staticChibi(o.avatar || this.randomAvatar(), o); p.g.traverse(m => { m.castShadow = false; }); p.g.position.set(x, o.y || 0, z); p.g.rotation.y = ry; p.g.scale.setScalar(o.s || 1.05); (o.parent || this.g).add(p.g);
    const it = { ...p, x, y: o.y || 0, z, ry, ph: x * 3 + z * 7, lines: o.lines, next: 2 + Math.random() * 12, bub: null, r: o.r || 0, kid: !!o.kid }; this.people.push(it); return it;
  }
  // 庙前的四张大圆桌：现在是给大家看的，位置先留好
  tables() {
    this.diners = []; this.tableObj = []; this.tableAt = [[-6.9, -10.9], [-11.6, -10.6], [-12.6, -15.6], [12.9, -17.2]];
    const r = seeded(21);
    this.tableAt.forEach(([x, z], k) => {
      this.tableObj.push(this.add('roundtable', x, z, k * .4)); this.colliders.push({ x, z, hx: 1.45, hz: 1.45 }); this.pools.push([x, z, 3.4]);
      for (let i = 0; i < 8; i++) { // 每桌五位街坊，留三个空位（镜头前面、对面各一个，不挡视线）；坐满了街坊会让位
        if ([[0, 1, 5], [0, 1, 5], [0, 4, 7], [1, 4, 5]][k].includes(i)) continue;
        const a = i / 8 * Math.PI * 2 + k * .4, p = this.person(x + Math.sin(a) * 1.38, z + Math.cos(a) * 1.38, a + Math.PI, { pose: 'sit', wave: true, y: .04, lines: TALK, s: r() < .2 ? .85 : 1.02 }); p.dine = true; this.diners.push({ t: k, i, p });
      }
    });
    for (const [x, z, a] of [[-3.7, -13.7, .4], [-2.8, -14.2, -.6]]) this.person(x, z, a, { s: .74, kid: true, pose: 'spark', lines: ['仙女棒！好漂亮！', '看我画圈圈！', '哇！！'] });
    for (const [x, z, a] of [[10.2, -20.9, -.9], [11.1, -21.6, -1.6], [-3.6, -20.0, 2.6]]) this.person(x, z, a, { lines: ['保佑一家平安。', '今年香火好旺！', '求了一支上上签！'] });
  }
  setTaken(lot, on = true) { on ? this.taken.add(lot) : this.taken.delete(lot); if (this.maxZ) this.fill(); }
  // 没人住的地皮先盖空屋；有人认领就让位
  fill() {
    for (let lot = 0; 20 + lot * 6 <= this.maxZ; lot++) {
      const has = this.fillers.get(lot);
      if (this.taken.has(lot)) { if (has) { this.g.remove(has.g); this.colliders.splice(this.colliders.indexOf(has.c), 1); this.fillers.delete(lot); } continue; }
      if (has) continue;
      const side = lot % 2 ? 1 : -1, z = 20 + lot * 6, { g } = makeShop(lot + 1, { wall: SHOP_WALLS[lot % 6], roof: SHOP_ROOF[lot % 3], door: ['#5a2a1a', '#2f6b5a', '#7a1f1f'][lot % 3] });
      g.position.set(side * 10, 0, z); g.rotation.y = -side * Math.PI / 2; const p = this.plaque('吉屋 · 等你来住'); p.position.set(0, 3.92, 4.34); g.add(p); this.g.add(g);
      const c = { x: side * 10, z, hx: 4.4, hz: 3.7 }; this.colliders.push(c); this.fillers.set(lot, { g, c });
    }
  }
  setLength(maxZ) {
    if (maxZ <= this.maxZ) return; this.maxZ = maxZ;
    const len = maxZ + 12; this.road.scale.set(14.8, 1, len); this.road.position.set(0, .01, maxZ / 2 - 3); this.roadTex.repeat.set(1, len / 7.4);
    this.fill();
    // 两栋房子中间：矮墙 + 两个摊子
    for (const [side, first] of [[-1, 2], [1, -4]]) for (let z = first; z < maxZ - 2; z += 12) {
      const key = side + ':' + z; if (this.gaps.has(key)) continue; this.gaps.add(key);
      this.add('alley', side * 8.9, z, -side * Math.PI / 2); this.colliders.push({ x: side * 7, z, hx: 1.75, hz: 2.35 });
      for (const q of [-1, 1]) this.stall(side, z + q * 1.13);
    }
    if (this.end) { this.g.remove(this.end); } // 街尾：一道墙和一排灯，街道变长就往后移
    this.end = new THREE.Group(); for (const x of [-4.8, 0, 4.8]) this.add('alley', x, maxZ + 3.2, Math.PI, this.end); this.g.add(this.end);
    this.dress();
  }
  stall(side, z) {
    const k = KINDS[(this.stalls.length * 3 + (side > 0 ? 1 : 0)) % KINDS.length], x = side * 6.35, ry = -side * Math.PI / 2, d = STALLS[k];
    this.add('stall_' + k, x, z, ry);
    const v = this.person(x + side * .3, z, ry, { lines: d.call, wave: true, r: 9, y: .1 });
    const s = { k, v, x, z }; this.stalls.push(s); this.pools.push([side * 4.7, z, 2.1]);
    this.zones.push({ key: `stall_${this.stalls.length}`, kind: 'stall', pos: new THREE.Vector3(side * 4.55, 0, z), r: 1.15, title: d.name, stall: s });
    // 有些摊子前面站着看货的人
    if (this.stalls.length % 3 === 1) { this.person(side * 4.75, z + .62, side * Math.PI / 2, { lines: ['老板，这个怎么卖？', '买多一点，明天请客。', '便宜一点啦！'], r: 7 }); this.colliders.push({ x: side * 4.75, z: z + .62, hx: .1, hz: .1 }); }
  }
  // 灯笼、电线、光晕、地上的光、红纸、椰树：街道变长时整批重做
  dress() {
    for (const o of this.dyn.children) { if (o.geometry && !o.userData.shared) o.geometry.dispose(); } this.dyn.clear();
    const r = seeded(11), L = [], bulbs = [], wire = [], strand = (a, b, n, sag, big = 1) => {
      const f = t => new THREE.Vector3().lerpVectors(a, b, t).add(new THREE.Vector3(0, -sag * 4 * t * (1 - t), 0));
      for (let i = 0; i < 14; i++) wire.push(f(i / 14), f((i + 1) / 14));
      for (let i = 0; i < n; i++) { const p = f((i + .5) / n), s = (.22 + r() * .1) * big; L.push([p.x, p.y - s * 1.25, p.z, s, LANTERN_COL[r() * 5 | 0]]); if (i) { const q = f(i / n); bulbs.push([q.x, q.y - .05, q.z]); } }
    }, V = (x, y, z) => new THREE.Vector3(x, y, z);
    for (let z = -13; z < this.maxZ; z += 6) if (Math.abs(z - 17) > 1.5) strand(V(-6.1, 6.2, z), V(6.1, 6.2, z), 9, .75, 1.12); // 横跨街道
    for (let i = 0, z = -10; z + 6 < this.maxZ; i++, z += 6) if (z !== 14) { const s = i % 2 ? -1 : 1; strand(V(s * 6.1, 6.0, z), V(-s * 6.1, 6.0, z + 6), 8, .9, .9); } // 斜着串过去
    for (const s of [-1, 1]) { strand(V(s * 6, 6.2, -13), V(s * 4, 5.6, -25.6), 9, .7, 1.1); strand(V(s * 6, 6.2, -13), V(s * 13.5, 4.6, -19), 7, .5); strand(V(s * 13.5, 4.6, -19), V(s * 5.5, 5.4, -26), 7, .6); }
    strand(V(-6, 5.6, -7.6), V(-14.4, 4.7, -9), 7, .5); strand(V(-14.4, 4.7, -9), V(-13.5, 4.6, -19), 7, .5);
    const src = model('lantern').children[0], sp = src.geometry.attributes.position, geo = new THREE.BufferGeometry(), fp = [], tv = new THREE.Vector3(); src.updateMatrix();
    for (let i = 0; i < sp.count; i++) fp.push(...tv.fromBufferAttribute(sp, i).applyMatrix4(src.matrix).toArray()); // 压缩过的顶点先还原，灯笼才能在显卡里摇
    geo.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3)); geo.setAttribute('color', src.geometry.attributes.color); geo.setIndex(src.geometry.index);
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true }); mat.onBeforeCompile = sh => { sh.uniforms.uT = this.uT; sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\nfloat w = sin(uT * 1.5 + instanceMatrix[3].z * 2.3 + instanceMatrix[3].x) * .09; transformed.x += (transformed.y - 1.) * w;\n#endif'); };
    const im = new THREE.InstancedMesh(geo, mat, L.length), M = new THREE.Matrix4(), C = new THREE.Color(); im.frustumCulled = false;
    L.forEach(([x, y, z, s, c], i) => { M.makeScale(s, s, s).setPosition(x, y, z); im.setMatrixAt(i, M); im.setColorAt(i, C.set(c)); }); this.dyn.add(im);
    this.dyn.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(wire), new THREE.LineBasicMaterial({ color: '#1c1020' })));
    const pts = (list, size, color, opacity) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(list.flat(), 3)); this.dyn.add(new THREE.Points(g, new THREE.PointsMaterial({ size, map: soft, color, opacity, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }))); };
    pts(L.map(l => l.slice(0, 3)), 1.9, '#ff5a22', .42); pts(bulbs, .42, '#ffe0a0', 1);
    // 地上一圈圈暖光
    const P = [...this.pools]; for (let z = -13; z < this.maxZ; z += 6) for (const x of [-3, 0, 3]) P.push([x, z, 2.6]);
    const pool = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: soft, color: '#ff8a3c', transparent: true, opacity: .34, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), P.length); pool.frustumCulled = false;
    P.forEach(([x, z, s], i) => { M.makeScale(s, 1, s).setPosition(x, .035, z); pool.setMatrixAt(i, M); }); this.dyn.add(pool);
    const feet = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.5, 1.5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: soft, color: '#1a0c14', transparent: true, opacity: .8, depthWrite: false }), this.people.length); feet.frustumCulled = false; // 配角脚下的软影
    this.people.forEach((p, i) => feet.setMatrixAt(i, M.makeTranslation(p.x, .04, p.z))); this.dyn.add(feet);
    // 鞭炮红纸：庙前和路边最多
    const n = Math.round(this.maxZ * 16) + 900, q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), po = new THREE.Vector3();
    const paper = new THREE.InstancedMesh(new THREE.PlaneGeometry(.13, .06).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), n); paper.frustumCulled = false; paper.receiveShadow = true;
    for (let i = 0; i < n; i++) { let x, z; if (i < 900) { const a = r() * 6.283, d = Math.sqrt(r()) * 12; x = Math.sin(a) * d; z = -17 + Math.cos(a) * d * .75; } else { const side = r() < .5 ? -1 : 1; x = side * (4.9 - r() * r() * 4.9); z = r() * (this.maxZ + 8) - 8; } e.set((r() - .5) * .7, r() * 6.28, (r() - .5) * .7); q.setFromEuler(e); const s = .6 + r() * .9; M.compose(po.set(x, .03 + r() * .02, z), q, sc.set(s, s, s)); paper.setMatrixAt(i, M); paper.setColorAt(i, C.set(['#e0182f', '#c8102e', '#ff4a4a', '#f2b42a'][r() * 3.3 | 0])); } this.dyn.add(paper);
    // 屋后的椰树（广场两边不种，留出看烟花的天空）
    const T = []; for (let z = -34; z < this.maxZ + 14; z += 6.5) for (const s of [-1, 1]) if (z > -5 || z < -33) T.push([s * (15.5 + r() * 4), z + r() * 3, .85 + r() * .4, r() * 6.28]); for (let x = -9; x <= 9; x += 6) T.push([x, this.maxZ + 7 + r() * 3, 1, r() * 6.28], [x * 1.4, -41 - r() * 3, 1.15, r() * 6.28]);
    for (const m of model('palm').children) { const o = new THREE.InstancedMesh(m.geometry, m.material, T.length); o.userData.shared = true; o.frustumCulled = false; m.updateMatrix(); T.forEach(([x, z, s, a], i) => o.setMatrixAt(i, M.makeRotationY(a).scale(sc.set(s, s, s)).setPosition(x, 0, z).multiply(m.matrix))); this.dyn.add(o); }
  }
  // 站着、坐着的人各只画一两次，轻轻摇动；靠近了会说话
  update(dt, T, player, place) {
    this.uT.value = T; const on = this.g.visible; this.sky.position.set(player.x, 0, player.z); this.light.position.set(player.x, 3.6, player.z + .6);
    for (const p of this.people) {
      if (!on) { if (p.bub) p.bub.el.style.visibility = 'hidden'; continue; }
      const d = Math.hypot(player.x - p.x, player.z - p.z); if (d > FAR) { p.g.visible = false; if (p.bub) p.bub.el.style.visibility = 'hidden'; continue; } p.g.visible = true;
      p.g.position.y = p.y + Math.abs(Math.sin(T * 1.7 + p.ph)) * .02; p.g.rotation.z = Math.sin(T * 1.3 + p.ph) * .025; p.g.rotation.y = p.ry + Math.sin(T * .6 + p.ph) * .16;
      if (p.away) p.g.visible = false; // 有真人坐这里：街坊让位
      if (p.dine) { p.toss = (p.toss || 0) - dt; const c = (T * .13 + p.ph) % 1; p.arm.rotation.set(p.toss > 0 ? (p.lift ? -2.2 + Math.sin(T * 15 + p.ph) * .5 : -1.9) : c < .16 ? -1.15 - Math.sin(c / .16 * Math.PI) * 1.05 : -1.15, 0, -.12); }
      else if (p.arm) p.arm.rotation.z = p.waving > 0 ? -2.5 + Math.sin(T * 12) * .35 : -.25; p.waving = (p.waving || 0) - dt;
      if (p.kid && d < 22 && (p.sp = (p.sp || 0) - dt) < 0) { p.sp = .16; const a = T * 3 + p.ph; this.burst(new THREE.Vector3(p.x + Math.sin(p.ry) * .55 + Math.cos(a) * .2, 1.0 + Math.sin(a) * .22, p.z + Math.cos(p.ry) * .55), ['#fff3c4', '#ffd36b'], 9, 1.3, .16, .45, -1); }
      if (p.lines && !p.away && d < (p.r || 6) && !(this.quiet && this.quiet(p))) { p.next -= dt; if (p.next < 0) { p.next = 9 + Math.random() * 14; this.say(p, p.lines[Math.random() * p.lines.length | 0]); this.onCall && p.arm && !p.dine && this.onCall(d); } }
      if (p.bub) { if (p.away || performance.now() > p.bub.until) p.bub.el.hidden = true; else place(p.bub.el, p.g.position, p.kid ? 1.75 : 2.3); }
    }
  }
  say(p, text, ms = 2800) { p.bub = p.bub || { el: this.makeBub() }; p.bub.el.textContent = text; p.bub.el.hidden = false; p.bub.until = performance.now() + ms; if (p.arm) p.waving = 1.6; }
}
