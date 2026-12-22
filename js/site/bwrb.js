/* BWRB variant: "The Dental Hub" in black, white, red and blue. Same story as green.js.
   Story: implant crown at centre stage → it separates into crown, abutment and
   post → x-ray of a natural tooth → statement → treatment card stack → the
   dentist → before/after postcards → x-rays → first-visit postcards →
   questions → booking. */
import { run } from './engine.js';

const C = {
  mist: '#07080C', sage: '#0A1133', porc: '#0B0D14', forest: '#07080C', pine: '#05060A',
};

run({
  base: { stageL: C.mist, stageR: C.mist, split: 0 },
  theme: {
    ribbon: { tint: '#E9EDFF', warm: '#ffffff' },
    backRibbon: { tint: '#DDE2F5', warm: '#F7F7F7' },
    scan: '#D6DEFF', ring: [0.86, 0.94, 0.82],
    fill: '#E6EBFF', hemiSky: '#FFFFFF', hemiGround: '#1A2140', env: 0.9,
  },
  keyframes: ({ mobile: m, hex }) => {
    const sx = (d, mob = 0) => (m ? mob : d);
    return [
      { at: ['top', 0], v: { shiftX: m ? 0 : 0.16, shiftY: sx(0.04, 0.07), dist: sx(7.9, 14), orbit: 16, elev: 6, lookY: -0.1, implant: 1, crownLift: 0, lblHero: m ? 0 : 1, ribbon: 1, ribbonAlpha: 1, split: 0, glow: 1, stageL: hex(C.mist), stageR: hex(C.mist) } },
      { at: ['craft', 0], v: { lblHero: 0, shiftX: sx(0.2), shiftY: sx(0.02, 0.24), crownLift: 0.12, dist: sx(7.6, 11.8), orbit: 28, elev: 10, lookY: 0, ribbonAlpha: 0.35, glow: 0.4, stageL: hex(C.porc), stageR: hex(C.porc) } },
      { at: ['craft', 0.55], v: { crownLift: 1, implant: 1, lblExplode: 1, dist: sx(8.6, 12.6), orbit: 40, elev: 12, lookY: 0.12, ribbonAlpha: 0 } },
      { at: ['craft', 0.95], v: { orbit: 48 } },
      { at: ['depth', 0], v: { lblExplode: 0, crownLift: 0, implant: 0, shiftY: sx(0.02, 0.26), dist: sx(4.4, 10.2), orbit: -6, elev: 16, lookY: 0.3, texture: 1, glow: 0.5, stageL: hex(C.sage), stageR: hex(C.sage) } },
      { at: ['depth', 0.3], v: { dist: sx(4, 9.4), orbit: -14, lookY: 0.42, elev: 20 } },
      { at: ['depth', 0.65], v: { dist: sx(5.8, 11), orbit: 8, elev: 8, lookY: -0.12, enamel: 1, lblLayers: 1, texture: 0.2 } },
      { at: ['depth', 0.92], v: { orbit: 14 } },
      // Statement: a forest circle opens from the centre, the tooth turns to glowing contours
      { at: ['promise', 0], v: { wipe: 1, lblLayers: 0, enamel: 0, texture: 0, molar: 0, holo: 0, shiftX: 0, shiftY: sx(0.02, 0.05), dist: sx(8.2, 12), orbit: -30, elev: 10, lookY: 0.05, glow: 0 } },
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
