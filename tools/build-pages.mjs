/* Writes /treatments/*, /ask and /404 from tools/treatments.mjs, and the security rules in vercel.json.
   Run from the project folder:  node tools/build-pages.mjs
   At launch: put the live address in SITE (https://… with no slash at the end), set LIVE to true, and run it again.
   That also switches index.html over and writes sitemap.xml and robots.txt. */
import fs from 'fs';
import { createHash } from 'crypto';
import { LIST } from './treatments.mjs';
import { SCENES } from './scenes.mjs';
const SITE = '', LIVE = false, V = '20261229e';

// the treatments menu: written here once, for the pages below and for index.html (between its two markers)
const menu = (cls, attrs = '', here = '') => `<div class="tm-box" data-tm><button type="button" class="tm-btn${cls}" aria-expanded="false" aria-controls="tm"${attrs}>Treatments<i class="tm-chev" aria-hidden="true"></i></button>
        <div class="tm" id="tm">
          <ul>${LIST.map((x) => `<li><a href="/treatments/${x.slug}"${x.slug === here ? ' aria-current="page"' : ''}><img src="/assets/images/menu/${x.slug}-1.webp" alt="" width="144" height="144" loading="lazy" decoding="async"><span><b>${x.en.name}</b><span>${x.en.short}</span></span></a></li>`).join('')}</ul>
          <div class="tm-foot"><p>Not sure what you need? The first consultation is free.</p><a href="/#book">Book a visit</a></div>
        </div></div>`;
const sheet = () => `<dialog class="sheet" data-sheet-treatments aria-labelledby="sheet-tx-title">
    <div class="sheet-in" data-lenis-prevent>
      <div class="sheet-grab" aria-hidden="true"></div>
      <div class="sheet-head"><h2 id="sheet-tx-title">Treatments</h2><button type="button" class="sheet-x" data-sheet-close aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>
      <ul class="sheet-list sheet-tx">${LIST.map((x) => `<li><a href="/treatments/${x.slug}"><img src="/assets/images/menu/${x.slug}-1.webp" alt="" width="144" height="144" loading="lazy" decoding="async"><span><b>${x.en.name}</b><small>${x.en.short}</small></span><svg class="chev" viewBox="0 0 10 16" aria-hidden="true"><path d="M2 2l6 6-6 6"/></svg></a></li>`).join('')}</ul>
      <a class="sheet-book" href="#book">Book a free consultation</a>
    </div>
  </dialog>`;
const logo = /<svg class="wm-smile".*?<\/svg>/s.exec(fs.readFileSync('index.html', 'utf8'))[0];
/* Phones: the bottom bar, the More sheet and the chat are the home page's own, with their links pointing back to it.
   The chat's styles are picked out of the home page's stylesheets so both stay the same. */
const home = fs.readFileSync('index.html', 'utf8').replace(/\r\n/g, '\n');
const pick = (re) => re.exec(home)[0].replace(/href="#top"/g, 'href="/"').replace(/href="#/g, 'href="/#').replace(/src="assets/g, 'src="/assets');
const app = (on) => `${pick(/<nav class="tabs".*?<\/nav>/s).replace('data-tabs', `data-tabs data-on="${on}"`).replace('class="on"', '')}
  ${sheet().replace('href="#book"', 'href="/#book"')}
  ${pick(/<dialog class="sheet" data-sheet aria.*?<\/dialog>/s)}`;
const callIcon = /<a class="nav-wa nav-call".*?<\/a>/s.exec(home)[0].replace('nav-wa nav-call', 'top-call');
{ const core = fs.readFileSync('css/site/core.css', 'utf8').replace(/\r\n/g, '\n'), green = fs.readFileSync('css/site/green.css', 'utf8').replace(/\r\n/g, '\n');
  const base = [...core.matchAll(/^\.(?:chatbot|cb-)[^{}]*\{[^{}]*\}/gm)].map((m) => m[0]), dots = /@keyframes cbDot[\s\S]*?\}\s*\}/.exec(core)?.[0] || '';
  const ink = [...green.matchAll(/^\.v-green (\.(?:chatbot|cb-)[^{}]*\{[^{}]*\})/gm)].map((m) => m[1]);
  fs.writeFileSync('css/site/chat.css', `/* Written by tools/build-pages.mjs from core.css and green.css: edit those, not this */\n${[...base, dots, ...ink].join('\n')}\n`); }
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const PHONE = '<bdi dir="ltr">0348 9737489</bdi>', TEL = 'tel:+923489737489', MAP = 'https://www.google.com/maps?cid=15560541739093203290';
const wa = (t) => 'https://wa.me/923489737489?text=' + encodeURIComponent(t);
const T = {
  en: { dir: 'ltr', base: '', site: 'The Dental Hub', by: 'by Dr Abdul Subhan', all: 'All treatments', wa: 'WhatsApp', call: 'Call', book: 'Book a free consultation', bookShort: 'Book', skip: 'Skip to content',
    signs: 'When you may need it', steps: 'What happens', after: 'Afterwards', faq: 'Common questions', more: 'Other treatments', from: 'Starting price', fromNote: 'The dentist confirms your exact cost before anything starts.',
    ask: (n) => `Hello, I would like to ask about ${n.toLowerCase()} at The Dental Hub.`, h1: (n) => `${n} <b>in Mansehra</b>`, title: (n) => `${n} in Mansehra · The Dental Hub`,
    note: 'This page is general information. Only an examination can tell which treatment you need.', endH: 'Not sure what you need? <b>Just ask.</b>', endP: 'The first consultation is free, and you hear the cost before anything starts.',
    hours: 'Monday to Saturday, 9am to 7pm', addr: 'Jan Medicose, Kashmir Road, Mansehra', dirs: 'Get directions', home: 'Home',
    hubH: 'Treatments <b>in Mansehra</b>', hubP: 'What each treatment is for, what happens, and how to look after your teeth afterwards.', hubT: 'Dental treatments in Mansehra · The Dental Hub' },
};
const money = (n) => `Rs ${n.toLocaleString('en-PK')}`;

function shell(l, path, { title, desc, body, ld = [], end = true, cls = '', foot = '' }) {
  const t = T[l], here = t.base + path;
  const links = SITE ? `\n  <link rel="canonical" href="${SITE}${here}">` : '';
  return `<!DOCTYPE html>
<html lang="${l}" dir="${t.dir}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(desc)}">
  <meta name="robots" content="${LIVE ? 'index, follow' : 'noindex, nofollow'}">${links}
  <meta property="og:type" content="website">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(desc)}">
  <meta property="og:image" content="${SITE}/assets/images/og.jpg">
  <meta name="theme-color" content="#E3E8DE">
  <link rel="icon" href="/assets/icons/icon.svg" type="image/svg+xml">
${['instrument-serif-latin', 'jost-latin-wght-normal', 'great-vibes-latin'].map((f) => `  <link rel="preload" href="/assets/fonts/${f}.woff2" as="font" type="font/woff2" crossorigin>`).join('\n')}
  ${path === '/ask' ? '<link rel="preconnect" href="https://links.growthgenie.pro">\n  ' : ''}<link rel="stylesheet" href="/css/site/pages.css?v=${V}">
  <link rel="stylesheet" href="/css/site/menu.css?v=1">
  <link rel="stylesheet" href="/css/site/chat.css?v=${V}" media="(max-width: 820px)">
  <link rel="stylesheet" href="/css/site/app.css?v=${V}" media="(max-width: 820px)">
  <link rel="stylesheet" href="/css/site/type.css?v=2">
${ld.map((x) => `  <script type="application/ld+json">${JSON.stringify(x).replace(/</g, '\\u003c')}</script>`).join('\n')}
</head>
<body${cls ? ` class="${cls}"` : ''}>
  <!-- Built by tools/build-pages.mjs: edit the words in tools/treatments.mjs, not here -->
  <a class="skip" href="#main">${t.skip}</a>
  <header class="top" data-header>
    <a class="id" href="/">${logo.replace('<svg', '<svg aria-hidden="true"')}<span><b>${t.site}</b><em>${t.by}</em></span></a>
    <nav aria-label="${t.home}">
      ${menu('', '', path.split('/').pop())}
      <a class="btn small wide" href="/#book">Book a visit</a>
      ${callIcon}
    </nav>
  </header>
  <main id="main">
${body}
${end ? `    <section class="end">
      <h2>${t.endH}</h2>
      <p>${t.endP}</p>
      <div class="acts"><a class="btn light" href="${wa('Hello, I have a question for The Dental Hub.')}" target="_blank" rel="noopener">${t.wa}</a><a class="btn ghost" href="${TEL}">${t.call} ${PHONE}</a></div>
      <p class="where">${t.hours}<br><a href="${MAP}" target="_blank" rel="noopener">${t.addr}</a></p>
    </section>` : ''}
  </main>
  ${end ? `<footer><p>${t.note}</p></footer>` : ''}
  ${app(path.startsWith('/treatments') ? 'treatments' : 'more')}${foot}
  <script src="/js/site/menu.js?v=1" defer></script>
  <script type="module" src="/js/site/app.js?v=${V}"></script>
</body>
</html>
`;
}
const pic = (x, l, eager) => `<figure><img src="/assets/images/${x.img}.webp" alt="${esc(x[l].alt)}" width="${x.w}" height="${x.h}"${eager ? ' fetchpriority="high"' : ' loading="lazy"'} decoding="async"><figcaption>${x[l].cap}</figcaption></figure>`;
const list = (l, items) => `<ul class="list">${items.map((x) => `<li><a href="${T[l].base}/treatments/${x.slug}"><b>${x[l].name}</b><span>${x[l].short}</span>${x.price ? `<small>${T[l].from}: ${money(x.price, l)}</small>` : ''}<i aria-hidden="true"></i></a></li>`).join('')}</ul>`;
const crumbs = (l, items) => SITE ? [{ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map(([name, p], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE + p })) }] : [];

/* Every treatment page: one picture stays on screen and is treated as the visitor scrolls.
   The stories are in tools/scenes.mjs, the films in tools/render. */
function treatment(x) {
  const l = 'en', t = T.en, c = x.en, s = SCENES[x.slug], call = (p) => p.replace('CALL', `<a href="${TEL}">call ${PHONE}</a>`).replace(/([.] )<a([^>]*)>call/, '$1<a$2>Call');
  const beat = ([k, h, p, cap], i) => `<div class="rc-beat" data-beat="${k}" data-caps="${esc(JSON.stringify(Array.isArray(cap) ? cap : [[0, cap]]))}"><div class="rc-say"><h${i ? 3 : 2}>${h}</h${i ? 3 : 2}>${p ? `<p>${p}</p>` : `<ul>${c.signs.map((q) => `<li>${q}</li>`).join('')}</ul>`}</div></div>`;
  const film = `<div class="rc-film" data-film="${esc(JSON.stringify(s.film))}"><img src="${s.film.base}first.webp" alt="" width="800" height="800" fetchpriority="high">${s.tags.map(([k, w, at]) => `<span class="rc-tag" data-on="${k}" style="${at}">${w}</span>`).join('')}<button type="button" class="rc-again"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 4v6h6"/><path d="M4.5 10a8 8 0 1 1-.4 5"/></svg>Play again</button></div>`;
  return shell(l, `/treatments/${x.slug}`, { title: t.title(c.name), desc: c.lead, cls: 'scene',
    foot: `\n  <script>document.documentElement.classList.add('js');</script>\n  <script type="module" src="/js/site/film.js?v=${V}"></script>`,
    ld: [{ '@context': 'https://schema.org', '@type': 'FAQPage', inLanguage: l, mainEntity: c.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }, ...crumbs(l, [[t.home, '/'], [t.all, '/treatments/'], [c.name, `/treatments/${x.slug}`]])],
    body: `    <section class="rc film" data-scene>
      <div class="rc-stage" role="img" aria-label="Illustration of ${s.label}">
        ${film}
        <p class="rc-cap" aria-hidden="true"></p>
      </div>
      <div class="rc-text">
        <div class="rc-hero">
          <h1>${t.h1(c.name)}</h1>
          <p class="lead">${s.lead}</p>
          ${x.price ? `<p class="price"><span>${t.from}</span><b>${money(x.price, l)}</b><small>${t.fromNote}</small></p>` : ''}<div class="acts"><a class="btn light" href="/#book">${t.book}</a><a class="btn ghost" href="${wa(t.ask(c.name))}" target="_blank" rel="noopener">${t.wa}</a></div>
        </div>
        ${s.beats.map(beat).join('\n        ')}
      </div>
    </section>
    <section class="rc-after">
      <h2>${s.end[0]}</h2>
      <ol>${s.end[1].map(([h, p]) => `<li><h3>${h}</h3><p>${call(p)}</p></li>`).join('')}</ol>
    </section>
    <section class="rc-faq"><div><h2>${t.faq}</h2>${s.photo ? pic(x, l) : ''}</div><div>${c.faq.map(([q, a], i) => `<details${i ? '' : ' open'}><summary>${q}</summary><p>${a}</p></details>`).join('')}</div></section>
    <section class="more"><h2>${t.more}</h2>${list(l, LIST.filter((y) => y !== x))}</section>` });
}
const hub = (l) => shell(l, '/treatments/', { title: T[l].hubT, desc: T[l].hubP, body: `    <section class="plain"><h1>${T[l].hubH}</h1><p class="lead">${T[l].hubP}</p></section>
    <section class="more first">${list(l, LIST)}</section>` });


/* The question form is the GoHighLevel "Website Enquiry" form (starts workflow 01 New website enquiry) */
const ask = () => shell('en', '/ask', { title: 'Ask a question · The Dental Hub, Mansehra', desc: 'Send a question to reception at The Dental Hub in Mansehra. They call or message you back.', end: false, body: `    <section class="ask">
      <div class="ask-say">
        <h1>Ask us <b>anything.</b></h1>
        <p class="lead">Write your question and reception calls or messages you back.</p>
        <ul class="ask-ways">
          <li><a href="https://wa.me/923489737489" target="_blank" rel="noopener"><span>Quicker on your phone</span><b>WhatsApp us</b></a></li>
          <li><a href="${TEL}"><span>Monday to Saturday, 9am to 7pm</span><b>0348 9737489</b></a></li>
          <li><a href="/#book"><span>Ready for a visit?</span><b>Book a free consultation</b></a></li>
        </ul>
      </div>
      <div class="ask-card">
        <div class="wait" data-wait><p><b>Opening the form…</b>You can also <a href="https://wa.me/923489737489" target="_blank" rel="noopener">WhatsApp us</a> or call <a href="tel:+923489737489">0348 9737489</a>.</p></div>
        <iframe src="https://links.growthgenie.pro/widget/form/kuHXcUD8r2BvTCRtM3oG" title="Ask The Dental Hub a question" id="inline-kuHXcUD8r2BvTCRtM3oG" data-layout="{'id':'INLINE'}" data-trigger-type="alwaysShow" data-activation-type="alwaysActivated" data-deactivation-type="neverDeactivate" data-form-name="Website Enquiry" data-height="620" data-layout-iframe-id="inline-kuHXcUD8r2BvTCRtM3oG" data-form-id="kuHXcUD8r2BvTCRtM3oG"></iframe>
      </div>
      <script src="https://links.growthgenie.pro/js/form_embed.js" async></script>
      <script src="/js/site/frame.js?v=2" defer></script>
    </section>` });

/* Not found: Vercel shows /404.html, with a real 404 status, for any address that does not exist */
const lost = () => { let n = 0; const smile = logo.replace(/<svg[^>]*>/, '<svg viewBox="85 60 230 190" aria-hidden="true">').replace(/<g transform="([^"]*)">(<rect[^>]*>)<\/g>/g, (all, at, r) => (++n === 5 ? '' : all))
  .replace('</svg>', '<g transform="translate(226 222) rotate(72)"><g class="out"><rect x="-12" y="-18" width="24" height="36" rx="7.7"/></g></g></svg>');
  return shell('en', '/404', { title: 'Page not found · The Dental Hub', desc: 'This page does not exist.', end: false, body: `    <section class="lost">
      ${smile}
      <h1>There’s a <b>gap here.</b></h1>
      <p class="lead">The page you’re looking for has moved or never existed.</p>
      <div class="acts"><a class="btn" href="/">Go to the home page</a><a class="btn line" href="/treatments/">See treatments</a></div>
    </section>` }); };

fs.writeFileSync('index.html', fs.readFileSync('index.html', 'utf8').replace(/(<!-- treatments menu -->).*?(<!-- \/treatments menu -->)/s, (_, a, b) => a + menu(' nav-l', ' data-nav-for="treatments"') + b).replace(/(<!-- treatments sheet -->).*?(<!-- \/treatments sheet -->)/s, (_, a, b) => a + sheet() + b)
  .replace(/<meta name="robots"[^>]*>/, `<meta name="robots" content="${LIVE ? 'index, follow' : 'noindex, nofollow'}">`)
  .replace(/(<!-- launch -->).*?(<!-- \/launch -->)/s, (_, a, b) => a + (SITE ? `<link rel="canonical" href="${SITE}/">` : '') + b)
  .replace(/(<meta property="og:image" content=")[^"]*/, `$1${SITE ? SITE + '/' : ''}assets/images/og.jpg`));
let n = 0; const put = (f, s) => { fs.mkdirSync(f.replace(/\/[^/]+$/, ''), { recursive: true }); fs.writeFileSync(f, s); n++; };
fs.writeFileSync('ask.html', ask()); n++;
fs.writeFileSync('404.html', lost().replace(LIVE ? 'index, follow' : '\0', 'noindex, nofollow')); n++;
put('treatments/index.html', hub('en'));
for (const x of LIST) put(`treatments/${x.slug}.html`, treatment(x));
if (SITE && LIVE) { const u = ['/', '/treatments/', '/ask', ...LIST.map((x) => `/treatments/${x.slug}`)];
  fs.writeFileSync('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${u.map((p) => `  <url><loc>${SITE}${p}</loc></url>`).join('\n')}\n</urlset>\n`); fs.writeFileSync('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`); }
console.log(`${n} pages written`);

/* Security rules: only our own files and the clinic's booking system may run or load. Inline scripts are allowed by
   fingerprint, so after changing one in index.html this file must be run again. */
const inline = new Set(), GHL = 'https://links.growthgenie.pro', CDN = 'https://stcdn.leadconnectorhq.com';
for (const f of ['index.html', 'ask.html', '404.html', ...fs.readdirSync('treatments').map((x) => 'treatments/' + x)])
  for (const [, attrs, code] of fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n').matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g))
    if (code && !/ld\+json/.test(attrs)) inline.add(`'sha256-${createHash('sha256').update(code).digest('base64')}'`);
const csp = { 'default-src': "'self'", 'script-src': `'self' ${GHL} ${[...inline].sort().join(' ')}`, 'style-src': "'self' 'unsafe-inline'", 'img-src': `'self' data: blob: ${GHL} ${CDN}`, 'font-src': "'self'", 'connect-src': `'self' ${GHL}`, 'media-src': "'self'", 'worker-src': "'self' blob:", 'frame-src': GHL, 'object-src': "'none'", 'base-uri': "'none'", 'form-action': "'self'", 'frame-ancestors': "'self'" };
const v = JSON.parse(fs.readFileSync('vercel.json', 'utf8')), all = v.headers.find((x) => x.source === '/(.*)').headers;
all.find((x) => x.key === 'Content-Security-Policy').value = Object.entries(csp).map(([k, x]) => `${k} ${x}`).join('; ');
fs.writeFileSync('vercel.json', JSON.stringify(v, null, 2) + '\n');
