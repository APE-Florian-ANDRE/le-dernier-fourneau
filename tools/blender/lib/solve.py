"""Résolution des poses : cinématique directe et inverse sur des transformations « repos → pose »."""
import math
import numpy as np
from .rig import unit


def rx(e):
    """Euler XYZ en degrés (axes de l'armature) -> 3x3. +X penche en avant (vers -Y)."""
    a, b, c = (math.radians(float(v)) for v in e)
    a = a
    ca, sa, cb, sb, cc, sc = math.cos(a), math.sin(a), math.cos(b), math.sin(b), math.cos(c), math.sin(c)
    X = np.array([[1, 0, 0], [0, ca, -sa], [0, sa, ca]])
    Y = np.array([[cb, 0, sb], [0, 1, 0], [-sb, 0, cb]])
    Z = np.array([[cc, -sc, 0], [sc, cc, 0], [0, 0, 1]])
    return Z @ Y @ X


def about(p, Rm, t=(0, 0, 0)):
    M = np.eye(4)
    M[:3, :3] = Rm
    M[:3, 3] = np.asarray(p) - Rm @ np.asarray(p) + np.asarray(t)
    return M


def axang(k, a):
    k = unit(k)
    K = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]])
    return np.eye(3) + math.sin(a) * K + (1 - math.cos(a)) * K @ K


def swing(a, b):
    """Rotation minimale a -> b."""
    a, b = unit(a), unit(b)
    v = np.cross(a, b)
    s, c = np.linalg.norm(v), float(a @ b)
    if s < 1e-8:
        return np.eye(3)
    return axang(v / s, math.atan2(s, c))


def ap(M, p):
    return M[:3, :3] @ p + M[:3, 3]


def m2q(m):
    m = m[:3, :3]
    t = m.trace()
    if t > 0:
        s = math.sqrt(t + 1) * 2
        q = (0.25 * s, (m[2, 1] - m[1, 2]) / s, (m[0, 2] - m[2, 0]) / s, (m[1, 0] - m[0, 1]) / s)
    else:
        i = int(np.argmax(np.diag(m)))
        j, k = (i + 1) % 3, (i + 2) % 3
        s = math.sqrt(max(1 + m[i, i] - m[j, j] - m[k, k], 1e-12)) * 2
        q = [0, 0, 0, 0]
        q[0] = (m[k, j] - m[j, k]) / s
        q[i + 1] = 0.25 * s
        q[j + 1] = (m[j, i] + m[i, j]) / s
        q[k + 1] = (m[k, i] + m[i, k]) / s
    q = np.array(q)
    return q / np.linalg.norm(q)


def q2m(q):
    w, x, y, z = q / np.linalg.norm(q)
    return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y)],
                     [2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x)],
                     [2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)]])


def limb(Dp, a, b, c, target, pole, soft=0.985, ease=.06):
    """IK à deux os. a, b, c : repos ; Dp : parent ; pole : direction du pli. Renvoie (D_haut, D_bas, atteint)."""
    A = ap(Dp, a)
    l1, l2 = np.linalg.norm(b - a), np.linalg.norm(c - b)
    v = target - A
    d = np.linalg.norm(v)
    m = (l1 + l2)
    k = d / m
    if k > soft - ease:  # approche douce de l'extension complète
        x0 = soft - ease
        k = x0 + (soft - x0) * (1 - math.exp(-(k - x0) / (soft - x0)))
    d2 = max(k * m, abs(l1 - l2) * 1.02 + 1e-4)
    u = unit(v)
    C = A + u * d2
    ca = np.clip((l1 * l1 + d2 * d2 - l2 * l2) / (2 * l1 * d2), -1, 1)
    w = np.asarray(pole, float)
    w = w - u * (w @ u)
    w = unit(w)
    B = A + u * l1 * ca + w * l1 * math.sqrt(max(0, 1 - ca * ca))

    def bone(p0, p1, q0, q1, nr, np_):
        f0, f1 = unit(p1 - p0), unit(q1 - q0)
        n0, n1 = unit(nr - f0 * (nr @ f0)), unit(np_ - f1 * (np_ @ f1))
        Q = np.stack([f1, n1, np.cross(f1, n1)], 1) @ np.stack([f0, n0, np.cross(f0, n0)], 1).T
        M = np.eye(4)
        M[:3, :3] = Q
        M[:3, 3] = q0 - Q @ p0
        return M
    bend = b - (a + (c - a) * ((b - a) @ (c - a)) / ((c - a) @ (c - a)))
    n_rest = np.cross(unit(c - a), unit(bend)) if np.linalg.norm(bend) > 1e-4 else np.cross(unit(c - a), np.array([0, -1.0, 0]))
    n_pose = np.cross(u, w)
    return bone(a, b, A, B, n_rest, n_pose), bone(b, c, B, C, n_rest, n_pose), C


def twist_of(Rm, axis):
    """Angle de torsion de Rm autour de axis."""
    q = m2q(Rm)
    k = float(q[1:] @ unit(axis))
    return 2 * math.atan2(k, q[0])


def wrap(a):
    return (a + math.pi) % (2 * math.pi) - math.pi


# --- courbes ---
class Track:
    """Courbe cubique (tangentes de Catmull-Rom non uniformes). Une clé peut porter 'flat' (tangente nulle)."""
    def __init__(s, keys, period=None, quat=False):
        keys = sorted(keys, key=lambda k: k[0])
        s.t = np.array([k[0] for k in keys], float)
        s.v = np.array([np.atleast_1d(k[1]) for k in keys], float)
        s.flat = [len(k) > 2 and k[2] for k in keys]
        s.quat, s.T = quat, period
        if quat:
            for i in range(1, len(s.v)):
                if s.v[i] @ s.v[i - 1] < 0:
                    s.v[i] *= -1
        n = len(s.t)
        s.m = np.zeros_like(s.v)
        if n > 1:
            for i in range(n):
                if s.flat[i]:
                    continue
                if period:
                    tp, vp = (s.t[i - 1], s.v[i - 1]) if i else (s.t[-1] - period, s.v[-1])
                    tn, vn = (s.t[i + 1], s.v[i + 1]) if i < n - 1 else (s.t[0] + period, s.v[0])
                elif 0 < i < n - 1:
                    tp, vp, tn, vn = s.t[i - 1], s.v[i - 1], s.t[i + 1], s.v[i + 1]
                else:
                    continue
                if quat and vp @ vn < 0:
                    vp = -vp
                m = (vn - vp) / (tn - tp)
                if not quat:  # pas de tangente à travers un extremum
                    a, b = (s.v[i] - vp), (vn - s.v[i])
                    m = np.where(a * b <= 0, 0, np.sign(m) * np.minimum(np.abs(m), 3 * np.minimum(np.abs(a) / (s.t[i] - tp + 1e-9), np.abs(b) / (tn - s.t[i] + 1e-9))))
                s.m[i] = m

    def __call__(s, t):
        n = len(s.t)
        if n == 1:
            return s.v[0]
        if s.T:
            t = (t - s.t[0]) % s.T + s.t[0]
        elif t <= s.t[0]:
            return s.v[0]
        elif t >= s.t[-1]:
            return s.v[-1]
        i = int(np.searchsorted(s.t, t, 'right')) - 1
        j = i + 1
        if j >= n:
            t0, t1, v0, v1, m0, m1 = s.t[-1], s.t[0] + s.T, s.v[-1], s.v[0], s.m[-1], s.m[0]
        else:
            t0, t1, v0, v1, m0, m1 = s.t[i], s.t[j], s.v[i], s.v[j], s.m[i], s.m[j]
        if s.quat and v0 @ v1 < 0:
            v1, m1 = -v1, -m1
        h = t1 - t0
        u = (t - t0) / h
        r = (2 * u ** 3 - 3 * u ** 2 + 1) * v0 + (u ** 3 - 2 * u ** 2 + u) * h * m0 + (3 * u ** 2 - 2 * u ** 3) * v1 + (u ** 3 - u ** 2) * h * m1
        return r / np.linalg.norm(r) if s.quat else r
