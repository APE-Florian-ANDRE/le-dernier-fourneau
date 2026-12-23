"""Oric vu de l'extérieur : forgeron massif, tablier de cuir brûlé, barbe courte, une seule épaulière, marteau à deux mains."""
import json
import math
import os
import struct
import numpy as np
import bpy
from mathutils import Matrix
from lib import bake, geo, mats, mats2, gear, body, rig, face, poil
from lib.bake import Kit
from lib.anim import _glb
from lib.clips import write_all
from lib.sdf import coords, decimate
from lib.solve import ap, m2q, q2m

from models import d_commun as dc

A = np.array

def corps():
    S = dc.squelette('poing', H=1.88, shoulder=1.13, hunch=.18, girth=1.14, stance=1.25, arm=1.05)
    F = face.Face(S, width=1.08, jaw=1.15, chin=1.15, nose=1.15, nosew=1.25, bridge=1.0, brow=1.4, cheek=.95, lips=.85, mouth=1.05, eye=.94, open=.80, age=.55, hollow=.15, browz=-.001, browh=1.2, tilt=.0)
    return S, F

def barbe(F):
    """Barbe drue taillée court : elle suit la mâchoire, moustache comprise."""
    b = poil.beard(F, .022, 1300, 1.0, seed=3)[0]
    T, rg = [], np.random.default_rng(8)
    for sx in (-1, 1):
        for i in range(5):
            q = i / 4
            T.append(face.lock(F.lay([(sx * (.004 + .006 * q), -.12, F.mz + .015), (sx * (.018 + .008 * q), -.115, F.mz + .009 - .003 * q), (sx * (.034 + .004 * q), -.10, F.mz - .010 - .010 * q)], .005), .0042, 4, .6, up=(0, -1, .2), pts=6))
    return b, geo.join(T, 'moustache')

def build():
    S, F = corps()
    J, H = S.j, S.H
    k = Kit('d_oric', 1536, S, 21500)
    m = dc.matieres()
    peau = mats2.skin('peau', (.40, .222, .150), age=.55, dirt=.45, red=.65, stubble_col=(.050, .030, .020))
    oeil = mats2.eye('oeil', (.085, .060, .032))
    poils = mats2.hair('poils', (.060, .034, .020), grey=.22, freq=1100)
    lin = mats.cloth('chemise', (.074, .026, .019), weave=190, soot=.5, mud=.1)
    toile = mats.cloth('chausses', (.050, .043, .038), weave=140, twill=True, soot=.5, mud=.6)
    tabl = mats.leather('tablier', (.070, .038, .022), wear=.8, soot=.55, mud=.35, edge=.005, burn=.8)
    cuir = mats.leather('cuir', (.045, .027, .018), wear=.8, soot=.4, mud=.6, edge=.004)
    plate = mats.iron('plates', (.155, .148, .14), rust=.35, wear=1.3, soot=.5, edge=.004, rough=.42)

    dc.tete(k, F, peau, oeil, poils)
    k.add(geo.xf(poil.cap(F, .0025, .070, -.060, 900, .0012, side=.010, freq=90), F.M), poils, 'head', keep=True)
    b, mo = barbe(F)
    k.add(geo.xf(b, F.M), poils, poil.beard_bind(F), it=1, keep=True)
    k.add(geo.xf(mo, F.M), poils, 'head', keep=True, it=0)

    sh = body.shirt(S, 1.06, .016, belly=.022, to=.42, tri=2400, amp=.009, seed=3)
    k.add(sh, lin, rig.UPPER, soft=.2, it=4)
    k.add(body.trousers(S, 1.02, .014, tri=1500, amp=.009, seed=8, to=.62), toile, rig.LOWER)
    dc.bottes(k, S, cuir, cuir, 1.12, .20, 760)
    # tablier : bavette, pan fendu, bretelles croisées, large ceinturon
    zb = J['hips'][2] + .040 * H
    bi = gear.bib(S, sh, zb - .01, J['chest'][2] + .060 * H, .165, .118, .007, .007, 13, 12)
    k.add(bi, tabl, ['hips', 'spine', 'chest'], den=1.1)
    pan = geo.join([body.skirt(S, zb + .02, .27 * H, .204, .238, arc, 17, 9, .007, .009, 5, .05, 5, sq=(1, .94), freq=8) for arc in ((-.27, .006), (-.004, .27))], 'pan')
    k.add(pan, tabl, dc.pan_bind(S, zb), it=2)
    k.add(body.skirt(S, zb + .01, .40 * H, .192, .232, (.26, .74), 22, 7, .006, .012, 6, .04, 9, sq=(1, .92), freq=7), lin, dc.pan_bind(S, zb), it=3)
    c = gear.belt(S, pan, zb + .012, .062, .008, inside=False)
    k.add(c[0], cuir, 'hips'); k.add(c[1:], m['laiton'], 'hips')
    t = body.bvh(sh)
    for sx in (-1, 1):
        top = J['chest'][2] + .055 * H
        q = geo.smooth_path([(sx * .102, -.6, top), (sx * .108, -.35, top + .10), (sx * .108, -.02, top + .5), (sx * .09, .35, top + .08), (-sx * .02, .6, top - .10), (-sx * .12, .6, zb + .04)], 30)
        q, nn = body.drape(t, q, lambda p: A([p[0] * .8, J['chest'][1], min(p[2], J['neck'][2] - .06)]), .008)
        k.add(geo.strap('bretelle', q, .040, .006, nn), cuir, ['hips', 'spine', 'chest', 'clavicle_l', 'clavicle_r'], it=3)
        k.add(dc.moitie(geo.rivet(q[0] + nn[0] * .006, nn[0], .013)), m['laiton'], 'chest')
    p, nn = body.onto(body.bvh(bi), (0, -1, J['chest'][2] + .018 * H), (0, 1, 0), .002)
    k.add(dc.flamme(p, nn, 1.1), m['laiton'], 'chest', den=1.3, keep=True)
    # pince de forge à droite, sacoche à rivets à gauche, coins
    for sg in (-1, 1):
        P = geo.smooth_path([(-.200 + sg * .012, -.115, zb + .12), (-.203 + sg * .007, -.118, zb + .08), (-.207 - sg * .012, -.120, zb + .02), (-.222 - sg * .016, -.120, zb - .20)], 12)
        k.add(geo.sweep('pince', P, [.0070, .0080, .0085] + [.0065] * 9, 6), plate, 'hips')
    pc, pr = gear.pouch(A([.222, -.05, zb - .06]), (1, -.3, 0), .095, .105, .055)
    k.add(pc, cuir, 'hips'); k.add(pr, m['laiton'], 'hips')
    # une seule épaulière, à gauche, tenue par une sangle
    for i, (ob, rv) in enumerate(gear.pauldron(S, 'l', 3, .126, 1.08, spread=100)):
        bd = {0: {'clavicle_l': .7, 'upperarm_l': .3}, 1: {'clavicle_l': .35, 'upperarm_l': .65}, 2: {'upperarm_l': 1.0}}[i]
        for o, mt in ((ob, plate), (dc.moitie(rv), m['laiton'])):
            k.add(o, mt, lambda P, bd=bd: dict(bd), it=0, den=1.1)
    for n in 'lr':
        g = dc.genouillere(S, n, .070)
        k.add(g, cuir, lambda P, n=n: {'thigh_' + n: .5, 'shin_' + n: .5}, it=0)
        k.add(body.wrap_strap(g, J['kn_' + n], (0, 0, 1), 0, 1, .022, .004, (0, 0, 0), 18, .003), cuir, lambda P, n=n: {'thigh_' + n: .5, 'shin_' + n: .5}, it=0)
    dc.membres(k, S, {**m, 'manche': lin}, peau, 1.12)
    finir(k, S, clips(S, F), [('come', 'chest', portefaix(S, sh)), ('gaspard', 'clavicle_r', passe_garde(S)), ('hersande', 'head', masque(F))], 74)

# ---- accessoires des champions : un nœud `acc_<id>` par champion, rigide sur un os, masqué par le jeu sauf pour le sien ----
def finir(k, S, clips, acc, quality, taille=512, tri=1100):
    """dc.finir, puis les accessoires, qui partagent un petit atlas. acc : [(id, os, [(maillage, matière)])]."""
    ka = Kit(k.name + '_acc', taille)
    for i, (_, _, pieces) in enumerate(acc):
        gros = [ob for ob, _ in pieces if bake.tris(ob) > 50]
        r = (tri - sum(bake.tris(ob) for ob, _ in pieces if ob not in gros)) / sum(map(bake.tris, gros))
        for ob in gros if r < 1 else ():
            decimate(ob, int(bake.tris(ob) * max(r, .3)))
        for ob, mt in pieces:   # écartés le temps de la cuisson : aucun ne fait d'ombre à l'autre
            ka.add(geo.xf(ob, geo.M4(p=(4 * i + 4, 0, 0))), mt)
    corps = bake.finish(k, lambda arm: write_all(arm, S, clips), quality=quality)
    arm, ob = corps.parent, ka.join()
    bake.atlas(ob, taille)
    fm = bake.final_material(ka.name, bake.bake(ob, ka.name, taille // 4 if bake.FAST else taille))
    me = ob.data
    me.materials.clear()
    me.materials.append(fm)
    me.polygons.foreach_set('material_index', np.zeros(len(me.polygons), np.int32))
    me.uv_layers.remove(me.uv_layers['duv'])
    me.attributes.remove(me.attributes['den'])
    sel = [corps, arm]
    for i, (n, os_, _) in enumerate(acc):
        o = geo.dup(ob)
        garde(o, np.abs(coords(o)[:, 0] - 4 * i - 4) < 2)
        o.name = o.data.name = 'acc_' + n
        b = arm.data.bones[os_]
        R = np.array(b.matrix_local) @ geo.M4(p=(0, b.length, 0))
        geo.xf(o, np.linalg.inv(R) @ geo.M4(p=(-4 * i - 4, 0, 0)))
        o.parent, o.parent_type, o.parent_bone = arm, 'BONE', os_
        o.matrix_parent_inverse, o.matrix_basis = Matrix(), Matrix()
        bake.log(o.name, 'triangles', bake.tris(o))
        sel.append(o)
    bpy.data.objects.remove(ob)
    bake.export(k.name, sel, quality)
    tasse(os.path.join(bake.OUT, k.name + '.glb'))


def tasse(chemin):
    """Rotations des clips et poids de la peau en entiers 16 bits normalisés (glTF de base) : deux fois moins lourds, à 0,01 degré près."""
    j, b = _glb(chemin)
    rot = {a['samplers'][c['sampler']]['output'] for a in j['animations'] for c in a['channels'] if c['target']['path'] == 'rotation'}
    poids = {p['attributes']['WEIGHTS_0'] for m in j['meshes'] for p in m['primitives'] if 'WEIGHTS_0' in p['attributes']}
    vues = {j['accessors'][i]['bufferView']: i for i in rot | poids if j['accessors'][i]['componentType'] == 5126}
    out = bytearray()
    for n, v in enumerate(j['bufferViews']):
        d = b[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]
        if n in vues:
            a = j['accessors'][vues[n]]
            assert len(d) == a['count'] * 16 and not a.get('byteOffset'), 'vue partagée'
            d, peau = np.frombuffer(d, '<f4').reshape(-1, 4), vues[n] in poids
            if peau:   # la somme reste exactement 1
                q = np.round(d * 65535).astype(np.int64)
                q[np.arange(len(q)), q.argmax(1)] += 65535 - q.sum(1)
            else:
                q = np.round(np.clip(d, -1, 1) * 32767)
            d = q.astype('<u2' if peau else '<i2').tobytes()
            a.update(componentType=5123 if peau else 5122, normalized=True)
            a.pop('min', None), a.pop('max', None)
        out.extend(b'\0' * (-len(out) % 4))
        v['byteOffset'], v['byteLength'] = len(out), len(d)
        out.extend(d)
    out.extend(b'\0' * (-len(out) % 4))
    j['buffers'] = [{'byteLength': len(out)}]
    t = json.dumps(j, separators=(',', ':'), ensure_ascii=False).encode()
    t += b' ' * (-len(t) % 4)
    with open(chemin, 'wb') as f:
        f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(t) + len(out)) + struct.pack('<I4s', len(t), b'JSON') + t + struct.pack('<I4s', len(out), b'BIN\0') + out)
    bake.log(os.path.basename(chemin), 'tassé', f'{os.path.getsize(chemin) / 1e6:.2f} Mo')


def garde(ob, k):
    """Ne garde que les sommets voulus."""
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.delete(bm, geom=[v for v, q in zip(bm.verts, k) if not q], context='VERTS')
    bm.to_mesh(ob.data)
    bm.free()


def tour(z, rx, ry, a0=0, a1=360, n=32, y=.012, ferme=False):
    """Arc horizontal autour de la tête, angle nul vers l'avant."""
    a = np.radians(np.linspace(a0, a1, n, endpoint=not ferme))
    return np.stack([np.sin(a) * rx, y - np.cos(a) * ry, np.broadcast_to(z, (n,)).astype(float)], 1)


def portefaix(S, sh):
    """Côme : crochets de portefaix, une couverture roulée qui dépasse des épaules et une caisse sanglée dessous."""
    J = S.j
    bois, drap = mats.wood('crochets', (.20, .115, .055), wear=.9, soot=.35), mats.cloth('couverture', (.215, .135, .062), weave=120, soot=.45, mud=.35)
    corde, cuir = mats.cloth('corde', (.26, .19, .11), weave=60, soot=.3, mud=.3), mats.leather('courroies', (.060, .034, .020), wear=.9, soot=.4)
    zn, t = J['neck'][2], body.bvh(sh)
    dos = max(h[0][1] for h in (body.onto(t, (x, 1, zn - d), (0, -1, 0)) for x in (-.12, 0, .12) for d in (.12, .22, .32)) if h) + .022
    P = []
    for sx in (-1, 1):
        P.append((geo.sweep('montant', geo.smooth_path([(sx * .150, dos + .01, zn - .46), (sx * .152, dos, zn - .15), (sx * .165, dos + .015, zn + .10), (sx * .185, dos + .05, zn + .25)], 8), [.017] * 7 + [.012], 7), bois))
        q = [(sx * .135, dos, zn - .02), (sx * .130, .02, zn + .5), (sx * .125, -.30, zn - .06), (sx * .140, -.6, zn - .22), (sx * .20, -.10, zn - .32), (sx * .150, dos, zn - .36)]
        q, nn = body.drape(t, geo.smooth_path(q, 20), lambda p: A([p[0] * .75, J['chest'][1], min(p[2], zn - .07)]), .012)
        P.append((geo.strap('courroie', q, .046, .008, nn), cuir))
    for z in (-.40, -.16, .07):
        P.append((geo.sweep('traverse', [(-.175, dos + .012, zn + z), (.175, dos + .012, zn + z)], .013, 6), bois))
    c = A([0, dos + .105, zn + .115])   # couverture roulée, bouts en spirale
    x = np.linspace(-.40, .40, 15)
    r = .092 - .010 * np.abs(x / .4) ** 6 + .003 * np.sin(x * 60) - .010 * np.exp(-((np.abs(x) - .20) / .018) ** 2)
    P.append((geo.sweep('rouleau', np.stack([x, np.full(15, c[1]), c[2] + .006 * np.cos(x * 9)], 1), r, 14), drap))
    for sx in (-1, 1):
        a = np.linspace(0, 4.4 * math.pi, 26)
        P.append((geo.sweep('spire', np.stack([np.full(26, sx * .402), c[1] + np.cos(a) * (.012 + .0050 * a), c[2] + np.sin(a) * (.012 + .0050 * a)], 1), .0065, 4), drap))
        a = np.linspace(0, 2 * math.pi, 14, endpoint=False)
        for d in (-.009, .009):
            P.append((geo.sweep('lien', np.stack([np.full(14, sx * .20 + d), c[1] + np.cos(a) * .087, c[2] + np.sin(a) * .087], 1), .0075, 5, closed=True), corde))
    P.append((geo.box('caisse', (0, dos + .095, zn - .150), (.150, .072, .130), .008), bois))
    for z in (-.215, -.085):
        P.append((geo.box('cerclage', (0, dos + .095, zn + z), (.155, .077, .014), .003, 1), cuir))
    return P


def passe_garde(S):
    """Gaspard : lourde spallière droite deux fois trempée, bleue puis paille, et sa haute plaque dressée contre le cou."""
    J = S.j
    bleu, paille = mats.steel('trempe_bleue', (.085, .112, .165), grime=.35, rough=.30, edge=.004, heat=.35, rust=.05), mats.bronze('trempe_paille', (.46, .27, .10), patina=.15, soot=.25, edge=.003)
    P = []
    for i, (ob, rv) in enumerate(gear.pauldron(S, 'r', 3, .136, 1.12, spread=112, ridge=.010, thick=.008)):
        P += [(ob, paille if i == 1 else bleu), (rv, paille)]
    sh = J['sh_r'] + A([.055, .004, .085])
    a = np.radians(np.linspace(-68, 68, 17))
    q = np.linspace(0, 1, 6)
    haut = .175 - .055 * np.abs(np.linspace(-1, 1, 17)) ** 1.6
    R_ = lambda u, off=0: np.stack([sh[0] + .135 - (.150 + .035 * u + off) * np.cos(a), sh[1] + (.150 + .02 * u) * np.sin(a) * 1.10, sh[2] - .035 + haut * u], 1)
    P.append((geo.outward(geo.grid('passe_garde', A([R_(u) for u in q]), thick=.009)), bleu))
    P.append((geo.sweep('ourlet', R_(1.0), .0095, 6), paille))
    P.append((geo.sweep('jonc', R_(.45, .004), .0055, 5), paille))
    b = R_(.18, .004)
    P += [(geo.rivet(b[i], (-math.cos(a[i]), math.sin(a[i]), 0), .011), paille) for i in (3, 6, 10, 13)]
    return P


def masque(F):
    """Hersande : masque de forge en deux tôles, fente aux yeux, et couronne de tisonniers."""
    fer, laiton = mats.iron('masque', (.055, .052, .052), rust=.16, wear=1.3, soot=.55, edge=.004, rough=.40), mats.bronze('tisons', (.62, .30, .085), patina=.10, soot=.30, edge=.002)
    P, n = [], 25
    a = np.linspace(-1, 1, n)
    arete = lambda k: k * np.exp(-(a * 88 / 8) ** 2)

    def tole(rows, arc, ar):
        R_ = []
        for z, rx, ry in rows:
            p = tour(z, rx, ry, -arc, arc, n)
            p[:, 1] -= arete(ar)
            R_.append(p)
        return geo.outward(geo.grid('tole', A(R_), thick=.004))
    P.append((tole([(-.010, .100, .131), (-.030, .106, .141), (-.055, .110, .143), (-.085, .108, .142), (-.115, .098, .138), (-.142, .080, .126), (-.160, .060, .108)], 92, .012), fer))
    P.append((tole([(.014, .099, .122), (.030, .100, .126), (.050, .099, .121), (.072, .096, .115)], 100, .007), fer))
    P.append((geo.box('nasal', (0, -.121, .002), (.0065, .006, .020), .002, 1), fer))
    for sx in (-1, 1):   # évents en éventail, rivets des tempes
        for i in range(4):
            q = math.radians(sx * (16 + 11 * i))
            c = lambda z, r: (math.sin(q) * r[0], .012 - math.cos(q) * r[1], z)
            P.append((geo.sweep('event', [c(-.062 - .004 * i, (.113, .146)), c(-.090 - .002 * i, (.110, .145)), c(-.112 + .003 * i, (.102, .142))], .0042, 5), laiton))
        for z in (-.028, .042):
            p = tour(z, .105, .138, sx * 78, sx * 78, 1)[0]
            P.append((geo.rivet(p, (sx, -.25, 0), .0075), laiton))
    P.append((geo.sweep('bandeau', tour(.070, .099, .120, n=30, ferme=True), .011, 6, sq=(.45, 1), up=(1, 0, .01), closed=True), laiton))
    for i in range(9):
        d = -100 + 25 * i
        h = .150 - .058 * abs(d / 100) ** 1.3
        b, m, e = (tour(z, x, y, d, d, 1)[0] for z, x, y in ((.050, .102, .124), (.070 + h * .55, .108, .130), (.070 + h, .122, .144)))
        P.append((geo.sweep('tisonnier', geo.smooth_path([b, m, e], 6), [.0085, .0085, .008, .0075, .0065, .002], 5), fer))
        P.append((geo.sweep('pointe', [m + (e - m) * .62, m + (e - m) * .80, e + (e - m) * .10], [.0090, .0098, .0015], 5), laiton))
    return [(geo.xf(ob, F.M), mt) for ob, mt in P]


def clips(S, F):
    H = S.H
    P = dc.Corps(S, 'poing', two=(.34, geo.R('Y', 20)))
    P.extra = {**F.extra(), **{'toe_' + n: orteils(S, n) for n in 'lr'}}
    P.tips = ((0, .775, 0, .012), (.14, .715, 0, .012), (-.14, .715, 0, .012), (0, -.29, 0, .02))
    z = S.j['chest'][2]
    W = (A([-.19, -.35, z - .22]), (.56, -.36, .74), (-.1, -1, -.35))
    L = (A([.30, -.24, z - .20]), (0, -1, .1), (.3, -.1, -1))
    m = dc.Gestes(P, W, L, H, feet=((.03, -.11, 0), (-.03, .11, 0)), fyaw=(12, -24), crouch=.030, lean=8, rest={'el_l': (1, .0, -.45), 'el_r': (-1, .10, -.50)})
    out = {'Idle': m.pose(3.2, blinks=(.9, 2.3), ks={'head': [(0, (0, 0, 0)), (1.6, (2, 0, -3))]})}
    out['Walk'] = m.gait(3.2, .60, .47, .095, bob=.014, sway=.014, twist=8, lean=10, arm=.012, drop=.052, roll=2.2, nod=1.3, pitch=(-12, 40))
    m.around(out, (2.8, .56), (3.0, .44), lift=.06, lean=7, arm=.006, drop=.052)
    m.pas_chasses(out, 3.0, .44)
    Wr = (A([-.20, -.35, z - .20]), (.52, -.44, .73), (-.1, -.95, -.45))
    out['Run'] = m.gait(6.4, .52, .30, .16, True, bob=.022, sway=.008, twist=10, lean=17, arm=.022, W=Wr, pitch=(-6, 50), drop=.060, width=.65, roll=2.2, nod=1.5)
    g = [(0, L), (1, L, True)]
    dur, w0, ac = .85, .40, .25
    C = lambda *a, **q: m.coup(dur, w0, ac, *a, g, av=.07, **q)
    out['Swing_Left'] = C((A([-.24, -.30, z + .10]), (-.66, .10, .74), (-.60, -.78, -.18)), (A([-.12, -.46, z + .02]), (.30, -.93, .14), (.95, .26, 0)), (A([-.02, -.46, z - .02]), (.86, -.50, .04), (.50, .86, 0)), (-30, 30), (-4, 10), glisse=(-.12, -.20, -.22))
    out['Swing_Right'] = C((A([.02, -.40, z + .06]), (.72, -.10, .68), (.10, -.98, -.10)), (A([-.12, -.46, z + .02]), (.30, -.93, .14), (-.95, -.26, 0)), (A([-.10, -.45, z - .02]), (-.70, -.71, .04), (-.71, .70, 0)), (28, -30), (2, 8), glisse=(-.12, -.20, -.22), retour=(A([-.17, -.48, z - .08]), (-.05, -.88, .46), (-.60, -.35, -.70)))
    out['Swing_Down'] = C((A([-.13, -.40, z + .46]), (-.05, .55, .83), (0, -.83, .55)), (A([-.14, -.43, z + .20]), (.25, -.83, .50), (0, -.50, -.86)), (A([-.15, -.42, z - .10]), (.30, -.90, -.30), (.05, .28, -.95)), (-12, 10), (-14, 20), glisse=(-.10, -.20, -.22))
    out['Swing_Up'] = C((A([-.10, -.37, z - .15]), (.12, -.74, -.66), (-.10, -.67, .73)), (A([-.13, -.43, z - .02]), (.28, -.95, .05), (0, .05, 1)), (A([-.08, -.44, z + .26]), (.16, -.35, .92), (.0, .92, .35)), (-20, 16), (12, -8), glisse=(-.18, -.20, -.18))
    est = (A([-.27, -.22, z - .04]), (.18, -.97, .10), (0, -.10, -1))
    out['Thrust'] = m.coup(.7, .40, .25, est, (A([-.15, -.41, z + .04]), (.25, -.96, .10), (0, -.10, -1)), (A([-.13, -.47, z + .06]), (.22, -.97, .12), (0, -.12, -1)), (-20, 20), (0, 10), g, jeu=((0, .02, 0), (0, 0, 0)), glisse=(-.10, -.17, -.19), av=.10)
    # Gardes : le manche barre le côté menacé.
    G = {'Left': ((A([.05, -.45, z - .12]), (.10, -.12, .99), (.25, -.96, -.14)), (2, 0, 8)), 'Right': ((A([-.25, -.37, z - .14]), (.06, -.12, .99), (-.15, -.98, -.11)), (2, 0, -10)),
         'Up': ((A([-.18, -.36, z + .34]), (.98, -.05, .16), (0, -.95, -.30)), (-3, 0, 0)), 'Down': ((A([-.18, -.40, z - .24]), (.97, -.10, -.18), (-.1, -.99, 0)), (10, 0, 0))}
    for n, (w, ch) in G.items():
        out['Guard_' + n] = m.pose(1.8, w, None, {'chest': ch, 'hip': (0, .01, -.024), 'head': (-ch[0] * .6, 0, -ch[2] * .7)}, blinks=(.9,), breath=.5, sway=.3, look=1)
    gw = (A([-.10, -.44, z - .10]), (.12, -.14, .98), (0, -.99, -.14))
    ch = (A([-.02, -.47, z - .06]), (.34, -.20, .92), (.1, -.97, -.24))
    out['Parry'] = m.keyed(.35, {'w': [(0, gw), (.14, m.dw(gw, (0, .015, -.005)), True), (.42, ch), (.58, m.dw(ch, (.01, 0, .01)), True), (1, W, True)],
        'chest': [(0, (3, 0, -8)), (.42, (2, 0, 13)), (.6, (2, 0, 14)), (1, (0, 0, 0), True)], 'hip': [(0, (0, .01, -.02)), (.42, (0, -.035, -.02)), (1, (0, 0, 0), True)],
        'head': [(0, (0, 0, 6)), (.42, (0, 0, -10)), (1, (0, 0, 0), True)], 'jaw': [(0, (0,)), (.4, (7,)), (1, (0,))]})
    b0 = (A([-.18, -.33, z + .00]), (.97, -.10, .20), (0, -.98, -.2))
    b1 = (A([-.18, -.52, z + .06]), (.97, -.10, .20), (0, -.98, -.2))
    out['Shove'] = m.keyed(.36, {'w': [(0, b0), (.22, b1), (.42, b1, True), (1, W, True)],
        'hip': [(0, (0, .015, -.02)), (.24, (0, -.085, -.035)), (.45, (0, -.085, -.035)), (1, (0, 0, 0), True)], 'spine': [(0, (0, 0, 0)), (.24, (8, 0, 0)), (.45, (8, 0, 0)), (1, (0, 0, 0), True)],
        'chest': [(0, (0, 0, 0)), (.24, (6, 0, 0)), (.45, (6, 0, 0)), (1, (0, 0, 0), True)], 'head': [(0, (0, 0, 0)), (.24, (-10, 0, 0)), (.45, (-10, 0, 0)), (1, (0, 0, 0), True)],
        'fr_r': [(0, (0, 0, 0)), (.24, (30, 0, 0)), (.5, (28, 0, 0)), (1, (0, 0, 0), True)], 'jaw': [(0, (0,)), (.2, (9,)), (1, (0,))]})
    m.sur = {'w': [(0, W), (.13, m.dw(W, (-.02, -.03, .09), (-14, 0, 10))), (.4, m.dw(W, (0, -.03, -.03), (8, 0, 5))), (.65, m.dw(W, (0, -.02, -.04), (10, 0, 2))), (1, W, True)]}
    out['Stagger'] = m.stagger(1.0)
    out['Dodge'] = m.esquive(.36, m.dw(W, (.02, -.01, .02), (-4, 0, 0)), L)
    ar = (A([-.23, -.33, z + .06]), (-.42, .04, .90), (-.5, -.80, -.25))
    out['Bow_Draw'] = m.keyed(.72, {'w': [(0, W), (.6, ar), (1, ar, True)], 'slide': [(0, (0,)), (.6, (-.10,)), (1, (-.10,), True)], 'chest': [(0, (0, 0, 0)), (.7, (0, 0, -16)), (1, (0, 0, -16), True)], 'head': [(0, (0, 0, 0)), (.7, (0, 0, 13)), (1, (0, 0, 13), True)]})
    out['Bow_Release'] = m.keyed(.3, {'w': [(0, ar), (1, W, True)], 'slide': [(0, (-.10,)), (1, (0,), True)], 'chest': [(0, (0, 0, -16)), (1, (0, 0, 0), True)], 'head': [(0, (0, 0, 13)), (1, (0, 0, 0), True)]})
    # L'enclume : le marteau s'abat au sol, impact à 0,42 s.
    q = .42 / .9
    co = dict(hip=(0, -.05, -.150), hipr=(14, 0, 0), spine=(20, 0, 0), chest=(20, 0, 0))
    so = m.monde((A([-.17, -.66, .60]), (.12, -.78, -.61), (0, .61, -.78)), **co)
    ha = (A([-.13, -.39, z + .47]), (-.03, .60, .80), (0, -.80, .60))
    ks = {n: [(0, (0, 0, 0)), (.28, h), (q, co[n]), (q + .14, co[n], True), (.80, A(co[n]) * .45), (1, (0, 0, 0), True)] for n, h in (('hip', (0, .03, .012)), ('hipr', (-3, 0, 0)), ('spine', (-10, 0, 0)), ('chest', (-14, 0, 0)))}
    out['Skill'] = m.keyed(.9, {'w': [(0, W), (.14, m.dw(W, (0, .0, .04), (-10, 0, 0))), (.26, ha), (.31, m.dw(ha, (0, .01, .01), (-4, 0, 0)), True), (q - .06, (A([-.06, -.46, z + .30]), (0, -.70, .71), (0, -.71, -.70))), (q, so), (q + .14, so, True), (1, W, True)],
        'slide': [(0, (0,)), (.32, (-.08,)), (q, (-.18,)), (q + .14, (-.18,)), (1, (0,), True)], **ks,
        'head': [(0, (0, 0, 0)), (.32, (12, 0, 0)), (q, (-22, 0, 0)), (q + .14, (-20, 0, 0)), (1, (0, 0, 0), True)], 'jaw': [(0, (0,)), (.3, (5,)), (q, (18,)), (.66, (8,)), (1, (0,))]})
    # Salut : marteau au sol à droite, poing gauche sur le cœur.
    pl = (A([-.36, -.22, z - .26]), (-.10, -.46, -.88), (.1, -.88, .46))
    co_ = (A([.085, -.262, z + .055]), (-.90, -.10, .42), (-.42, -.05, -.90))
    li = [(0, (1,)), (.14, (0,)), (.82, (0,)), (1, (1,), True)]
    out['Salute'] = m.keyed(1.7, {'w': [(0, W), (.26, pl), (.74, pl, True), (1, W, True)], 's': [(0, L), (.12, L), (.34, co_), (.70, co_, True), (.84, L), (1, L)], 'lh': li,
        'hip': [(0, (0, 0, 0)), (.26, (0, .03, .018)), (.76, (0, .03, .018)), (1, (0, 0, 0), True)], 'chest': [(0, (0, 0, 0)), (.26, (-3, 0, 0)), (.56, (7, 0, 0)), (.70, (6, 0, 0)), (1, (0, 0, 0), True)],
        'head': [(0, (0, 0, 0)), (.3, (-3, 0, 0)), (.56, (16, 0, 0)), (.70, (15, 0, 0)), (.86, (0, 0, 0)), (1, (0, 0, 0), True)]})
    vh = (A([-.20, -.28, z + .46]), (.90, -.05, .42), (0, -.99, -.10))
    out['Victory'] = m.keyed(2.6, {'w': [(0, W), (.10, m.dw(W, (0, 0, -.03), (6, 0, 0))), (.26, vh), (.38, m.dw(vh, (0, 0, -.07), (2, 0, 0))), (.50, vh), (.62, m.dw(vh, (0, 0, -.06), (2, 0, 0))), (.76, vh), (1, vh, True)],
        'hip': [(0, (0, 0, 0)), (.10, (0, .02, -.03)), (.26, (0, .02, .016)), (.38, (0, .02, -.004)), (.50, (0, .02, .016)), (1, (0, .02, .014), True)],
        'spine': [(0, (0, 0, 0)), (.28, (-6, 0, 0)), (1, (-5, 0, 0), True)], 'chest': [(0, (0, 0, 0)), (.28, (-9, 0, 0)), (.38, (-6, 0, 0)), (.50, (-10, 0, 0)), (1, (-7, 0, 0), True)],
        'head': [(0, (0, 0, 0)), (.28, (-5, 0, 0)), (.6, (-2, 0, 8)), (1, (-2, 0, -2), True)], 'jaw': [(0, (0,)), (.24, (14,)), (.52, (15,)), (.64, (3,)), (1, (3,), True)], 'lid': [(0, (0,)), (.70, (0,), True), (.73, (1,)), (.76, (0,), True), (1, (0,))]})
    # Défaite : à genou, les deux mains sur le manche planté tête en bas.
    ge = dict(hip=(0, .02, -.262), hipr=(7, 0, -8), spine=(11, 0, 0), chest=(11, 0, 0))
    ap_ = m.monde((A([-.12, -.66, .80]), (.05, .16, -.98), (.10, -.98, -.16)), **ge)
    out['Defeat'] = m.genou(2.4, [(.16, m.dw(W, (0, .0, -.04), (14, 0, 0))), (.42, ap_), (.58, ap_, True), (1, ap_, True)], [(1, L, True)], dos=(11, 0, 0), extra={'slide': [(0, (0,)), (.42, (-.22,)), (1, (-.22,), True)]})
    out['Death'] = mort(m, W, L)
    return out


def orteils(S, n):
    """Pied couché : la pointe de la botte suit le cou-de-pied au lieu de rester à plat (canal « pointe », 0 à 1)."""
    b = S.j['ball_' + n]

    def f(D, c):
        M, k = D['toe_' + n].copy(), float(np.atleast_1d(c.get('pointe', 0))[0])
        if k > 0:
            p, u, v = ap(M, b), m2q(M), m2q(D['foot_' + n])
            M[:3, :3] = q2m(u * (1 - k) + (v if u @ v > 0 else -v) * k)
            M[:3, 3] = p - M[:3, :3] @ b
        return M
    return f


def mort(m, W, L):
    """Chute de face du socle commun, reprise à partir des genoux : le corps finit à plat, joue et mains au sol, jambes allongées."""
    J, h = m.p.k.j, m.H
    z, cr = -J['hips'][2] / h, m.cr
    kn = z + J['kn_l'][2] / h * .98 + cr
    fin = dict(hip=(.02, -.27, z + .118 + cr), hipr=(86, 3, -4), spine=(1, 2, 0), chest=(1, 2, 0))
    tete = (5, 8, 62)
    sol = lambda p, y, x: m.monde((A(p), y, x), **fin, lk=0)
    gw = sol([-.42, -1.23, .07], (.30, -.95, 0), (-.95, -.30, 0))
    gs = sol([.44, -1.19, .07], (-.80, -.60, 0), (.60, -.80, -.05))
    tient = lambda t, v: [(t, v), (1, v, True)]
    m.sur = {
        'hip': [(0, (0, 0, 0)), (.10, (0, .04, -.02)), (.30, (.01, -.02, kn + .06)), (.36, (.01, -.03, kn)), (.42, (.01, -.03, kn + .012)), (.52, (.01, -.04, kn)), (.60, (.015, -.11, z + .27 + cr)), (.67, (.02, -.21, z + .19 + cr)), (.75, fin['hip']), (.80, A(fin['hip']) + (0, 0, .006))] + tient(.86, fin['hip']),
        'hipr': [(0, (0, 0, 0)), (.10, (-8, 0, 8)), (.34, (4, 0, 0)), (.52, (12, 3, -3)), (.66, (60, 4, -4)), (.75, A(fin['hipr']) + (1, 0, 0))] + tient(.85, fin['hipr']),
        'spine': [(0, (0, 0, 0)), (.10, (-12, 0, 8)), (.36, (14, 4, 0)), (.50, (4, -4, 0)), (.66, (0, 0, 0))] + tient(.78, fin['spine']),
        'chest': [(0, (0, 0, 0)), (.08, (-18, 0, 12)), (.36, (18, 6, 0)), (.50, (6, -6, 0)), (.66, (-6, 0, 0))] + tient(.77, fin['chest']),
        'head': [(0, (0, 0, 0)), (.08, (12, 0, 0)), (.18, (-20, 0, 8)), (.37, (26, 8, 4)), (.50, (14, -8, 0)), (.66, (-18, 0, 24)), (.76, A(tete) - (4, 0, 4))] + tient(.86, tete),
        'w': [(0, W), (.12, m.dw(W, (-.04, -.02, .04), (-6, 0, 12))), (.36, m.dw(W, (-.08, -.04, -.05), (10, 0, 14))), (.52, m.dw(W, (-.09, -.05, -.03), (6, 0, 16)))] + tient(.74, gw),
        's': [(0, L), (.12, m.dw(L, (.08, -.04, .12), (-20, 0, -20))), (.36, m.dw(L, (.07, -.02, -.06))), (.52, m.dw(L, (.05, -.08, 0)))] + tient(.74, gs),
        'foot_l': [(0, (0, 0, 0)), (.12, (0, 0, 0), True), (.24, (0, .15, .05)), (.35, (.01, .30, 0), True), (.55, (.01, .30, 0), True)] + tient(.76, (.05, .60, .055)),
        'foot_r': [(0, (0, 0, 0)), (.06, (0, .06, .04)), (.14, (0, .10, 0), True), (.22, (0, .10, 0), True), (.34, (0, .15, .03)), (.42, (0, .18, 0), True), (.55, (0, .18, 0), True)] + tient(.76, (-.06, .34, .055)),
        'fr_l': [(0, (0, 0, 0)), (.14, (0, 0, 0)), (.34, (74, 0, 0)), (.55, (74, 0, 0))] + tient(.77, (150, 0, 14)),
        'fr_r': [(0, (0, 0, 0)), (.18, (0, 0, 0)), (.40, (74, 0, 0)), (.55, (74, 0, 0))] + tient(.77, (146, 0, -20)),
        'pointe': [(0, (0,)), (.55, (0,), True)] + tient(.74, (1,))}
    return m.death_front(2.0)
