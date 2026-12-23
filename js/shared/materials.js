/* Shared PBR materials + studio lighting for the dental scenes. */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export function createRenderer(canvas, { dprMax = 1.75, alpha = true } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprMax));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.setClearColor(0x000000, 0);
  return renderer;
}

/** Soft studio: PMREM room environment + large key, fill and rim lights. */
export function studioLights(scene, renderer, { warmth = 1, envIntensity = 0.9 } = {}) {
  const bakeEnv = () => {
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.035).texture;
    pmrem.dispose();
    return scene.environment;
  };
  const envTex = bakeEnv();
  scene.environmentIntensity = envIntensity;
  // Phones drop the graphics context when the visitor switches apps. three.js restores the models
  // but not this baked light, so the tooth came back dark. Bake it again.
  renderer.domElement.addEventListener('webglcontextrestored', () => setTimeout(bakeEnv, 0));

  const key = new THREE.DirectionalLight(new THREE.Color().setHSL(0.09, 0.35 * warmth, 0.92), 2.2);
  key.position.set(-3.5, 4.5, 4);
  const fill = new THREE.DirectionalLight(new THREE.Color('#dfe6d6'), 0.65);
  fill.position.set(4, 1, 3);
  const rim = new THREE.DirectionalLight(new THREE.Color('#fff4e6'), 1.8);
  rim.position.set(2.5, 3, -4.5);
  const amb = new THREE.HemisphereLight(new THREE.Color('#f6f1e8'), new THREE.Color('#7d8770'), 0.45);
  scene.add(key, fill, rim, amb);
  return { key, fill, rim, amb, envTex };
}

/** Procedural micro-surface normal map (enamel perikymata-like striation + fine noise). */
let _enamelNormal = null;
export function enamelNormalMap() {
  if (_enamelNormal) return _enamelNormal;
  const S = 256;
  const h = new Float32Array(S * S);
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const grid = (n) => { const g = new Float32Array(n * n); for (let i = 0; i < g.length; i++) g[i] = rnd(); return g; };
  const octs = [[8, 0.5], [16, 0.3], [48, 0.2]].map(([n, a]) => ({ n, a, g: grid(n) }));
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let v = 0;
    for (const o of octs) {
      const fx = (x / S) * o.n, fy = (y / S) * o.n;
      const x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
      const s = (t) => t * t * (3 - 2 * t);
      const g = (i, j) => o.g[((j % o.n) * o.n) + (i % o.n)];
      const a = g(x0, y0), b = g(x0 + 1, y0), c = g(x0, y0 + 1), d = g(x0 + 1, y0 + 1);
      v += o.a * (a + (b - a) * s(tx) + (c - a) * s(ty) + (a - b - c + d) * s(tx) * s(ty));
    }
    v += 0.06 * Math.sin((y / S) * Math.PI * 2 * 22 + v * 3); // fine horizontal growth lines
    h[y * S + x] = v;
  }
  const c = document.createElement('canvas'); c.width = c.height = S;
  const ctx = c.getContext('2d'); const img = ctx.createImageData(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const l = h[y * S + ((x - 1 + S) % S)], r = h[y * S + ((x + 1) % S)];
    const u = h[((y - 1 + S) % S) * S + x], d = h[((y + 1) % S) * S + x];
    let nx = (l - r) * 2.2, ny = (u - d) * 2.2, nz = 1;
    const len = Math.hypot(nx, ny, nz); nx /= len; ny /= len; nz /= len;
    const i = (y * S + x) * 4;
    img.data[i] = (nx * 0.5 + 0.5) * 255; img.data[i + 1] = (ny * 0.5 + 0.5) * 255; img.data[i + 2] = (nz * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.colorSpace = THREE.NoColorSpace;
  _enamelNormal = tex;
  return tex;
}

/** Cylindrical UVs for generated geometry (needed for the micro normal map). */
export function addCylindricalUV(g) {
  const p = g.attributes.position.array;
  const uv = new Float32Array((p.length / 3) * 2);
  for (let i = 0, j = 0; i < p.length; i += 3, j += 2) {
    uv[j] = Math.atan2(p[i + 2], p[i]) / (Math.PI * 2) + 0.5;
    uv[j + 1] = p[i + 1] * 0.5 + 0.5;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

/**
 * Porcelain / enamel: warm off-white, soft sheen, clearcoat glaze.
 * `uXray` (0–1) lifts alpha at grazing angles so the shell reads as a
 * translucent glaze when internal structures are revealed.
 */
export function porcelainMaterial({ color = '#f6f3ee', roughness = 0.26, clearcoat = 0.8, sheen = 0.55, normalMap = true } = {}) {
  const m = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(color),
    roughness,
    metalness: 0,
    clearcoat,
    clearcoatRoughness: 0.16,
    sheen,
    sheenRoughness: 0.6,
    sheenColor: new THREE.Color('#fff1dc'),
    specularIntensity: 0.6,
    specularColor: new THREE.Color('#fff8ee'),
    ior: 1.55,
    transparent: true,
    opacity: 1,
  });
  if (normalMap) { m.normalMap = enamelNormalMap(); m.normalScale = new THREE.Vector2(0, 0); }
  m.userData.uXray = { value: 0 };
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uXray = m.userData.uXray;
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', 'uniform float uXray;\nvoid main() {')
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
        float gg_fres = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 2.2);
        gl_FragColor.a = mix(gl_FragColor.a, min(1.0, gl_FragColor.a + gg_fres * 0.85), uXray);
        gl_FragColor.rgb += vec3(0.06, 0.055, 0.045) * gg_fres * uXray;`);
  };
  m.customProgramCacheKey = () => 'gg-porcelain';
  return m;
}

export function dentinMaterial() {
  return new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#e6d3b6'), roughness: 0.55, sheen: 0.4, sheenColor: new THREE.Color('#f3dfc2'), transparent: true });
}
export function pulpMaterial() {
  return new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#c79f8f'), roughness: 0.5, sheen: 0.6, sheenColor: new THREE.Color('#f0cdbd'), transparent: true });
}
export function titaniumMaterial() {
  return new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#bdb7ab'), metalness: 1, roughness: 0.34, clearcoat: 0.2, transparent: true });
}
export function clearShellMaterial() {
  return new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#eef2ea'), roughness: 0.12, metalness: 0, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide, clearcoat: 1, clearcoatRoughness: 0.08, specularIntensity: 1 });
}

/**
 * Frosted ribbon: translucent silk/glass with luminous edges and a fine
 * frosted dot pattern. Custom shader for full control over the soft
 * transmission look without the cost of a transmission pass.
 */
export function ribbonMaterial({ tint = '#e9efe2', warm = '#fff3e2', alpha = 1, dots = 1, dotX = 620, wave = 1, fade = 0.05 } = {}) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uReveal: { value: 1 },
      uAlpha: { value: alpha },
      uDots: { value: dots },
      uDotX: { value: dotX },
      uWave: { value: wave },
      uFade: { value: fade },
      uTint: { value: new THREE.Color(tint) },
      uWarm: { value: new THREE.Color(warm) },
      uLight: { value: new THREE.Vector3(-0.5, 0.8, 0.6).normalize() },
    },
    vertexShader: /* glsl */`
      uniform float uTime, uWave;
      varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main(){
        vUv = uv;
        vec3 p = position + normal * uWave * (sin(uv.x * 14.0 / uWave + uTime * 0.55) * 0.022 + sin(uv.x * 5.0 / uWave - uTime * 0.3) * 0.03);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform float uTime, uReveal, uAlpha, uDots, uDotX, uFade; uniform vec3 uTint, uWarm, uLight;
      varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
      void main(){
        if (vUv.x > uReveal) discard;
        vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;
        float ndv = abs(dot(N, vV));
        float fres = pow(1.0 - ndv, 1.6);
        float edge = smoothstep(0.075, 0.0, vUv.y) + smoothstep(0.925, 1.0, vUv.y);
        // frosted micro-dots, denser toward the edges
        vec2 g = vec2(vUv.x * uDotX, vUv.y * 26.0);
        vec2 cell = floor(g); vec2 f = fract(g) - 0.5;
        float rnd = hash(cell);
        float dens = mix(0.18, 0.85, pow(abs(vUv.y - 0.5) * 2.0, 1.5));
        float dotm = step(rnd, dens) * smoothstep(0.32, 0.12, length(f)) * uDots;
        vec3 R = reflect(-normalize(uLight), N);
        float spec = pow(max(dot(R, vV), 0.0), 28.0);
        float sheen = pow(max(dot(N, normalize(uLight + vV)), 0.0), 6.0);
        vec3 col = mix(uTint, uWarm, clamp(fres * 0.8 + spec + edge * 0.5, 0.0, 1.0)) + spec * 0.35 + edge * 0.08;
        float a = 0.12 + 0.55 * fres + 0.85 * edge + 0.3 * dotm + 0.45 * spec + 0.1 * sheen;
        float ends = smoothstep(0.0, uFade * 1.2, vUv.x) * smoothstep(uReveal, uReveal - uFade, vUv.x) * smoothstep(1.0, 1.0 - uFade * 1.4, vUv.x);
        gl_FragColor = vec4(col, clamp(a, 0.0, 0.95) * uAlpha * ends);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}
