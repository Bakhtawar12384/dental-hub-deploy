/* Treatments menu: opens on hover with a mouse, on click or tap everywhere, and with the keyboard */
(() => {
  const box = document.querySelector('[data-tm]'); if (!box) return;
  const btn = box.querySelector('button'), panel = box.querySelector('.tm'); let timer = 0, kept = false;
  const set = (on, keep = false) => { clearTimeout(timer); kept = on && keep; panel.classList.toggle('on', on); btn.setAttribute('aria-expanded', on); };
  const open = () => panel.classList.contains('on'), mouse = (f) => (e) => { if (e.pointerType === 'mouse') f(); };
  // a short wait each way, so crossing the bar does not flash the menu and a small slip does not close it
  box.addEventListener('pointerenter', mouse(() => { clearTimeout(timer); if (!open()) timer = setTimeout(set, 90, true); }));
  box.addEventListener('pointerleave', mouse(() => { clearTimeout(timer); if (!kept) timer = setTimeout(set, 240, false); }));
  btn.addEventListener('click', () => (open() && kept ? set(false) : set(true, true)));
  panel.addEventListener('click', (e) => { if (e.target.closest('a')) set(false); });
  document.addEventListener('pointerdown', (e) => { if (!box.contains(e.target)) set(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && open()) { const inside = box.contains(document.activeElement); set(false); if (inside) btn.focus(); } });
  box.addEventListener('focusout', (e) => { if (e.relatedTarget && !box.contains(e.relatedTarget)) set(false); });
})();
