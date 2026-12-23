/* Journey marker: a small 3D jaw that rides the journey line.
   Upper and lower arches of porcelain teeth on soft gums, hinged at the back,
   opening and closing slowly while the whole jaw turns. Rendered into its own
   tiny canvas, and only while it is on screen. Reduced motion gets one still pose. */
import * as THREE from 'three';
import { createRenderer, studioLights } from '../shared/materials.js';
import { reducedMotion } from '../shared/env.js';

function arch(upper, toothMat, gumMat) {
  const g = new THREE.Group();
  const s = upper ? 1 : -1;
  // horseshoe: front at +z, back (hinge side) at -z
  const pt = (t) => new THREE.Vector3(Math.sin(t) * 0.95, 0, Math.cos(t) * 0.95 - 0.25 - Math.abs(Math.sin(t)) * 0.12);
  const T = 1.42;
  const curve = new THREE.CatmullRomCurve3(Array.from({ length: 17 }, (_, i) => pt(-T + (2 * T * i) / 16)));
  const gum = new THREE.Mesh(new THREE.TubeGeometry(curve, 64, 0.14, 12, false), gumMat);
  gum.scale.y = 0.7; gum.position.y = s * 0.42;
  const capG = new THREE.SphereGeometry(0.14, 12, 10);
  [0, 1].forEach((e) => { const c = new THREE.Mesh(capG, gumMat); c.position.copy(curve.getPoint(e)); c.position.y = s * 0.42; c.scale.y = 0.7; g.add(c); });
  g.add(gum);
  const N = 12;
  for (let i = 0; i < N; i++) {
    const u = (i + 0.5) / N;
    const t = -T + 2 * T * u;
    const c = 1 - Math.abs(t) / T; // 1 at the front (incisors), 0 at the back (molars)
    const w = 0.095 + (1 - c) * 0.02; // molars are wider
    const h = 0.11 + c * 0.08; // incisors are taller
    const geo = new THREE.CapsuleGeometry(w, h, 6, 12);
    const m = new THREE.Mesh(geo, toothMat);
    const p = curve.getPoint(u);
    m.position.set(p.x, s * 0.17, p.z);
    m.scale.set(1, 1, c > 0.55 ? 0.6 : 1); // incisors are flat, molars are blocky
    m.rotation.y = t; // face outward along the arch
    g.add(m);
  }
  return g;
}

/* The refined jaw: fourteen shaped teeth a side by side (squared incisors, pointed canines, cusped
   molars), set to the arch by width, in gums that rise between them. */
const ROW = [[0.3, 0.42, 0.17, 0], [0.24, 0.37, 0.16, 0], [0.24, 0.41, 0.2, 1], [0.23, 0.34, 0.24, 2], [0.23, 0.32, 0.25, 2], [0.32, 0.29, 0.3, 3], [0.3, 0.27, 0.3, 3]];
function toothGeo([w, h, d, kind], upper) {
  const g = new THREE.SphereGeometry(1, 28, 22), p = g.attributes.position, sp = (n, e) => Math.sign(n) * Math.abs(n) ** e;
  for (let i = 0; i < p.count; i++) {
    let x = sp(p.getX(i), 0.62), y = sp(p.getY(i), 0.66), z = sp(p.getZ(i), 0.72);
    const bite = (1 - y) / 2; // 0 at the gum, 1 at the biting edge
    x *= 0.8 + 0.2 * Math.min(1, bite * 1.5); // narrower at the neck
    if (kind === 1 && bite > 0.5) { x *= 1 - (bite - 0.5) * 0.7; y -= (1 - Math.abs(x)) * (bite - 0.5) * 0.22; }
    if (kind < 2) z *= 1 - bite * 0.45; // incisors thin towards the edge
    if (kind > 1 && bite > 0.55) y += Math.cos(x * Math.PI * (kind === 3 ? 2 : 1)) * 0.1 * (kind === 3 ? 1 : -0.6);
    p.setXYZ(i, x * w * 0.5, (y * h * 0.5) * (upper ? 1 : -1), z * d * 0.5);
  }
  if (!upper) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const a = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = a; } }
  g.computeVertexNormals();
  return g;
}
function fineArch(upper, toothMat, gumMat) {
  const g = new THREE.Group(), s = upper ? 1 : -1, T = 1.5;
  const pt = (t) => new THREE.Vector3(Math.sin(t) * 0.92, 0, Math.cos(t) * 1.02 - 0.3 - Math.abs(Math.sin(t)) ** 3 * 0.1);
  const curve = new THREE.CatmullRomCurve3(Array.from({ length: 25 }, (_, i) => pt(-T + (2 * T * i) / 24)));
  const all = [...ROW.slice().reverse(), ...ROW], total = all.reduce((a, r) => a + r[0], 0), len = curve.getLength(), k = (len * 0.955) / total;
  const edges = []; let run = len * 0.0225;
  all.forEach((r) => {
    const w = r[0] * k, u = (run + w / 2) / len;
    edges.push(run / len);
    run += w;
    const m = new THREE.Mesh(toothGeo([w * 1.03, r[1], r[2], r[3]], upper), toothMat);
    const p = curve.getPointAt(u), tan = curve.getTangentAt(u);
    m.position.set(p.x, s * (0.012 + r[1] / 2), p.z);
    m.rotation.y = Math.atan2(tan.x, tan.z) - Math.PI / 2;
    g.add(m);
  });
  edges.push(run / len);
  const gum = new THREE.TubeGeometry(curve, 196, 0.155, 18, false), gp = gum.attributes.position;
  for (let i = 0; i < gp.count; i++) {
    const u = Math.floor(i / 19) / 196, y = gp.getY(i);
    let j = 0; while (j < edges.length - 2 && u > edges[j + 1]) j++;
    const f = (u - edges[j]) / (edges[j + 1] - edges[j]), peak = 1 - Math.sin(Math.max(0, Math.min(1, f)) * Math.PI);
    const toTooth = Math.max(0, -y / 0.155);
    gp.setY(i, s * (0.47 + y * 0.92 - toTooth * peak * 0.09 - (1 - Math.abs(u - 0.5) * 2) * -0.03));
  }
  if (!upper) { const ix = gum.index.array; for (let i = 0; i < ix.length; i += 3) { const a = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = a; } }
  gum.computeVertexNormals();
  g.add(new THREE.Mesh(gum, gumMat));
  const cap = new THREE.SphereGeometry(0.155, 18, 14);
  [0, 1].forEach((e) => { const c = new THREE.Mesh(cap, gumMat), q = curve.getPoint(e); c.position.set(q.x, s * 0.47, q.z); c.scale.y = 0.92; g.add(c); });
  return g;
}

export function mountJaw(host, opts = {}) {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  host.appendChild(canvas);
  const renderer = createRenderer(canvas, { dprMax: 2 });
  if (opts.fine) renderer.setPixelRatio(Math.min(3, Math.max(2, window.devicePixelRatio || 1) * 1.25)); // tiny canvas: extra pixels keep the edges clean
  const scene = new THREE.Scene();
  studioLights(scene, renderer, { envIntensity: opts.fine ? 0.75 : 1 });
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 20);
  if (opts.nav) camera.position.set(0, 0.7, 4.3); else if (opts.fine) camera.position.set(0, 0.85, 4.35); else camera.position.set(0, 0.9, 5.3);
  camera.lookAt(0, 0, -0.1);

  const toothMat = new THREE.MeshPhysicalMaterial({ color: '#F4F1EA', roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.25, sheen: 0.3 });
  const gumMat = opts.fine ? new THREE.MeshPhysicalMaterial({ color: '#CF8781', roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.22 }) : new THREE.MeshStandardMaterial({ color: '#C98682', roughness: 0.5 });
  if (opts.fine) { toothMat.color.set('#F1EDE4'); toothMat.roughness = 0.34; toothMat.clearcoat = 0.45; toothMat.clearcoatRoughness = 0.2; toothMat.sheen = 0; }
  const build = opts.fine ? fineArch : arch;

  const jaw = new THREE.Group();
  const lower = build(false, toothMat, gumMat);
  const upperPivot = new THREE.Group(); // hinge at the back of the jaw
  upperPivot.position.set(0, 0, -1.05);
  const upper = build(true, toothMat, gumMat);
  upper.position.set(0, 0, 1.05);
  upperPivot.add(upper);
  jaw.add(lower, upperPivot);
  jaw.scale.setScalar(opts.fine ? 0.92 : 0.86);
  scene.add(jaw);

  const size = () => {
    const r = host.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  };
  size();

  // The travelling jaw: calm in its seat (a small look around, a bite now and then); `motion` turns it in flight
  let yaw = 0, roll = 0, moving = false, landed = -9, calm = 1;
  const finePose = (t) => {
    calm += ((moving ? 0 : 1) - calm) * 0.08;
    const cyc = (t % 7) / 1.5, since = (t - landed) / 0.9;
    const bite = (cyc < 1 ? Math.sin(cyc * Math.PI) ** 2 : 0) * calm, land = since >= 0 && since < 1 ? Math.sin(since * Math.PI) ** 2 : 0;
    upperPivot.rotation.x = -Math.max(bite, land) * 0.2;
    jaw.rotation.set(0.1, yaw - 0.32 + Math.sin(t * 0.5) * 0.22 * calm, roll);
  };
  const pose = (t) => {
    if (opts.fine && !opts.nav) return finePose(t);
    // a slow bite: open, hold, close, rest
    const cyc = (t % 5) / 5;
    const open = cyc < 0.4 ? Math.sin((cyc / 0.4) * Math.PI) ** 2 : 0;
    upperPivot.rotation.x = -open * 0.24;
    jaw.rotation.y = Math.sin(t * 0.55) * 0.6;
    jaw.rotation.x = 0.08 + Math.sin(t * 0.4) * 0.05;
    jaw.position.y = Math.sin(t * 1.1) * 0.03;
  };

  let visible = false, raf = 0, t0 = performance.now();
  let drawn = 0;
  const frame = (now) => {
    raf = 0;
    // a small, slow ornament: 30 frames a second is plenty, and leaves the scroll the rest
    if (!moving && now - drawn < 30) { if (visible && !document.hidden) raf = requestAnimationFrame(frame); return; }
    drawn = now;
    pose((now - t0) / 1000);
    renderer.render(scene, camera); if (opts.onDraw) { const f = opts.onDraw; opts.onDraw = null; requestAnimationFrame(f); }
    if (visible && !document.hidden) raf = requestAnimationFrame(frame);
  };
  const start = () => { if (!raf && !reducedMotion) raf = requestAnimationFrame(frame); };
  if (reducedMotion) { jaw.rotation.y = -0.55; upperPivot.rotation.x = -0.22; jaw.rotation.x = 0.08; renderer.render(scene, camera); if (opts.onDraw) opts.onDraw(); }
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) start(); }, { rootMargin: '80px' }).observe(host);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && visible) start(); });
  window.addEventListener('resize', () => { size(); if (reducedMotion) renderer.render(scene, camera); });
  return {
    el: host,
    motion(y, r, on) {
      if (moving && !on) landed = (performance.now() - t0) / 1000;
      yaw = y; roll = r; moving = on;
      // moving the canvas to its seat can blank it until the next frame
      if (!on) { pose((performance.now() - t0) / 1000); renderer.render(scene, camera); }
      if (visible) start();
    },
  };
}
