/* Wall calendar booking: day → time → name and number.

   Clinic hours live in clinic.js, in the clinic's own time zone. The visitor
   sees every slot converted to the time zone they pick (their own by default),
   so an overseas patient books 11:00 their time and the clinic still sees the
   Karachi time in the payload.

   Works without JavaScript: the markup ships plain date and time inputs plus
   the name and phone fields; this script swaps the inputs for the calendar. */
import { CLINIC } from './clinic.js?v=20261218a';
import { sendToCrm } from './crm.js?v=20261218a';
import {
  pad, keyOf, splitKey, addDays, weekday, partsIn, offsetMin, offsetLabel, localKey, zoneName,
  timeFmt, longDay, shortDay, monthName, dowFmt, dowLong, keyDate,
  detectZone, buildSlots, isBookable, fillZoneSelect, slotPayload, whenText, markBooked,
} from './slots.js?v=20261218a';

const reduced = () => document.documentElement.classList.contains('reduced') || matchMedia('(prefers-reduced-motion: reduce)').matches;

function init(form) {
  if (typeof Intl === 'undefined' || !Intl.DateTimeFormat.prototype.formatToParts) return;
  const wrap = form.closest('[data-wallcal-wrap]') || form;
  const $ = (s) => form.querySelector(s);

  // Swap the no-JS fallback for the calendar
  $('[data-when-fallback]')?.remove();
  $('[data-when-ui]').hidden = false;
  form.classList.add('is-live');

  const tzSel = $('[data-tz]');
  const monthEl = $('[data-cal-month]');
  const head = $('[data-cal-dow]');
  const body = $('[data-cal-body]');
  const prev = $('[data-cal-prev]');
  const next = $('[data-cal-next]');
  const slotsEl = $('[data-slots]');
  const sumEl = $('[data-when-sum]');
  const errEl = $('[data-err="when"]');
  const status = $('[data-wc-status]');
  const sheets = Object.fromEntries([...form.querySelectorAll('[data-sheet]')].map((s) => [s.dataset.sheet, s]));
  const stepsEl = $('[data-wc-steps]');

  const state = {
    tz: detectZone(),
    step: 'day',
    date: null, slot: null, view: null, focus: null,
    byDay: new Map(), min: null, max: null,
  };

  fillZoneSelect(tzSel, state.tz);

  head.textContent = '';
  for (let i = 0; i < 7; i++) {
    const k = addDays('2024-01-07', (CLINIC.weekStart + i) % 7); // 2024-01-07 was a Sunday
    const th = document.createElement('th'); th.scope = 'col';
    th.innerHTML = `<abbr title="${dowLong.format(keyDate(k))}">${dowFmt.format(keyDate(k)).slice(0, 2)}</abbr>`;
    head.append(th);
  }

  /* ---------- every bookable slot as a UTC instant, grouped by the visitor's day ---------- */
  function build() {
    Object.assign(state, buildSlots(state.tz));
    if (state.slot != null) {
      const lk = localKey(state.tz, state.slot);
      if ((state.byDay.get(lk) || []).includes(state.slot)) state.date = lk; else state.slot = null;
    }
    if (state.date && !state.byDay.has(state.date)) state.date = null;
    const first = state.date || [...state.byDay.keys()].sort()[0] || state.min;
    state.focus = state.date || first;
    state.view = first.slice(0, 8) + '01';
  }

  const monthKey = (k) => k.slice(0, 8) + '01';
  const monthsBetween = (a, b) => { const [ay, am] = splitKey(a); const [by, bm] = splitKey(b); return (by - ay) * 12 + (bm - am); };
  const shiftMonth = (k, n) => { const [y, m] = splitKey(k); const t = new Date(Date.UTC(y, m - 1 + n, 1)); return keyOf(t.getUTCFullYear(), t.getUTCMonth() + 1, 1); };

  function renderMonth() {
    const [y, m] = splitKey(state.view);
    monthEl.innerHTML = `<b>${monthName.format(keyDate(state.view))}</b> <span>${y}</span>`;
    prev.disabled = monthsBetween(monthKey(state.min), state.view) <= 0;
    next.disabled = monthsBetween(state.view, monthKey(state.max)) <= 0;
    const daysIn = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const lead = (weekday(state.view) - CLINIC.weekStart + 7) % 7;
    const today = state.min;
    body.textContent = '';
    let tr = document.createElement('tr');
    for (let i = 0; i < lead; i++) tr.append(Object.assign(document.createElement('td'), { className: 'cal-pad' }));
    for (let d = 1; d <= daysIn; d++) {
      const k = keyOf(y, m, d);
      const n = (state.byDay.get(k) || []).length;
      const inRange = k >= state.min && k <= state.max;
      const closed = CLINIC.closedDays.includes(weekday(k));
      const td = document.createElement('td');
      td.setAttribute('role', 'gridcell');
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'cal-day'; b.dataset.key = k; b.textContent = d;
      b.tabIndex = k === state.focus ? 0 : -1;
      let note;
      if (n) note = `${n} time${n > 1 ? 's' : ''} free`;
      else if (!inRange) note = k < today ? 'past' : 'not open for booking yet';
      else note = closed ? 'clinic closed' : 'no times left';
      if (!n) { b.setAttribute('aria-disabled', 'true'); b.classList.add(inRange && !closed ? 'is-full' : 'is-off'); }
      if (k === today) b.classList.add('is-today');
      const sel = k === state.date;
      b.setAttribute('aria-pressed', String(sel));
      td.setAttribute('aria-selected', String(sel));
      b.setAttribute('aria-label', `${longDay.format(keyDate(k))}${k === today ? ', today' : ''}, ${note}`);
      td.append(b); tr.append(td);
      if ((lead + d) % 7 === 0) { body.append(tr); tr = document.createElement('tr'); }
    }
    if (tr.children.length) { while (tr.children.length < 7) tr.append(Object.assign(document.createElement('td'), { className: 'cal-pad' })); body.append(tr); }
  }

  function renderSlots() {
    slotsEl.textContent = '';
    if (!state.date) return;
    const list = state.byDay.get(state.date) || [];
    const fmt = timeFmt(state.tz);
    const cfmt = timeFmt(CLINIC.timeZone);
    const showClinic = list.length && offsetMin(state.tz, list[0]) !== offsetMin(CLINIC.timeZone, list[0]);
    const groups = [['Night', (h) => h < 6], ['Morning', (h) => h >= 6 && h < 12], ['Afternoon', (h) => h >= 12 && h < 17], ['Evening', (h) => h >= 17]];
    const box = document.createElement('div'); box.className = 'slot-set'; box.setAttribute('role', 'group');
    box.setAttribute('aria-label', `Times on ${longDay.format(keyDate(state.date))}`);
    groups.forEach(([label, test]) => {
      const items = list.filter((ms) => test(partsIn(state.tz, ms).h));
      if (!items.length) return;
      const g = document.createElement('div'); g.className = 'slot-group';
      g.innerHTML = `<p class="slot-label" aria-hidden="true">${label}</p>`;
      const ul = document.createElement('div'); ul.className = 'slot-list';
      items.forEach((ms) => {
        const t = fmt.format(ms);
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'slot'; b.dataset.ms = ms;
        b.setAttribute('aria-pressed', String(ms === state.slot));
        b.innerHTML = `<b>${t}</b>${showClinic ? `<small>${cfmt.format(ms)} clinic</small>` : ''}`;
        b.setAttribute('aria-label', `${t}${showClinic ? `, ${cfmt.format(ms)} clinic time` : ''}`);
        ul.append(b);
      });
      g.append(ul); box.append(g);
    });
    slotsEl.append(box);
    $('[data-wc-dayname]').textContent = shortDay.format(keyDate(state.date));
  }

  function renderSummary() {
    const off = state.slot != null ? offsetMin(state.tz, state.slot) : offsetMin(state.tz, Date.now());
    if (state.step === 'day') sumEl.innerHTML = `<span>Pick a free day. Times are shown in ${zoneName(state.tz)} time.</span>`;
    else if (state.step === 'time' && state.date) sumEl.innerHTML = `<b>${shortDay.format(keyDate(state.date))}</b> <span>Now pick a time.</span>`;
    else if (state.slot != null) {
      const when = `${shortDay.format(keyDate(state.date))} · ${timeFmt(state.tz).format(state.slot)}`;
      sumEl.innerHTML = `<b>${when}</b> <span>${zoneName(state.tz)}, ${offsetLabel(off)}</span>`;
      $('[data-wc-when]').textContent = when;
    }
  }

  const render = () => { renderMonth(); renderSlots(); renderSummary(); };
  const clearErr = () => { errEl.textContent = ''; form.classList.remove('is-invalid'); };

  /* ---------- steps, with a wall-calendar page flip ---------- */
  const order = ['day', 'time', 'you', 'done'];
  function go(step, { focus = true } = {}) {
    const from = state.step;
    if (from === step) return;
    const dir = order.indexOf(step) > order.indexOf(from) ? 1 : -1;
    const out = sheets[from], inn = sheets[step];
    state.step = step;
    form.dataset.step = step;
    stepsEl.querySelectorAll('li').forEach((li) => {
      const i = order.indexOf(li.dataset.s), cur = order.indexOf(step);
      if (li.dataset.s === step) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
      li.classList.toggle('is-done', i < cur);
    });
    inn.hidden = false;
    if (!reduced() && out) {
      if (dir > 0) {
        out.classList.add('flip-out');
        const done = () => { out.classList.remove('flip-out'); out.hidden = true; };
        out.addEventListener('animationend', done, { once: true });
        setTimeout(() => { if (out.classList.contains('flip-out')) done(); }, 900);
      } else {
        out.hidden = true;
        inn.classList.add('flip-in');
        inn.addEventListener('animationend', () => inn.classList.remove('flip-in'), { once: true });
      }
      nudge();
    } else if (out) out.hidden = true;
    clearErr();
    renderSummary();
    if (!focus) return;
    requestAnimationFrame(() => {
      if (step === 'day') body.querySelector('[tabindex="0"]')?.focus();
      else if (step === 'time') (slotsEl.querySelector('[aria-pressed="true"]') || slotsEl.querySelector('.slot'))?.focus();
      else if (step === 'you') $('#wc-name')?.focus();
      else inn.focus();
    });
  }

  function focusKey(k) {
    if (k < state.min) k = state.min;
    if (k > state.max) k = state.max;
    state.focus = k;
    if (monthKey(k) !== state.view) state.view = monthKey(k);
    renderMonth();
    body.querySelector(`[data-key="${k}"]`)?.focus();
  }

  function pickDay(k) {
    if (!(state.byDay.get(k) || []).length) return;
    if (state.date !== k) state.slot = null;
    state.date = k; state.focus = k;
    render();
    go('time');
  }

  body.addEventListener('click', (e) => { const b = e.target.closest('.cal-day'); if (b) pickDay(b.dataset.key); });
  body.addEventListener('keydown', (e) => {
    const b = e.target.closest('.cal-day');
    if (!b) return;
    const k = b.dataset.key;
    const dow = (weekday(k) - CLINIC.weekStart + 7) % 7;
    const sameDay = (mk) => { const [y, m] = splitKey(mk); return keyOf(y, m, Math.min(+k.slice(8), new Date(Date.UTC(y, m, 0)).getUTCDate())); };
    const map = {
      ArrowLeft: () => addDays(k, -1), ArrowRight: () => addDays(k, 1),
      ArrowUp: () => addDays(k, -7), ArrowDown: () => addDays(k, 7),
      Home: () => addDays(k, -dow), End: () => addDays(k, 6 - dow),
      PageUp: () => sameDay(shiftMonth(k, -1)), PageDown: () => sameDay(shiftMonth(k, 1)),
    };
    if (map[e.key]) { e.preventDefault(); focusKey(map[e.key]()); }
  });
  prev.addEventListener('click', () => { state.view = shiftMonth(state.view, -1); state.focus = state.view < state.min ? state.min : state.view; renderMonth(); });
  next.addEventListener('click', () => { state.view = shiftMonth(state.view, 1); state.focus = state.view; renderMonth(); });
  slotsEl.addEventListener('click', (e) => {
    const b = e.target.closest('.slot');
    if (!b) return;
    state.slot = +b.dataset.ms;
    slotsEl.querySelectorAll('.slot').forEach((s) => s.setAttribute('aria-pressed', String(s === b)));
    go('you');
  });
  form.querySelectorAll('[data-wc-back]').forEach((b) => b.addEventListener('click', () => go(b.dataset.wcBack)));
  $('[data-wc-restart]').addEventListener('click', () => { form.reset(); });
  tzSel.addEventListener('change', () => {
    state.tz = tzSel.value; build(); render();
    if (state.step === 'time' && !state.date) go('day', { focus: false });
    if (state.step === 'you' && state.slot == null) go(state.date ? 'time' : 'day', { focus: false });
  });
  form.addEventListener('reset', () => setTimeout(() => {
    state.date = null; state.slot = null; tzSel.value = state.tz; status.textContent = '';
    form.querySelectorAll('[aria-invalid]').forEach((f) => f.removeAttribute('aria-invalid'));
    form.querySelectorAll('[data-err]').forEach((n) => (n.textContent = ''));
    build(); render(); go('day');
  }, 0));

  /* ---------- submit: validate, build the payload, hand to crm.js ---------- */
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearErr();
    if (state.step === 'done') return;
    if (state.slot == null || !isBookable(state.slot, state.tz)) {
      build(); render();
      go(state.date ? 'time' : 'day');
      errEl.textContent = state.date ? 'Please pick a time.' : 'Please pick a day.';
      form.classList.add('is-invalid');
      return;
    }
    let firstBad = null;
    sheets.you.querySelectorAll('input').forEach((f) => {
      f.removeAttribute('aria-invalid');
      const err = form.querySelector(`[data-err="${f.name}"]`);
      if (err) err.textContent = '';
      if (!f.checkValidity()) {
        f.setAttribute('aria-invalid', 'true');
        if (err) err.textContent = f.dataset.msg || f.validationMessage;
        firstBad = firstBad || f;
      }
    });
    if (firstBad) { firstBad.focus(); return; }

    const fd = new FormData(form);
    const val = (k) => (fd.get(k) || '').toString().trim();
    const payload = {
      name: val('name'), phone: val('phone'), email: val('email'),
      ...slotPayload(state.slot, state.tz),
      consent: fd.get('consent') === 'on',
      source: 'calendar',
    };
    const when = whenText(state.slot, state.tz);
    const first = payload.name.split(' ')[0];
    try {
      const r = await sendToCrm('appointment', payload);
      const booked = state.slot;
      $('[data-wc-done]').textContent = `Thanks${first ? ', ' + first : ''}. You asked for ${when}. The clinic will confirm by call or WhatsApp.${r.demo ? ' This preview is a demo, so nothing was sent.' : ''}`;
      go('done');
      markBooked(booked);
    } catch {
      status.textContent = `That didn't go through. Please call ${CLINIC.phone} or WhatsApp ${CLINIC.whatsapp}.`;
    }
  });

  /* ---------- the hang: one settle-swing when it arrives, a nudge on each page ---------- */
  function nudge() {
    if (reduced()) return;
    wrap.classList.remove('nudge'); void wrap.offsetWidth; wrap.classList.add('nudge');
  }
  if (!reduced() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => es.forEach((en) => {
      if (en.isIntersecting) { wrap.classList.add('swing'); io.disconnect(); }
    }), { threshold: 0.35 });
    io.observe(wrap);
  }
  wrap.addEventListener('animationend', (e) => { if (e.target === wrap) wrap.classList.remove('swing', 'nudge'); });

  // Another path (the chat) booked a time: refresh what's free, keep the visitor's place
  document.addEventListener('booking:changed', () => { if (state.step !== 'done') { build(); render(); } });

  // Clear a field's error as soon as it's fixed
  sheets.you.addEventListener('input', (e) => {
    const f = e.target;
    if (f.getAttribute('aria-invalid') && f.checkValidity()) { f.removeAttribute('aria-invalid'); const err = form.querySelector(`[data-err="${f.name}"]`); if (err) err.textContent = ''; }
  });

  form.dataset.step = 'day';
  build();
  render();
}

document.querySelectorAll('[data-wallcal]').forEach(init);
