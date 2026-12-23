/* Treatment pages: one picture, treated as you scroll. Everything is a function of the
   scroll position, so scrolling back up undoes it. CSS draws; this only sets numbers. */
const scene = document.querySelector('[data-scene]');
if (scene) {
  const beats = Object.fromEntries([...scene.querySelectorAll('[data-beat]')].map((e) => [e.dataset.beat, e]));
  const stage = scene.querySelector('.rc-stage'), cap = scene.querySelector('.rc-cap');
  const still = matchMedia('(prefers-reduced-motion: reduce)'), small = matchMedia('(max-width: 820px)');
  const wire = scene.querySelector('[data-wire]'), rows = wire ? JSON.parse(wire.dataset.wire) : [], lines = wire ? wire.querySelectorAll('path') : [];
  // the wire runs through the brackets, wherever the teeth are now
  const bend = (left) => rows.forEach((row, i) => { const p = row.map(([x, y, dx, dy]) => [x + dx * left, y + dy * left]); lines[i].setAttribute('d', p.reduce((d, [x, y], k) => { if (!k) return `M${x} ${y}`; const [a, b] = p[k - 1], m = (x - a) / 2; return `${d}C${a + m} ${b} ${x - m} ${y} ${x} ${y}`; }, '')); });
  const ease = (t) => t * t * (3 - 2 * t);
  let raf = 0, said = null; const last = {};
  const draw = () => {
    raf = 0;
    const vh = innerHeight, from = vh * (small.matches ? 0.98 : 0.7), to = vh * (small.matches ? 0.62 : 0.2);
    let now = 'start';
    for (const k in beats) {
      let q = Math.min(1, Math.max(0, (from - beats[k].getBoundingClientRect().top) / (from - to)));
      if (q > 0.5) now = k;
      if (still.matches) q = q > 0.5 ? 1 : 0;
      const e = ease(q).toFixed(3); if (e === last[k]) continue; // only what moved
      last[k] = e; stage.style.setProperty('--' + k, e); if (k === 'move' && wire) bend(1 - e);
    }
    stage.classList.toggle('is-sore', !!beats[now] && 'sore' in beats[now].dataset);
    if (now !== said) { said = now; cap.textContent = beats[now]?.dataset.cap || ''; cap.classList.toggle('on', !!beats[now]); for (const k in beats) beats[k].classList.toggle('is-now', k === now); }
  };
  // a picture made of many pieces appears as one, not piece by piece
  const art = scene.querySelector('.sc'), wait = art ? [...art.querySelectorAll('img[fetchpriority]')].filter((i) => !i.complete) : [];
  if (wait.length) { const show = () => art.classList.remove('is-loading'); art.classList.add('is-loading'); setTimeout(show, 4000); Promise.all(wait.map((i) => new Promise((r) => { i.onload = i.onerror = r; }))).then(show); }
  const ask = () => { if (!raf) raf = requestAnimationFrame(draw); };
  addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask);
  draw();
}
