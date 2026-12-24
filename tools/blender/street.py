"""大街：新马店屋、年货摊子、圆桌、福安宫、牌坊……

正面都朝 +Z，原点在地面。店屋的尺寸和 js/street.js 里的门、门匾位置要对得上。
"""
from kit import *
from home import grain, jit, pot, smooth_prof, plate, RED, GOLD, GOLD2, WOOD, WOOD2, WOOD3

CREAM, STONE, LAMP = '#f3e6cc', '#a39a8c', '#ffd79a'


def lantern_at(a, x, y, z, r=.3, col='#ff3a22', tas=True, seg=14):
    """灯笼：中间亮、两头深，本身就发光"""
    a.lathe([(r * .42, r * .98), (r * .8, r * .72), (r, r * .25), (r, -r * .25), (r * .8, -r * .72), (r * .42, -r * .98)], (x, y, z),
            lambda v: mixc('#ffb04a', col, min(1, .25 + abs(v.y - y) / r * .9)), seg, mat='glow')
    for s in (-1, 1):
        a.cyl(r * .44, r * .44, r * .16, (x, y + s * r * 1.03, z), '#ffc940', 10, 0, mat='glow')
    if tas:
        a.cyl(r * .03, r * .1, r * .8, (x, y - r * 1.5, z), '#ffb52e', 6, 0, mat='glow')


def bulbs(a, p, q, n, sag=.12, r=.035):
    p, q = Vector(p), Vector(q)
    f = lambda t: p.lerp(q, t) + Vector((0, -sag * 4 * t * (1 - t), 0))
    a.tube([f(i / 8) for i in range(9)], .008, '#2a1a16', 4)
    for i in range(n):
        a.ball(r, f((i + .5) / n) + Vector((0, -.04, 0)), '#ffe2a0', 7, 5, mat='glow')


def bush_pot(a, x, y, z, s=1.0, fruit='#ff9a1a', potc=RED):
    a.lathe([(.2 * s, .36 * s), (.24 * s, .34 * s), (.22 * s, .28 * s), (.15 * s, 0)], (x, y, z), potc, 12)
    a.torus(.2 * s, .014 * s, (x, y + .24 * s, z), GOLD, 12, 4)
    a.ball(.3 * s, (x, y + .72 * s, z), lambda v: mixc('#1f5a2c', '#58a544', max(0, min(1, (v.y - y - .4 * s) / (.7 * s)))), 11, 8, (1, 1.25, 1), warp=lambda v: v * (1 + .09 * sin(v.x * 31 + v.y * 23) * cos(v.z * 29)))
    for i in range(16):
        t, h = i * 2.39996, (i + .5) / 16
        k = sin(pi * (.12 + h * .76))
        a.ball(.042 * s, (x + sin(t) * .3 * s * k, y + (.38 + h * .68) * s, z + cos(t) * .3 * s * k), fruit, 6, 4)


# ================= 店屋 =================
SHOPS = dict(
    a=dict(sh='#1f7f78', t1='#e9f0e4', t2='#2a7f86', t3='#d8703a', arch=False),
    b=dict(sh='#2f6b3c', t1='#f6e3c0', t2='#c8443a', t3='#2f6b3c', arch=True),
    c=dict(sh='#3b5fa0', t1='#f2ece0', t2='#3b5fa0', t3='#e8b33b', arch=True))


def shutter(a, x, y, z, w, h, col, ang):
    s = Asset('s')
    s.box((w, h, .035), (w / 2, 0, 0), jit(col, .06), .004, seg=1)
    n = 9
    for i in range(n):
        s.box((w * .74, h / n * .5, .03), (w / 2, -h / 2 + h * (i + .5) / n, .02), mixc(col, '#ffffff', .22), 0, (.5, 0, 0))
    a.merge(s, (x, y, z), (0, ang, 0))


def shop(k):
    c = SHOPS[k]
    a = Asset('shop_' + k); a.opt = dict(dist=.7, ao=.62, rays=28, ground=True)
    # 台基 + 五脚基地砖
    a.box((7.4, .3, 7.0), (0, .15, .85), STONE, .02, seg=1)
    a.box((2.7, .15, .42), (0, .075, 4.5), '#8f8678', .02, seg=1)
    for i in range(18):
        for j in range(4):
            a.box((.395, .02, .395), (-3.4 + i * .4, .308, 2.82 + j * .4), c['t1'] if (i + j) % 2 else c['t2'], 0)
    # 楼下 + 楼上（可换色）
    a.box((7.2, 3.3, 5.1), (0, 1.95, 0), WHITE, 0, mat='wall', tess=.6)
    a.box((7.2, 3.1, 6.8), (0, 5.15, .8), WHITE, 0, mat='wall', tess=.6)
    # 门
    a.box((2.5, 2.75, .12), (0, 1.65, 2.57), WOOD3, .02, seg=1)
    for s in (-1, 1):
        a.box((1.06, 2.45, .1), (s * .54, 1.56, 2.63), WHITE, .015, mat='door', seg=1)
        for y, h in ((2.25, .8), (1.15, 1.05)):
            a.box((.8, h, .05), (s * .54, y, 2.68), (.78, .78, .78), .02, mat='door', seg=1)
        a.torus(.09, .018, (s * .16, 1.5, 2.74), GOLD, 14, 5, (pi / 2, 0, 0))
    a.box((.72, .72, .03), (0, 2.1, 2.75), RED, .005, (0, 0, pi / 4), seg=1)
    a.text('福', .55, (0, 2.1, 2.775), GOLD2, .006, (0, 0, pi))
    # 楼下花窗
    for s in (-1, 1):
        x = s * 2.68
        a.box((1.2, 1.5, .08), (x, 1.95, 2.56), WOOD3, .015, seg=1)
        a.box((1.04, 1.34, .02), (x, 1.95, 2.605), lambda v: mixc('#ff9c3c', '#ffe0a0', max(0, min(1, (v.y - 1.3) / 1.3))), 0, mat='glow', tess=.3)
        for i in range(1, 4):
            a.box((.035, 1.34, .04), (x - .52 + i * .26, 1.95, 2.62), WOOD2, 0)
        for i in range(1, 4):
            a.box((1.04, .035, .04), (x, 1.28 + i * .335, 2.62), WOOD2, 0)
        a.box((1.3, .55, .05), (x, .72, 2.57), c['t2'], .01, seg=1)
        bush_pot(a, s * 2.72, .31, 3.5, .95)
    # 骑楼柱
    for s in (-1, 1):
        a.box((.4, 3.3, .4), (s * 3.42, 1.95, 4.02), CREAM, .03, seg=1, tess=.6)
        a.box((.54, .22, .54), (s * 3.42, .42, 4.02), STONE, .03, seg=1); a.box((.54, .14, .54), (s * 3.42, 3.42, 4.02), CREAM, .03, seg=1)
        a.box((.3, 1.6, .02), (s * 3.42, 2.05, 4.23), '#b3121f', .003, seg=1)
        a.text('恭\n喜' if s < 0 else '发\n财', .34, (s * 3.42, 2.05, 4.245), GOLD2, .004)
        lantern_at(a, s * 2.25, 2.72, 4.12, .27)
        a.cyl(.008, .008, .45, (s * 2.25, 3.2, 4.12), '#2a1a16', 4, 0)
    bulbs(a, (-3.2, 3.5, 4.3), (3.2, 3.5, 4.3), 16, .1)
    # 招牌底板（字由网页写上去）
    a.box((3.0, .86, .1), (0, 3.92, 4.27), '#4a0d12', .02, seg=1)
    for y in (-1, 1):
        a.box((3.1, .06, .14), (0, 3.92 + y * .43, 4.28), GOLD, .01, seg=1)
    for x in (-1, 1):
        a.box((.06, .9, .14), (x * 1.52, 3.92, 4.28), GOLD, .01, seg=1)
    # 楼上：花砖、三扇百叶窗、灰塑
    for i in range(18):
        x = -3.4 + i * .4
        if abs(x) < 1.65:
            continue
        a.box((.38, .38, .03), (x, 3.92, 4.21), c['t1'], .004, seg=1)
        a.box((.2, .2, .02), (x, 3.92, 4.232), c['t2'], 0, (0, 0, pi / 4)); a.cyl(.05, .05, .02, (x, 3.92, 4.245), c['t3'], 6, 0, (pi / 2, 0, 0))
    for x in (-2.3, 0, 2.3):
        h, y = 1.55, 5.22
        a.box((1.16, h + .16, .1), (x, y, 4.2), CREAM, .02, seg=1)
        a.box((.92, h, .02), (x, y, 4.26), lambda v: mixc('#ff9a3a', '#ffe6ae', max(0, min(1, (v.y - 4.5) / 1.6))), 0, mat='glow', tess=.35)
        a.box((.04, h, .04), (x, y, 4.275), CREAM, 0); a.box((.92, .04, .04), (x, y + .2, 4.275), CREAM, 0)
        if c['arch']:
            a.cyl(.5, .5, .06, (x, y + h / 2 + .02, 4.21), CREAM, 24, 0, (pi / 2, 0, 0)); a.cyl(.36, .36, .03, (x, y + h / 2 + .05, 4.25), '#ffcf7a', 20, 0, (pi / 2, 0, 0), mat='glow')
            for i in range(5):
                t = -pi / 2 + pi * (i + .5) / 5; a.box((.03, .36, .03), (x + sin(t) * .18, y + h / 2 + .05 + cos(t) * .18, 4.27), CREAM, 0, (0, 0, -t))
        else:
            a.box((1.36, .1, .26), (x, y + h / 2 + .18, 4.28), CREAM, .02, seg=1); a.box((1.2, .06, .18), (x, y + h / 2 + .1, 4.25), CREAM, .01, seg=1)
        for s in (-1, 1):
            shutter(a, x + s * .48, y, 4.27, .46, h, c['sh'], (-.45 if s > 0 else pi + .45))
        a.box((1.3, .07, .22), (x, y - h / 2 - .1, 4.28), CREAM, .015, seg=1)
    for x in (-3.5, -1.15, 1.15, 3.5):
        a.box((.2, 2.5, .08), (x, 5.35, 4.23), CREAM, .015, seg=1); a.box((.3, .14, .13), (x, 6.5, 4.25), CREAM, .02, seg=1)
    a.box((7.4, .16, .28), (0, 6.66, 4.26), CREAM, .03, seg=1); a.box((7.5, .1, .4), (0, 6.79, 4.28), CREAM, .02, seg=1)
    for i in range(5):  # 灰塑花串
        x = -2.9 + i * 1.45
        a.tube([(x - .5, 6.5, 4.28), (x, 6.36, 4.31), (x + .5, 6.5, 4.28)], .035, c['t3'], 6, smooth=4); a.ball(.07, (x, 6.37, 4.32), c['t2'], 8, 6)
    # 瓦顶
    y0, y1, zf, zb, zm = 6.78, 8.15, 4.62, -2.75, .9
    for zz in (zf, zb):
        L = math.hypot(zz - zm, y1 - y0); an = math.atan2(y1 - y0, abs(zz - zm)) * (1 if zz > zm else -1)
        a.box((7.5, .1, L), (0, (y0 + y1) / 2, (zz + zm) / 2), (.7, .7, .7), 0, (an, 0, 0), mat='roof')
        if zz > zm:
            for i in range(25):
                x = -3.65 + i * 7.3 / 24
                a.tube([(x, y1 + .04, zm), (x, (y0 + y1) / 2 + .05, (zz + zm) / 2), (x, y0 + .05, zz + .04)], .095, lambda v: mixc('#8a8a8a', '#ffffff', .5 + .5 * sin(v.z * 14)), 6, 'roof', smooth=5)
    a.box((7.55, .26, .24), (0, y1 + .12, zm), CREAM, .04, seg=1)
    for s in (-1, 1):  # 山墙 + 翘角
        a.add([(s * 3.6, y0 - .1, zf - .4), (s * 3.6, y0 - .1, zb + .1), (s * 3.6, y1, zm)], [[0, 1, 2], [2, 1, 0]], CREAM)
        a.tube([(s * 3.3, y1 + .25, zm), (s * 3.75, y1 + .34, zm), (s * 3.98, y1 + .62, zm)], lambda t: .1 * (1 - .6 * t), c['t3'], 7, smooth=4)
    return a


# ================= 年货摊 =================
STALLS = dict(bakkwa=('香 肉 干', '#c8102e', '#f6e3c0'), cookies=('年 饼 铺', '#e08a1e', '#fff2d8'), candy=('糖 果 王', '#d6407a', '#fff0f4'), couplet=('春 联 福 字', '#a3121f', '#ffd36b'),
              kumquat=('年 桔 花 卉', '#2f7a3a', '#f4f0d8'), lantern=('灯 笼 世 家', '#c8102e', '#ffcf5a'), drinks=('凉 茶 甘 蔗 水', '#1f7a6d', '#f2f5e6'), toys=('炮 竹 玩 具', '#2f56a8', '#ffe07a'))


def stall(kind):
    name, c1, c2 = STALLS[kind]
    a = Asset('stall_' + kind); a.opt = dict(dist=.45, ao=.6, rays=28, ground=True)
    r = random.Random(kind)
    W, D = 2.12, 1.5
    for x in (-1, 1):
        a.cyl(.03, .03, 2.75, (x * (W / 2 - .06), 1.375, D / 2 - .06), '#d8d2c6', 8, 0); a.cyl(.03, .03, 3.0, (x * (W / 2 - .06), 1.5, -D / 2 + .06), '#d8d2c6', 8, 0)
    n = 10  # 条纹帐篷
    for i in range(n):
        x0, x1 = -W / 2 - .05 + (W + .1) * i / n, -W / 2 - .05 + (W + .1) * (i + 1) / n
        P = [(3.05, -D / 2 - .05), (2.98, -.2), (2.72, D / 2), (2.6, D / 2 + .28)]
        vs = [(x, y, z) for y, z in P for x in (x0, x1)] + [(x, y - .025, z) for y, z in P for x in (x0, x1)]
        fs = [[2 * j, 2 * j + 2, 2 * j + 3, 2 * j + 1] for j in range(3)] + [[8 + 2 * j, 9 + 2 * j, 11 + 2 * j, 10 + 2 * j] for j in range(3)]
        a.add(vs, fs, c1 if i % 2 else c2)
        a.cyl((x1 - x0) / 2, (x1 - x0) / 2, .02, ((x0 + x1) / 2, 2.52, D / 2 + .29), c1 if i % 2 else c2, 12, 0, (pi / 2, 0, 0))
        a.box((x1 - x0, .12, .02), ((x0 + x1) / 2, 2.57, D / 2 + .29), c1 if i % 2 else c2, 0)
    # 柜台 + 红布
    a.box((W - .1, .8, .85), (0, .42, .22), '#a3121f', .02, seg=1, tess=.3); a.box((W, .05, .95), (0, .845, .22), grain(WOOD), .015, seg=1)
    for i in range(7):
        x = -.87 + i * .29; a.torus(.15, .016, (x, .78, .66), GOLD2, 10, 4, (pi / 2, 0, 0), arc=1)
    a.box((.5, .5, .012), (0, .42, .655), '#c8102e', .002, (0, 0, pi / 4), seg=1); a.text('春', .4, (0, .42, .668), GOLD2, .004)
    # 招牌、灯泡
    a.box((W * .92, .4, .05), (0, 2.98, D / 2 - .12), c1, .02, seg=1); a.box((W * .92 + .06, .46, .03), (0, 2.98, D / 2 - .14), GOLD, .015, seg=1)
    a.text(name, .27, (0, 2.98, D / 2 - .088), '#fff3c8' if kind != 'couplet' else '#ffe07a', .008)
    bulbs(a, (-W / 2, 2.42, D / 2 + .12), (W / 2, 2.42, D / 2 + .12), 7, .06, .045)
    a.box((W - .2, 1.5, .04), (0, 1.75, -D / 2 + .08), mixc(c1, '#1a0a0a', .35), 0, tess=.4)
    for y in (1.35, 1.9):
        a.box((W - .2, .035, .3), (0, y, -D / 2 + .22), grain(WOOD), .005, seg=1)
    T = .87  # 柜台面

    def tray(x, z, w, d, col='#e9e2d2'):
        a.box((w, .05, d), (x, T + .025, z), col, .01, seg=1)
    if kind == 'bakkwa':
        for i in range(4):
            x = -.75 + i * .5; tray(x, .3, .44, .62)
            for k in range(9):
                a.box((.34, .018, .34), (x + r.uniform(-.03, .03), T + .06 + k * .019, .3 + r.uniform(-.06, .06)), jit('#8f2415', .3), .004, (0, r.uniform(-.2, .2), 0), seg=1)
        for i in range(9):
            a.box((.13, .4, .015), (-.8 + i * .2, 2.1, .1), jit('#a32a18', .25), .004, (0, r.uniform(-.3, .3), 0), seg=1); a.cyl(.004, .004, .3, (-.8 + i * .2, 2.42, .1), '#333333', 4, 0)
    if kind in ('cookies', 'candy'):
        cols = ['#ffcf5a', '#f29a3a', '#e8d29a', '#c96a2a'] if kind == 'cookies' else ['#ff4a6a', '#ffd34a', '#4ac0e0', '#8ad04a', '#c06ae0', '#ff8a2a']
        for i in range(5 if kind == 'cookies' else 0):  # 红盖胶罐
            for j in range(2):
                x, z = -.82 + i * .41, .08 + j * .36; col = cols[(i + j) % 4]
                a.cyl(.14, .14, .3, (x, T + .15 + (0 if j else .1), z), jit(col, .12), 14, .01); a.cyl(.15, .15, .06, (x, T + .33 + (0 if j else .1), z), '#e0182f', 14, .01)
                for q in range(7):
                    t = q / 7 * TAU; a.ball(.035, (x + sin(t) * .125, T + .1 + (q % 3) * .07 + (0 if j else .1), z + cos(t) * .125), jit(col, .3), 6, 4)
        if kind == 'candy':
            for i in range(4):
                for j in range(2):
                    x, z = -.75 + i * .5, .05 + j * .4; a.box((.45, .12, .35), (x, T + .06, z), '#f7f1e2', .01, seg=1); col = cols[(i * 2 + j) % 6]
                    for q in range(26):
                        a.ball(.035, (x + r.uniform(-.18, .18), T + .13 + r.random() * .05, z + r.uniform(-.13, .13)), jit(col, .2), 6, 4, (1.3, .9, .9), (0, r.random() * 3, 0))
            for i in range(6):
                x = -.8 + i * .32; a.cyl(.008, .008, .3, (x, 2.02, -.5), '#ffffff', 5, 0); a.cyl(.1, .1, .03, (x, 2.24, -.48), cols[i], 16, .01, (pi / 2, 0, 0)); a.torus(.055, .012, (x, 2.24, -.462), '#ffffff', 14, 4, (pi / 2, 0, 0))
    if kind == 'couplet':
        for i in range(7):
            x = -.84 + i * .28; a.box((.2, .95, .01), (x, 1.93, .18), RED, 0); a.text(['迎\n春\n接\n福', '万\n事\n如\n意', '招\n财\n进\n宝', '年\n年\n有\n余'][i % 4], .19, (x, 1.93, .19), GOLD2, .003)
        for i in range(4):
            x = -.72 + i * .48; a.box((.36, .36, .012), (x, T + .24, .42), RED, .002, (-.5, 0, pi / 4), seg=1); a.text('福旺春喜'[i], .3, (x, T + .245, .435), GOLD2, .004, (-.5, 0, 0))
        for i in range(8):
            a.cyl(.035, .035, .5, (-.8 + i * .1, T + .04, .02), RED, 8, 0, (pi / 2, 0, 0))
    if kind == 'kumquat':
        for i in range(4):
            bush_pot(a, -.75 + i * .5, T, .2, .78 + .1 * (i % 2))
        for i in range(5):
            x = -.8 + i * .4; a.lathe([(.05, .22), (.09, .12), (.06, 0)], (x, 1.37, -.5), '#e8f0f4', 8)
            for q in range(9):
                t = q * 2.4; p = Vector((x + sin(t) * .1, 1.68 + (q % 4) * .07, -.48 + cos(t) * .08)); a.tube([(x, 1.55, -.5), p], .006, '#4a6a3a', 4); a.ball(.035, p, ['#ff7aa8', '#ffd34a', '#ff4a5a'][i % 3], 6, 4)
        for s in (-1, 1):
            bush_pot(a, s * .82, 0, 1.0, .9)
    if kind == 'lantern':
        for i in range(5):
            lantern_at(a, -.82 + i * .41, 2.1 - .12 * (i % 2), .25, .17, ['#ff3a22', '#ffb21a', '#ff4a8a', '#ff3a22', '#ff8a1a'][i], seg=10)
        for i in range(4):
            lantern_at(a, -.7 + i * .47, T + .2, .3, .16, ['#ffb21a', '#ff3a22', '#4ac07a', '#ff4a8a'][i], False, 10)
        for i in range(5):
            lantern_at(a, -.8 + i * .4, 1.55 + .0, -.5, .13, '#ff3a22', False, 8)
    if kind == 'drinks':
        for i in range(3):
            x = -.7 + i * .5; col = ['#5a2a14', '#d8e07a', '#e0567a'][i]
            a.box((.4, .5, .4), (x, T + .3, .2), col, .03, seg=1); a.box((.42, .07, .42), (x, T + .58, .2), '#e8e8e8', .02, seg=1); a.box((.42, .06, .42), (x, T + .03, .2), '#d0d0d0', .02, seg=1); a.cyl(.02, .02, .08, (x, T + .12, .43), '#c0c0c0', 6, 0, (pi / 2, 0, 0))
        for i in range(9):
            a.cyl(.045, .035, .13, (.66 + (i % 3) * .12, T + .065, .02 + (i // 3) * .15), ['#5a2a14', '#d8e07a', '#e0567a'][i % 3], 9, 0)
        for i in range(14):
            a.cyl(.03, .03, 1.7, (.92 - (i % 7) * .07, .9 + .05 * (i % 3), -.5 + (i // 7) * .08), jit('#8a9a3a', .2), 7, 0, (.05 * (i % 3), 0, .04))
        for i in range(8):
            a.cyl(.05, .05, .16, (-.8 + i * .16, 1.45, -.5), ['#e0182f', '#2f7a3a', '#f2b42a'][i % 3], 9, .01)
    if kind == 'toys':
        for i in range(6):  # 一串串鞭炮
            x = -.8 + i * .32
            for q in range(9):
                for s in (-1, 1):
                    a.cyl(.022, .022, .1, (x + s * .035, 2.32 - q * .075, .18), '#e0182f', 6, 0, (0, 0, s * .6))
            a.cyl(.05, .05, .12, (x, 1.6, .18), GOLD, 8, .01)
        for i in range(5):  # 风车
            x = -.78 + i * .39; a.cyl(.008, .008, .5, (x, T + .25, .35), '#d9a85a', 5, 0)
            for q in range(4):
                t = q / 4 * TAU + .3; a.box((.12, .07, .008), (x + cos(t) * .075, T + .52 + sin(t) * .075, .37), ['#ff4a5a', '#ffd34a', '#4ac0e0', '#8ad04a'][(q + i) % 4], 0, (0, .3, t))
        for i in range(10):
            a.box((.15, .1, .2), (-.8 + i % 5 * .4, T + .05 + (i // 5) * .1, .05), jit(['#e0182f', '#2f56a8', '#f2b42a'][i % 3], .1), .01, seg=1)
    if kind in ('bakkwa', 'cookies', 'candy', 'couplet', 'drinks', 'toys'):
        for i in range(6):
            a.box((.24, .2, .2), (-.8 + i * .32, 1.47, -.5), jit([RED, '#f2b42a', c1][i % 3], .15), .015, seg=1); a.box((.25, .03, .21), (-.8 + i * .32, 1.5, -.5), GOLD, .003, seg=1)
    if kind in ('bakkwa', 'cookies', 'candy', 'toys'):
        for i in range(5):
            a.cyl(.1, .1, .22, (-.76 + i * .38, 2.03, -.5), jit(['#f2b42a', RED, c2][i % 3], .12), 12, .015)
    # 后面堆的纸箱
    for x, y, w in ((-.7, .2, .5), (.6, .22, .55), (-.6, .55, .4)):
        a.box((w, .38, .4), (x, y, -.5), jit('#b88a55', .1), .015, seg=1)
    return a


def alley():
    """两栋店屋中间的巷子：矮墙、海报、灯串"""
    a = Asset('alley'); a.opt = dict(dist=.6, ao=.6, rays=24, ground=True)
    a.box((4.7, 3.4, .2), (0, 1.7, 0), '#b98a68', .02, seg=1, tess=.5); a.box((4.8, .16, .4), (0, 3.45, 0), '#8b2a1a', .03, seg=1)
    for i in range(16):
        a.tube([(-2.25 + i * .3, 3.6, -.22), (-2.25 + i * .3, 3.64, 0), (-2.25 + i * .3, 3.56, .24)], .08, jit('#a33a22', .12), 6)
    for x, t, c in ((-1.4, '新\n年\n快\n乐', RED), (0, '囍', '#c8102e'), (1.4, '大\n吉\n大\n利', RED)):
        a.box((.62 if t != '囍' else 1.0, 1.9 if t != '囍' else 1.0, .03), (x, 2.0, .11), c, .005, seg=1); a.text(t, .4 if t != '囍' else .8, (x, 2.0, .13), GOLD2, .006)
    bulbs(a, (-2.3, 3.2, .3), (2.3, 3.2, .3), 12, .3, .04)
    return a


# ================= 圆桌 =================
def roundtable():
    a = Asset('roundtable'); a.opt = dict(dist=.4, ao=.6, rays=28, ground=True)
    r = random.Random(5)
    a.lathe([(0, .8), (.98, .8), (1.0, .78), (1.02, .6), (1.06, .12)], col=lambda v: mixc('#8f0f1c', '#dd2034', max(0, min(1, v.y / .8))), seg=48, warp=lambda v: Vector((v.x * (1 + (.06 * sin(math.atan2(v.x, v.z) * 12) * max(0, (.75 - v.y) / .7))), v.y, v.z * (1 + (.06 * sin(math.atan2(v.x, v.z) * 12) * max(0, (.75 - v.y) / .7))))))
    a.torus(1.0, .012, (0, .79, 0), GOLD, 48, 4); a.cyl(.52, .52, .03, (0, .84, 0), '#e8e0d0', 32, .01)
    heaps = ['#ff8a1a', '#e8d8b0', '#c8443a', '#5aa83a', '#8a4a20', '#ffd34a', '#ff9a7a']
    for i in range(7):  # 转盘上的年菜
        t = i / 7 * TAU if i else 0; R_ = .34 if i else 0
        x, z = sin(t) * R_, cos(t) * R_; a.lathe([(0, .012), (.08, .012), (.125, .035), (.12, .028), (.06, 0)], (x, .855, z), PORC2, 14)
        for q in range(16):
            u = q * 2.4; k = .075 * (q / 16) ** .5; a.ball(.028, (x + sin(u) * k, .885 + .03 * (1 - q / 16), z + cos(u) * k), jit(heaps[i], .3), 6, 4)
    a.lathe([(0, .2), (.05, .2), (.09, .1), (.07, 0)], (.0, .87, 0), '#c8102e', 12)
    for i in range(8):
        t = i / 8 * TAU; s, c = sin(t), cos(t)
        a.lathe([(.05, .045), (.03, .008), (.02, 0)], (s * .8, .8, c * .8), '#f7f3ea', 10); a.cyl(.028, .022, .08, (s * .72 + c * .14, .84, c * .72 - s * .14), jit('#d88a2a', .2), 8, 0)
        a.box((.012, .01, .2), (s * .8 - c * .1, .806, c * .8 + s * .1), WOOD, 0, (0, t, 0))
        ch = Asset('c')  # 红色塑料椅
        ch.box((.42, .035, .4), (0, .44, 0), '#d8202e', .02, seg=1); ch.box((.4, .4, .03), (0, .68, .2), '#d8202e', .03, (.12, 0, 0), seg=1)
        for x in (-1, 1):
            for z in (-1, 1):
                ch.cyl(.018, .024, .44, (x * .17, .22, z * .16), '#b81624', 6, 0, (z * -.08, 0, x * .08))
        a.merge(ch, (s * 1.42, 0, c * 1.42), (0, t, 0))
    return a


PORC2 = '#f4f6f4'


# ================= 庙、牌坊、戏台 =================
def tiled_roof(a, w, d, h, y, col='#c8541e', ridge='#1f7a6d', n=None, lift=.5, curve=.18):
    """闽南式弯顶：两边翘起来"""
    n = n or int(w / .34)
    yy = lambda x, t: y + h * (1 - t) ** 1.25 + lift * (abs(x) / (w / 2)) ** 3
    for s in (-1, 1):
        a.grid(lambda u, v: ((u - .5) * w * (1 if s > 0 else -1), yy((u - .5) * w, v) - .04, s * v * d / 2), 20, 6, jit(col, .05))
        for i in range(n + 1):
            x = -w / 2 + w * i / n
            a.tube([(x, yy(x, v / 5) + .02, s * v / 5 * d / 2) for v in range(6)], .085, lambda v: mixc(col, '#ffb070', .12 + .12 * sin(v.z * 15)), 5)
            a.cyl(.09, .09, .04, (x, yy(x, 1) + .02, s * d / 2 + .02), ridge, 8, 0, (pi / 2, 0, 0))
    pts = [(-w / 2 + w * i / 14, yy(-w / 2 + w * i / 14, 0) + .12, 0) for i in range(15)]
    a.tube(pts, .17, ridge, 8); a.tube([(x, q + .15, z) for x, q, z in pts], .07, GOLD, 6)
    for s in (-1, 1):  # 燕尾
        x = s * w / 2; q = yy(x, 0); a.tube([(x * .98, q + .15, 0), (x + s * .3, q + .4, 0), (x + s * .45, q + .85, 0)], lambda t: .13 * (1 - .75 * t), ridge, 7, smooth=4)
        for z in (-1, 1):
            p = [(x, yy(x, v / 5) + .1, z * v / 5 * d / 2) for v in range(6)]; a.tube(p, .1, ridge, 6); a.tube([p[-1], (x + s * .12, p[-1][1] + .1, z * (d / 2 + .25)), (x + s * .18, p[-1][1] + .4, z * (d / 2 + .38))], lambda t: .1 * (1 - .7 * t), GOLD, 6, smooth=3)


def dragon(a, x, y, z, s, k=1.0):
    pts = [(x + s * k * (-1.9 + i * .32), y + k * (.22 + .24 * sin(i * 1.15)), z + k * .1 * sin(i * 1.7)) for i in range(12)]
    a.tube(pts, lambda t: k * (.05 + .11 * sin(pi * min(1, t * .8 + .15))), lambda v: mixc('#1f9a5a', '#ffd34a', .5 + .5 * sin(v.x * 26 + v.y * 11)), 8, smooth=4)
    hx, hy, hz = pts[-1]
    a.ball(.2 * k, (hx + s * .1 * k, hy + .08 * k, hz), '#2ab06a', 12, 8, (1.3, .9, .9)); a.ball(.1 * k, (hx + s * .32 * k, hy + .03 * k, hz), '#ffd34a', 8, 6, (1.2, .7, 1))
    for q in (-1, 1):
        a.ball(.05 * k, (hx + s * .2 * k, hy + .2 * k, hz + q * .1 * k), '#ffffff', 7, 5); a.tube([(hx, hy + .2 * k, hz + q * .09 * k), (hx - s * .15 * k, hy + .4 * k, hz + q * .15 * k), (hx - s * .1 * k, hy + .55 * k, hz + q * .2 * k)], .022 * k, GOLD, 5)
    for i in range(1, 11):
        p = pts[i]; a.cyl(0, .05 * k, .16 * k, (p[0], p[1] + .16 * k, p[2]), '#ff5a2a', 5, 0)
    for i in (3, 7):
        p = pts[i]; a.tube([p, (p[0] + s * .1 * k, p[1] - .22 * k, p[2] + .1 * k)], .035 * k, '#2ab06a', 5)


def stonelion(a, x, y, z, s):
    a.box((.9, .7, 1.0), (x, y + .35, z), '#9a948a', .04, seg=1); a.box((.98, .1, 1.08), (x, y + .72, z), '#b3ac9e', .02, seg=1)
    c = '#c9c2b2'
    a.ball(.32, (x, y + 1.08, z - .1), c, 14, 10, (.9, 1.05, 1.05)); a.ball(.3, (x, y + 1.55, z + .12), c, 14, 10)
    for i in range(22):
        t = i / 22 * TAU; a.ball(.085, (x + sin(t) * .3, y + 1.57 + cos(t) * .28, z + .02), '#b0a898', 7, 5)
    for q in (-1, 1):
        a.cyl(.08, .1, .5, (x + q * .17, y + .98, z + .24), c, 8, .02); a.ball(.05, (x + q * .11, y + 1.62, z + .38), '#3a332c', 7, 5); a.ball(.1, (x + q * .09, y + 1.45, z + .4), c, 8, 6)
    a.ball(.05, (x, y + 1.54, z + .43), '#8a8274', 7, 5); a.ball(.16, (x + s * .17, y + .88, z + .4), RED, 10, 8); a.torus(.27, .035, (x, y + 1.3, z + .1), RED, 16, 5)


def temple():
    a = Asset('temple'); a.opt = dict(dist=.9, ao=.62, rays=28, ground=True)
    a.box((13, .6, 9.5), (0, .3, 0), '#b9a58a', .03, seg=1); a.box((11, .3, 1.4), (0, .15, 5.4), '#a08c72', .03, seg=1); a.box((11, .15, .7), (0, .075, 6.3), '#a08c72', .02, seg=1)
    for i in range(16):
        for j in range(11):
            a.box((.76, .02, .76), (-5.85 + i * .78, .61, -3.9 + j * .78), jit('#b5553a' if (i + j) % 2 else '#c96a48', .06), .004, seg=1)
    a.box((11, 4, .4), (0, 2.6, -3.8), '#8f1a1c', 0, tess=.6)
    for s in (-1, 1):
        a.box((.4, 4, 7.6), (s * 5.3, 2.6, 0), '#8f1a1c', 0, tess=.6)
        for z in (-2, .2, 2.4):
            a.box((.06, 1.5, 1.3), (s * 5.52, 2.9, z), GOLD, .02, seg=1); a.box((.08, 1.3, 1.1), (s * 5.53, 2.9, z), '#1f6a5a', .02, seg=1)
    for x in (-4.6, -2.3, 2.3, 4.6):
        a.cyl(.25, .27, 4, (x, 2.6, 3.6), '#b81626', 18, .01); a.lathe([(.27, .36), (.38, .28), (.4, .1), (.34, 0)], (x, .6, 3.6), STONE, 18)
        pts = [(x + sin(t * 3 * TAU) * .29, .95 + t * 3.1, 3.6 + cos(t * 3 * TAU) * .29) for t in [i / 40 for i in range(41)]]
        a.tube(pts, lambda t: .05 * (1 - .4 * abs(t - .5)), GOLD, 6); a.ball(.12, pts[-1], GOLD2, 8, 6)
        a.torus(.27, .03, (x, 4.45, 3.6), GOLD, 18, 5)
    a.box((11.4, .45, .3), (0, 4.4, 3.6), '#1f6a5a', .03, seg=1, tess=.6); a.box((11.4, .06, .34), (0, 4.64, 3.6), GOLD, .01, seg=1); a.box((11.4, .06, .34), (0, 4.16, 3.6), GOLD, .01, seg=1)
    for i in range(12):
        x = -5.2 + i * .945; a.cyl(.13, .13, .05, (x, 4.4, 3.76), [GOLD, RED, '#f3e6cc'][i % 3], 8, .01, (pi / 2, 0, 0))
        a.box((.16, .3, .5), (x, 4.75, 3.95), ['#c8102e', '#2a7f86'][i % 2], .02, seg=1)
    a.box((13.4, .16, 9.6), (0, 4.72, 0), '#7a1a14', .02, seg=1)
    tiled_roof(a, 13.8, 10.6, 1.9, 4.9, lift=.7)
    a.box((7.6, 1.5, 4.8), (0, 6.6, 0), '#8f1a1c', .02, seg=1, tess=.6)
    for i in range(6):
        a.box((.9, .8, .06), (-2.75 + i * 1.1, 6.75, 2.42), '#ffb04a', 0, mat='glow'); a.box((.04, .8, .1), (-2.75 + i * 1.1, 6.75, 2.44), GOLD, 0); a.box((.9, .04, .1), (-2.75 + i * 1.1, 6.75, 2.44), GOLD, 0)
    a.box((8.4, .14, 5.6), (0, 7.4, 0), '#7a1a14', .02, seg=1)
    tiled_roof(a, 9.0, 6.8, 1.6, 7.5, lift=.6)
    for s in (-1, 1):
        dragon(a, s * 2.4, 9.5, 0, -s, 1.0); stonelion(a, s * 4.4, 0, 7.4, -s)
        for x in (3.45, 1.2):
            lantern_at(a, s * x, 3.6, 4.35, .4 if x > 2 else .32)
        for q in range(4):
            lantern_at(a, s * (1.6 + q * 1.45), 4.62 + .16 * (q == 3), 5.35, .24)
    a.ball(.32, (0, 9.95, 0), '#ffd34a', 14, 10, mat='glow')
    for i in range(7):
        t = i / 7 * TAU; a.cyl(0, .09, .3, (sin(t) * .42, 9.95 + cos(t) * .42, 0), '#ff7a2a', 5, 0, (0, 0, -t), mat='glow')
    # 神桌
    a.box((3.4, .12, 1.3), (0, 1.55, -2.6), WOOD, .02, seg=1); a.box((3.2, .9, 1.15), (0, 1.05, -2.6), RED, .02, seg=1, tess=.3); a.box((3.2, .5, .03), (0, 1.25, -2.0), '#c8102e', .01, seg=1); a.text('有 求 必 应', .34, (0, 1.25, -1.98), GOLD2, .008)
    for s in (-1, 1):
        a.box((1.3, .6, 1.2), (s * 3, .9, -2.75), RED, .02, seg=1); a.cyl(.05, .06, .5, (s * 1.35, 1.86, -2.4), RED, 10, .01); a.ball(.07, (s * 1.35, 2.18, -2.4), '#ffcf4a', 8, 6, (.8, 1.5, .8), mat='glow')
    a.cyl(.2, .16, .3, (.95, 1.76, -2.3), GOLD, 14, .02)
    for i in range(7):
        a.cyl(.008, .008, .4, (.95 + sin(i) * .09, 2.05, -2.3 + cos(i) * .09), '#c8102e', 4, 0)
    a.cyl(1.35, 1.35, .05, (0, 3.2, -3.56), '#ffb84a', 36, 0, (pi / 2, 0, 0), mat='glow'); a.torus(1.36, .07, (0, 3.2, -3.52), GOLD, 36, 6, (pi / 2, 0, 0))
    return a


def arch():
    a = Asset('arch'); a.opt = dict(dist=.7, ao=.6, rays=28, ground=True)
    for s in (-1, 1):
        a.cyl(.24, .26, 5.3, (s * 4.5, 2.75, 0), '#b81626', 18, .01); a.lathe([(.27, .5), (.42, .4), (.45, .12), (.4, 0)], (s * 4.5, 0, 0), STONE, 18)
        pts = [(s * 4.5 + sin(t * 3 * TAU) * .28, .8 + t * 3.6, cos(t * 3 * TAU) * .28) for t in [i / 40 for i in range(41)]]; a.tube(pts, .045, GOLD, 6)
        for q, z in ((3.3, .0), (2.2, .0)):
            lantern_at(a, s * q, 4.05 if q > 3 else 3.95, z, .32)
        a.box((.4, 1.9, .06), (s * 4.5, 2.9, .34), RED, .02, seg=1); a.text('岁\n岁\n平\n安' if s < 0 else '年\n年\n有\n余', .36, (s * 4.5, 2.9, .38), GOLD2, .006)
    a.box((10.2, .5, .5), (0, 5.05, 0), '#1f6a5a', .03, seg=1, tess=.6)
    for y in (-.27, .27):
        a.box((10.3, .07, .56), (0, 5.05 + y, 0), GOLD, .01, seg=1)
    a.box((4.2, 1.0, .5), (0, 5.55, 0), '#5a0f14', .03, seg=1); a.box((4.4, .08, .58), (0, 6.05, 0), GOLD, .01, seg=1); a.box((4.4, .08, .58), (0, 5.03, 0), GOLD, .01, seg=1)
    for z, t in ((1, 0), (-1, pi)):
        a.text('幸福巷 · 年货夜市', .5, (0, 5.55, z * .27), '#ffd98a', .01, (0, t, 0), mat='glow')
    tiled_roof(a, 5.4, 1.9, .6, 6.2, lift=.3)
    for s in (-1, 1):
        p = Asset('p'); tiled_roof(p, 3.2, 1.6, .45, 5.4, lift=.25); a.merge(p, (s * 3.9, 0, 0)); dragon(a, s * 1.3, 6.95, 0, -s, .6)
    bulbs(a, (-4.3, 4.75, .3), (4.3, 4.75, .3), 26, .1, .05)
    return a


def stage():
    a = Asset('stage'); a.opt = dict(dist=.5, ao=.6, rays=28, ground=True)
    a.box((5, .56, 4), (0, .28, 0), '#b3121f', .02, seg=1, tess=.5); a.box((5.15, .1, 4.15), (0, .6, 0), GOLD, .02, seg=1); a.box((4.8, .02, 3.8), (0, .655, 0), '#d8323f', .005, seg=1)
    for i in range(9):
        a.box((.42, .3, .03), (-2.1 + i * .525, .3, 2.0), GOLD if i % 2 else '#ffe0a0', .01, (0, 0, 0), seg=1)
    a.box((4.6, 2.6, .08), (0, 1.95, -1.9), '#7a0f1a', .02, seg=1, tess=.4); a.cyl(.95, .95, .05, (0, 2.0, -1.84), '#ffb84a', 32, 0, (pi / 2, 0, 0), mat='glow'); a.text('春', 1.3, (0, 2.0, -1.8), '#b3121f', .01)
    for s in (-1, 1):
        a.cyl(.09, .1, 3.2, (s * 2.35, 2.2, -1.9), '#b81626', 12, .01); lantern_at(a, s * 2.0, 3.0, -1.5, .28); a.cyl(.05, .05, 3.0, (s * 2.35, 2.1, 1.85), '#b81626', 10, 0)
        a.text('龙\n腾' if s < 0 else '狮\n跃', .5, (s * 1.65, 2.0, -1.84), GOLD2, .008)
    bulbs(a, (-2.35, 3.5, 1.85), (2.35, 3.5, 1.85), 14, .3, .05)
    for s in (-1, 1):
        bulbs(a, (s * 2.35, 3.5, 1.85), (s * 2.35, 3.6, -1.9), 10, .25, .045)
    a.box((3.0, .7, .1), (0, 3.6, -1.85), '#5a0f14', .02, seg=1); a.box((3.1, .06, .14), (0, 3.96, -1.85), GOLD, .01, seg=1); a.box((3.1, .06, .14), (0, 3.24, -1.85), GOLD, .01, seg=1); a.text('舞 狮 台', .48, (0, 3.6, -1.79), '#ffd98a', .01, mat='glow')
    a.lathe(smooth_prof([(.38, .62), (.48, .4), (.48, .22), (.38, 0)]), (-1.9, .66, 1.2), '#c8102e', 22); a.cyl(.4, .4, .03, (-1.9, 1.29, 1.2), '#f3dfb4', 22, .005); a.torus(.41, .03, (-1.9, 1.27, 1.2), GOLD, 22, 5)
    return a


def banyan():
    a = Asset('banyan'); a.opt = dict(dist=.8, ao=.6, rays=28, ground=True)
    r = random.Random(2)
    bark = lambda v: mixc('#4a2f20', '#7a5238', .5 + .5 * sin(v.y * 3 + math.atan2(v.x, v.z) * 7))
    a.tube([(0, .2, 0), (.06, .9, .03), (-.03, 1.7, 0), (.04, 2.7, 0)], lambda t: .46 - .2 * math.sin(min(1, t * 1.4) * pi / 2), bark, 16, smooth=5)
    for t in range(5):  # 板根和主枝
        k = t * TAU / 5 + .3; a.tube([(sin(k) * .15, 1.0, cos(k) * .15), (sin(k) * .4, .5, cos(k) * .4), (sin(k) * .78, .3, cos(k) * .78)], .13, bark, 8, smooth=4); a.tube([(0, 1.6, 0), (sin(k) * .5, 2.2, cos(k) * .5), (sin(k) * 1.1, 2.8, cos(k) * 1.1)], .13, bark, 8, smooth=4)
    for p, s in [((0, 3.5, 0), 1.75), ((-1.25, 3.0, .3), 1.2), ((1.25, 3.0, -.2), 1.25), ((0, 3.0, 1.05), 1.1), ((.1, 3.0, -1.1), 1.1)]:
        a.ball(s, p, lambda v: mixc('#17502a', '#5fb04a', max(0, min(1, (v.y - 2.0) / 3.0))), 22, 14, (1, .82, 1), warp=lambda v: v * (1 + .05 * sin(v.x * 9 + v.z * 3) * cos(v.y * 11) + .03 * sin(v.z * 19)))
    for i in range(18):
        t = i * 2.4; k = 1.3 + r.random() * .9; x, z = sin(t) * k, cos(t) * k; y = 2.2 + r.random() * .3; a.tube([(x, y + .25, z), (x * .98, y - r.uniform(.2, .5), z)], .012, '#c8102e', 4)
    for i in range(26):
        t = i * 2.39996; k = (i + .5) / 26; y = 2.4 + k * 2.2; R_ = 2.05 * math.sqrt(max(.05, 1 - ((y - 3.2) / 1.8) ** 2)); a.ball(.06, (sin(t) * R_, y, cos(t) * R_), '#ffe2a0', 7, 5, mat='glow')
    a.lathe([(1.0, .32), (1.1, .3), (1.1, 0)], (0, 0, 0), STONE, 28); a.cyl(.95, .95, .05, (0, .3, 0), '#5a3a26', 24, 0)
    a.box((1.7, .52, .08), (0, .72, 1.25), '#5a0f14', .02, seg=1); a.box((1.78, .05, .11), (0, 1.0, 1.25), GOLD, .01, seg=1); a.text('红 包 树', .36, (0, .72, 1.3), '#ffd98a', .01, mat='glow')
    for s in (-1, 1):
        a.cyl(.04, .04, .6, (s * .7, .3, 1.22), WOOD2, 8, 0)
    return a


def burner():
    a = Asset('burner'); a.opt = dict(dist=.3, ao=.6, rays=32, ground=True)
    c = lambda v: mixc('#6a4a16', '#d9a83e', max(0, min(1, v.y / 1.1)))
    a.lathe(smooth_prof([(.7, 1.16), (.8, 1.12), (.74, 1.0), (.8, .8), (.72, .55), (.4, .42)]), col=c, seg=32); a.torus(.75, .06, (0, 1.14, 0), GOLD, 32, 6); a.cyl(.69, .69, .04, (0, 1.12, 0), '#8a8078', 24, 0)
    for i in range(3):
        t = i / 3 * TAU + .5; a.tube([(sin(t) * .5, .55, cos(t) * .5), (sin(t) * .72, .3, cos(t) * .72), (sin(t) * .6, 0, cos(t) * .6)], .1, c, 8, smooth=4)
    for s in (-1, 1):
        a.tube([(s * .72, .9, 0), (s * 1.02, 1.1, 0), (s * .98, 1.45, 0), (s * .8, 1.42, 0)], .055, GOLD, 7, smooth=4)
    a.text('福安宫', .3, (0, .8, .8), GOLD2, .02); a.cyl(1.25, 1.25, .08, (0, .04, 0), STONE, 32, .02)
    return a


def palm():
    a = Asset('palm'); a.opt = dict(dist=.6, ao=.5, rays=20)
    a.tube([(0, 0, 0), (.15, 3, 0), (.5, 6, .1), (1.1, 8.6, .2)], lambda t: .24 - .1 * t, lambda v: mixc('#4a3426', '#7a5a3e', .5 + .5 * sin(v.y * 9)), 8, smooth=5)
    top = Vector((1.1, 8.6, .2))
    for i in range(11):
        t = i / 11 * TAU; L, up = 2.7 + .4 * (i % 3), .9 - .5 * (i % 2)
        rib = [top + Vector((sin(t) * L * k, up * sin(k * 2.2) - 1.7 * k * k, cos(t) * L * k)) for k in [j / 9 for j in range(10)]]
        side = Vector((cos(t), 0, -sin(t)))
        vs, fs = [], []
        for j, p in enumerate(rib):
            w = .55 * sin(pi * min(1, .12 + j / 9 * .88)) + .03; vs += [p + side * w + Vector((0, -.35 * w, 0)), p, p - side * w + Vector((0, -.35 * w, 0))]
        for j in range(9):
            for q in (0, 1):
                f = [j * 3 + q, j * 3 + q + 1, j * 3 + q + 4, j * 3 + q + 3]; fs += [f]
        a.add(vs, fs, jit('#2f6a3a', .12)); a.add([v - Vector((0, .02, 0)) for v in vs], [f[::-1] for f in fs], '#1f4a2a')
    for i in range(5):
        t = i / 5 * TAU; a.ball(.16, top + Vector((sin(t) * .22, -.22, cos(t) * .22)), '#6a5a2a', 7, 5)
    return a


def lantern():
    a = Asset('lantern'); a.opt = dict(ao=0); lantern_at(a, 0, 0, 0, 1, seg=12)
    return a


def all_street():
    return [shop(k) for k in SHOPS] + [stall(k) for k in STALLS] + [alley(), roundtable(), temple(), arch(), stage(), banyan(), burner(), palm(), lantern()]
