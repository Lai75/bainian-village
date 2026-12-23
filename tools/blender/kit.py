"""建模工具箱：所有坐标都用 three.js 的习惯（Y 向上，正面朝 +Z），导出前才转成 Blender 坐标。

颜色和环境光遮蔽（AO）都写进顶点色，所以每个模型通常只有 1 个 draw call。
材质名就是给网页看的“换色槽”：vc = 固定颜色；skin / hair / outfit / wall / main = 网页里再上色；glow = 自发光。
"""
import math, os, random
import bpy, bmesh
from mathutils import Vector, Matrix, Euler
from mathutils.bvhtree import BVHTree

FONT_PATH = os.environ.get('CJK_FONT', '/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc')  # 任何中文字体都行
TAU = math.tau
sin, cos, pi = math.sin, math.cos, math.pi


def lin(c):
    """#hex 或 (r,g,b) 线性颜色 → 线性 RGB"""
    if not isinstance(c, str):
        return tuple(c)
    c = c.lstrip('#')
    out = []
    for i in (0, 2, 4):
        v = int(c[i:i + 2], 16) / 255
        out.append(v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4)
    return tuple(out)


def mixc(a, b, k):
    a, b = lin(a), lin(b)
    return tuple(x + (y - x) * k for x, y in zip(a, b))


WHITE = (1, 1, 1)


class Asset:
    """一个模型 = 很多零件。零件先存成 (顶点, 面, 每顶点颜色, 材质)"""

    def __init__(self, name):
        self.name = name
        self.V, self.F, self.C, self.FM = [], [], [], []

    def add(self, verts, faces, col, mat='vc', m=None):
        base = len(self.V)
        for i, v in enumerate(verts):
            v = Vector(v)
            c = col(v) if callable(col) else col
            self.C.append(lin(c))
            self.V.append(m @ v if m else v)
        for f in faces:
            self.F.append([base + i for i in f])
            self.FM.append(mat)
        return self

    # ---------- 基本零件 ----------
    def box(self, size, pos=(0, 0, 0), col='#ffffff', bev=.02, rot=(0, 0, 0), mat='vc', seg=2, tess=0):
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1)
        bmesh.ops.scale(bm, verts=bm.verts, vec=size)
        if tess:
            for ax in range(3):
                n = int(size[ax] / tess)
                for i in range(1, n):
                    co, no = Vector((0, 0, 0)), Vector((0, 0, 0))
                    co[ax] = -size[ax] / 2 + size[ax] * i / n
                    no[ax] = 1
                    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=co, plane_no=no)
        if bev:
            bev = min(bev, min(size) * .45)
            es = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle() > .5]
            bmesh.ops.bevel(bm, geom=es, offset=bev, segments=seg, profile=.5, affect='EDGES', clamp_overlap=True)
        self._bm(bm, col, mat, pos, rot)
        return self

    def _bm(self, bm, col, mat, pos=(0, 0, 0), rot=(0, 0, 0)):
        bm.verts.index_update()
        m = Matrix.Translation(pos) @ Euler(rot).to_matrix().to_4x4()
        self.add([v.co.copy() for v in bm.verts], [[v.index for v in f.verts] for f in bm.faces], col, mat, m)
        bm.free()

    def grid(self, fn, nu, nv, col, mat='vc', closeu=False, m=None):
        """fn(u,v)→点，u,v∈[0,1]"""
        vs = []
        cu = nu if closeu else nu + 1
        for j in range(nv + 1):
            for i in range(cu):
                vs.append(Vector(fn(i / nu, j / nv)))
        fs = []
        for j in range(nv):
            for i in range(nu):
                a, b = j * cu + i, j * cu + (i + 1) % cu
                fs.append([a, a + cu, b + cu, b])
        self.add(vs, fs, col, mat, m)
        return self

    def lathe(self, prof, pos=(0, 0, 0), col='#ffffff', seg=24, rot=(0, 0, 0), scale=(1, 1, 1), mat='vc', warp=None):
        """prof = [(半径, y)…] 从上到下。半径 0 会收成一个点"""
        vs, rings = [], []
        for r, y in prof:
            if r < 1e-5:
                rings.append([len(vs)])
                vs.append(Vector((0, y, 0)))
            else:
                rings.append(list(range(len(vs), len(vs) + seg)))
                for i in range(seg):
                    a = i / seg * TAU
                    vs.append(Vector((sin(a) * r, y, cos(a) * r)))
        fs = []
        for A, B in zip(rings, rings[1:]):
            for i in range(seg):
                k = (i + 1) % seg
                if len(A) == 1 and len(B) == 1:
                    continue
                if len(A) == 1:
                    fs.append([A[0], B[i], B[k]])
                elif len(B) == 1:
                    fs.append([A[i], B[0], A[k]])
                else:
                    fs.append([A[i], B[i], B[k], A[k]])
        for k, end in ((0, rings[0]), (1, rings[-1])):
            if len(end) > 1:
                fs.append(end if k == 0 else end[::-1])
        vs = [Vector((v.x * scale[0], v.y * scale[1], v.z * scale[2])) for v in vs]
        if warp:
            vs = [Vector(warp(v)) for v in vs]
        m = Matrix.Translation(pos) @ Euler(rot).to_matrix().to_4x4()
        self.add(vs, fs, col, mat, m)
        return self

    def ball(self, r, pos=(0, 0, 0), col='#ffffff', seg=16, rings=10, scale=(1, 1, 1), rot=(0, 0, 0), mat='vc', warp=None):
        prof = [(r * sin(pi * i / rings) if 0 < i < rings else 0, r * cos(pi * i / rings)) for i in range(rings + 1)]
        return self.lathe(prof, pos, col, seg, rot, scale, mat, warp)

    def cyl(self, r1, r2, h, pos=(0, 0, 0), col='#ffffff', seg=20, bev=.015, rot=(0, 0, 0), scale=(1, 1, 1), mat='vc'):
        """r1 上半径，r2 下半径，pos 是中心"""
        b = min(bev, h * .4, max(r1, r2) * .5)
        prof = [(0, h / 2)]
        if r1 > 1e-5:
            prof += [(max(r1 - b, 1e-4), h / 2), (r1, h / 2 - b)] if b else [(r1, h / 2)]
        if r2 > 1e-5:
            prof += [(r2, -h / 2 + b), (max(r2 - b, 1e-4), -h / 2)] if b else [(r2, -h / 2)]
        prof += [(0, -h / 2)]
        return self.lathe(prof, pos, col, seg, rot, scale, mat)

    def torus(self, R, r, pos=(0, 0, 0), col='#ffffff', seg=28, sub=8, rot=(0, 0, 0), scale=(1, 1, 1), mat='vc', arc=1.0):
        """躺平的圆环（轴 = Y）"""
        def f(u, v):
            a, b = u * TAU * arc, v * TAU
            return ((R + r * cos(b)) * sin(a) * scale[0], r * sin(b) * scale[1], (R + r * cos(b)) * cos(a) * scale[2])
        m = Matrix.Translation(pos) @ Euler(rot).to_matrix().to_4x4()
        return self.grid(f, seg, sub, col, mat, closeu=arc >= 1, m=m)

    def tube(self, pts, rad, col='#ffffff', sub=8, mat='vc', flat=1.0, up=None, smooth=0):
        """沿着点扫出一根管子。rad 可以是数字或 f(t)；flat<1 会压扁（法线方向由 up(p) 决定）"""
        P = [Vector(p) for p in pts]
        if smooth:
            P = catmull(P, smooth)
        n = len(P)
        rf = rad if callable(rad) else (lambda t: rad)
        vs, side = [], None
        for i, p in enumerate(P):
            t = (P[min(i + 1, n - 1)] - P[max(i - 1, 0)]).normalized()
            if up:
                nrm = Vector(up(p)).normalized()
                s = t.cross(nrm)
            else:
                ref = side if side else (Vector((0, 1, 0)) if abs(t.y) < .9 else Vector((1, 0, 0))).cross(t)
                s = ref - t * ref.dot(t)
            s.normalize()
            nrm = s.cross(t).normalized()
            side = s
            r = max(rf(i / (n - 1)), 1e-4)
            for k in range(sub):
                a = k / sub * TAU
                vs.append(p + s * cos(a) * r + nrm * sin(a) * r * flat)
        fs = []
        for i in range(n - 1):
            for k in range(sub):
                a, b = i * sub + k, i * sub + (k + 1) % sub
                fs.append([a, b, b + sub, a + sub])
        fs.append(list(range(sub))[::-1])
        fs.append(list(range((n - 1) * sub, n * sub)))
        self.add(vs, fs, col, mat)
        return self

    def text(self, s, size, pos, col, depth=.01, rot=(0, 0, 0), mat='vc'):
        """立体汉字，朝 +Z"""
        cu = bpy.data.curves.new('t', 'FONT')
        cu.body, cu.size, cu.extrude = s, size, depth
        cu.align_x, cu.align_y, cu.resolution_u = 'CENTER', 'CENTER', 2
        cu.font = bpy.data.fonts.get('zh') or _font()
        ob = bpy.data.objects.new('t', cu)
        bpy.context.scene.collection.objects.link(ob)
        dg = bpy.context.evaluated_depsgraph_get()
        me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=size * .002)
        xs = [v.co.x for v in bm.verts]; ys = [v.co.y for v in bm.verts]
        bmesh.ops.translate(bm, verts=bm.verts, vec=(-(min(xs) + max(xs)) / 2, -(min(ys) + max(ys)) / 2, 0))
        self._bm(bm, col, mat, pos, rot)
        bpy.data.objects.remove(ob)
        return self

    def blob(self, balls, col, voxel=.02, smooth=6, ratio=.5, mat='vc'):
        """把一堆椭球融成一体（体素重构 + 平滑 + 减面），像捏黏土。balls = [(pos, (rx,ry,rz)[, rot])…]"""
        t = Asset('tmp')
        for b in balls:
            t.ball(1, b[0], WHITE, 18, 12, b[1] if isinstance(b[1], tuple) else (b[1],) * 3, b[2] if len(b) > 2 else (0, 0, 0))
        me = bpy.data.meshes.new('b')
        me.from_pydata(t.V, [], t.F)
        ob = bpy.data.objects.new('b', me)
        bpy.context.scene.collection.objects.link(ob)
        r = ob.modifiers.new('r', 'REMESH'); r.mode, r.voxel_size = 'VOXEL', voxel
        s = ob.modifiers.new('s', 'SMOOTH'); s.iterations, s.factor = smooth, .5
        d = ob.modifiers.new('d', 'DECIMATE'); d.ratio = ratio
        dg = bpy.context.evaluated_depsgraph_get()
        bm = bmesh.new()
        bm.from_object(ob, dg)
        self._bm(bm, col, mat)
        bpy.data.objects.remove(ob)
        return self

    def merge(self, other, pos=(0, 0, 0), rot=(0, 0, 0), s=1):
        m = Matrix.Translation(pos) @ Euler(rot).to_matrix().to_4x4() @ Matrix.Scale(s, 4)
        base = len(self.V)
        self.V += [m @ v for v in other.V]
        self.C += other.C
        self.F += [[base + i for i in f] for f in other.F]
        self.FM += other.FM
        return self

    def bvh(self):
        return BVHTree.FromPolygons(self.V, self.F)

    # ---------- 收尾：AO、平滑、材质 ----------
    def build(self, ao=.6, dist=.35, rays=40, ground=False, angle=42):
        me = bpy.data.meshes.new(self.name)
        me.from_pydata([(v.x, -v.z, v.y) for v in self.V], [], self.F)
        mats = []
        for mt in self.FM:
            if mt not in mats:
                mats.append(mt)
        for mt in mats:
            me.materials.append(material(mt))
        me.polygons.foreach_set('material_index', [mats.index(m) for m in self.FM])
        bm = bmesh.new(); bm.from_mesh(me)
        layer = bm.verts.layers.float_color.new('Col')
        bm.verts.ensure_lookup_table()
        for v, c in zip(bm.verts, self.C):
            v[layer] = (*c, 1)
        wl = mats.index('wall') if 'wall' in mats else -1  # 粉墙是单面小格，朝向已经写对，不要重算
        bmesh.ops.recalc_face_normals(bm, faces=[f for f in bm.faces if f.material_index != wl])
        bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
        bm.normal_update()
        if ao:
            tree = BVHTree.FromBMesh(bm)
            rnd = random.Random(7)
            dirs = []
            for i in range(rays):  # 余弦分布的半球采样
                u, a = (i + .5) / rays, i * 2.39996 + rnd.random() * .1
                dirs.append((math.sqrt(u) * cos(a), math.sqrt(u) * sin(a), math.sqrt(1 - u)))
            lit = mats.index('glow') if 'glow' in mats else -1  # 发光的面不压暗
            for v in bm.verts:
                n = v.normal
                if n.length < .5 or any(f.material_index == lit for f in v.link_faces):
                    continue
                q = n.to_track_quat('Z', 'Y')
                o, occ = v.co + n * .004, 0
                for d in dirs:
                    w = q @ Vector(d)
                    hit = tree.ray_cast(o, w, dist)[3]
                    if ground and w.z < 0 and o.z / -w.z < (hit if hit is not None else dist):
                        hit = max(o.z / -w.z, 0)
                    if hit is not None:
                        occ += 1 - (hit / dist) * .7
                k = 1 - ao * occ / rays
                c = v[layer]
                v[layer] = (c[0] * k, c[1] * k ** 1.12, c[2] * k ** 1.2, 1)  # 阴影偏暖
        bm.to_mesh(me); bm.free()
        me.shade_smooth()
        me.set_sharp_from_angle(angle=math.radians(angle))
        me.color_attributes.active_color_index = 0
        me.color_attributes.render_color_index = 0
        ob = bpy.data.objects.new(self.name, me)
        bpy.context.scene.collection.objects.link(ob)
        return ob


def _font():
    f = bpy.data.fonts.load(FONT_PATH)
    f.name = 'zh'
    return f


def material(name):
    m = bpy.data.materials.get(name)
    if not m:
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        nt = m.node_tree
        vc = nt.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Col'
        bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
        bsdf.inputs['Roughness'].default_value = .7
        nt.links.new(vc.outputs['Color'], bsdf.inputs['Base Color'])
    return m


def catmull(P, k):
    out = []
    for i in range(len(P) - 1):
        a, b, c, d = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, len(P) - 1)]
        for j in range(k):
            t = j / k
            out.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    out.append(P[-1])
    return out


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def export(path, objs):
    for o in bpy.context.scene.objects:
        o.select_set(o in objs)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=True,
                              export_vertex_color='MATERIAL', export_texcoords=False, export_normals=True,
                              export_animations=False, export_skins=False, export_morph=False)
