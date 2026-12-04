/* Riseroom app by TURBO: paid features, support, receipts and growth features.
   Payments go through TURBO Pay (bank transfer that confirms by itself, or card), exactly like the website.
   The database and payment server decide every price and every naira. */
(function () {
  'use strict';
  var A = window.RRApp;
  if (!A) return;
  var SB = A.SB, IC = A.IC, esc = A.esc, naira = A.naira, $ = A.$;
  function S() { return A.state(); }
  var RETURN = '/app/index.html?pay_return=1';
  var TERMS_V = 'DEE-PAYMENT-TERMS-2026-11-03-v1';
  var cache = {};

  function nm(n) { return '₦' + Number(n || 0).toLocaleString('en-NG'); }
  function rerender() { if (['submit', 'promote', 'pitch', 'distribute', 'passes', 'services', 'support', 'payments', 'home'].indexOf(S().route) >= 0) A.paint(true); }
  function field(id, label, html) { return '<div class="field"><label for="' + id + '">' + label + '</label>' + html + '</div>'; }
  function input(id, ph, extra) { return '<input class="input" id="' + id + '" placeholder="' + esc(ph || '') + '" ' + (extra || '') + '>'; }
  function area(id, ph) { return '<textarea class="input" id="' + id + '" rows="3" placeholder="' + esc(ph || '') + '" style="resize:vertical;min-height:90px"></textarea>'; }
  function check(id, text) { return '<label class="tick" for="' + id + '"><input type="checkbox" id="' + id + '"><span>' + text + '</span></label>'; }
  function val(id) { var e = $(id); return e ? String(e.value || '').trim() : ''; }
  function msg(id, t, kind) { var e = $(id); if (!e) return; e.hidden = !t; e.className = 'msg ' + (kind || 'bad'); e.textContent = t || ''; }
  function busyBtn(id, on, label) { var b = $(id); if (!b) return; b.disabled = on; if (on) { b.dataset.l = b.dataset.l || b.innerHTML; b.innerHTML = '<span class="spin"></span>' + esc(label || 'Please wait…'); } else if (b.dataset.l) { b.innerHTML = b.dataset.l; } }
  function uuid() { try { return crypto.randomUUID(); } catch (_) { return Date.now().toString(36) + Math.random().toString(36).slice(2); } }
  function cleanName(n) { return String(n || 'upload').normalize('NFKD').replace(/[^a-zA-Z0-9._-]/g, '-').slice(-100) || 'upload'; }
  async function token() { var s = await SB.auth.getSession(); var t = s && s.data && s.data.session && s.data.session.access_token; if (!t) throw new Error('Your session has expired. Sign in again.'); return t; }

  // ================= TURBO Pay checkout =================
  async function checkout(body, label, afterRef) {
    var a = S().account || {}, u = S().user || {};
    var payload = Object.assign({
      name: a.display_name || 'Riseroom artist', email: String(u.email || a.email || '').toLowerCase(), artist_email: u.email || a.email,
      artist_account_id: a.id, artist_user_id: u.id, source: 'artist_portal', country: a.country || 'Nigeria', phone: a.phone || '',
      currency: 'NGN', payment_agreement_accepted: true, payment_agreement_version: TERMS_V
    }, body);
    var ctl = new AbortController(), tm = setTimeout(function () { ctl.abort(); }, 25000), r;
    try {
      r = await fetch(window.DEE_SUPABASE_URL.replace(/\/$/, '') + '/functions/v1/flutterwave-initialize', {
        method: 'POST', signal: ctl.signal,
        headers: { 'Content-Type': 'application/json', apikey: window.DEE_SUPABASE_ANON_KEY, Authorization: 'Bearer ' + (await token()) },
        body: JSON.stringify(payload)
      });
    } catch (e) { throw new Error(e && e.name === 'AbortError' ? 'The payment server took too long. You have not been charged. Try again.' : 'We couldn\'t reach the payment server. Check your connection. You have not been charged.'); }
    finally { clearTimeout(tm); }
    var raw = await r.text(), d = {};
    try { d = raw ? JSON.parse(raw) : {}; } catch (_) { d = { error: 'The payment server sent an unreadable answer.' }; }
    if (!r.ok) throw new Error(d.error || d.message || 'Payment could not start.');
    var link = d.checkout_url || d.payment_link || d.link || (d.data && (d.data.link || d.data.checkout_url || d.data.payment_link));
    var ref = d.tx_ref || d.reference || (d.data && (d.data.tx_ref || d.data.reference));
    if (!link || !ref) throw new Error(d.error || 'Payment could not start.');
    var host = ''; try { host = new URL(link).hostname; } catch (_) {}
    if (!/(flutterwave\.com|ravepay\.co)$/i.test(host)) throw new Error('The payment server returned an unknown checkout address. Contact support.');
    if (afterRef) { try { await afterRef(ref); } catch (_) {} }
    try {
      localStorage.setItem('rr-return-to', JSON.stringify({ path: RETURN, t: Date.now(), ref: ref }));
      sessionStorage.setItem('rr-pay-label', label || '');
    } catch (_) {}
    A.closeSheet();
    var ok = false;
    try { ok = !!(window.TurboPay && window.TurboPay.open({ reference: ref, link: link, label: label || 'Riseroom payment', returnTo: RETURN, onClose: function () { S().loadedAt = 0; A.loadAll(true); } })); } catch (_) { ok = false; }
    if (!ok) location.assign(link);
    return ref;
  }

  // After paying, TURBO Pay (or the card page) brings people back here with the order reference.
  async function confirmReturn() {
    var q = new URLSearchParams(location.search);
    var ref = q.get('tx_ref') || q.get('reference');
    if (!ref || !(q.get('pay_return') || q.get('artist_payment_return') || q.get('status'))) return;
    var txid = q.get('transaction_id') || '', st = String(q.get('status') || '').toLowerCase();
    try { history.replaceState(null, '', '/app/index.html'); } catch (_) {}
    var label = ''; try { label = sessionStorage.getItem('rr-pay-label') || ''; localStorage.removeItem('rr-return-to'); } catch (_) {}
    if (st === 'cancelled' || st === 'canceled') { A.openSheet('<h2>Payment cancelled</h2><p class="muted" style="margin:0">No money was taken. You can try again any time.</p><button class="btn line" data-close>OK</button>'); return; }
    A.openSheet('<div class="done"><span class="spin" style="width:40px;height:40px;border-width:4px;color:var(--gold)"></span><h2>Confirming your payment</h2><p class="muted" style="margin:0">This usually takes a few seconds.</p></div>');
    var ok = false, u = S().user || {}, a = S().account || {};
    try {
      var tk = await token();
      for (var i = 0; txid && i < 4 && !ok; i++) {
        var r = await fetch(window.DEE_SUPABASE_URL.replace(/\/$/, '') + '/functions/v1/flutterwave-verify', {
          method: 'POST', headers: { 'Content-Type': 'application/json', apikey: window.DEE_SUPABASE_ANON_KEY, Authorization: 'Bearer ' + tk },
          body: JSON.stringify({ tx_ref: ref, transaction_id: txid, source: 'artist_portal', artist_account_id: a.id, artist_user_id: u.id, email: String(u.email || a.email || '').toLowerCase() })
        });
        var p = await r.json().catch(function () { return {}; });
        if (r.ok && p.verified === true) ok = true;
        else if ([400, 401, 403, 404].indexOf(r.status) >= 0) break;
        else await new Promise(function (res) { setTimeout(res, 1200 * (i + 1)); });
      }
      for (var j = 0; j < 10 && !ok; j++) {
        var h = await A.soft(SB.rpc('dee_artist_get_my_payment_history'));
        var rows = Array.isArray(h) ? h : (h && Array.isArray(h.orders) ? h.orders : []);
        var hit = rows.find(function (x) { return [x.reference, x.payment_reference, x.tx_ref].indexOf(ref) >= 0; });
        if (hit && String(hit.payment_status || hit.status || '').toLowerCase() === 'paid') ok = true;
        else await new Promise(function (res) { setTimeout(res, 2000); });
      }
    } catch (_) {}
    S().loadedAt = 0; A.loadAll(true);
    if (ok) {
      A.openSheet('<div class="done"><span class="ck">' + IC.tick + '</span><h2>Payment received</h2><p class="muted" style="margin:0;line-height:1.5">' + esc(label ? label + ' is paid.' : 'Your payment is confirmed.') + ' A receipt is in Payments &amp; receipts.</p><button class="btn gold" data-close>Done</button></div>');
      try { navigator.vibrate && navigator.vibrate([30, 40, 60]); } catch (_) {}
    } else {
      A.openSheet('<h2>Still confirming</h2><p class="muted" style="margin:0;line-height:1.5">Your payment is being confirmed by TURBO Pay. If money left your account, don\'t pay again: it will show in Payments &amp; receipts shortly.</p><button class="btn line" data-close>OK</button>');
    }
  }

  // ================= Uploads with progress =================
  function upload(bucket, path, file, ctype, onProgress) {
    return token().then(function (tk) {
      return new Promise(function (res, rej) {
        var x = new XMLHttpRequest();
        x.open('POST', window.DEE_SUPABASE_URL + '/storage/v1/object/' + bucket + '/' + path.split('/').map(encodeURIComponent).join('/'));
        x.setRequestHeader('Authorization', 'Bearer ' + tk); x.setRequestHeader('apikey', window.DEE_SUPABASE_ANON_KEY);
        x.setRequestHeader('x-upsert', 'false'); x.setRequestHeader('Content-Type', ctype); x.setRequestHeader('cache-control', 'max-age=3600');
        x.upload.onprogress = function (e) { if (e.lengthComputable && onProgress) onProgress(e.loaded); };
        x.onload = function () { if (x.status >= 200 && x.status < 300) res(path); else { var m = ''; try { m = JSON.parse(x.responseText).message; } catch (_) {} rej(new Error('Upload failed' + (m ? ': ' + m : '') + '. Check your connection and try again.')); } };
        x.onerror = function () { rej(new Error('Upload failed. Check your connection and try again.')); };
        x.send(file);
      });
    });
  }
  function bar(id) { return '<div class="prog" id="' + id + '" hidden><i style="width:0%"></i></div>'; }
  function setBar(id, done, total) { var b = $(id); if (!b) return; b.hidden = false; b.firstElementChild.style.width = Math.round(done / Math.max(1, total) * 100) + '%'; }
  function filePick(id, label, accept, multiple) {
    return '<label class="filepick press" for="' + id + '"><span class="qi">' + IC.upload + '</span><span class="grow"><b>' + label + '</b><span class="muted small ellip" id="' + id + 'N">Tap to choose</span></span></label><input type="file" id="' + id + '" accept="' + accept + '"' + (multiple ? ' multiple' : '') + ' hidden>';
  }
  function bindPick(id, fmt) {
    var e = $(id); if (!e) return;
    e.onchange = function () { var f = Array.prototype.slice.call(e.files || []); var n = $(id + 'N'); if (n) n.textContent = f.length ? (fmt ? fmt(f) : f.map(function (x) { return x.name; }).join(', ')) : 'Tap to choose'; };
  }

  // ================= Submit a song =================
  var subType = 'single';
  A.view('submit', function () {
    var album = subType === 'album', price = album ? 5000 : 1500;
    return A.head('Submit a song') +
      '<section class="hero"><p class="lbl">Get heard</p><h2 style="font-size:24px">' + (album ? 'Album · up to 4 songs' : 'Single · 1 song') + '</h2><p style="margin:0;color:#dbe4f3;line-height:1.5">DEE RECORDS reviews your release. Once approved it goes into Listen &amp; Earn, where real listeners play it.</p>' +
      '<div class="between"><span class="amt" style="font-size:30px">' + nm(price + 50) + '</span><span class="badge">' + nm(price) + ' + ₦50 fee</span></div></section>' +
      '<div class="seg"><button type="button" data-st="single" aria-selected="' + !album + '">Single</button><button type="button" data-st="album" aria-selected="' + album + '">Album</button></div>' +
      '<form id="subForm" class="card" novalidate style="gap:14px">' +
        field('sTitle', album ? 'Album title' : 'Song title', input('sTitle', album ? 'Album name' : 'Song name', 'maxlength="180"')) +
        field('sGenre', 'Genre', input('sGenre', 'Afrobeats, Gospel, Amapiano…', 'maxlength="80"')) +
        field('sDate', 'Preferred release date (optional)', input('sDate', '', 'type="date"')) +
        (album ? filePick('sAudio', 'Songs (1 to 4) · MP3, WAV or M4A', '.mp3,.wav,.m4a,audio/*', true) : filePick('sAudio', 'Song file · MP3, WAV or M4A, up to 50 MB', '.mp3,.wav,.m4a,audio/*')) +
        filePick('sArt', 'Cover art · JPG or PNG, up to 8 MB', 'image/jpeg,image/png,image/webp') +
        field('sNotes', 'Notes for the review team (optional)', area('sNotes', 'Anything we should know')) +
        '<details class="more"><summary>Add your links (optional)</summary>' + field('sSp', 'Spotify', input('sSp', 'https://…', 'inputmode="url"')) + field('sAm', 'Audiomack', input('sAm', 'https://…', 'inputmode="url"')) + field('sYt', 'YouTube', input('sYt', 'https://…', 'inputmode="url"')) + '</details>' +
        check('sRights', 'I own or control the rights to this music and artwork.') + check('sTerms', 'I accept the <a href="/artist-policies.html">payment terms</a>.') +
        bar('sBar') + '<p class="msg bad" id="sMsg" hidden></p>' +
        '<button type="submit" class="btn gold press" id="sGo">Upload and pay ' + nm(price + 50) + '</button>' +
        '<p class="turbo">' + IC.shield + '<span>Paid securely with <b>TURBO Pay</b>: bank transfer that confirms by itself, or card.</span></p>' +
      '</form>';
  }, function () {
    document.querySelectorAll('[data-st]').forEach(function (b) { b.onclick = function () { subType = b.dataset.st; A.paint(true); }; });
    bindPick('sAudio', function (f) { return f.length > 1 ? f.length + ' songs: ' + f.map(function (x) { return x.name; }).join(', ') : f[0].name; });
    bindPick('sArt');
    $('subForm').onsubmit = function (e) { e.preventDefault(); submitSong(); };
  });

  async function submitSong() {
    var album = subType === 'album', title = val('sTitle');
    var tracks = Array.prototype.slice.call(($('sAudio').files) || []), art = ($('sArt').files || [])[0];
    var fail = function (t) { msg('sMsg', t); busyBtn('sGo', false); };
    if (title.length < 1) return fail(album ? 'Add the album title.' : 'Add the song title.');
    if (!tracks.length) return fail(album ? 'Choose 1 to 4 song files.' : 'Choose your song file.');
    if (album && tracks.length > 4) return fail('An album holds up to 4 songs.');
    if (!album) tracks = tracks.slice(0, 1);
    if (!art) return fail('Choose your cover art.');
    var badA = tracks.find(function (f) { return !/\.(mp3|wav|m4a)$/i.test(f.name) || f.size > 50 * 1024 * 1024 || f.size <= 0; });
    if (badA) return fail(badA.size > 50 * 1024 * 1024 ? badA.name + ' is over 50 MB.' : badA.name + ' isn\'t an MP3, WAV or M4A file.');
    if (!/\.(jpe?g|png|webp)$/i.test(art.name) || art.size > 8 * 1024 * 1024) return fail('Cover art must be JPG, PNG or WebP, up to 8 MB.');
    if (!$('sRights').checked) return fail('Confirm you own or control the rights to this music.');
    if (!$('sTerms').checked) return fail('Accept the payment terms to continue.');
    var links = [['spotify', val('sSp')], ['audiomack', val('sAm')], ['youtube', val('sYt')]].filter(function (x) { return x[1]; }).map(function (x) { return { type: x[0], url: x[1] }; });
    if (links.some(function (x) { return !/^https:\/\//i.test(x.url); })) return fail('Links must start with https://');
    msg('sMsg', ''); busyBtn('sGo', true, 'Uploading…');
    var uid = S().user.id, total = tracks.concat([art]).reduce(function (a, f) { return a + f.size; }, 0), done = {};
    var prog = function (k) { return function (n) { done[k] = n; setBar('sBar', Object.keys(done).reduce(function (a, x) { return a + done[x]; }, 0), total); }; };
    var ctA = function (f) { var e = f.name.split('.').pop().toLowerCase(); return { mp3: 'audio/mpeg', wav: 'audio/wav', m4a: 'audio/mp4' }[e] || f.type || 'audio/mpeg'; };
    var ctI = function (f) { var e = f.name.split('.').pop().toLowerCase(); return { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' }[e] || f.type || 'image/jpeg'; };
    try {
      var paths = await Promise.all(tracks.map(function (f, i) { return upload('dee-artist-portal', uid + '/' + uuid() + '-' + cleanName(f.name), f, ctA(f), prog('a' + i)); }));
      var artPath = await upload('dee-artist-portal', uid + '/' + uuid() + '-' + cleanName(art.name), art, ctI(art), prog('art'));
      busyBtn('sGo', true, 'Opening TURBO Pay…');
      var a = S().account || {}, sub = album ? 5000 : 1500, genre = val('sGenre'), date = val('sDate'), notes = val('sNotes');
      var trackTitle = function (f) { return f.name.replace(/\.[^.]+$/, '').replace(/[\r\n]+/g, ' ').trim().slice(0, 180) || 'Track'; };
      var details = ['Artist portal release submission', 'Artist account: ' + a.id, 'Auth user: ' + uid, 'Artist: ' + (a.display_name || 'Artist'), 'Song: ' + title, 'Genre: ' + genre, 'Preferred release date: ' + (date || 'Not specified')]
        .concat(album ? ['Release type: Album', 'Album: ' + title] : ['Release type: Single'])
        .concat(tracks.reduce(function (acc, f, i) { return acc.concat(['Track title: ' + (album ? trackTitle(f) : title), 'Audio storage path: ' + paths[i]]); }, []))
        .concat(['Artwork storage path: ' + artPath, 'Audio filename: ' + tracks.map(function (f) { return f.name; }).join(', '), 'Artwork filename: ' + art.name, 'Review notes: ' + (notes || 'None'), 'Artist links: ' + (links.map(function (x) { return x.type + ' ' + x.url; }).join(', ') || 'None'), 'Submitted from: Riseroom app']).join('\n');
      await checkout({
        service: 'Artist Submission', service_name: 'Artist Submission', service_slug: album ? 'artist-album-submission' : 'artist-submission',
        package: 'Music submission', package_name: 'Music submission', custom_amount: sub, package_amount: sub, service_fee: 50, total_amount: sub + 50,
        song_title: title, rights_confirmed: true, genre: genre, release_date: date || null, private_listening_link: null, notes: notes || null,
        audio_path: paths[0], artwork_path: artPath, audio_filename: tracks[0].name, artwork_filename: art.name, details: details, promo_links: [], social_links: links
      }, (album ? 'Album' : 'Song') + ' submission: ' + title);
      busyBtn('sGo', false);
    } catch (e) { fail(A.safeMsg(e) + ' Your files may already be saved; check My music before trying again.'); }
  }

  // ================= Promote a song =================
  var PSTAT = { pending_review: ['Being reviewed', 'review'], active: ['Live', 'live'], paused: ['Paused', 'review'], completed: ['Finished', 'live'], awaiting_payment: ['Not paid yet', 'pay'], needs_attention: ['Being checked', 'review'], cancelled: ['Cancelled', 'bad'] };
  var pr = { prices: null, mine: null, kind: '', budget: 1000, spend: null };
  async function loadPromo() {
    var r = await Promise.all([A.soft(SB.rpc('dee_promo_prices')), A.soft(SB.rpc('dee_promo_mine')), A.soft(SB.rpc('dee_balance_summary'))]);
    pr.prices = r[0] || []; pr.mine = r[1] || []; pr.spend = r[2] && r[2].spendable_kobo != null ? Number(r[2].spendable_kobo) : null;
    if (!pr.kind && pr.prices[0]) pr.kind = pr.prices[0].kind;
    if (S().route === 'promote') A.paint(true);
  }
  function prPrice() { var p = (pr.prices || []).find(function (x) { return x.kind === pr.kind; }); return p ? Number(p.price_kobo) : 0; }
  function prShares() { var p = prPrice(); return p ? Math.floor(pr.budget * 100 / p) : 0; }
  A.view('promote', function () {
    if (pr.prices == null) { loadPromo(); return A.head('Promote a song', true) + A.skel(4); }
    var n = prShares(), sub = n * prPrice() / 100;
    var quick = [500, 1000, 2000, 5000, 10000];
    return A.head('Promote a song', true) +
      '<section class="hero"><p class="lbl">Real people share your song</p><h2 style="font-size:23px">On WhatsApp, X, Instagram, Facebook, Telegram and TikTok</h2><p style="margin:0;color:#dbe4f3">From ₦500. Each share is checked before it counts.</p></section>' +
      (pr.prices.length ? '<form id="prForm" class="card" novalidate style="gap:14px">' +
        field('prTitle', 'Song title', input('prTitle', 'Your song', 'maxlength="120"')) +
        field('prLink', 'Song link', input('prLink', 'https://…', 'inputmode="url"')) +
        '<div class="field"><label>Where to share</label><div class="pills" style="flex-wrap:wrap">' + pr.prices.map(function (p) { return '<button type="button" class="pill" data-pk="' + esc(p.kind) + '" aria-pressed="' + (pr.kind === p.kind) + '">' + esc(p.label) + ' · ' + naira(p.price_kobo) + '</button>'; }).join('') + '</div></div>' +
        '<div class="field"><label for="prBudget">Budget</label><div class="pills">' + quick.map(function (q) { return '<button type="button" class="pill" data-pb="' + q + '" aria-pressed="' + (pr.budget === q) + '">' + nm(q) + '</button>'; }).join('') + '</div>' + input('prBudget', 'Or type an amount', 'type="number" inputmode="numeric" min="500" value="' + pr.budget + '"') + '</div>' +
        '<div class="kv big" style="padding:6px 2px"><span>' + (n ? n + ' shares' : 'Raise the budget') + '</span><span style="color:var(--gold)">' + nm(Math.round(sub)) + '</span></div>' +
        field('prCap', 'Caption (optional)', input('prCap', 'What people should say', 'maxlength="200"')) +
        field('prHow', 'Instructions (optional)', area('prHow', 'No links or phone numbers here')) +
        check('prAgree', 'I own this song or have permission to promote it.') +
        '<p class="msg bad" id="prMsg" hidden></p>' +
        (pr.spend != null ? '<button type="button" class="btn dark press" id="prWal">Pay from wallet · ' + nm(Math.round(sub)) + '<span class="muted small" style="margin-left:6px">(you have ' + naira(pr.spend) + ')</span></button>' : '') +
        '<button type="submit" class="btn gold press" id="prGo">Pay ' + nm(Math.round(sub) + 50) + ' with TURBO Pay</button></form>'
        : '<div class="soon"><span class="badge">Coming soon</span><h2>Promotion campaigns</h2><p class="muted" style="margin:0">Check back shortly.</p></div>') +
      (pr.mine && pr.mine.length ? '<h2 style="font-size:18px">Your campaigns</h2>' + pr.mine.map(function (c) {
        var st = PSTAT[c.status] || [c.status, 'review'], pct = c.shares ? Math.min(100, Math.round(100 * (c.done || 0) / c.shares)) : 0;
        return '<div class="card" style="gap:8px"><div class="between"><b class="ellip">' + esc(c.song_title) + '</b><span class="tag ' + st[1] + '">' + esc(st[0]) + '</span></div><div class="prog"><i style="width:' + pct + '%"></i></div><span class="muted small">' + esc(c.label || '') + ' · ' + (c.done || 0) + ' of ' + c.shares + ' shares · ' + naira(c.price_kobo) + '</span></div>';
      }).join('') : '');
  }, function () {
    document.querySelectorAll('[data-pk]').forEach(function (b) { b.onclick = function () { keep(); pr.kind = b.dataset.pk; A.paint(true); restore(); }; });
    document.querySelectorAll('[data-pb]').forEach(function (b) { b.onclick = function () { keep(); pr.budget = Number(b.dataset.pb); A.paint(true); restore(); }; });
    var bi = $('prBudget'); if (bi) bi.onchange = function () { keep(); pr.budget = Math.max(0, Math.floor(Number(bi.value) || 0)); A.paint(true); restore(); };
    var f = $('prForm'); if (!f) return;
    f.onsubmit = function (e) { e.preventDefault(); promote(false); };
    var w = $('prWal'); if (w) w.onclick = function () { promote(true); };
  });
  var prDraft = {};
  function keep() { ['prTitle', 'prLink', 'prCap', 'prHow'].forEach(function (k) { prDraft[k] = val(k); }); prDraft.agree = $('prAgree') && $('prAgree').checked; }
  function restore() { ['prTitle', 'prLink', 'prCap', 'prHow'].forEach(function (k) { if ($(k) && prDraft[k]) $(k).value = prDraft[k]; }); if ($('prAgree')) $('prAgree').checked = !!prDraft.agree; }
  async function promote(fromWallet) {
    var title = val('prTitle'), link = val('prLink'), how = val('prHow'), n = prShares();
    var fail = function (t) { msg('prMsg', t); busyBtn('prGo', false); busyBtn('prWal', false); };
    if (title.length < 2) return fail('Enter the song title.');
    if (!/^https:\/\/\S+\.\S+$/i.test(link)) return fail('Enter the full song link, starting with https://');
    if (!pr.kind) return fail('Pick where you want your song shared.');
    if (pr.budget < 500) return fail('The minimum budget is ₦500.');
    if (!n) return fail('That budget is too small for this type. Raise it a little.');
    if (/(https?:\/\/|www\.|\.com\b|\.ng\b|wa\.me|t\.me\/)/i.test(how)) return fail('Put links in the song link box, not in your instructions.');
    if (/\d[\d\s().-]{8,}\d/.test(how)) return fail('Phone numbers can\'t go in your instructions.');
    if (!$('prAgree').checked) return fail('Tick the box to confirm you can promote this song.');
    msg('prMsg', ''); busyBtn(fromWallet ? 'prWal' : 'prGo', true, 'Getting it ready…');
    try {
      var camp = await A.rpc('dee_promo_create_budget', { p_kind: pr.kind, p_title: title, p_link: link, p_caption: val('prCap'), p_budget_kobo: pr.budget * 100, p_instructions: how || null });
      var sub = Math.round(Number(camp.price_kobo) / 100), shares = Number(camp.shares) || n;
      var label = (pr.prices.find(function (x) { return x.kind === pr.kind; }) || {}).label || '';
      if (fromWallet) {
        await A.rpc('dee_promo_pay_with_balance', { p_id: camp.id });
        prDraft = {}; A.toast('Paid from your wallet. Your campaign is live.'); S().loadedAt = 0; A.loadAll(true); pr.prices = null; loadPromo();
        return;
      }
      await checkout({
        service: 'Riseroom promotion campaign', service_name: 'Riseroom promotion campaign', service_slug: 'promo-campaign',
        package: shares + ' × ' + label, package_name: shares + ' × ' + label, custom_amount: sub, package_amount: sub, service_fee: 50, total_amount: sub + 50, song_title: title,
        details: 'Promotion campaign\nCampaign ID: ' + camp.id + '\n' + shares + ' ' + label + ' shares\nSong: ' + title + '\nLink: ' + link
      }, 'Promotion: ' + title, function (ref) { return A.rpc('dee_promo_attach_order', { p_id: camp.id, p_reference: ref }); });
      prDraft = {}; busyBtn('prGo', false);
    } catch (e) { fail(A.safeMsg(e)); }
  }

  // ================= Artist passes =================
  var pass = { data: undefined };
  A.view('passes', function () {
    if (pass.data === undefined) { pass.data = null; A.soft(SB.rpc('dee_artist_my_pass')).then(function (d) { pass.data = d || false; if (S().route === 'passes') A.paint(true); }); }
    var p = pass.data;
    return A.head('Artist passes', true) +
      (p ? '<section class="hero"><p class="lbl">Your pass</p><h2 style="font-size:24px">' + (p.plan === 'annual' ? 'Annual pass · 30% off' : 'Monthly pass · 10% off') + '</h2><p style="margin:0;color:#dbe4f3">Active until ' + esc(p.expires_at ? new Date(p.expires_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—') + '</p></section>'
         : '<p class="muted" style="margin:0">Save on every DEE RECORDS service. Renewal is manual, so you\'re never charged automatically.</p>') +
      planCard('monthly', 'Monthly pass', '₦2,500', 'per month', ['10% off every DEE RECORDS service', 'Priority review', 'Renew when you want']) +
      planCard('annual', 'Annual pass', '₦20,000', 'per year', ['30% off every DEE RECORDS service', 'Priority review', 'Best value: save ₦10,000']) +
      '<p class="msg bad" id="paMsg" hidden></p>';
  }, function () {
    document.querySelectorAll('[data-plan]').forEach(function (b) {
      b.onclick = async function () {
        var plan = b.dataset.plan, label = plan === 'annual' ? 'Annual artist pass' : 'Monthly artist pass';
        b.disabled = true; b.innerHTML = '<span class="spin"></span>Opening TURBO Pay…';
        try { await checkout({ service: label, service_name: label, service_slug: plan === 'annual' ? 'artist-pass-annual' : 'artist-pass-monthly', details: 'Riseroom app ' + label + ' purchase. Renewal is manual.' }, label); }
        catch (e) { msg('paMsg', A.safeMsg(e)); }
        b.disabled = false; b.textContent = 'Get ' + (plan === 'annual' ? 'annual' : 'monthly') + ' pass';
      };
    });
  });
  function planCard(id, name, price, per, perks) {
    return '<section class="card" style="gap:12px"><div class="between"><h2>' + name + '</h2>' + (id === 'annual' ? '<span class="tag pay">Best value</span>' : '') + '</div><p style="margin:0"><b style="font-family:var(--display);font-size:30px">' + price + '</b> <span class="muted">' + per + ' + ₦50 fee</span></p>' +
      perks.map(function (x) { return '<div class="row small" style="gap:10px"><span class="ok">' + IC.up.replace('width="18" height="18"', 'width="14" height="14"') + '</span>' + x + '</div>'; }).join('') +
      '<button class="btn ' + (id === 'annual' ? 'gold' : 'dark') + ' press" data-plan="' + id + '">Get ' + (id === 'annual' ? 'annual' : 'monthly') + ' pass</button></section>';
  }

  // ================= Playlist pitching =================
  var PITCH = [[200, '₦200 — Basic Pitch'], [500, '₦500 — 2 submissions'], [750, '₦750 — 2–3 submissions'], [1000, '₦1,000 — 3–4 submissions']], pitchAmt = 500;
  var GENRES = ['Afrobeats', 'Amapiano', 'Gospel', 'Hip-Hop / Rap', 'R&B / Soul', 'Highlife', 'Street Pop', 'Reggae / Dancehall', 'Fuji / Juju', 'Other'];
  A.view('pitch', function () {
    var a = S().account || {};
    return A.head('Playlist pitching', true) +
      '<p class="muted" style="margin:0;line-height:1.5">We pitch your song to playlist curators. The fee pays for the pitching work; placement isn\'t guaranteed.</p>' +
      '<div class="field"><label>Package</label><div class="pills" style="flex-wrap:wrap">' + PITCH.map(function (p) { return '<button type="button" class="pill" data-pa="' + p[0] + '" aria-pressed="' + (pitchAmt === p[0]) + '">' + p[1] + '</button>'; }).join('') + '</div></div>' +
      '<form id="piForm" class="card" novalidate style="gap:14px">' +
        field('piName', 'Artist name', input('piName', 'Your artist name', 'value="' + esc(a.display_name || '') + '"')) +
        field('piSong', 'Song title', input('piSong', 'Song name')) + field('piLink', 'Song link', input('piLink', 'https://…', 'inputmode="url"')) +
        field('piGenre', 'Genre', '<select class="input" id="piGenre">' + GENRES.map(function (g) { return '<option>' + g + '</option>'; }).join('') + '</select>') +
        field('piPref', 'Preferred playlists', '<select class="input" id="piPref"><option>New music</option><option>Genre playlists</option><option>Mood and chill</option><option>Party and workout</option><option>Gospel and worship</option></select>') +
        field('piNotes', 'Notes (optional)', area('piNotes', 'Anything curators should know')) +
        check('piAgree', 'I accept the playlist pitching terms. Placement isn\'t guaranteed.') +
        '<p class="msg bad" id="piMsg" hidden></p><button type="submit" class="btn gold press" id="piGo">Pay ' + nm(pitchAmt + 50) + ' with TURBO Pay</button></form>';
  }, function () {
    document.querySelectorAll('[data-pa]').forEach(function (b) { b.onclick = function () { pitchAmt = Number(b.dataset.pa); var g = $('piGo'); if (g) g.textContent = 'Pay ' + nm(pitchAmt + 50) + ' with TURBO Pay'; document.querySelectorAll('[data-pa]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); }; });
    $('piForm').onsubmit = async function (e) {
      e.preventDefault();
      var name = val('piName'), song = val('piSong'), link = val('piLink');
      var fail = function (t) { msg('piMsg', t); busyBtn('piGo', false); };
      if (name.length < 2 || song.length < 1) return fail('Add your artist name and song title.');
      if (!/^https:\/\/\S+\.\S+$/i.test(link)) return fail('Add the song link, starting with https://');
      if (!$('piAgree').checked) return fail('Accept the playlist pitching terms to continue.');
      busyBtn('piGo', true, 'Opening TURBO Pay…');
      var a = S().account || {}, u = S().user || {}, label = (PITCH.find(function (p) { return p[0] === pitchAmt; }) || [0, ''])[1];
      var details = ['Artist Portal playlist pitching order', 'Artist account ID: ' + a.id, 'Authenticated user ID: ' + u.id, 'Artist: ' + name, 'Artist email: ' + (u.email || a.email), 'Song title: ' + song, 'Song link: ' + link, 'Genre: ' + val('piGenre'), 'Preferred playlist type: ' + val('piPref'), 'Placement notes: ' + (val('piNotes') || 'None'), 'Package amount: NGN ' + pitchAmt.toFixed(2), 'Service fee: NGN 50.00', 'Total payable: NGN ' + (pitchAmt + 50).toFixed(2), 'Ordered from: Riseroom app'].join('\n');
      try {
        await checkout({ name: name, service: 'Playlist Pitching', service_name: 'Playlist Pitching', service_slug: 'playlist-pitching', package: label, package_name: label, custom_amount: pitchAmt, package_amount: pitchAmt, service_fee: 50, total_amount: pitchAmt + 50, song_title: song, genre: val('piGenre'), playlist_preferences: val('piPref'), placement_notes: val('piNotes'), details: details }, 'Playlist pitching: ' + song);
        busyBtn('piGo', false);
      } catch (er) { fail(A.safeMsg(er)); }
    };
  });

  // ================= Distribution =================
  var DSLUG = { single: 'distribution-single', ep: 'distribution-ep', album: 'distribution-album' }, DDEF = { single: 500000, ep: 1200000, album: 2000000 };
  var DMAX = { single: 1, ep: 6, album: 15 }, DNAME = { single: 'Single', ep: 'EP', album: 'Album' };
  var PLAT = ['Spotify', 'Apple Music', 'Boomplay', 'Audiomack', 'YouTube Music', 'Deezer', 'TikTok', 'Amazon Music'];
  var DSTEP = { requested: 'Requested', contacted: 'Contacted', approved: 'Approved', in_progress: 'Preparing', live: 'Live', declined: 'Declined' };
  var dist = { type: 'single', pk: null, mine: null };
  async function loadDist() {
    var r = await Promise.all([A.soft(SB.from('dee_service_catalog').select('slug,name,base_price_kobo').in('slug', Object.keys(DSLUG).map(function (k) { return DSLUG[k]; })).eq('is_active', true)), A.soft(SB.rpc('dee_my_distribution_requests'))]);
    dist.pk = {}; (r[0] || []).forEach(function (x) { if (Number(x.base_price_kobo) > 0) dist.pk[x.slug] = x; });
    dist.mine = r[1] || [];
    if (S().route === 'distribute') A.paint(true);
  }
  function dPrice(t) { var p = dist.pk && dist.pk[DSLUG[t]]; return p ? Number(p.base_price_kobo) : DDEF[t]; }
  A.view('distribute', function () {
    if (dist.pk == null) { loadDist(); return A.head('Distribution', true) + A.skel(4); }
    var t = dist.type;
    return A.head('Distribution', true) +
      '<section class="hero"><p class="lbl">Get on every major store</p><h2 style="font-size:23px">Spotify, Apple Music, Boomplay, Audiomack and more</h2><p style="margin:0;color:#dbe4f3">DEE RECORDS prepares and sends your release. You keep your rights.</p></section>' +
      '<div class="seg" style="grid-template-columns:repeat(3,1fr)">' + ['single', 'ep', 'album'].map(function (k) { return '<button type="button" data-dt="' + k + '" aria-selected="' + (t === k) + '">' + DNAME[k] + '<br><small style="font-weight:600;opacity:.8">' + naira(dPrice(k)) + '</small></button>'; }).join('') + '</div>' +
      '<form id="dForm" class="card" novalidate style="gap:14px">' +
        field('dTitle', 'Release title', input('dTitle', 'Title', 'maxlength="160"')) + field('dFeat', 'Featured artists (optional)', input('dFeat', 'feat. …')) +
        field('dGenre', 'Genre', input('dGenre', 'Afrobeats…')) + field('dLang', 'Language', input('dLang', 'English, Yoruba, Pidgin…')) +
        field('dDate', 'Release date (optional)', input('dDate', '', 'type="date"')) + check('dExp', 'This release has explicit lyrics') +
        filePick('dAudio', 'Song files (up to ' + DMAX[t] + ')', '.mp3,.wav,.flac,.m4a,audio/*', DMAX[t] > 1) + filePick('dArt', 'Cover art (3000×3000 best)', 'image/*') +
        '<div class="field"><label>Stores</label><div class="pills" style="flex-wrap:wrap">' + PLAT.map(function (p) { return '<label class="pill" style="display:inline-flex;gap:6px;align-items:center"><input type="checkbox" value="' + p + '" checked class="dPlat">' + p + '</label>'; }).join('') + '</div></div>' +
        field('dWa', 'WhatsApp number', input('dWa', '0803 123 4567', 'type="tel" inputmode="tel"')) + field('dNotes', 'Notes (optional)', area('dNotes', '')) +
        bar('dBar') + '<p class="msg bad" id="dMsg" hidden></p><button type="submit" class="btn gold press" id="dGo">Send and pay ' + naira(dPrice(t) + 5000) + '</button></form>' +
      (dist.mine && dist.mine.length ? '<h2 style="font-size:18px">Your releases</h2>' + dist.mine.map(function (r) {
        var unpaid = !r.paid && ['declined', 'live'].indexOf(r.status) < 0;
        return '<div class="card" style="gap:8px"><div class="between"><b class="ellip">' + esc(r.release_title) + '</b><span class="tag ' + (r.status === 'live' ? 'live' : r.status === 'declined' ? 'bad' : 'review') + '">' + esc(DSTEP[r.status] || r.status) + '</span></div>' +
          (r.admin_note ? '<span class="muted small">' + esc(r.admin_note) + '</span>' : '') + (r.store_link && /^https:\/\//.test(r.store_link) ? '<a href="' + esc(r.store_link) + '" target="_blank" rel="noopener">Listen on the stores</a>' : '') +
          (r.paid ? '<span class="ok small">Paid</span>' : unpaid ? '<button class="btn dark press" data-dpay="' + esc(r.package_slug || DSLUG[r.release_type] || DSLUG.single) + '" data-dtt="' + esc(r.release_title) + '">Pay ' + naira(dPrice(r.release_type || 'single') + 5000) + ' with TURBO Pay</button>' : '') + '</div>';
      }).join('') : '');
  }, function () {
    document.querySelectorAll('[data-dt]').forEach(function (b) { b.onclick = function () { dist.type = b.dataset.dt; A.paint(true); }; });
    bindPick('dAudio'); bindPick('dArt');
    document.querySelectorAll('[data-dpay]').forEach(function (b) { b.onclick = function () { b.disabled = true; distPay(b.dataset.dpay, b.dataset.dtt).catch(function (e) { A.toast(A.safeMsg(e)); b.disabled = false; }); }; });
    $('dForm').onsubmit = function (e) { e.preventDefault(); sendDist(); };
  });
  function distPay(slug, title) {
    var t = Object.keys(DSLUG).find(function (k) { return DSLUG[k] === slug; }) || 'single', amount = dPrice(t) / 100;
    var name = (dist.pk && dist.pk[slug] && dist.pk[slug].name) || ('Distribution – ' + DNAME[t]), a = S().account || {}, u = S().user || {};
    return checkout({ service: name, service_name: name, service_slug: slug, package: name, package_name: name, custom_amount: amount, package_amount: amount, service_fee: 50, total_amount: amount + 50, song_title: title || '',
      details: ['Distribution order from the Riseroom app', 'Release: ' + (title || ''), 'Package: ' + DNAME[t], 'Artist: ' + (a.display_name || ''), 'Artist email: ' + (u.email || a.email)].join('\n') }, 'Distribution: ' + title);
  }
  async function sendDist() {
    var t = dist.type, title = val('dTitle'), auds = Array.prototype.slice.call($('dAudio').files || []), art = ($('dArt').files || [])[0];
    var fail = function (m) { msg('dMsg', m); busyBtn('dGo', false); };
    if (title.length < 1) return fail('Add the release title.');
    if (auds.length > DMAX[t]) return fail('A ' + DNAME[t] + ' holds up to ' + DMAX[t] + ' songs.');
    var plats = Array.prototype.map.call(document.querySelectorAll('.dPlat:checked'), function (x) { return x.value; });
    if (!plats.length) return fail('Choose at least one store.');
    busyBtn('dGo', true, 'Uploading…');
    var list = auds.concat(art ? [art] : []), total = list.reduce(function (a, f) { return a + f.size; }, 0) || 1, done = 0;
    var up = async function (f) {
      var ext = (f.name.match(/\.([a-z0-9]{2,4})$/i) || [, 'bin'])[1].toLowerCase(), base = f.name.replace(/\.[^.]+$/, '').replace(/[^A-Za-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'file';
      var path = 'incoming/' + uuid() + '/' + base + '.' + ext;
      var r = await SB.storage.from('distribution-uploads').upload(path, f, { contentType: f.type || undefined, upsert: false });
      if (r.error) throw new Error('Could not upload ' + f.name + '. Check your connection and try again.');
      done += f.size; setBar('dBar', done, total); return path;
    };
    try {
      var audio_paths = []; for (var i = 0; i < auds.length; i++) audio_paths.push(await up(auds[i]));
      var art_path = art ? await up(art) : null;
      busyBtn('dGo', true, 'Saving your release…');
      var p = { release_type: t, track_count: Math.max(auds.length, 1), release_title: title, featured: val('dFeat'), genre: val('dGenre'), language: val('dLang'), release_date: val('dDate') || null,
        explicit: $('dExp').checked, files_ready: audio_paths.length > 0, audio_paths: audio_paths, art_path: art_path, platforms: plats, whatsapp: val('dWa'), notes: val('dNotes') };
      var id = await A.rpc('dee_distribution_request', { p: p });
      if (id) await A.soft(SB.rpc('dee_distribution_set_package', { p_id: id, p_slug: DSLUG[t] }));
      busyBtn('dGo', true, 'Opening TURBO Pay…');
      dist.pk = null;
      await distPay(DSLUG[t], title);
      busyBtn('dGo', false);
    } catch (e) { fail(A.safeMsg(e) + ' If your release was saved, you can pay for it below.'); dist.pk = null; }
  }

  // ================= Services =================
  var svc = { rows: null };
  var HIDE = /^(promo-campaign|turbo-pay-link|distribution-|artist-pass-|artist-submission|artist-album-submission|playlist-pitching)/;
  A.view('services', function () {
    if (svc.rows == null) {
      svc.rows = false;
      A.soft(SB.from('dee_service_catalog').select('id,name,slug,description,base_price_kobo,pricing_type,is_active').eq('is_active', true).order('display_order', { ascending: true }).order('name', { ascending: true }))
        .then(function (d) { svc.rows = (d || []).filter(function (x) { return x.slug && x.name && !HIDE.test(x.slug); }); if (S().route === 'services') A.paint(true); });
    }
    return A.head('Services', true) + '<p class="muted" style="margin:0">Professional help from the DEE RECORDS team.</p>' +
      (svc.rows === false ? A.skel(4) : svc.rows.length ? svc.rows.map(function (x) {
        var custom = x.pricing_type === 'custom' || !(Number(x.base_price_kobo) > 0);
        return '<button class="cardrow press" data-svc="' + esc(x.slug) + '"><span class="qi" style="width:44px;height:44px;border-radius:12px">' + IC.star + '</span><span class="grow"><b class="ellip">' + esc(x.name) + '</b><span class="muted small ellip">' + esc(String(x.description || '').split('\n')[0]) + '</span></span><b style="color:var(--gold);font-size:14px">' + (custom ? 'Quote' : naira(x.base_price_kobo)) + '</b></button>';
      }).join('') : '<p class="empty">No services available right now.</p>');
  }, function () {
    document.querySelectorAll('[data-svc]').forEach(function (b) {
      b.onclick = function () {
        var x = svc.rows.find(function (r) { return r.slug === b.dataset.svc; }); if (!x) return;
        var custom = x.pricing_type === 'custom' || !(Number(x.base_price_kobo) > 0), price = Number(x.base_price_kobo) / 100;
        A.openSheet('<h2>' + esc(x.name) + '</h2><p class="muted" style="margin:0;line-height:1.55;white-space:pre-line">' + esc(x.description || '') + '</p>' +
          (custom ? '<p class="msg info">This service needs a custom quote. Message Support to get one.</p><button class="btn gold" data-go2="support">Message Support</button>'
            : '<div class="kv big"><span>Price</span><span style="color:var(--gold)">' + nm(price) + ' + ₦50</span></div>' + field('svNotes', 'What do you need?', area('svNotes', 'Details for the team')) + '<p class="msg bad" id="svMsg" hidden></p><button class="btn gold press" id="svGo">Pay ' + nm(price + 50) + ' with TURBO Pay</button>') +
          '<button class="btn ghost" data-close>Close</button>');
        var g2 = document.querySelector('[data-go2]'); if (g2) g2.onclick = function () { A.closeSheet(); A.go('support'); };
        var go = $('svGo'); if (!go) return;
        go.onclick = async function () {
          busyBtn('svGo', true, 'Opening TURBO Pay…');
          var a = S().account || {}, u = S().user || {}, notes = val('svNotes');
          try {
            await checkout({ service: x.name, service_name: x.name, service_slug: x.slug, package: 'Artist Portal service', package_name: 'Artist Portal service', custom_amount: price, package_amount: price, service_fee: 50, total_amount: price + 50,
              details: ['Artist Portal service purchase', 'Artist account ID: ' + a.id, 'Authenticated user ID: ' + u.id, 'Artist: ' + (a.display_name || 'Artist'), 'Service: ' + x.name, 'Service slug: ' + x.slug, 'Catalogue price: NGN ' + price.toFixed(2), 'Service fee: NGN 50.00', 'Request details: ' + (notes || 'None'), 'Ordered from: Riseroom app'].join('\n') }, x.name);
          } catch (e) { msg('svMsg', A.safeMsg(e)); busyBtn('svGo', false); }
        };
      };
    });
  });

  // ================= Support chat =================
  var sup = { list: null, conv: null, msgs: null, poll: null };
  async function loadConvs() {
    var u = S().user; if (!u) return;
    sup.list = (await A.soft(SB.from('dee_support_conversations').select('id,subject,status,last_message_at').eq('artist_auth_user_id', u.id).order('last_message_at', { ascending: false }))) || [];
    if (S().route === 'support') A.paint(true);
  }
  async function loadMsgs(quiet) {
    if (!sup.conv) return;
    var d = await A.soft(SB.from('dee_support_messages').select('id,sender_role,sender_name,message,created_at').eq('conversation_id', sup.conv.id).eq('is_internal_note', false).order('created_at', { ascending: true }));
    if (!d) return;
    var changed = !sup.msgs || d.length !== sup.msgs.length;
    sup.msgs = d;
    if (S().route === 'support' && (changed || !quiet)) { A.paint(true); var m = $('chatBox'); if (m) m.scrollTop = m.scrollHeight; }
  }
  A.view('support', function () {
    if (sup.conv) {
      return A.head(sup.conv.subject || 'Support', true) +
        '<section class="chat" id="chatBox">' + (sup.msgs == null ? A.skel(3) : sup.msgs.length ? sup.msgs.map(function (m) {
          var me = m.sender_role === 'artist';
          return '<div class="bub ' + (me ? 'me' : '') + '"><span class="who">' + esc(me ? 'You' : (m.sender_name || 'Riseroom Support')) + '</span>' + esc(m.message) + '<span class="t">' + esc(A.when(m.created_at)) + '</span></div>';
        }).join('') : '<p class="empty">No messages yet.</p>') + '</section>' +
        '<form id="repForm" class="replybar"><textarea class="input" id="repText" rows="1" placeholder="Type a message" maxlength="2000"></textarea><button class="btn gold press" id="repGo" style="width:auto;padding:0 18px" aria-label="Send">' + IC.send + '</button></form>';
    }
    if (sup.list == null) loadConvs();
    return A.head('Support', true) +
      '<section class="hero"><p class="lbl">We\'re here to help</p><h2 style="font-size:22px">Message the Riseroom team</h2><p style="margin:0;color:#dbe4f3">Private chat about payments, songs, withdrawals or your account.</p></section>' +
      '<button class="btn gold press" id="newChat">' + IC.plus + 'New message</button>' +
      (sup.list == null ? A.skel(3) : sup.list.length ? '<section class="menu">' + sup.list.map(function (c) {
        return '<button data-conv="' + esc(c.id) + '"><span class="mi gold">' + IC.help + '</span><span class="grow"><b class="ellip">' + esc(c.subject || 'Support conversation') + '</b><span class="muted small">' + esc(String(c.status || 'open').replace(/_/g, ' ')) + ' · ' + esc(A.when(c.last_message_at)) + '</span></span>' + IC.chev + '</button>';
      }).join('') + '</section>' : '<p class="empty">No conversations yet.</p>');
  }, function () {
    clearInterval(sup.poll);
    if (sup.conv) {
      if (sup.msgs == null) loadMsgs();
      sup.poll = setInterval(function () { if (S().route === 'support' && sup.conv && !document.hidden) loadMsgs(true); else clearInterval(sup.poll); }, 8000);
      var box = $('chatBox'); if (box) box.scrollTop = box.scrollHeight;
      var ta = $('repText'); if (ta) ta.oninput = function () { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 140) + 'px'; };
      $('repForm').onsubmit = async function (e) {
        e.preventDefault(); var text = val('repText'); if (!text) return;
        busyBtn('repGo', true, '');
        var a = S().account || {}, u = S().user;
        var r = await SB.from('dee_support_messages').insert({ conversation_id: sup.conv.id, sender_auth_user_id: u.id, sender_role: 'artist', sender_name: a.display_name || 'Artist', message: text, is_internal_note: false });
        busyBtn('repGo', false);
        if (r.error) return A.toast(A.safeMsg(r.error));
        A.soft(SB.rpc('dee_support_artist_touch_conversation', { p_conversation_id: sup.conv.id }));
        $('repText').value = ''; loadMsgs();
      };
      return;
    }
    document.querySelectorAll('[data-conv]').forEach(function (b) { b.onclick = function () { sup.conv = sup.list.find(function (c) { return c.id === b.dataset.conv; }); sup.msgs = null; A.paint(true); }; });
    $('newChat').onclick = function () {
      A.openSheet('<h2>New message</h2>' + field('ncSub', 'Subject', input('ncSub', 'What is it about?', 'maxlength="120"')) + field('ncMsg', 'Message', area('ncMsg', 'Tell us what happened')) +
        '<p class="msg bad" id="ncErr" hidden></p><button class="btn gold press" id="ncGo">Send</button><button class="btn ghost" data-close>Cancel</button>');
      $('ncGo').onclick = async function () {
        var subj = val('ncSub'), text = val('ncMsg');
        if (subj.length < 3 || text.length < 3) return msg('ncErr', 'Add a subject and a message.');
        busyBtn('ncGo', true, 'Sending…');
        var a = S().account || {}, u = S().user;
        try {
          var c = await SB.from('dee_support_conversations').insert({ artist_account_id: a.id, artist_auth_user_id: u.id, artist_name: a.display_name || 'Artist', artist_email: a.email || u.email, subject: subj, status: 'new' }).select('id,subject,status,last_message_at').single();
          if (c.error) throw c.error;
          var m = await SB.from('dee_support_messages').insert({ conversation_id: c.data.id, sender_auth_user_id: u.id, sender_role: 'artist', sender_name: a.display_name || 'Artist', message: text, is_internal_note: false });
          if (m.error) throw m.error;
          A.closeSheet(); sup.conv = c.data; sup.msgs = null; sup.list = null; A.paint(true);
        } catch (e) { msg('ncErr', A.safeMsg(e)); busyBtn('ncGo', false); }
      };
    };
  });
  // Back from a chat goes to the conversation list
  var prevBack = window.rrAppBack;
  window.rrAppBack = function () {
    if ($('sheet') && !$('sheet').hidden) return prevBack();
    if (S().route === 'support' && sup.conv) { sup.conv = null; sup.msgs = null; clearInterval(sup.poll); A.paint(true); return true; }
    return prevBack();
  };

  // ================= Payments & receipts =================
  var pay = { rows: null };
  A.view('payments', function () {
    if (pay.rows == null) {
      pay.rows = false;
      A.soft(SB.rpc('dee_artist_get_my_payment_history')).then(function (h) { pay.rows = Array.isArray(h) ? h : (h && Array.isArray(h.orders) ? h.orders : []); if (S().route === 'payments') A.paint(true); });
    }
    var amt = function (r) { if (r.total_amount_kobo != null) return naira(r.total_amount_kobo); var v = Number(r.total_amount || r.amount || 0); return nm(v); };
    return A.head('Payments & receipts', true) + '<p class="turbo">' + IC.shield + '<span>Every payment goes through <b>TURBO Pay</b> and DEE RECORDS.</span></p>' +
      (pay.rows === false ? A.skel(4) : pay.rows.length ? '<section class="card" style="padding:4px 16px">' + pay.rows.map(function (r) {
        var st = String(r.payment_status || r.status || '').toLowerCase(), paid = st === 'paid';
        return '<div class="li"><span class="lii ' + (paid ? 'in' : 'out') + '">' + (paid ? IC.up : IC.clock) + '</span><div class="grow"><b class="ellip">' + esc(r.service_name || r.service || r.package_name || 'Payment') + '</b><span class="muted small">' + esc(A.when(r.paid_at || r.created_at)) + ' · ' + esc(paid ? 'Paid' : st.replace(/_/g, ' ') || 'Pending') + '</span><span class="faint small ellip">' + esc(r.reference || r.payment_reference || '') + '</span></div><b>' + amt(r) + '</b></div>';
      }).join('') + '</section>' : '<p class="empty">No payments yet.</p>');
  });

  // ================= Growth: streak, invite, leaderboard =================
  function lagos() { try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos' }).format(new Date()); } catch (_) { return new Date().toISOString().slice(0, 10); } }
  function streak() { try { var s = JSON.parse(localStorage.getItem('rr-streak') || 'null') || { n: 0, last: '' }; var y = new Date(Date.now() - 864e5); var yd = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos' }).format(y); if (s.last !== lagos() && s.last !== yd) s.n = 0; return s; } catch (_) { return { n: 0, last: '' }; } }
  var FLAME = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22c4 0 7-3 7-7 0-3-2-5-3-7-1 2-2 3-4 3 1-3 0-6-3-9 0 4-4 6-4 11 0 5 3 9 7 9z"/></svg>';
  A.view('streakCard', function () {
    var s = streak(), today = s.last === lagos();
    return '<button class="cardrow press streak" data-go="earn"><span class="qi gold" style="width:46px;height:46px;border-radius:14px">' + FLAME + '</span><span class="grow"><b>' + (s.n ? s.n + '-day listening streak' : 'Start a listening streak') + '</b><span class="muted small">' + (today ? 'You\'re on track today. Come back tomorrow.' : s.n ? 'Listen today to keep it going.' : 'Earn on one song a day to build it.') + '</span></span>' + IC.chev + '</button>';
  });
  A.view('inviteCard', function () {
    var code = (S().account || {}).referral_code;
    if (!code) return '';
    return '<section class="card invite"><div class="between"><h2>Invite friends, earn ₦50 each</h2><span class="tag pay">' + esc(code) + '</span></div><p class="muted" style="margin:0">Plus ₦100 when they make their first paid order.</p><button class="btn gold press" data-a="share">Share your invite</button></section>';
  });
  var board = { data: null, at: 0 };
  A.view('leaderboard', function () {
    if (Date.now() - board.at > 120000) { board.at = Date.now(); A.soft(SB.rpc('dee_listen_leaderboard_today', { p_limit: 50 })).then(function (d) { board.data = d; if (S().route === 'earn') A.paint(true); }); }
    var rows = board.data && board.data.listeners ? board.data.listeners.slice(0, 5) : [];
    if (!rows.length) return '';
    var medal = ['1', '2', '3', '4', '5'];
    return '<section class="card"><div class="between"><h2>Today\'s top listeners</h2><span class="muted small">Resets at midnight</span></div>' + rows.map(function (r, i) {
      return '<div class="li' + (r.is_me ? ' me' : '') + '"><span class="lii ' + (i < 3 ? 'out' : 'info') + '" style="font-weight:800">' + medal[i] + '</span><div class="grow"><b class="ellip">' + esc(r.name || 'Listener') + (r.is_me ? ' <span class="tag live">You</span>' : '') + '</b></div><b>' + Number(r.listens || 0) + '<span class="muted small"> listens</span></b></div>';
    }).join('') + '</section>';
  });

  window.RRPay = checkout;
  window.RRFeatures = {
    afterSignIn: function () { confirmReturn(); },
    earned: function () {
      try {
        var s = streak(), t = lagos();
        if (s.last !== t) { s.n = (s.n || 0) + 1; s.last = t; localStorage.setItem('rr-streak', JSON.stringify(s)); if (s.n > 1) A.toast(s.n + '-day streak! Keep it going.'); }
      } catch (_) {}
      board.at = 0;
    },
    refresh: function (route) {
      if (route === 'promote') { pr.prices = null; }
      if (route === 'distribute') { dist.pk = null; }
      if (route === 'services') { svc.rows = null; }
      if (route === 'support') { sup.list = null; if (sup.conv) loadMsgs(); }
      if (route === 'payments') { pay.rows = null; }
      if (route === 'passes') { pass.data = undefined; }
      A.paint(true);
    }
  };
})();
