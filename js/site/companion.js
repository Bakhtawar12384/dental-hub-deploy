/* The small teeth that travel with the visitor (index.html only).
   Every section heading has a seat at the end of its rule; while that heading is in view the teeth
   sit inside it, so the browser scrolls them natively and they cannot shake. When the heading
   scrolls away they glide back up into the logo, their home, and come out of it again for the next
   heading. So between headings nothing rests on top of the page. */
import { reducedMotion, isMobile } from '../shared/env.js';

const WAIT = -1; // home, in the logo; 0 and up are seats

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
  let size = 1, sizeV = 0, t = 9, side = 1, swing = 0, spin = 0, base = 64, top = 72, leave = 0.3, pace = 0, wait = { x: 0, y: 0, s: 0.6 };
  const T = 1.35;
  const goalSize = () => (at === WAIT ? wait.s : 1);
  const centre = (i) => {
    if (i === WAIT) return wait;
    const r = seats[i].getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top };
  };
  const yOf = (i) => seats[i].getBoundingClientRect().top;
  const words = seats.map((s) => s.closest('.copy')), shown = (i) => !words[i] || words[i].style.opacity === '' || +words[i].style.opacity > 0.5;
  // The heading we are at, and whether its seat is in view. Arriving and leaving use different
  // lines, so it never dithers.
  const pick = () => {
    const vh = innerHeight;
    while (near + 1 < seats.length && yOf(near + 1) < vh * 0.7 && shown(near + 1)) near++;
    while (near >= 0 && !shown(near)) near--;
    while (near >= 0 && yOf(near) > vh * 0.8) near--;
    return near >= 0 && yOf(near) > top + base * (at === near ? leave : leave + 0.15) ? near : WAIT;
  };
  const show = (x, y, s) => { el.style.transform = `translate3d(${(x - base / 2).toFixed(2)}px, ${(y - base / 2).toFixed(2)}px, 0) scale(${s.toFixed(4)})`; };
  const rest = () => {
    flying = false;
    o.x = o.y = v.x = v.y = 0; size = goalSize(); sizeV = 0;
    el.classList.remove('is-first'); el.style.opacity = '';
    if (at === WAIT) el.classList.add('is-home'); // the logo's own teeth take over
    else { seats[at].append(el); el.classList.add('is-seated'); el.style.transform = ''; }
    jaw.motion(0, 0, false);
  };
  const go = (to) => {
    let a;
    findLogo();
    const vh = innerHeight, b = centre(to), fromLogo = at === null || (at === WAIT && !flying);
    if (fromLogo || to === WAIT) el.classList.add('is-first'); // above the bar, until this flight is over
    el.classList.remove('is-home');
    // Its real speed on screen carries over, so leaving a moving heading is not a stop and a fresh start
    if (!fromLogo) { v.y += (at === WAIT ? 0 : -pace) - (to === WAIT ? 0 : -pace); }
    if (fromLogo) { a = wait; size = wait.s; } else {
      const c = centre(at);
      a = { x: c.x + o.x, y: c.y + o.y };
      if (!flying && (a.y < 0 || a.y > vh)) a.y = a.y < 0 ? top + base * 0.4 : vh - base; // after a jump: start in view
    }
    if (el.parentElement !== document.body) { el.classList.remove('is-seated'); document.body.append(el); }
    o.x = a.x - b.x; o.y = a.y - b.y;
    // never so fast that it would overshoot
    const most = 3.6 * Math.abs(o.y); v.y = Math.max(-most, Math.min(most, v.y));
    at = to;
    if (reducedMotion) return rest();
    if (t > T) { // a turn already under way is finished, not restarted
      t = 0; side = o.y <= 0 ? 1 : -1;
      spin = to === WAIT ? 0 : 1; // going home is quiet; travelling to a heading turns once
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
    // (going home it slips sideways under the bar first, then rises into the logo)
    const home = at === WAIT; if (home) findLogo(); // the bar changes width as the page moves
    [o.x, v.x] = spring(o.x, v.x, home ? 5 : 4.1, dt);
    [o.y, v.y] = spring(o.y, v.y, home ? 3.8 : 5.2, dt);
    const g = goalSize();
    let d; [d, sizeV] = spring(size - g, sizeV, 4.7, dt); size = g + d;
    t += dt;
    const p = Math.min(1, t / T), arc = Math.sin(p * Math.PI) ** 2, e = p * p * p * (p * (p * 6 - 15) + 10);
    const c = centre(at), bare = c.x + o.x, room = innerWidth - base * 0.6;
    const x = bare + arc * Math.max(0, Math.min(swing, room - Math.max(c.x, bare))); // never past the edge
    const y = Math.max(el.classList.contains('is-first') ? 0 : top + base * 0.3, Math.min(innerHeight - base * 0.5, c.y + o.y)); // nor off screen
    show(x, y, size * (1 + arc * 0.25 * spin));
    // It melts into the logo's own teeth, and out of them, instead of switching on and off
    el.style.opacity = el.classList.contains('is-first') ? Math.min(1, Math.hypot(x - wait.x, y - wait.y) / (base * 0.8)).toFixed(3) : '';
    jaw.motion(e * Math.PI * 2 * side * spin, Math.sin(p * Math.PI * 2) * -0.18 * side, true);
    if (p >= 1 && Math.hypot(o.x, o.y) < 0.35 && Math.hypot(v.x, v.y) < 3) rest();
  };
  const findLogo = () => {
    const r = logo.getBoundingClientRect();
    wait.x = r.left + r.width / 2; wait.y = r.top + r.height / 2; wait.s = r.width / base;
  };
  const measure = () => {
    const phone = isMobile();
    base = phone ? 50 : 68;
    top = header.getBoundingClientRect().height;
    leave = phone ? 0.58 : 0.3; // sets off while there is still room to move
    findLogo();
    el.style.setProperty('--mate', base + 'px');
  };
  addEventListener('resize', () => { measure(); dirty = true; });

  let lastY = -1;
  const tick = (time, delta) => {
    // scrolling speed in pixels a second, evened out over a few frames
    if (lastY >= 0) pace += (Math.max(-2600, Math.min(2600, (scrollY - lastY) / Math.max(0.006, delta / 1000))) - pace) * 0.35;
    if (scrollY !== lastY || dirty) {
      lastY = scrollY; dirty = false;
      const i = pick();
      if (i !== at) { if (at === null && i === WAIT) at = WAIT; else go(i); }
    }
    if (flying) place(Math.min(0.05, delta / 1000));
  };
  loadJaw().then((m) => {
    document.body.append(el); el.classList.add('is-home');
    measure();
    jaw = m.mountJaw(el, { fine: true });
    gsap.ticker.add(tick);
  }).catch(() => el.remove());
}
