/* Riseroom: public promote page (riseroom.com.ng/promote). No account needed.
   A guest fills in their details and song, pays with TURBO Pay, and gets a private tracking link:
   /promote?track=<campaign id>&k=<secret key>. The database (SQL_promo_campaigns.sql, part 11) works out
   the price, links the payment, and turns the campaign into a live task once the payment is confirmed.
   Signed-in artists can still use the Promote tab inside the portal. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var URL_ = String(window.DEE_SUPABASE_URL || '').replace(/\/$/, ''), KEY = window.DEE_SUPABASE_ANON_KEY;
  var SLUG = 'promo-campaign', SERVICE = 'Riseroom promotion campaign', TERMS = 'DEE-PAYMENT-TERMS-2026-11-03-v1';
  var MIN = 500, QUICK = [500, 1000, 2000, 5000, 10000], fee = 50;
  var HINT = { whatsapp_status: 'Stays up at least 12 hours', x_post: 'A post with your song link', instagram_story: 'Story with link, 24 hours',
    facebook_post: 'Public post with your song link', telegram_share: 'In groups or channels with 50+ members', tiktok_video: 'A video using your song as the sound' };
  var STATUS = {
    awaiting_payment: ['Not paid yet', 'wait'], pending_review: ['Being reviewed', 'wait'], active: ['Live', 'live'], paused: ['Paused', ''],
    completed: ['Finished', 'done'], needs_attention: ['Checking your payment', 'wait'], cancelled: ['Cancelled', '']
  };
  var MINE_KEY = 'rr-promo-guest', ME_KEY = 'rr-promo-me', RETURN_KEY = 'rr-return-to';
  var form = $('gpForm'), msg = $('gpMsg'), go = $('gpGo'), out = $('gpOut');
  if (!form) return;
  var prices = [];
  var q = new URLSearchParams(location.search);

  function naira(k) { return '₦' + Math.round(Number(k || 0) / 100).toLocaleString('en-NG'); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function clean(s, max) { return String(s || '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max); }
  function say(t, bad) { msg.className = 'msg' + (bad ? ' bad' : ''); msg.textContent = t || ''; }
  function store(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} }
  function read(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (_) { return null; } }
  function netMsg(m) { return /^(load failed|failed to fetch|networkerror)/i.test(String(m || '')) ? 'We couldn\'t reach Riseroom. Check your connection and try again.' : String(m || 'Something went wrong.'); }

  async function rpc(name, args) {
    var r = await fetch(URL_ + '/rest/v1/rpc/' + name, {
      method: 'POST', headers: { 'Content-Type': 'application/json', apikey: KEY, Authorization: 'Bearer ' + KEY }, body: JSON.stringify(args || {})
    });
    var d = null; try { d = await r.json(); } catch (_) {}
    if (!r.ok) throw new Error((d && (d.message || d.error)) || ('Riseroom answered ' + r.status + '.'));
    return d;
  }
  function trackPath(id, key) { return '/promote?track=' + encodeURIComponent(id) + '&k=' + encodeURIComponent(key); }

  // ---------- campaigns started on this phone ----------
  function mine() { var m = read(MINE_KEY); return Array.isArray(m) ? m : []; }
  function remember(c) {
    var list = mine().filter(function (x) { return x.id !== c.id; });
    list.unshift(c); store(MINE_KEY, list.slice(0, 10));
  }
  function update(id, patch) {
    var list = mine(); list.forEach(function (x) { if (x.id === id) for (var k in patch) x[k] = patch[k]; }); store(MINE_KEY, list);
  }
  async function showMine() {
    var list = mine().filter(function (c) { return c.paid; }).slice(0, 5);
    if (!list.length) return;
    $('gpMine').innerHTML = list.map(function (c) {
      return '<a href="' + esc(trackPath(c.id, c.key)) + '"><b>' + esc(c.title) + '</b><span data-st="' + esc(c.id) + '">' + esc(c.label || '') + '</span></a>';
    }).join('');
    $('gpMineWrap').hidden = false;
    list.forEach(function (c) {
      rpc('dee_promo_track', { p_id: c.id, p_key: c.key }).then(function (t) {
        var el = document.querySelector('[data-st="' + c.id + '"]');
        if (!t) { var a = el && el.closest('a'); if (a) a.remove(); return; }
        if (el) el.textContent = (STATUS[t.status] || [t.status])[0] + ' · ' + (t.done || 0) + '/' + t.shares;
      }).catch(function () {});
    });
  }

  // ---------- the form ----------
  function kind() { var r = form.querySelector('input[name=gpKind]:checked'); return r ? r.value : ''; }
  function budget() { var v = Math.floor(Number($('gpBudget').value) || 0); return v > 0 ? v : 0; }
  function price() { var k = kind(); return (prices.find(function (p) { return p.kind === k; }) || {}).price_kobo || 0; }
  function label() { var k = kind(); return (prices.find(function (p) { return p.kind === k; }) || {}).label || ''; }
  function size() { var p = price(); return p ? Math.floor(budget() * 100 / p) : 0; }

  function render() {
    form.querySelectorAll('.opt').forEach(function (l) { l.classList.toggle('on', !!l.querySelector('input:checked')); });
    var p = price(), b = budget(), n = size(), sub = p * n;
    $('gpQuick').querySelectorAll('button').forEach(function (x) { x.classList.toggle('on', Number(x.dataset.v) === b); });
    if (!b || b < MIN) { $('gpTotal').textContent = '₦0'; $('gpLine').textContent = b ? 'The minimum budget is ₦' + MIN + '.' : 'Enter your budget. Minimum ₦' + MIN + '.'; go.textContent = 'Pay'; return; }
    if (!n) { $('gpTotal').textContent = '₦0'; $('gpLine').textContent = 'That budget is too small for ' + label() + '. Raise it a little.'; go.textContent = 'Pay'; return; }
    $('gpTotal').textContent = naira(sub + fee * 100);
    $('gpLine').textContent = n + (n === 1 ? ' share' : ' shares') + ' (' + label() + ') × ' + naira(p) + ' = ' + naira(sub) + ', plus the ₦' + fee + ' service fee.' +
      (sub < b * 100 ? ' (' + naira(b * 100 - sub) + ' of your budget is left over and not charged.)' : '');
    go.textContent = 'Pay ' + naira(sub + fee * 100);
  }

  function buildForm() {
    $('gpKinds').className = 'opts';
    $('gpKinds').innerHTML = window.RRPromoKinds ? window.RRPromoKinds.tiles(prices, 'gpKind') : prices.map(function (p, i) {
      return '<label class="opt"><input type="radio" name="gpKind" value="' + esc(p.kind) + '"' + (i === 0 ? ' checked' : '') + '>' +
        '<b>' + esc(p.label) + '</b><span class="pr">' + naira(p.price_kobo) + ' <em>per share</em></span><small>' + esc(HINT[p.kind] || 'Shared with your song link') + '</small></label>';
    }).join('');
    $('gpQuick').innerHTML = QUICK.map(function (v) { return '<button type="button" data-v="' + v + '">₦' + v.toLocaleString('en-NG') + '</button>'; }).join('');
    $('gpQuick').addEventListener('click', function (e) { var b = e.target.closest('button[data-v]'); if (!b) return; $('gpBudget').value = b.dataset.v; render(); });
    $('gpBudget').value = 1000;
    var me = read(ME_KEY) || read('dee-paylink-me');
    if (me) { $('gpName').value = me.name || ''; $('gpEmail').value = me.email || ''; $('gpPhone').value = me.phone || ''; if (me.artist) $('gpArtist').value = me.artist; }
    var want = q.get('type');
    if (want) { var r = form.querySelector('input[name=gpKind][value="' + want.replace(/[^a-z_]/g, '') + '"]'); if (r) r.checked = true; }
    form.addEventListener('change', render);
    form.addEventListener('input', render);
    $('gpHow').addEventListener('input', function () { $('gpHowCount').textContent = $('gpHow').value.length + ' / 300'; });
    $('gpLoad').hidden = true;
    form.hidden = false;
    render();
  }

  async function loadForm() {
    try {
      prices = (await rpc('dee_promo_prices')) || [];
    } catch (e) {
      $('gpLoad').textContent = 'Couldn\'t load the prices. Check your connection and reload this page.';
      return;
    }
    if (!prices.length) { $('gpLoad').textContent = 'Promotion campaigns are paused right now. Check back soon.'; return; }
    buildForm();
    // Use the live service fee.
    fetch(URL_ + '/rest/v1/dee_pricing_settings?id=eq.1&select=service_fee_kobo', { headers: { apikey: KEY, Authorization: 'Bearer ' + KEY } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (rows) { var k = rows && rows[0] && Number(rows[0].service_fee_kobo); if (Number.isSafeInteger(k) && k >= 0) { fee = Math.round(k / 100); render(); } })
      .catch(function () {});
  }

  var busy = false;
  form.addEventListener('submit', async function (e) {
    e.preventDefault();
    if (busy) return;
    var name = clean($('gpName').value, 80), email = clean($('gpEmail').value, 200).toLowerCase(), phone = clean($('gpPhone').value, 30);
    var artist = clean($('gpArtist').value, 80), title = clean($('gpTitle').value, 100), link = clean($('gpLink').value, 400);
    var caption = clean($('gpCaption').value, 200), how = $('gpHow').value.trim().slice(0, 300);
    var k = kind(), n = size(), lab = label();
    if (name.length < 2) { say('Enter your name.', true); $('gpName').focus(); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { say('Enter a valid email. Your receipt and tracking link go there.', true); $('gpEmail').focus(); return; }
    if (title.length < 2) { say('Enter the song title.', true); $('gpTitle').focus(); return; }
    if (!/^https:\/\/\S+\.\S+$/i.test(link)) { say('Enter the full song link, starting with https://', true); $('gpLink').focus(); return; }
    if (!k) { say('Pick where you want your song shared.', true); return; }
    if (budget() < MIN) { say('The minimum budget is ₦' + MIN + '.', true); $('gpBudget').focus(); return; }
    if (!n) { say('That budget is too small for this type. Raise it a little.', true); $('gpBudget').focus(); return; }
    if (/(https?:\/\/|www\.|\.com\b|\.ng\b|wa\.me|t\.me\/)/i.test(how)) { say('Put links in the song link box, not in your instructions.', true); $('gpHow').focus(); return; }
    if (/\d[\d\s().-]{8,}\d/.test(how)) { say('Phone numbers can\'t go in your instructions.', true); $('gpHow').focus(); return; }
    if (!$('gpAgree').checked) { say('Tick the box to confirm you can promote this song.', true); $('gpAgree').focus(); return; }
    if (!URL_ || !KEY) { say('Payments aren\'t available right now. Try again later.', true); return; }
    store(ME_KEY, { name: name, email: email, phone: phone, artist: artist });

    busy = true; go.disabled = true; say('Getting your payment ready…');
    try {
      var camp = await rpc('dee_promo_create_guest', { p_name: name, p_email: email, p_phone: phone, p_artist: artist, p_kind: k, p_title: title,
        p_link: link, p_caption: caption, p_instructions: how || null, p_budget_kobo: budget() * 100 });
      if (!camp || !camp.id || !camp.key) throw new Error('Your campaign couldn\'t be saved. Try again.');
      n = Number(camp.shares) || n; lab = camp.label || lab;
      var sub = Math.round(Number(camp.price_kobo) / 100);
      var track = location.origin + trackPath(camp.id, camp.key);
      var r = await fetch(URL_ + '/functions/v1/flutterwave-initialize', {
        method: 'POST', headers: { 'Content-Type': 'application/json', apikey: KEY, Authorization: 'Bearer ' + KEY },
        body: JSON.stringify({
          name: name, email: email, country: 'Nigeria', phone: phone, source: 'promo_guest',
          service: SERVICE, service_name: SERVICE, service_slug: SLUG,
          package: n + ' × ' + lab, package_name: n + ' × ' + lab,
          custom_amount: sub, package_amount: sub, service_fee: fee, total_amount: sub + fee, currency: 'NGN', song_title: title,
          details: 'Riseroom promotion campaign\nCampaign ID: ' + camp.id + '\n' + n + ' ' + lab + ' shares\nArtist: ' + (artist || name) +
            '\nSong: ' + title + '\nLink: ' + link + '\nWhatsApp: ' + (phone || 'Not given') + '\nTrack your campaign: ' + track,
          payment_agreement_accepted: true, payment_agreement_version: TERMS
        })
      });
      var raw = await r.text(), d = {};
      try { d = raw ? JSON.parse(raw) : {}; } catch (_) { d = { error: 'The payment server sent an unreadable answer.' }; }
      if (!r.ok) throw new Error(d.error || d.message || ('The payment server answered ' + r.status + '.'));
      var payLink = d.checkout_url || d.payment_link || d.link || (d.data && (d.data.link || d.data.checkout_url));
      var ref = d.tx_ref || d.reference || (d.data && (d.data.tx_ref || d.data.reference));
      if (!payLink || !ref) throw new Error(d.error || 'The payment server did not return a payment.');
      var host = new URL(payLink);
      if (host.protocol !== 'https:' || !/(flutterwave\.com|ravepay\.co)$/i.test(host.hostname)) throw new Error('The payment server returned an unknown payment address.');
      await rpc('dee_promo_attach_order_guest', { p_id: camp.id, p_key: camp.key, p_reference: ref });
      remember({ id: camp.id, key: camp.key, title: title, label: lab, ref: ref, link: payLink, paid: false, t: Date.now() });
      // Card payments come back through /payment-return; this sends them to the tracking page.
      store(RETURN_KEY, { ref: ref, path: trackPath(camp.id, camp.key), t: Date.now() });
      busy = false; go.disabled = false; say('Opening TURBO Pay…');
      var tp = { reference: ref, link: payLink, label: n + ' × ' + lab, returnTo: trackPath(camp.id, camp.key) };
      tp.onClose = function () { msg.className = 'msg'; window.TurboPay.again(msg, tp, 'Payment not finished. Your campaign starts once you pay.'); };
      if (!(window.TurboPay && window.TurboPay.open(tp))) location.assign(payLink);
    } catch (err) {
      busy = false; go.disabled = false;
      say(netMsg(err && err.message) + ' You have not been charged.', true);
    }
  });

  // ---------- tracking page ----------
  async function verify(ref) {
    try {
      var r = await fetch(URL_ + '/functions/v1/flutterwave-verify', {
        method: 'POST', headers: { 'Content-Type': 'application/json', apikey: KEY, Authorization: 'Bearer ' + KEY },
        body: JSON.stringify({ tx_ref: ref, transaction_id: q.get('transaction_id') || undefined })
      });
      var d = await r.json().catch(function () { return {}; });
      return !!(d && d.verified);
    } catch (_) { return null; }
  }

  function trackHtml(t, id, key, note) {
    var st = STATUS[t.status] || [t.status, ''];
    var pct = t.shares ? Math.min(100, Math.round(100 * (t.done || 0) / t.shares)) : 0;
    var words = {
      awaiting_payment: 'This campaign hasn\'t been paid for yet. If you just paid, give it a minute and tap Refresh.',
      pending_review: 'Riseroom is checking your campaign. It goes live soon.',
      active: 'Your campaign is live. Riseroom members are sharing your song now, and every screenshot is checked before it counts.',
      paused: 'Riseroom has paused this campaign for now. Email riseroom.ng@gmail.com if you have questions.',
      completed: 'All your shares are done. Thanks for promoting with Riseroom.',
      needs_attention: 'We\'re checking your payment. If it takes long, email riseroom.ng@gmail.com with your payment reference.',
      cancelled: 'This campaign was cancelled. Email riseroom.ng@gmail.com if you have questions.'
    };
    var local = mine().find(function (c) { return c.id === id; });
    var canPay = t.status === 'awaiting_payment' && local && local.ref && local.link;
    return (note || '') +
      '<div class="gp-track"><span class="chip ' + st[1] + '">' + esc(st[0]) + '</span>' +
      '<h2 style="margin-top:12px">' + esc(t.song_title) + '</h2><p class="by">' + esc(t.artist || '') + ' · ' + esc(t.label) + '</p>' +
      '<div class="count">' + (t.done || 0) + ' <small>of ' + t.shares + ' shares done</small></div>' +
      '<div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="' + t.shares + '" aria-valuenow="' + (t.done || 0) + '" aria-label="Shares done"><i style="width:' + pct + '%"></i></div>' +
      '<p class="say">' + words[t.status] + '</p>' +
      '<p class="meta">' + naira(t.price_kobo) + ' for ' + t.shares + ' shares · started ' + new Date(t.created_at).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' }) + '</p></div>' +
      '<div class="gp-actions">' + (canPay ? '<button type="button" class="pri" data-act="pay">Finish paying</button>' : '') +
      '<button type="button" class="' + (canPay ? 'sec' : 'pri') + '" data-act="copy">Copy tracking link</button>' +
      '<button type="button" class="sec" data-act="refresh">Refresh</button>' +
      '<a class="sec" href="/promote">Promote another song</a></div>' +
      '<p class="note" style="margin-top:14px;text-align:center;color:var(--muted);font-size:13px">Save this page or the link. Anyone with the link can see this campaign\'s progress.</p>';
  }

  async function showTrack(id, key, opts) {
    opts = opts || {};
    $('gpFormView').hidden = true;
    var view = $('gpTrackView'); view.hidden = false;
    document.title = 'Your campaign | Riseroom';
    if (!opts.quiet) view.innerHTML = '<p class="gp-load">' + esc(opts.loading || 'Loading your campaign…') + '</p>';
    var t = null;
    try { t = await rpc('dee_promo_track', { p_id: id, p_key: key }); } catch (e) {
      view.innerHTML = '<div class="gp-warn">' + esc(netMsg(e.message)) + '</div><div class="gp-actions"><button type="button" class="pri" data-act="refresh">Try again</button></div>';
      bind(id, key); return;
    }
    if (!t) {
      view.innerHTML = '<div class="gp-head"><h1>Campaign not found</h1><p>Check that you opened the full tracking link. If you paid, email riseroom.ng@gmail.com with your payment reference.</p></div>' +
        '<div class="gp-actions"><a class="pri" href="/promote">Promote a song</a></div>';
      return;
    }
    if (t.status !== 'awaiting_payment') update(id, { paid: true, title: t.song_title, label: t.label });
    view.innerHTML = trackHtml(t, id, key, opts.note);
    bind(id, key);
  }

  function bind(id, key) {
    var view = $('gpTrackView');
    view.onclick = async function (e) {
      var b = e.target.closest('[data-act]'); if (!b) return;
      var act = b.dataset.act;
      if (act === 'refresh') { b.disabled = true; b.textContent = 'Refreshing…'; await showTrack(id, key, { quiet: true }); }
      if (act === 'copy') {
        var link = location.origin + trackPath(id, key);
        try { await navigator.clipboard.writeText(link); b.textContent = 'Link copied'; }
        catch (_) { window.prompt('Copy your tracking link:', link); }
        setTimeout(function () { b.textContent = 'Copy tracking link'; }, 1800);
      }
      if (act === 'pay') {
        var c = mine().find(function (x) { return x.id === id; });
        if (!c) return;
        store(RETURN_KEY, { ref: c.ref, path: trackPath(id, key), t: Date.now() });
        var tp = { reference: c.ref, link: c.link, label: c.title, returnTo: trackPath(id, key) };
        tp.onClose = function () { showTrack(id, key, { quiet: true }); };
        if (!(window.TurboPay && window.TurboPay.open(tp))) location.assign(c.link);
      }
    };
  }

  // ---------- start ----------
  (async function start() {
    try { if (Object.keys(localStorage).some(function (k) { return /^sb-.*-auth-token$/.test(k); })) { $('gpSigned').hidden = false; $('gpSignLink').textContent = 'My account'; } } catch (_) {}
    var id = q.get('track'), key = q.get('k');
    var ref = q.get('tx_ref');
    if (id && key && /^[0-9a-f-]{36}$/i.test(id) && /^[0-9a-f]{16,64}$/i.test(key)) {
      var note = '';
      if (ref) {
        // Back from paying: confirm the payment first, then show progress.
        history.replaceState(null, '', trackPath(id, key));
        store(RETURN_KEY, null);
        var st = String(q.get('status') || '').toLowerCase();
        if (st && !/^(successful|completed|success)$/.test(st)) {
          note = '<div class="gp-warn">Payment not finished. Nothing was charged for this campaign.</div>';
        } else {
          await showTrack(id, key, { loading: 'Checking your payment…' });
          var ok = await verify(ref);
          if (ok) { update(id, { paid: true }); note = '<div class="gp-paid" role="status">Payment received ✓</div>'; }
          else if (ok === false) note = '<div class="gp-warn">Payment not confirmed yet. If money left your account, don\'t pay again. It shows here once it\'s confirmed. Reference: ' + esc(ref) + '</div>';
          else note = '<div class="gp-warn">Couldn\'t check the payment. Don\'t pay again; tap Refresh in a moment. Reference: ' + esc(ref) + '</div>';
        }
      }
      return showTrack(id, key, { note: note });
    }
    showMine();
    loadForm();
  })();
})();
