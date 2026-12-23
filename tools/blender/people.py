"""人物零件。原点就是关节：腿在胯、手在肩膀、头在脖子，和 index.html 里 buildChibi 的骨架一致。"""
from kit import *

GOLD, GOLD2, INK, RED = '#e8b33b', '#ffd36b', '#2b1d16', '#c8102e'
R = .4  # 头半径


def head_shape(v):
    """Q 版脸：脸颊鼓、下巴收、后脑圆"""
    x, y, z = v
    cheek = math.exp(-((y + .1) / .16) ** 2)
    k = 1 + .07 * cheek
    if y < -.12:
        k *= 1 - .22 * ((-.12 - y) / .28) ** 1.6
    nose = math.exp(-((x / .035) ** 2 + ((y + .045) / .03) ** 2)) * .022 if z > 0 else 0
    return (x * k, y * .97, z * (.97 if z > 0 else 1.0) + nose)


def head_asset():
    a = Asset('head')

    def skin(v):
        if v.z > 0:  # 腮红
            b = max(math.exp(-(((abs(v.x) - .235) / .075) ** 2 + ((v.y + .1) / .05) ** 2)), 0)
            n = math.exp(-((v.x / .03) ** 2 + ((v.y + .05) / .025) ** 2)) * .3
            b = min(1, b * .9 + n)
            return (1, 1 - .5 * b, 1 - .45 * b)
        return WHITE
    a.ball(R, col=skin, seg=56, rings=40, warp=head_shape, mat='skin')
    for s in (-1, 1):
        a.ball(.075, (s * .405, -.03, -.01), lambda v: (1, .86, .84) if v.z > .015 else WHITE, 14, 10, (.55, 1.15, .8), (0, 0, s * -.12), 'skin')
    a.cyl(.12, .13, .16, (0, -.4, -.01), WHITE, 16, 0, mat='skin')
    return a


HEAD = None


def on_face(x, y, out=0):
    """脸上 (x,y) 处的表面点"""
    global HEAD
    if HEAD is None:
        HEAD = head_asset().bvh()
    p, n, _, _ = HEAD.ray_cast(Vector((x, y, 1)), Vector((0, 0, -1)))
    return p + n * out


def on_sphere(az, th, r):
    """az=0 朝正面，th=从头顶往下的角度"""
    return Vector((sin(az) * sin(th) * r, cos(th) * r, cos(az) * sin(th) * r))


def eyes(kind):
    a = Asset('eyes_' + kind)
    for s in (-1, 1):
        if kind == 'happy':
            pts = [on_face(s * .145 + .068 * cos(t), -.005 + .055 * sin(t), .004) for t in [pi * i / 12 for i in range(13)]]
            a.tube(pts, lambda t: .0165 * (.45 + .55 * sin(pi * t)), INK, 8)
        else:
            big = kind == 'big'
            rx, ry = (.06, .078) if big else (.043, .058)
            p = on_face(s * .145, .015)
            tilt = (-.04, s * .36, 0)
            if big:
                a.ball(1, p - Vector((0, 0, .008)), '#ffffff', 20, 12, (rx * 1.18, ry * 1.12, .02), tilt)
            a.ball(1, p + Vector((0, -.002, 0)), lambda v: mixc('#120a08', '#7a4a2a', max(0, min(1, (-v.y / ry - .1) * .9))), 20, 14, (rx, ry, .022), tilt)
            for dx, dy, r in ((.016, .024, .36), (-.018, -.026, .17)):
                a.ball(1, p + Vector((dx, dy * (1.2 if big else 1), .0215)), '#ffffff', 10, 8, (rx * r, ry * r, .006), tilt, 'glow')
            if big:  # 眼线 + 睫毛
                pts = [on_face(s * .145 + .072 * cos(t), .02 + .078 * sin(t), .012) for t in [pi * (.08 + .84 * i / 10) for i in range(11)]]
                a.tube(pts, .010, INK, 6)
                e = on_face(s * .212, .055, .01)
                a.tube([e, e + Vector((s * .03, .026, -.006))], lambda t: .010 * (1 - .8 * t), INK, 6)
        b = .125 if kind == 'big' else .11
        pts = [on_face(s * (.095 + .1 * t), b + .02 * sin(pi * min(1, t * .9 + .12)) - .012 * t, .004) for t in [i / 7 for i in range(8)]]
        a.tube(pts, lambda t: .013 * (.5 + .5 * sin(pi * min(1, t + .15))), '#4a2f22', 6, flat=.7)
    return a


def mouth(kind):
    a = Asset('mouth_' + kind)
    if kind == 'smile':
        a.tube([on_face(.058 * cos(t), -.128 - .036 * sin(t), .003) for t in [pi * i / 12 for i in range(13)]], lambda t: .0115 * (.5 + .5 * sin(pi * t)), '#8f1a2a', 8)
    elif kind == 'open':
        def f(u, v):
            t = pi * u
            r = v
            return on_face(.068 * cos(t) * r, -.125 - .082 * sin(t) * r, .006 + .003 * r)
        a.grid(f, 18, 5, lambda p: '#ff8a9a' if p.y < -.172 else '#7a0f1e')
        a.box((.085, .016, .01), on_face(0, -.134, .009), '#ffffff', .004)
        a.tube([on_face(.07 * cos(t), -.125 - .084 * sin(t), .006) for t in [pi * i / 14 for i in range(15)]] , .006, '#5a0a16', 6)
    else:
        for s in (-1, 1):
            a.tube([on_face(s * .036 + .036 * cos(t), -.122 - .024 * sin(t), .003) for t in [pi * i / 9 for i in range(10)]], .0095, '#8f1a2a', 8)
    return a


# ---------------- 头发 ----------------
def shell(a, length, r=.43, amp=.008, k=17, seg=72, rows=22, flare=0, col=WHITE):
    """贴着头长的头发：length(az) = 从头顶量下来的弧长；过了耳朵就垂直往下垂"""
    q = pi / 2 * r

    def pt(u, v, rad):
        az = u * TAU
        s = length(az) * v
        rip = sin(az * k + sin(az * 3) * 1.5) * amp * min(1, v * 1.6)
        rr = rad + rip
        if s < q:
            return on_sphere(az, s / r, rr)
        d = s - q
        o = rr + flare * d - .10 * max(0, d - .15)
        return Vector((sin(az) * o, -d, cos(az) * o))
    a.grid(lambda u, v: pt(u, v, r) if v <= .85 else pt(u, .85 + (v - .85) * 1.0, r - (v - .85) * .12), seg, rows, col, 'hair', True)
    a.grid(lambda u, v: pt(u, 1 - v * .6, r - .018 - v * .03), seg, 6, (.55, .55, .55), 'hair', True)


def lock(a, path, w, r=.44, flat=.5, col=WHITE, n=5):
    """一撮头发：path = [(az, th)…]，w = 最宽处"""
    pts = [on_sphere(az, th, r) for az, th in path]
    a.tube(pts, lambda t: w * (.35 + .65 * sin(pi * min(1, t * .75 + .25)) if t < .98 else .04) * (1 - .55 * max(0, t - .55) / .45), col, 10, 'hair', flat, lambda p: p, n)


def hairline(front, side, back):
    """前额、鬓角、后颈的发际线（弧长）"""
    def f(az):
        c = cos(az)
        if c > 0:
            k = c ** .7
            return side + (front - side) * k
        return side + (back - side) * (-c) ** .6
    return f


def hair(kind):
    a = Asset('hair_' + kind)
    if kind == 'short':
        shell(a, hairline(.40, .72, .92))
        for i, (s, e, w) in enumerate([(-.95, -1.12, .085), (-.6, -.72, .1), (-.2, -.32, .105), (.2, .12, .1), (.6, .55, .1), (.95, 1.05, .085)]):
            lock(a, [(s * .35 + .15, .25), (s * .8, .62), (e, 1.08 + .1 * abs(e) - (.06 if i == 3 else 0))], w)
        for s in (-1, 1):
            lock(a, [(s * 1.35, .9), (s * 1.42, 1.35), (s * 1.34, 1.82)], .055)
        for d, t in ((.5, .02), (-.4, .05), (2.6, 0)):
            p = on_sphere(d, .16, .43)
            a.tube([p, p + Vector((sin(d) * .05, .075, cos(d) * .05)), p + Vector((sin(d) * .13, .1, cos(d) * .13))], lambda t: .042 * (1 - .92 * t), WHITE, 8, 'hair', smooth=4)
    if kind in ('buns', 'braid'):
        shell(a, hairline(.40, .74, .9))
        for s in (-1, 1):  # 中分
            lock(a, [(s * .05, .2), (s * .42, .72), (s * .95, 1.2)], .1)
            lock(a, [(s * .3, .3), (s * .85, .8), (s * 1.3, 1.45)], .095)
            lock(a, [(s * 1.32, 1.0), (s * 1.4, 1.5), (s * 1.27, 1.98)], .045)
        lock(a, [(.02, .55), (-.05, .9), (-.12, 1.12)], .045)
    if kind == 'buns':
        for s in (-1, 1):
            c = Vector((s * .285, .335, -.05))
            a.ball(.158, c, WHITE, 28, 18, mat='hair', warp=lambda v: v * (1 + .05 * sin(math.atan2(v.x, v.z) * 5 + v.y * 26)))
            nrm = Vector((s * .285, .335, -.05)).normalized()
            rot = nrm.to_track_quat('Y', 'Z').to_euler()
            a.torus(.105, .026, c - nrm * .105, RED, 24, 8, rot)
            for q in (-1, 1):  # 蝴蝶结
                a.ball(.05, c - nrm * .09 + Vector((q * .055, -.0, .12)), RED, 10, 8, (1, .62, .45), (0, 0, q * .5))
            a.ball(.024, c - nrm * .09 + Vector((0, 0, .135)), GOLD2, 10, 8)
    if kind == 'braid':
        for s in (-1, 1):
            for i in range(6):
                y, w = -.18 - i * .078, .078 - i * .006
                for q in (-1, 1):
                    a.ball(w, (s * (.385 + .012 * i) + q * .022, y - (q > 0) * .02, .06 + i * .012), WHITE, 12, 8, (.72, .8, .8), (0, 0, q * .6), 'hair')
            y = -.66
            a.torus(.036, .02, (s * .45, y, .125), RED, 14, 8)
            for q in (-1, 1):
                a.ball(.045, (s * .45 + q * .045, y, .16), RED, 10, 8, (1, .7, .45), (0, 0, q * .4))
            a.ball(.055, (s * .455, y - .07, .125), WHITE, 12, 8, (.75, 1.25, .75), mat='hair')
    if kind == 'long':
        shell(a, lambda az: .42 + (.76 - .42) * (1 - max(0, cos(az)) ** .7) if cos(az) > -.05 else 1.28 + .04 * sin(az * 9), amp=.011, rows=30, flare=.10)
        for s, e, w in [(-.75, -.95, .1), (-.38, -.5, .1), (0, -.1, .1), (.35, .3, .1), (.72, .85, .1)]:
            lock(a, [(s * .4, .2), (s * .8, .65), (e, 1.12 + .08 * abs(e))], w)
        for s in (-1, 1):
            pts = [on_sphere(s * 1.2, .9, .44), on_sphere(s * 1.28, 1.4, .45), (s * .425, -.12, .13), (s * .415, -.32, .15), (s * .37, -.5, .15)]
            a.tube(pts, lambda t: .062 * (.5 + .5 * sin(pi * min(1, t + .3))) * (1 - .6 * max(0, t - .6) / .4), WHITE, 10, 'hair', .6, lambda p: (p.x, 0, p.z), 5)
        a.tube([(sin(t) * .452, cos(t) * .452, .05 * cos(t)) for t in [-1.7 + 3.4 * i / 24 for i in range(25)]], .021, RED, 8, flat=.6, up=lambda p: p)  # 发箍
    if kind == 'curly':
        shell(a, hairline(.36, .72, .95), amp=.004)
        rnd = random.Random(3)
        for ring, th in enumerate((.12, .5, .86, 1.2, 1.55, 1.92)):
            n = max(1, int(sin(th) * 15))
            for i in range(n):
                az = i / n * TAU + ring * .4
                front = cos(az)
                if front > .35 and th > 1.0 or front > -.25 and th > 1.6:
                    continue
                p = on_sphere(az, th, .425)
                a.ball(.088 + rnd.random() * .016, p, WHITE, 14, 10, mat='hair', warp=lambda v: v * (1 + .07 * sin(math.atan2(v.x, v.y) * 3 + v.length * 60)))
    if kind == 'cap':
        shell(a, hairline(.45, .70, .9))
        t = (-.17, 0, 0)
        a.lathe([(0, .5), (.12, .49), (.25, .43), (.36, .32), (.43, .17), (.452, .06), (.45, .05)], (0, 0, 0), lambda v: '#5a0a14' if abs(sin(math.atan2(v.x, v.z) * 3)) < .12 else '#8f1020', 48, t)
        a.lathe([(.455, .10), (.468, .085), (.47, .0), (.455, -.015), (.43, -.01)], (0, 0, 0), '#22090c', 40, t)
        a.torus(.468, .008, (0, .09, -.015), GOLD, 40, 6, t); a.torus(.468, .008, (0, .0, -.0), GOLD, 40, 6, t)
        a.ball(.058, (0, .52, -.09), '#e0182f', 16, 12, warp=lambda v: v * (1 + .08 * sin(math.atan2(v.x, v.z) * 8)))
        a.torus(.035, .012, (0, .49, -.085), GOLD, 16, 6, t)
        a.ball(.045, (0, .125, .455), '#3fae8a', 14, 10, (1, 1.15, .4), (-.2, 0, 0)); a.torus(.046, .01, (0, .125, .458), GOLD, 18, 6, (pi / 2 - .2, 0, 0), (1, 1, 1.15))
    return a


# ---------------- 身体 ----------------
def body_profile(kind):
    if kind == 'qipao':
        return [(.10, .60), (.15, .565), (.215, .52), (.25, .44), (.258, .34), (.262, .24), (.285, .12), (.32, 0), (.362, -.12), (.385, -.2), (.37, -.205), (.30, -.12)]
    if kind == 'vest':
        return [(.10, .60), (.16, .57), (.24, .52), (.285, .43), (.315, .32), (.33, .2), (.335, .08), (.325, -.01), (.30, -.03), (.2, -.03)]
    return [(.10, .60), (.15, .57), (.225, .525), (.262, .45), (.283, .34), (.30, .2), (.325, .08), (.352, -.02), (.352, -.035), (.33, -.04), (.22, 0)]


def smooth_prof(p, k=3):
    pts = catmull([Vector((r, y, 0)) for r, y in p], k)
    return [(max(v.x, .001), v.y) for v in pts]


ZS = .88  # 身体前后压扁


def torso(kind):
    a = Asset('torso_' + kind)
    prof = smooth_prof(body_profile(kind))

    def warp(v):
        if kind == 'vest':  # 棉袄一格一格鼓起来
            k = 1 + .028 * abs(sin(v.y * 26)) * (1 if v.y < .5 else 0)
            return (v.x * k, v.y, v.z * k)
        if kind == 'qipao' and v.y < .1:  # 裙摆波浪
            k = 1 + .05 * sin(math.atan2(v.x, v.z) * 8) * min(1, (.1 - v.y) / .3)
            return (v.x * k, v.y, v.z * k)
        return v
    a.lathe(prof, col=WHITE, seg=64, scale=(1, 1, ZS), mat='outfit', warp=warp)
    tree = a.bvh()

    def on(x, y, out=.004, back=False):
        s = -1 if back else 1
        p, n, _, _ = tree.ray_cast(Vector((x, y, s)), Vector((0, 0, -s)))
        return p + n * out if p else Vector((x, y, 0))
    # 立领
    a.lathe([(.135, .635), (.15, .64), (.158, .60), (.165, .55), (.13, .55)], col=(.82, .82, .82), seg=28, scale=(1, 1, ZS), mat='outfit')
    a.torus(.145, .010, (0, .642, 0), GOLD, 28, 8, scale=(1, 1, ZS))
    if kind == 'tang':
        a.torus(.353, .017, (0, -.022, 0), GOLD, 48, 8, scale=(1, 1, ZS)); a.torus(.341, .007, (0, .028, 0), GOLD2, 48, 6, scale=(1, 1, ZS))
        a.tube([on(0, y, .004) for y in [.55 - i * .058 for i in range(10)]], .012, GOLD, 8, flat=.6)
        for y in (.46, .34, .22, .1):  # 盘扣
            for s in (-1, 1):
                a.tube([on(s * .012, y), on(s * .05, y + .012), on(s * .082, y), on(s * .05, y - .012), on(s * .012, y)], .0085, GOLD2, 6, smooth=3)
            a.ball(.019, on(0, y, .014), GOLD2, 12, 8)
        for s in (-1, 1):  # 团花
            c = (s * .165, .13)
            a.tube([on(c[0] + .052 * cos(t), c[1] + .052 * sin(t), .003) for t in [TAU * i / 18 for i in range(19)]], .0065, GOLD, 6)
            for i in range(4):
                t = i * pi / 2 + pi / 4
                a.ball(.017, on(c[0] + .024 * cos(t), c[1] + .024 * sin(t), .002), GOLD, 8, 6, (1, 1, .4))
        a.text('福', .19, (0, .3, -.262), GOLD2, .01, (0.12, pi, 0))
    if kind == 'qipao':
        edge = [on(.0, .575), on(.07, .52), on(.14, .47), on(.2, .43)]
        a.tube(edge, .011, GOLD, 8, smooth=4)
        a.tube([on(.232, y) for y in (.41, .3, .2, .1)] , .008, GOLD, 6, smooth=3)
        for x, y in ((.075, .515), (.155, .46)):
            a.ball(.018, on(x, y, .012), GOLD2, 12, 8)
        a.lathe([(.386, -.175), (.396, -.185), (.396, -.205), (.38, -.21), (.36, -.2)], col=GOLD, seg=64, scale=(1, 1, ZS), warp=lambda v: (v.x * (1 + .05 * sin(math.atan2(v.x, v.z) * 8)), v.y, v.z * (1 + .05 * sin(math.atan2(v.x, v.z) * 8))))
        a.torus(.272, .016, (0, .2, 0), RED, 40, 8, scale=(1, 1, ZS)); a.torus(.272, .006, (0, .222, 0), GOLD2, 40, 6, scale=(1, 1, ZS))
        # 梅花枝
        a.tube([on(-.2, -.04, .006), on(-.13, .03, .005), on(-.09, .1, .005), on(-.02, .13, .005)], .006, '#5a3825', 6, smooth=4)
        for x, y, r in ((-.13, .035, .026), (-.075, .115, .022), (-.02, .135, .018), (-.19, -.03, .02)):
            c = on(x, y, .008)
            for i in range(5):
                t = i * TAU / 5
                a.ball(r * .62, c + Vector((cos(t) * r * .7, sin(t) * r * .7, 0)), '#fff0f2', 8, 6, (1, 1, .4))
            a.ball(r * .4, c + Vector((0, 0, .006)), GOLD2, 8, 6)
    if kind == 'vest':
        def fur(R_, y, r, n):
            for i in range(n):
                t = i / n * TAU
                a.ball(r, (sin(t) * R_, y + (i % 2) * r * .22, cos(t) * R_ * ZS), '#fff6e8', 10, 7, (1.05, .92, 1.05))
        fur(.325, -.015, .046, 26); fur(.158, .575, .048, 15)
        for y in [.5 - i * .075 for i in range(7)]:
            a.ball(.037, on(0, y, .0), '#fff6e8', 10, 7, (.9, 1.15, .7))
        for s in (-1, 1):
            for y in (.41, .24):
                a.ball(.022, on(s * .075, y, .008), GOLD2, 12, 8); a.tube([on(s * .02, y, .01), on(s * .075, y, .01)], .007, GOLD, 6)
            a.box((.11, .085, .02), on(s * .18, .1, .004), (.86, .86, .86), .008, (0, s * .55, 0), 'outfit')
            a.text('福', .07, on(s * .18, .1, .018), GOLD2, .003, (0, s * .55, 0))
    return a


def arm(kind='sleeve'):
    a = Asset('arm')
    a.lathe(smooth_prof([(.03, .06), (.075, .035), (.088, -.03), (.088, -.12), (.096, -.2), (.108, -.262), (.1, -.268), (.07, -.24)]), col=WHITE, seg=24, mat='outfit')
    a.lathe([(.108, -.222), (.116, -.228), (.12, -.272), (.108, -.28), (.09, -.27)], col='#fff6e8', seg=24)
    a.torus(.112, .0065, (0, -.224, 0), GOLD, 24, 6)
    a.ball(.074, (0, -.335, .004), WHITE, 18, 12, (.92, 1.05, .86), mat='skin')
    a.ball(.031, (0, -.315, .068), WHITE, 12, 8, (.85, 1.25, .85), (-.5, 0, 0), 'skin')
    return a


def leg():
    a = Asset('leg')
    a.lathe(smooth_prof([(.05, .05), (.115, 0), (.118, -.1), (.108, -.2), (.098, -.285), (.088, -.31), (.06, -.31)]), col='#3d1018', seg=24)
    a.torus(.092, .012, (0, -.305, 0), GOLD, 22, 6)
    a.cyl(.066, .066, .07, (0, -.33, 0), '#fff6e8', 16, 0)
    a.blob([((0, -.365, -.005), (.085, .055, .085)), ((0, -.372, .06), (.088, .046, .1)), ((0, -.378, .1), (.08, .04, .075))], '#1d0d10', .012, 5, .35)
    a.lathe([(.075, .012), (.09, .008), (.092, -.01), (.082, -.014)], (0, -.405, .052), '#f4eada', 24, scale=(1.02, 1, 1.42))
    a.ball(.02, (0, -.338, .135), RED, 10, 8, (1.5, .7, 1))
    return a


# ---------------- 配件和戏服 ----------------
def acc(kind):
    a = Asset('acc_' + kind)
    if kind in ('shades', 'glasses'):
        dark = kind == 'shades'
        for s in (-1, 1):
            p = on_face(s * .148, .012, .03)
            rot = (pi / 2, 0, 0)
            if dark:
                a.box((.165, .115, .028), p, '#15151c', .035, (0, s * .22, 0), seg=3)
                a.box((.05, .012, .004), p + Vector((-.03, .03, .017)), '#8a93b0', .002, (0, s * .22, .5))
            else:
                a.torus(.082, .0105, p, '#c99a2a', 28, 8, (pi / 2, 0, s * -.25))
            a.tube([p + Vector((s * .078, .012, -.015)), (s * .37, .03, .2), (s * .425, .03, -.02)], .009, '#15151c' if dark else '#c99a2a', 6, smooth=4)
        a.tube([on_face(-.07, .03, .035), on_face(0, .045, .032), on_face(.07, .03, .035)], .01, '#15151c' if dark else '#c99a2a', 6, smooth=4)
    if kind == 'flower':
        c = Vector((.31, .29, .17)); n = c.normalized(); q = n.to_track_quat('Z', 'Y')
        for lay, (cnt, r, w, col) in enumerate(((7, .082, .05, '#ff7fa6'), (6, .05, .042, '#ffb0c6'))):
            for i in range(cnt):
                t = i / cnt * TAU + lay * .4
                a.ball(w, c + q @ Vector((cos(t) * r, sin(t) * r, .012 + lay * .022)), col, 12, 8, (1, 1, .5), q.to_euler())
        a.ball(.032, c + n * .05, GOLD2, 12, 8)
        for t in (3.6, 4.6):
            a.ball(.055, c + q @ Vector((cos(t) * .13, sin(t) * .13, -.01)), '#3f8a4a', 10, 8, (.55, 1.2, .3), (0, 0, t + pi / 2))
    if kind == 'scarf':  # 挂在身体上
        for y, r in ((.60, .185), (.545, .2)):
            a.torus(r, .052, (0, y, .005), lambda v: RED, 32, 10, scale=(1, .8, .92))
        a.tube([(.09, .55, .2), (.12, .42, .285), (.12, .27, .3), (.13, .17, .31)], .055, lambda v: GOLD if int(v.y * 26) % 4 == 0 else RED, 10, flat=.42, up=lambda p: (0, 0, 1), smooth=5)
        for i in range(5):
            a.cyl(.007, .009, .07, (.09 + i * .02, .135, .313), GOLD, 6, 0)
    return a


def beard(col):
    a = Asset('t')
    for i in range(-3, 4):
        a.tube([on_face(i * .045, -.215 + abs(i) * .012, -.01), (i * .05, -.33 + abs(i) * .02, .36), (i * .03, -.47 + abs(i) * .045, .37)], lambda t: .036 * (1 - .85 * t), col, 8, smooth=4)
    for s in (-1, 1):
        a.tube([on_face(s * .01, -.092, .006), on_face(s * .06, -.1, .012), (s * .13, -.17, .385), (s * .15, -.25, .39)], lambda t: .017 * (1 - .8 * t), col, 8, smooth=4)
    return a


def suit(kind):
    a = Asset('suit_' + kind)
    t = (-.15, 0, 0)
    if kind in ('caishen', 'bigcaishen'):
        big = kind == 'bigcaishen'
        hc, tr = (GOLD, RED) if big else ('#a80f22', GOLD)
        shell(a, hairline(.45, .7, .9))
        h = Asset('h')
        h.lathe(smooth_prof([(.01, .42), (.2, .41), (.27, .37), (.29, .3), (.31, .16), (.39, .13), (.42, .02), (.44, -.1), (.43, -.115), (.40, -.1)]), col=hc, seg=48)
        for y, r in ((-.09, .443), (.01, .428)):
            h.torus(r, .014, (0, y, 0), tr, 48, 8)
        h.torus(.315, .012, (0, .165, 0), tr, 40, 8)
        for i in range(9):
            q = i / 9 * TAU
            h.ball(.026, (sin(q) * .435, -.04, cos(q) * .435), ['#3fae8a', '#ffd36b', '#7fd1ff'][i % 3], 10, 8)
        h.ball(.062, (0, .12, .395), '#e0182f' if big else '#3fae8a', 14, 10, (1, 1.2, .5)); h.torus(.066, .013, (0, .12, .4), GOLD2, 20, 6, (pi / 2, 0, 0), (1, 1, 1.2))
        for s in (-1, 1):  # 帽翅
            h.tube([(s * .4, .08, -.05), (s * .56, .16, -.05), (s * .74, .13, -.04)], lambda t: .03 + .045 * sin(pi * min(1, t * 1.1)), hc, 12, flat=.35, up=lambda p: (0, 0, 1), smooth=5)
            h.tube([(s * .4, .08, -.02), (s * .56, .165, -.02), (s * .74, .135, -.015)], .012, tr, 6, smooth=5)
            h.ball(.03, (s * .79, .13, -.04), GOLD2, 10, 8)
            for k in range(4):
                h.ball(.014, (s * .79, .075 - k * .035, -.04), RED if big else GOLD2, 8, 6)
        h.ball(.05, (0, .45, 0), GOLD2, 14, 10)
        a.merge(h, (0, .27, -.02), t)
        a.merge(beard('#1c1412'))
    if kind == 'gold':
        a.lathe([(.36, .05), (.385, .045), (.395, -.02), (.385, -.03), (.36, -.02)], (0, .30, -.05), GOLD, 48, (-.28, 0, 0))
        c = Asset('c')
        for i in range(9):
            q = (i - 4) * .36
            hh = .16 - abs(i - 4) * .022
            c.lathe([(0, hh), (.03, hh * .5), (.05, 0), (.03, -.02)], (sin(q) * .385, .04, cos(q) * .385), GOLD2, 10, (0, q, 0), (1, 1, .35))
            c.ball(.022, (sin(q) * .4, .02, cos(q) * .4), ['#e0182f', '#3fae8a'][i % 2], 10, 8)
        a.merge(c, (0, .30, -.05), (-.28, 0, 0))
    if kind == 'lion':
        shell(a, hairline(.42, .78, .98), .455, .006, col=WHITE)
        a.FM = ['vc'] * len(a.FM); a.C = [lin('#e0182f')] * len(a.C)
        for i in range(17):
            q = -1.75 + i * 3.5 / 16
            a.ball(.062, on_sphere(q, 1.02 + .33 * abs(q), .45), '#fffaf0', 10, 8)
        for s in (-1, 1):
            e = on_sphere(s * .38, .62, .47)
            a.ball(.105, e, '#ffffff', 16, 12); a.ball(.055, e + Vector((0, .02, .07)), '#111111', 14, 10); a.ball(.018, e + Vector((.02, .045, .118)), '#ffffff', 8, 6, mat='glow')
            a.torus(.112, .024, e, GOLD, 22, 8, (1.05, 0, 0))
            a.lathe(smooth_prof([(.01, .15), (.05, .1), (.075, .02), (.05, -.05)]), (s * .4, .33, -.02), GOLD, 16, (0, 0, -s * .7), (1, 1, .55)); a.ball(.05, (s * .43, .36, .02), '#ff8fb1', 10, 8, (.7, 1.1, .4), (0, 0, -s * .7))
            a.ball(.06, (s * .5, .43, -.02), '#fffaf0', 10, 8)
        a.lathe(smooth_prof([(.005, .17), (.03, .12), (.055, .05), (.08, -.02)]), (0, .49, .06), GOLD2, 16, (.1, 0, 0))
        a.cyl(.05, .05, .02, on_sphere(0, .5, .48), '#fff3c4', 18, .005, (.9, 0, 0))
        a.ball(.09, (0, .02, -.47), '#fffaf0', 12, 10)
    if kind == 'nian':
        shell(a, hairline(.42, .74, .95), .445, .01, col=WHITE)
        a.FM = ['vc'] * len(a.FM); a.C = [lin('#2f7a3a')] * len(a.C)
        for ring, (th, n) in enumerate(((1.15, 13), (1.6, 14), (2.0, 13))):
            for i in range(n):
                q = .75 + i / (n - 1) * (TAU - 1.5)
                p = on_sphere(q, th, .42)
                a.tube([p, p * 1.17 + Vector((0, -.03, 0)), p * 1.32 + Vector((0, .02, 0))], lambda t: .062 * (1 - .92 * t), '#2f8a44' if (i + ring) % 2 else '#57a85a', 8, smooth=3)
        for s in (-1, 1):
            a.tube([on_sphere(s * .75, .62, .41), (s * .36, .5, .08), (s * .36, .64, .1), (s * .3, .74, .16)], lambda t: .068 * (1 - .9 * t), lambda v: GOLD if int(v.y * 34) % 2 else GOLD2, 12, smooth=5)
            a.lathe([(0, 0), (.016, .03), (.024, .07)], on_face(s * .05, -.225, .012), '#ffffff', 10)
    return a


def hand_ingot():
    a = Asset('hand_ingot'); a.merge(ingot(.34), (0, -.42, .06)); return a


def ingot(s=1):
    """金元宝"""
    a = Asset('ingot')

    def f(v):
        k = 1 + .0 * v.y
        up = max(0, abs(v.x) - .16) ** 1.5 * 1.5 if v.y > -.05 else 0
        return (v.x * k * 1.25, v.y + up, v.z * .72)
    a.lathe(smooth_prof([(.12, .08), (.34, .11), (.36, .08), (.31, -.03), (.24, -.12), (.2, -.14), (.05, -.14)]), col='#f5b700', seg=36, warp=f)
    a.ball(.185, (0, .1, 0), '#ffd04a', 24, 14, (1.2, .9, .85))
    b = Asset('i'); b.merge(a, s=s); return b


def incense():
    a = Asset('incense')
    for dx in (-.045, 0, .045):
        a.cyl(.008, .009, .5, (dx, .2, 0), '#a0522d', 6, 0, (0, 0, -dx * 1.4)); a.ball(.016, (dx * 1.75, .455, 0), '#ff5a1f', 8, 6, mat='glow')
    return a


def all_people():
    out = [head_asset(), arm(), leg(), hand_ingot(), incense()]
    out += [eyes(k) for k in ('dot', 'happy', 'big')] + [mouth(k) for k in ('smile', 'open', 'cat')]
    out += [hair(k) for k in ('short', 'buns', 'long', 'cap', 'braid', 'curly')]
    out += [torso(k) for k in ('tang', 'qipao', 'vest')]
    out += [acc(k) for k in ('shades', 'glasses', 'flower', 'scarf')]
    out += [suit(k) for k in ('caishen', 'bigcaishen', 'gold', 'lion', 'nian')]
    return out
