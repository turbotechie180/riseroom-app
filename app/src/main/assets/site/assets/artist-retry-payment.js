window.deeSafeMsg=window.deeSafeMsg||function(m){var t=String(m||'');if(/column|relation|function|permission denied|violates|duplicate key|syntax|PGRST|schema|constraint|could not find|postgres|sql|jwt|rpc|stack/i.test(t))return 'Something went wrong on our side. Please try again. If it keeps happening, contact Riseroom support.';return t;};
(() => {
 'use strict';
 // Retry a pending Artist Portal payment: asks the payment server for a fresh checkout link
 // for the same order, then sends the artist to Flutterwave. Does nothing else.
 const note = (btn, text, bad) => {
   const p = btn.parentElement && btn.parentElement.querySelector('.p-small');
   if (p) { p.textContent = text; p.style.color = bad ? '#e07a5f' : ''; }
 };

 document.addEventListener('click', async (e) => {
   const btn = e.target.closest && e.target.closest('[data-retry-payment]');
   if (!btn || btn.disabled) return;
   const ctx = window.DeePortalCtx;
   const db = ctx && ctx.db;
   const account = ctx && ctx.account;
   const url = window.DEE_SUPABASE_URL;
   const key = window.DEE_SUPABASE_ANON_KEY;
   if (!db || !account || !url || !key) { note(btn, 'Please refresh the page and try again.', true); return; }

   btn.disabled = true;
   note(btn, 'Preparing a new secure payment link…');
   try {
     const { data: sessionData, error: sessionError } = await db.auth.getSession();
     if (sessionError) throw sessionError;
     const session = sessionData && sessionData.session;
     if (!session || !session.access_token) throw new Error('Your secure session has expired. Sign in again before paying.');
     const user = session.user;

     const response = await fetch(`${url.replace(/\/$/, '')}/functions/v1/flutterwave-initialize`, {
       method: 'POST',
       headers: { 'Content-Type': 'application/json', apikey: key, Authorization: `Bearer ${session.access_token}` },
       body: JSON.stringify({
         source: 'artist_portal',
         retry_reference: btn.dataset.retryPayment,
         artist_account_id: account.id,
         artist_user_id: user.id,
         email: user.email || account.email
       })
     });
     const raw = await response.text();
     let data = {};
     try { data = raw ? JSON.parse(raw) : {}; } catch (_) { data = { error: raw || 'Payment server returned an unreadable response.' }; }
     if (!response.ok) throw new Error(data.error || data.message || `Payment server returned HTTP ${response.status}.`);

     const link = data.payment_link || data.link;
     if (!link) throw new Error(data.error || 'Payment server did not return a checkout link.');
     const parsed = new URL(link);
     if (parsed.protocol !== 'https:' || !/(flutterwave\.com|ravepay\.co)/i.test(parsed.hostname)) {
       throw new Error('Payment server returned an unrecognised checkout address.');
     }
     try { sessionStorage.setItem('dee-last-order', data.reference || ''); } catch (_) {}
     note(btn, 'Opening TURBO Pay…');
     if (!(window.TurboPay && window.TurboPay.open({ reference: data.reference, link: link }))) window.location.assign(link);
   } catch (err) {
     const msg = /^(load failed|failed to fetch|networkerror)/i.test((err && err.message) || '')
       ? 'We could not reach the secure payment server, so you have not been charged.'
       : (window.deeSafeMsg(err && err.message) || 'Retry could not start.');
     note(btn, msg + ' If money was deducted, do not pay again; contact Riseroom support with your reference.', true);
     btn.disabled = false;
   }
 });
})();
