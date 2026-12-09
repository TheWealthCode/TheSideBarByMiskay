#!/usr/bin/env python3
"""
Generates public/models/short-rib-messy-burger.glb — a layered burger model, one named node per layer:

  bun_bottom · short_rib · coleslaw · cheese · bun_top · sesame · fries · fries_box

The model is procedural (no stock asset could be downloaded in the authoring sandbox). If you later get a scanned or
hand-modelled .glb, keep these node names and drop it in the same place; the scroll scene looks the layers up by name.

Run:  python3 scripts/build-burger-glb.py     (needs numpy)
"""
import json
import struct
import sys
from pathlib import Path

import numpy as np

rng = np.random.default_rng(7)
OUT = Path(__file__).resolve().parent.parent / "public" / "models" / "short-rib-messy-burger.glb"


def lin(r, g, b):
    """sRGB 0-1 -> linear (glTF vertex colours are linear)."""
    return np.array([r, g, b], dtype=np.float32) ** 2.2


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def normals_from(pos, idx):
    idx = np.asarray(idx).reshape(-1, 3)
    n = np.zeros_like(pos)
    tri = pos[idx]
    fn = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])
    for k in range(3):
        np.add.at(n, idx[:, k], fn)
    ln = np.linalg.norm(n, axis=1, keepdims=True)
    ln[ln == 0] = 1
    return (n / ln).astype(np.float32)


class Mesh:
    def __init__(self):
        self.p, self.n, self.c, self.i = [], [], [], []
        self.count = 0

    def add(self, pos, nor, col, idx):
        self.p.append(np.asarray(pos, np.float32))
        self.n.append(np.asarray(nor, np.float32))
        self.c.append(np.asarray(col, np.float32))
        self.i.append(np.asarray(idx, np.uint32) + self.count)
        self.count += len(pos)

    def arrays(self):
        return np.concatenate(self.p), np.concatenate(self.n), np.concatenate(self.c), np.concatenate(self.i).reshape(-1)


def rot_matrix(ax, ay, az):
    cx, sx, cy, sy, cz, sz = np.cos(ax), np.sin(ax), np.cos(ay), np.sin(ay), np.cos(az), np.sin(az)
    rx = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])
    ry = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
    rz = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    return ry @ rx @ rz


def lathe(profile, color_fn, segs=64, noise=0.0, seed=1):
    """Revolve [(r, y), ...] (ordered from the top axis outward and down) around Y."""
    prof = np.array(profile, np.float32)
    npf = len(prof)
    tang = np.zeros_like(prof)
    tang[1:-1] = prof[2:] - prof[:-2]
    tang[0] = prof[1] - prof[0]
    tang[-1] = prof[-1] - prof[-2]
    nrm2 = np.stack([-tang[:, 1], tang[:, 0]], 1)  # (nr, ny) outward for top->outward->down ordering
    nrm2 /= np.linalg.norm(nrm2, axis=1, keepdims=True) + 1e-9
    r = np.random.default_rng(seed)
    ang = np.linspace(0, 2 * np.pi, segs, endpoint=False)
    pos, nor, col = [], [], []
    wob = r.normal(size=(npf, segs)) * noise
    for a_i, a in enumerate(ang):
        ca, sa = np.cos(a), np.sin(a)
        for j in range(npf):
            rr, yy = prof[j]
            rr = max(rr + wob[j, a_i] * (rr > 0.01), 0)
            pos.append([rr * ca, yy + wob[j, (a_i + 7) % segs] * 0.5, rr * sa])
            nor.append([nrm2[j, 0] * ca, nrm2[j, 1], nrm2[j, 0] * sa])
            col.append(color_fn(prof[j, 0], prof[j, 1], nrm2[j, 1], a))
    idx = []
    for a_i in range(segs):
        b_i = (a_i + 1) % segs
        for j in range(npf - 1):
            v00, v01 = a_i * npf + j, a_i * npf + j + 1
            v10, v11 = b_i * npf + j, b_i * npf + j + 1
            idx += [v00, v01, v10, v10, v01, v11]
    return np.array(pos), np.array(nor), np.array(col), np.array(idx)


def ellipsoid(center, radii, rot, color, su=10, sv=7):
    pos, nor, col, idx = [], [], [], []
    for iv in range(sv + 1):
        v = np.pi * iv / sv
        for iu in range(su):
            u = 2 * np.pi * iu / su
            d = np.array([np.sin(v) * np.cos(u), np.cos(v), np.sin(v) * np.sin(u)])
            p = rot @ (d * radii) + center
            n = rot @ (d / radii)
            n /= np.linalg.norm(n)
            pos.append(p)
            nor.append(n)
            col.append(color)
    for iv in range(sv):
        for iu in range(su):
            a, b = iv * su + iu, iv * su + (iu + 1) % su
            c, d = (iv + 1) * su + iu, (iv + 1) * su + (iu + 1) % su
            idx += [a, c, b, b, c, d]
    return np.array(pos), np.array(nor), np.array(col), np.array(idx)


def tube(points, radius, color, sides=6):
    pts = np.array(points, np.float32)
    pos, nor, col, idx = [], [], [], []
    for k, p in enumerate(pts):
        t = pts[min(k + 1, len(pts) - 1)] - pts[max(k - 1, 0)]
        t /= np.linalg.norm(t) + 1e-9
        helper = np.array([0, 1, 0]) if abs(t[1]) < 0.9 else np.array([1, 0, 0])
        u = np.cross(t, helper)
        u /= np.linalg.norm(u)
        v = np.cross(t, u)
        for s in range(sides):
            a = 2 * np.pi * s / sides
            d = np.cos(a) * u + np.sin(a) * v
            taper = 1.0 if 0 < k < len(pts) - 1 else 0.7
            pos.append(p + d * radius * taper)
            nor.append(d)
            col.append(color)
    for k in range(len(pts) - 1):
        for s in range(sides):
            a, b = k * sides + s, k * sides + (s + 1) % sides
            c, d = (k + 1) * sides + s, (k + 1) * sides + (s + 1) % sides
            idx += [a, c, b, b, c, d]
    return np.array(pos), np.array(nor), np.array(col), np.array(idx)


def box(center, size, rot, color_fn):
    hx, hy, hz = np.array(size) / 2
    faces = [
        ((1, 0, 0), [(hx, -hy, -hz), (hx, hy, -hz), (hx, hy, hz), (hx, -hy, hz)]),
        ((-1, 0, 0), [(-hx, -hy, hz), (-hx, hy, hz), (-hx, hy, -hz), (-hx, -hy, -hz)]),
        ((0, 1, 0), [(-hx, hy, -hz), (-hx, hy, hz), (hx, hy, hz), (hx, hy, -hz)]),
        ((0, -1, 0), [(-hx, -hy, hz), (-hx, -hy, -hz), (hx, -hy, -hz), (hx, -hy, hz)]),
        ((0, 0, 1), [(hx, -hy, hz), (hx, hy, hz), (-hx, hy, hz), (-hx, -hy, hz)]),
        ((0, 0, -1), [(-hx, -hy, -hz), (-hx, hy, -hz), (hx, hy, -hz), (hx, -hy, -hz)]),
    ]
    pos, nor, col, idx = [], [], [], []
    for n, quad in faces:
        base = len(pos)
        for q in quad:
            local = np.array(q)
            pos.append(rot @ local + center)
            nor.append(rot @ np.array(n, float))
            col.append(color_fn(local))
        idx += [base, base + 1, base + 2, base, base + 2, base + 3]
    return np.array(pos), np.array(nor), np.array(col), np.array(idx)


# ───────────────────────── layers ─────────────────────────
meshes = {}

# --- bottom bun (brioche) ---
def bun_bottom_color(r, y, ny, a):
    if ny > 0.7:  # cut face: soft cream with a toasted ring
        ring = smooth(0.7, 1.05, r)
        return lin(0.96, 0.84, 0.58) * (1 - ring) + lin(0.82, 0.55, 0.24) * ring
    t = smooth(0.0, 0.3, y)
    return lin(0.70, 0.42, 0.17) * (1 - t) + lin(0.86, 0.60, 0.28) * t


m = Mesh()
m.add(*lathe([(0, 0.32), (0.55, 0.32), (0.98, 0.31), (1.07, 0.27), (1.12, 0.16), (1.09, 0.05), (0.96, 0.0), (0, 0.0)], bun_bottom_color, segs=64, noise=0.004, seed=2))
meshes["bun_bottom"] = (m, "bread")

# --- short rib: glazed mound + shredded strands ---
def mound_h(r):
    return 0.32 + 0.38 * np.cos(np.clip(r / 1.0, 0, 1) * np.pi / 2) ** 0.8


def rib_color(r, y, ny, a):
    return lin(0.22, 0.10, 0.05)


m = Mesh()
m.add(*lathe([(0, 0.70), (0.3, 0.68), (0.6, 0.61), (0.85, 0.50), (0.98, 0.40), (1.0, 0.32), (0, 0.32)], rib_color, segs=48, noise=0.02, seed=3))
for _ in range(95):
    r = 0.95 * np.sqrt(rng.random())
    a = rng.random() * 2 * np.pi
    c = np.array([r * np.cos(a), mound_h(r) + 0.01 + rng.random() * 0.05, r * np.sin(a)])
    rad = np.array([0.20 + rng.random() * 0.16, 0.055 + rng.random() * 0.03, 0.05 + rng.random() * 0.03])
    rot = rot_matrix(rng.normal() * 0.35, rng.random() * np.pi, rng.normal() * 0.35)
    shade = rng.random()
    base = lin(0.30 + 0.22 * shade, 0.13 + 0.10 * shade, 0.06 + 0.04 * shade)
    if rng.random() < 0.18:  # glossy glaze highlights
        base = lin(0.55, 0.28, 0.10)
    m.add(*ellipsoid(c, rad, rot, base))
meshes["short_rib"] = (m, "meat")

# --- coleslaw: tangle of creamy shreds ---
m = Mesh()
SLAW = [lin(0.96, 0.93, 0.80), lin(0.90, 0.92, 0.72), lin(0.99, 0.97, 0.88), lin(0.78, 0.86, 0.60), lin(0.86, 0.62, 0.40)]
SLAW_P = [0.38, 0.28, 0.2, 0.09, 0.05]
for _ in range(210):
    r = 0.98 * np.sqrt(rng.random())
    a = rng.random() * 2 * np.pi
    h = 0.74 + 0.22 * np.cos(r * np.pi / 2) ** 0.7 + rng.random() * 0.12
    c = np.array([r * np.cos(a), h, r * np.sin(a)])
    d = np.array([rng.normal(), rng.normal() * 0.25, rng.normal()])
    d /= np.linalg.norm(d)
    ln = 0.22 + rng.random() * 0.26
    bend = np.cross(d, [0, 1, 0]) * (rng.normal() * 0.05)
    pts = [c - d * ln / 2, c + bend + np.array([0, rng.normal() * 0.03, 0]), c + d * ln / 2]
    col = SLAW[rng.choice(len(SLAW), p=SLAW_P)]
    m.add(*tube(pts, 0.016 + rng.random() * 0.012, col, sides=5))
# creamy dressing blobs
for _ in range(26):
    r = 0.9 * np.sqrt(rng.random())
    a = rng.random() * 2 * np.pi
    c = np.array([r * np.cos(a), 0.86 + rng.random() * 0.16, r * np.sin(a)])
    m.add(*ellipsoid(c, np.array([0.09, 0.045, 0.09]) * (0.7 + rng.random()), np.eye(3), lin(1.0, 0.98, 0.9), su=8, sv=5))
meshes["coleslaw"] = (m, "slaw")

# --- melted cheese: drapes over the stack, drips at the edges ---
N = 56
HALF = 1.13
xs = np.linspace(-HALF, HALF, N)
gx, gz = np.meshgrid(xs, xs, indexing="ij")
d_inf = np.maximum(np.abs(gx), np.abs(gz)) / HALF
d_rad = np.sqrt(gx**2 + gz**2) / (HALF * np.sqrt(2))
surface = 1.02 + 0.015 * np.sin(gx * 9) * np.cos(gz * 7) - 0.26 * smooth(0.55, 1.0, d_inf) - 0.07 * smooth(0.72, 1.0, d_rad)
edge_t = np.where(np.abs(gx) > np.abs(gz), gz, gx) / HALF  # position along the nearest edge (-1..1)
for t0, depth, wid in [(-0.62, 0.20, 0.07), (-0.15, 0.12, 0.06), (0.30, 0.27, 0.08), (0.74, 0.16, 0.06)]:
    surface -= depth * np.exp(-((edge_t - t0) / wid) ** 2) * smooth(0.86, 1.0, d_inf)
surface -= 0.018 * np.sin(edge_t * 31) * smooth(0.9, 1.0, d_inf)  # scalloped edge
top = np.stack([gx, surface, gz], -1).reshape(-1, 3)
bot = top - np.array([0, 0.035, 0])
idx = []
for i in range(N - 1):
    for j in range(N - 1):
        a, b, c, d = i * N + j, i * N + j + 1, (i + 1) * N + j, (i + 1) * N + j + 1
        idx += [a, b, c, c, b, d]
idx = np.array(idx)
tn = normals_from(top, idx)
tn[tn[:, 1] < 0] *= -1
cheese_col = np.zeros((len(top), 3), np.float32)
dd = d_rad.reshape(-1)
for k in range(len(top)):
    cheese_col[k] = lin(1.0, 0.80, 0.30) * (1 - dd[k]) + lin(0.98, 0.62, 0.10) * dd[k]
cm = Mesh()
cm.add(top, tn, cheese_col, idx)
cm.add(bot, -tn, cheese_col * 0.9, idx[::-1].copy())
meshes["cheese"] = (cm, "cheese")

# --- top bun with glossy brioche dome ---
def bun_top_color(r, y, ny, a):
    if ny < -0.6:
        return lin(0.95, 0.82, 0.55)
    t = smooth(1.0, 1.9, y)
    base = lin(0.86, 0.58, 0.24) * (1 - t) + lin(0.60, 0.30, 0.09) * t
    return base * (0.92 + 0.08 * np.sin(a * 5 + y * 8))


m = Mesh()
m.add(*lathe([(0, 1.91), (0.35, 1.88), (0.62, 1.80), (0.86, 1.64), (1.03, 1.42), (1.12, 1.22), (1.14, 1.10), (1.08, 1.04), (0.9, 1.02), (0, 1.02)], bun_top_color, segs=72, noise=0.003, seed=5))
meshes["bun_top"] = (m, "bread_glaze")

# --- sesame seeds ---
m = Mesh()
for _ in range(80):
    a = rng.random() * 2 * np.pi
    t = rng.random() ** 0.8
    r = 0.72 * t
    y = 1.91 - 0.95 * (r / 1.03) ** 2.1 - 0.0
    # snap to the dome profile
    ys = np.interp(r, [0, 0.35, 0.62, 0.86, 1.03], [1.91, 1.88, 1.80, 1.64, 1.42])
    c = np.array([r * np.cos(a), ys + 0.012, r * np.sin(a)])
    n = np.array([np.cos(a) * r * 0.6, 1.0, np.sin(a) * r * 0.6])
    n /= np.linalg.norm(n)
    up = np.array([0, 1, 0])
    ax = np.cross(up, n)
    ang = np.arccos(np.clip(n[1], -1, 1))
    k = np.linalg.norm(ax)
    if k > 1e-6:
        ax /= k
        K = np.array([[0, -ax[2], ax[1]], [ax[2], 0, -ax[0]], [-ax[1], ax[0], 0]])
        R = np.eye(3) + np.sin(ang) * K + (1 - np.cos(ang)) * K @ K
    else:
        R = np.eye(3)
    R = R @ rot_matrix(0, rng.random() * np.pi, 0)
    m.add(*ellipsoid(c, np.array([0.05, 0.016, 0.027]), R, lin(0.97, 0.90, 0.72), su=8, sv=5))
meshes["sesame"] = (m, "seed")

# --- fries in a paper box, beside the burger ---
FX, FZ = 2.55, 0.0
m = Mesh()
for _ in range(34):
    x = FX + rng.uniform(-0.34, 0.34)
    z = FZ + rng.uniform(-0.2, 0.2)
    ln = rng.uniform(0.85, 1.25)
    tilt = np.array([rng.normal() * 0.09, 0, rng.normal() * 0.14])
    rot = rot_matrix(tilt[0], rng.random() * np.pi, tilt[2])
    cy = 0.28 + ln / 2 + rng.uniform(-0.05, 0.05)
    w = rng.uniform(0.062, 0.085)
    gold = rng.random()

    def fc(local, gold=gold, ln=ln):
        t = (local[1] / (ln / 2) + 1) / 2
        return lin(0.96, 0.74 + 0.08 * gold, 0.22 + 0.1 * gold) * (0.92 + 0.12 * t) + (lin(0.85, 0.55, 0.12) * 0.25 if t > 0.92 else 0)

    m.add(*box(np.array([x, cy, z]), (w, ln, w * rng.uniform(0.85, 1.1)), rot, fc))
meshes["fries"] = (m, "fries")

m = Mesh()
BW, BD, BH = 0.95, 0.62, 0.62


def tray_col(local):
    return lin(0.93, 0.90, 0.78)


# open paper box: 4 walls + base, slightly flared
for center, size in [
    ((FX, BH / 2, FZ - BD / 2), (BW, BH, 0.03)),
    ((FX, BH / 2, FZ + BD / 2), (BW, BH, 0.03)),
    ((FX - BW / 2, BH / 2, FZ), (0.03, BH, BD)),
    ((FX + BW / 2, BH / 2, FZ), (0.03, BH, BD)),
    ((FX, 0.015, FZ), (BW, 0.03, BD)),
]:
    m.add(*box(np.array(center), size, np.eye(3), tray_col))
meshes["fries_box"] = (m, "paper")

# ───────────────────────── glTF packing ─────────────────────────
MATERIALS = {
    "bread": dict(name="Bread", rough=0.62, metal=0.0),
    "bread_glaze": dict(name="BriocheGlaze", rough=0.34, metal=0.0),
    "meat": dict(name="GlazedShortRib", rough=0.38, metal=0.0),
    "slaw": dict(name="Coleslaw", rough=0.55, metal=0.0),
    "cheese": dict(name="MeltedCheese", rough=0.22, metal=0.0),
    "seed": dict(name="Sesame", rough=0.5, metal=0.0),
    "fries": dict(name="Fries", rough=0.6, metal=0.0),
    "paper": dict(name="PaperBox", rough=0.9, metal=0.0),
}
mat_keys = list(MATERIALS)

bin_parts, views, accessors, gl_meshes, nodes = [], [], [], [], []
offset = 0


def push(arr, target, comp_type, typ, minmax=False):
    global offset
    data = arr.tobytes()
    views.append({"buffer": 0, "byteOffset": offset, "byteLength": len(data), "target": target})
    acc = {"bufferView": len(views) - 1, "componentType": comp_type, "count": int(arr.shape[0] if arr.ndim > 1 else arr.shape[0]), "type": typ}
    if minmax:
        acc["min"] = [float(x) for x in arr.min(0)]
        acc["max"] = [float(x) for x in arr.max(0)]
    accessors.append(acc)
    bin_parts.append(data)
    offset += len(data)
    pad = (-len(data)) % 4
    if pad:
        bin_parts.append(b"\0" * pad)
        offset += pad
    return len(accessors) - 1


for name, (mesh, mat) in meshes.items():
    p, n, c, i = mesh.arrays()
    a_p = push(p.astype(np.float32), 34962, 5126, "VEC3", True)
    a_n = push(n.astype(np.float32), 34962, 5126, "VEC3")
    a_c = push(np.clip(c, 0, 1).astype(np.float32), 34962, 5126, "VEC3")
    a_i = push(i.astype(np.uint32), 34963, 5125, "SCALAR")
    accessors[a_i]["count"] = int(len(i))
    gl_meshes.append({"name": name, "primitives": [{"attributes": {"POSITION": a_p, "NORMAL": a_n, "COLOR_0": a_c}, "indices": a_i, "material": mat_keys.index(mat), "mode": 4}]})
    nodes.append({"name": name, "mesh": len(gl_meshes) - 1})

gltf = {
    "asset": {"version": "2.0", "generator": "sidebar build-burger-glb.py", "extras": {"title": "Short Rib Messy Burger (procedural)"}},
    "scene": 0,
    "scenes": [{"name": "Short Rib Messy Burger", "nodes": list(range(len(nodes)))}],
    "nodes": nodes,
    "meshes": gl_meshes,
    "materials": [
        {"name": MATERIALS[k]["name"], "doubleSided": True, "pbrMetallicRoughness": {"baseColorFactor": [1, 1, 1, 1], "metallicFactor": MATERIALS[k]["metal"], "roughnessFactor": MATERIALS[k]["rough"]}}
        for k in mat_keys
    ],
    "accessors": accessors,
    "bufferViews": views,
    "buffers": [{"byteLength": offset}],
}
js = json.dumps(gltf, separators=(",", ":")).encode()
js += b" " * ((-len(js)) % 4)
bn = b"".join(bin_parts)
bn += b"\0" * ((-len(bn)) % 4)
total = 12 + 8 + len(js) + 8 + len(bn)
OUT.parent.mkdir(parents=True, exist_ok=True)
with open(OUT, "wb") as f:
    f.write(struct.pack("<III", 0x46546C67, 2, total))
    f.write(struct.pack("<II", len(js), 0x4E4F534A))
    f.write(js)
    f.write(struct.pack("<II", len(bn), 0x004E4942))
    f.write(bn)

print(f"wrote {OUT} ({total/1024:.0f} KB)")
for name, (mesh, _) in meshes.items():
    print(f"  {name:11s} {mesh.count:6d} verts")
sys.exit(0)
