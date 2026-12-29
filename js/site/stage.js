/* Site variants — one persistent WebGL scene shared by every 3D chapter.
   Derived from Concept A's stage, with a theme object so each variant can
   tint ribbons, scan points and lighting. The DOM drives a numeric state
   object; this module only renders it. */
import * as THREE from 'three';
import {
  buildMolarSet, buildMolarWhole, buildIncisorSet, buildAligner,
  buildImplantGeometry, buildAbutmentGeometry, buildRibbonGeometry, samplePoints, CEJ_Y,
  polygonize, molarCrownSDF, setNatural, loadNaturalMolar,
} from '../shared/dental-geometry.js';
import {
  createRenderer, studioLights, porcelainMaterial, dentinMaterial, pulpMaterial,
  titaniumMaterial, clearShellMaterial, ribbonMaterial, addCylindricalUV,
} from '../shared/materials.js';

const lerpR = (a, b, k) => a + (b - a) * k;
const tick = () => new Promise((r) => setTimeout(r, 0));
const D2R = Math.PI / 180;
const smoothK = (x) => { const c = Math.min(1, Math.max(0, x)); return c * c * (3 - 2 * c); };

const DEFAULT_THEME = {
  ribbon: { tint: '#e9efe2', warm: '#fff3e2' },
  backRibbon: { tint: '#dfe6d6', warm: '#f6f3ed' },
  scan: '#e9eee2', ring: [0.92, 0.95, 0.89],
  fill: '#dfe6d6', hemiSky: '#f6f1e8', hemiGround: '#7d8770',
  veneer: '#faf6ef', env: 0.85,
};

export async function createStage({ canvas, quality = 1, reduced = false, onReady, theme: th = {} }) {
  const theme = { ...DEFAULT_THEME, ...th };
  setNatural(theme.natural);
  const renderer = createRenderer(canvas, { dprMax: quality >= 1 ? 1.75 : 1.3 });
  renderer.localClippingEnabled = true;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 60);
  let W = 1, H = 1;
  const touch = window.matchMedia('(pointer: coarse)').matches;
  let holoMat = null, spinAcc = 0, nudgeV = 0;
  const scanFilm = { value: 1.2 }, scanAlpha = { value: 0 };
  let scanPlane = null, scanSolidMat = null, pointsMat = null, ring = null, scanGroup = null;
  const lights = studioLights(scene, renderer, { envIntensity: theme.env });
  lights.fill.color.set(theme.fill);
  lights.amb.color.set(theme.hemiSky);
  lights.amb.groundColor.set(theme.hemiGround);

  if (theme.natural) { lights.key.intensity = 2.05; lights.fill.intensity = 0.35; lights.amb.intensity = 0.3; }

  /* ---------- Materials ---------- */
  const enamelUpper = porcelainMaterial();
  const enamelLower = porcelainMaterial({ color: '#efe5d6', roughness: 0.4, clearcoat: 0.35 });
  const dentinMat = dentinMaterial();
  const pulpMat = pulpMaterial();
  const tiMat = titaniumMaterial();
  const abutMat = titaniumMaterial(); abutMat.color.set('#cfc8bb'); abutMat.roughness = 0.26;
  const alignerMat = clearShellMaterial();
  const incisorMat = porcelainMaterial({ color: '#f1e9dc' });
  const veneerMat = porcelainMaterial({ color: theme.veneer, roughness: 0.22, clearcoat: 0.9, normalMap: false });
  const ribbonMat = ribbonMaterial({ tint: theme.ribbon.tint, warm: theme.ribbon.warm });
  const backRibbonMat = ribbonMaterial({ tint: theme.backRibbon.tint, warm: theme.backRibbon.warm, alpha: 0.45, dots: 0.35 });

  /* ---------- Rig ---------- */
  const rig = new THREE.Group(); scene.add(rig);
  const molar = new THREE.Group(); rig.add(molar);
  molar.rotation.set(0.12, 0.62, -0.1);
  const incisor = new THREE.Group(); rig.add(incisor);
  incisor.rotation.set(0.05, -0.35, 0.04);
  const ribbonGroup = new THREE.Group(); rig.add(ribbonGroup);

  // Pearls (peach variant): iridescent nacre spheres that orbit the incisor
  const pearlMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(theme.pearl || '#f3e4da'), roughness: 0.12, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05,
    iridescence: 1, iridescenceIOR: 1.6, iridescenceThicknessMinimum: 180, iridescenceThicknessMaximum: 520, sheen: 1, sheenRoughness: 0.35,
    sheenColor: new THREE.Color(theme.pearlSheen || '#ffd9c4'), transparent: true, opacity: 1,
  });
  const pearlGroup = new THREE.Group(); rig.add(pearlGroup);
  const pearlGeo = new THREE.SphereGeometry(1, 64, 48);
  const PEARLS = [[1.05, 0.62, -0.35, 0.36], [-1.1, -0.35, 0.2, 0.17], [0.7, -0.95, 0.45, 0.11], [-0.62, 1.05, -0.6, 0.09]];
  const pearls = PEARLS.map(([x, y, z, r], i) => {
    const m = new THREE.Mesh(pearlGeo, pearlMat);
    m.position.set(x, y, z); m.scale.setScalar(r); m.userData.base = [x, y, z]; m.userData.phase = i * 1.7;
    pearlGroup.add(m); return m;
  });
  pearlGroup.visible = false;

  // Ribbon — wraps the tooth, sweeps out across the split toward the headline
  const ribbonCurve = new THREE.CatmullRomCurve3([
    [-3.4, -1.75, 1.0], [-1.7, -1.1, 1.05], [-0.35, -0.66, 0.86], [0.66, -0.34, 0.46], [0.78, -0.02, -0.34],
    [0.1, 0.22, -0.78], [-0.68, 0.4, -0.4], [-0.78, 0.64, 0.34], [-0.12, 0.9, 0.76], [0.82, 1.12, 0.42],
    [1.55, 1.46, -0.45], [2.5, 2.1, -1.1],
  ].map((p) => new THREE.Vector3(...p)), false, 'centripetal');
  const ribbon = new THREE.Mesh(buildRibbonGeometry(ribbonCurve, { width: 0.4, twist: 1.2, segments: 480 }), ribbonMat);
  ribbon.renderOrder = 5;
  ribbonGroup.add(ribbon);
  const backCurve = new THREE.CatmullRomCurve3([
    [-5, -2.6, -2.6], [-1.6, -2.0, -3.2], [1.6, -1.1, -2.8], [3.6, 0.2, -2.4], [5.4, 1.6, -2.2],
  ].map((p) => new THREE.Vector3(...p)), false, 'centripetal');
  const backRibbon = new THREE.Mesh(buildRibbonGeometry(backCurve, { width: 1.5, twist: 0.6, segments: 200 }), backRibbonMat);
  backRibbon.renderOrder = 1;
  ribbonGroup.add(backRibbon);

  /* ---------- Optional: moving-light backdrop (a full-screen shader that plays like footage) ---------- */
  let backdrop = null, flowT = 0;
  if (theme.backdrop) {
    const b = theme.backdrop;
    const oct = quality >= 1 ? 5 : 4;
    backdrop = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, transparent: true,
      uniforms: {
        uT: { value: 0 }, uA: { value: 0 }, uWarm: { value: 0 }, uZoom: { value: 0 }, uAsp: { value: 1 }, uMouse: { value: new THREE.Vector2() },
        uDeep: { value: new THREE.Color(b.deep) }, uMid: { value: new THREE.Color(b.mid) }, uHi: { value: new THREE.Color(b.hi) }, uGold: { value: new THREE.Color(b.gold) },
      },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.9999, 1.0); }',
      fragmentShader: `uniform float uT, uA, uWarm, uZoom, uAsp; uniform vec2 uMouse; uniform vec3 uDeep, uMid, uHi, uGold; varying vec2 vUv;
        float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float noise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y); }
        float fbm(vec2 p){ float v = 0.0, a = 0.5; mat2 r = mat2(0.8, 0.6, -0.6, 0.8);
          for (int i = 0; i < ${oct}; i++) { v += a * noise(p); p = r * p * 2.02 + 3.1; a *= 0.5; } return v; }
        void main(){
          vec2 p = (vUv - 0.5) * vec2(uAsp, 1.0);
          p /= (1.0 + uZoom);
          float t = uT * 0.06;
          vec2 q = vec2(fbm(p * 1.3 + vec2(0.0, t)), fbm(p * 1.3 + vec2(5.2, -t)));
          vec2 r = vec2(fbm(p * 1.5 + 2.2 * q + vec2(1.7, 9.2) + t * 0.6 + uMouse * 0.12), fbm(p * 1.5 + 2.2 * q + vec2(8.3, 2.8) - t * 0.5));
          float f = fbm(p * 1.1 + 2.6 * r);
          float folds = pow(1.0 - abs(sin((f * 5.0 + r.x * 2.0) * 1.5708 + t * 2.0)), 7.0);
          vec3 col = mix(uDeep, uMid, smoothstep(0.25, 0.95, f));
          col = mix(col, uHi, folds * 0.22 * smoothstep(0.3, 0.8, r.y));
          col += mix(uHi, uGold, uWarm) * folds * smoothstep(0.5, 0.95, f) * 0.5;
          float vig = smoothstep(1.3, 0.15, length((vUv - vec2(0.5, 0.45)) * vec2(1.25, 1.0)));
          col *= mix(0.5, 1.0, vig);
          gl_FragColor = vec4(col, uA);
          #include <colorspace_fragment>
        }`,
    }));
    backdrop.frustumCulled = false;
    backdrop.renderOrder = -100;
    scene.add(backdrop);
  }

  /* ---------- Optional: full dental arch (28 crowns that assemble, open and close) ---------- */
  let arch = null;
  if (theme.arch) arch = buildArch();
  function buildArch() {
    const r = (v) => Math.max(28, Math.round(v * quality));
    // Arch crowns: flat cervical base and a straight incisal edge read as teeth at a distance
    const smaxA = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * 0.25; };
    const crownSDF = (cusp) => (x, y, z) => {
      const t = Math.min(1, Math.max(0, y / 0.8));
      const hw = 0.19 + 0.12 * Math.sqrt(t), ht = 0.15 - 0.075 * t;
      const zb = z + 0.28 * x * x;
      const dxz = (Math.hypot(x / hw, zb / ht) - 1) * Math.min(hw, ht);
      const top = y - (0.8 - cusp * Math.abs(x) / hw);
      return smaxA(smaxA(dxz, top, 0.08), -y, 0.06);
    };
    const incGeo = polygonize(crownSDF(0.03), { resolution: r(56), center: [0, 0.4, 0], half: 0.5 });
    const canGeo = polygonize(crownSDF(0.26), { resolution: r(56), center: [0, 0.4, 0], half: 0.5 });
    const molGeo = polygonize(molarCrownSDF, { resolution: r(60), center: [0, 0.46, 0], half: 0.72 });
    addCylindricalUV(incGeo); addCylindricalUV(canGeo); addCylindricalUV(molGeo);
    const matUp = porcelainMaterial({ color: theme.archColor || '#f4efe6', roughness: 0.3, clearcoat: 0.7 });
    const matLo = porcelainMaterial({ color: theme.archColor || '#f4efe6', roughness: 0.32, clearcoat: 0.6 });
    // mesiodistal width and scale per tooth, midline outward
    const TYPES = [
      { g: incGeo, w: 0.55, s: [0.9, 1.0, 1.0] },
      { g: incGeo, w: 0.45, s: [0.72, 0.88, 0.95] },
      { g: canGeo, w: 0.5, s: [0.8, 1.0, 1.3] },
      { g: molGeo, w: 0.46, s: [0.36, 0.64, 0.5] },
      { g: molGeo, w: 0.46, s: [0.36, 0.62, 0.48] },
      { g: molGeo, w: 0.7, s: [0.56, 0.64, 0.54] },
      { g: molGeo, w: 0.66, s: [0.52, 0.6, 0.5] },
    ];
    const curve = new THREE.CatmullRomCurve3([
      [-2.05, 0, -2.1], [-1.95, 0, -0.95], [-1.55, 0, 0.15], [-0.9, 0, 0.95], [0, 0, 1.22],
      [0.9, 0, 0.95], [1.55, 0, 0.15], [1.95, 0, -0.95], [2.05, 0, -2.1],
    ].map((p) => new THREE.Vector3(...p)), false, 'centripetal');
    const L = curve.getLength();
    const group = new THREE.Group();
    group.scale.setScalar(theme.archScale || 0.6);
    rig.add(group);
    const hingeUp = new THREE.Group(); hingeUp.position.set(0, 0.5, -2.1); group.add(hingeUp);
    const hingeLo = new THREE.Group(); hingeLo.position.set(0, 0.5, -2.1); group.add(hingeLo);
    const up = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(), Z = new THREE.Vector3(), m4 = new THREE.Matrix4();
    let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const teeth = [];
    [{ jaw: 'lo', k: 0.95, y: -0.12 - 0.5, parent: hingeLo, mat: matLo }, { jaw: 'up', k: 1.04, y: 0.98 - 0.5, parent: hingeUp, mat: matUp }].forEach((J) => {
      [-1, 1].forEach((side) => {
        let acc = 0;
        TYPES.forEach((T, i) => {
          const sArc = L / 2 + side * (acc + T.w / 2 + 0.03) / J.k;
          acc += T.w + 0.06;
          const u = Math.min(1, Math.max(0, sArc / L));
          const p = curve.getPointAt(u).multiplyScalar(J.k);
          X.copy(curve.getTangentAt(u));
          Z.crossVectors(X, up);
          if (Z.x * p.x + Z.z * (p.z + 0.5) < 0) { X.negate(); Z.negate(); }
          const mesh = new THREE.Mesh(T.g, J.mat);
          const lowInc = J.jaw === 'lo' && i < 2 ? 0.82 : 1;
          mesh.scale.set(T.s[0] * (J.jaw === 'lo' && i < 2 ? 0.8 : 1), T.s[1] * lowInc, T.s[2]);
          if (J.jaw === 'up') m4.makeBasis(X.clone().negate(), up.clone().negate(), Z); else m4.makeBasis(X, up, Z);
          const homeQ = new THREE.Quaternion().setFromRotationMatrix(m4);
          const home = new THREE.Vector3(p.x, J.y, p.z + 2.1);
          const dir = new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.2).normalize();
          const scatter = home.clone().addScaledVector(dir, 3.5 + rnd() * 4);
          const scatterQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * 6, rnd() * 6, rnd() * 6));
          mesh.position.copy(scatter); mesh.quaternion.copy(scatterQ);
          mesh.renderOrder = 3;
          J.parent.add(mesh);
          teeth.push({ mesh, home, homeQ, scatter, scatterQ, out: Z.clone(), delay: i / 6 * 0.45 + rnd() * 0.08 + (J.jaw === 'up' ? 0.06 : 0) });
        });
      });
    });
    // Gold arch line: the planned smile curve, drawn along the bite
    const wPts = curve.getSpacedPoints(120).map((p) => p.clone().multiplyScalar(1.14).setY(0.43));
    const wireGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(wPts), 240, 0.022, 10, false);
    const wireMat = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(theme.gold || '#c8a774'), metalness: 1, roughness: 0.22, clearcoat: 0.6, transparent: true });
    const wire = new THREE.Mesh(wireGeo, wireMat);
    wire.renderOrder = 4;
    group.add(wire);
    const wireCount = wireGeo.index.count;
    return { group, hingeUp, hingeLo, teeth, matUp, matLo, wire, wireMat, wireCount };
  }

  const toNatural = (m) => { if (theme.natural) { m.vertexColors = true; m.sheen = 0.12; m.clearcoat = 0.7; m.roughness = 0.3; m.color.set('#fdfaf4'); } return m; };
  if (theme.natural) { pulpMat.color.set('#cf6a5c'); pulpMat.sheen = 0.15; tiMat.color.set('#d3d3cf'); tiMat.roughness = 0.3; tiMat.side = THREE.DoubleSide; abutMat.color.set('#dcdad3'); }
  toNatural(enamelUpper); toNatural(enamelLower);
  /* ---------- Build geometry progressively (prototype procedural assets) ---------- */
  const q = quality;
  const meshes = {};
  await tick();
  let ready = null;
  if (theme.natural) try { ready = await loadNaturalMolar(theme.model || 'assets/models/tooth.bin.gz'); } catch (e) { console.warn('[stage] pre-built tooth unavailable, building it here.', e); }
  const wholeGeo = ready ? ready.whole : buildMolarWhole(q);
  addCylindricalUV(wholeGeo);
  const enamelWhole = toNatural(porcelainMaterial());
  meshes.whole = new THREE.Mesh(wholeGeo, enamelWhole);
  meshes.whole.renderOrder = 3;
  molar.add(meshes.whole);

  // Contour "hologram" skin: the material transition used in scan/statement moments.
  holoMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uA: { value: 0 }, uT: { value: 0 }, uC: { value: new THREE.Color(theme.holo || '#d9f0c8') } },
    vertexShader: `varying vec3 vP; varying vec3 vN; varying vec3 vV;
      void main(){ vP = position; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uA, uT; uniform vec3 uC; varying vec3 vP; varying vec3 vN; varying vec3 vV;
      void main(){
        float fres = pow(1.0 - abs(dot(normalize(vN), vV)), 2.0);
        float lines = smoothstep(0.86, 1.0, abs(sin((vP.y * 34.0) - uT * 1.6)));
        float sweep = smoothstep(0.12, 0.0, abs(fract(vP.y * 0.35 - uT * 0.25) - 0.5));
        float a = (lines * 0.55 + fres * 0.8 + sweep * 0.5) * uA;
        gl_FragColor = vec4(uC * (0.7 + sweep), a);
      }`,
  });
  meshes.holo = new THREE.Mesh(wholeGeo, holoMat);
  meshes.holo.scale.setScalar(1.004);
  meshes.holo.renderOrder = 7;
  molar.add(meshes.holo);
  resize();
  if (!theme.natural) onReady && onReady();

  const rest = (async () => {
  await tick();
  const set = ready || buildMolarSet(q);
  ['upper', 'lower'].forEach((k) => addCylindricalUV(set[k]));
  meshes.upper = new THREE.Mesh(set.upper, enamelUpper);
  meshes.lower = new THREE.Mesh(set.lower, enamelLower);
  meshes.dentin = new THREE.Mesh(set.dentin, dentinMat);
  meshes.pulp = new THREE.Mesh(set.pulp, pulpMat);
  meshes.upper.renderOrder = 3; meshes.lower.renderOrder = 3;
  meshes.dentin.renderOrder = 2; meshes.pulp.renderOrder = 1;
  molar.add(meshes.pulp, meshes.dentin, meshes.lower, meshes.upper);

  // Implant restoration parts (hidden until needed)
  meshes.implant = new THREE.Mesh(buildImplantGeometry(), tiMat);
  meshes.implant.scale.set(1.15, 0.98, 1.15);
  meshes.implant.position.y = CEJ_Y - 0.02;
  meshes.abutment = new THREE.Mesh(buildAbutmentGeometry(), abutMat);
  molar.add(meshes.implant, meshes.abutment);

  // Remaining assets stream in after the hero is on screen
  await tick();
  if (!theme.natural) { // the refined page never shows these three
  const inc = buildIncisorSet(q);
  addCylindricalUV(inc.tooth);
  meshes.incisor = new THREE.Mesh(inc.tooth, incisorMat);
  meshes.veneer = new THREE.Mesh(inc.veneer, veneerMat);
  incisor.add(meshes.incisor, meshes.veneer);
  await tick();
  meshes.aligner = new THREE.Mesh(buildAligner(q * 0.9), alignerMat);
  meshes.aligner.renderOrder = 6;
  molar.add(meshes.aligner);
  }
  await tick();

  // Digital-impression scan: solid tooth clipped below the scan plane, points above it
  const whole = wholeGeo;
  scanPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 1.2);
  scanSolidMat = toNatural(porcelainMaterial());
  scanSolidMat.clippingPlanes = [scanPlane];
  meshes.scanSolid = new THREE.Mesh(whole, scanSolidMat);
  const pts = samplePoints(whole.index ? whole.toNonIndexed() : whole, quality >= 1 ? 16000 : 9000);
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
  pointsMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uY: { value: 1.2 }, uA: { value: 1 }, uPR: { value: renderer.getPixelRatio() }, uColor: { value: new THREE.Color(theme.scan) } },
    vertexShader: `uniform float uPR; varying float vY;
      void main(){ vY = position.y; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = 2.2 * uPR * (6.0 / -mv.z); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uY, uA; uniform vec3 uColor; varying float vY;
      void main(){ vec2 c = gl_PointCoord - .5; if (dot(c,c) > .25) discard;
        float above = smoothstep(uY - 0.01, uY + 0.04, vY);
        float band = smoothstep(0.12, 0.0, abs(vY - uY));
        gl_FragColor = vec4(uColor + band * 0.2, (above * 0.85 + band * 0.6) * uA); }`,
  });
  meshes.points = new THREE.Points(pGeo, pointsMat);
  ring = new THREE.Mesh(new THREE.RingGeometry(0.0, 1.0, 96, 1), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uA: { value: 0 }, uC: { value: new THREE.Vector3(...theme.ring) } },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform float uA; uniform vec3 uC; varying vec2 vP; void main(){ float r = length(vP);
      float edge = smoothstep(0.93, 0.985, r) * smoothstep(1.0, 0.985, r);
      float fill = (1.0 - r) * 0.10;
      gl_FragColor = vec4(uC, (edge * 0.8 + fill) * uA); }`,
  }));
  ring.rotation.x = -Math.PI / 2;
  ring.scale.setScalar(0.95);
  meshes.ring = ring;
  scanGroup = new THREE.Group();
  scanGroup.rotation.set(0.12, 0.62, -0.1);
  scanGroup.add(meshes.scanSolid, meshes.points, ring);
  if (theme.natural) { // above the ring the tooth becomes a radiograph: dense enamel pale, roots softer, nerve canals dark
    meshes.points.visible = false;
    scanSolidMat.side = THREE.DoubleSide;
    const film = (geo, order, dark, base, rim) => {
      const mat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: dark ? 0 : 2, blending: dark ? 1 : 2, // front or both sides, normal or additive: the slim three.js build does not export every name
        uniforms: { uY: scanFilm, uA: scanAlpha, uBase: { value: base }, uRim: { value: rim } },
        vertexShader: `varying vec3 vP, vN, vV;
          void main(){ vP = position; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
        fragmentShader: `uniform float uY, uA, uBase, uRim; varying vec3 vP, vN, vV;
          void main(){
            if (vP.y < uY) discard;
            float f = 1.0 - abs(dot(normalize(vN), normalize(vV)));
            float edge = smoothstep(0.1, 0.0, vP.y - uY);
            ${dark ? 'gl_FragColor = vec4(0.055, 0.09, 0.065, uBase * (1.0 - f * f * 0.75) * uA);'
              : `float crown = mix(1.0, 1.2, smoothstep(-0.15, 0.35, vP.y));
            float a = uBase * crown + pow(f, 2.2) * uRim + edge * 0.22;
            gl_FragColor = vec4(vec3(0.84, 0.95, 0.86) * a * uA, 1.0);`}
          }`,
      });
      const mesh = new THREE.Mesh(geo, mat); mesh.renderOrder = order; scanGroup.add(mesh);
    };
    film(whole, 4, false, 0.13, 0.42);
    film(set.dentin, 5, false, 0.12, 0.2);
    film(set.pulp, 6, true, 0.82, 0);
    ring.renderOrder = 8;
  }
  rig.add(scanGroup);
  })().catch((e) => console.error('[stage] asset build failed', e));
  if (theme.natural) { // shaders compile in the background, so the page never freezes on the first frame
    await rest;
    if (renderer.compileAsync) await Promise.race([renderer.compileAsync(scene, camera), new Promise((r) => setTimeout(r, 4000))]);
    onReady && onReady();
  }

  /* ---------- Annotation anchors ---------- */
  const anchors = () => ({
    enamel: [meshes.upper, new THREE.Vector3(0.48, 0.62, 0.25)],
    dentin: [meshes.dentin, new THREE.Vector3(-0.36, 0.1, 0.2)],
    pulp: [meshes.pulp, new THREE.Vector3(0.1, 0.2, 0.1)],
    crown: [meshes.upper, new THREE.Vector3(0.52, 0.45, 0.1)],
    abutment: [meshes.abutment, new THREE.Vector3(-0.15, 0.25, 0.05)],
    implant: [meshes.implant, new THREE.Vector3(0.2, -0.55, 0.05)],
  });

  /* ---------- Resize / DPR adaptivity ---------- */
  // Phones: the browser bar slides in and out while scrolling, which changes innerHeight
  // every few frames. The stage is sized to the large viewport (100lvh) on touch screens,
  // and height-only changes are ignored, so the model never rescales mid-scroll.
  function resize(e) {
    const w = window.innerWidth;
    const h = touch ? (renderer.domElement.parentElement.clientHeight || window.innerHeight) : window.innerHeight;
    if (touch && e && w === W && Math.abs(h - H) < 160) return;
    W = w; H = h;
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
    if (pointsMat) pointsMat.uniforms.uPR.value = renderer.getPixelRatio();
  }
  window.addEventListener('resize', resize);
  let frameTimes = [], dpr = renderer.getPixelRatio();
  function adapt(dt) {
    frameTimes.push(dt);
    if (frameTimes.length < 90) return;
    const avg = frameTimes.reduce((a, b) => a + b, 0) / frameTimes.length;
    frameTimes = [];
    if (avg > 24 && dpr > 1) { dpr = Math.max(1, dpr - 0.25); renderer.setPixelRatio(dpr); renderer.setSize(W, H, false); }
  }

  /* ---------- Render a state ---------- */
  const v = new THREE.Vector3();
  const tmpColor = new THREE.Color();
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  if (!reduced) window.addEventListener('pointermove', (e) => { mouse.tx = (e.clientX / W) * 2 - 1; mouse.ty = (e.clientY / H) * 2 - 1; }, { passive: true });

  function setOpacity(mesh, o) {
    if (!mesh) return;
    mesh.visible = o > 0.005;
    mesh.material.opacity = o;
    mesh.material.depthWrite = o > 0.985;
  }

  /**
   * @param {object} F  final blended state
   * @param {number} t  seconds
   * @param {object} intro {p: 0..1}
   */
  function render(F, t, intro, dt) {
    adapt(dt * 1000);
    mouse.x += (mouse.tx - mouse.x) * 0.04; mouse.y += (mouse.ty - mouse.y) * 0.04;
    const ip = intro.p;
    const ease = 1 - Math.pow(1 - ip, 3);

    // camera
    const dist = F.dist + (1 - ease) * 2.6;
    const orbit = (F.orbit - (1 - ease) * 28 + mouse.x * 4) * D2R;
    const elev = (F.elev + mouse.y * -2.5) * D2R;
    camera.position.set(Math.sin(orbit) * Math.cos(elev) * dist, F.lookY + Math.sin(elev) * dist, Math.cos(orbit) * Math.cos(elev) * dist);
    camera.lookAt(0, F.lookY, 0);
    camera.setViewOffset(W, H, -F.shiftX * W, -F.shiftY * H, W, H);

    // idle motion
    const idle = reduced ? 0 : 1;
    molar.position.y = Math.sin(t * 0.55) * 0.035 * idle;
    spinAcc += ((F.vel || 0) * 2.4 + nudgeV) * dt;
    nudgeV *= Math.pow(0.04, dt);
    const tilt = reduced ? 0 : Math.max(-0.25, Math.min(0.25, (F.vel || 0) * 0.12));
    rig.rotation.z = lerpR(rig.rotation.z, -tilt, 0.08);
    molar.rotation.y = 0.62 + Math.sin(t * 0.22) * 0.07 * idle + F.spin + spinAcc;
    incisor.position.y = molar.position.y;
    incisor.rotation.y = -0.35 + Math.sin(t * 0.25) * 0.08 * idle + spinAcc * 0.5;
    rig.scale.setScalar(F.scale);

    // molar layers
    const m = F.molar;
    molar.visible = m > 0.005 || (F.holo || 0) > 0.005;
    const xr = F.enamel;
    enamelUpper.userData.uXray.value = xr;
    enamelLower.userData.uXray.value = xr;
    const split = !!meshes.upper && (F.crownLift > 0.002 || F.implant > 0.002);
    setOpacity(meshes.whole, split ? 0 : m * (1 - 0.86 * xr));
    enamelWhole.userData.uXray.value = xr;
    if (meshes.upper) {
      setOpacity(meshes.upper, split ? m * (1 - 0.86 * xr) : 0);
      setOpacity(meshes.lower, split ? m * (1 - 0.86 * xr) * (1 - F.implant) : 0);
    }
    setOpacity(meshes.dentin, m * xr * 0.72 * (1 - F.crownLift));
    setOpacity(meshes.pulp, m * xr * (1 - F.crownLift));
    if (!meshes.dentin) {}
    enamelUpper.normalScale.setScalar(F.texture * 0.2);
    enamelWhole.normalScale.setScalar(F.texture * 0.2);
    enamelLower.normalScale.setScalar(F.texture * 0.15);

    const lift = F.crownLift;
    if (meshes.upper) {
      meshes.upper.position.set(0, lift * 0.78, 0);
      meshes.upper.rotation.set(0, 0, lift * 0.06);
      setOpacity(meshes.implant, m * F.implant);
      setOpacity(meshes.abutment, m * F.implant);
      meshes.implant.position.y = CEJ_Y - 0.02 - (1 - F.implant) * 0.25 - lift * 0.08;
      meshes.abutment.position.y = CEJ_Y - 0.04 + lift * 0.3;
    }

    if (meshes.aligner) {
      setOpacity(meshes.aligner, m * F.aligner * 0.34);
      meshes.aligner.position.y = F.alignerLift * 0.42 + Math.sin(t * 0.8) * 0.01 * idle;
    }
    if (meshes.incisor) {
      incisor.visible = F.incisor > 0.005;
      setOpacity(meshes.incisor, F.incisor);
      setOpacity(meshes.veneer, F.incisor * (0.25 + 0.75 * Math.min(1, F.veneer * 2)));
      meshes.veneer.position.set(F.veneer * 0.34, F.veneer * 0.06, F.veneer * 0.3);
      meshes.veneer.rotation.set(-F.veneer * 0.1, F.veneer * 0.95, 0);
    }

    // contour skin
    if (holoMat) { const h = (F.holo || 0); meshes.holo.visible = h > 0.005; holoMat.uniforms.uA.value = h; holoMat.uniforms.uT.value = reduced ? 0 : t; }

    // pearls
    pearlGroup.visible = (F.pearl || 0) > 0.005;
    if (pearlGroup.visible) {
      pearlMat.opacity = F.pearl; pearlMat.depthWrite = F.pearl > 0.98;
      pearls.forEach((m, i) => {
        const [x, y, z] = m.userData.base, ph = m.userData.phase;
        const spread = 1 + (F.pearlSpread || 0) * 0.6;
        m.position.set(x * spread, y * spread + Math.sin(t * 0.6 + ph) * 0.05 * idle, z);
      });
      pearlGroup.rotation.y = (F.pearlSpin || 0) + Math.sin(t * 0.15) * 0.1 * idle;
    }

    // ribbon
    const rReveal = Math.min(1, Math.max(0, (ip - 0.12) / 0.88));
    ribbonMat.uniforms.uReveal.value = F.ribbon * (0.02 + 0.98 * (1 - Math.pow(1 - rReveal, 2)));
    ribbonMat.uniforms.uAlpha.value = F.ribbonAlpha;
    ribbonMat.uniforms.uTime.value = reduced ? 0 : t;
    backRibbonMat.uniforms.uAlpha.value = 0.45 * F.ribbonAlpha;
    backRibbonMat.uniforms.uReveal.value = ribbonMat.uniforms.uReveal.value;
    backRibbonMat.uniforms.uTime.value = reduced ? 0 : t * 0.6;
    ribbonGroup.visible = F.ribbonAlpha > 0.005 && F.ribbon > 0.005;
    ribbonGroup.scale.setScalar(F.ribbonScale);
    ribbonGroup.rotation.y = (F.ribbonScale - 1) * 0.6;
    ribbonGroup.position.x = (F.ribbonScale - 1) * -1.2;

    // scan
    if (meshes.points) {
      scanGroup.visible = F.scan > 0.005;
      scanGroup.rotation.y = 0.62 + Math.sin(t * 0.22) * 0.07 * idle + F.spin + spinAcc;
      if (theme.natural) { // the cut follows the tilted tooth, so it sits exactly on the ring
        scanGroup.updateWorldMatrix(true, false);
        scanPlane.normal.set(0, -1, 0); scanPlane.constant = F.scanY; scanPlane.applyMatrix4(scanGroup.matrixWorld);
        scanFilm.value = F.scanY; scanAlpha.value = F.scan;
      } else scanPlane.constant = F.scanY;
      scanSolidMat.opacity = F.scan; scanSolidMat.depthWrite = F.scan > 0.98;
      pointsMat.uniforms.uY.value = F.scanY;
      pointsMat.uniforms.uA.value = F.scan;
      ring.position.y = F.scanY;
      ring.material.uniforms.uA.value = F.scan * Math.min(1, Math.max(0, (1.1 - Math.abs(F.scanY)) * 2));
    }

    // moving-light backdrop: runs faster while the page is scrolled
    if (backdrop) {
      const bu = backdrop.material.uniforms;
      flowT += reduced ? 0 : dt * (1 + Math.min(6, Math.abs(F.vel || 0) * 4));
      bu.uT.value = flowT + 20;
      bu.uA.value = F.flow || 0;
      bu.uWarm.value = F.flowWarm || 0;
      bu.uZoom.value = F.flowZoom || 0;
      bu.uAsp.value = W / H;
      bu.uMouse.value.set(mouse.x, mouse.y);
      backdrop.visible = (F.flow || 0) > 0.005;
    }

    // dental arch
    if (arch) {
      const a = F.arch || 0;
      arch.group.visible = a > 0.005;
      if (arch.group.visible) {
        const op = Math.min(1, a * 1.5);
        [arch.matUp, arch.matLo].forEach((mt) => { mt.opacity = op; mt.depthWrite = op > 0.98; mt.userData.uXray && (mt.userData.uXray.value = 0); });
        const build = (F.archBuild || 0) * (1 - Math.pow(1 - ip, 2));
        const burst = F.archBurst || 0;
        arch.teeth.forEach((T, i) => {
          const k = smoothK((build - T.delay) / 0.5);
          T.mesh.position.lerpVectors(T.scatter, T.home, k).addScaledVector(T.out, burst * (0.8 + (i % 5) * 0.25));
          T.mesh.position.y += burst * ((i % 3) - 1) * 0.4;
          T.mesh.quaternion.slerpQuaternions(T.scatterQ, T.homeQ, k);
        });
        const open = F.archOpen || 0;
        arch.hingeUp.rotation.x = -open * 0.42;
        arch.hingeLo.rotation.x = open * 0.1;
        arch.group.position.y = molar.position.y + (F.archY || 0);
        arch.group.rotation.y = (F.archSpin || 0) + Math.sin(t * 0.18) * 0.12 * idle + spinAcc * 0.6;
        arch.group.rotation.x = (F.archTilt || 0);
        const w = F.wire || 0;
        arch.wire.visible = w > 0.005;
        arch.wireMat.opacity = Math.min(1, w * 2);
        arch.wire.geometry.setDrawRange(0, Math.floor(arch.wireCount * Math.min(1, w) / 6) * 6);
      }
    }

    veneerMat.color.lerp(veneerTarget, reduced ? 1 : 0.08);
    renderer.render(scene, camera);
  }

  /** Project annotation anchors to screen pixels. */
  function project(name) {
    const a = anchors()[name];
    if (!a || !a[0]) return null;
    a[0].updateWorldMatrix(true, false);
    v.copy(a[1]); a[0].localToWorld(v);
    v.project(camera);
    return { x: (v.x * 0.5 + 0.5) * W, y: (-v.y * 0.5 + 0.5) * H, z: v.z };
  }
  function centerOnScreen() {
    molar.updateWorldMatrix(true, false);
    v.set(0, 0, 0); molar.localToWorld(v); v.project(camera);
    return { x: (v.x * 0.5 + 0.5) * W, y: (-v.y * 0.5 + 0.5) * H };
  }

  function dispose() {
    scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
    renderer.dispose();
  }

  /** Shade chips: ease the veneer toward a new porcelain colour. */
  const veneerTarget = new THREE.Color(theme.veneer);
  function setVeneerShade(hex) { veneerTarget.set(hex); }

  /** Drag-to-spin: adds angular velocity (radians per second). */
  function nudge(v) { if (!reduced) nudgeV += v; }

  return { nudge, render, project, centerOnScreen, resize, dispose, renderer, rest, setVeneerShade, veneerTarget, veneerMat };
}
