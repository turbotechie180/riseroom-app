/* Riseroom Android app: Google Play wallet top-ups.
   Does nothing in a normal browser. Inside the app (which adds window.RiseroomBilling):
   - "Add money" shows Google Play packs instead of the card / bank transfer checkout
   - card and bank transfer payments are not offered inside the app (Google Play rules);
     people pay from their wallet balance instead
   - every Google Play purchase is checked by the server before the money is added */
(function () {
  'use strict';
  var bill = window.RiseroomBilling;
  if (!bill || typeof bill.buy !== 'function') return;
  document.documentElement.classList.add('rr-in-app-play');

  var PACK_CREDIT = { turbo_500: 500, turbo_1000: 1000, turbo_2000: 2000, turbo_5000: 5000 };
  var APP_PAY_MSG = 'In the app, pay from your TURBO Pay wallet. Open Wallet and tap Add money to top up.';
  var products = null, sheetBox = null, busy = false;
  // TURBO Pay is the name of the Riseroom wallet and payouts in the app.
  var TURBO_BADGE = '<div style="display:flex;align-items:center;gap:10px;padding:10px 12px;margin:0 0 12px;border-radius:14px;background:rgba(226,192,107,.10);border:1px solid rgba(226,192,107,.35)">' +
    '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#e2c06b" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 2l8 4v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6z"/><path d="M9 12l2 2 4-4"/></svg>' +
    '<span style="font-size:13px;line-height:1.4"><b style="color:#f0d991">TURBO Pay</b> · Riseroom\'s secure and fast payment system</span></div>';

  function S() { return window.RRSpend || null; }
  function fnUrl(name) { return String(window.DEE_SUPABASE_URL || '').replace(/\/$/, '') + '/functions/v1/' + name; }
  var client = null;
  function db() {
    if (!client && window.supabase && window.DEE_SUPABASE_URL && window.DEE_SUPABASE_ANON_KEY) {
      client = window.supabase.createClient(window.DEE_SUPABASE_URL, window.DEE_SUPABASE_ANON_KEY);
    }
    return client;
  }
  async function session() {
    var c = db(); if (!c) return null;
    var r = await c.auth.getSession();
    return r && r.data && r.data.session;
  }
  function toast(t) { if (S() && S().toast) S().toast(t); }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }

  // ---------- No card or bank-transfer checkout inside the app ----------
  var realFetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    var u = typeof input === 'string' ? input : (input && input.url) || '';
    if (/\/functions\/v1\/(flutterwave-initialize|turbo-pay)\b/.test(u)) {
      return Promise.resolve(new Response(JSON.stringify({ error: APP_PAY_MSG, message: APP_PAY_MSG }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }));
    }
    return realFetch(input, init);
  };
  function blockTurboPay() {
    if (window.TurboPay && !window.TurboPay.__app) {
      window.TurboPay.open = function () { toast(APP_PAY_MSG); return true; };
      window.TurboPay.__app = true;
    }
  }

  // ---------- Add money with Google Play ----------
  function addMoney() {
    if (!S() || !S().sheet) return;
    sheetBox = S().sheet('Add money to TURBO Pay', '<p class="rs-s">Loading prices…</p>');
    products = null;
    try { bill.products(); } catch (_) { paintError('Google Play isn\'t available right now.'); }
  }
  function paintPacks() {
    if (!sheetBox) return;
    if (!products || !products.length) { paintError('Top-up packs aren\'t available right now. Try again later.'); return; }
    var sorted = products.slice().sort(function (a, b) { return (PACK_CREDIT[a.id] || 0) - (PACK_CREDIT[b.id] || 0); });
    sheetBox.innerHTML =
      TURBO_BADGE +
      '<p class="rs-s">Top up your TURBO Pay wallet through Google Play. The money is in your wallet as soon as the payment is confirmed.</p>' +
      '<div class="rs-amts" id="rpPacks">' + sorted.map(function (p) {
        var n = PACK_CREDIT[p.id] || 0;
        return '<button type="button" data-p="' + esc(p.id) + '" style="display:flex;flex-direction:column;align-items:center;gap:2px">' +
          '<b>₦' + n.toLocaleString('en-NG') + '</b><small style="opacity:.8">' + esc(p.price) + '</small></button>';
      }).join('') + '</div>' +
      '<p class="rs-msg" id="rpMsg" role="status"></p>' +
      '<p class="rs-fine">Added money is for gifts, song requests, shoutouts, promotions and services. It can\'t be withdrawn, or used for airtime or data.</p>';
    sheetBox.querySelectorAll('[data-p]').forEach(function (b) {
      b.onclick = async function () {
        if (busy) return;
        var s = await session();
        if (!s) { msg('Sign in again to continue.'); return; }
        busy = true; msg('Opening Google Play…');
        try { bill.buy(b.dataset.p, s.user.id); } catch (_) { busy = false; msg('Google Play couldn\'t open. Try again.'); }
      };
    });
  }
  function paintError(t) { if (sheetBox) sheetBox.innerHTML = '<p class="rs-msg">' + esc(t) + '</p>'; }
  function msg(t) { var m = document.getElementById('rpMsg'); if (m) m.textContent = t; }

  // ---------- Confirm each purchase with the server, then finish it ----------
  var inFlight = {};
  async function confirmPurchase(p) {
    if (!p || !p.token || inFlight[p.token]) return;
    var productId = (p.products || [])[0];
    inFlight[p.token] = true;
    try {
      var s = await session();
      if (!s) return; // will be tried again after sign-in, when the app comes back
      var r = await realFetch(fnUrl('play-verify-purchase'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: window.DEE_SUPABASE_ANON_KEY, Authorization: 'Bearer ' + s.access_token },
        body: JSON.stringify({ token: p.token, productId: productId, orderId: p.orderId || '' })
      });
      var d = await r.json().catch(function () { return {}; });
      if (r.status === 202 || d.pending) { msg(d.error || 'Your payment is still being processed.'); return; }
      if (!r.ok || !d.ok) { msg((d.error || 'We couldn\'t add the money yet.') + ' We\'ll try again when you reopen the app.'); return; }
      bill.finish(p.token);
      if (!d.already) {
        var n = PACK_CREDIT[productId];
        toast('✓ ' + (n ? '₦' + n.toLocaleString('en-NG') + ' ' : '') + 'added to your TURBO Pay wallet');
      }
      if (S() && S().close) S().close();
      if (S() && S().spent) S().spent();
      if (window.DeeArtistWalletLoad) window.DeeArtistWalletLoad();
    } catch (_) {
      msg('No connection. We\'ll add the money when you\'re back online.');
    } finally {
      delete inFlight[p.token];
      busy = false;
    }
  }

  window.rrBillingEvent = function (type, data) {
    if (type === 'products') { products = Array.isArray(data) ? data : []; paintPacks(); }
    else if (type === 'purchase') { msg('Confirming your payment…'); confirmPurchase(data); }
    else if (type === 'pending') { busy = false; msg('Your payment is being processed. The money is added once Google confirms it.'); }
    else if (type === 'cancelled') { busy = false; msg(''); }
    else if (type === 'error') { busy = false; msg((data && data.message) || 'Something went wrong.'); if (!products) paintError((data && data.message) || 'Google Play isn\'t available right now.'); }
  };

  // ---------- Hide TURBO Pay buttons inside the app ----------
  // Where a screen also offers "pay from wallet", the TURBO Pay button is hidden.
  // Where it doesn't (yet), tapping it shows the "pay from your wallet" message above.
  var st = document.createElement('style');
  st.textContent = 'html.rr-in-app-play #rxGT,html.rr-in-app-play .rr-app-hide{display:none!important}';
  (document.head || document.documentElement).appendChild(st);
  var TURBO = /turbo\s*pay/i, WALLET = /(from|with) (your )?(wallet|balance)/i;
  function sweep(root) {
    var btns = (root.querySelectorAll ? root : document).querySelectorAll('button,a');
    for (var i = 0; i < btns.length; i++) {
      var b = btns[i];
      if (b.dataset.rrAppChecked) continue;
      var t = b.textContent || '';
      if (!TURBO.test(t) || !/pay/i.test(t) || /add money/i.test(t)) continue;
      b.dataset.rrAppChecked = '1';
      var box = b.closest('[role="dialog"],.rs-sheet,.rx-sheet,.ap-sheet-panel,form,section,.p-card') || b.parentElement;
      var hasWallet = false;
      if (box) {
        var others = box.querySelectorAll('button,a');
        for (var j = 0; j < others.length; j++) {
          if (others[j] !== b && WALLET.test(others[j].textContent || '')) { hasWallet = true; break; }
        }
      }
      if (hasWallet) b.classList.add('rr-app-hide');
    }
  }
  new MutationObserver(function (list) {
    for (var k = 0; k < list.length; k++) {
      var n = list[k].addedNodes;
      for (var m = 0; m < n.length; m++) if (n[m].nodeType === 1) sweep(n[m].parentElement || n[m]);
    }
  }).observe(document.documentElement, { childList: true, subtree: true });
  if (document.readyState !== 'loading') sweep(document);
  else document.addEventListener('DOMContentLoaded', function () { sweep(document); });

  // ---------- TURBO Pay note on the wallet screen ----------
  function turboNote() {
    var w = document.getElementById('walletWithdrawBtn');
    if (!w || document.getElementById('rrTurboNote')) return;
    var row = w.closest('.dw-actions') || w.parentElement;
    var n = document.createElement('p');
    n.id = 'rrTurboNote';
    n.style.cssText = 'display:flex;align-items:center;gap:8px;margin:10px 0 0;font-size:12.5px;line-height:1.4;opacity:.9';
    n.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#e2c06b" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 2l8 4v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6z"/><path d="M9 12l2 2 4-4"/></svg>' +
      '<span>Your wallet and withdrawals are protected by <b style="color:#f0d991">TURBO Pay</b>, Riseroom\'s secure and fast payment system.</span>';
    row.parentNode.insertBefore(n, row.nextSibling);
  }
  setInterval(turboNote, 1500);

  // ---------- Hook into the existing screens ----------
  function install() {
    blockTurboPay();
    var s = S();
    if (s && !s.__appPlay) { s.addMoney = addMoney; s.__appPlay = true; }
  }
  var tries = 0;
  (function wait() { install(); if (++tries < 40 && !(S() && S().__appPlay && window.TurboPay && window.TurboPay.__app)) setTimeout(wait, 500); })();
  // Any purchase paid earlier but not finished (app closed, no connection) is sent again.
  setTimeout(function () { try { bill.restore(); } catch (_) {} }, 4000);
})();
