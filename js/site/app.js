/* Phone version: behaves like an app. Bottom tabs, a pull-up sheet, a full-screen chat and
   home-screen install. Everything here is inert on wider screens, where the bar is hidden. */
const phone = matchMedia('(max-width: 820px)');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s) => document.querySelector(s);
const bar = $('[data-tabs]'), sheet = $('[data-sheet]'), header = $('[data-header]');
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
if (standalone) document.documentElement.classList.add('is-app');

/* ---- The notched bar: the dip and the raised circle travel together to the active tab ---- */
const bg = bar.querySelector('.tab-bg'), shape = bg.querySelector('path:last-child'), ball = bar.querySelector('.tab-ball');
let ballX = null, goal = null, vel = 0, tick = 0, before = 0;
function drawBar(cx) {
  const W = bar.clientWidth, H = bar.clientHeight, r = 22;   // bar and its corners
  const cy = 1, R = 33, f = 11;                              // dip around the circle, and its soft shoulders
  const X = Math.sqrt((R + f) ** 2 - (f - cy) ** 2), edge = X * R / (R + f);
  const top = (x) => {
    const d = Math.abs(x - cx), e = Math.min(x, W - x);
    const dip = d < edge ? cy + Math.sqrt(R * R - d * d) : d < X ? f - Math.sqrt(Math.max(0, f * f - (d - X) ** 2)) : 0;
    return Math.max(dip, e < r ? r - Math.sqrt(Math.max(0, r * r - (r - e) ** 2)) : 0);
  };
  let p = `M0 ${H - r}`;
  for (let x = 0; x <= W; x += 0.75) p += `L${x.toFixed(2)} ${top(x).toFixed(2)}`;
  shape.setAttribute('d', `${p}L${W} ${r}V${H - r}A${r} ${r} 0 0 1 ${W - r} ${H}H${r}A${r} ${r} 0 0 1 0 ${H - r}Z`);
  ball.style.transform = `translate(${cx.toFixed(2)}px, 0)`;
}
const centre = (t) => t.offsetLeft + t.offsetWidth / 2;
function step(now) {
  const dt = Math.min(0.032, (now - before) / 1000 || 0.016); before = now;
  const to = centre(goal);
  for (let k = 0; k < 4; k++) { vel += ((to - ballX) * 260 - vel * 25) * dt / 4; ballX += vel * dt / 4; }
  if (Math.abs(to - ballX) < 0.3 && Math.abs(vel) < 4) { ballX = to; vel = 0; tick = 0; } else tick = requestAnimationFrame(step);
  drawBar(ballX);
}
function glide(t) {
  if (!t || !bar.clientWidth) { goal = t || goal; return; }
  goal = t;
  if (ballX === null || reduced) { ballX = centre(t); drawBar(ballX); return; }
  if (!tick) { before = performance.now(); tick = requestAnimationFrame(step); }
}
new ResizeObserver(() => { if (goal && bar.clientWidth) { ballX = centre(goal); vel = 0; drawBar(ballX); } }).observe(bar);

/* ---- Tabs: the lit tab follows the page ---- */
const tabs = [...bar.querySelectorAll('[data-tab]')];
const light = (name) => { glide(tabs.find((t) => t.dataset.tab === name)); tabs.forEach((t) => { const on = t.dataset.tab === name; t.classList.toggle('on', on); if (t.matches('a')) on ? t.setAttribute('aria-current', 'true') : t.removeAttribute('aria-current'); }); };
const HOME = ['top', 'craft', 'depth', 'promise'];
const onHome = !bar.dataset.on; // the other pages say which tab is theirs
let here = bar.dataset.on || 'home';
light(here); bar.classList.add('ready');
const io = new IntersectionObserver((es) => es.forEach((e) => {
  if (!e.isIntersecting) return;
  const id = e.target.id;
  here = HOME.includes(id) ? 'home' : id === 'treatments' ? 'treatments' : id === 'book' ? 'book' : 'more';
  if (!document.body.classList.contains('app-chat')) light(here);
}), { rootMargin: '-50% 0px -49% 0px' });
if (onHome) document.querySelectorAll('main section[id]').forEach((s) => io.observe(s));
bar.addEventListener('click', (e) => {
  const t = e.target.closest('[data-tab]');
  if (!t) return;
  if (t.matches('a')) light(t.dataset.tab); // the marker moves with the thumb, not after the page
  if (navigator.vibrate && !reduced) navigator.vibrate(8);
});

/* ---- Sheets: native <dialog>s, so focus, Escape and Android's back gesture just work ---- */
function pullUp(sheet, before = () => {}, after = () => {}) {
  let closing = 0;
  const open = () => {
    clearTimeout(closing); before(); sheet.style.transform = '';
    if (!sheet.open) sheet.showModal();
    requestAnimationFrame(() => requestAnimationFrame(() => sheet.classList.add('up')));
  };
  const close = () => {
    if (!sheet.open) return;
    sheet.classList.remove('up'); sheet.style.transform = '';
    clearTimeout(closing); closing = setTimeout(() => sheet.close(), reduced ? 0 : 300);
  };
  sheet.querySelector('[data-sheet-close]').addEventListener('click', close);
  sheet.addEventListener('cancel', (e) => { if (e.cancelable) { e.preventDefault(); close(); } });
  sheet.addEventListener('close', () => { sheet.classList.remove('up'); after(); });
  sheet.addEventListener('click', (e) => { if (e.target === sheet || e.target.closest('a[href^="#"]')) close(); });
  // Pull down to dismiss, from the top of the sheet
  const body = sheet.querySelector('.sheet-in');
  let y0 = null, t0 = 0, dy = 0;
  body.addEventListener('touchstart', (e) => { y0 = body.scrollTop <= 0 ? e.touches[0].clientY : null; t0 = e.timeStamp; dy = 0; }, { passive: true });
  body.addEventListener('touchmove', (e) => {
    if (y0 === null) return;
    dy = e.touches[0].clientY - y0;
    if (dy <= 0) { sheet.style.transform = ''; return; }
    e.preventDefault();
    sheet.classList.add('drag'); sheet.style.transform = `translateY(${dy}px)`;
  }, { passive: false });
  const drop = (e) => {
    if (y0 === null) return;
    y0 = null; sheet.classList.remove('drag');
    if (dy > 110 || (dy > 30 && dy / Math.max(1, e.timeStamp - t0) > 0.5)) close(); else sheet.style.transform = '';
  };
  body.addEventListener('touchend', drop); body.addEventListener('touchcancel', drop);
  return { open, close };
}
const more = pullUp(sheet, status);
$('[data-sheet-open]').addEventListener('click', more.open);
// The Treatments tab lists all of them on the spot; when it closes, the marker returns to where the page is
const list = pullUp($('[data-sheet-treatments]'), () => light('treatments'), () => light(here));
$('[data-tab="treatments"]').addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); if (navigator.vibrate && !reduced) navigator.vibrate(8); list.open(); });
addEventListener('pageshow', (e) => { if (e.persisted) list.close(); });

/* ---- Open or closed, in clinic time (Mon to Sat, 9 to 7) ---- */
function status() {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Karachi', weekday: 'short', hour: 'numeric', hourCycle: 'h23' }).formatToParts(new Date()).map((x) => [x.type, x.value]));
  const h = +p.hour, sun = p.weekday === 'Sun', open = !sun && h >= 9 && h < 19;
  const next = sun || (p.weekday === 'Sat' && h >= 19) ? (sun ? 'tomorrow' : 'Monday') : h < 9 ? 'today' : 'tomorrow';
  const el = $('[data-status]');
  el.classList.toggle('open', open);
  el.textContent = open ? 'Open now, until 7pm' : `Closed now, opens ${next} at 9am`;
}

/* ---- Chat takes the whole screen, like a messages app ---- */
const chatTab = $('[data-tab="chat"]');
const chat = () => $('.chatbot');
let watcher = null;
const main = $('main'), footer = $('footer');
function syncChat() {
  const on = phone.matches && chat().classList.contains('is-open');
  if (on === document.body.classList.contains('app-chat')) return;
  document.body.classList.toggle('app-chat', on);
  [main, footer, header, bar].forEach((el) => el && (el.inert = on));
  $('.cb-panel').setAttribute('aria-modal', String(on));
  if (on) { if ('CloseWatcher' in window) { watcher = new CloseWatcher(); watcher.onclose = () => { watcher = null; $('.cb-close').click(); }; } }
  else { watcher?.destroy(); watcher = null; chatTab.focus({ preventScroll: true }); }
}
const hook = () => {
  if (!chat()) return setTimeout(hook, 100);
  new MutationObserver(syncChat).observe(chat(), { attributes: true, attributeFilter: ['class'] });
};
// The other pages fetch the chat only on a phone, where its tab is
let asked = onHome;
const fetchChat = () => { if (!asked && phone.matches) { asked = true; import('./chat.js?v=20261229e').then(hook); } };
if (onHome) hook(); else { fetchChat(); phone.addEventListener('change', fetchChat); }
chatTab.addEventListener('click', () => { if (chat() && !chat().classList.contains('is-open')) $('.cb-fab').click(); });
// Keep the message box above the keyboard
if (window.visualViewport) {
  const fit = () => { document.documentElement.style.setProperty('--vvh', `${Math.round(visualViewport.height)}px`); document.documentElement.style.setProperty('--vvt', `${Math.round(visualViewport.offsetTop)}px`); };
  visualViewport.addEventListener('resize', fit); visualViewport.addEventListener('scroll', fit); fit();
}

/* ---- The phone's status bar takes the colour of the top bar ---- */
const theme = $('meta[name="theme-color"]'), base = theme.content;
const paint = () => { const c = !phone.matches || !onHome ? base : header.classList.contains('on-dark') ? '#1D281D' : '#FBFCFA'; if (theme.content !== c) theme.content = c; };
new MutationObserver(paint).observe(header, { attributes: true, attributeFilter: ['class'] });
phone.addEventListener('change', () => { paint(); more.close(); list.close(); }); paint();

/* ---- Add to home screen ---- */
const row = $('[data-install]'), how = $('[data-install-how]');
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
let ask = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); ask = e; row.hidden = false; });
addEventListener('appinstalled', () => { row.hidden = true; });
if (ios && !standalone) row.hidden = false;
row.addEventListener('click', async () => {
  if (ask) { ask.prompt(); await ask.userChoice; ask = null; row.hidden = true; } else how.hidden = !how.hidden;
});
