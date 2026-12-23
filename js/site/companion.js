/* The small teeth that travel with the visitor (index.html only). Always on screen.
   Every section heading has a seat at the end of its rule; while that heading is in view the teeth
   sit inside it, so the browser scrolls them natively and they cannot shake. When the heading
   scrolls away they stay behind and wait at the right-hand edge, in view, then glide from there
   into the next heading's seat. They first come out of the logo. */
import { reducedMotion, isMobile } from '../shared/env.js';

const WAIT = -1; // the waiting spot; 0 and up are seats

export function setupCompanion(loadJaw) {
  const main = document.querySelector('main'), logo = document.querySelector('[data-nav-jaw]'), header = document.querySelector('.site-header');
  if (!main || !logo || !header || !window.gsap) return;
  const seats = [...main.querySelectorAll('.kicker, .cover-kick')].map((k) => {
    const s = document.createElement('i');
    s.className = 'seat';
    s.setAttribute('aria-hidden', 'true');
    k.classList.add('has-seat');
    k.append(s);
    return s;
  });
  const el = document.createElement('div');
  el.className = 'mate';
  el.setAttribute('aria-hidden', 'true');

  let jaw = null, at = null, near = -1, flying = false, dirty = true;
  const o = { x: 0, y: 0 }, v = { x: 0, y: 0 }; // offset from where it is going, and its speed
  let size = 1, sizeV = 0, t = 9, side = 1, swing = 0, spin = 0, base = 64, top = 72, wait = { x: 0, y: 0 };
  const T = 1.35;
  const goalSize = () => (at === WAIT ? 0.86 : 1);
  const centre = (i) => {
    if (i === WAIT) return wait;
    const r = seats[i].getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top };
  };
  const yOf = (i) => seats[i].getBoundingClientRect().top;
  // The heading we are at, and whether its seat is in view. Arriving and leaving use different
  // lines, so it never dithers.
  const pick = () => {
    const vh = innerHeight;
    while (near + 1 < seats.length && yOf(near + 1) < vh * 0.7) near++;
    while (near >= 0 && yOf(near) > vh * 0.8) near--;
    return near >= 0 && yOf(near) > top + base * (at === near ? 0.3 : 0.45) ? near : WAIT;
  };
  const show = (x, y, s) => { el.style.transform = `translate3d(${(x - base / 2).toFixed(2)}px, ${(y - base / 2).toFixed(2)}px, 0) scale(${s.toFixed(4)})`; };
  const rest = () => {
    flying = false;
    o.x = o.y = v.x = v.y = 0; size = goalSize(); sizeV = 0;
    el.classList.remove('is-first');
    if (at === WAIT) show(wait.x, wait.y, size);
    else { seats[at].append(el); el.classList.add('is-seated'); el.style.transform = ''; }
    jaw.motion(0, 0, false);
  };
  const go = (to) => {
    const vh = innerHeight, b = centre(to);
    let a;
    if (at === null) { // out of the logo
      const r = logo.getBoundingClientRect();
      a = { x: r.left + r.width / 2, y: r.top + r.height / 2 }; size = 0.6;
      el.classList.add('is-first');
    } else {
      const c = centre(at);
      a = { x: c.x + o.x, y: c.y + o.y };
      if (!flying) a.y = Math.max(top + base * 0.4, Math.min(vh - base, a.y)); // after a jump: start in view
    }
    if (el.parentElement !== document.body) { el.classList.remove('is-seated'); document.body.append(el); }
    o.x = a.x - b.x; o.y = a.y - b.y;
    at = to;
    if (reducedMotion) return rest();
    if (t > T) { // a turn already under way is finished, not restarted
      t = 0; side = o.y <= 0 ? 1 : -1;
      spin = to === WAIT ? 0 : 1; // stepping aside is quiet; travelling to a heading turns once
      swing = to === WAIT ? 0 : Math.min(innerWidth * 0.1, 90);
    }
    flying = true;
  };
  const spring = (p, s, w, dt) => { // critically damped: leaves gently, arrives without a bounce
    const e = Math.exp(-w * dt), k = s + w * p;
    return [(p + k * dt) * e, (s - w * k * dt) * e];
  };
  const place = (dt) => {
    // across slightly slower than down: the path bends instead of running straight
    [o.x, v.x] = spring(o.x, v.x, 4.1, dt);
    [o.y, v.y] = spring(o.y, v.y, 5.2, dt);
    const g = goalSize();
    let d; [d, sizeV] = spring(size - g, sizeV, 4.7, dt); size = g + d;
    t += dt;
    const p = Math.min(1, t / T), arc = Math.sin(p * Math.PI) ** 2, e = p * p * p * (p * (p * 6 - 15) + 10);
    const c = centre(at), bare = c.x + o.x, room = innerWidth - base * 0.6;
    const x = bare + arc * Math.max(0, Math.min(swing, room - Math.max(c.x, bare))); // never past the edge
    const y = Math.max(el.classList.contains('is-first') ? 0 : top + base * 0.3, Math.min(innerHeight - base * 0.5, c.y + o.y)); // nor off screen
    show(x, y, size * (1 + arc * 0.25 * spin));
    jaw.motion(e * Math.PI * 2 * side * spin, Math.sin(p * Math.PI * 2) * -0.18 * side, true);
    if (p >= 1 && Math.hypot(o.x, o.y) < 0.35 && Math.hypot(v.x, v.y) < 3) rest();
  };
  const measure = () => {
    const phone = isMobile();
    base = phone ? 50 : 68;
    top = header.getBoundingClientRect().height;
    // clientWidth: the scrollbar is not part of the page
    wait = { x: document.documentElement.clientWidth - (phone ? 27 : 46), y: top + (phone ? 40 : 58) };
    el.style.setProperty('--mate', base + 'px');
    if (at === WAIT && !flying) show(wait.x, wait.y, size);
  };
  addEventListener('resize', () => { measure(); dirty = true; });

  let lastY = -1;
  const tick = (time, delta) => {
    if (scrollY !== lastY || dirty) {
      lastY = scrollY; dirty = false;
      const i = pick();
      if (i !== at) go(i);
    }
    if (flying) place(Math.min(0.05, delta / 1000));
  };
  loadJaw().then((m) => {
    document.body.append(el);
    measure();
    jaw = m.mountJaw(el, { fine: true });
    gsap.ticker.add(tick);
  }).catch(() => el.remove());
}
