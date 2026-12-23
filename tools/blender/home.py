"""客厅外壳、家具、年菜、神像、醒狮。家具原点在地面中心，正面朝 +Z。"""
from kit import *
from people import ingot, smooth_prof, head_shape, GOLD, GOLD2, RED

WOOD, WOOD2, WOOD3 = '#7a3d1c', '#5a2a14', '#96562c'
JADE, BLUE, PORC, CREAM = '#3fae8a', '#2f5fb3', '#f4efe6', '#fff3d6'
_rnd = random.Random(27)


def jit(c, k=.12):
    f = 1 + (_rnd.random() - .5) * 2 * k
    return tuple(x * f for x in lin(c))


def grain(c, ax=0, k=.10):
    """木纹：沿着一个方向的细条明暗"""
    c = lin(c); ph = _rnd.random() * 9
    o = [i for i in range(3) if i != ax]
    return lambda v: tuple(x * (1 + k * sin(v[o[0]] * 41 + v[o[1]] * 29 + sin(v[ax] * 3 + ph) * 2 + ph)) for x in c)


def lattice(a, w, h, pos, col=WOOD2, rot=(0, 0, 0), n=3, m=4, t=.025, d=.03, frame=.05):
    """中式窗格（回字格）"""
    L = Asset('l')
    for s in (-1, 1):
        L.box((frame, h, d * 1.6), (s * (w / 2 - frame / 2), 0, 0), col, .008, seg=1); L.box((w, frame, d * 1.6), (0, s * (h / 2 - frame / 2), 0), col, .008, seg=1)
    for i in range(1, n):
        L.box((t, h - frame, d), (-w / 2 + w * i / n, 0, 0), col, .004, seg=1)
    for j in range(1, m):
        L.box((w - frame, t, d), (0, -h / 2 + h * j / m, 0), col, .004, seg=1)
    for i in range(n):
        for j in range(m):
            if (i + j) % 2 == 0:
                x, y = -w / 2 + w * (i + .5) / n, -h / 2 + h * (j + .5) / m
                q = min(w / n, h / m) * .46
                for s in (-1, 1):
                    L.box((q, t * .8, d * .8), (x, y + s * q / 2, 0), col, 0); L.box((t * .8, q, d * .8), (x + s * q / 2, y, 0), col, 0)
    a.merge(L, pos, rot)


def fret_apron(a, w, y, z, col=WOOD2, rot=0):
    """桌子牙板 + 回纹角花"""
    L = Asset('f')
    L.box((w, .055, .03), (0, 0, 0), grain(col), .01, seg=1)
    for s in (-1, 1):
        for i, (dx, dy, bw, bh) in enumerate(((.10, -.05, .16, .022), (.17, -.085, .022, .08), (.12, -.115, .1, .022), (.075, -.09, .022, .06))):
            L.box((bw, bh, .024), (s * (w / 2 - dx), dy, 0), col, .004, seg=1)
    a.merge(L, (z * sin(rot), y, z * cos(rot)), (0, rot, 0))


# ================= 客厅外壳：14 × 11，前墙很矮 =================
HW, HD, WH = 7.0, 5.5, 4.2


def room_shell():
    a = Asset('room_shell'); a.opt = dict(dist=.9, ao=.62, ground=False, rays=32)
    # 木地板：一条一条，颜色各不相同
    pw, z = .5, -HD
    r = 0
    while z < HD - .01:
        x = -HW - (r % 3) * .8
        while x < HW:
            L = 2.4
            x0, x1 = max(x, -HW), min(x + L, HW)
            if x1 - x0 > .05:
                a.box((x1 - x0 - .012, .05, pw - .012), ((x0 + x1) / 2, -.013, z + pw / 2), grain(jit('#a86f3e', .13), 0, .07), .007, seg=1, tess=.6)
            x += L
        z += pw; r += 1
    a.box((HW * 2 + .6, .1, HD * 2 + .6), (0, -.09, 0), '#4a2412', 0)

    def wall(w, rot, pos, wins):
        L = Asset('w')
        y0 = 1.05
        # 粉墙（可换色）切成小格，AO 才细
        n, m = int(w / .35), 9
        def isw(x, y):
            return any(abs(x - wx) < ww / 2 and abs(y - wy) < wh / 2 for wx, wy, ww, wh in wins)
        for i in range(n):
            for j in range(m):
                x, y = -w / 2 + w * (i + .5) / n, y0 + (WH - y0) * (j + .5) / m
                dx, dy = w / n / 2, (WH - y0) / m / 2
                L.add([(x - dx, y - dy, 0), (x + dx, y - dy, 0), (x + dx, y + dy, 0), (x - dx, y + dy, 0)], [[0, 1, 2, 3]], WHITE, 'wall')
        L.box((w + .3, WH, .14), (0, WH / 2, -.075), WHITE, 0, mat='wall')
        for wx, wy, ww, wh in wins:
            L.box((ww, wh, .02), (wx, wy, .012), lambda v, wy=wy, wh=wh: mixc('#ffb45a', '#ffe2a0', max(0, min(1, (v.y - wy) / wh + .5))), 0, mat='glow', tess=.3)
            lattice(L, ww + .1, wh + .1, (wx, wy, .045), WOOD2, n=4, m=5)
            L.box((ww + .3, .07, .14), (wx, wy - wh / 2 - .08, .07), grain(WOOD), .015, seg=1)
        # 护墙板
        k = max(1, round(w / 1.0))
        L.box((w, y0, .05), (0, y0 / 2, .025), '#6e1a16', 0, tess=.35)
        for i in range(k):
            x = -w / 2 + w * (i + .5) / k
            L.box((w / k - .16, .62, .035), (x, .56, .058), grain('#8b241c', 1, .05), .025, tess=.3)
            L.box((w / k - .34, .44, .02), (x, .56, .08), grain('#7a1f18', 1, .05), .01, tess=.3)
        L.box((w, .16, .09), (0, .08, .045), grain(WOOD2), .02); L.box((w, .09, .12), (0, y0, .06), grain(WOOD), .02)
        L.box((w, .02, .02), (0, y0 - .075, .065), GOLD, .004, seg=1)
        L.box((w, .22, .12), (0, WH - .11, .05), grain(WOOD), .02); L.box((w, .03, .03), (0, WH - .25, .07), GOLD, .006, seg=1)
        a.merge(L, pos, (0, rot, 0))
    wall(HW * 2, 0, (0, 0, -HD), [(-4.35, 2.45, 1.5, 1.5)])
    wall(HD * 2, pi / 2, (-HW, 0, 0), [(-2.9, 2.5, 1.6, 1.6)])
    wall(HD * 2, -pi / 2, (HW, 0, 0), [(3.3, 2.5, 1.6, 1.6)])
    # 柱子 + 柱础
    for x, z in ((-HW + .12, -HD + .12), (HW - .12, -HD + .12), (-HW + .12, 1.4), (HW - .12, 1.4), (-HW + .12, HD - .05), (HW - .12, HD - .05), (-2.55, -HD + .1), (2.55, -HD + .1)):
        a.cyl(.13, .14, WH, (x, WH / 2, z), RED, 20, .01); a.lathe([(.14, .2), (.21, .14), (.22, .06), (.2, 0)], (x, 0, z), '#b9b2a4', 20); a.torus(.142, .016, (x, WH - .55, z), GOLD, 20, 6); a.torus(.142, .016, (x, .32, z), GOLD, 20, 6)
    # 前矮墙 + 门槛
    for s in (-1, 1):
        w = HW - 1.35
        a.box((w, .62, .16), (s * (1.35 + w / 2), .31, HD), '#8b241c', .02, tess=.5); a.box((w + .1, .09, .26), (s * (1.35 + w / 2), .66, HD), grain(WOOD), .03)
        for i in range(5):
            a.box((w / 5 - .15, .36, .03), (s * (1.35 + w * (i + .5) / 5), .32, HD - .09), grain('#7a1f18', 1), .015, seg=1)
        a.lathe([(.0, .98), (.10, .93), (.13, .84), (.09, .76), (.14, .73), (.15, .7), (.15, 0)], (s * 1.35, 0, HD), RED, 20); a.torus(.15, .018, (s * 1.35, .71, HD), GOLD, 20, 6)
    a.box((2.5, .07, .2), (0, .035, HD), grain(WOOD2), .02)
    return a


def room_beams():  # 横梁单独一件：摆家具时从上面看，要先藏起来
    a = Asset('room_beams'); a.opt = dict(ground=False)
    for z in (-2.2, 1.4):
        a.cyl(.13, .13, HW * 2, (0, WH + .05, z), grain(WOOD), 14, .0, (0, 0, pi / 2)); a.box((HW * 2, .1, .16), (0, WH - .12, z), grain(WOOD2), .02, seg=1)
        for i in range(-3, 4):
            a.box((.55, .07, .175), (i * 1.95, WH - .12, z), ['#2c6e63', '#8f1020'][i % 2], .02, seg=1); a.box((.3, .04, .185), (i * 1.95, WH - .12, z), GOLD, .015, seg=1)
        for s in (-1, 1):
            for q in range(4):
                a.box((.62 - q * .15, .07, .06), (s * (HW - .3 - (.31 - q * .075)), WH - .22 - q * .07, z), [GOLD, '#2c6e63', '#8f1020', GOLD][q], .012, seg=1)
    return a


# ================= 家具 =================
def sq_leg(a, x, z, h, w=.075, y0=0, col=WOOD2):
    a.box((w, h, w), (x, y0 + h / 2, z), grain(col, 1), .012, seg=1)
    a.box((w * 1.35, .05, w * 1.35), (x, y0 + .025, z), col, .015, seg=1)


def table():
    a = Asset('table')
    a.box((1.9, .055, 1.9), (0, .855, 0), grain(WOOD), .022, tess=.25); a.box((1.74, .05, 1.74), (0, .81, 0), grain(WOOD2), .02, seg=1)
    a.box((1.5, .008, 1.5), (0, .884, 0), grain(WOOD3), .002, seg=1, tess=.25)
    for x in (-1, 1):
        for z in (-1, 1):
            sq_leg(a, x * .8, z * .8, .8, .1)
    for i in range(4):
        fret_apron(a, 1.5, .75, .82, WOOD2, i * pi / 2); a.box((1.5, .045, .045), (.8 * sin(i * pi / 2), .2, .8 * cos(i * pi / 2)), grain(WOOD2), .01, (0, i * pi / 2, 0), seg=1)
    a.box((.5, .006, 1.94), (0, .889, 0), RED, .002, seg=1, tess=.2)
    for s in (-1, 1):
        a.box((.5, .3, .008), (0, .74, s * .972), RED, .003, seg=1); a.box((.5, .025, .012), (0, .6, s * .973), GOLD, .003, seg=1); a.text('福', .2, (0, .75, s * .977), GOLD2, .003, (0, 0 if s > 0 else pi, 0))
        for i in range(9):
            a.cyl(.007, .01, .06, (-.22 + i * .055, .56, s * .973), GOLD, 6, 0)
        for q in (-1, 1):
            a.box((.012, .003, 1.9), (q * .225, .8935, 0), GOLD, 0)
    return a


def stool():  # 鼓凳
    a = Asset('stool')
    a.lathe(smooth_prof([(.17, .47), (.2, .46), (.245, .38), (.265, .25), (.245, .12), (.2, .02), (.17, 0)]), col=grain(WOOD, 1), seg=32)
    for y, r in ((.425, .222), (.065, .228)):
        a.torus(r, .012, (0, y, 0), GOLD, 32, 6)
        for i in range(16):
            t = i / 16 * TAU; a.ball(.011, (sin(t) * (r + .013), y + (.025 if y < .2 else -.025), cos(t) * (r + .013)), GOLD2, 6, 5)
    a.lathe(smooth_prof([(.0, .525), (.12, .52), (.19, .5), (.2, .475), (.17, .465)]), col=RED, seg=28); a.ball(.018, (0, .525, 0), GOLD2, 10, 8, (1, .6, 1))
    return a


def armchair():  # 太师椅
    a = Asset('armchair')
    a.box((.86, .06, .74), (0, .5, 0), grain(WOOD), .02); a.box((.72, .09, .6), (0, .565, .02), RED, .04, seg=3)
    for x in (-1, 1):
        sq_leg(a, x * .38, .32, .5); sq_leg(a, x * .38, -.32, .5)
        a.box((.055, .62, .055), (x * .38, .8, -.33), grain(WOOD2, 1), .015, (-.06, 0, 0), seg=1); a.box((.05, .24, .05), (x * .38, .64, .3), grain(WOOD2, 1), .015, seg=1)
        a.tube([(x * .38, .84, -.34), (x * .4, .82, -.1), (x * .4, .78, .15), (x * .4, .75, .34)], .033, WOOD, 8, smooth=4)
        lattice(a, .5, .2, (x * .385, .645, -.02), WOOD2, (0, pi / 2, 0), 3, 2, .018, .02, .03)
    a.tube([(-.46, 1.1, -.36), (-.3, 1.16, -.37), (0, 1.2, -.37), (.3, 1.16, -.37), (.46, 1.1, -.36)], .038, WOOD, 10, smooth=5)
    a.box((.26, .56, .035), (0, .84, -.34), grain(WOOD3, 1), .01, (-.06, 0, 0)); a.torus(.085, .012, (0, .95, -.315), GOLD, 24, 6, (pi / 2, 0, 0)); a.text('福', .12, (0, .95, -.318), GOLD2, .004)
    fret_apron(a, .68, .44, .34); a.box((.7, .035, .035), (0, .16, .33), WOOD2, .008, seg=1)
    return a


def sofa():  # 中式三人沙发
    a = Asset('sofa')
    a.box((2.5, .1, .95), (0, .27, 0), grain(WOOD), .025); a.box((2.5, .55, .07), (0, .72, -.44), grain(WOOD2), .02)
    for i in range(3):
        x = -.78 + i * .78
        a.box((.755, .2, .78), (x, .42, .05), '#c0182c', .07, seg=4, tess=.2); a.box((.73, .48, .2), (x, .74, -.31), '#c0182c', .08, (-.16, 0, 0), seg=4, tess=.2)
        a.box((.755, .012, .012), (x, .47, .443), GOLD, .003, seg=1)
    for s in (-1, 1):
        a.box((.09, .1, .95), (s * 1.22, .68, 0), grain(WOOD, 2), .03); a.box((.08, .42, .08), (s * 1.22, .44, .42), grain(WOOD2, 1), .015, seg=1); lattice(a, .85, .32, (s * 1.22, .48, -.02), WOOD2, (0, pi / 2, 0), 4, 2, .02, .025, .035)
        sq_leg(a, s * 1.15, .4, .23, .09); sq_leg(a, s * 1.15, -.4, .23, .09)
        c = GOLD if s > 0 else '#f0dcb4'
        a.box((.42, .42, .15), (s * .93, .72, -.1), c, .07, (-.3, s * -.35, s * .12), seg=4, tess=.15)
        a.text('福' if s > 0 else '春', .19, (s * .905, .74, -.018), RED, .004, (-.3, s * -.35, s * .12))
    a.box((2.5, .05, .1), (0, 1.01, -.44), grain(WOOD), .02)
    return a


def tv():
    a = Asset('tv')
    a.box((2.2, .07, .56), (0, .62, 0), grain(WOOD), .02); a.box((2.1, .46, .5), (0, .35, 0), grain(WOOD2), .015, tess=.4)
    for x in (-1, 1):
        for z in (-1, 1):
            a.box((.08, .12, .08), (x * .95, .06, z * .18), WOOD2, .015, seg=1)
    for i in range(4):
        x = -.78 + i * .52
        a.box((.47, .36, .03), (x, .35, .255), grain(WOOD, 1), .015, seg=1); a.torus(.034, .008, (x + (.15 if i % 2 == 0 else -.15), .35, .28), GOLD, 16, 6, (pi / 2, 0, 0)); a.box((.33, .22, .012), (x, .35, .272), grain(WOOD3, 1), .006, seg=1)
    a.box((.5, .03, .24), (0, .67, 0), '#1c1c22', .01); a.box((.08, .12, .05), (0, .73, -.02), '#1c1c22', .01)
    a.box((2.0, 1.2, .06), (0, 1.36, 0), '#16161b', .02)  # 屏幕画面由网页贴上去：1.9×1.1，y=1.36，z=0.033
    for s in (-1, 1):
        v = Asset('v'); v.merge(orange_pile(3), (0, 0, 0)); a.merge(v, (s * .86, .655, .1), s=.8)
    return a


def orange(a, p, r=.07):
    a.ball(r, p, lambda v: jit('#ff8f12', .04), 14, 10, (1, .9, 1)); a.cyl(.008, .008, .02, (p[0], p[1] + r * .9, p[2]), '#5a3a1a', 5, 0)
    a.ball(r * .5, (p[0] + r * .4, p[1] + r * .95, p[2]), '#3f8a34', 8, 5, (1, .16, .5), (0, .4, .2))


def orange_pile(n=6):
    a = Asset('oranges')
    a.lathe([(.0, .035), (.13, .035), (.2, .07), (.21, .068), (.14, .01), (.1, 0)], col=PORC, seg=28); a.torus(.2, .006, (0, .068, 0), BLUE, 28, 6)
    k = 3 if n < 5 else 5
    for i in range(k):
        t = i / k * TAU; orange(a, (sin(t) * .085, .1, cos(t) * .085))
    orange(a, (0, .2, 0))
    return a


def altar():  # 神台：下桌 + 神龛背板；三个神位在 y=1.12，x=-0.62/0/0.62
    a = Asset('altar')
    a.box((2.3, .07, .72), (0, 1.085, 0), grain('#8a2a1a'), .02, tess=.3)
    for s in (-1, 1):  # 翘头
        a.tube([(s * 1.1, 1.10, 0), (s * 1.17, 1.13, 0), (s * 1.2, 1.2, 0)], .035, '#8a2a1a', 8, smooth=3); a.lathe([(0, .04), (.05, .02), (.05, -.02), (0, -.04)], (s * 1.2, 1.2, 0), GOLD, 14, (0, 0, pi / 2), (1, 1, 1))
        for z in (-.28, .28):
            sq_leg(a, s * 1.0, z, 1.05, .09, col='#6a1c12')
        lattice(a, .5, .55, (s * 1.0, .62, 0), '#6a1c12', (0, pi / 2, 0), 3, 3, .02, .025)
    a.box((1.95, .2, .04), (0, .95, .3), grain('#8a2a1a'), .012, tess=.3)
    for i in range(-3, 4):  # 描金卷草
        a.torus(.055, .009, (i * .26, .95, .322), GOLD, 18, 6, (pi / 2, 0, 0)); a.ball(.022, (i * .26, .95, .322), GOLD2, 10, 6, (1, 1, .5))
    a.box((2.0, .05, .6), (0, .2, 0), grain('#6a1c12'), .015)
    a.box((1.94, .012, .012), (0, 1.045, .357), GOLD, .003, seg=1)
    # 桌帷
    a.box((.95, .5, .02), (0, .62, .335), RED, .006, tess=.2); a.box((.95, .03, .028), (0, .38, .336), GOLD, .005, seg=1); a.text('神光普照', .19, (0, .66, .348), GOLD2, .004)
    for i in range(16):
        a.cyl(.006, .01, .06, (-.45 + i * .06, .335, .336), GOLD, 6, 0)
    # 神龛
    a.box((2.0, .98, .04), (0, 1.61, -.32), '#7a1410', .01, tess=.25)
    for s in (-1, 1):
        for x, w in ((.98, .08), (.32, .045)):
            a.cyl(w / 2, w / 2, .98, (s * x, 1.61, -.2 if x > .5 else -.27), GOLD, 14, .004)
    a.box((2.2, .07, .34), (0, 2.12, -.22), grain('#8a2a1a'), .02); a.box((2.0, .13, .03), (0, 2.02, -.08), GOLD, .01, seg=1); a.box((.62, .19, .04), (0, 2.07, -.055), '#3a0a10', .012, seg=1); a.text('佑我平安', .12, (0, 2.07, -.033), GOLD2, .004)
    for i in range(9):
        a.ball(.04, (-.96 + i * .24, 1.945, -.075), '#e0182f' if i % 2 else JADE, 10, 6, (1, 1, .5))
    r = Asset('r')
    r.grid(lambda u, v: ((u - .5) * (2.35 - v * .75), .0 + .28 * v ** .8 + .1 * abs(2 * u - 1) ** 4 * (1 - v), .22 - v * .22), 24, 6, lambda v: '#c98a1a' if int((v.x + 5) * 14) % 2 else '#e8b33b')
    r.grid(lambda u, v: ((.5 - u) * (2.35 - v * .75), .0 + .28 * v ** .8 + .1 * abs(2 * u - 1) ** 4 * (1 - v), -.16 + v * .16), 24, 6, '#c98a1a')
    a.merge(r, (0, 2.15, -.22)); a.tube([(-.8, 2.43, -.22), (0, 2.42, -.22), (.8, 2.43, -.22)], .03, RED, 8)
    # 香炉、蜡烛、供果
    a.lathe(smooth_prof([(.12, .15), (.13, .14), (.105, .11), (.13, .06), (.1, .02), (.06, .0)]), (0, 1.12, .25), '#c08a2a', 24); a.cyl(.11, .11, .01, (0, 1.255, .25), '#8a7a68', 18, 0)
    for i in range(3):
        a.cyl(.005, .005, .22, ((i - 1) * .03, 1.36, .25), '#a0522d', 5, 0, (0, 0, (1 - i) * .12)); a.ball(.011, ((i - 1) * .044, 1.47, .25), '#ff5a1f', 6, 5, mat='glow')
    for s in (-1, 1):
        candle(a, (s * .32, 1.12, .27)); a.merge(orange_pile(6), (s * .7, 1.12, .2), s=.72)
    return a


def candle(a, p, h=.2):
    x, y, z = p
    a.lathe([(.02, .09), (.03, .08), (.045, .06), (.02, .05), (.02, .02), (.055, 0)], p, GOLD, 16); a.cyl(.022, .024, h, (x, y + .09 + h / 2, z), RED, 14, .004); a.text('福', .035, (x, y + .19, z + .0225), GOLD2, .001)
    a.lathe(smooth_prof([(.001, .075), (.012, .04), (.017, .015), (.001, 0)]), (x, y + .095 + h, z), lambda v: mixc('#ff9a2a', '#fff3b0', max(0, min(1, (v.y - y - h - .1) / .05))), 10, mat='glow')


def mahjong():
    a = Asset('mahjong')
    a.box((1.12, .09, 1.12), (0, .77, 0), grain(WOOD), .025); a.box((.98, .02, .98), (0, .812, 0), '#1f7a55', .004, tess=.2)
    for i in range(4):
        q = i * pi / 2
        a.box((1.12, .04, .07), (.525 * sin(q), .832, .525 * cos(q)), grain(WOOD3), .015, (0, q, 0), seg=1); a.box((.24, .03, .04), (.51 * sin(q + .0) + .35 * cos(q), .84, .51 * cos(q) - .35 * sin(q)), '#2c2016', .01, (0, q, 0), seg=1)
        a.box((.09, .72, .09), (.46 * (1 if i in (0, 1) else -1), .36, .46 * (1 if i in (0, 3) else -1)), grain(WOOD2, 1), .015, seg=1)
        fret_apron(a, .8, .69, .47, WOOD2, q)
        t = Asset('t')
        for k in range(13):  # 每家一排立着的牌 + 牌墙
            t.box((.034, .05, .026), (-.216 + k * .036, .848, .43), PORC, .005, (-.1, 0, 0), seg=1); t.box((.034, .05, .01), (-.216 + k * .036, .8495, .415), '#1f8a5a', .003, (-.1, 0, 0), seg=1)
        for k in range(12):
            for l in (0, 1):
                t.box((.036, .022, .05), (-.21 + k * .038, .834 + l * .024, .3), '#1f8a5a', .004, seg=1)
        a.merge(t, (0, 0, 0), (0, q, 0))
        # 座位：小圆凳
        s = stool(); a.merge(s, (.98 * sin(q), 0, .98 * cos(q)), s=.86)
    r = random.Random(5)
    for k in range(13):
        x, z, w = (r.random() - .5) * .4, (r.random() - .5) * .4, r.random() * 6
        a.box((.036, .024, .05), (x, .834, z), PORC, .005, (0, w, 0), seg=1); a.box((.018, .002, .03), (x, .847, z), [RED, '#1f7a3a', BLUE][k % 3], 0, (0, w, 0))
    return a


def stove():  # 灶台：炒锅、蒸笼、砧板
    a = Asset('stove')
    a.box((2.7, .82, .8), (0, .45, 0), '#c9b8a0', .03, tess=.3); a.box((2.76, .07, .88), (0, .885, 0), '#6b6862', .02, tess=.3)
    for i in range(9):  # 花砖
        for j in range(2):
            x, y = -1.2 + i * .3, .28 + j * .3
            a.box((.27, .27, .02), (x, y, .402), PORC if (i + j) % 2 else '#dfe9f2', .008, seg=1); a.torus(.07, .01, (x, y, .413), BLUE, 14, 5, (pi / 2, 0, 0)); a.ball(.022, (x, y, .413), BLUE, 8, 5, (1, 1, .4))
    for x in (-.72, .2):  # 灶口
        a.box((.42, .32, .03), (x, .36, .415), '#4a3f38', .03); a.box((.34, .24, .01), (x, .35, .432), lambda v: mixc('#ffd36b', '#ff4a10', max(0, min(1, (v.y - .24) / .2))), 0, mat='glow', tess=.08)
        for k in range(3):
            a.cyl(.022, .026, .26, (x - .08 + k * .08, .27, .43), '#5a3a22', 8, .004, (0, .3 * k, pi / 2 - .3 + k * .25))
    # 大铁锅 + 菜
    a.lathe([(.36, .13), (.385, .13), (.375, .10), (.28, .0), (.1, -.03), (.0, -.03), (.0, -.01), (.1, -.01), (.27, .02), (.35, .11)], (-.72, .93, .02), '#2a2a2e', 36)
    a.torus(.375, .014, (-.72, 1.06, .02), '#3a3a40', 36, 6)
    for s in (-1, 1):
        a.torus(.05, .013, (-.72 + s * .4, 1.07, .02), '#2a2a2e', 14, 6)
    r = random.Random(2)
    for i in range(34):
        t, q = r.random() * TAU, math.sqrt(r.random()) * .26
        a.box((.06, .025, .035), (-.72 + sin(t) * q, .985 + r.random() * .03, .02 + cos(t) * q), ['#4d9a3a', '#ff9a1a', '#d9531e', '#f6e3b0', '#7cc04a'][i % 5], .008, (r.random(), r.random() * 6, r.random()), seg=1)
    a.tube([(-.6, 1.02, .05), (-.42, 1.22, .15), (-.3, 1.4, .22)], .013, WOOD3, 8)
    # 蒸笼
    for i in range(3):
        a.cyl(.27, .27, .115, (.2, .985 + i * .12, 0), grain('#d9a85a', 1, .06), 32, .012); a.torus(.272, .012, (.2, 1.035 + i * .12, 0), '#b07f38', 32, 6); a.torus(.272, .012, (.2, .94 + i * .12, 0), '#b07f38', 32, 6)
    a.lathe(smooth_prof([(.0, .09), (.12, .08), (.22, .045), (.275, .0), (.26, -.01)]), (.2, 1.29, 0), grain('#d9a85a', 0, .1), 32); a.torus(.035, .01, (.2, 1.4, 0), '#8a5a22', 12, 6, (pi / 2, 0, 0))
    # 砧板、刀、鱼和菜
    a.box((.52, .045, .36), (.93, .94, .08), grain('#c98f4e'), .015, tess=.1); a.box((.2, .012, .1), (1.08, .975, .13), '#c9ced6', .003, (0, .3, 0), seg=1); a.cyl(.016, .018, .12, (1.23, .978, .085), WOOD2, 8, .004, (0, .3, pi / 2))
    for i in range(6):
        a.cyl(.032, .032, .012, (.76 + i * .022, .972, .14), '#ff8a1a', 12, .002, (0, 0, .5))
    a.blob([((.85, .985, .0), (.12, .03, .05)), ((.74, .985, 0), (.05, .025, .035))], '#d9d2c4', .012, 4, .4)
    a.blob([((1.17, 1.02, -.18), (.09, .09, .09)), ((1.1, 1.05, -.2), (.06, .1, .06)), ((1.22, 1.06, -.15), (.06, .09, .06))], '#6fb04a', .018, 3, .4)
    # 瓶瓶罐罐 + 福字灶君位
    for i, c in enumerate(('#5a2a14', '#8b1a1a', '#e8d9b8', '#3f5a2a')):
        x = -.2 - i * .13 + .02
        a.lathe(smooth_prof([(.02, .22), (.022, .17), (.045, .13), (.048, .02), (.04, 0)]), (x, .92, -.32), c, 16); a.cyl(.024, .024, .03, (x, 1.15, -.32), GOLD, 10, .004)
    a.box((2.7, .5, .04), (0, 1.17, -.4), PORC, .01, tess=.3)
    for i in range(10):
        a.box((.262, .012, .012), (-1.2 + i * .267, 1.42, -.385), BLUE, 0)
    a.text('福', .26, (.75, 1.2, -.378), RED, .004)
    return a


def plum():
    a = Asset('plum')
    pot(a, .3, BLUE)
    r = random.Random(11)

    def br(p, d, L, w, dep):
        pts = [Vector(p)]
        dd = Vector(d).normalized()
        for i in range(4):
            dd = (dd + Vector((r.uniform(-.35, .35), r.uniform(-.05, .3), r.uniform(-.35, .35)))).normalized()
            pts.append(pts[-1] + dd * L / 4)
        a.tube(pts, lambda t: w * (1 - .55 * t), '#4a2c1c', 7, smooth=3)
        if dep:
            for i in (1, 2, 3, 4):
                if r.random() < .85:
                    a_ = r.random() * TAU
                    br(pts[i], (cos(a_), .75, sin(a_)), L * .62, w * .5, dep - 1)
        if dep < 2:
            for i in range(1, 5):
                for _ in range(2):
                    if r.random() < .62:
                        q = pts[i] + Vector((r.uniform(-.05, .05), r.uniform(-.04, .05), r.uniform(-.05, .05))); c = ['#ff6f96', '#ff9ab8', '#ffd3de'][r.randrange(3)]; s = r.uniform(.036, .055)
                        n = Vector((r.uniform(-1, 1), r.uniform(-.2, 1), r.uniform(0, 1.2))).normalized().to_track_quat('Z', 'Y')
                        for k in range(5):
                            t = k / 5 * TAU; a.ball(s * .55, q + n @ Vector((cos(t) * s * .7, sin(t) * s * .7, 0)), c, 6, 4, (1, 1, .5), n.to_euler())
                        a.ball(s * .35, q + n @ Vector((0, 0, s * .3)), GOLD2, 5, 4)
    br((0, .5, 0), (.12, 1, .05), 1.15, .055, 2); br((.03, .5, .03), (-.5, 1, .3), .9, .038, 1)
    for s in (-1, 1):
        a.box((.09, .13, .012), (s * .28, 1.25, .16), RED, .006, (0, .2, .1 * s), seg=1); a.text('福', .07, (s * .28, 1.25, .1685), GOLD2, .001, (0, .2, .1 * s))
    return a


def pot(a, r, c, h=.46):
    a.lathe(smooth_prof([(r * .82, h + .02), (r, h + .02), (r * 1.06, h - .02), (r * .98, h - .07), (r * 1.02, h * .6), (r * .85, h * .2), (r * .66, .03), (r * .74, 0)]), col=c, seg=32)
    a.cyl(r * .85, r * .85, .02, (0, h - .01, 0), '#4a3020', 24, 0); a.torus(r * 1.0, .012, (0, h - .075, 0), GOLD, 32, 6); a.torus(r * .74, .014, (0, .02, 0), GOLD, 28, 6)
    a.text('福' , r * .75, (0, h * .52, r * 1.0), GOLD2, .012, (.12, 0, 0))


def kumquat():
    a = Asset('kumquat')
    pot(a, .3, RED)
    a.cyl(.035, .05, .3, (0, .58, 0), '#6b3f24', 8, 0)
    r = random.Random(4)
    a.blob([((0, .95, 0), (.4, .33, .4)), ((.0, 1.3, 0), (.3, .3, .3)), ((0, 1.6, 0), (.18, .22, .18)), ((.2, 1.05, .15), .2), ((-.22, 1.1, .1), .2), ((0, 1.0, -.25), .2)], '#2f7a34', .04, 2, .5)
    for i in range(190):
        y = r.random(); R_ = (.43 - .3 * y ** 1.2); t = i * 2.39996
        p = Vector((sin(t) * R_, .7 + y * 1.1, cos(t) * R_)); n = Vector((p.x, .25, p.z)).normalized().to_track_quat('Z', 'Y')
        a.ball(.075, p, jit('#4a9a3e', .25), 6, 4, (.5, 1, .16), n.to_euler())
    for i in range(46):
        y = (i + .5) / 46; R_ = .475 - .31 * y ** 1.2; t = i * 2.39996 + 1
        a.ball(.043, (sin(t) * R_, .7 + y * 1.05, cos(t) * R_), jit('#ff9512', .06), 10, 7, (1, 1.12, 1))
    for i in range(7):
        t = i * 2.4 + .3; y = .15 + (i % 4) * .2; R_ = .5 - .3 * y
        p = (sin(t) * R_, .75 + y, cos(t) * R_); a.box((.075, .115, .012), p, '#e0182f', .005, (0, t, .1), seg=1); a.box((.03, .03, .016), p, GOLD2, .003, (0, t, .78), seg=1)
    return a


def shelf():  # 博古架
    a = Asset('shelf')
    H, W = 2.1, 1.5
    for s in (-1, 1):
        a.box((.06, H, .36), (s * W / 2, H / 2, 0), grain(WOOD2, 1), .012, seg=1)
    for y in (.06, H - .03):
        a.box((W + .12, .06, .4), (0, y, 0), grain(WOOD), .015, seg=1)
    a.box((W, .52, .34), (0, .35, 0), grain(WOOD2), .01)
    for s in (-1, 1):
        a.box((W / 2 - .05, .44, .03), (s * W / 4, .35, .175), grain(WOOD, 1), .015, seg=1); a.torus(.035, .008, (s * .08, .35, .2), GOLD, 14, 6, (pi / 2, 0, 0))
    B = lambda x, y, w, h: a.box((w, h, .32), (x, y, 0), grain(WOOD2), .006, seg=1)
    B(-.3, 1.05, .9, .03); B(.4, .95, .7, .03); B(.15, .8, .03, .33); B(.3, 1.3, .03, .7); B(.0, 1.55, 1.45, .03); B(-.3, 1.32, .03, .5); B(.5, 1.28, .45, .03); B(-.05, 1.8, .03, .5)
    vase(a, (-.52, 1.07, 0), .3, BLUE); vase(a, (.52, .97, 0), .24, JADE); vase(a, (.0, 1.07, 0), .36, RED)
    a.merge(ingot(.3), (.52, 1.35, 0)); a.merge(orange_pile(6), (-.4, 1.57, 0), s=.7); vase(a, (.45, 1.57, 0), .34, '#e8d9b8')
    for i in range(6):
        a.box((.045, .24 + (i % 3) * .02, .2), (-.52 + i * .053, .74 + (i % 3) * .01, 0), ['#8b1a1a', '#2c3e50', '#c9a24a', '#1f5a4a', '#5b285e', '#7a3e18'][i], .005, seg=1)
    gourd(a, (.5, .625, .02), .8)
    return a


def vase(a, p, h, c):
    a.lathe([(r * h, y * h) for r, y in smooth_prof([(.13, 1), (.15, .985), (.09, .86), (.1, .74), (.26, .52), (.27, .4), (.17, .12), (.15, .02), (.17, 0)])], p, lambda v: c if int((v.y - p[1]) / h * 9) % 4 else PORC, 24)
    a.torus(.135 * h, .012 * h * 2, (p[0], p[1] + h * .99, p[2]), GOLD, 18, 6)


def gourd(a, p, s=1):
    a.lathe([(r * s, y * s) for r, y in smooth_prof([(.004, .3), (.015, .26), (.05, .21), (.055, .17), (.03, .135), (.08, .09), (.085, .05), (.05, .005), (0, 0)])], p, '#d99a3a', 20); a.torus(.034 * s, .009 * s, (p[0], p[1] + .135 * s, p[2]), RED, 16, 6)


def bigvase():
    a = Asset('bigvase')
    vase(a, (0, 0, 0), 1.0, BLUE)
    r = random.Random(8)
    for i in range(7):  # 银柳
        t = i * 2.4; tip = Vector((sin(t) * .4, 1.85 + (i % 3) * .12, cos(t) * .35))
        pts = [Vector((0, .9, 0)), Vector((tip.x * .35, 1.3, tip.z * .35)), tip]
        a.tube(pts, .009, '#6b3f24', 5, smooth=4)
        for k in range(9):
            p = pts[1].lerp(tip, k / 8) + Vector((r.uniform(-.02, .02), 0, r.uniform(-.02, .02))); a.ball(.024, p, '#e0182f' if i % 2 else '#fff0e0', 7, 6, (1, 1.6, 1))
    return a


def lamp():  # 落地宫灯
    a = Asset('lamp')
    a.lathe([(.05, .1), (.1, .08), (.2, .04), (.21, 0)], col=grain(WOOD2), seg=20); a.cyl(.022, .026, 1.75, (0, .9, 0), grain(WOOD2, 1), 10, 0)
    a.tube([(0, 1.72, 0), (0, 1.84, .05), (0, 1.86, .2), (0, 1.8, .3)], .02, WOOD2, 8, smooth=5)
    L = palace_lamp(); a.merge(L, (0, 1.42, .3), s=.62)
    return a


def palace_lamp():
    a = Asset('palace_lamp')
    a.lathe([(.36, .3), (.4, .1), (.4, -.1), (.36, -.3)], col=lambda v: mixc('#ff6a3a', '#ffc46a', max(0, 1 - abs(v.y) / .32)), seg=6, mat='glow')
    for i in range(6):
        t = (i + .0) / 6 * TAU
        x, z = sin(t), cos(t)
        a.tube([(x * .37, .32, z * .37), (x * .415, .1, z * .415), (x * .415, -.1, z * .415), (x * .37, -.32, z * .37)], .02, WOOD2, 6)
        a.tube([(x * .4, .34, z * .4), (x * .52, .37, z * .52), (x * .57, .45, z * .57)], .017, GOLD, 6, smooth=3)
        for k in range(5):
            a.ball(.018, (x * .56, .40 - k * .045, z * .56), RED, 7, 5)
        a.cyl(.006, .02, .16, (x * .56, .12, z * .56), RED, 7, 0)
        t2 = (i + .5) / 6 * TAU; a.text('福', .2, (sin(t2) * .352, 0, cos(t2) * .352), RED, .003, (0, t2, 0))
    for y, r in ((.34, .43), (-.34, .41)):
        a.cyl(r, r, .06, (0, y, 0), grain(WOOD), 6, .012)
    a.lathe([(.05, .55), (.09, .5), (.2, .4), (.24, .36)], col=GOLD, seg=6); a.lathe([(.18, -.37), (.08, -.46), (.03, -.48)], col=GOLD, seg=6)
    for i in range(10):
        t = i / 10 * TAU; a.cyl(.006, .009, .3, (sin(t) * .035, -.62, cos(t) * .035), RED, 5, 0)
    a.torus(.04, .012, (0, .58, 0), GOLD, 12, 6, (pi / 2, 0, 0))
    return a


def screen():  # 福字屏风，四扇
    a = Asset('screen')
    for i in range(4):
        L = Asset('l')
        for s in (-1, 1):
            L.box((.05, 2.0, .05), (s * .27, 1.0, 0), grain(WOOD2, 1), .01, seg=1)
        for y in (.1, .55, 1.62, 1.97):
            L.box((.54, .05, .045), (0, y, 0), grain(WOOD2), .008, seg=1)
        L.box((.5, 1.02, .015), (0, 1.085, 0), '#c8102e' if i in (1, 2) else CREAM, .002, tess=.2); L.box((.5, .42, .02), (0, .325, 0), grain(WOOD, 1), .004, seg=1); lattice(L, .5, .3, (0, 1.795, 0), WOOD2, n=3, m=2, t=.018, d=.02, frame=.03)
        for z, ry in ((.012, 0), (-.012, pi)):
            L.text('迎春接福'[i], .36, (0, 1.12, z), GOLD2 if i in (1, 2) else RED, .003, (0, ry, 0)); L.torus(.215, .009, (0, 1.12, z), GOLD, 28, 5, (pi / 2, 0, 0))
        q = (-1) ** i * .32
        a.merge(L, ((i - 1.5) * .54, 0, 0), (0, q, 0))
    return a


def teatable():
    a = Asset('teatable')
    a.box((1.5, .06, .8), (0, .42, 0), grain(WOOD), .02, tess=.3)
    for x in (-1, 1):
        for z in (-1, 1):
            sq_leg(a, x * .66, z * .32, .4, .08)
    fret_apron(a, 1.2, .365, .34); fret_apron(a, 1.2, .365, .34, WOOD2, pi); a.box((1.3, .035, .6), (0, .12, 0), grain(WOOD2), .01, seg=1)
    a.merge(teaset(), (.32, .45, 0)); a.merge(orange_pile(6), (-.42, .45, 0), s=.95)
    return a


def teaset():
    a = Asset('teaset')
    a.box((.52, .035, .34), (0, .02, 0), grain('#4a2412'), .012)
    a.lathe(smooth_prof([(.03, .115), (.045, .11), (.085, .085), (.095, .05), (.075, .01), (.05, 0)]), (-.1, .04, 0), PORC, 24); a.lathe([(0, .035), (.015, .03), (.012, .02), (.045, .008), (.05, 0)], (-.1, .15, 0), PORC, 18)
    a.ball(.013, (-.1, .19, 0), RED, 8, 6); a.tube([(-.18, .08, 0), (-.23, .11, 0), (-.25, .155, 0)], lambda t: .019 * (1 - .5 * t), PORC, 8, smooth=3); a.tube([(-.02, .13, 0), (.04, .13, 0), (.045, .08, 0), (-.01, .065, 0)], .01, PORC, 6, smooth=4)
    a.torus(.093, .005, (-.1, .095, 0), RED, 24, 5)
    for x, z in ((.1, .09), (.1, -.09), (.2, 0)):
        a.merge(cup(), (x, .038, z), s=.8)
    return a


def cup():
    a = Asset('cup')
    a.lathe([(.055, .075), (.06, .078), (.056, .04), (.035, .008), (.036, 0), (.0, 0)], col=PORC, seg=18); a.cyl(.052, .052, .004, (0, .064, 0), '#a5662a', 16, 0); a.torus(.0565, .003, (0, .062, 0), RED, 18, 5)
    return a


def candybox():
    a = Asset('candybox')
    a.lathe([(.3, .1), (.32, .1), (.325, .085), (.32, .02), (.29, 0)], col=RED, seg=8); a.lathe([(.327, .10), (.333, .095), (.327, .085)], col=GOLD, seg=8)
    a.cyl(.3, .3, .02, (0, .075, 0), '#7a0f1a', 8, 0)
    r = random.Random(1)
    cs = ['#ffd36b', '#ff8fb1', '#fff6e8', '#7a4a22', '#e0182f', '#9ad07a', '#f5b700', '#c98a4a']
    a.cyl(.075, .075, .06, (0, .1, 0), GOLD, 16, .01)
    for i in range(8):
        t = (i + .5) / 8 * TAU; a.box((.012, .045, .2), (sin(i / 8 * TAU) * .185, .1, cos(i / 8 * TAU) * .185), GOLD, .003, (0, i / 8 * TAU, 0), seg=1)
        for k in range(7):
            q = r.uniform(-.24, .24); d = r.uniform(.12, .255); a.ball(.024, (sin(t + q) * d, .098 + r.random() * .02, cos(t + q) * d), jit(cs[i], .1), 8, 6, (1, .8, r.uniform(.7, 1.3)))
    for k in range(5):
        a.ball(.022, (sin(k * 1.3) * .035, .14, cos(k * 1.3) * .035), '#e0182f', 8, 6)
    return a


def fishtank():
    a = Asset('fishtank')
    a.box((1.15, .06, .5), (0, .66, 0), grain(WOOD), .015); a.box((1.05, .56, .42), (0, .35, 0), grain(WOOD2), .015, tess=.3); a.box((.9, .4, .02), (0, .36, .21), grain(WOOD, 1), .015, seg=1); a.text('年年有余', .17, (0, .36, .224), GOLD2, .004)
    a.box((1.05, .52, .4), (0, .955, -.0), lambda v: mixc('#0f5a78', '#5ec4d8', max(0, min(1, (v.y - .7) / .5))), .01, mat='vc', tess=.15)
    for s in (-1, 1):
        for z in (-1, 1):
            a.box((.03, .56, .03), (s * .525, .955, z * .2), GOLD, .005, seg=1)
    a.box((1.1, .05, .45), (0, 1.24, 0), grain(WOOD), .015); a.box((1.1, .03, .45), (0, .7, 0), GOLD, .008, seg=1)
    r = random.Random(3)
    for i in range(6):  # 浮雕金鱼
        x, y, d = -.4 + (i % 3) * .38 + r.uniform(-.05, .05), .85 + (i // 3) * .19 + r.uniform(-.03, .03), 1 if i % 2 else -1
        c = '#ff7a1a' if i % 3 else '#ffd9b0'
        a.ball(.05, (x, y, .205), c, 12, 8, (1.25, .85, .5)); a.ball(.045, (x - d * .085, y + .015, .205), '#ffb060', 8, 6, (1, .8, .25), (0, 0, d * .5)); a.ball(.04, (x - d * .08, y - .02, .205), '#ffb060', 8, 6, (1, .7, .25), (0, 0, -d * .6)); a.ball(.01, (x + d * .035, y + .012, .232), '#1a0a08', 6, 5)
    for i in range(12):
        x = -.47 + i * .085; a.tube([(x, .72, .202), (x + .02, .8, .205), (x - .015, .88 + (i % 3) * .05, .204)], lambda t: .014 * (1 - .7 * t), '#3f9a4a', 5, smooth=3)
    return a


def ingotpot():  # 聚宝盆
    a = Asset('ingotpot')
    a.box((.8, .1, .8), (0, .05, 0), grain(WOOD2), .02); a.lathe(smooth_prof([(.36, .62), (.4, .62), (.41, .58), (.35, .54), (.4, .4), (.37, .25), (.24, .14), (.27, .1)]), col='#8f1020', seg=36); a.torus(.385, .022, (0, .61, 0), GOLD, 36, 8); a.torus(.3, .014, (0, .185, 0), GOLD, 32, 6)
    a.text('宝', .24, (0, .38, .392), GOLD2, .012)
    for i, (x, y, z, q) in enumerate(((.0, .8, .0, .2), (-.18, .7, .1, .9), (.18, .7, .06, -.7), (0, .68, .2, .1), (0, .7, -.18, 1.4), (-.12, .72, -.12, 2))):
        a.merge(ingot(.42), (x, y, z), (0, q, 0))
    for i in range(16):
        t = i * 2.4; a.cyl(.05, .05, .012, (sin(t) * .3, .635 + (i % 3) * .012, cos(t) * .3), GOLD2, 14, .003, (r_(i), t, .2))
    return a


def r_(i):
    return sin(i * 7.1) * .4


def drum():
    a = Asset('drum')
    for s in (-1, 1):
        a.box((.08, .62, .08), (s * .4, .31, .28), RED, .015, (.0, 0, 0), seg=1); a.box((.08, .62, .08), (s * .4, .31, -.28), RED, .015, seg=1); a.box((.07, .07, .64), (s * .4, .3, 0), '#8b1a1a', .015, seg=1)
    a.box((.8, .07, .07), (0, .12, 0), '#8b1a1a', .015, seg=1)
    a.lathe(smooth_prof([(.36, .3), (.44, .22), (.47, 0), (.44, -.22), (.36, -.3)]), (0, .82, 0), '#c0182c', 36); a.cyl(.365, .365, .02, (0, 1.12, 0), '#f3d9a4', 32, .006)
    for y in (1.1, .54):
        for i in range(24):
            t = i / 24 * TAU; a.ball(.017, (sin(t) * (.385), y - (.0 if y > 1 else 0), cos(t) * .385), GOLD, 7, 5)
    a.torus(.2, .012, (0, 1.131, 0), RED, 28, 5, scale=(1, .3, 1)); a.text('福', .24, (0, 1.133, 0), RED, .003, (-pi / 2, 0, 0))
    for s in (-1, 1):
        a.cyl(.016, .013, .4, (s * .09, 1.155, .06), WOOD3, 8, .004, (pi / 2, s * .4, 0)); a.ball(.024, (s * .16, 1.155, .25), RED, 8, 6)
    return a


def rug(kind):
    a = Asset('rug_' + kind); a.opt = dict(ao=.2)
    if kind == 'round':
        def c(v):
            r, t = math.hypot(v.x, v.z), math.atan2(v.x, v.z)
            if r > 2.28: return GOLD
            if r > 2.12: return '#7a0f1a'
            if r > 2.04: return GOLD
            if r > 1.62: return GOLD if sin(t * 24) * sin((r - 1.62) * 15) > .35 else '#b3121f'
            if r > 1.55: return GOLD
            if r > .75: return '#d9a02a' if abs(sin(t * 4)) ** 3 * .62 + .8 > r and r > .85 else '#a30f1c'
            return GOLD2 if r > .66 else '#c8102e'
        a.grid(lambda u, v: (sin(u * TAU) * v * 2.35, .022, cos(u * TAU) * v * 2.35), 144, 48, c, closeu=True); a.lathe([(2.35, .014), (2.37, .01), (2.36, 0)], col=GOLD, seg=72)
        a.text('福', 1.0, (0, .021, 0), GOLD2, .003, (-pi / 2, 0, 0))
    else:
        def c(v):
            dx, dz = 1.4 - abs(v.x), .9 - abs(v.z); d = min(dx, dz)
            if d < .05: return GOLD
            if d < .2: return GOLD if int((v.x if dz < dx else v.z) * 10 + 50) % 2 else '#1f4a5a'
            if d < .24: return GOLD
            k = math.hypot(v.x * .8, v.z)
            return GOLD2 if .36 < k < .42 else ('#2c6e7a' if k < .36 else '#1f5a6a')
        a.grid(lambda u, v: ((u - .5) * 2.8, .02, (v - .5) * 1.8), 84, 54, c); a.box((2.82, .016, 1.82), (0, .009, 0), GOLD, .004, seg=1); a.text('春', .5, (0, .019, 0), GOLD2, .003, (-pi / 2, 0, 0))
    return a


# ================= 年菜（盘子原点在桌面） =================
def plate(a, r=.2, sx=1.0, c=PORC, rim=BLUE):
    a.lathe([(.0, .012), (r * .62, .012), (r * .78, .022), (r, .042), (r * 1.02, .04), (r * .8, .008), (r * .55, 0), (0, 0)], col=c, seg=32, scale=(sx, 1, 1)); a.torus(r * .985, .005, (0, .042, 0), rim, 32, 5, scale=(sx, 1, 1))


def dish(kind):
    a = Asset('dish_' + kind); a.opt = dict(dist=.12)
    r = random.Random(kind)
    if kind == 'yusheng':  # 捞生：七彩丝 + 鱼片
        plate(a, .25, rim=RED)
        cols = ['#ff8a1a', '#f5f0e0', '#5aa83a', '#ff6f8a', '#ffd34a', '#9a4ab0', '#ffb46a', '#e8f0c0']
        for i in range(8):
            t = i / 8 * TAU
            for k in range(15):
                q, d = t + r.uniform(-.3, .3), r.uniform(.07, .18); p = Vector((sin(q) * d, .035 + r.random() * .04, cos(q) * d)); w = Vector((r.uniform(-1, 1), r.uniform(-.2, .5), r.uniform(-1, 1))).normalized() * .035
                a.tube([p - w, p + Vector((0, .012, 0)), p + w], .0055, jit(cols[i], .08), 4)
        for i in range(7):
            t = i / 7 * TAU; a.ball(.03, (sin(t) * .04, .085, cos(t) * .04), '#ff9a7a', 9, 6, (1.4, .25, .8), (.3, t, 0))
        a.ball(.018, (0, .105, 0), '#5aa83a', 7, 5)
    if kind == 'fish':  # 清蒸鱼
        plate(a, .19, 1.5)
        a.blob([((.02, .055, 0), (.15, .035, .062)), ((.15, .055, .0), (.07, .036, .055)), ((-.13, .052, 0), (.08, .022, .03)), ((-.22, .055, .03), (.045, .012, .03), (0, .6, 0)), ((-.22, .055, -.03), (.045, .012, .03), (0, -.6, 0)), ((0, .06, -.07), (.08, .01, .025))], lambda v: mixc('#e8dccb', '#c98f6a', max(0, min(1, (v.y - .05) * 22))), .009, 3, .6)
        for i in range(4):
            a.box((.01, .008, .075), (-.06 + i * .05, .089, 0), '#fff6e8', .002, (0, .3, 0), seg=1)
        a.ball(.012, (.175, .078, .03), '#ffffff', 8, 6); a.ball(.007, (.178, .084, .036), '#111111', 6, 5)
        for i in range(26):
            p = Vector((r.uniform(-.14, .12), .094, r.uniform(-.035, .035))); w = Vector((r.uniform(-1, 1), 0, r.uniform(-1, 1))).normalized() * .03; a.tube([p - w, p + Vector((0, .01, 0)), p + w], .004, ['#5aa83a', '#e0382a', '#f6e8b0'][i % 3], 4)
    if kind == 'chicken':  # 白切鸡
        plate(a, .21, 1.15)
        for i in range(9):
            for s in (-1, 1):
                a.box((.034, .05, .085), (-.13 + i * .033, .055 + .012 * sin(i / 8 * pi), s * .045), lambda v: mixc('#f7ead0', '#f0b840', max(0, min(1, (v.y - .055) * 40))), .014, (0, .1 * s, .25), seg=2)
        a.blob([((.17, .06, 0), (.035, .035, .03)), ((.205, .075, 0), (.024, .024, .022))], '#f0b840', .008, 3, .5); a.ball(.016, (.2, .1, 0), '#e0182f', 8, 6, (1, 1, .4)); a.lathe([(0, .02), (.007, 0)], (.235, .072, 0), '#e8902a', 6, (0, 0, -1.6))
        for i in range(10):
            t = i / 10 * TAU; a.ball(.02, (sin(t) * .2, .045, cos(t) * .165), '#4d9a3a', 7, 5, (1.2, .4, .9))
    if kind == 'pencai':  # 盆菜
        a.lathe(smooth_prof([(.235, .13), (.25, .13), (.245, .1), (.22, .03), (.17, 0)]), col='#3a2a24', seg=32); a.cyl(.232, .232, .01, (0, .1, 0), '#8a4a1c', 28, 0); a.torus(.245, .008, (0, .13, 0), GOLD, 32, 6)
        for i in range(8):  # 大虾
            t = i / 8 * TAU; c = Vector((sin(t) * .17, .125, cos(t) * .17)); a.tube([c + Vector((sin(t + q) * .035, .012 * sin(q), cos(t + q) * .035)) for q in (0, .7, 1.4, 2.1, 2.8)], lambda k: .017 * (1 - .55 * k), '#ff7a3a', 7, smooth=2)
        for i in range(6):
            t = i / 6 * TAU + .3; a.ball(.036, (sin(t) * .09, .125, cos(t) * .09), ['#5a3018', '#f6e3b0', '#6fb04a'][i % 3], 12, 7, (1, .55, 1))
        a.ball(.05, (0, .135, 0), '#c98f4e', 16, 9, (1.2, .5, .9)); a.ball(.03, (0, .155, 0), '#f0d9a0', 12, 7, (1.1, .5, .8))
        for s in (-1, 1): a.torus(.035, .01, (s * .26, .1, 0), '#3a2a24', 12, 6)
    if kind == 'dumpling':
        plate(a, .22)
        for i in range(11):
            t = i / 7 * TAU if i < 7 else (i - 7) / 4 * TAU + .4; d = .13 if i < 7 else .05; y = .045 if i < 7 else .062
            m = Asset('d'); m.lathe(smooth_prof([(.0, .022), (.026, .018), (.034, 0), (.03, -.014), (0, -.018)]), col='#fbf0da', seg=16, scale=(1.45, 1, .85))
            for k in range(7):
                m.ball(.0095, (-.036 + k * .012, .023 - abs(k - 3) * .0035, 0), '#fff8ea', 6, 5, (.8, 1.2, 1))
            a.merge(m, (sin(t) * d, y, cos(t) * d), (0, t, 0))
    if kind == 'niangao':
        plate(a, .2, rim=RED)
        for i in range(8):
            t = i / 8 * TAU; a.box((.075, .035, .11), (sin(t) * .1, .045, cos(t) * .1), lambda v: mixc('#8a4a1a', '#d08a3a', max(0, min(1, (v.y - .02) * 24))), .01, (0, t, 0))
        a.cyl(.065, .065, .04, (0, .085, 0), '#c47a2e', 20, .012); a.ball(.022, (0, .11, 0), '#c8102e', 10, 7, (1, .7, 1))
        for i in range(20):
            a.ball(.004, (r.uniform(-.13, .13), .066, r.uniform(-.13, .13)), '#fff3d6', 5, 4)
    if kind == 'prawn':  # 笑口常开大虾
        plate(a, .22)
        for i in range(9):
            t = i / 9 * TAU; c = Vector((sin(t) * .12, .045, cos(t) * .12))
            pts = [c + Vector((sin(t + q) * .055, .02 * sin(q) + .005, cos(t + q) * .055)) for q in (0, .6, 1.2, 1.8, 2.4, 3.0)]
            a.tube(pts, lambda k: .024 * (1 - .6 * k), lambda v: '#ff6a2a' if int(v.length * 220) % 2 else '#ff9a5a', 8, smooth=3)
            for s in (-1, 1): a.ball(.014, pts[-1] + Vector((s * .012, 0, 0)), '#e0482a', 6, 4, (.8, .3, 1.4), (0, t + s * .5, 0))
            a.ball(.005, pts[0] + Vector((0, .018, 0)), '#111111', 5, 4)
        for i in range(8): a.ball(.016, (r.uniform(-.05, .05), .035, r.uniform(-.05, .05)), '#5aa83a', 7, 5, (1.2, .4, .8))
    if kind == 'babao':  # 八宝饭
        plate(a, .21, rim=RED)
        a.lathe(smooth_prof([(0, .135), (.06, .13), (.11, .1), (.14, .05), (.145, .014)]), col='#f7ead6', seg=32, warp=lambda v: v * (1 + .012 * sin(v.x * 260) * sin(v.z * 260)))
        for ring, (n, y, d, cs) in enumerate(((10, .055, .143, ('#8f1020', '#ffcf4a')), (7, .1, .112, ('#4d9a3a', '#c8102e')), (4, .125, .06, ('#ff9a1a', '#5a3018')))):
            for i in range(n):
                t = i / n * TAU + ring; a.ball(.016, (sin(t) * d, y, cos(t) * d), cs[i % 2], 8, 6, (1, .8, 1))
        a.ball(.02, (0, .14, 0), '#c8102e', 9, 7)
    return a


# ================= 神像：高约 0.75，坐在莲花 / 官椅座上 =================
def god(name, robe, trim, skin='#f6d2ae', hat='crown', beard_=None, item=None, halo=GOLD, female=False):
    a = Asset('god_' + name); a.opt = dict(dist=.16, ao=.6)
    a.lathe([(.2, .1), (.235, .09), (.235, .07), (.205, .055), (.205, .035), (.245, .02), (.245, 0)], col=GOLD, seg=8); a.torus(.21, .008, (0, .045, 0), RED, 32, 5)
    for i in range(14):  # 莲瓣
        t = i / 14 * TAU
        for k, (d, y, s) in enumerate(((.205, .095, .055), (.185, .125, .05))):
            q = t + k * .22; a.ball(s, (sin(q) * d, y, cos(q) * d), '#ffb3c4' if female else GOLD2, 8, 6, (.62, .95, .32), (.35, q, 0))
    # 坐姿袍身
    a.blob([((0, .2, .0), (.19, .1, .15)), ((-.1, .21, .1), (.09, .075, .1)), ((.1, .21, .1), (.09, .075, .1)), ((0, .33, -.01), (.13, .14, .1)), ((0, .43, -.01), (.145, .075, .085)),
            ((-.155, .36, .03), (.055, .09, .06), (0, 0, -.35)), ((.155, .36, .03), (.055, .09, .06), (0, 0, .35)), ((-.13, .29, .1), (.06, .05, .08)), ((.13, .29, .1), (.06, .05, .08))],
           lambda v: trim if v.y < .145 or abs(v.x) < .022 and v.z > .06 and v.y > .2 or abs(v.y - .275) < .014 and abs(v.x) < .12 else robe, .011, 4, .55)
    a.torus(.135, .017, (0, .275, .0), trim, 28, 6, scale=(1, 1, .82))
    for s in (-1, 1):
        a.ball(.024, (s * .06, .15, .185), '#2a1410', 10, 7, (1, .7, 1.4)); a.ball(.03, (s * .075, .3, .17), skin, 10, 8)
        a.torus(.042, .012, (s * .105, .3, .155), trim, 14, 6, (pi / 2, s * .5, 0))
    a.torus(.062, .016, (0, .495, 0), trim, 20, 6, scale=(1, 1, .9))
    # 头
    H = Vector((0, .585, .01))
    a.ball(.1, H, lambda v: (*[c * k for c, k in zip(lin(skin), (1, .8, .8))],) if v.z > .05 and .035 < abs(v.x) < .07 and -.045 < v.y - H.y < -.015 else skin, 28, 20, (.96, 1.04, .95))
    for s in (-1, 1):
        a.tube([H + Vector((s * (.034 + .02 * cos(t)), .004 - .008 * sin(t), .0935)) for t in [pi * i / 6 for i in range(7)]], .0042, '#1a0d0a', 5)
        a.tube([H + Vector((s * (.018 + .042 * t), .028 + .01 * sin(pi * t), .092 - .01 * t)) for t in [i / 5 for i in range(6)]], .0035, '#1a0d0a', 5); a.ball(.022, H + Vector((s * .096, -.012, 0)), skin, 8, 6, (.5, 1.5, .8))
    a.ball(.011, H + Vector((0, -.012, .096)), skin, 8, 6); a.ball(.012, H + Vector((0, -.04, .09)), '#b3283a', 8, 5, (1.3, .5, .5))
    if beard_:
        for i in range(-2, 3):
            L = {'long': .2, 'short': .1}[beard_[0]]
            a.tube([H + Vector((i * .02, -.062 + abs(i) * .008, .08)), H + Vector((i * .022, -.1 - L * .3, .105)), H + Vector((i * .012, -.07 - L + abs(i) * .02, .1))], lambda t: .016 * (1 - .85 * t), beard_[1], 6, smooth=3)
        for s in (-1, 1): a.tube([H + Vector((0, -.03, .097)), H + Vector((s * .035, -.04, .1)), H + Vector((s * .05, -.09, .1))], lambda t: .008 * (1 - .8 * t), beard_[1], 5, smooth=3)
    hair_c = '#1c1210' if not (beard_ and beard_[1] == '#f4f0e8') else '#f4f0e8'
    a.ball(.106, H + Vector((0, .012, -.014)), hair_c, 24, 16, (1, 1.02, .96))
    if hat in ('official', 'official_green'):  # 官帽
        c = '#8f1020' if hat == 'official' else '#1f6a4a'
        a.lathe(smooth_prof([(0, .105), (.05, .1), (.075, .07), (.085, .03), (.108, .02), (.11, -.012), (.1, -.015)]), H + Vector((0, .06, -.005)), c, 28); a.torus(.109, .008, H + Vector((0, .052, -.005)), GOLD, 28, 6); a.ball(.017, H + Vector((0, .1, .092)), JADE, 10, 7)
        for s in (-1, 1):
            a.tube([H + Vector((s * .09, .07, -.03)), H + Vector((s * .16, .095, -.03)), H + Vector((s * .22, .08, -.03))], lambda t: .011 + .012 * sin(pi * t), c, 8, flat=.4, up=lambda p: (0, 0, 1), smooth=3); a.ball(.011, H + Vector((s * .225, .078, -.03)), GOLD2, 7, 5)
    if hat == 'mian':  # 妈祖冕旒
        a.lathe([(.098, .07), (.105, .06), (.112, 0), (.1, -.01)], H + Vector((0, .055, -.005)), GOLD, 28); a.box((.2, .014, .27), H + Vector((0, .135, .0)), RED, .004, (.06, 0, 0)); a.box((.215, .008, .285), H + Vector((0, .127, .0)), GOLD, .003, (.06, 0, 0))
        for z in (.135, -.135):
            for i in range(7):
                for k in range(4 if z > 0 else 5):
                    a.ball(.0068, H + Vector((-.084 + i * .028, .108 - k * .0165, z)), [RED, GOLD2, JADE][(i + k) % 3], 6, 4)
        for i in range(5):
            t = (i - 2) * .5; a.ball(.014, H + Vector((sin(t) * .108, .09, cos(t) * .104)), [JADE, RED][i % 2], 8, 6)
    if hat == 'veil':  # 观音白纱
        a.grid(lambda u, v: H + Vector((sin((u - .5) * 4.3 + pi) * (.0 + .118 * sin(min(1, v * 2.2) * pi / 2) + max(0, v - .45) * .1), .135 - (1 - cos(min(1, v * 2.2) * pi / 2)) * .1 - max(0, v - .45) * .6, cos((u - .5) * 4.3 + pi) * (.0 + .115 * sin(min(1, v * 2.2) * pi / 2) + max(0, v - .45) * .06) - .005)), 32, 18, '#fbf7ee')
        a.ball(.045, H + Vector((0, .12, 0)), '#1c1210', 14, 10); a.lathe([(0, .055), (.018, .03), (.024, 0)], H + Vector((0, .075, .095)), GOLD, 10, (-.2, 0, 0), (1, 1, .5)); a.ball(.009, H + Vector((0, .088, .104)), RED, 7, 5)
    if hat == 'scarfhat':  # 土地公员外帽
        a.lathe(smooth_prof([(0, .085), (.06, .08), (.09, .05), (.1, .0), (.108, -.02)]), H + Vector((0, .06, -.008)), '#c98a1a', 24); a.torus(.107, .012, H + Vector((0, .045, -.008)), RED, 24, 6); a.box((.05, .05, .012), H + Vector((0, .085, .095)), JADE, .01, (-.2, 0, .78))
        for s in (-1, 1): a.box((.035, .16, .01), H + Vector((s * .1, -.02, -.055)), '#c98a1a', .004, (0, s * .8, s * .12), seg=1)
    if hat == 'guan':  # 关公绿巾
        a.lathe(smooth_prof([(0, .13), (.05, .125), (.085, .09), (.1, .03), (.11, -.01)]), H + Vector((0, .055, -.012)), '#1f6a4a', 26); a.torus(.108, .012, H + Vector((0, .05, -.01)), GOLD, 26, 6); a.ball(.024, H + Vector((0, .15, .06)), '#e0182f', 12, 8); a.grid(lambda u, v: H + Vector(((u - .5) * (.17 + v * .08), .09 - v * .26, -.1 - v * .02)), 6, 8, '#1f6a4a')
    # 背光
    if halo:
        a.torus(.17, .011, H + Vector((0, .02, -.085)), halo, 36, 6, (pi / 2, 0, 0))
        for i in range(18):
            t = i / 18 * TAU; a.lathe([(0, .05), (.011, .0), (0, -.005)], H + Vector((sin(t) * .18, .02 + cos(t) * .18, -.085)), GOLD2, 6, (0, 0, -t))
    if item == 'ingot':
        a.merge(ingot(.2), (0, .325, .2))
    if item == 'ruyi':
        a.tube([(-.1, .29, .2), (0, .315, .215), (.1, .36, .2), (.13, .42, .18)], .012, JADE, 8, smooth=4); a.ball(.034, (.135, .435, .18), JADE, 12, 8, (1.2, .7, .6)); a.ball(.014, (.135, .437, .2), RED, 8, 6)
    if item == 'vase':
        a.lathe([(r * .17, y * .17) for r, y in smooth_prof([(.1, 1), (.07, .85), (.2, .5), (.12, .05), (.14, 0)])], (.075, .3, .185), '#ffffff', 16)
        for i in range(3): a.tube([(.075, .46, .185), (.085 + i * .02, .53, .19), (.1 + i * .035, .52 - i * .01, .2)], .004, '#3f9a4a', 5, smooth=3)
    if item == 'blade':
        a.cyl(.01, .01, .72, (.235, .42, .09), '#8b1a1a', 8, .002); a.box((.012, .2, .075), (.235, .83, .11), '#d9dfe8', .005, (.15, 0, 0)); a.ball(.024, (.235, .73, .09), GOLD, 10, 7); a.ball(.02, (.235, .7, .11), RED, 8, 6, (.8, 1.6, .8)); a.ball(.03, (.225, .42, .09), skin, 10, 8)
    if item == 'staff':
        a.tube([(.21, .1, .12), (.215, .45, .12), (.21, .72, .1), (.17, .77, .1), (.15, .72, .11)], .012, '#7a4a22', 8, smooth=4); a.ball(.03, (.21, .4, .12), skin, 10, 8); gourd(a, (.235, .6, .12), .35); a.merge(ingot(.16), (-.075, .33, .2))
    if item == 'tablet':
        a.box((.045, .2, .012), (0, .39, .2), '#f4efe0', .006, (-.12, 0, 0))
    return a


def gods():
    return [god('caishen', '#c8102e', GOLD, hat='official', beard_=('short', '#1c1210'), item='ingot'),
            god('mazu', '#d98a1a', RED, hat='mian', item='tablet', female=True),
            god('guanyin', '#fbf7ee', '#cfe0ea', skin='#fbe3cd', hat='veil', item='vase', female=True),
            god('guangong', '#1f6a4a', GOLD, skin='#b8402a', hat='guan', beard_=('long', '#1c1210'), item='blade'),
            god('tudigong', '#e0a020', '#8f1020', hat='scarfhat', beard_=('long', '#f4f0e8'), item='staff'),
            god('zaojun', '#2f4a8a', GOLD, hat='official_green', beard_=('short', '#1c1210'), item='tablet')]


# ================= 醒狮（头的原点 = 脖子；身体朝 +Z） =================
def lion():
    h = Asset('lion_head'); h.opt = dict(ground=False, dist=.3)
    fur = '#fffaf0'
    h.lathe(smooth_prof([(0, .52), (.2, .5), (.4, .38), (.52, .15), (.53, -.05), (.46, -.22), (.38, -.26)]), (0, .02, -.02), WHITE, 40, scale=(1.02, 1, .92), mat='main')
    # 嘴：上唇 + 下巴
    h.lathe(smooth_prof([(0, .1), (.24, .09), (.36, .03), (.38, -.05), (.34, -.08), (0, -.05)]), (0, -.1, .3), GOLD, 32, scale=(1.05, 1, .85)); h.box((.6, .05, .4), (0, -.2, .32), '#5a0a14', .02)
    h.lathe(smooth_prof([(0, .03), (.3, .05), (.33, 0), (.26, -.08), (0, -.1)]), (0, -.33, .26), WHITE, 28, scale=(1, 1, .85), mat='main'); h.ball(.16, (0, -.27, .38), '#ff7a8a', 14, 8, (1, .25, 1))
    for i in range(-4, 5):
        q = i * .24; h.ball(.045, (sin(q) * .375, -.185, .3 + cos(q) * .3), '#ffffff', 8, 6, (.8, 1.1, .8))
    for ring, (R_, y, z0, n, s) in enumerate(((.40, -.36, .24, 13, .075), (.41, -.05, .28, 13, .06))):
        for i in range(n):
            q = -1.55 + 3.1 * i / (n - 1); h.ball(s, (sin(q) * R_, y - .02 * (i % 2), z0 + cos(q) * R_ * .82), fur, 9, 7)
    for i in range(11):  # 胡子
        q = -1 + 2 * i / 10; p = Vector((sin(q) * .3, -.42, .24 + cos(q) * .27)); h.tube([p, p + Vector((0, -.1, .02)), p + Vector((0, -.22 + abs(q) * .06, -.01))], lambda t: .035 * (1 - .8 * t), fur, 6, smooth=3)
    h.ball(.075, (0, .045, .57), RED, 14, 10, (1.2, .8, .9)); h.ball(.03, (0, .075, .62), GOLD2, 8, 6)
    for s in (-1, 1):
        e = Vector((s * .23, .2, .44))
        h.ball(.15, e, '#ffffff', 22, 16); h.ball(.085, e + Vector((s * .01, .0, .095)), '#1f7a5a', 16, 10, (1, 1, .6)); h.ball(.055, e + Vector((s * .01, .0, .128)), '#111111', 14, 10, (1, 1, .6)); h.ball(.02, e + Vector((s * .01 + .025, .03, .155)), '#ffffff', 8, 6, mat='glow')
        h.torus(.155, .03, e, GOLD, 24, 8, (1.35, s * .2, 0))
        for i in range(8):  # 毛眉
            t = -.2 + i * .42; h.ball(.05, e + Vector((cos(t) * .185 * (1 if s > 0 else -1), sin(t) * .175 + .03, .02)), fur, 8, 6)
        h.lathe(smooth_prof([(.01, .3), (.08, .22), (.12, .06), (.08, -.06)]), (s * .5, .33, -.08), WHITE, 18, (0, 0, -s * .85), (1, 1, .45), 'main'); h.lathe(smooth_prof([(.01, .22), (.05, .16), (.07, .05), (.04, -.03)]), (s * .515, .34, -.05), '#ffb3c4', 14, (0, 0, -s * .85), (1, 1, .4))
        for i in range(6): h.ball(.045, (s * (.56 + i * .035), .35 + i * .035, -.09), fur, 8, 6)
        h.torus(.085, .02, (s * .42, -.02, .36), GOLD, 20, 7, (pi / 2, s * .9, 0)); h.ball(.045, (s * .43, -.02, .37), JADE, 10, 7)
        for k in range(2): h.ball(.05, (s * (.14 + k * .16), .43 - k * .05, .2 - k * .05), [GOLD, JADE][k], 10, 7, (1, .6, 1))
    h.tube([(0, .46, .1), (0, .62, .14), (0, .78, .08)], lambda t: .075 * (1 - .8 * t), GOLD2, 12, smooth=5); h.ball(.05, (0, .8, .07), RED, 10, 8)
    h.cyl(.085, .085, .03, (0, .36, .4), '#dff3f7', 24, .006, (1.1, 0, 0)); h.torus(.09, .016, (0, .36, .4), GOLD, 24, 6, (1.1, 0, 0))
    for i in range(22):  # 颈毛
        q = .9 + i / 21 * (TAU - 1.8); h.ball(.075, (sin(q) * .5, -.12 + cos(q * 2) * .02, cos(q) * .46 - .04), fur, 8, 6)
    # 身体：披布 + 流苏
    b = Asset('lion_body'); b.opt = dict(dist=.35)

    def cloth(u, v):
        t = (u - .5) * 2; z = .18 - v * 1.85
        w = .48 * (1 - .22 * v ** 3); hh = .98 + .06 * sin(v * 9) - .16 * v ** 2
        a_ = t * 1.95
        x = sin(max(-pi / 2, min(pi / 2, a_))) * w; y = hh - (1 - cos(max(-pi / 2, min(pi / 2, a_)))) * .34 - max(0, abs(a_) - pi / 2) * .55
        return (x * (1 + .02 * sin(v * 40)), y, z)
    b.grid(cloth, 30, 40, lambda v: (.86, .86, .86) if int((v.z + 3) * 8) % 2 else WHITE, 'main')
    b.grid(lambda u, v: Vector(cloth(1 - u, v)) * .985 + Vector((0, .01, 0)), 24, 20, '#5a0a14')
    for k in range(6):  # 一圈圈金边和毛
        v = .07 + k * .17
        b.tube([Vector(cloth(u / 24, v)) * 1.005 for u in range(25)], .02, GOLD, 6)
        for u in range(15):
            b.ball(.052, Vector(cloth(u / 14, v + .055)) * 1.01, fur if k % 2 == 0 else GOLD2, 8, 6)
    for s in (0, 1):
        for i in range(26):
            p = Vector(cloth(s, i / 25)); b.cyl(.012, .02, .11, p + Vector((0, -.05, 0)), GOLD if i % 2 else RED, 6, 0)
        for i in range(5):
            p = Vector(cloth(.18 if s else .82, .16 + i * .17)); b.ball(.055, p, JADE, 10, 6, (.5, 1, 1)); b.torus(.06, .013, p, GOLD, 16, 6, (0, 0, pi / 2))
    b.tube([(0, .8, -1.62), (0, .95, -1.78), (0, 1.12, -1.86)], lambda t: .07 * (1 - .3 * t), WHITE, 10, 'main', smooth=4)
    for i in range(14):
        q = i * 2.4; b.ball(.07, (sin(q) * .07, 1.14 + (i % 4) * .035, -1.87 + cos(q) * .07), fur, 8, 6)
    # 腿：原点在胯
    l = Asset('lion_leg'); l.opt = dict(ground=False, dist=.2)
    l.lathe(smooth_prof([(.08, .04), (.13, 0), (.14, -.12), (.125, -.24), (.10, -.33), (.07, -.35)]), col=WHITE, seg=20, mat='main')
    for y, r_c in ((-.08, fur), (-.2, GOLD2), (-.31, fur)):
        for i in range(11):
            t = i / 11 * TAU; l.ball(.036, (sin(t) * .13, y, cos(t) * .13), r_c, 7, 5)
    l.blob([((0, -.4, .02), (.1, .06, .1)), ((0, -.41, .09), (.1, .05, .08))], GOLD, .018, 4, .4)
    for i in range(-1, 2): l.ball(.024, (i * .05, -.415, .165), '#ffffff', 7, 5)
    return [h, b, l]


def lettuce():  # 采青的生菜 + 红包
    a = Asset('lettuce')
    r = random.Random(6)
    for i in range(16):
        t = i * 2.4; d = .03 + i * .006; a.ball(.085, (sin(t) * d, .1 + i * .001, cos(t) * d), jit('#7cc04a', .2), 9, 6, (.9, 1.25, .25), (.5 + i * .02, t, 0))
    a.box((.09, .14, .012), (0, .02, .12), RED, .005, seg=1); a.box((.03, .03, .015), (0, .02, .12), GOLD2, .003, (0, 0, .78), seg=1); a.tube([(0, .1, .1), (0, .3, 0)], .006, RED, 5)
    return a


def all_home():
    out = [room_shell(), room_beams(), table(), stool(), armchair(), sofa(), tv(), altar(), mahjong(), stove(), plum(), kumquat(), shelf(), bigvase(), lamp(), palace_lamp(), screen(),
           teatable(), teaset(), cup(), candybox(), fishtank(), ingotpot(), drum(), rug('round'), rug('rect'), lettuce()]
    out += [dish(k) for k in ('yusheng', 'fish', 'chicken', 'pencai', 'dumpling', 'niangao', 'prawn', 'babao')]
    out += gods() + lion()
    i = ingot(1); i.name = 'ingot'; out.append(i)
    return out
