/* Green variant: "The Dental Hub". Cool sage, mixed-weight grotesk type.
   Story: implant crown at centre stage → it separates into crown, abutment and
   post → x-ray of a natural tooth → treatment card stack → reviews → the dentist → before/after postcards → x-rays → first-visit postcards →
   questions → booking. */
import { run } from './engine.js?v=20261229e';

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
    // Phones: the opening tooth is sized and placed to stand in the gap between the headline and the text below it
    const vh = window.innerHeight, hero = document.getElementById('top'), y0 = hero.offsetTop;
    const above = hero.querySelector('.hero-h1'), below = hero.querySelector('.hero-foot');
    const from = (y0 + above.offsetTop + above.offsetHeight) / vh, to = (y0 + below.offsetTop + parseFloat(getComputedStyle(below).paddingTop)) / vh;
    const tall = Math.max(0.1, Math.min(0.32, to - from - 0.035)); // its height, as a share of the screen
    const short = m && vh < 700, small = short ? 1.3 : 1, low = short ? 0.02 : 0; // short phones: a smaller tooth, under the words
    return [
      { at: ['top', 0], v: { shiftX: m ? 0 : 0.16, shiftY: sx(0.04, N ? (from + to) / 2 - 0.49 : 0.07), dist: N ? sx(7, 3.54 / tall) : sx(7.9, 14), orbit: 16, elev: N ? 15 : 6, lookY: -0.1, implant: 1, crownLift: 0, lblHero: m ? 0 : 1, ribbon: N ? 0 : 1, ribbonAlpha: N ? 0 : 1, split: 0, glow: 1, stageL: hex(C.mist), stageR: hex(C.mist) } },
      // Phones: it rises with the page until the text under it has faded, then drops to its place below the next words
      ...(m && N ? [0.11, 0.22].map((s) => ({ at: ['top', 0, s], v: { shiftY: (from + to) / 2 - 0.49 - s } })) : []),
      { at: ['craft', 0], v: { lblHero: 0, shiftX: sx(0.2), shiftY: sx(0.02, low + 0.24), crownLift: 0.12, dist: sx(7.6, 11.8 * small), orbit: 28, elev: 10, lookY: 0, ribbonAlpha: 0.35, glow: 0.4, stageL: hex(C.porc), stageR: hex(C.porc) } },
      { at: ['craft', 0.55], v: { crownLift: 1, implant: 1, lblExplode: 1, dist: sx(8.6, 12.6 * small), orbit: 40, elev: 12, lookY: 0.12, ribbonAlpha: 0 } },
      { at: ['craft', 0.95], v: { orbit: 48 } },
      { at: ['depth', 0], v: { lblExplode: 0, crownLift: 0, implant: 0, shiftY: sx(0.02, low + 0.26), dist: sx(4.4, 10.2 * small), orbit: -6, elev: 16, lookY: 0.3, texture: 1, glow: 0.5, stageL: hex(C.sage), stageR: hex(C.sage) } },
      { at: ['depth', 0.3], v: { dist: sx(4, 9.4 * small), orbit: -14, lookY: 0.42, elev: 20 } },
      { at: ['depth', 0.65], v: { dist: sx(5.8, 11 * small), orbit: 8, elev: 8, lookY: -0.12, enamel: 1, lblLayers: 1, texture: 0.2 } },
      { at: ['depth', 1], v: { orbit: 14, canvas: 1 } },
      // Treatments: the tooth steps aside so the card stack has the stage to itself
      { at: ['depth', 1, sx(0.7, 0.28)], v: { canvas: 0, lblLayers: 0 } },
      { at: ['treatments', 0], v: { glow: 0, stageL: hex(C.porc), stageR: hex(C.porc) } },
      // Reviews: the section arrives on its own panel, and the stage turns forest green as that panel lands
      { at: ['promise', 0, -0.03], v: { wipe: 0, canvas: 0 } },
      { at: ['promise', 0], v: { wipe: 1, crownLift: 0, implant: 0, lblLayers: 0, enamel: 0, texture: 0, molar: 0, holo: 0, shiftX: 0, shiftY: sx(0.02, 0.05), dist: sx(8.2, 12), orbit: -30, elev: 10, lookY: 0.05, glow: 0 } },
      // Reviews: each one has its own tooth. Positions are scenes (0, 1, 2, end = 3) of the 3.5-unit reel.
      ...(N ? [
        { at: ['reel', 0], v: { canvas: 1, molar: 0, enamel: 1, texture: 0.2, shiftX: sx(0.27), shiftY: sx(0, window.innerHeight < 700 ? -0.215 : -0.19), dist: sx(6, 14.5) * far, orbit: -34, elev: 8, lookY: 0 } },
        { at: ['reel', 0.16 / 3.5], v: { molar: 1, orbit: -18 } }, // a root canal: see-through, the nerve glowing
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
      { at: ['people', 0, -0.03], v: { wipe: 1, canvas: 0 } }, // the green stays until the portrait covers it
      { at: ['people', 0], v: { wipe: 0, holo: 0, incisor: 0, veneer: 0, canvas: 0, molar: 0, ribbon: 0, ribbonAlpha: 0, orbit: 120, stageL: hex(C.mist), stageR: hex(C.mist) } },
      { at: ['studio', 1], v: { canvas: 0, stageL: hex(C.mist), stageR: hex(C.mist) } },
      { at: ['scan', 0, -0.03], v: { canvas: 0, stageL: hex(C.mist), stageR: hex(C.mist) } },
      { at: ['scan', 0], v: { canvas: 0, scan: 1, scanY: 1.25, shiftX: sx(0.2), shiftY: sx(0.02, low + 0.2), dist: sx(6.4, 13.6 * small), orbit: 30, elev: 14, lookY: -0.05, stageL: hex(C.pine), stageR: hex(C.pine) } },
      { at: ['scan', 0.12], v: { canvas: 1, scanY: 1.1 } },
      { at: ['scan', 0.72], v: { scanY: -1.35, orbit: 24, elev: 10 } }, // then the whole X-ray stays on screen
      { at: ['scan', 1], v: { orbit: 12 } },
      { at: ['scan', 1, 0.35], v: { canvas: 0 } },
      { at: ['visit', 0, -0.03], v: { stageL: hex(C.pine), stageR: hex(C.pine) } },
      { at: ['visit', 0], v: { canvas: 0, scan: 0, stageL: hex(C.sage), stageR: hex(C.sage) } },
      { at: ['faq', 0], v: { stageL: hex(C.sage), stageR: hex(C.sage) } },
      { at: ['faq', 0], v: { canvas: 0, ribbon: 1, ribbonAlpha: 0.9, ribbonScale: 1.6, shiftX: sx(-0.08, 0), shiftY: sx(0.05, 0.1), dist: 7.2, orbit: 12, elev: 4, lookY: 0.2 } },
      { at: ['book', 0], v: { canvas: 0 } },
      { at: ['book', 1], v: { orbit: -8 } },
    ];
  },
});

// Phones: text and tooth share one column. The hero's text fades as the tooth rises, and the words of the next
// two scenes appear once they have passed it, so neither is ever printed over the other
{
  const phone = matchMedia('(max-width: 820px)'), foot = document.querySelector('.hero-foot');
  const copies = ['craft', 'depth'].map((id) => document.getElementById(id)).map((s) => [s, s.querySelector('.copy')]);
  const clamp = (v) => Math.min(1, Math.max(0, v));
  const set = (el, v) => { const o = v >= 1 ? '' : v.toFixed(2); if (el.style.opacity !== o) el.style.opacity = o; };
  const pass = () => {
    const on = phone.matches && document.querySelector('#stage-canvas.ready');
    foot.parentElement.classList.toggle('tooth-passing', !!on && scrollY > innerHeight * 0.02);
    foot.style.setProperty('--gone', on ? (1 - clamp((scrollY / innerHeight - 0.03) / 0.17)).toFixed(2) : 1);
    copies.forEach(([s, c]) => set(c, on ? 1 - clamp((s.getBoundingClientRect().top / innerHeight - 0.02) / 0.1) : 1));
  };
  addEventListener('scroll', pass, { passive: true }); addEventListener('resize', pass); pass();
}

// The panel a section arrives on is dropped once it fills the screen and the stage behind has its colour
{
  const panels = ['promise', 'scan'].map((id) => document.getElementById(id));
  const drop = () => panels.forEach((p) => p.classList.toggle('is-in', p.getBoundingClientRect().top <= 0));
  addEventListener('scroll', drop, { passive: true }); addEventListener('resize', drop); drop();
}
