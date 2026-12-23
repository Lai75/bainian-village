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

export async function loadModels() {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  await Promise.all(['people', 'home', 'room'].map(async f => {
    const gltf = await loader.loadAsync(new URL(`../assets/models/${f}.glb`, import.meta.url).href);
    gltf.scene.updateMatrixWorld(true);
    for (const o of gltf.scene.children) {
      const list = [];
      o.traverse(m => { if (m.isMesh) list.push({ geo: m.geometry, slot: m.material.name, mtx: m.matrixWorld.clone() }); }); // 压缩过的顶点要乘回这个矩阵
      parts.set(o.name, list);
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
    mtx.decompose(m.position, m.quaternion, m.scale);
    if (!glow && shadow) { m.castShadow = true; m.receiveShadow = true; }
    g.add(m);
  }
  return g;
}

// ---------------- 人物 ----------------
export const SUIT_COLOR = { caishen: '#c8102e', gold: '#e8b33b', lion: '#e0182f', nian: '#d9531e', bigcaishen: '#e8b33b' };
const pick = (prefix, v, d) => hasModel(prefix + v) ? prefix + v : prefix + d;

// 骨架和关节名字是动画要用的：legL legR armL armR upper head inc
export function buildChibi(a, suit) {
  const rig = new THREE.Group(), P = {};
  const tint = { skin: a.skin, hair: a.hairColor, outfit: SUIT_COLOR[suit] || a.outfit };
  const at = (parent, name, x = 0, y = 0, z = 0) => { const m = model(name, tint); m.position.set(x, y, z); parent.add(m); return m; };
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
