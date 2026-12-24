// 外来数据检查：node tools/test-clean.mjs
import assert from 'node:assert/strict';
import { cleanAvatar, cleanEvent, cleanFriend, cleanHouse, cleanLinkPacket, cleanPlayer, cleanVisit, MAX_HOUSES, MAX_LOT } from '../js/clean.js';
import { VillageNet } from '../js/multiplayer.js';

const X = '<img src=x onerror=alert(1)>', now = Date.now();
const avatar = { skin: '#f6c9a0', hair: 'buns', hairColor: '#6b3f24', eyes: 'happy', mouth: 'cat', outfit: '#1f7a6d', cloth: 'qipao', acc: 'scarf' };
const house = {
  id: 'abc123de', lot: 4, createdAt: now - 9e6, updatedAt: now - 1000, name: '暴富小橘子', title: '拜年新手', avatar, suit: 'lion',
  style: { wall: '#f1d3a0', roof: '#8b1a1a', door: '#b3121f', plaque: '暴富小院', couplet: ['岁岁平安', '年年有余'] },
  decor: ['dec_lantern'], room: { items: null, gods: ['mazu'], dishes: [['fish', 3]] }, lv: 3, heat: 120,
  wishes: [{ id: 'lw_0_外婆', from: '外婆', fromId: null, text: '新年快乐', t: now - 5000 }], packets: [{ id: 'p1', from: '阿明', fromId: 'zz', amt: 88, msg: '发财', t: now - 5000, claimed: true }]
};
// 正常数据原样通过
assert.deepEqual(cleanHouse(house), house);
const pk = { i: 'k1', fid: 'zz', f: '阿明', a: 288, m: '恭喜发财', c: ['阿明', '小李'] };
assert.deepEqual(cleanLinkPacket(pk), pk);
assert.equal(cleanVisit({ v: 'v1', fid: 'zz', f: '阿明', a: avatar, c: ['一', '二'], to: 'abc', acts: ['拜年'], w: '好', hb: 66, t: now }).hb, 66);
assert.equal(cleanFriend({ id: 'zz', n: '阿明', a: avatar, c: ['一', '二'], buddy: true }).buddy, true);

// 恶意数据
assert.equal(cleanLinkPacket({ ...pk, a: X }), null);
for (const a of [-5, 0, NaN, '288', null]) assert.equal(cleanLinkPacket({ ...pk, a }), null);
assert.equal(cleanLinkPacket({ ...pk, a: 1e9 }).a, 288);
assert.deepEqual(cleanLinkPacket({ ...pk, c: null }).c, []);
assert.equal(cleanVisit({ v: 'v1', fid: 'zz', hb: X }).hb, 0);
assert.equal(cleanFriend({ id: '"' + X, n: 'a', a: {} }), null);
for (const id of ['__proto__', 'constructor', X, '', 5, null]) { assert.equal(cleanHouse({ id }), null); assert.equal(cleanPlayer({ id }), null); }
const bad = cleanHouse({ id: 'evil', lot: X, lv: X, heat: X, updatedAt: 9e15, name: { toString: 1 }, avatar: { hair: X, skin: X }, suit: X, style: { wall: X, plaque: 'x'.repeat(9999), couplet: X }, decor: [X, {}], wishes: [null, X, { id: 'a', from: {}, text: X.repeat(99) }], packets: [{ id: 'q', amt: -500 }, { id: X, amt: 5 }] });
assert.equal(bad.lot, 0); assert.equal(bad.lv, 1); assert.equal(bad.heat, 0); assert.ok(bad.updatedAt <= Date.now() + 60000);
assert.deepEqual(bad.avatar, cleanAvatar(null)); assert.equal(bad.suit, null); assert.equal(bad.style.wall, '#f6dcae');
assert.deepEqual(bad.packets, []); assert.ok(bad.wishes[0].text.length <= 60);
assert.equal(cleanHouse({ id: 'far', lot: 1e9 }).lot, 0);
assert.deepEqual([cleanPlayer({ id: 'a', x: 'NaN', z: 1e99, where: {} })].map(p => [p.x, p.z, p.where])[0], [0, 500, 'street']);
assert.equal(cleanEvent({ type: 'house_ix', ix: 'heat', targetId: 'a', amount: 1e9 }).amount, 10);
assert.equal(cleanEvent({ type: 'house_ix', ix: 'hb', targetId: 'a', packet: { id: 'p', amt: -9 } }).packet, null);
assert.equal(cleanEvent({ type: 'world_hb', pktId: 'a', total: -100 }), null);
assert.equal(cleanEvent({ type: 'cracker', where: 5 }).where, 'street');
for (const v of [null, 5, 'x', [], {}]) assert.equal(cleanEvent(v), null);

// 整条联机通道
const net = new VillageNet({ me: () => ({ id: 'me1', house: null }) });
net._routePacket({ kind: 'house', data: house }); assert.equal(net.houses.get(house.id).lot, 4);
for (let i = 0; i < 300; i++) { net._routePacket({ kind: 'house', data: { id: 'spam' + i, lot: 1e8 + i, lv: X } }); net._routePacket({ kind: 'pos', data: { id: 'spam' + i } }); }
assert.equal(net.houses.size, MAX_HOUSES); assert.ok(net.players.size <= 60);
net._mergeHouse({ ...house, id: 'me1', lot: 2 }); assert.ok(net.houses.has('me1')); // 村子满了，自己的家还是进得去
const lots = net.getAllHouses().map(h => h.lot); assert.equal(new Set(lots).size, lots.length); assert.ok(Math.max(...lots) <= MAX_LOT);
assert.ok(!JSON.stringify(net.getAllHouses()).includes('onerror'));
console.log('外来数据检查：全部通过');
