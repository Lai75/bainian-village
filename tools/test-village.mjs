// 联机、节日日期、守岁检查：node tools/test-village.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { VillageNet } from '../js/multiplayer.js';

// ---- 节日日期对香港天文台 2027 年历（别用 Intl 的农历：这年新月在 23:56，它会算晚一天）----
const src = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); assert.ok(i >= 0 && j > i, '找不到 ' + a); return src.slice(i, j); };
const { FEST, EVE_DATE } = new Function(cut('const EVE_DATE', 'const WEEK') + 'return { FEST, EVE_DATE };')();
const dayOf = name => { const d = new Date(EVE_DATE); d.setDate(d.getDate() - Object.keys(FEST).find(k => FEST[k][1].includes(name))); return `${d.getMonth() + 1}/${d.getDate()}`; };
assert.deepEqual(['小年', '除夕', '初一', '初二', '初五'].map(dayOf), ['1/31', '2/5', '2/6', '2/7', '2/10']);

// ---- 守岁故事跨过零点 ----
const code = cut('const newDaily', 'daily.c = daily.c') + cut('function daysToEve', 'function todayTheme') + cut('function todayStory', 'const storySteps');
const at = (stored, ...time) => {
  class D extends Date { constructor(...a) { a.length ? super(...a) : super(2027, 1, ...time); } }
  return new Function('Date', 'daily', 'EVE_DATE', 'EVE_STORY', 'STORIES', `const todayStr = () => new Date().toDateString(); ${code}; return { id: todayStory().id, daily };`)(D, stored, EVE_DATE, { id: 'eve' }, [{ id: 'x' }]);
};
const eve = c => ({ date: EVE_DATE.toDateString(), c, storyDone: false });
assert.equal(at(null, 5, 23, 40).id, 'eve');
assert.equal(at(eve({ gather: 1, newyear: 1 }), 6, 0, 1).id, 'eve', '零点后刷新，守岁做到一半要留着');
assert.equal(at({ ...eve({ newyear: 1 }), storyDone: true }, 6, 9).id, 'x', '做完了，初一就是新的一天');
assert.equal(at(eve({ gather: 1 }), 6, 9).id, 'x', '没守到零点就不算');
assert.equal(at(eve({ newyear: 1 }), 7, 9).id, 'x');

// ---- 联机：三个假的公共服务器，各人能连到的不一样 ----
globalThis.window = { addEventListener() {} }; globalThis.localStorage = { getItem: () => null, setItem() {} };
const subs = [new Set(), new Set(), new Set()], sent = [0, 0, 0];
let block = [];
function connect(url, opts) {
  const i = ['emqx', 'hivemq', 'mosquitto'].findIndex(n => url.includes(n)), on = {}, c = { connected: false, on: (e, f) => on[e] = f, subscribe() {} };
  c.recv = (t, p) => on.message(t, new TextEncoder().encode(p));
  c.publish = (t, p) => { if (t.includes('/pos/')) sent[i]++; for (const s of [...subs[i]]) s.recv(t, p); };
  c.drop = () => { c.connected = false; subs[i].delete(c); on.offline(); for (const s of subs[i]) s.recv(opts.will.topic, opts.will.payload); };
  if (!block.includes(i)) setTimeout(() => { c.connected = true; subs[i].add(c); on.connect(); }, 1);
  return c;
}
const urls = ['wss://emqx', 'wss://hivemq', 'wss://mosquitto'];
const person = async (id, blocked = []) => {
  block = blocked; const p = { x: 1, events: [] };
  p.net = new VillageNet({ roomId: 't', me: () => ({ id, name: id, x: p.x, house: { id, lot: 0, name: id, updatedAt: Date.now() } }), onEvent: e => p.events.push(e) });
  urls.forEach((u, i) => p.net._openBroker(connect, u, i));
  await new Promise(r => setTimeout(r, 15)); return p;
};
const real = Date.now; let skew = 0; Date.now = () => real() + (skew += 1);
const beat = (...ps) => { for (let t = 0; t < 10; t++) { skew += 200; ps.forEach(p => p.net._sendMqttPos()); } };

const a = await person('aaa'), b = await person('bbb', [0]), c = await person('ccc', [1, 2]); // b 连不上第一个，c 只连得上第一个
beat(a, b, c);
assert.deepEqual([...a.net.players.keys()].sort(), ['bbb', 'ccc'], '有共同服务器就要看得见');
assert.ok(b.net.players.has('aaa') && c.net.players.has('aaa')); assert.ok(a.net.houses.has('bbb') && b.net.houses.has('aaa'));
assert.equal(a.net.mode, 'relay');
// 走动位置只发到需要的服务器：b 在第 2、3 个，c 在第 1 个 → 第 3 个只有每秒报到
sent.fill(0); beat(a);
assert.deepEqual(sent, [10, 10, 2]);
// 同一个消息从几个服务器来，只算一次
b.events.length = 0; await a.net.sendEvent({ type: 'chat', fromId: 'aaa', text: '新年好' }); assert.equal(b.events.length, 1);
// 迟到的旧位置不能把人拉回去
const old = { ...a.net._myPresenceSnapshot() }; a.x = 9; beat(a); b.net._routePacket({ kind: 'pos', data: old }, 2); assert.equal(b.net.players.get('aaa').x, 9);
// 断一个服务器不算离开，全断了才算；关网页马上离开
a.net.clients[1].drop(); assert.ok(b.net.players.has('aaa'), '还在另一个服务器上，不能消失'); assert.equal(a.net.mode, 'relay');
a.net.clients[2].drop(); assert.ok(!b.net.players.has('aaa')); assert.ok(c.net.players.has('aaa'));
await c.net.sendEvent({ type: 'leave', fromId: 'ccc' }); assert.ok(!a.net.players.has('ccc'));
a.net.clients[0].drop(); assert.equal(a.net.state, 'connecting');
console.log('联机、节日日期、守岁检查全部通过');
