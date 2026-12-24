// ============================================================================
// Blender 模型库：加载 assets/models/*.glb，按名字取零件
// 模型由 tools/blender/build_assets.py 生成；材质名 = 换色槽（skin / hair / outfit / wall / main）
// ============================================================================
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const parts = new Map();   // 名字 → [{ geo, slot, mtx }]
const mats = new Map();
const vcMat = (color, glow) => {
  const key = color + (glow ? '*' : '');
  if (!mats.has(key)) mats.set(key, glow
    ? new THREE.MeshBasicMaterial({ vertexColors: true, color })
    : new THREE.MeshStandardMaterial({ vertexColors: true, color, roughness: .72, metalness: 0 }));
  return mats.get(key);
};

export const tintMat = color => vcMat(color, false);

export async function loadModels() {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  await Promise.all(['people', 'folk', 'home', 'room', 'street'].map(async f => {
    const gltf = await loader.loadAsync(new URL(`../assets/models/${f}.glb`, import.meta.url).href);
    gltf.scene.updateMatrixWorld(true);
    for (const o of gltf.scene.children) {
      const list = [];
      o.traverse(m => { if (m.isMesh) list.push({ geo: m.geometry, slot: m.material.name, mtx: m.matrixWorld.clone() }); }); // 压缩过的顶点要乘回这个矩阵
      parts.set((f === 'folk' ? 'lo/' : '') + o.name, list);
    }
  }));
}
export const hasModel = name => parts.has(name);

// 取一个模型。tint = { 换色槽: '#颜色' }；shadow=false 时不投影子
export function model(name, tint = {}, shadow = true) {
  const g = new THREE.Group(); g.name = name;
  for (const { geo, slot, mtx } of parts.get(name) || []) {
    const glow = slot === 'glow';
    const m = new THREE.Mesh(geo, vcMat(tint[slot] || '#ffffff', glow));
    m.userData.slot = slot; mtx.decompose(m.position, m.quaternion, m.scale);
    if (!glow && shadow) { m.castShadow = true; m.receiveShadow = true; }
    g.add(m);
  }
  return g;
}

// ---------------- 人物 ----------------
export const SUIT_COLOR = { caishen: '#c8102e', gold: '#e8b33b', lion: '#e0182f', nian: '#d9531e', bigcaishen: '#e8b33b' };
const pick = (prefix, v, d) => hasModel(prefix + v) ? prefix + v : prefix + d;

// 骨架和关节名字是动画要用的：legL legR armL armR upper head inc
function assemble(a, suit, lo = '') { // lo = 'lo/' 用省面版零件（眼睛嘴巴照用原版，不然会糊）
  const rig = new THREE.Group(), P = {};
  const tint = { skin: a.skin, hair: a.hairColor, outfit: SUIT_COLOR[suit] || a.outfit };
  const at = (parent, name, x = 0, y = 0, z = 0) => { const m = model(/^(eyes|mouth)_/.test(name) ? name : lo + name, tint); m.position.set(x, y, z); parent.add(m); return m; };
  const up = new THREE.Group(); up.position.y = .42; rig.add(up); P.upper = up;
  for (const s of [-1, 1]) {
    P[s < 0 ? 'legR' : 'legL'] = at(rig, 'leg', s * .12, .42, 0);
    const arm = at(up, 'arm', s * .262, .49, 0);
    P[s < 0 ? 'armR' : 'armL'] = arm;
  }
  at(up, pick('torso_', suit ? 'tang' : a.cloth, 'tang'));
  P.inc = at(up, 'incense', 0, .3, .5); P.inc.visible = false;
  const hd = new THREE.Group(); hd.position.y = .96; up.add(hd); P.head = hd;
  at(hd, 'head'); at(hd, pick('eyes_', a.eyes, 'dot')); at(hd, pick('mouth_', a.mouth, 'smile'));
  const hat = suit && suit !== 'gold';
  if (!hat) at(hd, pick('hair_', a.hair, 'short'));
  if (suit && hasModel('suit_' + suit)) at(hd, 'suit_' + suit);
  if (suit === 'bigcaishen') at(P.armR, 'hand_ingot');
  if (a.acc === 'scarf') at(up, 'acc_scarf');
  else if (!hat && hasModel('acc_' + a.acc)) at(hd, 'acc_' + a.acc);
  rig.traverse(o => { if (o.isMesh) o.receiveShadow = false; });
  return { rig, P };
}

// 把 root 底下的零件焊成一两个网格（颜色写进顶点）。skip = 要单独动的关节
function weld(root, skip = []) {
  root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(), by = { vc: [], glow: [] }, drop = [];
  (function walk(o) { for (const c of o.children) { if (skip.includes(c)) continue; if (c.isMesh) by[c.userData.slot === 'glow' ? 'glow' : 'vc'].push(c); walk(c); } })(root);
  for (const c of [...root.children]) if (!skip.includes(c)) drop.push(c);
  const out = [], v = new THREE.Vector3(), M = new THREE.Matrix4(), N = new THREE.Matrix3();
  for (const [kind, list] of Object.entries(by)) {
    if (!list.length) continue;
    let n = 0, k = 0; for (const m of list) { n += m.geometry.attributes.position.count; k += m.geometry.index.count; }
    const P = new Float32Array(n * 3), Q = new Float32Array(n * 3), C = new Float32Array(n * 3), I = new Uint32Array(k); let b = 0, j = 0;
    for (const m of list) {
      const { position: p, normal: q, color: c } = m.geometry.attributes, t = m.material.color, ix = m.geometry.index; M.multiplyMatrices(inv, m.matrixWorld); N.getNormalMatrix(M);
      for (let i = 0; i < p.count; i++) { const o = (b + i) * 3; v.fromBufferAttribute(p, i).applyMatrix4(M).toArray(P, o); v.fromBufferAttribute(q, i).applyMatrix3(N).normalize().toArray(Q, o); C[o] = c.getX(i) * t.r; C[o + 1] = c.getY(i) * t.g; C[o + 2] = c.getZ(i) * t.b; }
      for (let i = 0; i < ix.count; i++) I[j++] = ix.getX(i) + b; b += p.count;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Q, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setIndex(new THREE.BufferAttribute(I, 1));
    const m = new THREE.Mesh(g, vcMat('#ffffff', kind === 'glow')); m.castShadow = kind === 'vc'; out.push(m);
  }
  drop.forEach(o => root.remove(o)); out.forEach(o => root.add(o)); return out.map(o => o.geometry);
}
// 会走动的人物：每个关节焊成一块，一个人从二十几次绘制降到七次左右。换造型时记得 dispose
export function buildChibi(a, suit, lite) { // lite：用省面版零件
  const { rig, P } = assemble(a, suit, lite ? 'lo/' : ''), geos = [];
  for (const [n, skip] of [[P.legL], [P.legR], [P.armL], [P.armR], [P.head], [P.inc], [P.upper, [P.armL, P.armR, P.head, P.inc]]]) geos.push(...weld(n, skip));
  return { rig, P, dispose: () => geos.forEach(g => g.dispose()) };
}
// 一双筷子，握在右手
export function chopsticks() {
  const g = new THREE.Group();
  for (const s of [-1, 1]) { const geo = new THREE.BoxGeometry(.016, .4, .016); geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 3).fill(1), 3)); const m = new THREE.Mesh(geo, vcMat('#8a3a1c', false)); m.position.set(s * .016, -.52, -.03); m.rotation.set(.18, 0, s * .03); g.add(m); }
  return g;
}
// 街上的配角：整个人只画一次（wave = 右手另外动）
export function staticChibi(a, { pose = '', wave = false } = {}) {
  const { rig, P } = assemble(a, null, 'lo/'); P.inc.parent.remove(P.inc);
  P.armL.rotation.set(0, 0, .25); P.armR.rotation.set(0, 0, -.25);
  if (pose === 'sit') { P.legL.rotation.x = P.legR.rotation.x = -1.4; const k = Math.random(); P.armL.rotation.set(-.9 - k * .5, 0, .12); P.armR.rotation.set(-1.4 + k * .6, 0, -.12); P.head.rotation.set(.06, (k - .5) * .7, 0); }
  if (pose === 'spark') P.armR.rotation.set(-1.5, 0, -.1);
  let arm = null; if (wave) { P.armR.updateWorldMatrix(true, false); arm = new THREE.Group(); arm.position.setFromMatrixPosition(P.armR.matrixWorld); P.armR.parent.remove(P.armR); P.armR.position.set(0, 0, 0); P.armR.rotation.set(0, 0, 0); arm.add(P.armR); if (pose === 'sit') arm.add(chopsticks()); weld(arm); arm.rotation.z = -.25; }
  weld(rig); if (arm) rig.add(arm); return { g: rig, arm };
}
