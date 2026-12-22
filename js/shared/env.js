/* Shared runtime helpers: capability detection, smooth scroll, small utilities.
   GSAP, ScrollTrigger and Lenis are loaded as classic scripts (window globals). */

export const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export const coarsePointer = window.matchMedia('(pointer: coarse)').matches;
export const isMobile = () => window.matchMedia('(max-width: 820px)').matches;

export function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGL2RenderingContext && c.getContext('webgl2'));
  } catch (e) { return false; }
}

/** 0 = low, 1 = medium, 2 = high — used to scale geometry resolution, DPR and effects */
export function qualityTier() {
  const mem = navigator.deviceMemory || 4;
  const cores = navigator.hardwareConcurrency || 4;
  if (isMobile() || mem <= 2 || cores <= 2) return coarsePointer && mem <= 4 ? 0 : 1;
  return mem >= 8 && cores >= 8 ? 2 : 1;
}

export const libs = () => ({ gsap: window.gsap, ScrollTrigger: window.ScrollTrigger, Lenis: window.Lenis });

/** Lenis smooth scrolling, synced with GSAP. Disabled for reduced motion / touch-first devices. */
export function setupScroll() {
  const { gsap, ScrollTrigger, Lenis } = libs();
  if (!gsap || !ScrollTrigger) return { lenis: null, scrollTo: nativeScrollTo };
  gsap.registerPlugin(ScrollTrigger);
  if (coarsePointer) ScrollTrigger.config({ ignoreMobileResize: true });
  let lenis = null;
  if (Lenis && !reducedMotion && !coarsePointer) {
    lenis = new Lenis({ lerp: 0.11, smoothWheel: true, wheelMultiplier: 1.05 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    document.documentElement.classList.add('lenis');
  }
  // Short hops glide. Long jumps (past the 3D chapters) dip through a quick veil and land
  // instantly, so a visitor is never dragged through every pinned animation on the way.
  let veil = null, busy = false;
  const scrollTo = (target) => {
    const el = typeof target === 'string' ? document.querySelector(target) : target;
    if (!el) return;
    const y = el.getBoundingClientRect().top + window.scrollY;
    const far = Math.abs(y - window.scrollY) > window.innerHeight * 1.6;
    if (!far || reducedMotion) {
      if (lenis) lenis.scrollTo(y, { duration: 1.0, easing: (t) => 1 - Math.pow(1 - t, 4) });
      else if (reducedMotion) window.scrollTo(0, y);
      else nativeScrollTo(el);
      return;
    }
    if (busy) return;
    busy = true;
    if (!veil) { veil = document.createElement('div'); veil.className = 'nav-veil'; veil.setAttribute('aria-hidden', 'true'); document.body.appendChild(veil); }
    veil.classList.add('on');
    setTimeout(() => {
      if (lenis) lenis.scrollTo(y, { immediate: true, force: true }); else window.scrollTo(0, y);
      ScrollTrigger.update();
      requestAnimationFrame(() => requestAnimationFrame(() => { veil.classList.remove('on'); busy = false; }));
    }, 260);
  };
  return { lenis, scrollTo };
}
function nativeScrollTo(el) {
  el.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
}

/** Route same-page anchor links through the smooth scroller and move focus for keyboard users. */
export function wireAnchors(scrollTo, onNavigate) {
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute('href');
    if (id.length < 2) return;
    const el = document.querySelector(id);
    if (!el) return;
    e.preventDefault();
    onNavigate && onNavigate();
    scrollTo(el);
    history.replaceState(null, '', id);
    const focusTarget = el.matches('[tabindex], a, button, input') ? el : (el.querySelector('h1, h2, h3') || el);
    if (!focusTarget.hasAttribute('tabindex')) focusTarget.setAttribute('tabindex', '-1');
    setTimeout(() => focusTarget.focus({ preventScroll: true }), reducedMotion ? 0 : 900);
  });
}

/** Internal review flag — dismissible, remembered per session. */
export function reviewFlag() {
  const f = document.querySelector('.review-flag');
  if (!f) return;
  if (sessionStorage.getItem('gg-flag-off')) f.hidden = true;
  f.querySelector('button')?.addEventListener('click', () => { f.hidden = true; sessionStorage.setItem('gg-flag-off', '1'); });
}

/** Accessible tabs (roving tabindex, arrow keys, Home/End). */
export function tabs(root, { onChange, orientation = 'vertical' } = {}) {
  const list = root.querySelector('[role="tablist"]');
  const tabEls = [...root.querySelectorAll('[role="tab"]')];
  const select = (i, focus = false) => {
    tabEls.forEach((t, j) => {
      const on = i === j;
      t.setAttribute('aria-selected', on);
      t.tabIndex = on ? 0 : -1;
      const panel = document.getElementById(t.getAttribute('aria-controls'));
      if (panel) panel.hidden = !on;
    });
    if (focus) tabEls[i].focus();
    onChange && onChange(i, tabEls[i]);
  };
  tabEls.forEach((t, i) => t.addEventListener('click', () => select(i)));
  list.addEventListener('keydown', (e) => {
    const i = tabEls.indexOf(document.activeElement);
    if (i < 0) return;
    const next = orientation === 'vertical' ? ['ArrowDown', 'ArrowRight'] : ['ArrowRight', 'ArrowDown'];
    const prev = orientation === 'vertical' ? ['ArrowUp', 'ArrowLeft'] : ['ArrowLeft', 'ArrowUp'];
    let n = null;
    if (next.includes(e.key)) n = (i + 1) % tabEls.length;
    if (prev.includes(e.key)) n = (i - 1 + tabEls.length) % tabEls.length;
    if (e.key === 'Home') n = 0;
    if (e.key === 'End') n = tabEls.length - 1;
    if (n !== null) { e.preventDefault(); select(n, true); }
  });
  const start = Math.max(0, tabEls.findIndex((t) => t.getAttribute('aria-selected') === 'true'));
  select(start);
  return { select };
}

/** Demo booking form: client-side validation only. NOTHING is transmitted or stored. */
export function demoForm(form, { onSuccess } = {}) {
  if (!form) return;
  const status = form.querySelector('[data-form-status]');
  form.setAttribute('novalidate', '');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    let firstBad = null;
    form.querySelectorAll('[data-err]').forEach((n) => (n.textContent = ''));
    form.querySelectorAll('input, select, textarea').forEach((f) => {
      f.removeAttribute('aria-invalid');
      if (!f.checkValidity()) {
        f.setAttribute('aria-invalid', 'true');
        const err = form.querySelector(`[data-err="${f.name}"]`);
        if (err) err.textContent = f.dataset.msg || f.validationMessage;
        firstBad = firstBad || f;
      }
    });
    if (firstBad) {
      status.textContent = 'Please check the highlighted fields.';
      firstBad.focus();
      return;
    }
    const data = new FormData(form);
    const name = (data.get('name') || '').toString().split(' ')[0];
    form.reset();
    status.textContent = `Thank you${name ? ', ' + name : ''}. This is a demonstration form — nothing was sent or stored. In production, the practice would contact you to confirm a time.`;
    status.focus?.();
    onSuccess && onSuccess();
  });
}

export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const smooth = (t) => t * t * (3 - 2 * t);
