// 客厅、年菜、神明、问话的内容表。改内容改这里，玩法在 index.html

// 人物外观选项：第一个是默认
export const OPT = {
  skin: ['#ffe0c4', '#f6c9a0', '#e0a878', '#b07a4f'],
  hair: [['short', '短发'], ['buns', '丸子头'], ['long', '长发'], ['cap', '瓜皮帽'], ['braid', '双辫子'], ['curly', '卷卷头']],
  hairColor: ['#2b1d16', '#6b3f24', '#c08a2a', '#9a1b2a', '#d8d8d8'],
  eyes: [['dot', '豆豆眼'], ['happy', '笑眯眯'], ['big', '大眼睛']],
  mouth: [['smile', '微笑'], ['open', '哈哈'], ['cat', '猫猫嘴']],
  outfit: ['#c8102e', '#e8b33b', '#1f7a6d', '#e86a92', '#2f5fb3', '#7b3fa0'],
  cloth: [['tang', '唐装'], ['qipao', '旗袍裙'], ['vest', '毛边棉袄']],
  acc: [['none', '无'], ['shades', '墨镜'], ['glasses', '圆眼镜'], ['flower', '小花'], ['scarf', '红围巾']]
};

// 客厅半宽 / 半深（和 tools/blender/home.py 里的 HW HD 一致）
export const ROOM = { hw: 7, hd: 5.5 };

// 家具：hx/hz = 占地一半；flat = 地毯，可以踩；soft = 小凳子，不挡路；price = 解锁要多少福气（0 = 一开始就有）；front = 站在正面多远可以用
export const FURN = {
  table:     { name: '八仙桌', hx: .98, hz: .98, price: 0, max: 1, front: 1.45 },
  stool:     { name: '鼓凳', hx: .28, hz: .28, price: 0, max: 8, soft: true },
  sofa:      { name: '中式沙发', hx: 1.28, hz: .5, price: 0, max: 2, front: .95, seat: .52 },
  tv:        { name: '电视柜', hx: 1.12, hz: .3, price: 0, max: 1, front: 1.1 },
  altar:     { name: '神台', hx: 1.25, hz: .4, price: 0, max: 1, front: 1.0 },
  stove:     { name: '灶台', hx: 1.4, hz: .45, price: 0, max: 1, front: .95 },
  mahjong:   { name: '麻将桌', hx: 1.12, hz: 1.12, price: 0, max: 1, front: 1.5 },
  armchair:  { name: '太师椅', hx: .46, hz: .42, price: 0, max: 4, front: .8, seat: .6 },
  plum:      { name: '梅花盆栽', hx: .4, hz: .4, price: 0, max: 2 },
  kumquat:   { name: '年桔', hx: .45, hz: .45, price: 0, max: 3 },
  lamp:      { name: '落地宫灯', hx: .25, hz: .35, price: 0, max: 4 },
  ingotpot:  { name: '聚宝盆', hx: .42, hz: .42, price: 0, max: 1 },
  rug_round: { name: '福字圆毯', hx: 2.36, hz: 2.36, price: 0, max: 1, flat: true },
  rug_rect:  { name: '春字方毯', hx: 1.41, hz: .91, price: 66, max: 2, flat: true },
  teatable:  { name: '功夫茶几', hx: .76, hz: .42, price: 88, max: 2 },
  bigvase:   { name: '银柳大花瓶', hx: .3, hz: .3, price: 88, max: 4 },
  shelf:     { name: '博古架', hx: .8, hz: .2, price: 168, max: 2 },
  drum:      { name: '大红鼓', hx: .5, hz: .42, price: 188, max: 1, front: .95 },
  screen:    { name: '迎春屏风', hx: 1.1, hz: .16, price: 188, max: 2 },
  fishtank:  { name: '年年有余鱼缸', hx: .58, hz: .26, price: 288, max: 1 },
  // 春节事件得到的纪念家具：在商店「家园」里收起来 / 摆出来
  dec_ngtable:    { name: '年糕桌', hx: .76, hz: .42, decor: true, at: [2.6, 4.55, 0] },
  dec_lionstatue: { name: '醒狮摆件', hx: .5, hz: .5, decor: true, at: [6.2, -3.0, 3] },
  dec_nian:       { name: '年兽纪念物', hx: .6, hz: .6, decor: true, at: [-6.1, .75, 1] },
  dec_screen:     { name: '福字屏风', hx: 1.1, hz: .16, decor: true, at: [-3.6, -4.75, 0] }
};
// 默认摆设：[种类, x, z, 转几个 90°]
export const DEFAULT_ITEMS = [
  ['rug_round', 0, .3, 0], ['table', 0, .3, 0], ['stool', 1.4, .3, 0], ['stool', -1.4, .3, 0], ['stool', 0, -1.1, 0], ['stool', 0, 1.7, 0],
  ['altar', 0, -4.95, 0], ['sofa', -3.8, -1.2, 3], ['tv', -6.45, -1.2, 1], ['stove', 4.75, -4.9, 0], ['mahjong', 4.2, 2.5, 0],
  ['plum', -6.2, -4.7, 0], ['kumquat', 1.85, -4.8, 0], ['lamp', -1.85, -4.85, 0], ['armchair', -6.3, 2.3, 1], ['armchair', -6.3, 3.6, 1], ['ingotpot', 6.3, -1.4, 3]
];
// 亲戚家：多一件自己的特色家具 + 供的神 + 桌上的年菜
export const NPC_ROOMS = {
  waipo: { extra: [['teatable', -5.15, -1.2, 1]], gods: ['guanyin', 'zaojun'], dishes: [['niangao', 3], ['chicken', 3], ['babao', 3]] },
  ergu:  { extra: [['screen', -3.6, -4.75, 0]], gods: ['mazu'], dishes: [['prawn', 2], ['dumpling', 3]] },
  aming: { extra: [['drum', -3.7, -4.6, 0]], gods: ['guangong'], dishes: [['yusheng', 2], ['chicken', 2]] },
  boss:  { extra: [['fishtank', -3.6, -4.9, 0]], gods: ['guangong', 'caishen'], dishes: [['pencai', 3], ['fish', 3]] },
  dabo:  { extra: [['shelf', -3.6, -5.0, 0]], gods: ['tudigong'], dishes: [['fish', 2], ['yusheng', 3]] }
};

// 年菜：need = 三样对的食材，trap = 混进来的
export const DISHES = {
  yusheng:  { name: '七彩捞生', mean: '捞起捞起，风生水起！', need: ['🥕 红萝卜丝', '🐟 生鱼片', '🥜 花生碎'], trap: ['🍫 巧克力', '🍓 草莓', '🧀 芝士'] },
  fish:     { name: '清蒸全鱼', mean: '年年有余，留着鱼头鱼尾，有头有尾。', need: ['🐟 鲜鱼', '🫚 姜丝', '🌱 青葱'], trap: ['🍌 香蕉', '🍯 蜂蜜', '🍪 饼干'] },
  chicken:  { name: '白切鸡', mean: '大吉大利，一家团圆。', need: ['🐔 走地鸡', '🫚 姜蓉', '🧂 盐'], trap: ['🍇 葡萄', '🥛 牛奶', '🍬 糖果'] },
  pencai:   { name: '发财盆菜', mean: '盆满钵满，团团圆圆。', need: ['🦐 大虾', '🍄 花菇', '🥬 白菜'], trap: ['🍩 甜甜圈', '🍉 西瓜', '🍦 雪糕'] },
  dumpling: { name: '元宝饺子', mean: '招财进宝，更岁交子。', need: ['🫓 饺子皮', '🥩 猪肉馅', '🥬 白菜'], trap: ['🍍 黄梨', '🍫 巧克力', '🥤 汽水'] },
  niangao:  { name: '红糖年糕', mean: '年糕甜甜，步步高升。', need: ['🌾 糯米粉', '🟤 红糖', '🌰 红枣'], trap: ['🌶️ 辣椒', '🧄 大蒜', '🐟 咸鱼'] },
  prawn:    { name: '笑哈哈大虾', mean: '嘻嘻哈哈，天天开心。', need: ['🦐 大虾', '🧄 蒜蓉', '🧈 牛油'], trap: ['🍓 草莓', '🍵 绿茶', '🍪 饼干'] },
  babao:    { name: '八宝饭', mean: '八方来财，甜甜蜜蜜。', need: ['🍚 糯米', '🌰 红枣', '🪷 莲子'], trap: ['🥓 腊肉', '🧅 洋葱', '🌶️ 辣椒'] }
};
export const COOK_STEPS = [['🔥 热锅下油', '油冒小泡的时候停！'], ['🥢 大火翻炒', '翻快一点，别烧焦！'], ['🍲 收汁起锅', '香味出来了，起锅！']];

// 可以请回家的神明
export const GODS = {
  caishen:  { name: '财神爷', bless: '财源广进', say: '招财进宝，今年旺到飞起！' },
  mazu:     { name: '妈祖', bless: '出入平安', say: '一路顺风，平安到家。' },
  guanyin:  { name: '观音', bless: '心想事成', say: '心静了，事情就顺了。' },
  guangong: { name: '关公', bless: '贵人相助', say: '有义气的人，走到哪里都有朋友。' },
  tudigong: { name: '土地公', bless: '家宅平安', say: '这块地我看着，放心睡觉。' },
  zaojun:   { name: '灶君', bless: '三餐温饱', say: '厨房有火，家里就暖。' }
};
export const MAX_GODS = 3;

// 问话：q 你问的；a 对方怎么答；back 对方反问 [问题, [[你的回答, 对方反应] …]]
export const TALKS = [
  { q: '最近过得好吗？', a: ['好啊，能吃能睡就是福。', '忙是忙一点，看到你来就开心了。', '老样子，平平安安最好。'], back: ['你呢？在外面辛苦不辛苦？', [['还好，撑得住', '撑不住就回来，这里有你的碗筷。'], ['有点累', '累了就坐下来，再喝一杯茶。'], ['看到你就不累了', '哎哟，嘴巴这么甜！']]] },
  { q: '今年有什么愿望？', a: ['身体健康，大家每年都能见面。', '想去一次海边，拍很多照片。', '希望家里天天都这么热闹。'], back: ['那你的愿望是什么？', [['赚大钱！', '好！赚到记得请吃饭！'], ['大家都健康', '这个愿望最实在。'], ['明年还能这样见面', '一定会的，说好了哦。']]] },
  { q: '小时候过年最开心的是什么？', a: ['半夜偷偷数红包，数完再数一次。', '穿新衣服，在巷子里跑来跑去。', '守在厨房门口，等第一块炸年糕。'], back: ['你最记得哪一年？', [['全家都在的那一年', '嗯……我也是。'], ['放鞭炮炸到裤子那年', '哈哈哈哈，我还记得！'], ['就是今年', '那要多拍几张照片。']]] },
  { q: '年夜饭最喜欢哪一道菜？', a: ['当然是鱼，年年有余！', '捞生！捞得越高越旺。', '年糕，煎到边边脆脆的那种。'], back: ['你会煮哪一道？', [['我会煮！等下煮给你吃', '真的？灶台给你用！'], ['我会吃', '哈哈，会吃也是福气。'], ['泡面算不算', '……过年别吃泡面，来我家吃。']]] },
  { q: '要不要一起打麻将？', a: ['好啊，三缺一就等你！', '先说好，输了不准生气。', '来来来，麻将桌都摆好了。'], back: ['你牌技怎么样？', [['村里第一', '口气不小，等下见真章！'], ['只会乱打', '不怕，按「帮我看看」就会了。'], ['我负责倒茶', '那我赢了分你一半红包。']]] },
  { q: '有什么话想对我说吗？', a: ['照顾好自己，其他的慢慢来。', '你已经做得很好了。', '有空多回来，不用带东西。'], back: ['你有没有话想对我说？', [['谢谢你', '一家人，说什么谢谢。'], ['我也很想你', '……眼睛进沙子了。'], ['明年我一定早点回来', '好，我记住了！']]] }
];
// 每个亲戚自己的答案（和 TALKS 顺序一样，没写就用上面的）
export const TALK_SPECIAL = {
  waipo: ['外婆身体很好，早上还去公园打太极。', '外婆只想你们常常回来吃饭。', '以前穷，过年分到一颗糖，舍不得吃，含了一个下午。', '你最爱吃的红烧肉，外婆每年都会煮。'],
  ergu: ['好得很！就是想知道你什么时候带对象回来。', '希望你表哥快点结婚……你也是！'],
  aming: ['我每天都在赶 FYP，救命。', '准时毕业，拜托拜托。', '跟你一起去偷摘隔壁的芒果！', '我妈的咖喱，配面包，一流。'],
  boss: ['生意不错，就是头发少了一点。', '公司每个人都赚到钱，我就开心。'],
  dabo: ['膝盖有点痛，不过还能走。', '想看到你买房子，哈哈。', '那时候整条街一起放鞭炮，烟大到看不见人。']
};
// 当面问真人朋友：对方会收到这句话，可以选一个回答，也可以自己写
export const FRIEND_ASKS = ['最近过得好吗？', '今年有什么愿望？', '要不要来我家打麻将？', '年夜饭吃了什么？', '今年红包收了多少？', '有没有想我？'];
export const FRIEND_REPLIES = ['很好！你呢？', '哈哈，秘密～', '来啊，现在就去！', '当然有！', '等下慢慢跟你说'];

// 别人传来的房间资料一律先检查再用
export function cleanRoom(r) {
  const out = { items: null, gods: [], dishes: [] };
  if (!r || typeof r !== 'object') return out;
  if (Array.isArray(r.items)) {
    out.items = [];
    const cnt = {};
    for (const it of r.items.slice(0, 60)) {
      if (!Array.isArray(it) || !Object.hasOwn(FURN, it[0])) continue;
      const f = FURN[it[0]], x = +it[1], z = +it[2], t = ((Math.round(+it[3]) % 4) + 4) % 4;
      if (!Number.isFinite(x) || !Number.isFinite(z) || !Number.isFinite(t)) continue;
      cnt[it[0]] = (cnt[it[0]] || 0) + 1; if (cnt[it[0]] > (f.max || 1)) continue;
      out.items.push([it[0], Math.max(-ROOM.hw, Math.min(ROOM.hw, x)), Math.max(-ROOM.hd, Math.min(ROOM.hd, z)), t]);
    }
  }
  if (Array.isArray(r.gods)) out.gods = [...new Set(r.gods)].filter(g => typeof g === 'string' && Object.hasOwn(GODS, g)).slice(0, MAX_GODS);
  if (Array.isArray(r.dishes)) out.dishes = r.dishes.filter(d => Array.isArray(d) && Object.hasOwn(DISHES, d[0])).slice(-6).map(d => [d[0], Math.max(1, Math.min(3, Math.round(+d[1]) || 1))]);
  return out;
}
