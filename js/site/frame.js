/* Booking calendar and question form (both embedded): drop the "Opening…" note once the frame has painted.
   If their server cannot be reached, hide the empty frame so the note's WhatsApp and phone links are what people see. */
document.querySelectorAll('[data-wait]').forEach((note) => {
  const f = note.parentElement.querySelector('iframe'); let t = 0;
  const ok = () => { clearTimeout(t); f.hidden = false; note.hidden = true; note.style.display = 'none'; };
  const no = (e) => { if (e.name === 'AbortError') return; /* slow, not broken */ f.hidden = true; note.classList.add('is-off'); note.querySelector('b').textContent = f.classList.contains('ghl-cal') ? 'The calendar isn’t loading.' : 'The form isn’t loading.'; };
  addEventListener('message', (e) => { if (e.source === f.contentWindow) ok(); });
  // The browser's own error page also counts as "loaded", so ask the server itself
  f.addEventListener('load', () => { const u = f.getAttribute('src'); if (!u) return; const q = new AbortController(); t = setTimeout(() => q.abort(), 15000); fetch(new URL('/js/form_embed.js', u), { mode: 'no-cors', signal: q.signal }).then(ok, no); });
});
