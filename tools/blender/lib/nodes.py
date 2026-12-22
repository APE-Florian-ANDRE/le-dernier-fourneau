"""Petit langage d'expressions au-dessus des nœuds de shader : a * 2 + noise(...)"""
import bpy


class X:
    """Socket de sortie avec opérateurs."""
    def __init__(s, g, sock):
        s.g, s.sock = g, sock

    def _m(s, op, *a, clamp=False):
        n = s.g.nt.nodes.new('ShaderNodeMath')
        n.operation = op
        n.use_clamp = clamp
        for i, v in enumerate(a):
            s.g.plug(n.inputs[i], v)
        return X(s.g, n.outputs[0])

    def __add__(s, o): return s._m('ADD', s, o)
    __radd__ = __add__
    def __sub__(s, o): return s._m('SUBTRACT', s, o)
    def __rsub__(s, o): return s._m('SUBTRACT', o, s)
    def __mul__(s, o): return s._m('MULTIPLY', s, o)
    __rmul__ = __mul__
    def __truediv__(s, o): return s._m('DIVIDE', s, o)
    def __pow__(s, o): return s._m('POWER', s, o)
    def __neg__(s): return s._m('MULTIPLY', s, -1.0)
    def abs(s): return s._m('ABSOLUTE', s)
    def sat(s): return s._m('ADD', s, 0.0, clamp=True)
    def min(s, o): return s._m('MINIMUM', s, o)
    def max(s, o): return s._m('MAXIMUM', s, o)
    def sin(s): return s._m('SINE', s)
    def sqrt(s): return s._m('SQRT', s.max(0.0))
    def fract(s): return s._m('FRACT', s)
    def floor(s): return s._m('FLOOR', s)

    def step(s, a, b):
        """Passage lissé : 0 sous a, 1 au-dessus de b (a > b inverse)."""
        n = s.g.nt.nodes.new('ShaderNodeMapRange')
        n.interpolation_type = 'SMOOTHSTEP'
        lo, hi, x, y = (a, b, 0.0, 1.0) if a < b else (b, a, 1.0, 0.0)
        s.g.plug(n.inputs['Value'], s)
        for k, v in zip(('From Min', 'From Max', 'To Min', 'To Max'), (lo, hi, x, y)):
            n.inputs[k].default_value = v
        return X(s.g, n.outputs[0])


class G:
    def __init__(s, name):
        old = bpy.data.materials.get(name)
        if old:
            bpy.data.materials.remove(old)
        s.mat = bpy.data.materials.new(name)
        s.mat.use_nodes = True
        s.nt = s.mat.node_tree
        s.nt.nodes.clear()
        tc = s.nt.nodes.new('ShaderNodeTexCoord')
        s.P = X(s, tc.outputs['Object'])
        uv = s.nt.nodes.new('ShaderNodeUVMap')
        uv.uv_map = 'duv'
        s.D = X(s, uv.outputs[0])
        s.u, s.v, _ = s.xyz(s.D)
        s.x, s.y, s.z = s.xyz(s.P)
        s._c = {}

    def plug(s, inp, v):
        if isinstance(v, X):
            s.nt.links.new(v.sock, inp)
        elif v is not None:
            if isinstance(v, (tuple, list)) and len(v) == 3 and len(getattr(inp, 'default_value', v)) == 4:
                v = (*v, 1)
            inp.default_value = v

    def new(s, kind, out=0, props=None, **inp):
        n = s.nt.nodes.new(kind)
        for k, v in (props or {}).items():
            setattr(n, k, v)
        for k, v in inp.items():
            s.plug(n.inputs[k.replace('_', ' ')], v)
        return X(s, n.outputs[out])

    def xyz(s, v):
        n = s.nt.nodes.new('ShaderNodeSeparateXYZ')
        s.plug(n.inputs[0], v)
        return [X(s, o) for o in n.outputs]

    def vec(s, x=0.0, y=0.0, z=0.0):
        n = s.nt.nodes.new('ShaderNodeCombineXYZ')
        for i, v in enumerate((x, y, z)):
            s.plug(n.inputs[i], v)
        return X(s, n.outputs[0])

    def scale(s, v, k):
        n = s.nt.nodes.new('ShaderNodeVectorMath')
        n.operation = 'MULTIPLY'
        s.plug(n.inputs[0], v)
        n.inputs[1].default_value = k if isinstance(k, (tuple, list)) else (k, k, k)
        return X(s, n.outputs[0])

    def warp(s, v, amt, scale):
        a = s.new('ShaderNodeTexNoise', 1, Vector=v, Scale=scale, Detail=3.0)
        n = s.nt.nodes.new('ShaderNodeVectorMath')
        n.operation = 'MULTIPLY_ADD'
        s.plug(n.inputs[0], a)
        n.inputs[1].default_value = (amt,) * 3
        s.plug(n.inputs[2], v)
        return X(s, n.outputs[0])

    def noise(s, scale, detail=4.0, rough=0.55, dist=0.0, vec=None):
        return s.new('ShaderNodeTexNoise', 0, Vector=vec or s.P, Scale=float(scale), Detail=float(detail),
                     Roughness=rough, Distortion=dist)

    def voro(s, scale, feature='F1', vec=None, rand=1.0, out=0):
        return s.new('ShaderNodeTexVoronoi', out, {'feature': feature}, Vector=vec or s.P, Scale=float(scale), Randomness=rand)

    def ao(s, d=0.05, samples=16):
        k = ('ao', d)
        if k not in s._c:
            s._c[k] = s.new('ShaderNodeAmbientOcclusion', 1, {'samples': samples}, Distance=d)
        return s._c[k]

    def edge(s, w=0.003):
        """0..1 sur les arêtes vives (écart entre normale biseautée et normale réelle)."""
        k = ('e', w)
        if k not in s._c:
            b = s.new('ShaderNodeBevel', 0, {'samples': 8}, Radius=w)
            geo = s.nt.nodes.new('ShaderNodeNewGeometry')
            n = s.nt.nodes.new('ShaderNodeVectorMath')
            n.operation = 'DOT_PRODUCT'
            s.nt.links.new(b.sock, n.inputs[0])
            s.nt.links.new(geo.outputs['Normal'], n.inputs[1])
            s._c[k] = (X(s, n.outputs['Value'])).step(0.995, 0.80)
        return s._c[k]

    def mix(s, a, b, f):
        n = s.nt.nodes.new('ShaderNodeMix')
        n.data_type = 'RGBA'
        n.clamp_factor = True
        s.plug(n.inputs[0], f)
        s.plug(n.inputs[6], a)
        s.plug(n.inputs[7], b)
        return X(s, n.outputs[2])

    def mulc(s, a, b, f=1.0):
        n = s.nt.nodes.new('ShaderNodeMix')
        n.data_type = 'RGBA'
        n.blend_type = 'MULTIPLY'
        s.plug(n.inputs[0], f)
        s.plug(n.inputs[6], a)
        s.plug(n.inputs[7], b)
        return X(s, n.outputs[2])

    def grey(s, v):
        return s.vec(v, v, v)

    def lerp(s, a, b, f):
        n = s.nt.nodes.new('ShaderNodeMix')
        s.plug(n.inputs[0], f)
        s.plug(n.inputs[2], a)
        s.plug(n.inputs[3], b)
        return X(s, n.outputs[0])

    def attr(s, name):
        n = s.nt.nodes.new('ShaderNodeAttribute')
        n.attribute_name = name
        return X(s, n.outputs['Fac'])

    def finish(s, color, rough, metal, height, emit=None, bevel=0.002, ao=0.12):
        """height en mètres. Prépare trois sorties cuisables."""
        nt = s.nt
        out = nt.nodes.new('ShaderNodeOutputMaterial')
        ec = nt.nodes.new('ShaderNodeEmission')
        s.plug(ec.inputs[0], color)
        eo = nt.nodes.new('ShaderNodeEmission')
        a = s.ao(ao, 16)
        r = rough if isinstance(rough, X) else X(s, s._val(rough))
        m = metal if isinstance(metal, X) else X(s, s._val(metal))
        s.plug(eo.inputs[0], s.vec(a ** 1.15, r.sat().max(0.08), m.sat()))
        ee = nt.nodes.new('ShaderNodeEmission')
        s.plug(ee.inputs[0], emit if emit is not None else (0, 0, 0))
        pb = nt.nodes.new('ShaderNodeBsdfPrincipled')
        if height is not None:
            b = nt.nodes.new('ShaderNodeBump')
            b.inputs['Distance'].default_value = 1.0
            b.inputs['Strength'].default_value = 1.0
            s.plug(b.inputs['Height'], height)
            if bevel:
                s.plug(b.inputs['Normal'], s.new('ShaderNodeBevel', 0, {'samples': 8}, Radius=bevel))
            nt.links.new(b.outputs[0], pb.inputs['Normal'])
        MODES[s.mat.name] = (nt, out, {'color': ec, 'orm': eo, 'normal': pb, 'emit': ee})
        s.mat['emits'] = emit is not None
        return s.mat

    def _val(s, v):
        n = s.nt.nodes.new('ShaderNodeValue')
        n.outputs[0].default_value = v
        return n.outputs[0]


MODES = {}


def set_mode(mats, mode):
    for m in mats:
        nt, out, d = MODES[m.name]
        nt.links.new(d[mode].outputs[0], out.inputs[0])
