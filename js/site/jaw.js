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

export function mountJaw(host, opts = {}) {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  host.appendChild(canvas);
  const renderer = createRenderer(canvas, { dprMax: 2 });
  const scene = new THREE.Scene();
  studioLights(scene, renderer, { envIntensity: 1 });
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 20);
  if (opts.nav) camera.position.set(0, 0.7, 4.3); else camera.position.set(0, 0.9, 5.3);
  camera.lookAt(0, 0, -0.1);

  const toothMat = new THREE.MeshPhysicalMaterial({ color: '#F4F1EA', roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.25, sheen: 0.3 });
  const gumMat = new THREE.MeshStandardMaterial({ color: '#C98682', roughness: 0.5 });

  const jaw = new THREE.Group();
  const lower = arch(false, toothMat, gumMat);
  const upperPivot = new THREE.Group(); // hinge at the back of the jaw
  upperPivot.position.set(0, 0, -1.05);
  const upper = arch(true, toothMat, gumMat);
  upper.position.set(0, 0, 1.05);
  upperPivot.add(upper);
  jaw.add(lower, upperPivot);
  jaw.scale.setScalar(0.86);
  scene.add(jaw);

  const size = () => {
    const r = host.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  };
  size();

  const pose = (t) => {
    // a slow bite: open, hold, close, rest
    const cyc = (t % 5) / 5;
    const open = cyc < 0.4 ? Math.sin((cyc / 0.4) * Math.PI) ** 2 : 0;
    upperPivot.rotation.x = -open * 0.24;
    jaw.rotation.y = Math.sin(t * 0.55) * 0.6;
    jaw.rotation.x = 0.08 + Math.sin(t * 0.4) * 0.05;
    jaw.position.y = Math.sin(t * 1.1) * 0.03;
  };

  let visible = false, raf = 0, t0 = performance.now();
  const frame = (now) => {
    raf = 0;
    pose((now - t0) / 1000);
    renderer.render(scene, camera);
    if (visible && !document.hidden) raf = requestAnimationFrame(frame);
  };
  const start = () => { if (!raf && !reducedMotion) raf = requestAnimationFrame(frame); };
  if (reducedMotion) { jaw.rotation.y = -0.55; upperPivot.rotation.x = -0.22; jaw.rotation.x = 0.08; renderer.render(scene, camera); }
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) start(); }, { rootMargin: '80px' }).observe(host);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && visible) start(); });
  window.addEventListener('resize', () => { size(); if (reducedMotion) renderer.render(scene, camera); });
  return { el: host };
}
