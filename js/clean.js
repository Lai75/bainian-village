// ============================================================================
// 外来数据先过这里：联机消息、本机缓存、红包 / 拜访 / 邀请链接
// 公共频道谁都能发，所以只留下认识的字段，并限制类型、长度和大小
// 改了消息格式要一起改这里；检查：node tools/test-clean.mjs
// ============================================================================
import { OPT, cleanRoom } from './home-data.js';

export const MAX_HOUSES = 60, MAX_LOT = 63; // 门牌太大会盖出一整条街的空屋，把网页卡死
const SUITS = ['caishen', 'gold', 'lion', 'nian', 'bigcaishen'];

const obj = o => o && typeof o === 'object' && !Array.isArray(o) ? o : null;
const list = (a, n) => (Array.isArray(a) ? a : []).slice(-n);
const str = (s, n) => typeof s === 'string' || typeof s === 'number' ? String(s).slice(0, n) : '';
const num = (v, a, b, d = 0) => typeof v === 'number' && Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : d;
const int = (v, a, b, d = 0) => Math.round(num(v, a, b, d));
const time = t => int(t, 0, Date.now() + 60000); // 不收未来的时间，不然永远算「最新」
const color = (c, d) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c) ? c : d;
export const cleanId = s => typeof s === 'string' && /^[\w-]{1,40}$/.test(s) && !(s in {}) ? s : null;
export const cleanLot = v => Number.isInteger(v) && v >= 0 && v <= MAX_LOT ? v : null;
const where = w => typeof w === 'string' && w.startsWith('room:') && cleanId(w.slice(5)) ? w : 'street';
const couplet = c => Array.isArray(c) ? [str(c[0], 12) || '迎春接福', str(c[1], 12) || '万事如意'] : ['迎春接福', '万事如意'];

export function cleanAvatar(a) {
  a = obj(a) || {};
  return Object.fromEntries(Object.entries(OPT).map(([k, all]) => { const ok = all.map(x => Array.isArray(x) ? x[0] : x); return [k, ok.includes(a[k]) ? a[k] : ok[0]]; }));
}
const cleanSuit = s => SUITS.includes(s) ? s : null;

const cleanWish = w => obj(w) && str(w.id, 60) ? { id: str(w.id, 60), from: str(w.from, 16) || '村民', fromId: cleanId(w.fromId), text: str(w.text, 60), t: time(w.t) } : null;
const cleanPacket = p => {
  if (!obj(p) || !cleanId(p.id)) return null; const amt = int(p.amt, 0, 168);
  return amt > 0 ? { id: p.id, from: str(p.from, 16) || '村民', fromId: cleanId(p.fromId), amt, msg: str(p.msg, 30), t: time(p.t), ...(p.claimed ? { claimed: true } : {}) } : null;
};

export function cleanHouse(h) {
  if (!obj(h) || !cleanId(h.id)) return null;
  const s = { ...h, ...obj(h.style) }, name = str(h.name, 16) || '村民'; // 旧版把颜色直接放在屋子上
  return {
    id: h.id, lot: cleanLot(h.lot) ?? 0, createdAt: time(h.createdAt), updatedAt: time(h.updatedAt), name, title: str(h.title, 20),
    avatar: cleanAvatar(h.avatar), suit: cleanSuit(h.suit),
    style: { wall: color(s.wall, '#f6dcae'), roof: color(s.roof, '#8b1a1a'), door: color(s.door, '#b3121f'), plaque: str(s.plaque, 20) || name + '家', couplet: couplet(s.couplet) },
    decor: list(h.decor, 40).filter(cleanId), room: cleanRoom(h.room), lv: int(h.lv, 1, 5, 1), heat: int(h.heat, 0, 999999),
    wishes: list(h.wishes, 30).map(cleanWish).filter(Boolean), packets: list(h.packets, 20).map(cleanPacket).filter(Boolean)
  };
}

export function cleanPlayer(p) {
  if (!obj(p) || !cleanId(p.id)) return null;
  return {
    id: p.id, name: str(p.name, 16) || '村民', title: str(p.title, 20), avatar: cleanAvatar(p.avatar), suit: cleanSuit(p.suit),
    x: num(p.x, -500, 500), z: num(p.z, -500, 500), ry: num(p.ry, -100, 100), sp: num(p.sp, 0, 20), where: where(p.where), pose: p.pose === 'sit' ? 'sit' : '', lot: cleanLot(p.lot) ?? 0
  };
}

// 麻将（mj）和圆桌（feast）自己的字段在各自文件里检查，这里只管共用的
export function cleanEvent(ev) {
  if (!obj(ev) || typeof ev.type !== 'string') return null;
  const o = { ...ev, eid: str(ev.eid, 40), fromId: cleanId(ev.fromId), from: str(ev.from, 16) || '村民' };
  for (const k of ['toId', 'targetId', 'pktId']) if (k in ev) o[k] = cleanId(ev[k]);
  for (const [k, n] of [['toName', 16], ['targetName', 16], ['text', 80], ['line', 60], ['msg', 30]]) if (k in ev) o[k] = str(ev[k], n);
  if ('where' in ev) o.where = where(ev.where);
  for (const k of ['x', 'z']) if (k in ev) o[k] = num(ev[k], -500, 500);
  if ('lot' in ev) o.lot = cleanLot(ev.lot) ?? 0;
  if ('amount' in ev) o.amount = int(ev.amount, 1, 10, 1);
  if ('dmg' in ev) o.dmg = int(ev.dmg, 1, 20, 1);
  if ('total' in ev) o.total = int(ev.total, 0, 520);
  if ('stars' in ev) o.stars = int(ev.stars, 0, 3);
  if ('wish' in ev) o.wish = cleanWish(ev.wish);
  if ('packet' in ev) o.packet = cleanPacket(ev.packet);
  if (ev.type === 'world_hb' && (!o.pktId || !o.total)) return null;
  return o;
}

// ---- 链接和本机存的朋友记录 ----
export const cleanFriend = f => obj(f) && cleanId(f.id) && f.n && obj(f.a) ? { id: f.id, n: str(f.n, 16) || '朋友', a: cleanAvatar(f.a), c: couplet(f.c), buddy: !!f.buddy } : null;
export function cleanLinkPacket(p) {
  if (!obj(p) || !cleanId(p.i)) return null; const a = int(p.a, 0, 288);
  return a > 0 ? { i: p.i, fid: cleanId(p.fid), f: str(p.f, 16) || '朋友', a, m: str(p.m, 30), c: list(p.c, 50).map(n => str(n, 16)).filter(Boolean) } : null;
}
const acts = a => list(a, 6).map(x => str(x, 20)).filter(Boolean);
export const cleanVisit = v => obj(v) && cleanId(v.v) && cleanId(v.fid)
  ? { v: v.v, fid: v.fid, f: str(v.f, 16) || '朋友', a: cleanAvatar(v.a), c: couplet(v.c), to: cleanId(v.to), acts: acts(v.acts), w: str(v.w, 30), hb: int(v.hb, 0, 168), t: time(v.t) } : null;
export const cleanVisitLog = v => obj(v) ? { id: cleanId(v.id), fid: cleanId(v.fid), name: str(v.name, 16) || '朋友', acts: acts(v.acts), w: str(v.w, 30), hb: int(v.hb, 0, 168), t: time(v.t) } : null;
