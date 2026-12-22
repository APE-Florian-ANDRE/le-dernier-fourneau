"""Modelage par champs de distance : on additionne des volumes fondus, puis maillage OpenVDB."""
import numpy as np
import openvdb
import bpy

BAND = 0.12


def v3(p):
    return np.array(p, dtype=np.float32)


def rot_to(axis_from, axis_to):
    """Matrice 3x3 qui amène axis_from sur axis_to."""
    a = v3(axis_from) / np.linalg.norm(axis_from)
    b = v3(axis_to) / np.linalg.norm(axis_to)
    v = np.cross(a, b)
    c = float(a @ b)
    if c < -0.9999:
        return -np.eye(3, dtype=np.float32)
    k = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]], dtype=np.float32)
    return np.eye(3, dtype=np.float32) + k + k @ k / (1 + c)


class Noise:
    """Bruit de valeur 3D lissé, périodique sur 64 cellules."""
    def __init__(self, seed=0):
        self.t = np.random.default_rng(seed).random((64, 64, 64), dtype=np.float32) * 2 - 1

    def __call__(self, P, freq=1.0, octaves=1, gain=0.5):
        out = np.zeros(P.shape[:-1], np.float32)
        amp = 1.0
        f = np.asarray(freq, dtype=np.float32)
        for o in range(octaves):
            q = P * f + 13.7 * o
            i = np.floor(q).astype(np.int32)
            u = q - i
            u = u * u * u * (u * (u * 6 - 15) + 10)
            i &= 63
            j = (i + 1) & 63
            t = self.t
            ux, uy, uz = u[..., 0], u[..., 1], u[..., 2]
            x0, y0, z0, x1, y1, z1 = i[..., 0], i[..., 1], i[..., 2], j[..., 0], j[..., 1], j[..., 2]
            a = t[x0, y0, z0] * (1 - ux) + t[x1, y0, z0] * ux
            b = t[x0, y1, z0] * (1 - ux) + t[x1, y1, z0] * ux
            c = t[x0, y0, z1] * (1 - ux) + t[x1, y0, z1] * ux
            d = t[x0, y1, z1] * (1 - ux) + t[x1, y1, z1] * ux
            out += amp * ((a * (1 - uy) + b * uy) * (1 - uz) + (c * (1 - uy) + d * uy) * uz)
            f = f * 2.03
            amp *= gain
        return out

    def ridge(self, P, freq, octaves=1):
        return 1 - np.abs(self(P, freq, octaves)) * 2


class Solid:
    def __init__(self, lo, hi, vox=0.006):
        self.lo = v3(lo)
        self.vox = vox
        self.n = np.ceil((v3(hi) - self.lo) / vox).astype(int) + 1
        self.d = np.full(self.n, BAND, np.float32)
        self.ax = [self.lo[i] + np.arange(self.n[i], dtype=np.float32) * vox for i in range(3)]

    def _sub(self, lo, hi):
        a = np.clip(np.floor((v3(lo) - self.lo) / self.vox).astype(int), 0, self.n)
        b = np.clip(np.ceil((v3(hi) - self.lo) / self.vox).astype(int) + 1, 0, self.n)
        s = tuple(slice(int(a[i]), int(b[i])) for i in range(3))
        if any(q.stop <= q.start for q in s):
            return None, None
        g = np.stack(np.meshgrid(*[self.ax[i][s[i]] for i in range(3)], indexing='ij'), -1)
        return s, g

    def _put(self, s, d, k, op):
        c = self.d[s]
        if op == 'sub':
            d = -d
        if k > 1e-6:
            if op == 'add':
                h = np.maximum(k - np.abs(c - d), 0) / k
                r = np.minimum(c, d) - h * h * k * 0.25
            else:
                h = np.maximum(k - np.abs(c - d), 0) / k
                r = np.maximum(c, d) + h * h * k * 0.25
        else:
            r = np.minimum(c, d) if op == 'add' else np.maximum(c, d)
        self.d[s] = r

    def cone(self, a, b, ra, rb, k=0.02, flat=None, op='add'):
        """Capsule conique. flat=(axe, facteur) écrase la section selon un axe (facteur < 1 = plus mince)."""
        a, b = v3(a), v3(b)
        r = max(ra, rb)
        pad = r + k + 3 * self.vox + (0.03 if op == 'add' else 0)
        s, g = self._sub(np.minimum(a, b) - pad, np.maximum(a, b) + pad)
        if s is None:
            return self
        ab = b - a
        t = np.clip(((g - a) @ ab) / max(float(ab @ ab), 1e-9), 0, 1)
        q = g - a - t[..., None] * ab
        if flat is not None:
            ax = v3(flat[0]) / np.linalg.norm(flat[0])
            q = q + (q @ ax)[..., None] * ax * (1 / flat[1] - 1)
        self._put(s, np.sqrt((q * q).sum(-1)) - (ra + (rb - ra) * t), k, op)
        return self

    def chain(self, pts, k=0.02, flat=None, op='add'):
        """pts : liste de (point, rayon)."""
        for (a, ra), (b, rb) in zip(pts[:-1], pts[1:]):
            self.cone(a, b, ra, rb, k, flat, op)
        return self

    def ell(self, c, r, k=0.02, rot=None, op='add', ex=0.0):
        """Ellipsoïde. rot : matrice 3x3 dont les colonnes sont les axes locaux."""
        c, r = v3(c), v3(r)
        pad = float(r.max()) + k + 3 * self.vox + 0.03
        s, g = self._sub(c - pad, c + pad)
        if s is None:
            return self
        q = g - c
        if rot is not None:
            q = q @ np.asarray(rot, np.float32)
        k0 = np.sqrt(((q / r) ** 2).sum(-1))
        k1 = np.sqrt(((q / (r * r)) ** 2).sum(-1)) + 1e-9
        self._put(s, k0 * (k0 - 1) / k1 - ex, k, op)
        return self

    def box(self, c, h, r=0.01, k=0.01, rot=None, op='add'):
        c, h = v3(c), v3(h)
        pad = float(np.linalg.norm(h)) + r + k + 3 * self.vox + 0.02
        s, g = self._sub(c - pad, c + pad)
        if s is None:
            return self
        q = g - c
        if rot is not None:
            q = q @ np.asarray(rot, np.float32)
        q = np.abs(q) - (h - r)
        d = np.sqrt((np.maximum(q, 0) ** 2).sum(-1)) + np.minimum(q.max(-1), 0) - r
        self._put(s, d, k, op)
        return self

    def revolve(self, prof, t, k=0.0):
        """Coque de révolution autour de Z : épaisseur t autour du profil [(r, z)]."""
        g = np.stack(np.meshgrid(*self.ax, indexing='ij'), -1)
        q = np.stack([np.hypot(g[..., 0], g[..., 1]), g[..., 2]], -1)
        d = np.full(q.shape[:-1], 9.0, np.float32)
        for a, b in zip(prof[:-1], prof[1:]):
            a, b = v3(a), v3(b)
            e = b - a
            u = np.clip(((q - a) @ e) / max(float(e @ e), 1e-9), 0, 1)
            d = np.minimum(d, np.sqrt(((q - a - u[..., None] * e) ** 2).sum(-1)))
        self._put((slice(None),) * 3, d - t, k, 'add')
        return self

    def cut(self, p, n, k=0.0, wob=None):
        """Retire ce qui se trouve du côté de la normale n. wob(P) décale le plan (bord déchiré)."""
        n = v3(n) / np.linalg.norm(n)
        g = np.stack(np.meshgrid(*self.ax, indexing='ij'), -1)
        d = (g - v3(p)) @ n
        if wob is not None:
            d = d + wob(g)
        self._put((slice(None),) * 3, -d, k, 'sub')
        return self

    def displace(self, fn, band=0.03):
        m = np.abs(self.d) < band
        i = np.nonzero(m)
        P = np.stack([self.ax[a][i[a]] for a in range(3)], -1)
        self.d[m] -= fn(P)
        return self

    def mirror(self):
        """Symétrise selon x (la grille doit être symétrique)."""
        self.d = np.minimum(self.d, self.d[::-1])
        return self

    def mesh(self, name, iso=0.0):
        g = openvdb.FloatGrid(BAND)
        g.copyFromArray(np.clip(self.d, -BAND, BAND))
        pts, quads = g.convertToQuads(iso)
        pts = pts * self.vox + self.lo
        me = bpy.data.meshes.new(name)
        q = quads[:, ::-1]
        me.vertices.add(len(pts))
        me.vertices.foreach_set('co', pts.astype(np.float32).ravel())
        me.loops.add(len(q) * 4)
        me.loops.foreach_set('vertex_index', q.astype(np.int32).ravel())
        me.polygons.add(len(q))
        me.polygons.foreach_set('loop_start', np.arange(0, len(q) * 4, 4, dtype=np.int32))
        me.update(calc_edges=True)
        me.validate()
        ob = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(ob)
        fix_normals(ob)
        return ob


def signed_volume(ob):
    me = ob.data
    me.calc_loop_triangles()
    n = len(me.loop_triangles)
    t = np.empty(n * 3, np.int32)
    me.loop_triangles.foreach_get('vertices', t)
    P = coords(ob)[t.reshape(-1, 3)]
    return float(np.einsum('ij,ij->i', P[:, 0], np.cross(P[:, 1], P[:, 2])).sum() / 6)


def fix_normals(ob):
    if signed_volume(ob) < 0:
        ob.data.flip_normals()
    ob.data.update()


def coords(ob):
    c = np.empty(len(ob.data.vertices) * 3, np.float32)
    ob.data.vertices.foreach_get('co', c)
    return c.reshape(-1, 3)


def set_coords(ob, c):
    ob.data.vertices.foreach_set('co', np.asarray(c, np.float32).ravel())
    ob.data.update()


def normals(ob):
    c = np.empty(len(ob.data.vertices) * 3, np.float32)
    ob.data.vertex_normals.foreach_get('vector', c)
    return c.reshape(-1, 3)


def push(ob, fn):
    """Sculpt par déplacement : fn(P, N) -> mètres le long de la normale."""
    P, N = coords(ob), normals(ob)
    set_coords(ob, P + N * np.asarray(fn(P, N), np.float32)[:, None])
    return ob


def smooth(ob, n=3, f=0.5):
    m = ob.modifiers.new('s', 'SMOOTH')
    m.iterations = n
    m.factor = f
    return apply(ob)


def apply(ob):
    dg = bpy.context.evaluated_depsgraph_get()
    ev = ob.evaluated_get(dg)
    me = bpy.data.meshes.new_from_object(ev, preserve_all_data_layers=True, depsgraph=dg)
    old = ob.data
    ob.modifiers.clear()
    ob.data = me
    bpy.data.meshes.remove(old)
    return ob


def tris(ob):
    ob.data.calc_loop_triangles()
    return len(ob.data.loop_triangles)


def decimate(ob, target):
    t = tris(ob)
    if t > target:
        m = ob.modifiers.new('d', 'DECIMATE')
        m.ratio = target / t
        m.use_collapse_triangulate = True
        apply(ob)
    return ob
