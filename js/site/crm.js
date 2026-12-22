/* One door out to the CRM for every form on the site.
   type: 'appointment' (wall calendar), 'enquiry' (question form) or
   'chat-callback' (chat assistant hand-off). Nothing is sent yet. */

// TODO(CRM): paste the automation webhook here (GoHighLevel, n8n, Make, Zapier…)
// and remove the early return below. Keep it empty until the endpoint is ready.
export const CRM_WEBHOOK_URL = '';

export async function sendToCrm(type, payload) {
  const body = {
    type,
    ...payload,
    page: location.pathname.split('/').pop() || 'index.html',
    submittedAt: new Date().toISOString(),
  };
  // For QA and analytics: listen for 'crm:submit' on document
  document.dispatchEvent(new CustomEvent('crm:submit', { detail: body }));
  if (!CRM_WEBHOOK_URL) return { ok: true, demo: true, body };
  // TODO(CRM): live call. Untested until the endpoint exists.
  const r = await fetch(CRM_WEBHOOK_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return { ok: r.ok, demo: false, body };
}
