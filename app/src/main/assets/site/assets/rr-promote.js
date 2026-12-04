/* Riseroom: paid promotion campaigns, shown as the Promote tab inside the portal (#tab-promote).
   It gets ready quietly in the background after the portal loads (using the portal's own sign-in), so opening the tab is instant.
   The artist picks where (WhatsApp status / X / Instagram story) and how many shares, pays with TURBO Pay,
   and when the payment is confirmed the database turns it into a task (SQL_promo_campaigns.sql). */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var FEE = 50, MIN = 500, QUICK = [500, 1000, 2000, 5000, 10000];
  var HINT = { whatsapp_status: 'Stays up at least 12 hours', x_post: 'A post with your song link', instagram_story: 'Story with link, 24 hours',
    facebook_post: 'Public post with your song link', telegram_share: 'In groups or channels with 50+ members', tiktok_video: 'A video using your song as the sound' };
  var out = $('prOut'), form = $('prForm'), msg = $('prMsg'), go = $('prGo');
  if (!form) return;
  var TAB = document.getElementById('tab-promote');
  var db, session, account, prices = [];
  // Pay from the wallet (added money first, then earnings). Only inside the portal.
  var walBal = null, payWal = false, wal = null;
  if (TAB && go) {
    wal = document.createElement('button');
    wal.type = 'button'; wal.id = 'prWal'; wal.className = 'go2'; wal.hidden = true;
    go.insertAdjacentElement('afterend', wal);
    var wcss = document.createElement('style');
    wcss.textContent = '.rrp .go2{display:block;min-height:52px;width:100%;margin-top:10px;border-radius:999px;border:1.5px solid var(--rp-blue,#3b82f6);background:transparent;color:inherit;font-family:inherit;font-size:15px;font-weight:800;cursor:pointer}.rrp .go2:disabled{opacity:.5}.rrp .go2 small{display:block;font-size:12px;font-weight:600;opacity:.7}';
    document.head.appendChild(wcss);
    wal.addEventListener('click', function () { payWal = true; if (form.requestSubmit) form.requestSubmit(); else go.click(); });
  }
  async function loadWallet() {
    if (!wal || !db) return;
    try { var r = await db.rpc('dee_balance_summary'); if (!r.error && r.data && r.data.spendable_kobo != null) { walBal = Number(r.data.spendable_kobo); update(); } } catch (_) {}
  }

  function naira(k) { return '₦' + Math.round(Number(k || 0) / 100).toLocaleString('en-NG'); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function say(t, bad) { msg.className = 'msg' + (bad ? ' bad' : ''); msg.textContent = t || ''; }
  function box(html) { out.innerHTML = html; out.hidden = false; var l = $('prLoad'); if (l) l.hidden = true; }

  function kind() { var r = form.querySelector('input[name=prKind]:checked'); return r ? r.value : ''; }
  function budget() { var v = Math.floor(Number($('prBudget').value) || 0); return v > 0 ? v : 0; }
  // Whole shares that fit in the budget (the server works this out again; this is just the preview).
  function size() { var p = price(); return p ? Math.floor(budget() * 100 / p) : 0; }
  function price() { var k = kind(); return (prices.find(function (p) { return p.kind === k; }) || {}).price_kobo || 0; }

  function update() {
    form.querySelectorAll('.opt').forEach(function (l) { l.classList.toggle('on', !!l.querySelector('input:checked')); });
    var p = price(), b = budget(), n = size(), sub = p * n;
    var label = (prices.find(function (x) { return x.kind === kind(); }) || {}).label || '';
    $('prQuick').querySelectorAll('button').forEach(function (q) { q.classList.toggle('on', Number(q.dataset.v) === b); });
    if (!b) { $('prTotal').textContent = '₦0'; $('prLine').textContent = 'Enter your budget. Minimum ₦' + MIN + '.'; go.textContent = 'Pay'; return; }
    if (b < MIN) { $('prTotal').textContent = '₦0'; $('prLine').textContent = 'The minimum budget is ₦' + MIN + '.'; go.textContent = 'Pay'; return; }
    if (!n) { $('prTotal').textContent = '₦0'; $('prLine').textContent = 'That budget is too small for ' + label + '. Raise it a little.'; go.textContent = 'Pay'; return; }
    $('prTotal').textContent = naira(sub + FEE * 100);
    $('prLine').textContent = n + (n === 1 ? ' share' : ' shares') + ' (' + label + ') × ' + naira(p) + ' = ' + naira(sub) + ', plus the ₦' + FEE + ' service fee.' +
      (sub < b * 100 ? ' (' + naira(b * 100 - sub) + ' of your budget is left over and not charged.)' : '');
    go.textContent = 'Pay ' + naira(sub + FEE * 100);
    if (wal) {
      wal.hidden = !(walBal != null && walBal >= sub && sub > 0);
      wal.innerHTML = 'Pay ' + naira(sub) + ' from your wallet<small>No checkout fee · ' + naira(walBal) + ' in your wallet</small>';
    }
  }

  function renderForm() {
    $('prKinds').className = 'opts';
    $('prKinds').innerHTML = window.RRPromoKinds ? window.RRPromoKinds.tiles(prices, 'prKind') : prices.map(function (p, i) {
      return '<label class="opt"><input type="radio" name="prKind" value="' + esc(p.kind) + '"' + (i === 0 ? ' checked' : '') + '>' +
        '<b>' + esc(p.label) + '</b><span class="pr">' + naira(p.price_kobo) + ' <em>per share</em></span><small>' + esc(HINT[p.kind] || 'Shared with your song link') + '</small></label>';
    }).join('');
    $('prQuick').innerHTML = QUICK.map(function (v) { return '<button type="button" data-v="' + v + '">₦' + v.toLocaleString('en-NG') + '</button>'; }).join('');
    $('prQuick').addEventListener('click', function (e) { var q = e.target.closest('button[data-v]'); if (!q) return; $('prBudget').value = q.dataset.v; update(); });
    $('prBudget').value = 1000;
    form.addEventListener('change', update);
    form.addEventListener('input', update);
    $('prHow').addEventListener('input', function () { $('prHowCount').textContent = $('prHow').value.length + ' / 300'; });
    form.hidden = false;
    var l = $('prLoad'); if (l) l.hidden = true;
    update();
  }

  var STATUS = {
    pending_review: ['Being reviewed', 'wait'], active: ['Live', 'live'], paused: ['Paused', ''], completed: ['Finished', 'done'],
    awaiting_payment: ['Not paid yet', 'wait'], needs_attention: ['Being checked', 'wait'], cancelled: ['Cancelled', '']
  };
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-camp-rep]');
    if (b && window.RRSpend) window.RRSpend.report({ campaign: b.getAttribute('data-camp-rep') });
  });
  async function loadMine() {
    var r = await db.rpc('dee_promo_mine');
    var rows = (r && r.data) || [];
    $('prMineWrap').hidden = !rows.length;
    $('prMine').innerHTML = rows.map(function (c) {
      var st = STATUS[c.status] || [c.status, ''];
      var pct = c.shares ? Math.min(100, Math.round(100 * (c.done || 0) / c.shares)) : 0;
      return '<div class="camp"><div class="row"><b>' + esc(c.song_title) + '</b><span class="chip ' + st[1] + '">' + esc(st[0]) + '</span></div>' +
        '<div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="' + c.shares + '" aria-valuenow="' + (c.done || 0) + '" aria-label="Shares done"><i style="width:' + pct + '%"></i></div>' +
        '<small>' + esc(c.label) + ' · ' + (c.done || 0) + ' of ' + c.shares + ' shares · ' + naira(c.price_kobo) + '</small>' +
        (c.status !== 'awaiting_payment' && window.RRSpend ? '<button type="button" class="pr-rep" data-camp-rep="' + esc(c.id) + '" style="display:block;margin-top:8px;padding:0;border:0;background:none;color:#e2bd65;font:inherit;font-size:13.5px;font-weight:800;cursor:pointer">See report ›</button>' : '') + '</div>';
    }).join('');
  }

  // Back from TURBO Pay: confirm the payment, then show the campaign.
  async function confirmReturn(q) {
    var ref = q.get('tx_ref');
    history.replaceState(history.state, '', location.pathname + (TAB ? '#tab-promote' : ''));
    if (!/^(successful|completed|success)$/i.test(q.get('status') || '')) { say('Payment not finished. Nothing was charged for this campaign.', true); return; }
    box('<b>Checking your payment…</b><p class="note" style="margin-top:6px">One moment.</p>');
    try {
      var r = await fetch(window.DEE_SUPABASE_URL.replace(/\/$/, '') + '/functions/v1/flutterwave-verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: window.DEE_SUPABASE_ANON_KEY, Authorization: 'Bearer ' + session.access_token },
        body: JSON.stringify({ tx_ref: ref, transaction_id: q.get('transaction_id') || undefined })
      });
      var d = await r.json().catch(function () { return {}; });
      if (d && d.verified) box('<b>Payment received ✓</b><p class="note" style="margin-top:6px">Your campaign is live. Members can now share your song, and you can follow the progress below.</p>');
      else box('<b>Payment not confirmed yet</b><p class="note" style="margin-top:6px">If money left your account, don\'t pay again. It will show here once it\'s confirmed. Reference: ' + esc(ref) + '</p>');
    } catch (_) {
      box('<b>Couldn\'t check the payment</b><p class="note" style="margin-top:6px">Reload this page in a moment. Don\'t pay again.</p>');
    }
  }

  var busy = false;
  form.addEventListener('submit', async function (e) {
    e.preventDefault();
    if (busy) return;
    var title = $('prTitle').value.trim(), link = $('prLink').value.trim(), caption = $('prCaption').value.trim(), how = $('prHow').value.trim();
    var k = kind(), n = size(), label = (prices.find(function (x) { return x.kind === k; }) || {}).label || '';
    if (title.length < 2) { say('Enter the song title.', true); $('prTitle').focus(); return; }
    if (!/^https:\/\/\S+\.\S+$/i.test(link)) { say('Enter the full song link, starting with https://', true); $('prLink').focus(); return; }
    if (!k) { say('Pick where you want your song shared.', true); return; }
    if (budget() < MIN) { say('The minimum budget is ₦' + MIN + '.', true); $('prBudget').focus(); return; }
    if (!n) { say('That budget is too small for this type. Raise it a little.', true); $('prBudget').focus(); return; }
    if (/(https?:\/\/|www\.|\.com\b|\.ng\b|wa\.me|t\.me\/)/i.test(how)) { say('Put links in the song link box, not in your instructions.', true); $('prHow').focus(); return; }
    if (/\d[\d\s().-]{8,}\d/.test(how)) { say('Phone numbers can\'t go in your instructions.', true); $('prHow').focus(); return; }
    if (!$('prAgree').checked) { say('Tick the box to confirm you can promote this song.', true); $('prAgree').focus(); return; }
    busy = true; go.disabled = true; say('Getting your payment ready…');
    try {
      var c = await db.rpc('dee_promo_create_budget', { p_kind: k, p_title: title, p_link: link, p_caption: caption, p_budget_kobo: budget() * 100, p_instructions: how || null });
      if (c.error) throw new Error(c.error.message);
      var camp = c.data, sub = Math.round(Number(camp.price_kobo) / 100);
      n = Number(camp.shares) || n;
      if (payWal) {
        payWal = false;
        var pw = await db.rpc('dee_promo_pay_with_balance', { p_id: camp.id });
        if (pw.error) throw new Error(pw.error.message);
        busy = false; go.disabled = false;
        if (pw.data && pw.data.balance_kobo != null) walBal = Math.max(0, Number(pw.data.balance_kobo));
        say('Paid from your wallet. Your campaign is live in Tasks now.');
        try { document.dispatchEvent(new CustomEvent('rr:spent')); } catch (_) {}
        loadMine(); update();
        return;
      }
      var r = await fetch(window.DEE_SUPABASE_URL.replace(/\/$/, '') + '/functions/v1/flutterwave-initialize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: window.DEE_SUPABASE_ANON_KEY, Authorization: 'Bearer ' + session.access_token },
        body: JSON.stringify({
          name: account.display_name || 'Riseroom artist', email: (session.user.email || account.email || '').toLowerCase(),
          artist_email: session.user.email || account.email, artist_account_id: account.id, artist_user_id: session.user.id,
          source: 'artist_portal', country: account.country || 'Nigeria', phone: account.phone || '',
          service: 'Riseroom promotion campaign', service_name: 'Riseroom promotion campaign', service_slug: 'promo-campaign',
          package: n + ' × ' + label, package_name: n + ' × ' + label,
          custom_amount: sub, package_amount: sub, service_fee: FEE, total_amount: sub + FEE, currency: 'NGN', song_title: title,
          details: 'Promotion campaign\nCampaign ID: ' + camp.id + '\n' + n + ' ' + label + ' shares\nSong: ' + title + '\nLink: ' + link,
          payment_agreement_accepted: true, payment_agreement_version: 'DEE-PAYMENT-TERMS-2026-11-03-v1'
        })
      });
      var d = await r.json().catch(function () { return {}; });
      if (!r.ok) throw new Error(d.error || d.message || 'Payment could not start.');
      var payLink = d.checkout_url || d.payment_link || d.link || (d.data && d.data.link);
      var ref = d.tx_ref || d.reference || (d.data && (d.data.tx_ref || d.data.reference));
      if (!payLink || !ref) throw new Error('Payment could not start.');
      await db.rpc('dee_promo_attach_order', { p_id: camp.id, p_reference: ref });
      busy = false; go.disabled = false; say('Opening TURBO Pay…');
      var tp = { reference: ref, link: payLink, label: n + ' × ' + label, returnTo: TAB ? '/artist-portal?tab=promote&promo_return=1' : '/promote' };
      tp.onClose = function () { msg.className = 'msg'; window.TurboPay.again(msg, tp, 'Payment not finished. Your campaign starts once you pay.'); loadMine(); };
      if (!(window.TurboPay && window.TurboPay.open(tp))) location.assign(payLink);
    } catch (err) {
      busy = false; go.disabled = false; payWal = false;
      var m = String((err && err.message) || '');
      say((/^(load failed|failed to fetch|networkerror)/i.test(m) ? 'We couldn\'t reach the payment server. Check your connection and try again.' : m) + ' You have not been charged.', true);
    }
  });

  var started = false, mineAt = 0;
  async function start() {
    // Opening the tab again only refreshes "Your campaigns" (at most every 30 seconds), nothing reloads.
    if (started) { if (db && prices.length && Date.now() - mineAt > 30000) { mineAt = Date.now(); loadMine(); loadWallet(); } return; }
    started = true;
    var ctx = window.DeePortalCtx;
    if (TAB && ctx && ctx.db) db = ctx.db;
    else if (window.supabase && window.DEE_SUPABASE_URL) db = window.supabase.createClient(window.DEE_SUPABASE_URL, window.DEE_SUPABASE_ANON_KEY, { auth: { detectSessionInUrl: false } });
    else { box('<b>Riseroom couldn\'t load.</b><p class="note">Check your connection and reload.</p>'); return; }
    var s = await db.auth.getSession();
    session = s && s.data && s.data.session;
    if (!session) { box('<b>Sign in to promote your song</b><p class="note" style="margin:6px 0 16px">Promotion campaigns are for Riseroom accounts.</p><a class="btn2" href="/artist-portal">Sign in to Riseroom</a>'); return; }
    account = ctx && ctx.account && ctx.account.id ? ctx.account : null;
    if (!account) {
      var a = await db.from('dee_artist_accounts').select('id,display_name,email,phone,country,account_status').eq('auth_user_id', session.user.id).maybeSingle();
      account = a && a.data;
    }
    if (!account) { box('<b>Finish setting up your Riseroom account first.</b><p class="note" style="margin:6px 0 0">Then come back to promote your song.</p>'); return; }
    if (account.account_status && account.account_status !== 'active') { box('<b>This account can\'t start campaigns right now.</b><p class="note">Email riseroom.ng@gmail.com if you think this is a mistake.</p>'); return; }
    var p = await db.rpc('dee_promo_prices');
    prices = (p && p.data) || [];
    if (!prices.length) { box('<b>Promotion campaigns are coming soon.</b><p class="note">Check back shortly.</p>'); return; }
    renderForm();
    var q = new URLSearchParams(location.search);
    if (q.get('tx_ref') && (q.get('promo_return') || !TAB)) await confirmReturn(q);
    mineAt = Date.now();
    loadMine(); loadWallet();
  }

  if (!TAB) { start(); return; }
  // Inside the portal: start when the Promote tab is first shown (or the page opened straight on it).
  function wanted() {
    var q = new URLSearchParams(location.search);
    return document.body.dataset.artistTab === 'promote' || q.get('tab') === 'promote' || location.hash === '#tab-promote';
  }
  function ready() { var c = window.DeePortalCtx; return c && c.db && c.user; }
  var tries = 0;
  (function wait() {
    if (ready()) {
      if (new URLSearchParams(location.search).get('tab') === 'promote' && document.body.dataset.artistTab !== 'promote') window.DeePortalCtx.go('promote');
      if (wanted()) start();
      // Get the Promote tab ready in the background, so it opens straight away like the other tabs.
      else setTimeout(start, 1500);
      new MutationObserver(function () { if (document.body.dataset.artistTab === 'promote') start(); })
        .observe(document.body, { attributes: true, attributeFilter: ['data-artist-tab'] });
      return;
    }
    if (++tries < 150) setTimeout(wait, 200);
  })();
})();
