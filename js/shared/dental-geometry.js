/**
 * Growth Genie — procedural dental geometry (PROTOTYPE ASSETS)
 * ------------------------------------------------------------------
 * Everything in this file is a *demonstration* asset generated from signed
 * distance functions (SDF) and polygonised with marching cubes at load time.
 * It is stylised and illustrative. It is NOT clinically or anatomically
 * accurate and must not be presented as such.
 *
 * Production path: replace each `build*()` call with a GLB loaded through
 * GLTFLoader (see README → "Swapping the prototype models"). Every consumer
 * only expects a THREE.BufferGeometry with position + normal attributes,
 * centred roughly on the origin, crown up (+Y), ~2 units tall.
 */
import * as THREE from 'three';
import { MarchingCubes } from 'three/addons/objects/MarchingCubes.js';

/* ---------- SDF primitives ---------- */
const clamp = (x, a, b) => Math.min(Math.max(x, a), b);
const len3 = (x, y, z) => Math.sqrt(x * x + y * y + z * z);

export function smin(a, b, k) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}
export function smax(a, b, k) { return -smin(-a, -b, k); }

function sdEllipsoid(px, py, pz, rx, ry, rz) {
  const k0 = len3(px / rx, py / ry, pz / rz);
  const k1 = len3(px / (rx * rx), py / (ry * ry), pz / (rz * rz));
  return k1 === 0 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
}
function sdSphere(px, py, pz, r) { return len3(px, py, pz) - r; }
function sdRoundBox(px, py, pz, bx, by, bz, r) {
  const qx = Math.abs(px) - bx, qy = Math.abs(py) - by, qz = Math.abs(pz) - bz;
  return len3(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r;
}
function sdCapsule(px, py, pz, ax, ay, az, bx, by, bz, r) {
  const pax = px - ax, pay = py - ay, paz = pz - az;
  const bax = bx - ax, bay = by - ay, baz = bz - az;
  const h = clamp((pax * bax + pay * bay + paz * baz) / (bax * bax + bay * bay + baz * baz), 0, 1);
  return len3(pax - bax * h, pay - bay * h, paz - baz * h) - r;
}
// Round cone (tapered capsule), after Inigo Quilez
function sdRoundCone(px, py, pz, ax, ay, az, bx, by, bz, r1, r2) {
  const bax = bx - ax, bay = by - ay, baz = bz - az;
  const l2 = bax * bax + bay * bay + baz * baz;
  const rr = r1 - r2, a2 = l2 - rr * rr, il2 = 1 / l2;
  const pax = px - ax, pay = py - ay, paz = pz - az;
  const y = pax * bax + pay * bay + paz * baz;
  const z = y - l2;
  const xx = pax * l2 - bax * y, xy = pay * l2 - bay * y, xz = paz * l2 - baz * y;
  const x2 = xx * xx + xy * xy + xz * xz;
  const y2 = y * y * l2, z2 = z * z * l2;
  const k = Math.sign(rr) * rr * rr * x2;
  if (Math.sign(z) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - r2;
  if (Math.sign(y) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1;
  return (Math.sqrt(x2 * a2 * il2) + y * rr) * il2 - r1;
}

/* ---------- Molar (stylised lower first molar, crown up) ---------- */
export const CEJ_Y = 0.06; // stylised cemento-enamel junction height

export function molarCrownSDF(x, y, z) {
  let d = sdEllipsoid(x, y - 0.4, z, 0.63, 0.36, 0.56);
  d = smin(d, sdRoundBox(x, y - 0.44, z, 0.3, 0.1, 0.26, 0.24), 0.1);
  // four cusps
  const cy = 0.66;
  d = smin(d, sdSphere(x - 0.28, y - cy, z - 0.22, 0.215), 0.1);
  d = smin(d, sdSphere(x + 0.28, y - cy, z - 0.22, 0.215), 0.1);
  d = smin(d, sdSphere(x - 0.26, y - cy + 0.025, z + 0.23, 0.2), 0.1);
  d = smin(d, sdSphere(x + 0.26, y - cy + 0.025, z + 0.23, 0.2), 0.1);
  // central fossa + grooves between cusps
  d = smax(d, -sdSphere(x, y - 0.95, z, 0.25), 0.1);
  d = smax(d, -sdCapsule(x, y, z, -0.75, 0.88, 0, 0.75, 0.88, 0, 0.065), 0.09);
  d = smax(d, -sdCapsule(x, y, z, 0, 0.88, -0.75, 0, 0.88, 0.75, 0.065), 0.09);
  return d;
}

export function molarSDF(x, y, z) {
  let d = molarCrownSDF(x, y, z);
  // cervical neck — narrower than the crown's height of contour
  d = smin(d, sdEllipsoid(x, y - 0.04, z, 0.45, 0.27, 0.39), 0.16);
  // two roots, wide bucco-lingually, bowing outward and curving in at the apex
  const zr = z * 0.8;
  const b = 0.11 * y * y;
  const r1 = sdRoundCone(x - b, y, zr, -0.24, -0.04, 0, -0.38, -1.08, 0.02, 0.215, 0.05) * 0.85;
  const r2 = sdRoundCone(x + b, y, zr, 0.24, -0.04, 0, 0.36, -1.04, -0.02, 0.215, 0.05) * 0.85;
  d = smin(d, smin(r1, r2, 0.04), 0.15);
  return d;
}
export const molarDentinSDF = (x, y, z) => molarSDF(x, y, z) + 0.085;
export function molarPulpSDF(x, y, z) {
  let d = sdEllipsoid(x, y - 0.24, z, 0.25, 0.13, 0.2);
  d = smin(d, sdSphere(x - 0.15, y - 0.36, z - 0.12, 0.06), 0.08);
  d = smin(d, sdSphere(x + 0.15, y - 0.36, z + 0.12, 0.06), 0.08);
  const b = 0.11 * y * y;
  d = smin(d, sdRoundCone(x - b, y, z, -0.2, 0.15, 0, -0.34, -0.95, 0.02, 0.07, 0.016), 0.08);
  d = smin(d, sdRoundCone(x + b, y, z, 0.2, 0.15, 0, 0.32, -0.92, -0.02, 0.07, 0.016), 0.08);
  return d;
}
// crown/root split along the stylised CEJ (gentle scallop)
const cej = (x, z) => CEJ_Y + 0.05 * Math.cos(x * 2.2) * (1 - Math.abs(z));
export const molarUpperSDF = (x, y, z) => smax(molarSDF(x, y, z), cej(x, z) - y, 0.02);
export const molarLowerSDF = (x, y, z) => smax(molarSDF(x, y, z), y - cej(x, z), 0.02);

/* Clear aligner tray section — a thin translucent shell over the crown */
export function alignerSDF(x, y, z) {
  const c = molarCrownSDF(x, y, z);
  let d = Math.abs(c - 0.05) - 0.022;
  d = smax(d, 0.2 - y, 0.04);
  return d;
}

/* ---------- Incisor (stylised maxillary central, crown up, labial +Z) ---------- */
export function incisorCrownSDF(x, y, z) {
  const t = clamp((y + 0.05) / 0.75, 0, 1);
  const w = 0.17 + 0.13 * Math.sqrt(t); // widens toward incisal edge
  const zb = z + 0.32 * x * x - 0.02; // labial curvature
  let d = sdEllipsoid(x, y - 0.36, zb, w, 0.5, 0.11 - 0.035 * t);
  d = smax(d, y - 0.8, 0.07); // incisal edge
  return d;
}
export function incisorSDF(x, y, z) {
  let d = incisorCrownSDF(x, y, z);
  d = smin(d, sdRoundCone(x, y, z, 0, 0.02, 0, 0, -1.02, -0.05, 0.135, 0.04), 0.14);
  return d;
}
/* Porcelain veneer — a thin labial shell (thickness exaggerated for legibility) */
export function veneerSDF(x, y, z) {
  const c = incisorCrownSDF(x, y, z);
  let d = Math.abs(c - 0.016) - 0.016;
  d = smax(d, -(z - 0.03 + 0.32 * x * x), 0.015); // labial half only
  d = smax(d, 0.06 - y, 0.03);
  return d;
}

/* ---------- Marching-cubes polygoniser ---------- */
const _mcCache = new Map();
/**
 * @param {(x:number,y:number,z:number)=>number} sdf
 * @param {{resolution?:number, center?:number[], half?:number}} opts
 * @returns {THREE.BufferGeometry}
 */
export function polygonize(sdf, { resolution = 64, center = [0, 0, 0], half = 1.2 } = {}) {
  let mc = _mcCache.get(resolution);
  if (!mc) {
    mc = new MarchingCubes(resolution, new THREE.MeshBasicMaterial(), false, false, 200000);
    _mcCache.set(resolution, mc);
  }
  mc.reset();
  mc.isolation = 0;
  const n = resolution, f = mc.field, hs = n / 2;
  const [cx, cy, cz] = center;
  for (let k = 0; k < n; k++) {
    const z = cz + ((k - hs) / hs) * half;
    for (let j = 0; j < n; j++) {
      const y = cy + ((j - hs) / hs) * half;
      const row = k * n * n + j * n;
      for (let i = 0; i < n; i++) {
        const x = cx + ((i - hs) / hs) * half;
        f[row + i] = -sdf(x, y, z); // positive inside
      }
    }
  }
  mc.update();
  const count = mc.count;
  const pos = new Float32Array(count * 3);
  const nor = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const a = i * 3;
    pos[a] = cx + mc.positionArray[a] * half;
    pos[a + 1] = cy + mc.positionArray[a + 1] * half;
    pos[a + 2] = cz + mc.positionArray[a + 2] * half;
    let nx = mc.normalArray[a], ny = mc.normalArray[a + 1], nz = mc.normalArray[a + 2];
    const l = Math.hypot(nx, ny, nz) || 1;
    nor[a] = nx / l; nor[a + 1] = ny / l; nor[a + 2] = nz / l;
  }
  // Make winding agree with normals (front faces outward)
  if (count >= 3) {
    let agree = 0;
    for (let t = 0; t < count; t += 3 * 40) {
      const a = t * 3;
      const e1x = pos[a + 3] - pos[a], e1y = pos[a + 4] - pos[a + 1], e1z = pos[a + 5] - pos[a + 2];
      const e2x = pos[a + 6] - pos[a], e2y = pos[a + 7] - pos[a + 1], e2z = pos[a + 8] - pos[a + 2];
      const fx = e1y * e2z - e1z * e2y, fy = e1z * e2x - e1x * e2z, fz = e1x * e2y - e1y * e2x;
      agree += Math.sign(fx * nor[a] + fy * nor[a + 1] + fz * nor[a + 2]);
    }
    if (agree < 0) {
      for (let t = 0; t < count; t += 3) {
        for (let c = 0; c < 3; c++) {
          const a = (t + 1) * 3 + c, b = (t + 2) * 3 + c;
          let s = pos[a]; pos[a] = pos[b]; pos[b] = s;
          s = nor[a]; nor[a] = nor[b]; nor[b] = s;
        }
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.computeBoundingSphere();
  return g;
}

/* ---------- Convenience builders (swap for GLB in production) ---------- */
export function buildMolarSet(quality = 1) {
  const r = (v) => Math.max(24, Math.round(v * quality));
  return {
    upper: polygonize(molarUpperSDF, { resolution: r(84), center: [0, 0.45, 0], half: 0.7 }),
    lower: polygonize(molarLowerSDF, { resolution: r(84), center: [0, -0.48, 0], half: 0.72 }),
    dentin: polygonize(molarDentinSDF, { resolution: r(64), center: [0, -0.1, 0], half: 1.05 }),
    pulp: polygonize(molarPulpSDF, { resolution: r(56), center: [0, -0.3, 0], half: 0.75 }),
  };
}
export function buildMolarWhole(quality = 1) {
  return polygonize(molarSDF, { resolution: Math.max(24, Math.round(100 * quality)), center: [0, -0.12, 0], half: 1.1 });
}
export function buildIncisorSet(quality = 1) {
  const r = (v) => Math.max(24, Math.round(v * quality));
  return {
    tooth: polygonize(incisorSDF, { resolution: r(80), center: [0, -0.12, 0], half: 1.0 }),
    veneer: polygonize(veneerSDF, { resolution: r(72), center: [0, 0.45, 0.05], half: 0.42 }),
  };
}
export function buildAligner(quality = 1) {
  return polygonize(alignerSDF, { resolution: Math.max(24, Math.round(80 * quality)), center: [0, 0.5, 0], half: 0.7 });
}

/* Implant fixture: threaded, tapered post (lathe) */
export function buildImplantGeometry() {
  const pts = [];
  const top = 0.0, bottom = -1.0, threads = 13;
  pts.push(new THREE.Vector2(0.0, top));
  pts.push(new THREE.Vector2(0.17, top));
  pts.push(new THREE.Vector2(0.185, top - 0.03));
  pts.push(new THREE.Vector2(0.185, top - 0.1));
  for (let i = 0; i <= threads * 2; i++) {
    const t = i / (threads * 2);
    const y = top - 0.12 - t * 0.8;
    const core = 0.15 - 0.05 * t * t;
    const r = i % 2 === 0 ? core : core + 0.045 * (1 - 0.4 * t);
    pts.push(new THREE.Vector2(r, y));
  }
  pts.push(new THREE.Vector2(0.07, bottom + 0.02));
  pts.push(new THREE.Vector2(0.0, bottom));
  const g = new THREE.LatheGeometry(pts, 72);
  g.computeVertexNormals();
  return g;
}
/* Abutment: tapered connector with a subtle collar */
export function buildAbutmentGeometry() {
  const pts = [
    new THREE.Vector2(0.0, 0.0), new THREE.Vector2(0.14, 0.0), new THREE.Vector2(0.2, 0.06),
    new THREE.Vector2(0.21, 0.1), new THREE.Vector2(0.17, 0.14), new THREE.Vector2(0.15, 0.42),
    new THREE.Vector2(0.12, 0.46), new THREE.Vector2(0.0, 0.47),
  ];
  const g = new THREE.LatheGeometry(pts, 48);
  g.computeVertexNormals();
  return g;
}

/**
 * Ribbon strip swept along a curve. uv.x runs along the ribbon (0→1),
 * uv.y across (0→1). Twist adds a slow organic torsion.
 */
export function buildRibbonGeometry(curve, { segments = 360, width = 0.34, twist = 1.4, up = new THREE.Vector3(0, 1, 0) } = {}) {
  const pos = [], uv = [], nor = [], idx = [];
  const p = new THREE.Vector3(), t = new THREE.Vector3(), b = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    curve.getPointAt(u, p);
    curve.getTangentAt(u, t);
    b.crossVectors(t, up).normalize();
    if (b.lengthSq() < 1e-6) b.set(1, 0, 0);
    n.crossVectors(b, t).normalize();
    const ang = Math.sin(u * Math.PI * 2) * twist * 0.5 + u * twist;
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const wx = b.x * ca + n.x * sa, wy = b.y * ca + n.y * sa, wz = b.z * ca + n.z * sa;
    const nx = n.x * ca - b.x * sa, ny = n.y * ca - b.y * sa, nz = n.z * ca - b.z * sa;
    const w = width * (0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, u * 1.15 + 0.05)));
    for (let s = 0; s < 2; s++) {
      const k = (s - 0.5) * w;
      pos.push(p.x + wx * k, p.y + wy * k, p.z + wz * k);
      nor.push(nx, ny, nz);
      uv.push(u, s);
    }
    if (i < segments) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/* Surface point sample (for scan / point-cloud effects) */
export function samplePoints(geometry, count = 6000, seed = 7) {
  const pos = geometry.attributes.position.array;
  const tris = pos.length / 9;
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const out = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const t = Math.floor(rnd() * tris) * 9;
    let u = rnd(), v = rnd();
    if (u + v > 1) { u = 1 - u; v = 1 - v; }
    for (let c = 0; c < 3; c++) out[i * 3 + c] = pos[t + c] + (pos[t + 3 + c] - pos[t + c]) * u + (pos[t + 6 + c] - pos[t + c]) * v;
  }
  return out;
}
