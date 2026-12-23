/* Green variant: "The Dental Hub". Cool sage, mixed-weight grotesk type.
   Story: implant crown at centre stage → it separates into crown, abutment and
   post → x-ray of a natural tooth → statement → treatment card stack → the
   dentist → before/after postcards → x-rays → first-visit postcards →
   questions → booking. */
import { run } from './engine.js?v=20261223za';

/* index.html opts in to the refined teeth and pacing; green.html keeps the original */
const N = document.body.hasAttribute('data-refined');

const C = {
  mist: '#E3E8DE', sage: '#C9D4BF', porc: '#F2F4EF', forest: '#263325', pine: '#182019',
};

run({
  base: { stageL: C.mist, stageR: C.mist, split: 0 },
  theme: {
    ribbon: { tint: '#e3ecdb', warm: '#ffffff' },
    backRibbon: { tint: '#d6e1cc', warm: '#f4f6f1' },
    scan: '#dfeed3', ring: [0.86, 0.94, 0.82],
    fill: '#dbe6d0', hemiSky: '#f3f6ef', hemiGround: '#6c7f60', env: N ? 0.62 : 0.95, natural: N,
    model: matchMedia('(max-width: 820px)').matches ? 'assets/models/tooth-m.bin.gz' : 'assets/models/tooth.bin.gz', // same as the preloads in index.html
  },
  keyframes: ({ mobile: m, hex }) => {
    const sx = (d, mob = 0) => (m ? mob : d);
    // Review teeth stand further back on upright tablets and on short phones
    const far = m ? (window.innerHeight < 700 ? 1.25 : 1) : Math.min(1.7, Math.max(1, 1.45 * window.innerHeight / window.innerWidth));
    return [
      { at: ['top', 0], v: { shiftX: m ? 0 : 0.16, shiftY: sx(0.04, N ? -0.035 : 0.07), dist: N ? sx(7, window.innerHeight < 700 ? 16.5 : 14) : sx(7.9, 14), orbit: 16, elev: N ? 15 : 6, lookY: -0.1, implant: 1, crownLift: 0, lblHero: m ? 0 : 1, ribbon: N ? 0 : 1, ribbonAlpha: N ? 0 : 1, split: 0, glow: 1, stageL: hex(C.mist), stageR: hex(C.mist) } },
      { at: ['craft', 0], v: { lblHero: 0, shiftX: sx(0.2), shiftY: sx(0.02, 0.24), crownLift: 0.12, dist: sx(7.6, 11.8), orbit: 28, elev: 10, lookY: 0, ribbonAlpha: 0.35, glow: 0.4, stageL: hex(C.porc), stageR: hex(C.porc) } },
      { at: ['craft', 0.55], v: { crownLift: 1, implant: 1, lblExplode: 1, dist: sx(8.6, 12.6), orbit: 40, elev: 12, lookY: 0.12, ribbonAlpha: 0 } },
      { at: ['craft', 0.95], v: { orbit: 48 } },
      { at: ['depth', 0], v: { lblExplode: 0, crownLift: 0, implant: 0, shiftY: sx(0.02, 0.26), dist: sx(4.4, 10.2), orbit: -6, elev: 16, lookY: 0.3, texture: 1, glow: 0.5, stageL: hex(C.sage), stageR: hex(C.sage) } },
      { at: ['depth', 0.3], v: { dist: sx(4, 9.4), orbit: -14, lookY: 0.42, elev: 20 } },
      { at: ['depth', 0.65], v: { dist: sx(5.8, 11), orbit: 8, elev: 8, lookY: -0.12, enamel: 1, lblLayers: 1, texture: 0.2 } },
      { at: ['depth', 0.92], v: { orbit: 14 } },
      // Statement: a forest circle opens from the centre, the tooth turns to glowing contours
      { at: ['promise', 0], v: { wipe: 1, lblLayers: 0, enamel: 0, texture: 0, molar: 0, holo: 0, shiftX: 0, shiftY: sx(0.02, 0.05), dist: sx(8.2, 12), orbit: -30, elev: 10, lookY: 0.05, glow: 0 } },
      // Reviews: each one has its own tooth. Positions are scenes (0, 1, 2, end = 3) of the 3.5-unit reel.
      ...(N ? [
        { at: ['reel', -0.1], v: { molar: 0, enamel: 1, texture: 0.2, shiftX: sx(0.27), shiftY: sx(0, window.innerHeight < 700 ? -0.215 : -0.19), dist: sx(6, 14.5) * far, orbit: -34, elev: 8, lookY: 0 } },
        { at: ['reel', 0.05 / 3.5], v: { molar: 1, orbit: -18 } }, // a root canal: see-through, the nerve glowing
        { at: ['reel', 0.8 / 3.5], v: { orbit: 14 } },
        { at: ['reel', 0.96 / 3.5], v: { molar: 0, orbit: 24, dist: sx(5, 12.5) * far } },
        { at: ['reel', 0.98 / 3.5], v: { enamel: 0, texture: 0.5, orbit: -40, elev: 16, dist: sx(6, 14.5) * far } },
        { at: ['reel', 1.15 / 3.5], v: { molar: 1, orbit: -24 } }, // a whole, healthy tooth
        { at: ['reel', 1.8 / 3.5], v: { orbit: 14 } },
        { at: ['reel', 1.96 / 3.5], v: { molar: 0, orbit: 24, dist: sx(5, 12.5) * far } },
        { at: ['reel', 1.98 / 3.5], v: { implant: 1, crownLift: 0, texture: 0, orbit: 0, elev: 10, shiftY: sx(0.05, window.innerHeight < 700 ? -0.2 : -0.15), dist: sx(8.6, 19) * far } },
        { at: ['reel', 2.15 / 3.5], v: { molar: 1, orbit: 10 } }, // a crown lifting off its post
        { at: ['reel', 2.8 / 3.5], v: { crownLift: 1, orbit: 36 } },
        { at: ['reel', 2.96 / 3.5], v: { molar: 0, orbit: 44 } },
        { at: ['reel', 2.98 / 3.5], v: { implant: 0, crownLift: 0, shiftX: 0, shiftY: 0.02 } },
      ] : []),
      { at: ['promise', 1], v: { orbit: 40, elev: 4 } },
      // Treatments: the 3D model steps aside (canvas off) so the card stack has the stage to itself
      { at: ['treatments', 0], v: { wipe: 0, holo: 0, canvas: 0, molar: 1, incisor: 0, veneer: 0, shiftX: 0, shiftY: 0, dist: 8.2, orbit: 30, elev: 10, lookY: 0, stageL: hex(C.porc), stageR: hex(C.porc) } },
      { at: ['treatments', 1], v: { canvas: 0 } },
      { at: ['people', 0], v: { canvas: 0, molar: 0, ribbon: 0, ribbonAlpha: 0, orbit: 120, stageL: hex(C.mist), stageR: hex(C.mist) } },
      { at: ['studio', 1], v: { canvas: 0, stageL: hex(C.mist), stageR: hex(C.mist) } },
      { at: ['scan', 0], v: { canvas: 1, scan: 1, scanY: 1.25, shiftX: sx(0.2), shiftY: sx(0.02, 0.28), dist: sx(6.4, 10.8), orbit: 30, elev: 14, lookY: -0.05, stageL: hex(C.pine), stageR: hex(C.pine) } },
      { at: ['scan', 0.85], v: { scanY: -1.25, orbit: -24, elev: 18 } },
      { at: ['visit', 0], v: { canvas: 0, scan: 0, stageL: hex(C.sage), stageR: hex(C.sage) } },
      { at: ['faq', 0], v: { stageL: hex(C.mist), stageR: hex(C.mist) } },
      { at: ['faq', 0], v: { canvas: 0, ribbon: 1, ribbonAlpha: 0.9, ribbonScale: 1.6, shiftX: sx(-0.08, 0), shiftY: sx(0.05, 0.1), dist: 7.2, orbit: 12, elev: 4, lookY: 0.2 } },
      { at: ['book', 0], v: { canvas: 0 } },
      { at: ['book', 1], v: { orbit: -8 } },
    ];
  },
});
