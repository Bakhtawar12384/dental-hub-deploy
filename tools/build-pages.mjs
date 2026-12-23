/* Writes /treatments/* and /ask from tools/treatments.mjs.
   Run from the project folder:  node tools/build-pages.mjs
   At launch: put the live address in SITE and set LIVE to true, then run it again. */
import fs from 'fs';
import { LIST } from './treatments.mjs';
const SITE = '', LIVE = false, V = '20261223f';

const logo = /<svg class="wm-smile".*?<\/svg>/s.exec(fs.readFileSync('index.html', 'utf8'))[0];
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

function shell(l, path, { title, desc, body, ld = [], end = true }) {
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
  <link rel="preload" href="/assets/fonts/inter-tight-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="/css/site/pages.css?v=${V}">
${ld.map((x) => `  <script type="application/ld+json">${JSON.stringify(x).replace(/</g, '\\u003c')}</script>`).join('\n')}
</head>
<body>
  <!-- Built by tools/build-pages.mjs: edit the words in tools/treatments.mjs, not here -->
  <a class="skip" href="#main">${t.skip}</a>
  <header class="top">
    <a class="id" href="/">${logo.replace('<svg', '<svg aria-hidden="true"')}<span><b>${t.site}</b><em>${t.by}</em></span></a>
    <nav aria-label="${t.home}">
      <a class="wide" href="${t.base}/treatments/">${t.all}</a>
      <a class="btn small wide" href="/#book">Book a visit</a>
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
  <nav class="bar" aria-label="${t.bookShort}"><a href="${TEL}">${t.call}</a><a href="https://wa.me/923489737489" target="_blank" rel="noopener">${t.wa}</a><a class="fill" href="/#book">${t.bookShort}</a></nav>
</body>
</html>
`;
}
const pic = (x, l, eager) => `<figure><img src="/assets/images/${x.img}.webp" alt="${esc(x[l].alt)}" width="${x.w}" height="${x.h}"${eager ? ' fetchpriority="high"' : ' loading="lazy"'} decoding="async"><figcaption>${x[l].cap}</figcaption></figure>`;
const list = (l, items) => `<ul class="list">${items.map((x) => `<li><a href="${T[l].base}/treatments/${x.slug}"><b>${x[l].name}</b><span>${x[l].short}</span>${x.price ? `<small>${T[l].from}: ${money(x.price, l)}</small>` : ''}<i aria-hidden="true"></i></a></li>`).join('')}</ul>`;
const crumbs = (l, items) => SITE ? [{ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map(([name, p], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE + p })) }] : [];

function treatment(l, x) {
  const t = T[l], c = x[l];
  return shell(l, `/treatments/${x.slug}`, { title: t.title(c.name), desc: c.lead,
    ld: [{ '@context': 'https://schema.org', '@type': 'FAQPage', inLanguage: l, mainEntity: c.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }, ...crumbs(l, [[t.home, '/'], [t.all, `${t.base}/treatments/`], [c.name, `${t.base}/treatments/${x.slug}`]])],
    body: `    <section class="hero">
      <div class="say">
        <p class="crumb"><a href="${t.base}/treatments/">${t.all}</a></p>
        <h1>${t.h1(c.name)}</h1>
        <p class="lead">${c.lead}</p>
        ${x.price ? `<p class="price"><span>${t.from}</span><b>${money(x.price, l)}</b><small>${t.fromNote}</small></p>\n        ` : ''}<div class="acts"><a class="btn" href="/#book">${t.book}</a><a class="btn line" href="${wa(t.ask(c.name))}" target="_blank" rel="noopener">${t.wa}</a></div>
      </div>
      ${pic(x, l, true)}
    </section>
    <section class="signs">
      <h2>${t.signs}</h2>
      <ul>${c.signs.map((s) => `<li>${s}</li>`).join('')}</ul>
    </section>
    <section class="steps">
      <h2>${t.steps}</h2>
      <ol>${c.steps.map(([h, p]) => `<li><h3>${h}</h3><p>${p}</p></li>`).join('')}</ol>
    </section>
    <section class="two">
      <div><h2>${t.after}</h2><p class="big">${c.after}</p></div>
      <div><h2>${t.faq}</h2>${c.faq.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('')}</div>
    </section>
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
        <iframe src="https://links.growthgenie.pro/widget/form/kuHXcUD8r2BvTCRtM3oG" title="Ask The Dental Hub a question" id="inline-kuHXcUD8r2BvTCRtM3oG" data-layout="{'id':'INLINE'}" data-trigger-type="alwaysShow" data-activation-type="alwaysActivated" data-deactivation-type="neverDeactivate" data-form-name="Website Enquiry" data-height="620" data-layout-iframe-id="inline-kuHXcUD8r2BvTCRtM3oG" data-form-id="kuHXcUD8r2BvTCRtM3oG"></iframe>
      </div>
      <script src="https://links.growthgenie.pro/js/form_embed.js" async></script>
    </section>` });

let n = 0; const put = (f, s) => { fs.mkdirSync(f.replace(/\/[^/]+$/, ''), { recursive: true }); fs.writeFileSync(f, s); n++; };
fs.writeFileSync('ask.html', ask()); n++;
put('treatments/index.html', hub('en'));
for (const x of LIST) put(`treatments/${x.slug}.html`, treatment('en', x));
if (SITE && LIVE) { const u = ['/', '/treatments/', '/ask', ...LIST.map((x) => `/treatments/${x.slug}`)];
  fs.writeFileSync('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${u.map((p) => `  <url><loc>${SITE}${p}</loc></url>`).join('\n')}\n</urlset>\n`); fs.writeFileSync('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`); }
console.log(`${n} pages written`);
