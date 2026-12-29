/* Chat assistant, bottom right. Answers common questions from a small built-in
   list (no AI service, nothing leaves the page). When it doesn't know, it hands
   the visitor to the question form or WhatsApp.

   Answers stick to what the site already says. Anything medical ends with
   "see the dentist", and emergencies point to a phone or a hospital. */
import { CLINIC } from './clinic.js?v=20261218a';
import { sendToCrm } from './crm.js?v=20261218a';
import {
  detectZone, buildSlots, isBookable, fillZoneSelect, slotPayload, whenText, markBooked,
  zoneName, offsetLabel, offsetMin, timeFmt, shortDay, keyDate,
} from './slots.js?v=20261218a';

const reduced = () => document.documentElement.classList.contains('reduced') || matchMedia('(prefers-reduced-motion: reduce)').matches;

const A = {
  book: { label: 'Open the calendar', action: 'book' },
  chatBook: { label: 'Book a free consultation', action: 'chatbook' },
  ask: { label: 'Ask reception', action: 'ask' },
  wa: { label: 'WhatsApp', href: CLINIC.whatsappHref },
  call: { label: `Call ${CLINIC.phone}`, href: CLINIC.phoneHref },
  map: { label: 'Open in Maps', href: CLINIC.mapsHref },
  email: { label: 'Email the clinic', href: `mailto:${CLINIC.email}` },
  fb: { label: 'Facebook', href: CLINIC.facebook },
  tt: { label: 'TikTok', href: CLINIC.tiktokHref },
};

/* Each intent: words that point to it (English and common Roman Urdu), and a reply */
const KB = [
  { id: 'emergency', w: ['emergency', 'urgent', 'broken', 'broke', 'knocked', 'swelling', 'swollen', 'abscess', 'bleeding', 'accident', 'severe', 'unbearable', 'fever', 'jaw pain', 'face swollen', 'sooj', 'soojan', 'toot gaya', 'tuta'],
    a: `I'm sorry you're dealing with that. Please call or WhatsApp <b>${CLINIC.phone}</b> straight away so the clinic can see you as soon as possible. If the swelling is spreading to your eye or neck, you're struggling to breathe or swallow, or the bleeding won't stop, please go to the nearest hospital emergency department.`, acts: [A.call, A.wa] },
  { id: 'pain', w: ['toothache', 'tooth ache', 'pain', 'hurts', 'hurting', 'ache', 'dard', 'throbbing', 'sensitive', 'sensitivity', 'cold', 'hot', 'sweet'],
    a: 'Sorry to hear it hurts. Tooth pain usually means something needs a look, such as decay, a cracked filling, gum trouble or an irritated nerve. Until you\'re seen, rinse with warm salt water and take the painkiller you normally use, following the packet. Don\'t put aspirin on the gum. The dentist will find the cause at a check-up.', acts: [A.chatBook, A.call] },
  { id: 'hours', w: ['hours', 'timing', 'timings', 'open', 'opening', 'close', 'closing', 'closed', 'time', 'today', 'sunday', 'saturday', 'friday', 'monday', 'waqt', 'kab', 'khula', 'band'],
    a: `We're open <b>Monday to Saturday, 9am to 7pm</b>, and closed on Sunday. Visits are by appointment, so it's best to book first.`, acts: [A.chatBook, A.call] },
  { id: 'where', w: ['where', 'address', 'location', 'located', 'directions', 'map', 'mansehra', 'kashmir road', 'jan medicose', 'kahan', 'kidhar', 'reach', 'pata'],
    a: `We're at <b>${CLINIC.address}</b>. Tap below for directions in Google Maps.`, acts: [A.map, A.call] },
  { id: 'parking', w: ['parking', 'park', 'car', 'wheelchair', 'disabled', 'accessible', 'accessibility', 'restroom', 'toilet', 'washroom'],
    a: 'There\'s free parking on site and on the street, a restroom, and wheelchair-accessible seating. If you need any extra help getting in, let reception know when you book.', acts: [A.map, A.chatBook] },
  { id: 'contact', w: ['phone', 'number', 'contact', 'whatsapp', 'call', 'email', 'mail', 'reach you', 'talk', 'facebook', 'tiktok', 'instagram', 'social'],
    a: `You can call or WhatsApp <b>${CLINIC.phone}</b>, or email <b>${CLINIC.email}</b>. The clinic is also on Facebook and on TikTok as ${CLINIC.tiktok}.`, acts: [A.wa, A.call, A.email, A.fb, A.tt] },
  { id: 'book', w: ['book', 'booking', 'appointment', 'appoint', 'schedule', 'slot', 'visit', 'come in', 'see the doctor', 'see dentist', 'checkup', 'check up', 'check-up', 'consultation'],
    a: 'BOOK', acts: [] },
  { id: 'cost', w: ['cost', 'price', 'prices', 'pricing', 'fee', 'fees', 'charges', 'how much', 'expensive', 'cheap', 'rate', 'kitna', 'kitne', 'paise', 'rupees', 'rs', 'free'],
    a: `Pricing varies by case, so I'm afraid I can't give a figure here. Please call us on <b>${CLINIC.phone}</b>, or book a free consultation and the dentist will explain your options and costs before anything starts.`, acts: [A.chatBook, A.call] },
  { id: 'payment', w: ['insurance', 'panel', 'company', 'corporate', 'sehat', 'card', 'installment', 'instalment', 'payment', 'pay', 'cash', 'easypaisa', 'jazzcash'],
    a: `Please call the clinic on <b>${CLINIC.phone}</b> to discuss payment.`, acts: [A.call, A.wa] },
  { id: 'reviews', w: ['review', 'reviews', 'rating', 'ratings', 'good', 'best', 'trust', 'recommend', 'google'],
    a: `The clinic is rated <b>${CLINIC.rating} out of 5 on Google</b> from ${CLINIC.reviews} reviews. You can read them on the Google listing.`, acts: [A.map, A.chatBook] },
  { id: 'services', w: ['services', 'treatments', 'treatment', 'what do you do', 'offer', 'provide', 'kaam'],
    a: `The clinic offers ${CLINIC.treatments.slice(0, -1).join(', ').toLowerCase()} and ${CLINIC.treatments.at(-1).toLowerCase()}. Ask me about any of them, or book a free consultation.`, acts: [A.chatBook] },
  { id: 'dentist', w: ['doctor', 'dentist', 'dr', 'subhan', 'who', 'qualified', 'experience', 'qualification'],
    a: `You'll be seen by <b>${CLINIC.dentist}</b>, a general dentist (BDS Peshawar, RDS Pakistan). His aim is gentle, expert care, so every visit feels comfortable.`, acts: [A.chatBook] },
  { id: 'rct', w: ['root canal', 'rct', 'nerve', 'root'],
    a: 'Root canal treatment cleans out an infected or inflamed nerve inside the tooth and seals it, so the tooth can be kept instead of removed. It\'s done under local anaesthetic, and many teeth need a crown afterwards. An examination and an x-ray show whether you need one.', acts: [A.chatBook] },
  { id: 'filling', w: ['filling', 'fillings', 'laser', 'cavity', 'cavities', 'decay', 'hole', 'keera', 'kira'],
    a: 'The clinic offers laser fillings. The decay is removed and the tooth is rebuilt with tooth-coloured material. Small cavities are quick to fix, so it\'s worth coming in early.', acts: [A.chatBook] },
  { id: 'scaling', w: ['scaling', 'cleaning', 'clean', 'polish', 'polishing', 'tartar', 'plaque', 'stains', 'stain', 'yellow', 'safai'],
    a: 'Scaling and polishing removes the hard tartar and stains that brushing can\'t shift, which helps keep gums healthy. Most people need it every 6 to 12 months. The dentist will suggest how often for you.', acts: [A.chatBook] },
  { id: 'gums', w: ['gum', 'gums', 'bleed', 'bleeds', 'bleeding gums', 'bad breath', 'smell', 'breath', 'loose'],
    a: 'Bleeding gums or bad breath are often early gum disease, which usually improves with a professional clean and good brushing. Loose teeth need checking soon. Book a check-up so the dentist can take a proper look.', acts: [A.chatBook] },
  { id: 'braces', w: ['braces', 'brace', 'crooked', 'straighten', 'aligners', 'aligner', 'orthodontic', 'orthodontics', 'gap', 'gaps', 'teeth straight'],
    a: 'The clinic offers orthodontic treatment (braces). Braces gently move teeth into line over months. Whether they suit you, and for how long, is decided at a consultation. Adults can have braces too.', acts: [A.chatBook] },
  { id: 'implant', w: ['implant', 'implants', 'missing', 'crown', 'crowns', 'bridge', 'bridges', 'cap', 'replace'],
    a: 'A missing or badly damaged tooth can be restored with a crown or a bridge, or replaced with an implant. The clinic offers all three. Which one suits you depends on the tooth and the gum and bone around it, and the dentist explains the options after an examination.', acts: [A.chatBook] },
  { id: 'dentures', w: ['denture', 'dentures', 'false teeth', 'full set', 'complete set', 'nakli daant', 'battisi'],
    a: 'The clinic makes dentures, including complete sets. The dentist checks your mouth, takes impressions and fits the denture over a few visits so it sits comfortably.', acts: [A.chatBook] },
  { id: 'wisdom', w: ['wisdom', 'extraction', 'extractions', 'extract', 'remove tooth', 'pull', 'nikalna', 'nikalwana'],
    a: 'The clinic does extractions, including wisdom teeth. A tooth is only removed when it\'s badly damaged, infected or stuck, and the dentist checks with an examination and usually an x-ray first.', acts: [A.chatBook] },
  { id: 'whitening', w: ['whitening', 'whiten', 'white', 'bleach', 'bright'],
    a: `I'm sorry, I don't have details on whitening. A scale and polish often removes surface stains. For whitening itself, please ask reception on <b>${CLINIC.phone}</b>.`, acts: [A.ask, A.wa] },
  { id: 'nervous', w: ['scared', 'nervous', 'afraid', 'fear', 'anxious', 'anxiety', 'darr', 'phobia', 'painless', 'does it hurt'],
    a: 'That\'s completely normal, and you\'re not alone. Tell the clinic when you book. The dentist explains each step before it happens, goes gently, and agrees a signal for when you want to pause.', acts: [A.chatBook] },
  { id: 'kids', w: ['child', 'children', 'kid', 'kids', 'baby', 'son', 'daughter', 'bacha', 'bachay', 'bachon'],
    a: `I'm sorry, I don't have details on children's care. Please ask reception on <b>${CLINIC.phone}</b> about your child's age and needs.`, acts: [A.ask, A.wa] },
  { id: 'care', w: ['brush', 'brushing', 'floss', 'toothpaste', 'mouthwash', 'how often', 'care', 'hygiene', 'prevent'],
    a: 'Brush twice a day for two minutes with a fluoride toothpaste, clean between your teeth daily, cut down on sugary snacks and drinks, and have regular check-ups. Spit after brushing rather than rinsing, so the fluoride keeps working.', acts: [A.chatBook] },
  { id: 'first', w: ['first visit', 'first time', 'new patient', 'what happens', 'bring'],
    a: 'At a first visit you talk about what bothers you, the dentist checks your teeth, gums and bite (with x-rays if needed), and then explains the options and costs. Nothing is decided on the day unless you want it to be.', acts: [A.chatBook] },
  { id: 'hello', w: ['hi', 'hello', 'hey', 'salam', 'assalam', 'aoa', 'good morning', 'good evening'],
    a: 'Hello, and assalam o alaikum! I can book an appointment for you, or tell you about timings, the location, treatments and costs.', acts: [A.chatBook] },
  { id: 'thanks', w: ['thanks', 'thank you', 'shukriya', 'ok', 'okay', 'great', 'jazakallah'],
    a: 'You\'re very welcome. If anything else comes up, I\'m here.', acts: [A.chatBook] },
];

const QUICK = [['Book an appointment', 'I want to book an appointment'], ['Timings', 'What are your timings?'], ['Parking', 'Is there parking?'], ['Location', 'Where are you?'], ['Costs', 'How much does treatment cost?'], ['Toothache', 'I have toothache'], ['Treatments', 'What treatments do you offer?']];

function match(text) {
  const t = ` ${text.toLowerCase().replace(/[^a-z0-9\s'-]/g, ' ').replace(/\s+/g, ' ')} `;
  let best = null, score = 0;
  KB.forEach((it, i) => {
    let s = 0;
    it.w.forEach((w) => { if (t.includes(` ${w} `) || (w.length > 4 && t.includes(w))) s += w.includes(' ') ? 2 : 1; });
    if (it.id === 'emergency' && s) s += 1.5;     // safety first
    if ((it.id === 'hello' || it.id === 'thanks') && t.trim().split(' ').length > 3) s -= 0.5; // only for short greetings
    if (s > score || (s === score && s > 0 && i < KB.indexOf(best))) { best = it; score = s; }
  });
  return score > 0 ? best : null;
}

function build() {
  const root = document.createElement('div');
  root.className = 'chatbot';
  root.innerHTML = `
    <button class="cb-fab" type="button" aria-expanded="false" aria-controls="cb-panel" aria-label="Questions? Chat with us">
      <svg class="cb-ico-chat" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H11l-4.6 3.8a.5.5 0 0 1-.8-.4V16h0A2.5 2.5 0 0 1 4 13.5z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><circle cx="8.5" cy="9.5" r="1.1" fill="currentColor"/><circle cx="12" cy="9.5" r="1.1" fill="currentColor"/><circle cx="15.5" cy="9.5" r="1.1" fill="currentColor"/></svg>
      <svg class="cb-ico-close" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
      <span class="cb-fab-tip" aria-hidden="true">Questions?</span>
    </button>
    <section class="cb-panel" id="cb-panel" role="dialog" aria-modal="false" aria-labelledby="cb-title" hidden>
      <header class="cb-head">
        <span class="cb-avatar" aria-hidden="true">DH</span>
        <div><p class="cb-title" id="cb-title">The Dental Hub</p><p class="cb-sub">Quick answers. Not medical advice.</p></div>
        <button class="cb-close" type="button" aria-label="Close chat"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></button>
      </header>
      <div class="cb-log" role="log" aria-live="polite" aria-relevant="additions" tabindex="0" data-lenis-prevent></div>
      <div class="cb-quick" role="group" aria-label="Suggested questions"></div>
      <form class="cb-input">
        <label class="visually-hidden" for="cb-text">Type your question</label>
        <input id="cb-text" type="text" autocomplete="off" maxlength="300" placeholder="Ask about timings, costs, treatments…">
        <button type="submit" aria-label="Send"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
      </form>
    </section>`;
  document.body.append(root);
  return root;
}

function init() {
  const root = build();
  const fab = root.querySelector('.cb-fab');
  const panel = root.querySelector('.cb-panel');
  const log = root.querySelector('.cb-log');
  const quick = root.querySelector('.cb-quick');
  const form = root.querySelector('.cb-input');
  const input = form.querySelector('input');
  let started = false, lastQ = '';

  const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const scrollEnd = () => { log.scrollTop = log.scrollHeight; };

  function bubble(who, html, acts = []) {
    const m = document.createElement('div');
    m.className = `cb-msg cb-${who}`;
    m.innerHTML = `<p>${html}</p>`;
    if (acts.length) {
      const row = document.createElement('div'); row.className = `cb-acts${acts.length > 4 && acts.every((a) => a.fn) ? ' cb-grid' : ''}`;
      acts.forEach((a) => {
        const el = a.href ? Object.assign(document.createElement('a'), { href: a.href, target: a.href.startsWith('http') ? '_blank' : '', rel: 'noopener' }) : Object.assign(document.createElement('button'), { type: 'button' });
        el.className = 'cb-act'; el.textContent = a.label;
        if (a.action) el.addEventListener('click', () => act(a.action));
        if (a.fn) el.addEventListener('click', () => { spend(m); bubble('me', esc(a.label)); a.fn(); });
        row.append(el);
      });
      m.append(row);
    }
    log.append(m); scrollEnd();
    return m;
  }

  // Choices from an earlier message stop working once one is used
  function spend(m) { m.classList.add('is-spent'); m.querySelectorAll('button, select').forEach((b) => (b.disabled = true)); }
  function spendAll() { log.querySelectorAll('.cb-msg:not(.is-spent) .cb-acts').forEach((r) => spend(r.closest('.cb-msg'))); }

  function reply(html, acts, after) {
    spendAll();
    quick.hidden = !!flow;
    const done = () => { const m = bubble('bot', html, acts); if (after) after(m); };
    if (reduced()) { done(); return; }
    const typing = bubble('bot', '<span class="cb-dots" aria-label="Typing"><i></i><i></i><i></i></span>');
    typing.classList.add('cb-typing');
    setTimeout(() => { typing.remove(); done(); }, 420 + Math.min(600, html.length * 2));
  }

  /* ---------- booking inside the chat: name → phone → time zone → day → time → confirm ----------
     Uses the same slots as the wall calendar (slots.js) and the same CRM door (crm.js). */
  let flow = null;
  const CANCEL = { label: 'Cancel', fn: () => cancelFlow() };
  const first = () => flow.name.split(' ')[0];

  // Live site: bookings go through the GoHighLevel calendar on the page, which shows real free times.
  function startBooking() {
    flow = null;
    reply(`You can book a free 30-minute consultation on the calendar below. It shows the real free times and confirms straight away. Prefer to talk? Call or WhatsApp <b>${CLINIC.phone}</b>.`, [A.book, { label: 'Open calendar in a new tab', href: CLINIC.bookingHref }, A.wa]);
  }
  function cancelFlow() { flow = null; reply('No problem, I\'ve cancelled that. Anything else I can help with?', [A.chatBook]); }

  function askZone() {
    flow.step = 'tz';
    const tz = flow.tz;
    const acts = [{ label: `Yes, ${zoneName(tz)} time`, fn: () => askDay() }];
    if (tz !== CLINIC.timeZone) acts.push({ label: 'Use clinic time (Pakistan)', fn: () => { flow.tz = CLINIC.timeZone; askDay(); } });
    acts.push({ label: 'Another time zone', fn: pickZone }, CANCEL);
    reply(`Thanks. I'll show times in <b>${zoneName(tz)} time</b> (${offsetLabel(offsetMin(tz, Date.now()))}). Is that right?`, acts);
  }
  function pickZone() {
    reply('Pick your time zone:', [], (m) => {
      const row = document.createElement('div'); row.className = 'cb-zone';
      const sel = document.createElement('select'); sel.setAttribute('aria-label', 'Time zone');
      fillZoneSelect(sel, flow.tz);
      const ok = Object.assign(document.createElement('button'), { type: 'button', className: 'cb-act', textContent: 'Use this' });
      ok.addEventListener('click', () => { flow.tz = sel.value; spend(m); bubble('me', esc(`${zoneName(sel.value)} time`)); askDay(); });
      row.append(sel, ok); m.append(row); scrollEnd(); sel.focus();
    });
  }

  function askDay(page = 0) {
    flow.step = 'day';
    const days = [...buildSlots(flow.tz).byDay.keys()].sort();
    if (!days.length) { flow = null; reply(`There are no free times online in the next ${CLINIC.daysAhead} days. Please call ${CLINIC.phone} and reception will find you one.`, [A.call, A.wa]); return; }
    const shown = days.slice(page * 6, page * 6 + 6);
    const acts = shown.map((k) => ({ label: shortDay.format(keyDate(k)), fn: () => askTime(k) }));
    if (days.length > (page + 1) * 6) acts.push({ label: 'Later dates', fn: () => askDay(page + 1) });
    if (page > 0) acts.push({ label: 'Earlier dates', fn: () => askDay(page - 1) });
    acts.push(CANCEL);
    reply(page ? 'Here are later days:' : 'Which day suits you? These have free times:', acts);
  }

  function askTime(k) {
    flow.step = 'time'; flow.day = k;
    const list = buildSlots(flow.tz).byDay.get(k) || [];
    if (!list.length) { reply('That day has just filled up. Let\'s pick another.'); askDay(); return; }
    const fmt = timeFmt(flow.tz);
    const acts = list.map((ms) => ({ label: fmt.format(ms), fn: () => confirmSlot(ms) }));
    reply(`Free times on <b>${shortDay.format(keyDate(k))}</b>:`, acts, (m) => {
      const more = document.createElement('div'); more.className = 'cb-acts';
      [{ label: 'Another day', fn: () => askDay() }, CANCEL].forEach((a) => {
        const b = Object.assign(document.createElement('button'), { type: 'button', className: 'cb-act', textContent: a.label });
        b.addEventListener('click', () => { spend(m); bubble('me', esc(a.label)); a.fn(); });
        more.append(b);
      });
      m.append(more); scrollEnd();
    });
  }

  function confirmSlot(ms) {
    flow.step = 'confirm'; flow.ms = ms;
    const clinicNote = offsetMin(flow.tz, ms) !== offsetMin(CLINIC.timeZone, ms) ? ` That's ${timeFmt(CLINIC.timeZone).format(ms)} clinic time.` : '';
    reply(`Here's your request:<br><b>${esc(whenText(ms, flow.tz))}</b><br>${esc(flow.name)} · ${esc(flow.phone)}.${clinicNote}<br><small>By confirming, you agree the clinic can contact you about this booking.</small>`,
      [{ label: 'Confirm booking', fn: submitBooking }, { label: 'Change time', fn: () => askTime(flow.day) }, CANCEL]);
  }

  async function submitBooking() {
    const { ms, tz } = flow;
    if (!isBookable(ms, tz)) { reply('Sorry, that time has just gone. Here are the times still free.'); askTime(flow.day); return; }
    try {
      const r = await sendToCrm('appointment', { name: flow.name, phone: flow.phone, email: '', ...slotPayload(ms, tz), consent: true, source: 'chat' });
      markBooked(ms);
      const name = first();
      flow = null;
      reply(`Done, ${esc(name)}. You've asked for <b>${esc(whenText(ms, tz))}</b>. The clinic will confirm by call or WhatsApp.${r.demo ? ' <small>(This preview is a demo, so nothing was sent.)</small>' : ''}`, [A.map]);
    } catch {
      reply(`That didn't go through. Please call ${CLINIC.phone} or WhatsApp ${CLINIC.whatsapp}.`, [A.call, A.wa]);
    }
  }

  // Typed text while a booking is under way
  function flowInput(q) {
    if (/^(cancel|stop|exit|quit|nevermind|never mind)\b/i.test(q)) { cancelFlow(); return; }
    if (flow.step === 'name') {
      if (q.replace(/[^\p{L}]/gu, '').length < 2) { reply('Could you type your name?'); return; }
      flow.name = q.slice(0, 80); flow.step = 'phone';
      reply(`Thanks, ${esc(first())}. What phone or WhatsApp number should the clinic use to confirm?`);
      return;
    }
    if (flow.step === 'phone') {
      if (!/^[0-9 ()+.\-]{7,}$/.test(q) || q.replace(/\D/g, '').length < 7) { reply('That number doesn\'t look right. Please type it in digits, like 0300 1234567.'); return; }
      flow.phone = q.slice(0, 30);
      askZone();
      return;
    }
    // Choice steps: accept a typed label that matches one of the buttons on screen
    const live = [...log.querySelectorAll('.cb-msg:not(.is-spent) .cb-acts button:not(:disabled)')];
    const t = q.toLowerCase();
    const hit = live.find((b) => b.textContent.toLowerCase() === t) || live.find((b) => b.textContent.toLowerCase().includes(t) && t.length > 1);
    if (hit) { log.lastElementChild?.remove(); hit.click(); return; }
    if (flow.step === 'confirm' && /^(yes|y|ok|okay|confirm|sure|haan|han|ji)\b/i.test(q)) { submitBooking(); return; }
    reply('Tap one of the options above, or type <b>cancel</b> to stop booking.');
  }

  function answer(q) {
    if (flow) { flowInput(q); return; }
    lastQ = q;
    const hit = match(q);
    if (hit && hit.a === 'BOOK') startBooking();
    else if (hit) reply(hit.a, hit.acts);
    else reply(`I'm sorry, I'm not sure about that one. Reception can answer it properly on <b>${CLINIC.phone}</b>, or you can send it on our question page and they'll call you back.`, [A.ask, A.wa, A.call]);
  }

  function act(kind) {
    if (kind === 'chatbook') { bubble('me', 'Book a free consultation'); startBooking(); return; }
    // The refined site keeps questions on their own page
    if (kind === 'ask' && !document.querySelector('[data-book-form]')) { location.href = '/ask'; return; }
    flow = null;
    close(false);
    const target = document.getElementById('book');
    if (!target) { location.href = '/#book'; return; }
    const go = (el) => {
      if (window.__lenis?.scrollTo) window.__lenis.scrollTo(target, { offset: -20 }); else target.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' });
      setTimeout(() => el?.focus({ preventScroll: true }), reduced() ? 50 : 900);
    };
    if (kind === 'book') go(document.querySelector('[data-wallcal] [data-cal-body] [tabindex="0"]') || document.querySelector('[data-wallcal]'));
    else {
      const ask = document.querySelector('[data-book-form]');
      const msg = ask?.querySelector('textarea[name="message"]');
      if (msg && lastQ && !msg.value) msg.value = lastQ;
      if (ask) ask.dataset.source = 'chat';
      go(ask?.querySelector('input[name="name"]') || ask);
    }
  }

  function open() {
    panel.hidden = false;
    root.classList.add('is-open');
    fab.setAttribute('aria-expanded', 'true');
    fab.setAttribute('aria-label', 'Close chat');
    if (!started) {
      started = true;
      bubble('bot', 'Assalam o alaikum! I can book an appointment for you, or answer quick questions about timings, location, treatments and costs. For anything about your own teeth, Dr Subhan is the person to ask.');
      QUICK.forEach(([label, q]) => {
        const b = Object.assign(document.createElement('button'), { type: 'button', className: 'cb-chip', textContent: label });
        b.addEventListener('click', () => { bubble('me', esc(q)); answer(q); });
        quick.append(b);
      });
    }
    // On touch screens the keyboard stays down until the visitor taps the box
    requestAnimationFrame(() => (matchMedia('(pointer: coarse)').matches ? root.querySelector('.cb-close') : input).focus({ preventScroll: true }));
  }
  function close(refocus = true) {
    panel.hidden = true;
    root.classList.remove('is-open');
    fab.setAttribute('aria-expanded', 'false');
    fab.setAttribute('aria-label', 'Questions? Chat with us');
    if (refocus) fab.focus();
  }

  fab.addEventListener('click', () => (panel.hidden ? open() : close()));
  root.querySelector('.cb-close').addEventListener('click', () => close());
  root.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panel.hidden) { e.stopPropagation(); close(); } });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = input.value.trim();
    if (!q) return;
    input.value = '';
    bubble('me', esc(q));
    answer(q);
  });

  // Keep clear of the mobile booking bar when it slides up
  const bar = document.querySelector('[data-mobile-book]');
  if (bar) {
    const sync = () => root.classList.toggle('above-bar', bar.classList.contains('on') && getComputedStyle(bar).display !== 'none');
    new MutationObserver(sync).observe(bar, { attributes: true, attributeFilter: ['class'] });
    addEventListener('resize', sync); sync();
  }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
