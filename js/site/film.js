/* A film in short clips. Reaching a step plays its clip once, at its own speed, so it stays
   smooth however the page is scrolled. The next clip is fetched ahead; the old picture stays until it is ready. */
const box = document.querySelector('[data-film]');
if (box) {
  const { base, clips } = JSON.parse(box.dataset.film), stage = document.querySelector('.rc-stage'), cap = stage.querySelector('.rc-cap'), again = box.querySelector('button');
  const beats = [...document.querySelectorAll('[data-beat]')], still = matchMedia('(prefers-reduced-motion: reduce)'), small = matchMedia('(max-width: 820px)');
  const size = small.matches ? 's' : 'l', film = new Map(); let now = -2, raf = 0, said = '';

  const load = (name) => {
    if (!clips.includes(name)) return null; if (film.has(name)) return film.get(name);
    const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.tabIndex = -1; v.setAttribute('aria-hidden', 'true'); v.disablePictureInPicture = true;
    v.src = `${base}${name}-${size}.mp4`; v.addEventListener('ended', () => { if (v === live) box.classList.add('is-done'); }); v.addEventListener('timeupdate', words); box.insertBefore(v, again); film.set(name, v); return v;
  };
  let live = null;
  const show = (v) => { if (v !== live) return; for (const o of film.values()) { o.classList.toggle('on', o === v); if (o !== v) o.pause(); } box.classList.add('is-live'); };
  const end = (v) => { const go = () => { if (v !== live) return; v.addEventListener('seeked', () => show(v), { once: true }); v.currentTime = Math.max(0, v.duration - 0.04); box.classList.add('is-done'); words(); }; v.readyState ? go() : v.addEventListener('loadedmetadata', go, { once: true }); };
  const play = (v, asked) => {
    box.classList.remove('is-done'); if (still.matches && !asked) return end(v);
    v.currentTime = 0; v.play().then(() => ('requestVideoFrameCallback' in v ? v.requestVideoFrameCallback(() => show(v)) : show(v)), (e) => { if (e.name === 'NotAllowedError') end(v); });
  };
  const open = () => { box.classList.remove('is-live', 'is-done'); for (const o of film.values()) { o.pause(); o.classList.remove('on'); } live = null; };

  function words() {
    const b = beats[now]; let w = ''; if (b) { const q = live && live.duration ? live.currentTime / live.duration : 0; for (const [from, x] of JSON.parse(b.dataset.caps)) if (q >= from) w = x; stage.style.setProperty('--q', q.toFixed(2)); }
    if (w !== said) { said = w; if (w) cap.textContent = w; cap.classList.toggle('on', !!w); }
  }
  const read = () => {
    raf = 0; const line = innerHeight * (small.matches ? 0.8 : 0.6); let k = -1; beats.forEach((b, i) => { if (b.getBoundingClientRect().top < line) k = i; });
    if (k === now) return; now = k; const name = beats[k]?.dataset.beat; stage.dataset.now = name || '';
    beats.forEach((b, i) => b.classList.toggle('is-now', i === k)); const v = name && load(name);
    if (v) { live = v; play(v); } else open();
    words(); load(beats[k + 1]?.dataset.beat || ''); if (k < 1) load(clips[0]);
  };
  const ask = () => { if (!raf) raf = requestAnimationFrame(read); };
  addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask); again.addEventListener('click', () => { if (live) play(live, true); });
  document.addEventListener('visibilitychange', () => { if (live && !live.ended && !still.matches) document.hidden ? live.pause() : live.play().catch(() => {}); });
  read();
}
