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
    pr.prices = r[0] || pr.prices || []; pr.mine = r[1] || pr.mine || []; pr.spend = r[2] && r[2].spendable_kobo != null ? Number(r[2].spendable_kobo) : pr.spend;
    if (!pr.kind && pr.prices[0]) pr.kind = pr.prices[0].kind;
    if (S().route === 'promote') A.paint(true);
  }
  function prPrice() { var p = (pr.prices || []).find(function (x) { return x.kind === pr.kind; }); return p ? Number(p.price_kobo) : 0; }
  function prShares() { var p = prPrice(); return p ? Math.floor(pr.budget * 100 / p) : 0; }
  var PBR = {
    whatsapp: ['WhatsApp', 'linear-gradient(135deg,#25d366,#128c7e)', '<path d="M4 20l1.5-4.5A8 8 0 1 1 8.5 18.5z"/><path d="M9 9.5c.5 2 2.5 4 4.5 4.5l1.2-1.2 2 1-.5 1.5c-3 .5-7-3.5-6.5-6.5L11 8.3l1 2z"/>'],
    x: ['X', 'linear-gradient(135deg,#2b2b2b,#000)', '<path d="M4 4l16 16M20 4L4 20"/>'],
    instagram: ['Instagram', 'linear-gradient(135deg,#feda75,#fa7e1e 30%,#d62976 60%,#962fbf 85%,#4f5bd5)', '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/>'],
    facebook: ['Facebook', 'linear-gradient(135deg,#1877f2,#0b4fb3)', '<path d="M14 8h3V4h-3a4 4 0 0 0-4 4v3H7v4h3v6h4v-6h3l1-4h-4V8z"/>'],
    telegram: ['Telegram', 'linear-gradient(135deg,#37aee2,#1e96c8)', '<path d="M21 4L3 11l6 2 2 6 3-4 5 4z"/>'],
    tiktok: ['TikTok', 'linear-gradient(135deg,#25f4ee,#000 45%,#fe2c55)', '<path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5"/><path d="M14 3c.5 2.5 2.5 4.5 5 5"/>'],
    youtube: ['YouTube', 'linear-gradient(135deg,#ff3b3b,#c00)', '<rect x="2.5" y="5" width="19" height="14" rx="4"/><path d="M10 9l5 3-5 3z" fill="currentColor"/>']
  };
  function pBrand(t) { t = String(t || '').toLowerCase(); for (var k in PBR) { if (t.indexOf(k) >= 0 || (k === 'x' && /(^|[^a-z])x([^a-z]|$)|twitter/.test(t))) return PBR[k]; } return ['Social', 'linear-gradient(135deg,#5aa2ff,#2b5fd0)', '<path d="M3 11l18-8-8 18-2-8-8-2z"/>']; }
  function pIcon(path, sz) { return '<svg width="' + sz + '" height="' + sz + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + path + '</svg>'; }
  A.view('promote', function () {
    if (pr.prices == null) { if (!pr.loading) { pr.loading = 1; loadPromo().then(function () { pr.loading = 0; }); } return A.head('Promote a song', true) + A.skel(4); }
    var n = prShares(), sub = n * prPrice() / 100;
    var quick = [500, 1000, 2000, 5000, 10000];
    return A.head('Promote a song', true) +
      '<section class="hero prhero"><p class="lbl">Real people share your song</p><h2 style="font-size:26px;line-height:1.15">Get your song in front of real people</h2>' +
        '<div class="prfloat">' + ['whatsapp','x','instagram','facebook','telegram','tiktok'].map(function (k, i) { var b = PBR[k]; return '<span class="prf" style="background:' + b[1] + ';animation-delay:' + (i * 0.35) + 's">' + pIcon(b[2], 20) + '</span>'; }).join('') + '</div>' +
        '<p style="margin:0;color:#dbe4f3">From ₦500. Every share is checked by our team before it counts.</p></section>' +
      '<div class="prsteps"><div><b>1</b><span>Pick a platform</span></div><div><b>2</b><span>Set your budget</span></div><div><b>3</b><span>Real people share it</span></div></div>' +
      (pr.prices.length ? '<form id="prForm" class="card" novalidate style="gap:14px">' +
        field('prTitle', 'Song title', input('prTitle', 'Your song', 'maxlength="120"')) +
        field('prLink', 'Song link', input('prLink', 'https://…', 'inputmode="url"')) +
        '<div class="field"><label>Where to share</label><div class="prgrid">' + pr.prices.map(function (p) { var b = pBrand(p.kind + ' ' + (p.label || '')); return '<button type="button" class="prtile press" data-pk="' + esc(p.kind) + '" aria-pressed="' + (pr.kind === p.kind) + '"><span class="prti" style="background:' + b[1] + '">' + pIcon(b[2], 20) + '</span><span class="grow"><b>' + esc(p.label || b[0]) + '</b><span>' + nm(Number(p.price_kobo) / 100) + ' per share</span></span></button>'; }).join('') + '</div></div>' +
        '<div class="field"><label for="prBudget">Budget</label><div class="pills">' + quick.map(function (q) { return '<button type="button" class="pill" data-pb="' + q + '" aria-pressed="' + (pr.budget === q) + '">' + nm(q) + '</button>'; }).join('') + '</div>' + input('prBudget', 'Or type an amount', 'type="number" inputmode="numeric" min="500" value="' + pr.budget + '"') + '</div>' +
        (function () { var cur = (pr.prices || []).filter(function (p) { return p.kind === pr.kind; })[0], b = pBrand(pr.kind + ' ' + (cur && cur.label || ''));
          return '<div class="prsum"><span class="prti" style="background:' + b[1] + '">' + pIcon(b[2], 22) + '</span><div class="grow"><span class="muted small">Your campaign</span><b>' + (n ? n + ' real share' + (n === 1 ? '' : 's') : 'Raise the budget') + '</b><span class="muted small">' + esc(cur ? (cur.label || b[0]) : 'Pick a platform') + (cur ? ' · ' + nm(Number(cur.price_kobo) / 100) + ' each' : '') + '</span></div><span class="prtot">' + nm(Math.round(sub)) + '</span></div>'; })() +
        field('prCap', 'Caption (optional)', input('prCap', 'What people should say', 'maxlength="200"')) +
        field('prHow', 'Instructions (optional)', area('prHow', 'No links or phone numbers here')) +
        check('prAgree', 'I own this song or have permission to promote it.') +
        '<p class="msg bad" id="prMsg" hidden></p>' +
        (pr.spend != null && pr.spend >= Math.round(sub) * 100 ? '<button type="button" class="btn dark press paywal" id="prWal"><span>Pay ' + nm(Math.round(sub)) + ' from Added money</span><small>You have ' + naira(pr.spend) + '</small></button>' : '') +
        '<button type="submit" class="btn gold press" id="prGo">Pay ' + nm(Math.round(sub) + 50) + ' with TURBO Pay</button>' +
        '<p class="muted small" style="margin:0;text-align:center">Earnings can\'t pay for services. Use Added money or TURBO Pay.</p></form>'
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
        prDraft = {}; A.toast('Paid from Added money. Your campaign is live.'); S().loadedAt = 0; A.loadAll(true); loadPromo();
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
  var PCOL = { 'Spotify': '#1db954', 'Apple Music': 'linear-gradient(135deg,#fb5c74,#fa233b)', 'Boomplay': 'linear-gradient(135deg,#3fc1ff,#0a6cff)', 'Audiomack': 'linear-gradient(135deg,#ffb300,#ff7a00)', 'YouTube Music': '#ff1f1f', 'Deezer': 'linear-gradient(135deg,#b56bff,#7a2cff)', 'TikTok': 'linear-gradient(135deg,#25f4ee,#111 45%,#111 55%,#fe2c55)', 'Amazon Music': 'linear-gradient(135deg,#46e1e8,#1aa3b8)' };
  var NOTE = '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>';
  var DICON = { single: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5"/>', ep: '<rect x="3" y="7" width="13" height="13" rx="2"/><path d="M7 4h12a2 2 0 0 1 2 2v12"/>', album: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="1"/>' };
  var DFLOW = ['requested', 'approved', 'in_progress', 'live'];
  var DSTEP = { requested: 'Requested', contacted: 'Contacted', approved: 'Approved', in_progress: 'Preparing', live: 'Live', declined: 'Declined' };
  var dist = { type: 'single', pk: null, mine: null };
  async function loadDist() {
    var r = await Promise.all([A.soft(SB.from('dee_service_catalog').select('slug,name,base_price_kobo').in('slug', Object.keys(DSLUG).map(function (k) { return DSLUG[k]; })).eq('is_active', true)), A.soft(SB.rpc('dee_my_distribution_requests'))]);
    var pk = {}; (r[0] || []).forEach(function (x) { if (Number(x.base_price_kobo) > 0) pk[x.slug] = x; });
    dist.pk = Object.keys(pk).length ? pk : (dist.pk || {}); dist.mine = r[1] || dist.mine || [];
    if (S().route === 'distribute') A.paint();
  }
  function dPrice(t) { var p = dist.pk && dist.pk[DSLUG[t]]; return p ? Number(p.base_price_kobo) : DDEF[t]; }
  A.view('distribute', function () {
    // Show the page at once with the usual prices; real prices and your releases fill in quietly.
    if (dist.pk == null && !dist.loading) { dist.loading = 1; loadDist().then(function () { dist.loading = 0; }, function () { dist.loading = 0; }); }
    var t = dist.type;
    var sec = function (n, t) { return '<p class="dsec"><b>' + n + '</b>' + t + '</p>'; };
    return A.head('Distribution', true) +
      '<section class="hero prhero dhero"><p class="lbl">Release your music everywhere</p><h2 style="font-size:25px;line-height:1.15">One upload. Every major store.</h2>' +
        '<div class="prfloat">' + PLAT.slice(0, 6).map(function (p, i) { return '<span class="prf" title="' + p + '" style="background:' + PCOL[p] + ';animation-delay:' + (i * 0.35) + 's">' + pIcon(NOTE, 18) + '</span>'; }).join('') + '<span class="prf more">+' + (PLAT.length - 6) + '</span></div>' +
        '<div class="dstats"><span><b>' + PLAT.length + '</b>stores</span><span><b>100%</b>your rights</span><span><b>₦0</b>yearly fee</span></div>' +
        '<p style="margin:0;color:#dbe4f3;font-size:14px">DEE RECORDS checks, prepares and sends your release for you.</p></section>' +
      '<div class="prsteps four"><div><b>1</b>Upload</div><div><b>2</b>Pay</div><div><b>3</b>We prepare</div><div><b>4</b>Live</div></div>' +
      sec(1, 'Choose your release') +
      '<div class="dpk">' + ['single', 'ep', 'album'].map(function (k) { return '<button type="button" class="dpkt press" data-dt="' + k + '" aria-pressed="' + (t === k) + '"><span class="dpki">' + pIcon(DICON[k], 22) + '</span><b>' + DNAME[k] + '</b><span class="dpkp">' + naira(dPrice(k)) + '</span><small>' + (DMAX[k] === 1 ? '1 song' : 'Up to ' + DMAX[k] + ' songs') + '</small></button>'; }).join('') + '</div>' +
      '<form id="dForm" novalidate style="display:grid;gap:14px">' +
        sec(2, 'Release details') +
        '<div class="card" style="gap:14px">' + field('dTitle', 'Release title', input('dTitle', 'Title', 'maxlength="160"')) + field('dFeat', 'Featured artists (optional)', input('dFeat', 'feat. …')) +
        '<div class="two">' + field('dGenre', 'Genre', input('dGenre', 'Afrobeats')) + field('dLang', 'Language', input('dLang', 'English')) + '</div>' +
        field('dDate', 'Release date (optional)', input('dDate', '', 'type="date"')) + check('dExp', 'This release has explicit lyrics') + '</div>' +
        sec(3, 'Your files') +
        '<div class="card" style="gap:14px">' + filePick('dAudio', 'Song files (up to ' + DMAX[t] + ')', '.mp3,.wav,.flac,.m4a,audio/*', DMAX[t] > 1) + filePick('dArt', 'Cover art (3000×3000 best)', 'image/*') + '</div>' +
        sec(4, 'Stores') +
        '<div class="dplat">' + PLAT.map(function (p) { return '<label class="dpl press"><input type="checkbox" value="' + p + '" checked class="dPlat"><span class="dpli" style="background:' + PCOL[p] + '">' + pIcon(NOTE, 15) + '</span><span class="ellip">' + p + '</span><i class="dck">' + IC.tick + '</i></label>'; }).join('') + '</div>' +
        sec(5, 'How we reach you') +
        '<div class="card" style="gap:14px">' + field('dWa', 'WhatsApp number', input('dWa', '0803 123 4567', 'type="tel" inputmode="tel"')) + field('dNotes', 'Notes (optional)', area('dNotes', '')) + '</div>' +
        '<div class="prsum"><div class="grow"><span class="muted small">' + DNAME[t] + ' distribution</span><b>' + naira(dPrice(t)) + '</b><span class="muted small">+ ₦50 service fee · paid with TURBO Pay</span></div><span class="prtot">' + naira(dPrice(t) + 5000) + '</span></div>' +
        bar('dBar') + '<p class="msg bad" id="dMsg" hidden></p><button type="submit" class="btn gold press" id="dGo">Send and pay ' + naira(dPrice(t) + 5000) + '</button></form>' +
      (dist.mine && dist.mine.length ? '<h2 style="font-size:18px;margin-top:6px">Your releases</h2>' + dist.mine.map(function (r) {
        var unpaid = !r.paid && ['declined', 'live'].indexOf(r.status) < 0;
        var at = r.status === 'contacted' ? 0 : DFLOW.indexOf(r.status);
        var flow = r.status === 'declined' ? '' : '<div class="dflow">' + DFLOW.map(function (k, i) { return '<span class="' + (i <= at ? 'on' : '') + '"><i></i>' + DSTEP[k] + '</span>'; }).join('') + '</div>';
        return '<div class="card" style="gap:10px"><div class="between"><b class="ellip">' + esc(r.release_title) + '</b><span class="tag ' + (r.status === 'live' ? 'live' : r.status === 'declined' ? 'bad' : 'review') + '">' + esc(DSTEP[r.status] || r.status) + '</span></div>' + flow +
          (r.admin_note ? '<span class="muted small">' + esc(r.admin_note) + '</span>' : '') + (r.store_link && /^https:\/\//.test(r.store_link) ? '<a class="btn dark press" href="' + esc(r.store_link) + '" target="_blank" rel="noopener">Listen on the stores</a>' : '') +
          (r.paid ? '<span class="ok small">Paid</span>' : unpaid ? '<button class="btn gold press" data-dpay="' + esc(r.package_slug || DSLUG[r.release_type] || DSLUG.single) + '" data-dtt="' + esc(r.release_title) + '">Pay ' + naira(dPrice(r.release_type || 'single') + 5000) + ' with TURBO Pay</button>' : '') + '</div>';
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
      loadDist();
      await distPay(DSLUG[t], title);
      busyBtn('dGo', false);
    } catch (e) { fail(A.safeMsg(e) + ' If your release was saved, you can pay for it below.'); loadDist(); }
  }

  // ================= Services =================
  var svc = { rows: null };
  var HIDE = /^(promo-campaign|turbo-pay-link|distribution-|artist-pass-|artist-submission|artist-album-submission|playlist-pitching)/;
  function loadSvc() {
    return A.soft(SB.from('dee_service_catalog').select('id,name,slug,description,base_price_kobo,pricing_type,is_active').eq('is_active', true).order('display_order', { ascending: true }).order('name', { ascending: true }))
      .then(function (d) { if (d) svc.rows = d.filter(function (x) { return x.slug && x.name && !HIDE.test(x.slug); }); else if (svc.rows === false) svc.rows = []; if (S().route === 'services') A.paint(); });
  }
  A.view('services', function () {
    if (svc.rows == null) { svc.rows = false; loadSvc(); }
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
          return '<div class="bub ' + (me ? 'me' : '') + '"><span class="who">' + esc(me ? 'You' : supName(m.sender_name)) + '</span>' + esc(brand(m.message)) + '<span class="t">' + esc(A.when(m.created_at)) + '</span></div>';
        }).join('') : '<p class="empty">No messages yet.</p>') + '</section>' +
        '<form id="repForm" class="replybar"><textarea class="input" id="repText" rows="1" placeholder="Type a message" maxlength="2000"></textarea><button class="btn gold press" id="repGo" style="width:auto;padding:0 18px" aria-label="Send">' + IC.send + '</button></form>';
    }
    if (sup.list == null) loadConvs();
    return A.head('Support', true) +
      '<section class="hero"><p class="lbl">We\'re here to help</p><h2 style="font-size:22px">Message the Riseroom team</h2><p style="margin:0;color:#dbe4f3">Private chat about payments, songs, withdrawals or your account.</p></section>' +
      '<a class="wabtn press" href="https://wa.me/2347240517341?text=' + encodeURIComponent('Hello Riseroom, I need help with') + '" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.3 2.2 2.2 0 0 0 .2-1.3c-.1-.1-.3-.2-.5-.3z"/></svg><span><b>Chat with the TURBO help desk</b><small>WhatsApp +234 724 051 7341 · balance, withdrawals, alerts</small></span></a>' +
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

  // ================= Gift cards (wallet or TURBO Pay) =================
  var GC_AMTS = [10000, 20000, 50000, 100000];   // paid with TURBO Pay only
  var GCD = { gold: ['Gold', 'linear-gradient(135deg,#0a1430,#1b2a58 55%,#2b2140)', '#f3d98d'], birthday: ['Birthday', 'linear-gradient(135deg,#3b1d48,#7a2d6b 55%,#c4467f)', '#ffe08a'],
    love: ['Love', 'linear-gradient(135deg,#4a0f22,#8a1c3d 55%,#d9466f)', '#ffd1dc'], thanks: ['Thank you', 'linear-gradient(135deg,#0f3b2e,#1d6b52 55%,#3fa47d)', '#d7ffe9'] };
  var gc = { tab: 'buy', amt: 100000, design: 'gold', mine: null, spend: null };
  function loadGifts() {
    return Promise.all([A.soft(SB.rpc('dee_my_giftcards')), A.soft(SB.rpc('dee_balance_summary'))]).then(function (r) {
      if (Array.isArray(r[0])) gc.mine = r[0]; else if (gc.mine == null) gc.mine = [];
      if (r[1] && r[1].spendable_kobo != null) gc.spend = Number(r[1].spendable_kobo);
      if (S().route === 'gifts') A.paint();
    });
  }
  function cardHtml(amount, design, code) {
    var d = GCD[design] || GCD.gold;
    return '<div class="gcard" style="background:' + d[1] + '"><span class="gc-top"><span class="gc-brand"><span class="gc-logo">' + (A.LOGO || '') + '</span>Riseroom</span><span class="gc-turbo">' + (A.TMARK || '') + '<span>TURBO Pay</span></span></span><span class="gc-amt" style="color:' + d[2] + '">' + naira(amount) + '</span><span class="gc-foot"><span class="gc-code">' + esc(code || 'RR-••••-••••') + '</span><span class="gc-kind">' + esc(d[0]) + ' gift card</span></span></div>';
  }
  A.view('gifts', function () {
    if (gc.mine == null) { gc.mine = false; loadGifts(); }
    var t = function (id, l) { return '<button type="button" data-gt="' + id + '" aria-selected="' + (gc.tab === id) + '">' + l + '</button>'; };
    var body = '';
    if (gc.tab === 'buy') {
      body = cardHtml(gc.amt, gc.design) +
        '<div class="field"><label>Amount</label><div class="agrid four">' + GC_AMTS.map(function (a) { return '<button type="button" class="atile press" data-ga="' + a + '" aria-pressed="' + (gc.amt === a) + '"><b>' + naira(a) + '</b></button>'; }).join('') + '</div></div>' +
        '<div class="field"><label>Design</label><div class="dgrid">' + Object.keys(GCD).map(function (k) { return '<button type="button" class="dtile press" data-gd="' + k + '" aria-pressed="' + (gc.design === k) + '"><span class="dthumb" style="background:' + GCD[k][1] + '"><i style="color:' + GCD[k][2] + '">₦</i></span><span>' + GCD[k][0] + '</span></button>'; }).join('') + '</div></div>' +
        '<p class="msg bad" id="gcMsg" hidden></p>' +
        (gc.spend != null && gc.spend >= gc.amt ? '<button class="btn dark press paywal" id="gcWal"><span>Pay ' + naira(gc.amt) + ' from Added money</span><small>You have ' + naira(gc.spend) + '</small></button>' : '') +
        '<button class="btn gold press" id="gcTp">Pay ' + naira(gc.amt + 5000) + ' with TURBO Pay</button>' +
        '<p class="muted small" style="margin:0;text-align:center">Earnings can\'t pay for gift cards. Use Added money or TURBO Pay.</p>' +
        '<p class="muted small" style="margin:0">They add the code in Riseroom and spend it on super likes, promotions and more.</p>';
    } else if (gc.tab === 'mine') {
      body = gc.mine === false ? A.skel(3) : gc.mine.length ? gc.mine.map(function (g) {
        return '<div class="cardrow"><span class="gmini" style="background:' + (GCD[g.design] || GCD.gold)[1] + '"></span><span class="grow"><b>' + naira(g.amount_kobo) + ' · ' + esc((GCD[g.design] || GCD.gold)[0]) + '</b><span class="muted small">' + (g.status === 'used' ? 'Used by ' + esc(g.used_by || 'someone') : g.status === 'unpaid' ? 'Waiting for payment' : 'Not used yet') + '</span></span>' + (g.code ? '<button class="btn dark" style="width:auto;min-height:40px;padding:0 12px;font-size:13px" data-gshare="' + esc(g.code) + '" data-gamt="' + g.amount_kobo + '">Share</button>' : '') + '</div>';
      }).join('') : '<p class="empty">You haven\'t bought a gift card yet.</p>';
    } else {
      body = '<p class="muted" style="margin:0">Type the code from your gift card. The money goes to your wallet as added money.</p>' + field('gcCode', 'Gift card code', input('gcCode', 'RR-XXXX-XXXX', 'autocapitalize="characters" maxlength="20"')) + '<p class="msg bad" id="gcRMsg" hidden></p><button class="btn gold press" id="gcRGo">Add to my wallet</button>';
    }
    return A.head('Gift cards', true) + '<div class="tabs" role="tablist">' + t('buy', 'Buy') + t('mine', 'My cards') + t('redeem', 'Redeem') + '</div>' + body;
  }, function () {
    document.querySelectorAll('[data-gt]').forEach(function (b) { b.onclick = function () { gc.tab = b.dataset.gt; A.paint(true); }; });
    document.querySelectorAll('[data-ga]').forEach(function (b) { b.onclick = function () { gc.amt = Number(b.dataset.ga); A.paint(true); }; });
    document.querySelectorAll('[data-gd]').forEach(function (b) { b.onclick = function () { gc.design = b.dataset.gd; A.paint(true); }; });
    document.querySelectorAll('[data-gshare]').forEach(function (b) { b.onclick = function () { shareGift(b.dataset.gshare, Number(b.dataset.gamt)); }; });
    var w = $('gcWal'); if (w) w.onclick = async function () {
      busyBtn('gcWal', true, 'Paying from Added money…'); msg('gcMsg', '');
      try { var r = await A.rpc('dee_giftcard_buy', { p_amount_kobo: gc.amt, p_design: gc.design, p_pay: 'wallet' }); S().loadedAt = 0; A.loadAll(true); loadGifts(); giftDone(r); }
      catch (e) { busyBtn('gcWal', false); msg('gcMsg', A.safeMsg(e)); }
    };
    var tp = $('gcTp'); if (tp) tp.onclick = async function () {
      busyBtn('gcTp', true, 'Opening TURBO Pay…'); msg('gcMsg', '');
      try {
        var g = await A.rpc('dee_giftcard_buy', { p_amount_kobo: gc.amt, p_design: gc.design, p_pay: 'turbo' });
        var n = gc.amt / 100;
        await checkout({ email: String(g.email || (S().user || {}).email || '').toLowerCase(), service: 'Riseroom gift card', service_name: 'Riseroom gift card', service_slug: 'gift-card', package: 'Gift card ₦' + n.toLocaleString('en-NG'), package_name: 'Gift card ₦' + n.toLocaleString('en-NG'),
          custom_amount: n, package_amount: n, service_fee: 50, total_amount: n + 50, details: 'Riseroom gift card\nGift card ID: ' + g.id + '\nAmount: ₦' + n.toLocaleString('en-NG') },
          'Gift card ' + naira(gc.amt), function (ref) { return A.rpc('dee_giftcard_attach', { p_id: g.id, p_reference: ref }); });
        busyBtn('gcTp', false); gc.tab = 'mine';
      } catch (e) { busyBtn('gcTp', false); msg('gcMsg', A.safeMsg(e)); }
    };
    var rg = $('gcRGo'); if (rg) rg.onclick = async function () {
      var code = val('gcCode'); if (code.length < 4) return msg('gcRMsg', 'Type the gift card code.');
      busyBtn('gcRGo', true, 'Adding…');
      try {
        var r = await A.rpc('dee_giftcard_redeem', { p_code: code });
        S().loadedAt = 0; A.loadAll(true);
        A.openSheet('<div class="done"><span class="ck">' + IC.tick + '</span><h2>' + naira(r.amount_kobo) + ' added</h2><p class="muted" style="margin:0">From ' + esc(r.from || 'a friend') + '. Spend it in Riseroom on super likes, promotions and more.</p><button class="btn gold" data-close>Done</button></div>');
        busyBtn('gcRGo', false); $('gcCode').value = '';
      } catch (e) { busyBtn('gcRGo', false); msg('gcRMsg', A.safeMsg(e)); }
    };
  });
  function giftDone(r) {
    A.openSheet('<div class="done"><h2>Your gift card is ready</h2>' + cardHtml(r.amount_kobo, r.design, r.code) + '<p class="muted small" style="margin:0">The code is in your email too.</p><button class="btn gold press" id="gcSend">Send on WhatsApp</button><button class="btn ghost" data-close>Done</button></div>');
    var b = $('gcSend'); if (b) b.onclick = function () { shareGift(r.code, r.amount_kobo); };
    busyBtn('gcWal', false);
  }
  function shareGift(code, amount) {
    var text = 'A ' + naira(amount) + ' Riseroom gift card for you! Code: ' + code + '. Add it at https://riseroom.com.ng/redeem.html?c=' + encodeURIComponent(code);
    if (A.NATIVE && A.NATIVE.share) A.NATIVE.share('Riseroom gift card', text, '');
    else if (navigator.share) navigator.share({ title: 'Riseroom gift card', text: text }).catch(function () {});
    else location.href = 'https://wa.me/?text=' + encodeURIComponent(text);
  }

  // ================= Airtime and data (from your wallet earnings only) =================
  var NETC = { mtn: ['#ffcc00', '#1a1a1a', 'MTN'], glo: ['linear-gradient(135deg,#6cc04a,#2e8b2a)', '#fff', 'glo'], airtel: ['linear-gradient(135deg,#ff3b3b,#c40000)', '#fff', 'airtel'], '9mobile': ['linear-gradient(135deg,#1f9d55,#005c2e)', '#fff', '9m'] };
  var NETS = [['mtn', 'MTN'], ['glo', 'Glo'], ['airtel', 'Airtel'], ['9mobile', '9mobile']];
  var PREFIX = { mtn: ['0803', '0806', '0703', '0706', '0813', '0816', '0810', '0814', '0903', '0906', '0913', '0916', '0704', '07025', '07026'], glo: ['0805', '0807', '0705', '0815', '0811', '0905', '0915'],
    airtel: ['0802', '0808', '0708', '0812', '0701', '0902', '0901', '0904', '0907', '0912', '0911'], '9mobile': ['0809', '0818', '0817', '0909', '0908'] };
  function guessNet(p) { p = String(p || '').replace(/\D/g, '').replace(/^234/, '0'); for (var k in PREFIX) { if (PREFIX[k].some(function (x) { return p.indexOf(x) === 0; })) return k; } return ''; }
  var bl = { s: null, kind: 'airtime', net: '', amt: 0, phone: '' };
  function loadBills() { return A.soft(SB.rpc('dee_balance_summary')).then(function (d) { if (d) bl.s = d; else if (!bl.s) bl.s = {}; if (S().route === 'bills') A.paint(); }); }
  A.view('bills', function () {
    if (bl.s == null) { bl.s = false; loadBills(); return A.head('Airtime', true) + A.skel(3); }
    var s = bl.s || {};
    if (!bl.phone) { bl.phone = s.last_phone || ((S().account || {}).phone) || ''; bl.net = String(s.last_network || '').toLowerCase() || guessNet(bl.phone); }
    if (s.topup_enabled === false) return A.head('Airtime', true) + '<div class="soon"><span class="badge">Paused</span><h2>Airtime is paused</h2><p class="muted" style="margin:0">Check back soon.</p></div>';
    var w = (s.waiting || [])[0];
    // Airtime only: ₦50 to ₦200 per top-up, up to ₦200 a day
    bl.kind = 'airtime';
    var min = Math.max(5000, Number(s.topup_min_kobo || 5000)), max = Math.min(20000, Number(s.topup_max_kobo || 20000), Number(s.topup_left_kobo != null ? s.topup_left_kobo : 20000));
    var amts = [5000, 10000, 15000, 20000].filter(function (a) { return a >= min; });
    if (amts.indexOf(bl.amt) < 0) bl.amt = amts[0] || min;
    return A.head('Airtime', true) +
      '<section class="hero"><p class="lbl">From your wallet earnings</p>' + A.amtHtml(s.ready_kobo != null ? Number(s.ready_kobo) : null) + '<p style="margin:0;color:#dbe4f3;font-size:14px">Ready to use. Up to ' + naira(s.topup_daily_kobo || 30000) + ' a day' + (s.topup_left_kobo != null ? ' (' + naira(s.topup_left_kobo) + ' left today)' : '') + '. Added money can\'t be used for airtime.</p>' +
        (s.topup_daily_kobo ? '<div class="prog" style="height:6px;margin-top:4px;background:rgba(255,255,255,.12)"><i style="width:' + Math.max(0, Math.min(100, Math.round(Number(s.topup_left_kobo != null ? s.topup_left_kobo : s.topup_daily_kobo) / Number(s.topup_daily_kobo) * 100))) + '%"></i></div>' : '') + '</section>' +
      (w ? '<p class="msg info">' + naira(w.amount_kobo) + ' ' + esc(String(w.network || '').toUpperCase()) + ' ' + esc(w.kind || 'airtime') + ' to ' + esc(w.phone || '') + ' is being sent. You can ask for another one when it\'s done.</p>' :
      '<div class="card" style="gap:14px">' + field('blPhone', 'Phone number', input('blPhone', '0803 123 4567', 'type="tel" inputmode="tel" value="' + esc(bl.phone) + '"')) +
        '<div class="field"><label>Network' + (guessNet(bl.phone) ? ' <span class="muted small">· ' + esc((NETS.filter(function (n) { return n[0] === guessNet(bl.phone); })[0] || [0, ''])[1]) + ' detected from your number</span>' : '') + '</label><div class="ngrid">' + NETS.map(function (n) { var c = NETC[n[0]]; return '<button type="button" class="ntile press" data-bn="' + n[0] + '" aria-pressed="' + (bl.net === n[0]) + '"><span class="nlogo" style="background:' + c[0] + ';color:' + c[1] + '">' + c[2] + '</span><b>' + n[1] + '</b></button>'; }).join('') + '</div></div>' +
        '<div class="field"><label>Amount <span class="muted small">· up to ' + naira(Math.min(20000, Number(s.topup_max_kobo || 20000))) + ' each time</span></label><div class="agrid four">' + amts.map(function (a) { return '<button type="button" class="atile press" data-bm="' + a + '" aria-pressed="' + (bl.amt === a) + '"' + (a > max ? ' disabled' : '') + '><b>' + naira(a) + '</b><span>' + (bl.kind === 'data' ? 'data' : 'airtime') + '</span></button>'; }).join('') + '</div></div>' +
        (Number(s.ready_kobo || 0) < min ? '<div class="blneed">You need at least ' + naira(min) + ' in earnings for airtime. You have ' + naira(s.ready_kobo || 0) + '. <a href="#earn" data-go="earn">Listen &amp; Earn</a> to add more.</div><button class="btn gold press" id="blGo" disabled>Send ' + naira(bl.amt) + ' airtime</button>' :
        '<p class="msg bad" id="blMsg" hidden></p><button class="btn gold press" id="blGo">Send ' + naira(bl.amt) + ' airtime</button>') +
        '<p class="muted small" style="margin:0">Sent automatically by TURBO Pay, usually within a minute. If it can\'t be sent, the money comes back to your wallet by itself.</p></div>');
  }, function () {
    document.querySelectorAll('[data-bk]').forEach(function (b) { b.onclick = function () { keepPhone(); bl.kind = b.dataset.bk; A.paint(true); }; });
    document.querySelectorAll('[data-bn]').forEach(function (b) { b.onclick = function () { keepPhone(); bl.net = b.dataset.bn; A.paint(true); }; });
    document.querySelectorAll('[data-bm]').forEach(function (b) { b.onclick = function () { keepPhone(); bl.amt = Number(b.dataset.bm); A.paint(true); }; });
    var ph = $('blPhone'); if (ph) ph.onchange = function () { bl.phone = ph.value.trim(); var g = guessNet(bl.phone); if (g && g !== bl.net) { bl.net = g; A.paint(true); } };
    var go = $('blGo'); if (go) go.onclick = async function () {
      keepPhone();
      var p = bl.phone.replace(/\D/g, '').replace(/^234/, '0'), s = bl.s || {};
      if (!/^0[789][01]\d{8}$/.test(p)) return msg('blMsg', 'Enter a valid 11-digit Nigerian number, like 0803 123 4567.');
      if (!bl.net) return msg('blMsg', 'Choose the network.');
      if (bl.amt > Number(s.ready_kobo || 0)) return msg('blMsg', 'You have ' + naira(s.ready_kobo) + ' in earnings ready to use. Added money can\'t be used for airtime.');
      var what = naira(bl.amt) + ' ' + bl.net.toUpperCase() + ' airtime to ' + p;
      if (!window.rrPinAsk) return msg('blMsg', 'Please refresh Riseroom and try again.');
      window.rrPinAsk('Enter your TURBO Pay PIN', 'To send ' + what, async function (pin, api) {
        api.busy(true); api.title('Sending…', what);
        var rr = await SB.rpc('dee_topup_request_pin', { p_kind: bl.kind, p_network: bl.net, p_phone: p, p_amount_kobo: bl.amt, p_pin: pin });
        if (rr.error || (rr.data && rr.data.success === false)) { api.busy(false); api.title('Enter your TURBO Pay PIN', 'To send ' + what); return api.reset(A.safeMsg((rr.data && rr.data.message) || rr.error)); }
        sentOk();
      });
      return;
      async function sentOk() {
      try {
        A.openSheet('<div class="done"><span class="ck">' + IC.tick + '</span><h2>Request sent</h2><p class="muted" style="margin:0;line-height:1.5">' + naira(bl.amt) + ' ' + esc(bl.net.toUpperCase()) + ' ' + (bl.kind === 'data' ? 'data' : 'airtime') + ' to ' + esc(p) + '. If it isn\'t sent within the hour, your money comes back by itself.</p><button class="btn gold" data-close>Done</button></div>');
        S().loadedAt = 0; A.loadAll(true); loadBills();
      } catch (e) { A.closeSheet && A.closeSheet(); msg('blMsg', A.safeMsg(e)); }
      }
    };
  });
  function keepPhone() { var ph = $('blPhone'); if (ph) bl.phone = ph.value.trim(); }

  // ================= Artist rules (inside the app, saved on the phone) =================
  var rules = { html: null };
  try { rules.html = localStorage.getItem('rr-rules-v5'); } catch (_) {}
  function loadRules() {
    return fetch('/artist-rules.html', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.text() : Promise.reject(); }).then(function (t) {
      var doc = new DOMParser().parseFromString(t, 'text/html'), out = '';
      doc.querySelectorAll('main .card').forEach(function (c) {
        if (c.querySelector('.rules-toc')) { var n = c.querySelector('.rules-note'); if (n) out += '<p class="msg info">' + esc(n.textContent.trim()) + '</p>'; return; }
        c.querySelectorAll('a.btn, script, style').forEach(function (x) { x.remove(); });
        c.querySelectorAll('*').forEach(function (x) { Array.prototype.slice.call(x.attributes).forEach(function (at) { if (!/^(href|colspan|open)$/.test(at.name) && !(at.name === 'class' && /^(n|s)$/.test(at.value))) x.removeAttribute(at.name); }); });
        c.querySelectorAll('a').forEach(function (x) { var h = x.getAttribute('href') || ''; if (!/^(https?:|\/|#)/.test(h)) x.removeAttribute('href'); });
        var tw = c.querySelectorAll('table'); tw.forEach(function (tb) { tb.className = 'rtable'; });
        out += '<section class="card rules">' + c.innerHTML + '</section>';
      });
      if (out) { rules.html = out; try { localStorage.setItem('rr-rules-v5', out); } catch (_) {} }
      if (S().route === 'rules') A.paint();
    }).catch(function () { if (!rules.html) { rules.html = ''; if (S().route === 'rules') A.paint(); } });
  }
  A.view('rules', function () {
    if (!rules.loading) { rules.loading = 1; loadRules(); }
    var body = rules.html == null ? A.skel(5) : rules.html ? rules.html : '<p class="empty">Couldn\'t load the rules. Check your connection and pull down to try again.</p>';
    return A.head('Artist rules', true) + body;
  });

  // Our name is always written "Riseroom", and support always speaks as Riseroom Support.
  function brand(t) { return String(t == null ? '' : t).replace(/\bRise[\s\-_]*room\b/gi, 'Riseroom').replace(/\bN(?=\d)/g, '₦'); }
  function supName(n) { n = String(n || ''); return /turbo|\bai\b|bot/i.test(n) ? 'Riseroom Support · TURBO' : 'Riseroom Support'; }

  // ================= Payments & receipts =================
  var pay = { rows: null };
  function loadPay() {
    return A.soft(SB.rpc('dee_artist_get_my_payment_history')).then(function (h) { var rows = Array.isArray(h) ? h : (h && Array.isArray(h.orders) ? h.orders : null); if (rows) pay.rows = rows; else if (pay.rows === false) pay.rows = []; if (S().route === 'payments') A.paint(); });
  }
  A.view('payments', function () {
    if (pay.rows == null) { pay.rows = false; loadPay(); }
    var amt = function (r) { var k = A.txAmount ? A.txAmount(r) : 0; return k > 0 ? naira(k) : ''; };
    return A.head('Payments & receipts', true) + '<p class="turbo">' + IC.shield + '<span>Every payment goes through <b>TURBO Pay</b> and is processed securely by Flutterwave.</span></p>' +
      (pay.rows === false ? A.skel(4) : pay.rows.length ? '<section class="card" style="padding:4px 16px">' + pay.rows.map(function (r, i) {
        var st = String(r.payment_status || r.status || '').toLowerCase(), paid = st === 'paid';
        var k = A.txAmount ? A.txAmount(r) : 0;
        var off = /cancel|fail|reject|expire|declin/.test(st);
        var stT = paid ? 'Paid' : (st.replace(/_/g, ' ') || 'pending'); stT = stT.charAt(0).toUpperCase() + stT.slice(1);
        A.TX['p' + i] = { r: r, title: r.service_name || r.service || r.package_name || 'Payment', status: stT, neg: true, amount: k };
        return '<div class="li press tap" data-tx="p' + i + '"><span class="lii ' + (paid ? 'in' : off ? 'off' : 'out') + '">' + (paid ? IC.tick : off ? IC.alert : IC.clock) + '</span><div class="grow"><b class="ellip">' + esc(r.service_name || r.service || r.package_name || 'Payment') + '</b><span class="muted small">' + esc(A.when(r.paid_at || r.created_at)) + ' · ' + esc(stT) + '</span></div><b' + (off ? ' class="offamt"' : '') + '>' + amt(r) + '</b></div>';
      }).join('') + '</section>' : '<p class="empty">No payments yet.</p>');
  });

  // ================= Growth: streak, invite, leaderboard =================
  function lagos() { try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos' }).format(new Date()); } catch (_) { return new Date().toISOString().slice(0, 10); } }
  function streak() { try { var s = JSON.parse(localStorage.getItem('rr-streak') || 'null') || { n: 0, last: '' }; var y = new Date(Date.now() - 864e5); var yd = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos' }).format(y); if (s.last !== lagos() && s.last !== yd) s.n = 0; return s; } catch (_) { return { n: 0, last: '' }; } }
  var FLAME = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22c4 0 7-3 7-7 0-3-2-5-3-7-1 2-2 3-4 3 1-3 0-6-3-9 0 4-4 6-4 11 0 5 3 9 7 9z"/></svg>';
  // ================= Levels, weekly Top 10 and "My week" =================
  var LV = { data: null, at: 0, busy: false };
  var LVL = { newbie: { e: '🎧', c: '#9fb1cc' }, scout: { e: '🔎', c: '#59d1ff' }, tastemaker: { e: '🎯', c: '#e2c06b' }, legend: { e: '👑', c: '#f3dc9a' } };
  A.lvBadge = function (key, small) { var L = LVL[key]; if (!L) return ''; var n = key.charAt(0).toUpperCase() + key.slice(1); return '<span class="lvb lv-' + key + (small ? ' sm' : '') + '" title="' + n + ' listener">' + L.e + ' ' + n + '</span>'; };
  window.rrLevel = function () { loadLevel(); return LV.data; };
  function loadLevel(force) {
    if (LV.busy || (!force && LV.data && Date.now() - LV.at < 60000)) return;
    LV.busy = true;
    A.soft(SB.rpc('dee_my_level')).then(function (d) { LV.busy = false; LV.at = Date.now(); if (d) { var ch = JSON.stringify(d) !== JSON.stringify(LV.data); LV.data = d; if (ch) A.paint(true); } });
  }
  A.view('streakCard', function () {
    loadLevel();
    var d = LV.data;
    if (!d) {
      var s = streak(), today = s.last === lagos();
      return '<button class="cardrow press streak" data-go="earn"><span class="qi gold" style="width:46px;height:46px;border-radius:14px">' + FLAME + '</span><span class="grow"><b>' + (s.n ? s.n + '-day listening streak' : 'Start a listening streak') + '</b><span class="muted small">' + (today ? 'You\'re on track today. Come back tomorrow.' : 'Earn on one song a day to build it.') + '</span></span>' + IC.chev + '</button>';
    }
    var L = d.level || {}, st = d.streak || {}, tot = Number(d.total || 0);
    var pct = L.next_min ? Math.max(4, Math.min(100, Math.round((tot - L.min) / (L.next_min - L.min) * 100))) : 100;
    var sub = L.next_min ? (L.next_min - tot) + ' to ' + esc(L.next_name) : 'Top level';
    // compact row: tap for the full card
    return '<button class="lvmini press" data-a="lvsheet"><span class="lvemo sm">' + ((LVL[L.key] || {}).e || '🎧') + '</span>' +
      '<span class="grow"><span class="lvline"><b>' + esc(L.name || 'Newbie') + '</b><span class="muted small">' + sub + '</span></span><span class="lvbar"><i style="width:' + pct + '%"></i></span></span>' +
      '<span class="lvfire">' + FLAME + '<b>' + Number(st.current || 0) + '</b></span>' + IC.chev + '</button>';
  });
  function lvSheet() {
    var d = LV.data; if (!d) return;
    var L = d.level || {}, st = d.streak || {}, tot = Number(d.total || 0);
    var pct = L.next_min ? Math.max(4, Math.min(100, Math.round((tot - L.min) / (L.next_min - L.min) * 100))) : 100;
    var nextTxt = L.next_min ? (L.next_min - tot) + ' more songs to ' + esc(L.next_name) : 'Top level reached. You\'re a Riseroom Legend.';
    A.openSheet('<div class="lvtop"><span class="lvemo">' + ((LVL[L.key] || {}).e || '🎧') + '</span><span class="grow"><span class="muted small">Your listener level</span><b>' + esc(L.name || 'Newbie') + '</b></span>' +
        '<span class="lvstreak">' + FLAME + '<b>' + Number(st.current || 0) + '</b><span>day streak</span></span></div>' +
      '<div class="lvbar"><i style="width:' + pct + '%"></i></div>' +
      '<p class="muted small" style="margin:0">' + tot + ' songs played · ' + nextTxt + '</p>' +
      '<div class="lvstats"><div><b>' + Number(d.week || 0) + '</b><span>This week</span></div><div><b>' + (d.week_rank ? '#' + d.week_rank : '–') + '</b><span>Week rank</span></div><div><b>' + Number(st.best || 0) + '</b><span>Best streak</span></div></div>' +
      '<p class="muted small" style="margin:0">Levels: 🎧 Newbie, 🔎 Scout (25 songs), 🎯 Tastemaker (100), 👑 Legend (300). Your streak grows each day you play a song for 60 seconds.</p>' +
      '<div class="lvacts"><button class="btn gold press" data-a="myweek">Share my week</button><button class="btn dark press" data-go="chart" data-close>Weekly Top 10</button></div>' +
      '<button class="btn ghost" data-close>Close</button>');
  }
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-a="lvsheet"]'); if (b) { e.preventDefault(); lvSheet(); } });

  // Weekly Top 10
  var CH = { data: null, at: 0 };
  function loadChart(force) {
    if (!force && CH.data && Date.now() - CH.at < 120000) return;
    CH.at = Date.now();
    A.soft(SB.rpc('dee_weekly_chart', { p_limit: 10 })).then(function (d) { CH.data = d || { songs: [] }; if (S().route === 'chart') A.paint(true); });
  }
  function move(r) {
    if (!r.last_rank) return '<span class="mv new">New</span>';
    var dlt = Number(r.last_rank) - Number(r.rank);
    return dlt > 0 ? '<span class="mv up">▲ ' + dlt + '</span>' : dlt < 0 ? '<span class="mv down">▼ ' + (-dlt) + '</span>' : '<span class="mv same">–</span>';
  }
  A.view('chart', function () {
    loadChart();
    var songs = CH.data && CH.data.songs;
    var ws = CH.data && CH.data.week_start ? new Date(CH.data.week_start + 'T00:00:00') : null;
    var wsTxt = ws ? ws.toLocaleDateString('en-NG', { day: 'numeric', month: 'short' }) : '';
    var body = !CH.data ? A.skel(5) : !songs.length ? '<div class="tempty"><b>The chart starts filling up as people listen</b><span>Play songs in Listen &amp; Earn to push your favourites up.</span><button class="btn gold press" data-go="earn" style="margin-top:8px">Go to Listen &amp; Earn</button></div>' :
      '<section class="card chart">' + songs.map(function (r) {
        var art = (window.RRApp && RRApp.artUrl) ? RRApp.artUrl(r.song_id) : '';
        return '<button class="crow press" data-song="' + esc(r.song_id) + '"><span class="crank' + (r.rank <= 3 ? ' top' : '') + '">' + r.rank + '</span>' +
          '<span class="cart" style="' + (art ? 'background-image:url(\'' + esc(art) + '\')' : '') + '">' + (art ? '' : esc(A.initials(r.title || '?'))) + '</span>' +
          '<span class="grow"><b class="ellip">' + esc(r.title || 'Untitled') + '</b><span class="muted small ellip">' + esc(r.artist || '') + '</span></span>' +
          '<span class="cnum"><b>' + Number(r.streams).toLocaleString('en-NG') + '</b>' + move(r) + '</span></button>';
      }).join('') + '</section>';
    return A.head('Weekly Top 10', true) +
      '<p class="muted" style="margin:0 2px">The most played songs on Riseroom this week' + (wsTxt ? ', since Monday ' + esc(wsTxt) : '') + '. Every 60-second listen counts. A new chart starts every Monday.</p>' + body;
  });

  // "My week" share card (drawn on a canvas, 1080 x 1350)
  function wrapText(ctx, text, max) { text = String(text || ''); if (ctx.measureText(text).width <= max) return text; while (text.length > 1 && ctx.measureText(text + '…').width > max) text = text.slice(0, -1); return text + '…'; }
  function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function drawWeek(d) {
    var W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H;
    var x = c.getContext('2d'), F = 'Figtree, Inter, system-ui, sans-serif', D2 = '"Bricolage Grotesque", Inter, system-ui, sans-serif';
    var g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0d2147'); g.addColorStop(1, '#071226'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    var r1 = x.createRadialGradient(900, 80, 0, 900, 80, 700); r1.addColorStop(0, 'rgba(43,108,255,.35)'); r1.addColorStop(1, 'rgba(43,108,255,0)'); x.fillStyle = r1; x.fillRect(0, 0, W, H);
    var r2 = x.createRadialGradient(100, 1250, 0, 100, 1250, 600); r2.addColorStop(0, 'rgba(226,192,107,.18)'); r2.addColorStop(1, 'rgba(226,192,107,0)'); x.fillStyle = r2; x.fillRect(0, 0, W, H);
    var L = d.level || {}, st = d.streak || {}, emo = (LVL[L.key] || {}).e || '🎧';
    x.fillStyle = '#e2c06b'; x.font = '700 34px ' + F; x.fillText('Riseroom', 80, 120);
    x.fillStyle = '#a7b3c7'; x.font = '600 30px ' + F; x.fillText('My week on Riseroom', 80, 170);
    x.fillStyle = '#ffffff'; x.font = '800 150px ' + D2; x.fillText(String(Number(d.week || 0)), 80, 360);
    x.fillStyle = '#cfd8e6'; x.font = '600 40px ' + F; x.fillText(Number(d.week || 0) === 1 ? 'song played this week' : 'songs played this week', 80, 420);
    rr(x, 80, 470, 440, 150, 30); x.fillStyle = 'rgba(140,185,255,.10)'; x.fill();
    x.font = '60px ' + F; x.fillText(emo, 110, 568); x.fillStyle = '#a7b3c7'; x.font = '600 26px ' + F; x.fillText('Level', 200, 528); x.fillStyle = '#ffffff'; x.font = '800 48px ' + D2; x.fillText(L.name || 'Newbie', 200, 584);
    rr(x, 560, 470, 440, 150, 30); x.fillStyle = 'rgba(140,185,255,.10)'; x.fill();
    x.font = '60px ' + F; x.fillText('🔥', 590, 568); x.fillStyle = '#a7b3c7'; x.font = '600 26px ' + F; x.fillText('Streak', 680, 528); x.fillStyle = '#ffffff'; x.font = '800 48px ' + D2; x.fillText(Number(st.current || 0) + (Number(st.current) === 1 ? ' day' : ' days'), 680, 584);
    x.fillStyle = '#ffffff'; x.font = '800 44px ' + D2; x.fillText('My top songs', 80, 720);
    var top = d.top || [];
    if (!top.length) { x.fillStyle = '#a7b3c7'; x.font = '500 32px ' + F; x.fillText('Play songs this week to fill this card.', 80, 790); }
    top.forEach(function (t, i) {
      var y = 760 + i * 130; rr(x, 80, y, 920, 110, 26); x.fillStyle = i === 0 ? 'rgba(226,192,107,.16)' : 'rgba(140,185,255,.08)'; x.fill();
      x.fillStyle = i === 0 ? '#e2c06b' : '#59d1ff'; x.font = '800 44px ' + D2; x.fillText(String(i + 1), 115, y + 72);
      x.fillStyle = '#ffffff'; x.font = '700 36px ' + F; x.fillText(wrapText(x, t.title || 'Untitled', 640), 180, y + 50);
      x.fillStyle = '#a7b3c7'; x.font = '500 28px ' + F; x.fillText(wrapText(x, t.artist || '', 640), 180, y + 88);
      x.fillStyle = '#cfd8e6'; x.font = '700 28px ' + F; var pl = Number(t.plays) + (Number(t.plays) === 1 ? ' play' : ' plays'); x.fillText(pl, 980 - x.measureText(pl).width, y + 70);
    });
    rr(x, 80, 1170, 920, 110, 55); x.fillStyle = '#e2c06b'; x.fill();
    x.fillStyle = '#1a1405'; x.font = '800 38px ' + D2; var cta = 'Listen with me: riseroom.com.ng'; x.fillText(cta, (W - x.measureText(cta).width) / 2, 1238);
    return c;
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-a="myweek"]'); if (!b) return;
    e.preventDefault();
    A.openSheet('<div class="skel" style="height:420px;border-radius:20px"></div>');
    A.soft(SB.rpc('dee_my_week')).then(function (d) {
      if (!d) { A.openSheet('<p class="msg bad">Couldn\'t load your week. Check your connection and try again.</p><button class="btn ghost" data-close>Close</button>'); return; }
      var cv = drawWeek(d), url = cv.toDataURL('image/png');
      A.openSheet('<h2>My week</h2><img class="wkimg" src="' + url + '" alt="Your Riseroom week">' +
        '<button class="btn gold press" id="wkShare">Share</button><a class="btn dark press" id="wkSave" href="' + url + '" download="My Riseroom week.png">Save image</a>' +
        '<p class="muted small" style="margin:0;text-align:center">Post it on your WhatsApp status or X. If the buttons don\'t work, press and hold the image to save it.</p><button class="btn ghost" data-close>Close</button>');
      $('wkShare').onclick = function () {
        cv.toBlob(function (blob) {
          var file = blob && typeof File !== 'undefined' ? new File([blob], 'My Riseroom week.png', { type: 'image/png' }) : null;
          var text = 'My week on Riseroom: ' + Number(d.week || 0) + ' songs, ' + ((d.level || {}).name || 'Newbie') + ' level. Listen with me: https://riseroom.com.ng';
          if (file && navigator.canShare && navigator.canShare({ files: [file] })) navigator.share({ files: [file], text: text }).catch(function () {});
          else if (navigator.share) navigator.share({ text: text, url: 'https://riseroom.com.ng' }).catch(function () {});
          else { try { navigator.clipboard.writeText(text); A.toast('Text copied. Save the image and post it.'); } catch (_) {} }
        }, 'image/png');
      };
    });
  });
  A.view('inviteCard', function () {
    var code = String((S().account || {}).referral_code || '').replace(/^DEE/i, 'RISE');
    if (!code) return '';
    return '<section class="card invite"><div class="between"><h2>Invite friends, earn ₦50 each</h2><span class="tag pay">' + esc(code) + '</span></div><p class="muted" style="margin:0">Plus ₦100 when they make their first paid order.</p><button class="btn gold press" data-a="share">Share your invite</button></section>';
  });
  var board = { data: null, at: 0 };
  A.view('leaderboard', function () {
    if (Date.now() - board.at > 120000) { board.at = Date.now(); A.soft(SB.rpc('dee_listen_leaderboard_today', { p_limit: 50 })).then(function (d) { board.data = d; if (S().route === 'earn') A.paint(true); }); }
    var all = board.data && board.data.listeners ? board.data.listeners : [];
    if (!all.length) return '';
    var top = all.slice(0, 3), meI = all.findIndex(function (r) { return r.is_me; });
    var ini = function (n) { return esc(A.initials(n || 'Listener')); };
    var spot = function (r, i) { if (!r) return '<div class="pod p' + (i + 1) + ' empty"></div>'; return '<div class="pod p' + (i + 1) + (r.is_me ? ' me' : '') + '"><span class="pav">' + ini(r.name) + '<i>' + (i + 1) + '</i></span><b class="ellip">' + esc(r.name || 'Listener') + '</b><span>' + Number(r.listens || 0) + ' songs</span></div>'; };
    var line = all.slice(3, 5).map(function (r, k) { return '<span' + (r.is_me ? ' class="meb"' : '') + '><em>' + (k + 4) + '</em>' + esc(r.name || 'Listener') + '</span>'; }).join('');
    return '<section class="card board"><div class="between"><h2 style="font-size:17px">Today\'s top listeners</h2><span class="muted small">Resets at midnight</span></div>' +
      '<div class="podium">' + spot(top[1], 1) + spot(top[0], 0) + spot(top[2], 2) + '</div>' +
      (line ? '<div class="bline">' + line + '</div>' : '') +
      (meI >= 3 ? '<p class="bme">You\'re #' + (meI + 1) + ' today. Keep listening to climb.</p>' : meI < 0 ? '<p class="bme">Earn on a song today to join the board.</p>' : '') + '</section>';
  });

  // ================= Song of the day, daily rewards, super-like credit =================
  var sod = { at: 0, data: null }, rw = { at: 0, sum: null };
  function loadSod() {
    if (Date.now() - sod.at < 600000) return; sod.at = Date.now();
    A.soft(SB.rpc('dee_song_of_the_day')).then(function (d) { sod.data = d && d.song_id ? d : null; window.__rrSOD = sod.data ? String(sod.data.song_id) : ''; var r = S().route; if (r === 'earn' || r === 'song' || r === 'discover') A.paint(); });
  }
  A.view('sodcard', function () {
    loadSod(); var d = sod.data; if (!d) return '';
    var PL = A.player; PL.loadArts([d.song_id]);
    var art = PL.art(d.song_id);
    return '<button class="sod press" data-song="' + esc(d.song_id) + '"><span class="sodart" style="' + (art ? 'background-image:url(\'' + esc(art) + '\')' : 'background:' + A.artFor(d.song_id)) + '"><span class="sodstar">★</span></span>' +
      '<span class="grow"><span class="sodlbl">Song of the day</span><b class="ellip">' + esc(d.song_title || 'Song') + '</b><span class="muted small ellip">' + esc(d.artist_name || '') + ' · Listen and super like it</span></span>' + A.IC.chev + '</button>';
  });
  function loadRewards(force) {
    if (!force && Date.now() - rw.at < 120000) return Promise.resolve(rw.sum); rw.at = Date.now();
    return A.soft(SB.rpc('dee_reward_summary')).then(function (d) { rw.sum = d || null; if (d) showNewRewards(d); if (S().route === 'wallet') A.paint(); return d; });
  }
  function showNewRewards(d) {
    var fresh = (d.codes || []).filter(function (c) { if (c.status !== 'unused') return false; try { return !localStorage.getItem('rr-reward-seen-' + c.code); } catch (_) { return false; } });
    if (!fresh.length || !document.getElementById('sheet').hidden) return;
    var c = fresh[0]; try { localStorage.setItem('rr-reward-seen-' + c.code, '1'); } catch (_) {}
    var why = c.reason === 'song_of_day' ? 'Your song was Song of the day!' : c.reason === 'listener_of_day' ? 'You were the top listener of the day!' : 'A reward from Riseroom';
    A.openSheet('<div class="rwpop"><div class="rwburst" aria-hidden="true">' + Array.apply(null, Array(18)).map(function (_, i) { return '<i style="--a:' + (i * 20) + 'deg;--d:' + (i % 3) * 0.08 + 's"></i>'; }).join('') + '</div>' +
      '<span class="rwtrophy">' + (c.reason === 'song_of_day' ? '★' : '♛') + '</span><h2>' + esc(why) + '</h2><p class="muted" style="margin:0">Here\'s a ' + naira(c.amount_kobo) + ' reward code. Use it for super likes.</p>' +
      '<div class="rwcode"><span>' + esc(c.code) + '</span><button type="button" class="linkbtn" id="rwCopy">Copy</button></div>' +
      '<button class="btn gold press" id="rwUse">Add ₦50 to my wallet</button><button class="btn ghost" data-close>Later</button></div>');
    $('rwCopy').onclick = function () { try { navigator.clipboard.writeText(c.code); A.toast('Code copied'); } catch (_) {} };
    $('rwUse').onclick = function () { redeemCode(c.code, $('rwUse')); };
  }
  async function redeemCode(code, btn) {
    code = String(code || '').trim().toUpperCase(); if (code.length < 4) return A.toast('Type the code.');
    if (btn) { btn.disabled = true; btn.innerHTML = '<span class="spin"></span>Adding…'; }
    try {
      var r = await A.rpc('dee_reward_redeem', { p_code: code });
      A.closeSheet(); A.toast('★ ' + naira((r && r.amount_kobo) || 5000) + ' added. Spend it on super likes, gifts, promotions and services.'); loadRewards(true);
    } catch (e) { if (btn) { btn.disabled = false; btn.textContent = 'Try again'; } A.toast(/dee_reward_redeem|function|schema cache/i.test(String(e && e.message)) ? 'Reward codes are switching on soon.' : A.safeMsg(e)); }
  }
  A.view('rewardrow', function () {
    loadRewards(); var d = rw.sum || {}, cr = Number(d.credit_kobo || 0);
    return '<button class="cardrow press rwrow" id="rwRedeem"><span class="qi c5" style="width:44px;height:44px;border-radius:14px">' + A.IC.gift + '</span><span class="grow"><b>Redeem a code</b><span class="muted small">' + 'Song of the day and top listener win ₦50 codes' + '</span></span>' + A.IC.chev + '</button>';
  });
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('#rwRedeem'); if (!b) return;
    A.openSheet('<h2>Redeem a code</h2><p class="muted" style="margin:0">Your ₦50 reward goes to Added money in your wallet. Spend it on super likes (the artist gets half), promotions and services. It can\'t be withdrawn.</p><input class="input" id="rwIn" maxlength="24" placeholder="RR-XXXX-XXXX" autocapitalize="characters" style="text-transform:uppercase"><button class="btn gold press" id="rwGo">Redeem</button><button class="btn ghost" data-close>Cancel</button>');
    $('rwGo').onclick = function () { redeemCode($('rwIn').value, $('rwGo')); };
  });
  window.RRRewards = { load: loadRewards, sod: function () { return sod.data; } };

  window.RRPay = checkout;
  window.RRFeatures = {
    afterSignIn: function () { LV.data = null; LV.at = 0; confirmReturn(); setTimeout(function () { loadRewards(true); loadSod(); }, 2500); },
    earned: function () {
      try {
        var s = streak(), t = lagos();
        if (s.last !== t) { s.n = (s.n || 0) + 1; s.last = t; localStorage.setItem('rr-streak', JSON.stringify(s)); if (s.n > 1) A.toast(s.n + '-day streak! Keep it going.'); }
      } catch (_) {}
      board.at = 0;
    },
    // Pull to refresh: reload in the background and keep showing the current content meanwhile.
    refresh: function (route) {
      if (route === 'promote') loadPromo();
      if (route === 'distribute') loadDist();
      if (route === 'services') loadSvc();
      if (route === 'support') { if (sup.conv) loadMsgs(); else loadConvs(); }
      if (route === 'payments') loadPay();
      if (route === 'passes') A.soft(SB.rpc('dee_artist_my_pass')).then(function (d) { pass.data = d || false; A.paint(); });
      if (route === 'gifts') loadGifts();
      if (route === 'bills') loadBills();
      if (route === 'rules') loadRules();
    }
  };
})();
