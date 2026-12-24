"""重新生成 assets/models/*.glb

  pip install bpy && python tools/blender/build_assets.py            # 全部
  python tools/blender/build_assets.py people                        # 只做一组：people / home / room / street（可以同时跑）

需要 Node：用 gltfpack 做减面 + meshopt 压缩（体积约小 10 倍）。环境变量 GLTFPACK 可以指定它的路径。
"""
import os, shutil, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from kit import *

OUT = os.path.join(HERE, '..', '..', 'assets', 'models')


GROUPS = ['people', 'home', 'room', 'street']


def main(which):
    os.makedirs(OUT, exist_ok=True)
    for grp in which:
        reset()
        if grp == 'people':
            from people import all_people
            parts, opt = all_people(), dict(ao=.55, dist=.16)
        elif grp == 'street':
            from street import all_street
            parts, opt = all_street(), dict(ao=.6, dist=.6)
        else:
            from home import all_home
            flat = lambda p: p.name.startswith(('room_', 'rug_'))  # 客厅外壳和地毯是一层层薄片，减面会互相穿插，所以单独一组、不减面
            parts, opt = [p for p in all_home() if flat(p) == (grp == 'room')], dict(ao=.7, dist=.4, ground=True)
        obs = []
        for p in parts:
            o = {**opt, **getattr(p, 'opt', {})}
            obs.append(p.build(**o))
            print(f'{p.name:16s} {len(obs[-1].data.vertices):6d} 顶点')
        path = os.path.normpath(os.path.join(OUT, grp + '.glb'))
        raw = path + '.raw.glb'
        export(raw, obs)
        pack = os.environ.get('GLTFPACK') or shutil.which('gltfpack')
        cmd = ([pack] if pack else ['npx', '--yes', 'gltfpack@1.3.0'])
        # -kn -km：保留名字；-kv：保留顶点色；-si：减面（误差超过千分之二就停）
        subprocess.run(cmd + ['-i', raw, '-o', path, '-cc', '-kn', '-km', '-kv', '-vp', '14', '-vc', '12'] + ([] if grp == 'room' else ['-si', '0.5', '-se', '0.0006'] if grp == 'street' else ['-si', '0.55', '-se', '0.002']), check=True)
        if grp == 'people':  # 街坊群众用的省面版：一个人约十分之一的面
            subprocess.run(cmd + ['-i', raw, '-o', os.path.join(OUT, 'folk.glb'), '-cc', '-kn', '-km', '-kv', '-vp', '14', '-vc', '12', '-si', '0.16', '-se', '0.008'], check=True)
        os.remove(raw)
        print('→', path, f'{os.path.getsize(path) / 1e6:.2f} MB', sum(len(o.data.vertices) for o in obs), '顶点')


main([a for a in sys.argv[1:] if a in GROUPS] or GROUPS)
