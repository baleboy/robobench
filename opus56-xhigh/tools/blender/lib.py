# Small modelling kit on top of bpy: lofts, plates, sweeps, pivots. World axes: X left(+)/right(-) of the robot, -Y front, Z up.
import bpy, math, sys
from math import cos, sin, pi, radians
from mathutils import Vector, Matrix

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)

MATS = {}
def mat(name):
    if name not in MATS:
        m = bpy.data.materials.new(name); MATS[name] = m
    return MATS[name]

PIV = {}
PMAP = {}   # pivot name -> function remapping world rest positions (proportion tuning)
def remap(piv, v):
    f = PMAP.get(piv); return f(Vector(v)) if f else Vector(v)
def pivot(name, pos, parent=None):
    pos = remap(name, pos)
    e = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(e)
    p = Vector(pos); PIV[name] = p
    if parent: e.parent = bpy.data.objects[parent]; e.location = p - PIV[parent]
    else: e.location = p
    return e

def mesh(name, verts, faces, m, parent, flip=False, smooth=32, mats=None, fmat=None):
    """verts in world coordinates (rest pose)."""
    o = PIV[parent]
    me = bpy.data.meshes.new(name)
    verts = [remap(parent, v) for v in verts]
    vs = [(v[0]-o.x, v[1]-o.y, v[2]-o.z) for v in verts]
    fs = [tuple(reversed(f)) for f in faces] if flip else faces
    me.from_pydata(vs, [], fs); me.validate(); me.update()
    if mats:
        for mm in mats: me.materials.append(mat(mm))
        for p, k in zip(me.polygons, fmat): p.material_index = k
    else: me.materials.append(mat(m))
    for p in me.polygons: p.use_smooth = True
    me.use_auto_smooth = True; me.auto_smooth_angle = radians(smooth)
    ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob)
    ob.parent = bpy.data.objects[parent]
    return ob

def recalc(ob):
    import bmesh
    bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(ob.data); bm.free(); return ob

def se(t, n):
    c, s = cos(t), sin(t); e = 2.0/n
    return (math.copysign(abs(c)**e, c), math.copysign(abs(s)**e, s))

def ring(sec, seg):
    """sec: dict(p=(x,y,z), a=half w, b=half d, n=exp, f=front depth scale, t=twist, ax=axis) -> ring in local XY plane"""
    x, y, z = sec['p']; a = sec['a']; b = sec.get('b', a); n = sec.get('n', 2.0); fr = sec.get('f', 1.0); tw = radians(sec.get('t', 0)); sk = sec.get('sk', 0); tilt = sec.get('tilt', 0)
    out = []
    for i in range(seg):
        t = 2*pi*i/seg; cx, cy = se(t, n); px, py = a*cx, b*cy
        if py < 0: py *= fr
        px += sk*py
        qx, qy = px*cos(tw)-py*sin(tw), px*sin(tw)+py*cos(tw)
        out.append(Vector((x+qx, y+qy, z + tilt*qy)))
    return out

def loft(name, secs, m, parent, seg=36, cap=(True, True), M=None, smooth=32, s=1, mats=None, band=None):
    """Stack of superellipse rings along Z (optionally moved by matrix M, mirrored by s=-1)."""
    vs, fs, fm = [], [], []
    for sec in secs: vs += ring(sec, seg)
    for k in range(len(secs)-1):
        for i in range(seg):
            j = (i+1) % seg; fs.append((k*seg+i, k*seg+j, (k+1)*seg+j, (k+1)*seg+i)); fm.append(band[k] if band else 0)
    if cap[0]: fs.append(tuple(reversed(range(seg)))); fm.append(band[0] if band else 0)
    if cap[1]: b = (len(secs)-1)*seg; fs.append(tuple(b+i for i in range(seg))); fm.append(band[-1] if band else 0)
    if M is not None: vs = [M @ v for v in vs]
    if s < 0: vs = [Vector((-v.x, v.y, v.z)) for v in vs]
    flip = (s < 0)
    return recalc(mesh(name, vs, fs, m, parent, flip, smooth, mats, fm if mats else None))

def poly_loft(name, polys, m, parent, cap=(True, True), M=None, smooth=25, s=1, mats=None, band=None):
    """polys: list of rings, each a list of 3D points, same count."""
    n = len(polys[0]); vs = [Vector(p) for r in polys for p in r]; fs = []; fm = []
    for k in range(len(polys)-1):
        for i in range(n):
            j = (i+1) % n; fs.append((k*n+i, k*n+j, (k+1)*n+j, (k+1)*n+i)); fm.append(band[k] if band else 0)
    if cap[0]: fs.append(tuple(reversed(range(n)))); fm.append(band[0] if band else 0)
    if cap[1]: b = (len(polys)-1)*n; fs.append(tuple(b+i for i in range(n))); fm.append(band[-1] if band else 0)
    if M is not None: vs = [M @ v for v in vs]
    if s < 0: vs = [Vector((-v.x, v.y, v.z)) for v in vs]
    return recalc(mesh(name, vs, fs, m, parent, False, smooth, mats, fm if mats else None))

def plate(name, pts, y0, y1, m, parent, s=1, inset=0.0, smooth=25, M=None, curve=0.0, edge=None):
    """2D outline (x,z) extruded along Y from y0 (front) to y1; `inset` chamfers the front; `curve` bends back with |x|."""
    c = Vector((sum(p[0] for p in pts)/len(pts), sum(p[1] for p in pts)/len(pts)))
    def rr(y, k):
        out = []
        for p in pts:
            q = Vector(p); d = (c-q); L = d.length or 1; q = q + d/L*k
            out.append((q.x, y + curve*q.x*q.x, q.y))
        return out
    if inset > 0:
        th = abs(y1-y0); sg = 1 if y1 > y0 else -1
        rings = [rr(y0, inset), rr(y0+sg*min(inset*.7, th*.4), 0), rr(y1, 0)]
        return poly_loft(name, rings, m, parent, s=s, smooth=smooth, M=M, mats=edge, band=[1, 1] if edge else None) if not edge else poly_loft(name, rings, m, parent, s=s, smooth=smooth, M=M)
    return poly_loft(name, [rr(y0, 0), rr(y1, 0)], m, parent, s=s, smooth=smooth, M=M)

def frame(d, up=Vector((0, 0, 1))):
    d = d.normalized(); u = up if abs(d.dot(up)) < .98 else Vector((0, 1, 0))
    x = u.cross(d).normalized(); y = d.cross(x).normalized(); return x, y

def sweep(name, path, m, parent, seg=16, s=1, smooth=35, up=(0, 0, 1), cap=(True, True), mats=None, band=None):
    """path: list of (point, half w, half h, exponent)."""
    P = [Vector(p[0]) for p in path]; rings = []
    for i, p in enumerate(path):
        d = (P[min(i+1, len(P)-1)] - P[max(i-1, 0)]); x, y = frame(d, Vector(up)); n = p[3] if len(p) > 3 else 2
        r = []
        for k in range(seg):
            cx, cy = se(2*pi*k/seg, n); r.append(P[i] + x*(p[1]*cx) + y*(p[2]*cy))
        rings.append(r)
    return poly_loft(name, rings, m, parent, cap=cap, smooth=smooth, s=s, mats=mats, band=band)

def T(x=0, y=0, z=0): return Matrix.Translation((x, y, z))
def R(ax, deg): return Matrix.Rotation(radians(deg), 4, ax)

def cyl(name, p0, p1, r0, r1, m, parent, seg=24, s=1, smooth=35, n=2, sq=1.0, cap=(True, True)):
    return sweep(name, [(p0, r0, r0*sq, n), (p1, r1, r1*sq, n)], m, parent, seg=seg, s=s, smooth=smooth, cap=cap)

def ball(name, c, r, m, parent, seg=28, rows=14, s=1, sc=(1, 1, 1), lo=-1.0, hi=1.0):
    secs = []
    for i in range(rows+1):
        h = lo + (hi-lo)*i/rows; a = math.asin(max(-1, min(1, h))) if False else (-pi/2 + (math.asin(lo)+pi/2) + (math.asin(hi)-math.asin(lo))*i/rows)
        secs.append(dict(p=(c[0], c[1], c[2]+r*sc[2]*sin(a)), a=max(1e-4, r*sc[0]*cos(a)), b=max(1e-4, r*sc[1]*cos(a))))
    return loft(name, secs, m, parent, seg=seg, s=s, smooth=60)

def box(name, c, d, m, parent, s=1, ch=0.0, M=None, top=1.0, topy=None):
    """chamfered (in plan) box, optionally tapered to `top`."""
    x, y, z = c; w, h, t = d[0]/2, d[1]/2, d[2]/2; topy = top if topy is None else topy
    def r(z, k, ky):
        a, b = w*k, h*ky
        if ch <= 0: return [(x-a, y-b, z), (x+a, y-b, z), (x+a, y+b, z), (x-a, y+b, z)]
        q = ch*min(k, ky); return [(x-a+q, y-b, z), (x+a-q, y-b, z), (x+a, y-b+q, z), (x+a, y+b-q, z), (x+a-q, y+b, z), (x-a+q, y+b, z), (x-a, y+b-q, z), (x-a, y-b+q, z)]
    return poly_loft(name, [r(z-t, 1, 1), r(z+t, top, topy)], m, parent, s=s, M=M)

def torus(name, c, R0, r, m, parent, axis='Y', seg=40, sub=12, s=1, sc=1.0):
    rings = []
    for i in range(seg+1):
        a = 2*pi*i/seg; rr = []
        for k in range(sub):
            b = 2*pi*k/sub; rad = R0 + r*cos(b); h = r*sin(b)*sc
            q = (rad*cos(a), h, rad*sin(a)) if axis == 'Y' else ((rad*cos(a), rad*sin(a), h) if axis == 'Z' else (h, rad*cos(a), rad*sin(a)))
            rr.append((c[0]+q[0], c[1]+q[1], c[2]+q[2]))
        rings.append(rr)
    return poly_loft(name, rings, m, parent, cap=(False, False), smooth=60, s=s)

def export(path):
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_yup=True, export_apply=True, export_texcoords=False, export_normals=True, export_materials='EXPORT', export_animations=False)
    print('EXPORTED', path, sum(len(o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'), 'faces')
