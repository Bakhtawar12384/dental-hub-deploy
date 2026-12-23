/* The other seven films: what is in the scene, and where the camera is, at each moment.
   A name is "treatment.step"; t runs 0 to 1. Each step starts where the last one ended. */
import { KINDS } from './shaders.js';
import { V, cl, sm, mix, rot, mm, pad, orbit, mouth, D } from './braces.js';
const STEEL = [.70, .69, .675], TI = [.60, .61, .64], NONE = new Float32Array([999, 0, 0, 1, 0, 10, 0, 1, 0, 0, 0, 0]);
/* A straight run of teeth (lower jaw). teeth: [kind, {code, a, cut, w, at, tip}]; mid: which one sits at x = 0; bend curves the row */
function row(teeth, mid, { cut = true, bend = 0, X = {}, prims = [], old, box } = {}) {
  const xs = []; let x = 0; teeth.forEach(([k, o = {}], i) => { const w = KINDS[k][0] * (cut ? 1.01 : .985); xs.push(o.over ? xs[o.on] : x + w / 2); if (!o.over) x += w; }); const x0 = xs[mid];
  const T = [], B = [], C = [];
  teeth.forEach(([k, o = {}], i) => {
    const px = xs[i] - x0, yaw = -Math.atan(-2 * bend * px), at = o.at || [0, 0, 0], R = mm(rot('y', yaw), rot('z', (o.tip || 0) * D)), row3 = [0, 1, 2].map((q) => [R[0][q], R[1][q], R[2][q]]), z = -bend * px * px + at[2];
    T.push(...row3[0], px + at[0], ...row3[1], at[1] + (o.y || 0), ...row3[2], k); B.push(...new Array(12).fill(0), 0, 0, z, 0); C.push(o.code || 0, o.a || 0, o.cut ?? 99, o.w || 0);
  });
  const P = []; prims.forEach((p) => P.push(...p));
  const x8 = new Float32Array(32); x8[5] = -99; x8[8] = 99; for (const [i, v] of Object.entries(X)) x8.set(v, i * 4);
  return { T: pad(T, 504), B: pad(B, 672), C: pad(C, 168), X: x8, P: pad(P, 216), np: prims.length, n: teeth.length, wire: new Float32Array(2048), nw: 0, mode: cut ? 1 : 3, old: old || NONE, ...(box || (cut ? { lo: [-16, -20, -9], hi: [16, 13, 13], vox: [286, 296, 196] } : { lo: [-23, -19, -14], hi: [23, 20, 13], vox: [366, 312, 216] })) };
}
const cap = (a, b, ra, rb, c = STEEL, m = 1) => [...a, ra, ...b, rb, ...c, m], add = V.add;
/* tools: p is where the tip works */
const drill = (p, len = 6, r = .55) => [cap(p, add(p, [0, len, 0]), r * .8, r), cap(add(p, [0, len, 0]), add(p, [0, len + 1, 0]), 1, 1.2), cap(add(p, [0, len + 2, 0]), add(p, [0, len + 6, 0]), 2.5, 2.5, [.80, .82, .80], 0), cap(add(p, [1, len + 5, .5]), add(p, [26, len + 13, 4]), 2, 2.7, [.80, .82, .80], 0)];
const file = (p) => [cap(p, add(p, [0, 17, 0]), .13, .34), cap(add(p, [0, 17, 0]), add(p, [0, 22, 0]), 1.5, 1.4, [.10, .32, .58], 0)];
const needle = (p) => [cap(p, add(p, [5, 8, 7]), .14, .2), cap(add(p, [5, 8, 7]), add(p, [6, 9.6, 8.4]), .8, 1.1), cap(add(p, [6.4, 10.2, 9]), add(p, [21, 31, 14]), 2.2, 2.2, [.80, .84, .84], 0)];
const plug = (p) => [cap(p, add(p, [0, 1.4, 0]), .75, .5), cap(add(p, [0, 1.4, 0]), add(p, [3, 9, 3]), .5, .8), cap(add(p, [3, 9, 3]), add(p, [10, 26, 11]), 1.3, 1.6)];
const cup = (p, d = [.42, .5, .76]) => [cap(add(p, V.mul(d, .9)), add(p, V.mul(d, 3.6)), 1.9, 1.35, [.16, .52, .47], 0), cap(add(p, V.mul(d, 3.6)), add(p, V.mul(d, 6)), 1, 1), cap(add(p, V.mul(d, 7)), add(p, [16, 22, 5]), 2.0, 2.3, [.80, .82, .80], 0)];
const scaler = (p) => [cap(p, add(p, [.5, 1.5, .9]), .18, .34), cap(add(p, [.5, 1.5, .9]), add(p, [2.4, 4, 3.2]), .34, .5), cap(add(p, [2.4, 4, 3.2]), add(p, [4.4, 9, 6]), .5, .85), cap(add(p, [4.4, 9, 6]), add(p, [15, 30, 7]), 1.5, 2, [.80, .82, .80], 0)];
const near = (yaw, pitch, dist, at, fov = 15) => ({ ...orbit(yaw, pitch, dist, at), fov, exp: 1.15 });
const H10 = KINDS[10][1], R10 = KINDS[10][3], HIDE = [0, 60, 0];

const FILM = {
  fillings(T) { // check, clean, build, polish
    const cut = mix(4.7, 0, sm(.15, .75, T)) + 4.7 * sm(3.02, 3.4, T), gone = sm(1.22, 1.8, T), n = T - 2, lay = (sm(.12, .3, n) + sm(.4, .58, n) + sm(.68, .88, n)) / 3, p = [];
    if (T > 1 && T < 2) { const d = 1 - sm(1.02, 1.22, T) + sm(1.82, 1.98, T); p.push(...drill([.3 + .8 * Math.sin(T * 20) * gone, H10 - .1 - 1.9 * gone + 13 * d, .5])); }
    if (T >= 2 && T < 3) { const s = [.12, .4, .68].reduce((q, a) => q + sm(a - .1, a + .04, n) * (1 - sm(a + .16, a + .25, n)), 0); p.push(...plug([.3, H10 - 2 + 2.2 * lay + 11 * (1 - cl(s)) + .25, .7])); }
    if (T > 3.4) { const d = 1 - sm(3.42, 3.56, T) + sm(3.82, 3.97, T); p.push(...cup([.4 + 1.1 * Math.sin(T * 17), H10 - .4 + 13 * d, .4], [0, 1, .12])); }
    return { ...row([[9], [10, { cut }], [11]], 1, { prims: p, X: { 0: [.3, H10 - .1, 0, 2.25], 1: [T > 1.2 ? 2.6 * gone : 0, T >= 2 ? H10 - 3.4 + 5.2 * lay : -99, 0, 0], 2: [99, -99, 0, 0] } }),
      ...near(-22 + 20 * sm(0, .9, T) + 16 * sm(2.95, 4, T), 24 - 10 * sm(.1, .9, T) + 12 * sm(3, 3.8, T), 92 - 14 * sm(.2, 1, T) + 8 * sm(3, 4, T), [.4, 1.2 + 1 * sm(.2, 1, T), 0]) };
  },
  root(T) { // check, numb, clean, seal, crown
    const cut = mix(4.7, 0, sm(.12, .7, T)) + 4.7 * sm(4.0, 4.25, T), c = T - 2, open = sm(.16, .36, c), clean = sm(.46, .86, c), s = T - 3, up = sm(.08, .55, s), shut = sm(.62, .92, s), p = [], teeth = [[9], [10, { cut }], [11]];
    const sore = 1 - .55 * sm(1.3, 1.8, T) - .45 * sm(2.6, 3.6, T);
    if (T > 1 && T < 2) { const d = 1 - sm(1.05, 1.32, T) + sm(1.75, 1.97, T); p.push(...needle([2.2 + 9 * d, -1.2 + 14 * d, .6 + 10 * d])); }
    if (c > 0 && c < .44) { const d = 1 - sm(.02, .16, c) + sm(.34, .43, c); p.push(...drill([.2, H10 - .4 - 4 * open + 13 * d, .4])); }
    if (c > .44 && c < 1) { const d = 1 - sm(.44, .52, c) + sm(.86, .98, c); p.push(...file([.1 + .5 * clean, mix(2, -R10 + 1.6, clean) + 24 * d + .5 * Math.sin(c * 25) * (1 - d), .25])); }
    if (T > 4.25) { const a = sm(4.25, 4.45, T); teeth[1] = [10, { code: 3, a, w: 0 }]; const d = 1 - sm(4.42, 4.88, T); teeth.push([10, { over: 1, on: 1, code: 2, at: [0, 15 * d, 1.5 * d], tip: 8 * d }]); }
    return { ...row(teeth, 1, { prims: p, X: { 0: [.3, H10 - .1, 0, c < .4 ? 2.5 : .001], 1: [2.6 * open, s > .6 ? 1 + (H10 + 1) * shut : -99, 0, 0], 2: [c > 0 ? mix(H10, -R10, c < .46 ? .55 * open : .55 + .45 * clean) : 99, s > 0 ? mix(-R10, 1, up) : -99, open, 1], 3: [.9, -R10 - .6, -.4, sore], 7: [0, 0, sm(1.3, 1.7, T) * (1 - sm(2, 2.6, T)), 0] } }),
      ...near(-22 + 22 * sm(0, .9, T) + 14 * sm(4, 5, T), 20 - 12 * sm(.1, .9, T) + 8 * sm(4, 4.7, T), 104 - 4 * sm(0, 1, T), [.3, -2.6, 0], 16) };
  },
  cleaning(T) { // check, clean, polish, advise
    const go = -15 + 31 * cl((T - 1.1) / .8), pol = -16 + 33 * cl((T - 2.12) / .76), ks = [8, 7, 6, 6, 7, 8], xs = [-13.6, -8.2, -2.7, 2.7, 8.2, 13.6], teeth = [], bend = .022, p = [];
    ks.forEach((k, i) => teeth.push([k, { a: 1 - (T > 1 ? sm(xs[i] - 2.6, xs[i] + 2.6, go) : 0), w: .95 * (1 - (T > 2 ? sm(xs[i] - 2.4, xs[i] + 2.4, pol) : 0)) }])); teeth.push([9, { a: .6 * (1 - sm(1, 2, T)), w: .7 * (1 - sm(2, 3, T)) }]); teeth.unshift([9, { a: .6 * (1 - sm(1, 2, T)), w: .7 * (1 - sm(2, 3, T)) }]);
    if (T > 1 && T < 2) { const d = 1 - sm(1.0, 1.1, T) + sm(1.9, 1.99, T); p.push(...scaler([go, 1.4 + 1.1 * Math.sin(go * .85) + 15 * d, 2.9 - bend * go * go + 3 * d])); }
    if (T > 2 && T < 3) { const d = 1 - sm(2.0, 2.12, T) + sm(2.88, 2.99, T); p.push(...cup([pol, 4.4 + 1.6 * Math.sin(pol * .8) + 16 * d, 3 - bend * pol * pol + 2 * d])); }
    return { ...row(teeth, 3, { cut: false, bend, prims: p, X: { 6: [0, 0, 0, T < 2 ? 1 : 0], 7: [1 - .35 * sm(1.4, 2, T) - .65 * sm(2.6, 3.7, T), 0, 0, 0] } }), clean: sm(2.4, 3.6, T) * .9,
      ...near(-16 + 24 * sm(0, 1, T) - 8 * sm(1, 2, T) + 14 * sm(3, 4, T), 12 - 4 * sm(0, 1, T), 104 - 18 * sm(0, .9, T) + 16 * sm(1.9, 3.8, T), [-2.7 + 2.2 * sm(0, 1, T), 3.6, 0], 16) };
  },
  implants(T) { // check, place, heal, crown
    const q = T - 1, bore = sm(.12, .3, q), turn = sm(.5, .92, q), h = sm(2.1, 2.85, T), k = T - 3, p = [], teeth = [[9], [10, { code: 1 }], [11]], y0 = mix(16, -2.3, turn > 0 ? 1 : sm(.4, .5, q)), top = turn > 0 ? mix(9, -2.3, turn) : mix(24, 9, sm(.42, .5, q));
    if (q > 0 && q < .44) { const d = 1 - sm(0, .12, q) + sm(.32, .43, q); p.push(...drill([0, mix(1, -13.2, bore) + 15 * d, .1], 17, 1.75)); }
    if (q > .42) p.push(cap([0, top, .1], [0, top - 11, .1], 2.0, 1.25, TI, 2), cap([0, top - .6, .1], [0, top - .5, .1], 1.75, 1.7, TI, 1));
    if (k > .02) { const d = 1 - sm(.02, .28, k); p.push(cap([0, -1.8 + 14 * d, .1], [0, 4.6 + 14 * d, .1], 1.8, 1.25, TI, 1)); }
    if (k > .3) { const d = 1 - sm(.32, .84, k); teeth.push([10, { over: 1, on: 1, code: 2, at: [0, 15 * d, 1.5 * d], tip: 8 * d, y: -.9 }]); }
    return { ...row(teeth, 1, { prims: p, X: { 1: [0, -99, 0, 0], 4: [0, 4, .1, 1.85], 5: [0, mix(4, -13.3, q > 0 ? bore : 0), .1, q > .12 ? 1 : 0], 6: [0, 0, h, 0], 7: [0, 0, 0, (top / 1.15 % 1) * 6.28318] } }),
      ...near(-20 + 18 * sm(0, 1, T) + 12 * sm(3, 4, T), 18 - 8 * sm(0, 1, T), 112 - 10 * sm(0, 1, T) - 10 * sm(2, 2.5, T) + 12 * sm(3, 3.6, T), [0, -2.4 - 2.2 * sm(2, 2.5, T) + 2.6 * sm(3, 3.6, T), 0], 16) };
  },
  crowns(T) { // shape, fit, gap, bridge
    const p = []; let teeth, X = { 1: [0, -99, 0, 0] };
    if (T < 2) { const a = sm(.2, .85, T), d = 1 - sm(1.12, 1.8, T); teeth = [[7], [8], [9, { code: T < .12 ? 4 : 3.3, a: T < .12 ? 1 : a, w: T < .12 ? 1 : 0 }], [10], [11]]; if (T > .02 && T < 1) { const e = 1 - sm(.04, .2, T) + sm(.86, .98, T), g = -2.2 + 4.6 * (.5 - .5 * Math.cos(T * 14)); p.push(...drill([g, mix(5.6, 2.6, a) + 14 * e, 3.6], 6, .6)); } if (T > 1.1) teeth.push([9, { over: 1, on: 2, code: 2, at: [0, 14 * d, 3 * d], tip: 9 * d }]); }
    else { const a = sm(2.3, 2.9, T), d = 1 - sm(3.1, 3.8, T), at = [0, 14 * d, 3 * d]; teeth = [[8], [9, { code: 3, a }], [10, { code: 1, a: 1.2 }], [11, { code: 3, a: a * .95 }], [11]]; if (T > 2.2 && T < 3) { const e = 1 - sm(2.22, 2.34, T) + sm(2.9, 2.99, T), g = T < 2.62 ? -7.2 : 9.2; p.push(...drill([g + 2 * Math.sin(T * 16), 5 + 14 * e + 7 * Math.exp(-Math.pow((T - 2.62) / .04, 2)), 4], 6, .6)); } if (T > 3.05) teeth.push([9, { over: 1, on: 1, code: 2, at }], [10, { over: 1, on: 2, code: 7, at }], [11, { over: 1, on: 3, code: 2, at }]); }
    const u = T < 2 ? T / 2 : (T - 2) / 2;
    return { ...row(teeth, 2, { cut: false, bend: .008, prims: p, X }), clean: .3 * sm(.2, .7, T), ...near(-24 + 34 * sm(0, 1, u), 26 - 9 * sm(.2, 1, u), T < 2 ? 100 - 8 * sm(0, .5, T) : 110, [T < 2 ? 0 : 1, 3.4, 0], 16) };
  },
  extractions(T) { // check, numb, remove, protect
    const q = T - 2, r = T - 3, p = [], wig = sm(.2, .3, q) * (1 - sm(.5, .62, q)), tip = 5 * Math.sin(q * 30) * wig, up = sm(.56, .98, q), heal = sm(.42, 1, r), teeth = [[9], [10, { code: 1 }], [11]];
    if (r < 0) { const at = [0, 27 * up, 2 * up]; teeth.push([10, { over: 1, on: 1, code: 8, a: 1, w: 1, at, tip: tip + 10 * up }]); if (q > .02) { const e = 1 - sm(.03, .2, q), y = 27 * up + 13 * e; for (const z of [1, -1]) { const o = z * (4.1 + 2 * e); p.push(cap([tip * .05, .7 + y, o + 2 * up], [tip * .08, 4.5 + y, o + z * 1.2 + 2 * up], .75, 1.1), cap([tip * .08, 4.5 + y, o + z * 1.2 + 2 * up], [.6 + tip * .2, 12 + y, z * 2.2 + 2 * up], 1.1, 1.7), cap([.6 + tip * .2, 12 + y, z * 2.2], [3, 30 + y, z * 3], 1.7, 1.9)); } } }
    if (T > 1 && T < 2) { const d = 1 - sm(1.05, 1.32, T) + sm(1.75, 1.97, T); p.push(...needle([2.4 + 9 * d, -1.4 + 14 * d, .4 + 10 * d])); }
    if (r > .02 && r < .5) { const d = 1 - sm(.02, .16, r) + sm(.36, .49, r); p.push([0, 1.6 + 13 * d, 0, 0, 3.9, 2.0, 3.4, 0, .93, .92, .88, 3]); }
    return { ...row(teeth, 1, { prims: p, old: new Float32Array([0, 0, 0, 1, 0, 10, 0, 1, 0, 0, 0, 1]), X: { 1: [0, -99, 0, 0], 3: [.9, -R10 - .6, -.4, .9 * (1 - sm(1.3, 1.8, T))], 6: [1, heal, 0, 0], 7: [0, 0, sm(1.3, 1.7, T) * (1 - sm(2.2, 3, T)), 0] } }),
      ...near(-22 + 20 * sm(0, 1, T) + 10 * sm(3, 4, T), 18 - 9 * sm(0, 1, T), 106 + 4 * sm(2, 2.6, T) - 6 * sm(3, 3.6, T), [0, -2.4, 0], 16) };
  },
  dentures(T) { // measure, try, fit
    const open = 7.2 - 6.8 * sm(2.35, 2.95, T), seat = sm(2.02, 2.4, T), slide = 1 - sm(1.05, 1.7, T), M = mouth({ crooked: 0, open }), T2 = [], B2 = [], C2 = [], p = [];
    for (const set of [0, 1]) for (let i = 0; i < M.n; i++) { const m = i % 12; if (m === 0 || m === 11) continue; const t = [...M.T.slice(i * 12, i * 12 + 12)], b = [...M.B.slice(i * 16, i * 16 + 16)], up = i < 12 ? 1 : -1; if (set) { if (T < 1.02) continue; t[3] += 46 * slide * up; t[7] -= up * 3.6 * (1 - seat); b[14] += 5 * (1 - seat); } T2.push(...t); B2.push(...b); C2.push(set ? 5 : 1, 0, 99, 0); }
    if (T < 1) { const d = 1 - sm(.12, .42, T) + sm(.66, .96, T), y = -open - 8.6 + 1.4, o = [-56 * d, y + 5 * d, 0]; let pr; for (let i = 0; i <= 8; i++) { const a = (i / 8 - .5) * 2.7, c = add([Math.sin(a) * 23, 0, Math.cos(a) * 33 - 33.5], o); if (pr) p.push(cap(pr, c, 4.6, 4.6, [.62, .66, .74], 0)); pr = c; } p.push(cap(add([0, .5, 2], o), add([0, 1, 22], o), 2, 1.6)); }
    const X = new Float32Array(32); X[5] = -99; X[8] = 99; X[22] = 1;
    return { ...M, T: pad(T2, 504), B: pad(B2, 672), C: pad(C2, 168), X, P: pad(p.flat(), 216), np: p.length, n: C2.length / 4, lo: [-31, -35, -30], hi: [31, 35, 24], vox: [270, 304, 234], clean: .5, ...near(-14 + 14 * sm(0, 1, T) + 12 * sm(1, 1.9, T) - 12 * sm(2.2, 3, T), 6 - 3 * sm(1, 2, T), 146 - 26 * sm(2.2, 3, T), [0, 0, -4], 19), exp: 1.25 };
  }
};
export const STEPS = { fillings: ['check', 'clean', 'build', 'polish'], root: ['check', 'numb', 'clean', 'seal', 'crown'], cleaning: ['check', 'clean', 'polish', 'advise'], implants: ['check', 'place', 'heal', 'crown'], crowns: ['shape', 'fit', 'gap', 'bridge'], extractions: ['check', 'numb', 'remove', 'protect'], dentures: ['measure', 'try', 'fit'] };
export const film = (name, step, t) => { const i = STEPS[name].indexOf(step); return FILM[name](i + Math.min(t, .9999)); };
/* Rendered pictures per step; the ones in between are made by ffmpeg. Fast moments in cleaning,
   implants, extractions and dentures were given two to four times as many. */
export const FRAMES = (n, k) => (['fillings.clean', 'fillings.build', 'root.clean', 'root.seal', 'cleaning.clean', 'cleaning.polish', 'implants.place', 'crowns.shape', 'crowns.gap', 'extractions.remove'].includes(`${n}.${k}`) ? 24 : 14);
