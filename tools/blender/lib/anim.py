"""Clips : canaux d'intention (bassin, buste, arme, mains, pieds) -> os -> courbes à 30 images/s."""
import json
import math
import os
import struct
import numpy as np
import bpy
from .rig import basis, unit
from .solve import rx, about, ap, limb, swing, twist_of, wrap, axang, m2q, q2m, Track

FPS = 30


def write_clip(arm, skel, name, dur, fn, loop=False):
    """fn(t) -> {os: transformation repos→pose}. Crée une piste NLA « name »."""
    n = max(2, int(round(dur * FPS)) + 1)
    bs = skel.order()
    rl = {}
    for b in bs:
        rl[b.name] = np.linalg.inv(np.linalg.inv(skel.b[b.parent].M) @ b.M if b.parent else b.M)
    Q = {b.name: np.empty((n, 4)) for b in bs}
    L = {b.name: np.empty((n, 3)) for b in bs}
    for f in range(n):
        t = f / (n - 1) * dur
        D = fn(0.0 if loop and f == n - 1 else t)
        PM = {}
        for b in bs:
            d = D.get(b.name)
            if d is None:
                d = D_of(D, skel, b)
            D[b.name] = d
            PM[b.name] = d @ b.M
            loc = rl[b.name] @ (np.linalg.inv(PM[b.parent]) @ PM[b.name] if b.parent else PM[b.name])
            q = m2q(loc)
            if f and q @ Q[b.name][f - 1] < 0:
                q = -q
            Q[b.name][f], L[b.name][f] = q, loc[:3, 3]
    act = bpy.data.actions.new(name)
    if not arm.animation_data:
        arm.animation_data_create()
    arm.animation_data.action = act
    fr = np.arange(n, dtype=np.float32)
    for b in bs:
        pb = arm.pose.bones[b.name]
        pb.rotation_mode = 'QUATERNION'
        chans = [('rotation_quaternion', Q[b.name], 4)]
        if np.abs(L[b.name]).max() > 1e-4:
            chans.append(('location', L[b.name], 3))
        for path, arr, k in chans:
            for i in range(k):
                fc = act.fcurves.new(f'pose.bones["{b.name}"].{path}', index=i, action_group=b.name)
                fc.keyframe_points.add(n)
                fc.keyframe_points.foreach_set('co', np.stack([fr, arr[:, i].astype(np.float32)], 1).ravel())
                fc.update()
    slot = act.slots[0] if len(act.slots) else None
    arm.animation_data.action = None
    tr = arm.animation_data.nla_tracks.new()
    tr.name = name
    st = tr.strips.new(name, 0, act)
    if slot is not None:
        st.action_slot = slot
    st.name = name
    tr.mute = False
    for pb in arm.pose.bones:
        pb.matrix_basis.identity()


def D_of(D, skel, b):
    return D[b.parent] if b.parent else np.eye(4)


class Channels:
    """Clés par canal : {canal: [(t, valeur[, 'flat'])]}. Canaux 'w' et 's' : (p, direction, tranchant)."""
    def __init__(s, keys, period=None):
        s.tr = {}
        for c, ks in keys.items():
            if c in ('w', 's'):
                s.tr[c + 'p'] = Track([(k[0], k[1][0], *k[2:]) for k in ks], period)
                s.tr[c + 'q'] = Track([(k[0], m2q(basis(k[1][1], k[1][2])), *k[2:]) for k in ks], period, True)
            else:
                s.tr[c] = Track(ks, period)

    def __call__(s, t):
        return {k: tr(t) for k, tr in s.tr.items()}


class Human:
    """Poseur humain. Mains : 'w' (arme, os weapon_r) et 's' (main gauche, os weapon_l) dans le repère du buste au repos ;
    'lh' = distance le long de l'arme où se pose la main gauche (deux mains) ; sinon bras libre 's'."""
    def __init__(s, skel, two=None, lean=0.0, space='chest'):
        s.k, s.two, s.space = skel, two, space
        J = skel.j
        s.heel = {n: np.array([J['an_' + n][0], J['an_' + n][1] + .025 * skel.H, 0.0]) for n in 'lr'}

    def __call__(s, c):
        k, J = s.k, s.k.j
        D = {}
        z3 = (0, 0, 0)
        c = s.settle(c)
        g = lambda n, d=z3: c.get(n, d)
        D['hips'] = about(J['hips'], rx(g('hipr')), g('hip'))
        D['spine'] = D['hips'] @ about(J['spine'], rx(g('spine')))
        D['chest'] = D['spine'] @ about(J['chest'], rx(g('chest')))
        D['neck'] = D['chest'] @ about(J['neck'], rx(np.asarray(g('head'), float) * 0.4))
        D['head'] = D['neck'] @ about(J['head'], rx(np.asarray(g('head'), float) * 0.6))
        for n, sx in (('r', -1), ('l', 1)):
            ch = 'w' if n == 'r' else 's'
            wb = k.b['weapon_' + n]
            T = np.eye(4)
            if n == 'l' and s.two is not None and float(np.atleast_1d(g('lh', (1,)))[0]) > 0:
                # main gauche posée sur le manche
                off, turn = s.two[0], s.two[1]
                off = off + float(np.atleast_1d(g('slide', (0,)))[0])
                Wr = D['weapon_r'] @ k.b['weapon_r'].M
                T[:3, :3] = Wr[:3, :3] @ turn
                T[:3, 3] = Wr[:3, 3] + Wr[:3, 1] * off
                fr = float(np.atleast_1d(g('lh', (1,)))[0])
                if fr < 1:
                    F = np.eye(4)
                    F[:3, :3], F[:3, 3] = q2m(c['sq']), c['sp']
                    F = D['chest'] @ F
                    T[:3, 3] = T[:3, 3] * fr + F[:3, 3] * (1 - fr)
                    a, b = m2q(T), m2q(F)
                    b = b if a @ b > 0 else -b
                    T[:3, :3] = q2m(a * fr + b * (1 - fr))
            else:
                T[:3, :3], T[:3, 3] = q2m(c[ch + 'q']), c[ch + 'p']
                T = (D['chest'] if s.space == 'chest' else np.eye(4)) @ T
            s.floor(T, s.tips if n == 'r' else ())
            s.arm(D, n, sx, T @ np.linalg.inv(wb.M), g('el_' + n, None))
            D['weapon_' + n] = D['hand_' + n]
        for n, sx in (('l', 1), ('r', -1)):
            s.leg(D, n, sx, g('foot_' + n), g('fr_' + n), float(np.atleast_1d(g('kn', (0,)))[0]), c)
        for n, f in getattr(s, 'extra', {}).items():
            D[n] = f(D, c)
        if 'spin' in c:  # tour complet du corps entier, racine immobile
            R0 = about((0, 0, 0), rx((0, 0, float(c['spin'][0]))))
            D = {n: R0 @ m for n, m in D.items()}
        return D

    tips = ()   # points extrêmes de l'arme (x, y, z du repère d'arme, rayon) : le premier est la pointe

    def floor(s, T, tips):
        """Main et arme restent au-dessus du sol : la pointe pivote, puis l'ensemble se soulève du reste."""
        T[2, 3] = max(T[2, 3], .075)
        if len(tips):
            q, r = np.array(tips[0][:3]), tips[0][3]
            v = T[:3, :3] @ q
            L = float(np.linalg.norm(v))
            lo = np.clip((r - T[2, 3]) / L, -1, 1)
            if v[2] / L < lo and math.hypot(v[0], v[1]) > 1e-4:
                ax = unit(np.cross(v, (0, 0, 1.0)))
                T[:3, :3] = axang(ax, math.asin(lo) - math.asin(v[2] / L)) @ T[:3, :3]
            T[2, 3] += max(0.0, max(t[3] - (T[2, 3] + float(T[2, :3] @ np.array(t[:3]))) for t in tips))

    def arm(s, D, n, sx, H, pole):
        """H : transformation voulue de la main."""
        k, J = s.k, s.k.j
        a, b, w = J['sh_' + n], J['el_' + n], J['wr_' + n]
        tgt = ap(H, w)
        C = D['chest']
        d0, d1 = unit(w - a), unit(np.linalg.inv(C)[:3, :3] @ (tgt - ap(C, a)))
        cl = J['clav_' + n]
        up = np.clip((d1[2] - d0[2]) * 0.5, -0.12, 0.62)
        fw = np.clip((-d1[1] + d0[1]) * 0.30, -0.25, 0.38)
        ac = np.clip(-(d1[0] * sx) * 0.25, 0, .2)
        Rc = axang((0, 0, 1), -sx * (fw + ac)) @ axang((0, 1, 0), -sx * up * 0.62)
        D['clavicle_' + n] = C @ about(cl, Rc)
        if pole is None:
            pole = C[:3, :3] @ np.array([sx * 0.30, 0.55, -0.80])  # coude vers l'arrière, près du corps
        else:
            pole = C[:3, :3] @ np.asarray(pole, float)
        U, F, E = limb(D['clavicle_' + n], a, b, w, tgt, pole)
        Hr = H[:3, :3]
        ax = unit(w - b)
        tw = wrap(twist_of(F[:3, :3].T @ Hr, ax))
        tw = np.clip(tw, -2.4, 2.4)
        F2 = F.copy()
        Q = F[:3, :3] @ axang(ax, tw * 0.55)
        F2[:3, :3] = Q
        F2[:3, 3] = ap(F, b) - Q @ b
        U2 = U.copy()
        Q = U[:3, :3] @ axang(unit(b - a), tw * 0.12)
        U2[:3, :3] = Q
        U2[:3, 3] = ap(U, a) - Q @ a
        D['upperarm_' + n], D['forearm_' + n] = U2, F2
        M = np.eye(4)
        M[:3, :3] = Hr
        M[:3, 3] = E - Hr @ w
        D['hand_' + n] = M

    def settle(s, c):
        """Pied posé à plat hors de portée : c'est le bassin qui descend, jamais la semelle qui décolle."""
        if 'marche' in c or 'foot_l' not in c or 'foot_r' not in c or 'hip' not in c or 'hipr' not in c:
            return c
        J, down = s.k.j, 0.0
        for n in 'lr':
            w = min(max(1 - float(c['foot_' + n][2]) / .02, 0), 1) * min(max(1 - abs(float(c['fr_' + n][0])) / 10, 0), 1)
            L = np.linalg.norm(J['kn_' + n] - J['hip_' + n]) + np.linalg.norm(J['an_' + n] - J['kn_' + n])
            down = max(down, w * (float(c['hip'][2]) - s.reach(c, n, L * .968)))
        if down <= 0:
            return c
        c = dict(c)
        c['hip'] = np.asarray(c['hip'], float) - np.array([0, 0, min(down, .04 * s.k.H)])
        return c

    def reach(s, c, n, L):
        """Hauteur du bassin (décalage) qui place la hanche n à la distance L de la cheville demandée par c."""
        J = s.k.j
        off, rot = c['foot_' + n], c['fr_' + n]
        Rf = rx((0, 0, rot[2])) @ rx((0, rot[1], 0)) @ rx((rot[0], 0, 0))
        ball, ank = J['ball_' + n], J['an_' + n]
        piv = np.array([ball[0], ball[1], 0.0]) if rot[0] >= 0 else s.heel[n]
        t = piv + np.asarray(off, float) + Rf @ (ank - piv)
        h = ap(about(J['hips'], rx(c['hipr']), (c['hip'][0], c['hip'][1], 0)), J['hip_' + n])
        d = h - t
        return t[2] + math.sqrt(max(L * L - d[0] ** 2 - d[1] ** 2, 0)) - h[2]

    ankle = (-24, 46)   # pli de la cheville en degrés : flexion (pointe vers le tibia), extension

    def leg(s, D, n, sx, off, rot, up=0.0, c0=None):
        """off : déplacement du pied au sol ; rot : (tangage +talon levé, roulis, lacet) en degrés ; up : genoux vers le haut (corps assis)."""
        k, J = s.k, s.k.j
        a, b, c, ball = J['hip_' + n], J['kn_' + n], J['an_' + n], J['ball_' + n]
        p = float(rot[0])
        gb = np.array([ball[0], ball[1], 0.0])
        base = rx((0, 0, rot[2]))
        ctr = np.array([c[0], c[1], 0.0])
        fwd = rx((0, 0, rot[2] * 0.8)) @ np.array([0, -1.0, 0.15])   # le genou regarde au-dessus des orteils
        fwd = (D['hips'][:3, :3] @ fwd) * 0.35 + fwd * 0.65
        if up:
            fwd = fwd + np.array([0, 0, up])
        soft = float(c0['ease'][0]) if c0 and 'ease' in c0 else .025
        lo, hi = (float(v) for v in (c0 or {}).get('cheville', s.ankle))
        F = np.eye(4)
        for i in range(5):
            Rf = base @ rx((0, rot[1], 0)) @ rx((p, 0, 0))
            piv = gb if p >= 0 else s.heel[n]
            pivot = ctr + base @ (piv - ctr) + np.asarray(off, float)
            F[:3, :3] = Rf
            F[:3, 3] = pivot - Rf @ piv
            T, S, E = limb(D['hips'], a, b, c, ap(F, c), fwd, 0.995, soft)
            # Une cheville ne plie que dans ses limites : au-delà, c'est le talon qui se lève (ou la pointe qui remonte).
            t = math.degrees(wrap(twist_of(S[:3, :3].T @ Rf, (1.0, 0, 0))))
            e = min(max(t, lo), hi) - t
            if abs(e) < .05 or i == 4:
                break
            p += e * .85
        D['thigh_' + n], D['shin_' + n] = T, S
        F[:3, 3] = E - Rf @ c
        D['foot_' + n] = F
        # Les orteils restent à plat quand le talon se lève.
        flat = base @ rx((min(p, 0), 0, 0)) if off[2] < 0.03 else base @ rx((p * 0.6, 0, 0))
        q = ap(F, ball)
        M = np.eye(4)
        M[:3, :3] = flat
        M[:3, 3] = q - flat @ ball
        D['toe_' + n] = M


# --- clips seuls : regreffés dans un GLB déjà cuit, sans toucher au maillage ni aux textures ---
def _glb(path):
    d = open(path, 'rb').read()
    n = struct.unpack('<I', d[12:16])[0]
    return json.loads(d[20:20 + n]), d[28 + n:]


def graft(base, clips, out):
    """Remplace les animations de `base` par celles de `clips` (mêmes os, mêmes repos)."""
    (a, ab), (b, bb) = _glb(base), _glb(clips)
    at = {n.get('name'): i for i, n in enumerate(a['nodes'])}
    for n in b['nodes']:
        o = a['nodes'][at[n['name']]]
        for k, z in (('translation', (0, 0, 0)), ('rotation', (0, 0, 0, 1))):
            u, v = np.array(n.get(k, z)), np.array(o.get(k, z))
            assert min(abs(u - v).max(), abs(u + v).max() if k == 'rotation' else 9) < 1e-4, ('repos différent', n['name'], k)
    blob, views, accs = bytearray(), [], []

    def view(j, buf, i):
        v = dict(j['bufferViews'][i])
        s = v.get('byteOffset', 0)
        blob.extend(b'\0' * (-len(blob) % 4))
        v['byteOffset'], v['buffer'] = len(blob), 0
        blob.extend(buf[s:s + v['byteLength']])
        views.append(v)
        return len(views) - 1

    def take(j, buf, memo, i):
        if i not in memo:
            c = dict(j['accessors'][i])
            c['bufferView'] = view(j, buf, c['bufferView'])
            accs.append(c)
            memo[i] = len(accs) - 1
        return memo[i]
    ma, mb = {}, {}
    for m in a['meshes']:
        for p in m['primitives']:
            p['attributes'] = {k: take(a, ab, ma, i) for k, i in p['attributes'].items()}
            if 'indices' in p:
                p['indices'] = take(a, ab, ma, p['indices'])
    for s in a.get('skins', []):
        s['inverseBindMatrices'] = take(a, ab, ma, s['inverseBindMatrices'])
    for i in a.get('images', []):
        i['bufferView'] = view(a, ab, i['bufferView'])
    for an in b['animations']:
        for s in an['samplers']:
            s['input'], s['output'] = take(b, bb, mb, s['input']), take(b, bb, mb, s['output'])
        for c in an['channels']:
            c['target']['node'] = at[b['nodes'][c['target']['node']]['name']]
    blob.extend(b'\0' * (-len(blob) % 4))
    a.update(animations=b['animations'], accessors=accs, bufferViews=views, buffers=[{'byteLength': len(blob)}])
    t = json.dumps(a, separators=(',', ':'), ensure_ascii=False).encode()
    t += b' ' * (-len(t) % 4)
    with open(out, 'wb') as f:
        f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(t) + len(blob)) + struct.pack('<I4s', len(t), b'JSON') + t + struct.pack('<I4s', len(blob), b'BIN\0') + blob)


def refresh(mod, only=None):
    """Recalcule les clips d'un modèle déjà construit. only : noms à garder, pour un essai rapide."""
    from . import bake
    name = mod.__name__.split('.')[-1]
    got = mod.skel()
    got = got if isinstance(got, tuple) else (got,)
    arm = got[0].armature(name)
    for n, (d, f, l) in mod.clips(*got).items():
        if not only or n in only:
            write_clip(arm, got[0], n, d, f, l)
    path, keep = os.path.join(bake.OUT, name + '.glb'), bake.OUT
    os.makedirs(bake.TMP, exist_ok=True)
    bake.OUT = bake.TMP
    try:
        bake.export(name, [arm, arm], 82)
    finally:
        bake.OUT = keep
    graft(path, os.path.join(bake.TMP, name + '.glb'), path)
    bake.log(name, 'clips regreffés', f'{os.path.getsize(path) / 1e6:.2f} Mo')
