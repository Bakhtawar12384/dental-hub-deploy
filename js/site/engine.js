/* Growth Genie dental site engine, shared by the green and peach variants.
   Each variant passes a config (palette, 3D theme, scroll keyframes).

   How it works
   - One persistent WebGL stage sits behind the page. Scroll position is mapped
     to a keyframe track (camera, model layers, background colours). Every value
     is interpolated from scroll, so everything reverses when scrolling back.
   - DOM motion (masked headlines, word fill, horizontal track, clip expansion,
     parallax, magnetic buttons) is GSAP + ScrollTrigger, smooth scroll is Lenis.
   - Without JS the page is a normal, readable document. Without WebGL a static
     illustration replaces the canvas. Reduced motion gets static poses. */
import {
  reducedMotion, coarsePointer, isMobile, hasWebGL, qualityTier, libs, setupScroll, wireAnchors,
  lerp, clamp01, smooth,
} from '../shared/env.js';
import { setupCompanion } from './companion.js?v=20261229e';
import { sendToCrm } from './crm.js?v=20261218a';

const NUM_KEYS = ['shiftX', 'shiftY', 'scale', 'dist', 'elev', 'orbit', 'lookY', 'molar', 'enamel', 'crownLift', 'implant',
  'aligner', 'alignerLift', 'incisor', 'veneer', 'ribbon', 'ribbonAlpha', 'ribbonScale', 'scan', 'scanY', 'texture',
  'lblLayers', 'lblExplode', 'lblHero', 'canvas', 'split', 'glow', 'spin', 'sun', 'sunY', 'pearl', 'pearlSpread', 'pearlSpin', 'holo', 'wipe'];
const COLOR_KEYS = ['stageL', 'stageR'];
export const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

const BASE = {
  shiftX: 0, shiftY: 0, scale: 1, dist: 6.2, elev: 8, orbit: 20, lookY: -0.08, molar: 1, enamel: 0, crownLift: 0, implant: 0,
  aligner: 0, alignerLift: 0, incisor: 0, veneer: 0, ribbon: 1, ribbonAlpha: 1, ribbonScale: 1, scan: 0, scanY: 1.25, texture: 0,
  lblLayers: 0, lblExplode: 0, lblHero: 0, canvas: 1, split: 50, glow: 1, spin: 0, sun: 0, sunY: 0, pearl: 0, pearlSpread: 0, pearlSpin: 0, holo: 0, wipe: 0,
};

export function run(config) {
  const root = document.documentElement;
  window.dhUp = true; // the head script stops waiting for us
  root.classList.remove('boot'); // everything must be laid out before it is measured
  if (reducedMotion) root.classList.add('reduced');
  const { gsap, ScrollTrigger } = libs();
  if (!gsap) root.classList.add('no-gsap');
  const { scrollTo } = setupScroll();
  setupStack();
  setupNavNow();
  setupDentRoom();
  setupChat();
  setupAutoplay();
  setupJourney();
  setupNavJaw();
  setupContours();
  // Variants can add their own numeric keys (they default to 0 unless config.base sets them)
  const KEYS = [...NUM_KEYS, ...(config.extraKeys || [])];
  const extraBase = Object.fromEntries((config.extraKeys || []).map((k) => [k, 0]));
  const base = { ...BASE, ...extraBase, ...config.base, stageL: hex(config.base.stageL), stageR: hex(config.base.stageR) };

  /* ---------------- Keyframe track ---------------- */
  let track = [];
  function computeTrack() {
    const vh = window.innerHeight;
    const frames = config.keyframes({ mobile: isMobile(), narrow: window.innerWidth < 1200, hex });
    let acc = { ...base };
    track = frames.map((f) => {
      const el = document.getElementById(f.at[0]);
      const host = el && el.parentElement && el.parentElement.classList.contains('pin-spacer') ? el.parentElement : el;
      const top = host ? host.getBoundingClientRect().top + window.scrollY : 0;
      const range = host ? Math.max(0, host.offsetHeight - vh) : 0;
      acc = { ...acc, ...f.v };
      return { y: top + f.at[1] * range + (f.at[2] || 0) * vh, v: acc }; // at: [section, how far through it, screens before or after]
    });
    track.sort((a, b) => a.y - b.y);
  }
  function sample(y) {
    if (!track.length) return base;
    if (y <= track[0].y) return track[0].v;
    for (let i = 1; i < track.length; i++) {
      const a = track[i - 1], b = track[i];
      if (y <= b.y) {
        const t = b.y === a.y ? 1 : smooth(clamp01((y - a.y) / (b.y - a.y)));
        const out = {};
        for (const k of KEYS) out[k] = lerp(a.v[k], b.v[k], t);
        for (const k of COLOR_KEYS) out[k] = a.v[k].map((c, j) => lerp(c, b.v[k][j], t));
        return out;
      }
    }
    return track[track.length - 1].v;
  }

  /* ---------------- Menu dialog ---------------- */
  const menu = document.querySelector('[data-menu]');
  const menuOpeners = document.querySelectorAll('[data-menu-open]');
  let lastFocus = null;
  function openMenu() {
    lastFocus = document.activeElement;
    menu.hidden = false;
    menuOpeners.forEach((b) => b.setAttribute('aria-expanded', 'true'));
    document.body.classList.add('menu-open');
    if (gsap && !reducedMotion) {
      gsap.fromTo(menu, { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', duration: 0.8, ease: 'expo.inOut' });
      gsap.fromTo(menu.querySelectorAll('.menu-links li'), { yPercent: 110 }, { yPercent: 0, stagger: 0.05, delay: 0.3, duration: 0.9, ease: 'expo.out' });
    }
    menu.querySelector('a, button').focus();
  }
  function closeMenu() {
    if (menu.hidden) return;
    menu.hidden = true;
    menuOpeners.forEach((b) => b.setAttribute('aria-expanded', 'false'));
    document.body.classList.remove('menu-open');
    lastFocus && lastFocus.focus && lastFocus.focus();
  }
  if (menu) {
    menuOpeners.forEach((b) => b.addEventListener('click', openMenu));
    menu.querySelectorAll('[data-menu-close]').forEach((b) => b.addEventListener('click', closeMenu));
    menu.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeMenu();
      if (e.key === 'Tab') {
        const f = [...menu.querySelectorAll('a, button')];
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      }
    });
  }
  wireAnchors(scrollTo, () => { closeMenu(); closeJump(); });
  /* ---------------- Section jump list (header ticker opens it) ---------------- */
  const jumpBtn = document.querySelector('[data-jump-btn]');
  const jumpList = document.querySelector('[data-jump-list]');
  function closeJump(focus) {
    if (!jumpList || jumpList.hidden) return;
    jumpList.hidden = true; jumpBtn.setAttribute('aria-expanded', 'false');
    document.querySelector('[data-jump]').classList.remove('open');
    if (focus) jumpBtn.focus();
  }
  if (jumpBtn && jumpList) {
    jumpBtn.addEventListener('click', () => {
      if (!jumpList.hidden) return closeJump();
      const cur = Number(document.querySelector('[data-nav-no]').textContent) - 1;
      [...jumpList.querySelectorAll('a')].forEach((a, i) => a.toggleAttribute('aria-current', i === cur));
      jumpList.hidden = false; jumpBtn.setAttribute('aria-expanded', 'true');
      document.querySelector('[data-jump]').classList.add('open');
    });
    document.addEventListener('click', (e) => { if (!e.target.closest('[data-jump]')) closeJump(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeJump(true); });
    jumpList.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      e.preventDefault();
      const a = [...jumpList.querySelectorAll('a')];
      const i = a.indexOf(document.activeElement);
      a[(i + (e.key === 'ArrowDown' ? 1 : -1) + a.length) % a.length].focus();
    });
  }

  /* ---------------- Phone (only when configured) ---------------- */
  const phone = document.body.dataset.phone;
  document.querySelectorAll('[data-phone-link]').forEach((a) => {
    if (!phone) { a.hidden = true; return; }
    a.href = `tel:${phone.replace(/[^+\d]/g, '')}`;
    a.querySelector('[data-phone-text]') ? (a.querySelector('[data-phone-text]').textContent = phone) : (a.textContent = phone);
  });

  /* ---------------- Question form (enquiries; booking lives in booking.js) ----------------
     Everything leaves through crm.js, where the webhook TODO is. */
  const form = document.querySelector('form[data-book-form]'); // live site uses the GHL form iframe instead
  if (form) {
    const status = form.querySelector('[data-form-status]');
    form.setAttribute('novalidate', '');
    form.addEventListener('submit', async (e) => {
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
      if (firstBad) { status.textContent = 'A couple of fields need a look.'; firstBad.focus(); return; }
      const fd = new FormData(form);
      const val = (k) => (fd.get(k) || '').toString().trim();
      const payload = { name: val('name'), phone: val('phone'), email: val('email'), message: val('message'), source: form.dataset.source || 'form', consent: fd.get('consent') === 'on' };
      const name = payload.name.split(' ')[0];
      try {
        const r = await sendToCrm('enquiry', payload);
        form.reset();
        delete form.dataset.source;
        form.classList.add('sent');
        status.textContent = `Thanks${name ? ', ' + name : ''}. Reception will get back to you.${r.demo ? ' This is a demo form, so nothing was sent.' : ''}`;
      } catch {
        status.textContent = 'That didn\'t go through. Please call or WhatsApp 0348 9737489.';
      }
      status.focus();
    });
  }

  /* ---------------- Question list builder (local only, nothing sent) ---------------- */
  document.querySelectorAll('[data-qbuild]').forEach((qb) => {
    const btns = [...qb.querySelectorAll('.qb-list button')];
    const count = qb.querySelector('[data-qcount]');
    const status = qb.querySelector('[data-qstatus]');
    const picked = () => btns.filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.textContent.trim());
    btns.forEach((b) => b.addEventListener('click', () => {
      b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true'));
      count.textContent = `${picked().length} picked`;
    }));
    qb.querySelector('[data-qcopy]').addEventListener('click', async () => {
      const list = picked();
      if (!list.length) { status.textContent = 'Pick at least one first.'; return; }
      const text = `Questions for my consultation\n\n${list.map((q, i) => `${i + 1}. ${q}`).join('\n')}\n`;
      try { await navigator.clipboard.writeText(text); status.textContent = 'Copied. Paste it into your notes.'; }
      catch { status.textContent = 'Copy isn\'t available here. Take a screenshot instead.'; }
    });
  });

  /* ---------------- Comfort dial: say what changes for nervous patients ---------------- */
  document.querySelectorAll('[data-comfort]').forEach((wrap) => {
    const input = wrap.querySelector('input');
    const out = wrap.querySelector('[data-comfort-out]');
    const lines = (config.comfort || []);
    const update = () => {
      const i = +input.value - 1;
      if (lines[i]) { out.textContent = lines[i]; input.setAttribute('aria-valuetext', lines[i]); }
    };
    input.addEventListener('input', update);
    form && form.addEventListener('reset', () => setTimeout(update, 0));
    update();
  });

  /* ---------------- Word fill statements (split before animating) ---------------- */
  document.querySelectorAll('[data-words]').forEach((el) => {
    const label = el.textContent.trim().replace(/\s+/g, ' ');
    el.innerHTML = `<span class="visually-hidden">${label}</span>` + label.split(' ').map((w) => `<span class="w" aria-hidden="true">${w}</span>`).join(' ');
  });

  /* ---------------- Shade chips (veneer colour) ---------------- */
  let stage = null;
  document.querySelectorAll('[data-shades]').forEach((group) => {
    const out = group.parentElement.querySelector('[data-shade-name]');
    group.querySelectorAll('button[data-shade]').forEach((b) => b.addEventListener('click', () => {
      group.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      if (out) out.textContent = b.dataset.label || b.textContent.trim();
      root.style.setProperty('--shade', b.dataset.shade);
      stage && stage.setVeneerShade(b.dataset.shade);
    }));
  });


  /* ---------------- Letter split (headlines marked data-chars) ---------------- */
  function splitChars(el) {
    const walk = (node) => {
      [...node.childNodes].forEach((n) => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach((w) => {
            if (!w) return;
            if (/^\s+$/.test(w)) { frag.appendChild(document.createTextNode(' ')); return; }
            const word = document.createElement('span'); word.className = 'cw';
            [...w].forEach((c) => { const ch = document.createElement('span'); ch.className = 'ch'; ch.textContent = c; word.appendChild(ch); });
            frag.appendChild(word);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1) walk(n);
      });
    };
    el.querySelectorAll('.ln > span').forEach(walk);
    el.classList.add('is-split');
  }
  if (!reducedMotion && gsap) document.querySelectorAll('[data-chars]').forEach(splitChars);

  /* ---------------- Intro loader: counts real asset progress, never longer than ~2.4s ---------------- */
  const loader = document.querySelector('[data-loader]');
  if (loader && root.classList.contains('no-js')) { loader.remove(); root.classList.replace('no-js', 'js'); } // arrived late: the plain page is already being read
  const loaderNum = loader && loader.querySelector('[data-loader-num]');
  let loaderP = 0, loaderTarget = 0.35, loaderDone = false;
  const loaderTeeth = loader ? [...loader.querySelectorAll('[data-ld-t]')].sort((a, b) => parseFloat(a.style.getPropertyValue('--o')) - parseFloat(b.style.getPropertyValue('--o'))) : [];
  const loaderStart = performance.now();
  // Slow connection or phone: play a short splash straight away and build the 3D after the words are up
  const late = document.body.hasAttribute('data-refined') && loaderStart > 1500;
  let wordsUp; const wordsReady = new Promise((r) => { wordsUp = r; });
  const brisk = document.body.hasAttribute('data-refined'), LD = brisk ? (late || seenSplash() ? 350 : 800) : 2000; // the refined page opens sooner
  function finishLoader() {
    if (!loader || loaderDone) return;
    loaderDone = true;
    loaderTarget = 1;
    const jaw = loader.classList.contains('jaw');
    if (loader.classList.contains('bite')) {
      if (!loader.isConnected) { introText(); return; } // reduced motion: no splash was shown
      loaderP = 1;
      setTimeout(() => { loaderP = 1; playSmile(loader, gsap, () => { introText(); revealModel(); }, late || seenSplash() ? 1.6 : 1); }, Math.max(60, LD + 200 - (performance.now() - loaderStart)));
      return;
    }
    if (loader.classList.contains('arch')) {
      // let the counter reach 100 and the last teeth land, then the arch tilts up and the screen lifts
      setTimeout(() => {
        if (!gsap || reducedMotion) { loader.remove(); introText(); return; }
        loaderP = 1;
        loader.classList.add('is-done');
        gsap.timeline({ onComplete: () => loader.remove() })
          .to(loader, { clipPath: 'inset(0 0 100% 0)', duration: 1.05, ease: 'expo.inOut' }, 0.55)
          .call(introText, null, 0.9);
      }, brisk ? Math.max(150, 1050 - (performance.now() - loaderStart)) : Math.max(650, 2250 - (performance.now() - loaderStart)));
      return;
    }
    // let the name, tooth and closing jaw finish arriving (CSS) before it opens; never wait more than 2.5s for that
    const arrived = !jaw ? Promise.resolve() : new Promise((res) => {
      const last = loader.querySelector('.ld-name span:last-child');
      if (!last || last.getAnimations().every((an) => an.playState === 'finished')) return res();
      last.addEventListener('animationend', res, { once: true });
      setTimeout(res, 2500);
    });
    arrived.then(() => setTimeout(() => {
      if (!gsap || reducedMotion) { loader.remove(); introText(); return; }
      if (!jaw) {
        gsap.to(loader, { clipPath: 'inset(0 0 100% 0)', duration: 1.1, ease: 'expo.inOut', onComplete: () => loader.remove() });
        introText();
        return;
      }
      // the jaw bites once, then opens onto the hero
      loader.classList.add('is-opening');
      const vh = window.innerHeight;
      const up = loader.querySelectorAll('[data-jaw-up]'), lo = loader.querySelectorAll('[data-jaw-lo]');
      gsap.timeline({ onComplete: () => loader.remove() })
        .to(loader.querySelector('[data-ld-core]'), { opacity: 0, y: -24, duration: 0.45, ease: 'power2.in' })
        .to(up, { y: 10, duration: 0.18, ease: 'power2.out' }, '-=0.12')
        .to(lo, { y: -10, duration: 0.18, ease: 'power2.out' }, '<')
        .to(up, { y: -(vh * 0.5 + 140), duration: 1.2, ease: 'expo.inOut' })
        .to(lo, { y: vh * 0.5 + 140, duration: 1.2, ease: 'expo.inOut' }, '<')
        .call(introText, null, '-=0.8');
    }, jaw ? 450 : 380));
  }
  if (loader && (reducedMotion || !gsap)) { loader.remove(); }
  // The model's own entrance waits until the splash is lifting, so it is seen
  let modelReady = false, lifted = !(loader && loader.isConnected && loader.classList.contains('bite'));
  function revealModel(ready) {
    if (ready) modelReady = true; else lifted = true;
    if (!modelReady || !lifted) return;
    if (gsap && !reducedMotion) gsap.to(intro, { p: 1, duration: late ? 1.4 : 2.8, ease: 'power2.out' }); else intro.p = 1;
  }
  function tickLoader() {
    if (!loader || !loader.isConnected) return;
    loaderP += (loaderTarget - loaderP) * 0.08;
    // the arch loader shows its count over at least ~2s, so the teeth visibly assemble
    const shownP = loaderTeeth.length ? Math.min(loaderP, (performance.now() - loaderStart) / LD) : loaderP;
    if (loaderNum) loaderNum.textContent = String(Math.round(shownP * 100)).padStart(2, '0');
    if (loaderTeeth.length) { const k = Math.round(shownP * loaderTeeth.length); loaderTeeth.forEach((t, i) => t.classList.toggle('on', i < k)); }
    if (!loaderDone && performance.now() - loaderStart > (late ? 450 : brisk ? 1700 : 2400)) finishLoader();
    requestAnimationFrame(tickLoader);
  }
  if (loader && loader.isConnected) requestAnimationFrame(tickLoader);

  /* ---------------- Cursor: a ring that follows, grows on links, says "Drag" on the 3D ---------------- */
  const cursor = document.querySelector('[data-cursor]');
  if (cursor && !coarsePointer && !reducedMotion && gsap) {
    document.documentElement.classList.add('has-cursor');
    const cx = gsap.quickTo(cursor, 'x', { duration: 0.45, ease: 'power3.out' });
    const cy = gsap.quickTo(cursor, 'y', { duration: 0.45, ease: 'power3.out' });
    const label = cursor.querySelector('span');
    window.addEventListener('pointermove', (e) => {
      cx(e.clientX); cy(e.clientY);
      const t = e.target.closest('a, button, summary, input, select, label, [data-cursor-label]');
      cursor.classList.toggle('is-link', !!t && !t.matches('[data-cursor-label]'));
      const lab = t && t.matches('[data-cursor-label]') ? t.dataset.cursorLabel : '';
      cursor.classList.toggle('is-label', !!lab);
      label.textContent = lab;
    }, { passive: true });
    document.addEventListener('pointerleave', () => cursor.classList.add('is-out'));
    document.addEventListener('pointerenter', () => cursor.classList.remove('is-out'));
  } else if (cursor) cursor.remove();

  /* ---------------- Drag the 3D model to spin it, wherever it is on screen ---------------- */
  // Mouse: drag anywhere that isn't a control or text. Touch: a mostly-sideways swipe, so vertical scrolling stays native.
  const spinHint = document.querySelector('[data-spin-hint]');
  let modelOnScreen = false;
  (() => {
    let down = false, lx = 0, ly = 0, mode = null;
    const skip = (t) => t.closest('a, button, input, select, textarea, label, summary, details, form, .h-card, .stack-card, .menu, [data-no-spin]');
    window.addEventListener('pointerdown', (e) => {
      if (!stage || !modelOnScreen || e.button > 0 || skip(e.target)) return;
      down = true; lx = e.clientX; ly = e.clientY; mode = e.pointerType === 'mouse' ? 'spin' : null;
      if (mode) root.classList.add('is-spinning');
    }, { passive: true });
    window.addEventListener('pointermove', (e) => {
      if (!down || !stage) return;
      const dx = e.clientX - lx, dy = e.clientY - ly;
      if (!mode) { if (Math.abs(dx) + Math.abs(dy) < 8) return; mode = Math.abs(dx) > Math.abs(dy) * 1.3 ? 'spin' : 'scroll'; }
      if (mode !== 'spin') return;
      stage.nudge(dx * 0.06); lx = e.clientX; ly = e.clientY;
      if (spinHint) spinHint.classList.add('used');
    }, { passive: true });
    const up = () => { down = false; mode = null; root.classList.remove('is-spinning'); };
    window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  })();

  /* ---------------- Motion ---------------- */
  let introRan = false;
  function introText() {
    if (introRan) return; introRan = true;
    setTimeout(wordsUp, 4000); // normally sooner: when the headline has landed
    const h = document.querySelector('[data-intro]');
    const lines = document.querySelectorAll('[data-intro] .ln > span');
    if (gsap && !reducedMotion) {
      if (h && h.classList.contains('is-split')) {
        gsap.set(lines, { yPercent: 0, y: 0 });
        gsap.fromTo(h.querySelectorAll('.ch'), { yPercent: 115, rotate: 7 }, { yPercent: 0, rotate: 0, duration: late ? 0.8 : 1.3, ease: 'expo.out', stagger: late ? 0.012 : 0.022, delay: late ? 0 : 0.1, onComplete: () => { root.classList.add('intro-done'); wordsUp(); } });
      } else
      gsap.fromTo(lines, { y: 0, yPercent: 110 }, { yPercent: 0, duration: 1.4, ease: 'expo.out', stagger: 0.1, delay: 0.15, onComplete: () => root.classList.add('intro-done') });
      gsap.from('[data-intro-fade]', { opacity: 0, y: 18, duration: 1.1, ease: 'power3.out', stagger: 0.07, delay: 0.55, clearProps: 'opacity,transform' });
    } else root.classList.add('intro-done');
  }

  function scrollMotion() {
    if (!gsap || !ScrollTrigger || reducedMotion) return;
    const mm = gsap.matchMedia();

    // Masked headline lines
    document.querySelectorAll('.reveal-lines').forEach((h) => {
      if (h.classList.contains('is-split')) {
        gsap.set(h.querySelectorAll('.ln > span'), { yPercent: 0, y: 0 });
        gsap.fromTo(h.querySelectorAll('.ch'), { yPercent: 115, rotate: 6 }, { yPercent: 0, rotate: 0, duration: 1.1, ease: 'expo.out', stagger: 0.016,
          scrollTrigger: { trigger: h, start: 'top 86%', toggleActions: 'play none none reverse' } });
        return;
      }
      gsap.fromTo(h.querySelectorAll('.ln > span'), { y: 0, yPercent: 110 }, { yPercent: 0, duration: 1.2, ease: 'expo.out', stagger: 0.08,
        scrollTrigger: { trigger: h, start: 'top 86%', toggleActions: 'play none none reverse' } });
    });
    document.querySelectorAll('.reveal').forEach((el) => {
      gsap.fromTo(el, { opacity: 0, y: 28 }, { opacity: 1, y: 0, duration: 1.1, ease: 'power3.out',
        scrollTrigger: { trigger: el, start: 'top 90%', toggleActions: 'play none none reverse' } });
    });

    // Word-by-word fill, scrubbed
    document.querySelectorAll('[data-words]').forEach((el) => {
      gsap.fromTo(el.querySelectorAll('.w'), { opacity: 0.14 }, { opacity: 1, stagger: 0.12, ease: 'none',
        scrollTrigger: { trigger: el, start: 'top 80%', end: 'bottom 45%', scrub: true } });
    });

    // Clip-path expansion (image grows from a window to full bleed)
    document.querySelectorAll('[data-expand]').forEach((el) => {
      gsap.fromTo(el, { '--inset': 'var(--inset-from)', '--radius': 'var(--radius-from)' }, { '--inset': '0%', '--radius': '0px', ease: 'none',
        scrollTrigger: { trigger: el, start: 'top 92%', end: 'top 12%', scrub: true } });
    });

    // Parallax layers
    document.querySelectorAll('[data-parallax]').forEach((el) => {
      const d = parseFloat(el.dataset.parallax) || 0.15;
      gsap.fromTo(el, { yPercent: -d * 100 }, { yPercent: d * 100, ease: 'none',
        scrollTrigger: { trigger: el.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } });
    });

    // Steps / list items stagger
    document.querySelectorAll('[data-stagger]').forEach((list) => {
      gsap.fromTo(list.children, { opacity: 0, y: 40 }, { opacity: 1, y: 0, stagger: 0.1, duration: 1, ease: 'power3.out',
        scrollTrigger: { trigger: list, start: 'top 82%', toggleActions: 'play none none reverse' } });
    });

    // Hero copy recedes as the camera moves in
    gsap.to('[data-hero-recede]', { yPercent: -14, opacity: 0, ease: 'none', scrollTrigger: { trigger: '#top', start: 'top top', end: 'bottom 15%', scrub: true } });

    // Horizontal treatments track: pinned + scrubbed on wide screens, native swipe elsewhere
    mm.add('(min-width: 900px)', () => {
      document.querySelectorAll('[data-hscroll]').forEach((sec) => {
        const track = sec.querySelector('.h-track');
        const view = sec.querySelector('.h-view') || sec;
        const cards = [...track.children];
        const now = sec.querySelector('[data-h-now]');
        const nowNo = sec.querySelector('[data-h-no]');
        sec.classList.add('is-pinned');
        const dist = () => Math.max(0, track.scrollWidth - view.clientWidth);
        let cur = -1;
        const tween = gsap.to(track, { x: () => -dist(), ease: 'none',
          scrollTrigger: { trigger: sec, start: 'top top', end: () => '+=' + Math.max(dist(), window.innerHeight * 2.2), pin: true, scrub: 0.6, invalidateOnRefresh: true,
            onUpdate: (st) => {
              sec.style.setProperty('--hp', st.progress.toFixed(4));
              const i = Math.min(cards.length - 1, Math.round(st.progress * (cards.length - 1)));
              if (i !== cur) {
                cur = i;
                cards.forEach((c, j) => c.classList.toggle('is-now', j === i));
                if (now) { now.textContent = cards[i].querySelector('h3').textContent; gsap.fromTo(now, { yPercent: 60, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.6, ease: 'expo.out' }); }
                if (nowNo) nowNo.textContent = String(i + 1).padStart(2, '0');
              }
            } } });
        // inner image drift inside each card while the track moves
        sec.querySelectorAll('.h-card img').forEach((img) => gsap.fromTo(img, { xPercent: -6 }, { xPercent: 6, ease: 'none',
          scrollTrigger: { trigger: img.closest('.h-card'), containerAnimation: tween, start: 'left right', end: 'right left', scrub: true } }));
        return () => sec.classList.remove('is-pinned');
      });
    });

    // Studio photo strip: drifts sideways while the section passes (no pinning); native swipe on small screens
    mm.add('(min-width: 900px)', () => {
      document.querySelectorAll('[data-strip]').forEach((strip) => {
        const row = strip.querySelector('.strip-row');
        gsap.fromTo(row, { x: () => window.innerWidth * 0.04 }, { x: () => -Math.max(0, row.scrollWidth - window.innerWidth * 0.96), ease: 'none',
          scrollTrigger: { trigger: strip, start: 'top bottom', end: 'bottom top', scrub: 0.5, invalidateOnRefresh: true } });
        row.querySelectorAll('img').forEach((img) => gsap.fromTo(img, { xPercent: -5 }, { xPercent: 5, ease: 'none',
          scrollTrigger: { trigger: strip, start: 'top bottom', end: 'bottom top', scrub: true } }));
      });
    });

    // Giant marquee rows: driven by scroll position, opposite directions
    document.querySelectorAll('[data-marquee]').forEach((m) => {
      m.querySelectorAll('.mq-row').forEach((row, i) => {
        gsap.fromTo(row, { xPercent: i % 2 ? -30 : 0 }, { xPercent: i % 2 ? 0 : -30, ease: 'none',
          scrollTrigger: { trigger: m, start: 'top bottom', end: 'bottom top', scrub: 0.4 } });
      });
    });

    // Footer wordmark rises letter by letter
    document.querySelectorAll('[data-letters]').forEach((el) => {
      const t = el.textContent.trim();
      el.setAttribute('aria-label', t);
      el.innerHTML = [...t].map((c) => `<span aria-hidden="true">${c}</span>`).join('');
      gsap.fromTo(el.children, { yPercent: 100 }, { yPercent: 0, stagger: 0.04, ease: 'expo.out', duration: 1.2,
        scrollTrigger: { trigger: el, start: 'top 95%', toggleActions: 'play none none reverse' } });
    });
  }

  // Magnetic buttons (fine pointers only)
  if (!coarsePointer && !reducedMotion && gsap) {
    document.querySelectorAll('.magnetic').forEach((el) => {
      const qx = gsap.quickTo(el, 'x', { duration: 0.6, ease: 'power3.out' });
      const qy = gsap.quickTo(el, 'y', { duration: 0.6, ease: 'power3.out' });
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        qx((e.clientX - r.left - r.width / 2) * 0.28); qy((e.clientY - r.top - r.height / 2) * 0.38);
      });
      el.addEventListener('pointerleave', () => { qx(0); qy(0); });
    });
  }

  /* ---------------- Header chrome ---------------- */
  const header = document.querySelector('[data-header]');
  const mobileBook = document.querySelector('[data-mobile-book]');
  const progress = document.querySelector('[data-progress]');
  const bookEl = document.getElementById('book');
  const reelEl = document.getElementById('reel'); // dark from edge to edge
  let lastY = 0;
  function chrome(y, F) {
    const vh = window.innerHeight;
    const down = y > lastY + 2, up = y < lastY - 2;
    if (header) {
      header.classList.toggle('is-scrolled', y > 40);
      if (down && y > vh * 0.6 && document.body.contains(document.activeElement) && !header.contains(document.activeElement)) header.classList.add('is-hidden');
      if (up || y < vh * 0.6) header.classList.remove('is-hidden');
      const rr = reelEl && reelEl.getBoundingClientRect();
      header.classList.toggle('on-dark', !!(F && F.dark) || !!(rr && rr.top < 44 && rr.bottom > 44));
    }
    if (mobileBook) mobileBook.classList.toggle('on', y > vh * 0.8 && bookEl.getBoundingClientRect().top > vh * 0.85);
    if (progress) progress.style.setProperty('--p', (y / Math.max(1, document.documentElement.scrollHeight - vh)).toFixed(4));
    lastY = y;
  }

  /* ---------------- Main loop ---------------- */
  const annoEls = [...document.querySelectorAll('.anno')];
  const canvas = document.getElementById('stage-canvas');
  const intro = { p: reducedMotion ? 1 : 0 };
  let Fsm = null;
  const stageEls = [...document.querySelectorAll('.stage-bg, .stage-glow, .stage-wipe')], skewEls = [...document.querySelectorAll('[data-skew]')];
  const varNow = {};
  const setVar = (els, k, v) => { if (varNow[k] === v) return; varNow[k] = v; els.forEach((el) => el.style.setProperty(k, v)); };
  let lastFrameY = window.scrollY, velS = 0;

  function frame(t, dt) {
    const y = window.scrollY;
    const F = { ...sample(y) };
    if (!Fsm || reducedMotion) Fsm = { ...F };
    else {
      const k = 1 - Math.pow(0.0011, dt);
      for (const key of KEYS) Fsm[key] = lerp(Fsm[key], F[key], k);
      Fsm.stageL = F.stageL; Fsm.stageR = F.stageR; Fsm.split = F.split; Fsm.canvas = F.canvas; Fsm.glow = F.glow; Fsm.sun = F.sun; Fsm.sunY = F.sunY; Fsm.wipe = F.wipe;
    }
    const G = Fsm;
    // scroll velocity (px/s), smoothed; drives model spin and headline skew
    const rawV = dt > 0 ? (y - lastFrameY) / dt : 0;
    lastFrameY = y;
    velS += (Math.max(-4000, Math.min(4000, rawV)) - velS) * Math.min(1, dt * 6);
    G.vel = reducedMotion ? 0 : velS / 2200;
    // Set only on the few elements that read them, and only when they change. On <html> every
    // write made the browser restyle the whole page, on every frame.
    setVar(skewEls, '--vel', G.vel.toFixed(2));
    setVar(stageEls, '--wipe', G.wipe.toFixed(4));
    setVar(stageEls, '--split', `${G.split.toFixed(2)}%`);
    setVar(stageEls, '--stageL', `rgb(${G.stageL.map(Math.round).join(',')})`);
    setVar(stageEls, '--stageR', `rgb(${G.stageR.map(Math.round).join(',')})`);
    setVar(stageEls, '--glow', G.glow.toFixed(3));
    setVar(stageEls, '--sun', G.sun.toFixed(3));
    setVar(stageEls, '--sunY', G.sunY.toFixed(3));
    const lum = (c) => (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]);
    G.dark = lum(G.stageL) < 110 && G.split < 60;
    chrome(y, G);
    config.onFrame && config.onFrame(G, y, dt);

    if (stage) {
      const cv = G.canvas.toFixed(3); if (varNow.canvas !== cv) canvas.style.opacity = varNow.canvas = cv;
      if (G.canvas > 0.01) stage.render(G, t, intro, dt);
      const onNow = G.canvas > 0.5 && (G.molar > 0.5 || G.incisor > 0.5 || G.scan > 0.5 || G.implant > 0.5);
      if (onNow !== modelOnScreen) { modelOnScreen = onNow; root.classList.toggle('model-on', onNow); }
      const center = stage.centerOnScreen();
      const placed = [];
      annoEls.forEach((el) => {
        const g = el.dataset.group; const grp = G['lbl' + g.charAt(0).toUpperCase() + g.slice(1)] || 0;
        const o = grp * G.canvas * (G.molar > 0.5 ? 1 : 0);
        if (o < 0.02) { if (el.style.opacity !== '0') el.style.opacity = 0; return; }
        if (!el._w || el._vw !== window.innerWidth) { el._w = el.offsetWidth; el._h = el.offsetHeight; el._vw = window.innerWidth; } // measured once, not every frame
        const p = stage.project(el.dataset.anno);
        if (!p) return;
        const ew = el._w;
        let left = el.dataset.side === 'right' ? false : el.dataset.side === 'left' ? true : p.x < center.x;
        if (!left && p.x + ew > window.innerWidth - 16) left = true;
        if (left && p.x - ew < 16) left = false;
        placed.push({ el, o, left, x: p.x - (left ? ew : 0), y: p.y - el._h / 2, h: el._h });
      });
      // Labels on the same side never stack on top of each other.
      [true, false].forEach((side) => {
        const col = placed.filter((a) => a.left === side).sort((a, b) => a.y - b.y);
        for (let i = 1; i < col.length; i++) {
          const min = col[i - 1].y + col[i - 1].h + 10;
          if (col[i].y < min) col[i].y = min;
        }
      });
      placed.forEach(({ el, o, left, x, y }) => {
        el.classList.toggle('left', left);
        el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
        el.style.opacity = smooth(clamp01((o - 0.35) / 0.6)).toFixed(3);
      });
    }
  }

  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!document.hidden) frame(now / 1000, dt);
    requestAnimationFrame(loop);
  }

  async function boot() {
    if (!loader || !loader.isConnected) introText();
    scrollMotion();
    computeTrack();
    let rT;
    let rW = window.innerWidth;
    window.addEventListener('resize', () => {
      // touch screens: the browser bar showing or hiding is not a real resize
      if (coarsePointer && window.innerWidth === rW) return;
      rW = window.innerWidth;
      clearTimeout(rT); rT = setTimeout(() => { computeTrack(); ScrollTrigger && ScrollTrigger.refresh(); }, 120);
    });
    ScrollTrigger && ScrollTrigger.addEventListener('refresh', computeTrack);
    window.addEventListener('load', () => { computeTrack(); ScrollTrigger && ScrollTrigger.refresh(); });
    if (document.fonts) document.fonts.ready.then(() => { ScrollTrigger && ScrollTrigger.refresh(); computeTrack(); });
    requestAnimationFrame(loop);

    // No 3D on this device: a still picture of the implant stands in at the top and in the first chapter
    const flat = () => {
      root.classList.add('no-webgl');
      const pic = document.querySelector('.stage-fallback'), top = document.getElementById('top'), craft = document.getElementById('craft');
      if (!pic || !top || !craft) return;
      const io = new IntersectionObserver((es) => es.forEach((x) => { if (x.isIntersecting) pic.classList.toggle('low', x.target === craft); x.target.toggleAttribute('data-pic', x.isIntersecting); pic.classList.toggle('on', !!document.querySelector('[data-pic]')); }), { rootMargin: '-60% 0px -39% 0px' });
      io.observe(top); io.observe(craft);
    };
    if (!hasWebGL()) { flat(); finishLoader(); return; }
    try {
      if (late) await wordsReady;
      const { createStage } = await import('./stage.js?v=20261229e');
      const tier = qualityTier();
      stage = await createStage({
        canvas, quality: [0.62, 0.8, 1][tier], reduced: reducedMotion, theme: config.theme,
        onReady: () => {
          finishLoader();
          canvas.classList.add('ready');
          revealModel(true);
        },
      });
      const pressed = document.querySelector('[data-shades] [aria-pressed="true"]');
      if (pressed) stage.setVeneerShade(pressed.dataset.shade);
      window.addEventListener('pagehide', () => stage && stage.dispose(), { once: true });
    } catch (err) {
      console.warn('[site] WebGL scene unavailable, showing static fallback.', err);
      finishLoader();
      flat();
      stage = null;
    }
  }
  boot();
}

function seenSplash() { try { return sessionStorage.getItem('dh-splash') === '1'; } catch { return false; } }

/* Splash: the arch of teeth closes into the logo's two rows, bites once, the name rises beside it,
   then mark, name and byline each travel to their exact place in the header. */
function playSmile(loader, gsap, onLift, speed = 1) {
  const root = document.documentElement;
  const mark = loader.querySelector('.ld-mark'), bg = loader.querySelector('.ld-bg'), gums = loader.querySelectorAll('.gum');
  const lerpN = (a, b, t) => a + (b - a) * t;
  const teeth = [...loader.querySelectorAll('[data-ld-t]')].map((g, i) => ({ g, tf: g.querySelector('.tf'), a: g.dataset.a.split(',').map(Number), b: g.dataset.b.split(',').map(Number), row: +g.dataset.row, late: Math.abs(i - 7.5) / 7.5 }));
  const st = { m: 0, gap: 13 };
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const draw = () => teeth.forEach(({ g, tf, a, b, row, late }) => {
    const t = ease(Math.max(0, Math.min(1, st.m * 1.35 - late * 0.35)));
    const [x, y, r, w, h] = a.map((v, k) => lerpN(v, b[k], t));
    g.setAttribute('transform', `translate(${x.toFixed(2)} ${(y + row * st.gap * t).toFixed(2)}) rotate(${r.toFixed(2)})`);
    tf.setAttribute('x', -w / 2); tf.setAttribute('y', -h / 2); tf.setAttribute('width', w); tf.setAttribute('height', h); tf.setAttribute('rx', lerpN(10, w * 0.32, t));
  });
  const textBox = (el) => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect(); };
  const name = loader.querySelector('.ld-n'), by = loader.querySelector('.ld-b');
  const nameIn = name.firstElementChild, byIn = by.firstElementChild;
  const slot = document.querySelector('.site-header .wm-jaw'), hName = document.querySelector('.site-header .wm-name'), hBy = document.querySelector('.site-header .wm-by');
  loader.classList.add('is-closing');
  root.classList.add('splash-on', 'splash-hold');
  const done = () => { root.classList.remove('splash-on'); loader.remove(); try { sessionStorage.setItem('dh-splash', '1'); } catch { /* private mode */ } };
  const tl = gsap.timeline();
  tl.to(st, { m: 1, duration: 0.85, ease: 'none', onUpdate: draw }, 0)
    .fromTo(gums, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.45, ease: 'power2.out' }, 0.62)
    .fromTo(mark, { scale: 1 }, { scale: 1.34, duration: 0.85, ease: 'power2.inOut' }, 0)
    .to(gums[0], { y: -13, duration: 0.01 }, 0).to(gums[1], { y: 13, duration: 0.01 }, 0)
    .to(st, { gap: 0, duration: 0.2, ease: 'power3.in', onUpdate: draw }, 0.98)
    .to(gums, { y: 0, duration: 0.2, ease: 'power3.in' }, 0.98)
    .fromTo(mark, { scale: 1.34 }, { scale: 1.4, immediateRender: false, duration: 0.09, yoyo: true, repeat: 1, ease: 'power1.out' }, 1.17)
    .fromTo(nameIn, { yPercent: 115, y: 0 }, { yPercent: 0, y: 0, duration: 0.6, ease: 'expo.out' }, 0.9)
    .fromTo(byIn, { yPercent: 130, y: 0 }, { yPercent: 0, y: 0, duration: 0.6, ease: 'expo.out' }, 1.0)
    .add(() => {
      // Measured now, so it lands exactly on the header at this screen size
      const fly = gsap.timeline({ onComplete: done }).timeScale(speed), D = 0.95, E = 'power3.inOut';
      const go = (el, from, to, col) => {
        gsap.set(el, { transformOrigin: '0 0' });
        const box = el.getBoundingClientRect(), k = to.width / from.width;
        fly.to(el, { x: to.left - box.left - (from.left - box.left) * k, y: to.top - box.top - (from.top - box.top) * k, scale: k, duration: D - 0.09, ease: E }, 0.09);
        fly.to(el, { color: col, duration: 0.2, ease: 'none' }, D * 0.56);
      };
      name.style.overflow = by.style.overflow = 'visible';
      go(name, textBox(nameIn), textBox(hName), getComputedStyle(hName).color);
      go(by, textBox(byIn), textBox(hBy), getComputedStyle(hBy).color);
      const m = mark.getBoundingClientRect(), s = slot.getBoundingClientRect(), n = textBox(hName);
      const shown = s.width > 0, w = shown ? s.width : 34, cx = shown ? s.left + s.width / 2 : n.left - 10, cy = shown ? s.top + s.height / 2 : n.top + n.height;
      fly.to(mark, { x: cx - (m.left + m.width / 2), y: cy - (m.top + m.height / 2), scale: (w / 230) / (m.width / 1.34 / 400), opacity: shown ? 1 : 0, duration: D - 0.14, ease: E }, 0);
      fly.to(bg, { yPercent: -100, duration: D, ease: E }, 0);
      fly.call(() => { root.classList.remove('splash-hold'); onLift(); }, null, D * 0.5);
    }, 1.45);
  tl.timeScale(speed);
}

/* Card stack: cards land one on top of another in the centre as the section scrolls.
   Scroll-linked (it reverses exactly when scrolling back). Without JS or with
   reduced motion the cards stay a plain, readable grid. */
/* Phones: card stacks become rows you swipe with a thumb, as in an app. */
function setupSwipe(sec) {
  const row = sec.querySelector('.stack'), cards = [...row.children], no = sec.querySelector('[data-stack-no]');
  sec.classList.add('is-swipe');
  row.tabIndex = 0;
  const dots = document.createElement('div');
  dots.className = 'swipe-dots'; dots.setAttribute('aria-hidden', 'true');
  dots.innerHTML = cards.map(() => '<i></i>').join('');
  row.after(dots);
  let cur = -1;
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.classList.add('is-seen');
    cur = cards.indexOf(e.target);
    [...dots.children].forEach((d, i) => d.classList.toggle('on', i === cur));
    if (no) no.textContent = String(cur + 1).padStart(2, '0');
  }), { threshold: 0.6 });
  cards.forEach((c) => io.observe(c));
}
/* Phone treatments: plain page scroll. CSS holds each card while the next one slides over it. */
function setupDeck(sec) {
  const row = sec.querySelector('.stack'), cards = [...row.children];
  sec.classList.add('is-deck');
  cards.forEach((c) => c.classList.add('is-seen'));
  // Tabbing to a covered card brings it to the front
  row.addEventListener('focusin', (e) => {
    const i = cards.indexOf(e.target.closest('.stack-card'));
    if (i < 0 || !e.target.matches(':focus-visible')) return;
    const step = cards[0].offsetHeight + parseFloat(getComputedStyle(row).rowGap);
    window.scrollTo({ top: row.getBoundingClientRect().top + scrollY + i * step - (parseFloat(getComputedStyle(cards[i]).top) || 80), behavior: 'instant' });
  });
}
function setupStack() {
  if (document.body.hasAttribute('data-refined') && isMobile()) { document.querySelectorAll('[data-stack]').forEach((s) => (s.id === 'treatments' ? setupDeck : setupSwipe)(s)); return; }
  if (reducedMotion) return;
  document.querySelectorAll('[data-stack]').forEach((sec) => {
    const cards = [...sec.querySelectorAll('.stack-card')];
    const n = cards.length;
    if (!n) return;
    const no = sec.querySelector('[data-stack-no]');
    const list = [...sec.querySelectorAll('[data-stack-go]')];
    const tilt = +(getComputedStyle(sec).getPropertyValue('--stack-tilt') || 1);
    const shrink = +(getComputedStyle(sec).getPropertyValue('--stack-shrink') || 1);
    sec.classList.add('is-stack');
    sec.style.setProperty('--n', n);
    const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
    const ease = (t) => 1 - Math.pow(1 - t, 3);
    let last = -1, shown = -1;
    const lean = document.body.hasAttribute('data-refined');
    if (lean) sec.style.setProperty('--sh', '1');
    const draw = () => {
      const r = sec.getBoundingClientRect();
      const span = Math.max(1, r.height - window.innerHeight);
      const p = clamp(-r.top / span, 0, 1);
      if (Math.abs(p - last) < 0.0005) return;
      last = p;
      // f runs 0 → n-1; each whole step brings the next card fully on top
      const f = p * (n - 1 + 0.35);
      cards.forEach((c, i) => {
        let y, s, rz, o, sh, b;
        const d = f - i; // > 0: this card is behind newer cards; < 0: still to come
        if (d < 0) {
          const t = ease(clamp(1 + d, 0, 1)); // 0 waiting below → 1 arrived
          y = (1 - t) * 115; s = 0.96 + t * 0.04; rz = (1 - t) * (i % 2 ? -7 : 7) * tilt + (tilt > 1 ? (i % 2 ? 1.2 : -1.2) * t : 0); o = clamp(t * 3, 0, 1); sh = t; b = 1;
        } else {
          const k = Math.min(d, 3.2);
          y = -k * 5.5 * shrink; s = 1 - k * 0.07 * shrink; rz = (i % 2 ? 1 : -1) * Math.min(k, 1) * 2.2 * tilt; o = d > 3 ? clamp(4 - d, 0, 1) : 1; sh = 1; b = 1 - Math.min(k, 3) * 0.12;
        }
        const tf = `translate3d(-50%, calc(-50% + ${y.toFixed(2)}%), 0) rotate(${rz.toFixed(2)}deg) scale(${s.toFixed(4)})`, key = tf + o.toFixed(3);
        if (c._k === key) return; // this card has not moved
        c._k = key;
        c.style.transform = tf;
        c.style.opacity = o.toFixed(3);
        // The refined page keeps shadows fixed: animating them repaints every card on every frame
        if (!lean) { c.style.setProperty('--b', b.toFixed(3)); c.style.setProperty('--sh', sh.toFixed(3)); }
        c.style.zIndex = String(i + 1);
        c.style.pointerEvents = o > 0.5 ? '' : 'none';
      });
      const cur = clamp(Math.round(f), 0, n - 1);
      if (cur !== shown) { shown = cur; cards.forEach((c, i) => { if (i <= cur) c.classList.add('is-seen'); }); if (no) no.textContent = String(cur + 1).padStart(2, '0'); list.forEach((b, j) => b.toggleAttribute('aria-current', j === cur)); }
    };
    let raf = 0;
    const req = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; draw(); }); };
    window.addEventListener('scroll', req, { passive: true });
    window.addEventListener('resize', () => { last = -1; req(); });
    // Focusing a card, or picking a name from the list, scrolls the stack to it
    const go = (i, smooth) => {
      const span = sec.offsetHeight - window.innerHeight;
      const top = sec.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({ top: top + span * (i / (n - 1 + 0.35)) + 2, behavior: smooth ? 'smooth' : 'auto' });
    };
    cards.forEach((c, i) => c.addEventListener('focusin', () => go(i, false)));
    sec.querySelectorAll('[data-stack-go]').forEach((b) => b.addEventListener('click', () => go(+b.dataset.stackGo, true)));
    draw();
  });
}

/* Header ticker: shows the number and name of the section in view, rolling to the next. */
function setupNavNow() {
  const no = document.querySelector('[data-nav-no]');
  const label = document.querySelector('[data-nav-label]');
  const secs = [...document.querySelectorAll('section[data-nav]')];
  if (!no || !label || !secs.length || !('IntersectionObserver' in window)) return;
  let cur = -1;
  const set = (i) => {
    if (i === cur) return;
    const dir = i > cur ? 1 : -1;
    cur = i;
    no.textContent = String(i + 1).padStart(2, '0');
    label.textContent = secs[i].dataset.nav;
    if (!reducedMotion) label.animate([{ transform: `translateY(${dir * 100}%)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 520, easing: 'cubic-bezier(.2,.8,.2,1)' });
  };
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) set(secs.indexOf(e.target)); });
  }, { rootMargin: '-45% 0px -54% 0px' });
  secs.forEach((s) => io.observe(s));
}

/* Dentist section: the room photo pans slowly and opens up as it crosses the screen. */
function setupDentRoom() {
  const els = [...document.querySelectorAll('[data-dent-room]')];
  if (!els.length || reducedMotion) return;
  const sec = els[0].closest('section');
  let raf = 0;
  const draw = () => {
    raf = 0;
    const r = sec.getBoundingClientRect();
    const p = Math.min(1, Math.max(0, (window.innerHeight - r.top) / (window.innerHeight + r.height)));
    sec.style.setProperty('--pp', p.toFixed(4));
  };
  window.addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(draw); }, { passive: true });
  draw();
}

/* Questions: the illustrated patient asks the open question and the dentist answers
   in a short line. Cycles through the questions in the illustration only, until someone opens a card. */
function setupChat() {
  const chat = document.querySelector('[data-chat]');
  if (!chat) return;
  const cards = [...document.querySelectorAll('.q-card')];
  const q = chat.querySelector('[data-bubble-q]');
  const a = chat.querySelector('[data-bubble-a]');
  const at = a.querySelector('.b-text');
  let timer = 0, cyc = 0, touched = false, cur = -1;
  const say = (i) => {
    if (i === cur) return;
    cur = i;
    clearTimeout(timer);
    const c = cards[i];
    chat.classList.remove('is-answering', 'is-answered');
    q.classList.remove('show'); a.classList.remove('show');
    void q.offsetWidth;
    q.textContent = c.querySelector('.q-text').textContent;
    q.classList.add('show'); chat.classList.add('is-asking');
    timer = setTimeout(() => {
      chat.classList.remove('is-asking'); chat.classList.add('is-answering');
      at.textContent = c.dataset.short || '';
      a.classList.add('show');
      timer = setTimeout(() => { chat.classList.remove('is-answering'); chat.classList.add('is-answered'); }, reducedMotion ? 0 : 1100);
    }, reducedMotion ? 0 : 900);
  };
  cards.forEach((c, i) => {
    c.addEventListener('toggle', () => { if (c.open) say(i); });
    c.querySelector('summary').addEventListener('click', () => { touched = true; clearInterval(cyc); });
  });
  const start = () => {
    if (reducedMotion || touched || cyc) return;
    cyc = setInterval(() => {
      if (touched) return clearInterval(cyc);
      say((cur + 1) % cards.length);
    }, 6500);
  };
  const stop = () => { clearInterval(cyc); cyc = 0; };
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((es) => es.forEach((e) => (e.isIntersecting ? start() : stop())), { threshold: 0.35 }).observe(chat.closest('section'));
  }
  const first = cards.findIndex((c) => c.open);
  say(first < 0 ? 0 : first);
}

/* Muted looping videos play only while on screen; with reduced motion they stay on their poster. */
function setupAutoplay() {
  const vids = [...document.querySelectorAll('video[data-autoplay]')];
  if (!vids.length || reducedMotion || !('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    const v = e.target;
    if (e.isIntersecting) { const p = v.play(); if (p && p.catch) p.catch(() => {}); } else v.pause();
  }), { threshold: 0.2 });
  vids.forEach((v) => { v.muted = true; io.observe(v); });
}

/* The journey: one thin line runs down the page margin from section to section,
   drawing itself to wherever you are, with a small tooth marking each stop. */
function setupJourney() {
  const svg = document.querySelector('[data-journey]');
  const main = svg && svg.parentElement;
  if (!svg || !main) return;
  // Refined page: no line in the margin; the teeth sit in the section headings instead
  if (document.body.hasAttribute('data-refined') && hasWebGL()) { svg.remove(); setupCompanion(() => afterFirstScreen(() => import('./jaw.js?v=20261223a'))); return; }
  const NS = 'http://www.w3.org/2000/svg';
  const base = svg.querySelector('.j-base'), draw = svg.querySelector('.j-draw'), dot = svg.querySelector('.j-dot'), stopsG = svg.querySelector('.j-stops');
  const TOOTH = 'M-6-7C-9-6-10-2-8 2-7 5-7 8-6 10-5 12-3 12-3 9L-2 5C-1 3 1 3 2 5L3 9C3 12 5 12 6 10 7 8 7 5 8 2 10-2 9-6 6-7 4-8 2-6 0-6-2-6-4-8-6-7Z';
  let L = 0, samples = [], stops = [];
  // The head of the line is a small 3D jaw that travels down the page (WebGL only).
  let jaw = null, jawW = 0, jawS = 72;
  if (hasWebGL()) {
    jaw = document.createElement('div');
    jaw.className = 'j-jaw';
    jaw.setAttribute('aria-hidden', 'true');
    main.insertBefore(jaw, svg.nextSibling);
    import('./jaw.js').then((m) => m.mountJaw(jaw)).catch(() => { jaw.remove(); jaw = null; build(); });
  }
  const placeJaw = (pt) => {
    if (!jaw) return;
    const half = jawS / 2 + 4;
    const x = svg.hasAttribute('data-journey-gutter') ? pt.x : Math.min(jawW - half, Math.max(half, pt.x));
    jaw.style.setProperty('--js', jawS + 'px');
    jaw.style.transform = `translate(${x - jawS / 2}px, ${pt.y - jawS / 2}px)`;
  };
  const build = () => {
    const W = main.clientWidth, H = main.scrollHeight, vh = window.innerHeight;
    const narrow = W < 821;
    // gutter mode: the line keeps to the right-hand page margin and never crosses the content
    const gutter = svg.hasAttribute('data-journey-gutter');
    const probe = document.createElement('div');
    probe.style.cssText = 'position:absolute;visibility:hidden;width:var(--pad)';
    main.appendChild(probe);
    const pad = probe.offsetWidth || 20;
    probe.remove();
    const m = gutter ? pad / 2 : narrow ? 9 : Math.max(22, W * 0.026);
    svg.setAttribute('width', W); svg.setAttribute('height', H); svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const secs = [...main.querySelectorAll(':scope > section, :scope > div > section')].filter((x) => x.offsetHeight > 120);
    const mr = main.getBoundingClientRect().top + window.scrollY;
    let d = '', side = 0, prev = null;
    // the points along the line are worked out here; asking the SVG for each one froze the page
    samples = []; L = 0;
    const add = (x, y) => { const q = samples.length ? samples[samples.length - 1][1] : null; if (q) L += Math.hypot(x - q.x, y - q.y); samples.push([L, { x, y }]); };
    stops = [];
    secs.forEach((sec, i) => {
      const r = sec.getBoundingClientRect();
      const top = r.top + window.scrollY - mr, bot = top + sec.offsetHeight;
      const x = gutter || side ? W - m : m;
      const y1 = top + Math.min(140, sec.offsetHeight * 0.2), y2 = bot - Math.min(120, sec.offsetHeight * 0.15);
      if (!prev) { d = `M${x} ${Math.max(90, y1)}`; add(x, Math.max(90, y1)); }
      else {
        const dy = (y1 - prev.y) * 0.55;
        d += ` C${prev.x} ${prev.y + dy} ${x} ${y1 - dy} ${x} ${y1}`;
        for (let k = 1; k <= 80; k++) { const t = k / 80, u = 1 - t; add(u * u * u * prev.x + 3 * u * u * t * prev.x + 3 * u * t * t * x + t * t * t * x, u * u * u * prev.y + 3 * u * u * t * (prev.y + dy) + 3 * u * t * t * (y1 - dy) + t * t * t * y1); }
      }
      d += ` L${x} ${y2}`;
      { const y0 = samples[samples.length - 1][1].y; for (let y = y0 + 24; y < y2; y += 24) add(x, y); add(x, y2); }
      stops.push({ x, y: y1 });
      prev = { x, y: y2 };
      side = 1 - side;
    });
    base.setAttribute('d', d); draw.setAttribute('d', d);
    draw.style.strokeDasharray = `${L} ${L}`;
    stopsG.replaceChildren(...stops.map((s) => {
      const g = document.createElementNS(NS, 'g');
      g.setAttribute('transform', `translate(${s.x} ${s.y})`);
      if (jaw) { const c = document.createElementNS(NS, 'circle'); c.setAttribute('r', '4'); g.appendChild(c); }
      else { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', TOOTH); g.appendChild(p); }
      s.el = g; return g;
    }));
    jawW = W; jawS = gutter ? Math.min(64, pad - 10) : narrow ? 40 : 72;
    const showJaw = !!jaw && (!gutter || jawS >= 40);
    if (jaw) jaw.hidden = !showJaw;
    svg.classList.toggle('has-jaw', showJaw);
    update(true);
  };
  let last = -1;
  const update = (force) => {
    const mr = main.getBoundingClientRect().top + window.scrollY;
    const target = window.scrollY + window.innerHeight * 0.55 - mr;
    if (!force && Math.abs(target - last) < 2) return;
    last = target;
    // find the first sample whose y passes the target
    let lo = 0, hi = samples.length - 1, best = samples.length - 1;
    // y increases along the path except within horizontal crossings; a linear scan from a guess is fine
    for (let i = 0; i < samples.length; i++) { if (samples[i][1].y >= target) { best = i; break; } }
    const s = samples[Math.max(0, best)];
    if (!s) return;
    draw.style.strokeDashoffset = String(L - s[0]);
    dot.setAttribute('cx', s[1].x); dot.setAttribute('cy', s[1].y);
    stops.forEach((st) => st.el.classList.toggle('on', st.y <= target));
    placeJaw(s[1]);
  };
  let raf = 0;
  window.addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; update(); }); }, { passive: true });
  let rt = 0;
  const rebuild = () => { clearTimeout(rt); rt = setTimeout(build, 200); };
  window.addEventListener('resize', rebuild);
  window.addEventListener('load', rebuild);
  if ('ResizeObserver' in window) new ResizeObserver(rebuild).observe(main);
  build();
}

/* Background contours: two large tooth outlines, drawn like x-ray contour lines,
   drift against the scroll at different speeds so the flat background has depth. */
function setupContours() {
  const wrap = document.querySelector('[data-contours]');
  if (!wrap) return;
  // The x-ray chapter keeps a clean background behind its scan model
  document.querySelectorAll('[data-no-contours]').forEach((sec) => {
    new IntersectionObserver(([e]) => wrap.classList.toggle('is-off', e.isIntersecting), { rootMargin: '-20% 0px -20% 0px' }).observe(sec);
  });
  if (reducedMotion) return;
  let raf = 0;
  const draw = () => {
    raf = 0;
    const p = window.scrollY / Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    wrap.style.setProperty('--cp', p.toFixed(4));
  };
  window.addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(draw); }, { passive: true });
  draw();
}

/* On the refined page the small jaws wait until the intro has lifted and the browser is idle */
let jawTurn = 0;
function afterFirstScreen(load) {
  if (!document.body.hasAttribute('data-refined')) return load();
  const turn = jawTurn++;
  return new Promise((res) => {
    const t0 = performance.now();
    const poll = () => (document.querySelector('[data-loader]') && performance.now() - t0 < 8000 ? setTimeout(poll, 150)
      : setTimeout(() => (window.requestIdleCallback ? requestIdleCallback(() => res(load()), { timeout: 2500 }) : res(load())), 1200 + turn * 900));
    poll();
  });
}

/* Wordmark mark: a tiny 3D jaw beside "The Dental Hub" (SVG tooth without WebGL) */
function setupNavJaw() {
  const el = document.querySelector('[data-nav-jaw]');
  if (!el || !hasWebGL()) return;
  const fine = document.body.hasAttribute('data-refined');
  afterFirstScreen(() => import('./jaw.js?v=20261223a')).then((m) => { m.mountJaw(el, { still: false, nav: true, fine, onDraw: () => el.classList.add('is-3d') }); }).catch(() => {});
}
