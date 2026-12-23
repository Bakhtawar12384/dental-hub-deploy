/* The braces film: where every tooth, bracket, wire and camera is at each moment. */
import { KINDS } from './shaders.js';
export const V = { add: (a, b) => a.map((v, i) => v + b[i]), mul: (a, s) => a.map((v) => v * s), sub: (a, b) => a.map((v, i) => v - b[i]), len: (a) => Math.hypot(...a), norm: (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); }, cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], mix: (a, b, t) => a.map((v, i) => v + (b[i] - v) * t) };
export const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sm = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
export const rot = (ax, a) => { const c = Math.cos(a), s = Math.sin(a); return ax === 'x' ? [[1, 0, 0], [0, c, -s], [0, s, c]] : ax === 'y' ? [[c, 0, s], [0, 1, 0], [-s, 0, c]] : [[c, -s, 0], [s, c, 0], [0, 0, 1]]; };
export const mm = (A, B) => A.map((r) => [0, 1, 2].map((j) => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j])), mv = (A, v) => A.map((r) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]);
export const D = Math.PI / 180;
// where the teeth start: sideways, towards the bite, towards the lip (mm), then turn, tip (degrees). Right to left as you look at it
const BENT_U = { '-3': [-.3, -.4, -.6, 10, 3], '-2': [1.5, -2.3, 2.3, -14, 9], '-1': [.7, .2, -1.7, 26, -9], '0': [.5, .3, .9, -17, 5], '1': [-.7, -.8, -.5, 14, -7], '2': [-.9, .1, 1.5, -26, 10], '3': [-.6, -1.6, .4, 18, -8], '4': [0, -.3, -.7, -9, 0] };
const BENT_L = { '-3': [.3, -.5, -.8, -10, 4], '-2': [.9, -.3, 1.7, 15, -10], '-1': [1.1, -1.0, -2.2, -24, 9], '0': [.3, .5, 1.1, 20, -6], '1': [-.3, -.6, -1.5, -18, 8], '2': [-1., .4, .8, 25, -9], '3': [-.8, -1.0, 1.5, -15, 8], '4': [0, 0, -.7, 9, 0] };
const arch = (Rx, Rz) => { const P = [], N = 600; let L = 0, prev = null; for (let i = 0; i <= N; i++) { const a = i / N * 1.62, p = [Rx * Math.sin(a), Rz * Math.cos(a) - Rz]; if (prev) L += Math.hypot(p[0] - prev[0], p[1] - prev[1]); P.push([L, a, ...p]); prev = p; } return (s) => { const q = Math.abs(s), i = Math.min(P.findIndex((e) => e[0] >= q) + 1 || N, N), e = P[i], a = e[1]; const n = V.norm([Math.sin(a) / Rx, 0, Math.cos(a) / Rz]); return { p: [Math.sign(s || 1) * e[2], e[3]], n: [Math.sign(s || 1) * n[0], n[2]] }; }; };
export const JAW = { u: { f: arch(27.5, 41), ks: [0, 1, 2, 3, 4, 5], z: 0, bent: BENT_U, torque: 7 }, l: { f: arch(25.2, 38), ks: [6, 7, 8, 9, 10, 11], z: -2.4, bent: BENT_L, torque: 5 } };
/* One mouth. crooked 1..0, bracket(i) -> {on, off, tie}, wire {on, off} */
export function mouth({ crooked = 1, open = .15, br = () => null, wire = null }) {
  const T = [], B = [], pts = { u: [], l: [] }; let n = 0;
  for (const j of ['u', 'l']) {
    const J = JAW[j], up = j === 'u', side = J.ks.length; let run = 0; const pos = [];
    J.ks.forEach((k) => { const w = KINDS[k][0] * .985; pos.push(run + w / 2); run += w; });
    const list = []; for (let i = side - 1; i >= 0; i--) list.push([-1, i]); for (let i = 0; i < side; i++) list.push([1, i]);
    list.forEach(([sd, i], m) => {
      const k = J.ks[i], [W, H, Dp] = KINDS[k], a = J.f(sd * pos[i]), key = String(sd < 0 ? -1 - i : i), b = (J.bent[key] || [0, 0, 0, 0, 0]).map((v, q) => v * crooked * (q < 3 ? .8 : .85));
      const yaw = Math.atan2(a.n[0], a.n[1]), step = i === 1 ? -.7 : i === 2 ? .35 : 0; // laterals sit a touch short, canines a touch long
      // local -> world: tooth axes, turned with the arch; upper teeth hang down
      let R = mm(rot('y', yaw + b[3] * D), mm(rot('x', J.torque * D * (up ? -1 : 1) * (i < 3 ? 1 : .2)), rot('z', (b[4] + (i < 3 ? -sd * 3 * (up ? 1 : -1) : 0)) * D)));
      if (up) R = mm(R, rot('z', Math.PI)); if (sd < 0) { /* mirror handled by symmetric shapes */ }
      const tan = [Math.cos(yaw), 0, -Math.sin(yaw)], out = [a.n[0], 0, a.n[1]], yo = (up ? 1 : -1) * (open + H + (up ? step * -1 : step * -1) * .0 + (up ? -1 : 1) * 0);
      let p = [a.p[0] * 1, 0, a.p[1] + J.z]; p = V.add(p, V.mul(out, -Dp * .42 + b[2])); p = V.add(p, V.mul(tan, b[0])); p[1] = yo - (up ? 1 : -1) * (b[1] + step);
      const c = [0, 1, 2].map((q) => [R[0][q], R[1][q], R[2][q]]); // rows of the inverse
      T.push(...c[0], p[0], ...c[1], p[1], ...c[2], k);
      const s = br(j, m, list.length, sd, i), prev = B.length;
      // bracket seat: middle of the crown, on the lip side
      const ty = KINDS[k][4], yb = Math.min(H * .62, H - (i > 2 ? 4.1 : 4.6) - step), cc = yb / H, zb = Dp * (ty === 0 ? .40 + .24 * cc - .5 * cc * cc : ty === 1 ? .41 + .32 * cc - .55 * cc * cc : .40 + .34 * cc - .42 * cc * cc) - .10, slope = Math.atan(-Dp / H * (ty === 0 ? .24 - cc : ty === 1 ? .32 - 1.1 * cc : .34 - .84 * cc)) / D;
      const Rb = mm(R, rot('x', -slope * D)), at = V.add(p, mv(R, [0, yb, zb])), zdir = mv(Rb, [0, 0, 1]);
      if (s) { const q = V.add(at, V.add(V.mul(zdir, s.off || 0), [0, (s.lift || 0), 0])); const Rs = s.spin ? mm(Rb, rot('z', s.spin)) : Rb; const cb = [0, 1, 2].map((e) => [Rs[0][e], Rs[1][e], Rs[2][e]]); B.push(...cb[0], q[0], ...cb[1], q[1], ...cb[2], q[2], s.on, s.tie || 0, p[2], 0); }
      else B.push(...new Array(12).fill(0), 0, 0, p[2], 0);
      const sg = up ? -1 : 1; pts[j].push(...[-1.45, 1.45].map((x) => V.add(at, mv(Rb, [x * sg, 0, 1.38])))); n++;
    });
  }
  const W = new Float32Array(512 * 4); let nw = 0;
  if (wire) for (const j of ['u', 'l']) {
    const P = pts[j], ideal = P; const cr = (a, b, c, d, t) => a.map((_, i) => .5 * (2 * b[i] + (c[i] - a[i]) * t + (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * t * t + (3 * b[i] - a[i] - 3 * c[i] + d[i]) * t * t * t));
    let first = true, last = 0, lp = null; for (let i = 0; i < ideal.length - 1; i++) { const st = i % 2 ? 9 : 2; for (let q = 0; q < st; q++) { const t = q / st, a = ideal[Math.max(i - 1, 0)], b = ideal[i], c = ideal[i + 1], d = ideal[Math.min(i + 2, ideal.length - 1)]; const pt = i % 2 ? cr(a, b, c, d, t) : V.mix(b, c, t); const x = (i + t) / (ideal.length - 1); if (x > wire) { if (last <= wire && !first) { const e = V.mix(lp, pt, (wire - last) / (x - last)); W.set([...e, 1], nw * 4); nw++; } last = x; continue; } W.set([...pt, first ? 0 : 1], nw * 4); first = false; nw++; last = x; lp = pt; } }
  }
  return { T: pad(T, 28 * 12), B: pad(B, 28 * 16), n, wire: W, nw, mode: 0, lo: [-31, -27, -30], hi: [31, 27, 12], vox: [310, 270, 210] };
}
export const pad = (a, n) => { const f = new Float32Array(n); f.set(a); return f; };
export const orbit = (yaw, pitch, dist, at) => ({ at, eye: [at[0] + Math.sin(yaw * D) * Math.cos(pitch * D) * dist, at[1] + Math.sin(pitch * D) * dist, at[2] + Math.cos(yaw * D) * Math.cos(pitch * D) * dist], focus: dist });
/* The cutaway: one tooth moving through bone. k = 0 start, 1 arrived */
function cutaway(k, power) {
  const T = [], B = [], P = [], ks = [7, 8, 9], X = [-7.3, 0, 7.4]; let old;
  ks.forEach((kd, i) => {
    const [W, H, Dp, , ty] = KINDS[kd], c = i === 1, ang = (c ? -13 * (1 - k) : 0) * D, a0 = -13 * D, x = X[i] + (c ? -1.7 * (1 - k) : 0), y = c ? -.25 * (1 - k) : 0, R = rot('z', ang);
    const row = [0, 1, 2].map((q) => [R[0][q], R[1][q], R[2][q]]); T.push(...row[0], x, ...row[1], y, ...row[2], kd);
    if (c) old = [X[1] - 1.7, -.25, 0, Math.cos(a0), Math.sin(a0), kd, power, 1, X[1], 0, 0, 0];
    const yb = 5.3, cc = yb / H, zb = Dp * (ty === 0 ? .40 + .24 * cc - .5 * cc * cc : ty === 1 ? .41 + .32 * cc - .55 * cc * cc : .40 + .34 * cc - .42 * cc * cc) - .1, Rb = mm(R, rot('x', -11 * D)), at = V.add([x, y, 0], mv(R, [0, yb, zb]));
    const cb = [0, 1, 2].map((e) => [Rb[0][e], Rb[1][e], Rb[2][e]]); B.push(...cb[0], at[0], ...cb[1], at[1], ...cb[2], at[2], 1, 1, 0, 0);
    P.push(V.add(at, mv(Rb, [-1.45, 0, 1.38])), V.add(at, mv(Rb, [1.45, 0, 1.38])));
  });
  P.unshift(V.add(P[0], [-8, 0, -1.2])); P.push(V.add(P[P.length - 1], [8, 0, -1.2]));
  const W = new Float32Array(2048); let n = 0; const cr = (a, b, c, d, t) => a.map((_, i) => .5 * (2 * b[i] + (c[i] - a[i]) * t + (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * t * t + (3 * b[i] - a[i] - 3 * c[i] + d[i]) * t * t * t));
  for (let i = 0; i < P.length - 1; i++) for (let q = 0; q < 10; q++) { W.set([...(i % 2 ? V.mix(P[i], P[i + 1], q / 10) : cr(P[Math.max(i - 1, 0)], P[i], P[i + 1], P[Math.min(i + 2, P.length - 1)], q / 10)), n ? 1 : 0], n * 4); n++; }
  return { T: pad(T, 336), B: pad(B, 448), n: 3, wire: W, nw: n, mode: 1, old: new Float32Array(old), lo: [-15, -21, -9], hi: [15, 13, 8], vox: [300, 340, 170] };
}
/* Camera path through the mouth: [moment, yaw, pitch, distance, look-at] */
const CAM = [[0, -9, 3, 122, [0, 0, -5]], [1, 0, 3, 116, [0, 0, -5]], [1.55, -36, 12, 108, [-3, 0, -8]], [2, -22, 6, 78, [-6, 4.4, -3]], [2.3, -8, 3, 84, [-1, 3.4, -2]], [2.62, 14, 2, 108, [1, 0, -4]], [3, 6, 3, 118, [0, 0, -5]], [3.5, -9, 4, 116, [0, 0, -5]], [4, 0, 3, 116, [0, 0, -5]], [4.5, 13, 5, 112, [0, .5, -5]], [5, 0, 2, 114, [0, .4, -5]]];
const cam = (T) => { let i = 0; while (i < CAM.length - 2 && T > CAM[i + 1][0]) i++; const g = (q, k) => { const P = (n) => { const c = CAM[cl(n, 0, CAM.length - 1)]; return q === 4 ? c[4][k] : c[q]; }, tm = (n) => CAM[cl(n, 0, CAM.length - 1)][0], a = CAM[i][0], b = CAM[i + 1][0], h = b - a, u = cl((T - a) / h); // monotone, so the camera never overshoots
    const s = (n) => (n < 0 || n >= CAM.length - 1 ? 0 : (P(n + 1) - P(n)) / (tm(n + 1) - tm(n))), sl = (n) => { const x = s(n - 1), y = s(n); return x * y <= 0 ? 0 : 2 * x * y / (x + y); }, m0 = sl(i), m1 = sl(i + 1), u2 = u * u, u3 = u2 * u;
    return P(i) * (2 * u3 - 3 * u2 + 1) + m0 * h * (u3 - 2 * u2 + u) + P(i + 1) * (3 * u2 - 2 * u3) + m1 * h * (u3 - u2); };
  return { ...orbit(g(1), g(2), g(3), [g(4, 0), g(4, 1), g(4, 2)]), lens: 1.5 * sm(104, 80, g(3)) }; };
export const BEATS = ['pain', 'plan', 'fit', 'move', 'hold'];
export function film(name, t) {
  if (name === 'how') { const k = sm(.12, .9, t); return { ...cutaway(k, sm(0, .15, t) * (1 - .75 * sm(.85, 1, t))), ...orbit(-14 + 20 * t, 7 - 3 * t, 92, [0, -2.7, 0]), fov: 17.5, exp: 1.15 }; }
  const T = BEATS.indexOf(name) + t, f = T - 2, h = T - 4;
  const crooked = 1 - sm(3.05, 3.92, T);
  const br = (j, m, n) => { const o = (j === 'u' ? 0 : .10) + Math.abs(m - (n - 1) * (j === 'u' ? .30 : .5)) / n * .42, a = sm(o, o + .10, f), b = sm(.06 + o * .5, .24 + o * .5, h - .28); if (a <= 0 || b >= 1) return null;
    const g = sm(.70 + m / n * .16, .78 + m / n * .16, f), r = sm(.0 + m / n * .08, .08 + m / n * .08, h); return { on: Math.min(1, a * 8 + .03) * (1 - sm(.25, .85, b)), off: (1 - a) * 6 + b * 4.5, spin: (1 - a) * .5 + b * .6, tie: g > 0 && r < 1 ? 1 + .75 * (1 - g) + .75 * r : 0 }; };
  const wr = sm(.5, .74, f) * (1 - sm(.12, .34, h));
  return { ...mouth({ crooked, br, wire: wr > .002 ? wr : null }), ...cam(T), fov: 19, exp: 1.22 + .2 * sm(.4, 1, h), clean: sm(.4, .95, h) * .8 };
}
/* The finished cut: how many frames each part of the story gets */
export const CUT = [['pain', 8], ['plan', 22], ['fit', 52], ['how', 30], ['move', 34], ['hold', 26]];
