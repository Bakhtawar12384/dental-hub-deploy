/* Shared booking logic: time zones and free slots.
   The wall calendar (booking.js) and the chat assistant (chat.js) both book
   through these functions, so hours, closed days and lead time match exactly. */
import { CLINIC } from './clinic.js?v=20261218a';

export const pad = (n) => String(n).padStart(2, '0');
export const keyOf = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
export const splitKey = (k) => k.split('-').map(Number);
export const addDays = (k, n) => { const [y, m, d] = splitKey(k); const t = new Date(Date.UTC(y, m - 1, d + n)); return keyOf(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()); };
export const weekday = (k) => { const [y, m, d] = splitKey(k); return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); };

/* ---------- time zone maths (Intl only, no libraries) ---------- */
const fmtCache = new Map();
export function partsIn(tz, ms) {
  let f = fmtCache.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
    fmtCache.set(tz, f);
  }
  const o = {};
  for (const p of f.formatToParts(ms)) o[p.type] = p.value;
  return { y: +o.year, m: +o.month, d: +o.day, h: +o.hour % 24, mi: +o.minute, s: +o.second };
}
export function offsetMin(tz, ms) {
  const t = Math.floor(ms / 1000) * 1000;
  const p = partsIn(tz, t);
  return Math.round((Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi, p.s) - t) / 60000);
}
export function zonedToUtc(tz, y, m, d, h, mi) {
  const guess = Date.UTC(y, m - 1, d, h, mi);
  let t = guess - offsetMin(tz, guess) * 60000;
  const second = offsetMin(tz, t);
  if (guess - second * 60000 !== t) t = guess - second * 60000; // DST edge
  return t;
}
export const offsetLabel = (mins) => { const s = mins < 0 ? '−' : '+'; const a = Math.abs(mins); return `GMT${s}${pad(Math.floor(a / 60))}:${pad(a % 60)}`; };
export const isoOffset = (mins) => { const s = mins < 0 ? '-' : '+'; const a = Math.abs(mins); return `${s}${pad(Math.floor(a / 60))}:${pad(a % 60)}`; };
export const localKey = (tz, ms) => { const p = partsIn(tz, ms); return keyOf(p.y, p.m, p.d); };
export const zoneName = (tz) => tz.split('/').pop().replace(/_/g, ' ');
export function validZone(tz) { try { new Intl.DateTimeFormat('en', { timeZone: tz }); return true; } catch { return false; } }

export const timeFmt = (tz) => new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: 'numeric', minute: '2-digit', hour12: true });
export const longDay = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
export const shortDay = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' });
export const monthName = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', month: 'long' });
export const dowFmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', weekday: 'short' });
export const dowLong = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', weekday: 'long' });
export const keyDate = (k) => { const [y, m, d] = splitKey(k); return new Date(Date.UTC(y, m - 1, d)); };


/* Visitor's IANA zone, or the clinic's if the browser can't tell */
export function detectZone() {
  let z = '';
  try { z = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { /* old browser */ }
  return validZone(z) ? z : CLINIC.timeZone;
}

/* Every bookable slot as a UTC instant, grouped by the visitor's local day.
   Returns { min, max, byDay: Map<'YYYY-MM-DD', ms[]> } */
export function buildSlots(tz, t0 = Date.now()) {
  const earliest = t0 + CLINIC.leadMinutes * 60000;
  const min = localKey(tz, t0);
  const max = addDays(min, CLINIC.daysAhead);
  const byDay = new Map();
  const [oh, om] = CLINIC.open.split(':').map(Number);
  const [ch, cm] = CLINIC.close.split(':').map(Number);
  const clinicToday = localKey(CLINIC.timeZone, t0);
  for (let i = -1; i <= CLINIC.daysAhead + 1; i++) {
    const k = addDays(clinicToday, i);
    if (CLINIC.closedDays.includes(weekday(k))) continue;
    const [y, m, d] = splitKey(k);
    for (let mins = oh * 60 + om; mins + CLINIC.step <= ch * 60 + cm; mins += CLINIC.step) {
      const ms = zonedToUtc(CLINIC.timeZone, y, m, d, Math.floor(mins / 60), mins % 60);
      if (ms < earliest) continue;
      const lk = localKey(tz, ms);
      if (lk < min || lk > max) continue;
      if (!byDay.has(lk)) byDay.set(lk, []);
      byDay.get(lk).push(ms);
    }
  }
  // Hide times already requested from this browser (calendar or chat).
  // TODO(CRM): also remove times the CRM reports as taken, once it can return them.
  const taken = bookedSet();
  if (taken.size) byDay.forEach((list, k) => { const left = list.filter((ms) => !taken.has(ms)); if (left.length) byDay.set(k, left); else byDay.delete(k); });
  return { min, max, byDay };
}

/* Still free and far enough ahead? (Re-checked right before sending) */
export function isBookable(ms, tz) {
  const { byDay } = buildSlots(tz);
  return (byDay.get(localKey(tz, ms)) || []).includes(ms);
}

/* Time-zone list for a <select>: suggested first, then all zones by offset */
export function fillZoneSelect(sel, tz) {
  const now = Date.now();
  let zones = [];
  try { zones = Intl.supportedValuesOf('timeZone'); } catch { zones = ['UTC', 'Europe/London', 'Asia/Dubai', 'Asia/Riyadh', 'Asia/Karachi', 'America/New_York', 'America/Toronto', 'Australia/Sydney']; }
  zones = [...new Set([...zones, CLINIC.timeZone, tz].filter(validZone))];
  const optText = (z) => `${zoneName(z)} (${offsetLabel(offsetMin(z, now))})`;
  const opt = (z, label) => { const o = document.createElement('option'); o.value = z; o.textContent = label || optText(z); return o; };
  sel.textContent = '';
  const sug = document.createElement('optgroup'); sug.label = 'Suggested';
  sug.append(opt(tz, `Your time · ${optText(tz)}`));
  if (tz !== CLINIC.timeZone) sug.append(opt(CLINIC.timeZone, `Clinic time · ${optText(CLINIC.timeZone)}`));
  const all = document.createElement('optgroup'); all.label = 'All time zones';
  zones.map((z) => [offsetMin(z, now), z]).sort((a, b) => a[0] - b[0] || a[1].localeCompare(b[1]))
    .forEach(([, z]) => all.append(opt(z, `${optText(z)} · ${z}`)));
  sel.append(sug, all);
  sel.value = tz;
}

/* The appointment fields every booking path sends to the CRM */
export function slotPayload(ms, tz) {
  const p = partsIn(tz, ms);
  const c = partsIn(CLINIC.timeZone, ms);
  const off = offsetMin(tz, ms);
  return {
    date: keyOf(p.y, p.m, p.d),
    time: `${pad(p.h)}:${pad(p.mi)}`,
    timezone: tz,
    utcOffset: isoOffset(off),
    start: `${keyOf(p.y, p.m, p.d)}T${pad(p.h)}:${pad(p.mi)}:00${isoOffset(off)}`,
    startUtc: new Date(ms).toISOString(),
    durationMinutes: CLINIC.step,
    clinicDate: keyOf(c.y, c.m, c.d),
    clinicTime: `${pad(c.h)}:${pad(c.mi)}`,
    clinicTimezone: CLINIC.timeZone,
  };
}

/* "Sat 19 Dec at 11:30 am (Karachi time)" */
export const whenText = (ms, tz) => `${shortDay.format(keyDate(localKey(tz, ms)))} at ${timeFmt(tz).format(ms)} (${zoneName(tz)} time)`;

/* Requests made from this browser, so the calendar and chat never offer them twice */
const BOOKED_KEY = 'dh-booked-slots';
function bookedSet() {
  try { return new Set(JSON.parse(localStorage.getItem(BOOKED_KEY) || '[]').filter((ms) => ms > Date.now())); } catch { return new Set(); }
}
export function markBooked(ms) {
  try { const s = bookedSet(); s.add(ms); localStorage.setItem(BOOKED_KEY, JSON.stringify([...s])); } catch { /* private mode */ }
  document.dispatchEvent(new CustomEvent('booking:changed', { detail: { ms } }));
}
