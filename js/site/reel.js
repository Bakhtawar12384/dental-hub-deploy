/* Reviews: one pinned stage, one review at a time. Scroll lights the words, then the
   camera pushes through to the next. Everything is a function of scroll position, so it
   runs backwards too. Without JS or with reduced motion it stays a plain list. */
const sec = document.querySelector('[data-reel]');
if (sec && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const scenes = [...sec.querySelectorAll('[data-scene]')], n = scenes.length;
  const clamp = (v) => Math.min(1, Math.max(0, v)), out = (t) => 1 - (1 - t) ** 3;
  const words = scenes.map((s) => {
    const p = s.querySelector('[data-say]');
    if (!p) return [];
    const parts = p.textContent.trim().split(/\s+/);
    p.textContent = '';
    return parts.map((w, i) => {
      const e = document.createElement('span');
      e.textContent = w;
      p.append(e, i < parts.length - 1 ? ' ' : '');
      return e;
    });
  });
  const light = document.createElement('div');
  light.className = 'reel-light';
  scenes[0].before(light);
  sec.style.setProperty('--n', n);
  sec.classList.add('is-reel');
  const UNITS = n - 1 + 0.5; // the last scene only has to arrive
  let last = -1, raf = 0;
  const draw = () => {
    raf = 0;
    const r = sec.getBoundingClientRect(), f = clamp(-r.top / Math.max(1, r.height - innerHeight)) * UNITS;
    if (Math.abs(f - last) < 0.0008) return;
    last = f;
    // A slow light crosses from left to right behind the words, then settles in the middle
    const g = f / UNITS, sway = g < 0.75 ? -34 + g * 90 : 33.5 * (1 - (g - 0.75) * 4);
    light.style.transform = `translate3d(${sway.toFixed(2)}vw, 0, 0) scale(${(0.9 + g * 0.35).toFixed(3)})`;
    scenes.forEach((s, i) => {
      const t = f - i;
      const a = i ? out(clamp((t + 0.02) / 0.2)) : 1; // arriving
      const z = i < n - 1 ? clamp((t - 0.82) / 0.16) : 0; // leaving, towards the viewer
      const o = Math.min(a, 1 - z), key = o.toFixed(3) + z.toFixed(3);
      if (s._k !== key) {
        s._k = key;
        s.style.opacity = o.toFixed(3);
        s.style.transform = `translate3d(0, ${((1 - a) * 14).toFixed(2)}vh, 0) scale(${(0.86 + a * 0.14 + z * z * 0.3).toFixed(4)})`;
        s.style.pointerEvents = o > 0.6 ? '' : 'none';
      }
      const w = words[i], lit = (i ? clamp((t - 0.06) / 0.28) : clamp((t + 0.12) / 0.4)) * (w.length + 2);
      w.forEach((e, k) => {
        const v = (0.16 + 0.84 * clamp((lit - k) / 2)).toFixed(2);
        if (e._v !== v) { e._v = v; e.style.opacity = v; }
      });
    });
  };
  const req = () => { raf ||= requestAnimationFrame(draw); };
  addEventListener('scroll', req, { passive: true });
  // Any review, at any window size, fits between its label and the edge of the screen
  const label = sec.querySelector('.kicker');
  const fit = () => scenes.forEach((s) => {
    const p = s.querySelector('[data-say]'), c = s.querySelector('figcaption');
    if (!p || !c) return;
    p.style.fontSize = '';
    const from = Math.max(s.offsetTop, label ? label.offsetTop + label.offsetHeight + 12 : 0);
    const room = s.offsetTop + s.clientHeight - parseFloat(getComputedStyle(s).paddingBottom) - from;
    let size = parseFloat(getComputedStyle(p).fontSize);
    while (size > 24 && c.offsetTop + c.offsetHeight - p.offsetTop > room) p.style.fontSize = `${size *= 0.96}px`;
  });
  fit();
  document.fonts?.ready.then(fit);
  addEventListener('resize', () => { fit(); last = -1; req(); });
  // Tabbing to the button brings its scene on screen
  sec.querySelectorAll('.reel-end a').forEach((a) => a.addEventListener('focus', (e) => {
    if (!e.target.matches(':focus-visible')) return;
    scrollTo({ top: sec.getBoundingClientRect().bottom + scrollY - innerHeight, behavior: 'instant' });
  }));
  draw();
}
