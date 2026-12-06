/* Riseroom app by TURBO. Runs on TURBO OS.
   A brand-new app, built from scratch, on the same Riseroom database as the website.
   The database decides every naira: this app only asks and shows, exactly like the website does. */
(function () {
  'use strict';

  // ================= Setup =================
  var URL0 = window.DEE_SUPABASE_URL, KEY0 = window.DEE_SUPABASE_ANON_KEY;
  var NATIVE = window.RiseroomNative || null, BILL = window.RiseroomBilling || null;
  // In the Android app everything is here. On riseroom.com.ng this is the lite web version:
  // money, services and support; listening, Discover and tasks live in the app.
  var IS_APP = !!NATIVE;
  var APP_ONLY = {};   // everything works on the website too; the app is just lighter and plays in the background
  var root = document.getElementById('root');
  var SB = null;
  try { SB = window.supabase.createClient(URL0, KEY0); } catch (e) { SB = null; }

  var S = { user: null, account: null, route: 'home', stack: [], unread: 0,
    bal: null, earn: null, acc: null, tasks: null, subs: null, stats: null, notes: null, songs: null, loadedAt: 0 };
  var MIN_WD = 50000, WD_MAX = 50000, FEE = 5000, EARLY_PCT = 50;   // ₦50 charge on every withdrawal   // free on payout days; early withdrawal (other days) costs 40%   // ₦500 per withdrawal, no fee; server settings win when sent

  // ================= Small helpers =================
  function $(id) { return document.getElementById(id); }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function naira(k) { var n = Math.round((Number(k) || 0) / 100); return (n < 0 ? '−₦' : '₦') + Math.abs(n).toLocaleString('en-NG'); }
  function amtHtml(k) {
    if (k == null) return '<p class="amt"><span class="skel" style="width:170px;height:36px"></span></p>';
    var v = Math.abs(Number(k) || 0) / 100, w = Math.floor(v), ko = Math.round((v - w) * 100);
    return '<p class="amt" data-k="' + Number(k) + '">' + '<span class="cur">' + (Number(k) < 0 ? '−' : '') + '₦</span><span class="w">' + w.toLocaleString('en-NG') + '</span><span class="ko">.' + (ko < 10 ? '0' : '') + ko + '</span></p>';
  }
  function safeMsg(m) {
    var t = String((m && m.message) || m || '');
    if (/column|relation|function|permission denied|violates|duplicate key|syntax|PGRST|schema|constraint|could not find|postgres|sql|jwt|rpc|stack/i.test(t)) return 'Something went wrong on our side. Please try again.';
    return brandText(t) || 'Something went wrong. Please try again.';
  }
  function when(t) { try { return new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Africa/Lagos' }); } catch (_) { return ''; } }
  function lagosDay() { try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos' }).format(new Date()); } catch (_) { return new Date().toISOString().slice(0, 10); } }
  function brandText(t) { return t == null ? t : String(t).replace(/\bRise[\s\-_]*room\b/gi, 'Riseroom').replace(/DEE RECORDS support/gi, 'Riseroom support').replace(/(the )?DEE RECORDS team/gi, function (m, t) { return (t ? (t[0] === 'T' ? 'The ' : 'the ') : '') + 'Riseroom team'; }).replace(/\bN(?=\d)/g, '₦'); }
  function brandNote(n) { if (!n || typeof n !== 'object') return n; var o = Object.assign({}, n); ['title', 'body', 'message'].forEach(function (k) { if (o[k]) o[k] = brandText(o[k]); }); return o; }
  function initials(t) { return String(t || '?').replace(/[^A-Za-z ]/g, '').split(' ').filter(Boolean).slice(0, 2).map(function (w) { return w[0]; }).join('').toUpperCase() || 'R'; }
  function greeting() { var h = Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hour12: false, timeZone: 'Africa/Lagos' }).format(new Date())); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; }
  function short(n) { if (n == null) return '–'; n = Number(n) || 0; return n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'm' : n >= 1e3 ? (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'k' : String(n); }
  function deviceId() {
    try { var d = localStorage.getItem('dee_device_id'); if (!d) { d = crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(36).slice(2); localStorage.setItem('dee_device_id', d); } return d; } catch (_) { return ''; }
  }
  function toast(t) { var el = $('toast'); el.textContent = t; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(function () { el.hidden = true; }, 3800); }
  function ready() { try { if (NATIVE && NATIVE.ready) NATIVE.ready(); } catch (_) {} }
  async function rpc(fn, args) { var r = await SB.rpc(fn, args || {}); if (r.error) throw r.error; return r.data; }
  async function soft(p) { try { var r = await p; return r && !r.error ? r.data : null; } catch (_) { return null; } }
  var ART = ['linear-gradient(135deg,#e2c06b,#b8912f)', 'linear-gradient(135deg,#2b6fe0,#1b3f80)', 'linear-gradient(135deg,#7a5cd6,#2b2a4a)', 'linear-gradient(135deg,#2f7a57,#0f3a2b)', 'linear-gradient(135deg,#d6705c,#5a1f2b)', 'linear-gradient(135deg,#59d1ff,#1638a8)'];
  function artFor(id) { var h = 0; String(id || '').split('').forEach(function (c) { h = (h * 31 + c.charCodeAt(0)) >>> 0; }); return ART[h % ART.length]; }

  // ================= Icons =================
  function I(d, w, sz) { return '<svg width="' + (sz || 22) + '" height="' + (sz || 22) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (w || 2) + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; }
  var IC = {
    home: I('<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>'),
    music: I('<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>'),
    search: I('<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>'),
    edit: I('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>'),
    alert: I('<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/>'),
    insta: I('<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/>'),
    chart: I('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'),
    gift: I('<rect x="3" y="8" width="18" height="13" rx="2"/><path d="M3 12h18M12 8v13M12 8c-1.5-3-5-3.5-5-1s3 1 5 1c2 0 5 1.5 5-1s-3.5-2-5 1"/>'),
    phone: I('<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M11 18h2"/>'),
    heart: I('<path d="M12 21s-7-4.4-9.3-9A5.2 5.2 0 0 1 12 6.3 5.2 5.2 0 0 1 21.3 12c-2.3 4.6-9.3 9-9.3 9z"/>'),
    heartOn: '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 21s-7-4.4-9.3-9A5.2 5.2 0 0 1 12 6.3 5.2 5.2 0 0 1 21.3 12c-2.3 4.6-9.3 9-9.3 9z"/></svg>',
    chat: I('<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>'),
    share: I('<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/>'),
    plus: I('<path d="M12 5v14M5 12h14"/>', 2.6, 24),
    earn: I('<path d="M3 14v-2a9 9 0 0 1 18 0v2"/><rect x="2" y="14" width="5" height="7" rx="2"/><rect x="17" y="14" width="5" height="7" rx="2"/>'),
    wallet: I('<rect x="2" y="6" width="20" height="14" rx="3"/><path d="M16 13h2M2 10h20"/>'),
    bell: I('<path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 0 0 4 0"/>'),
    grid: I('<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>'),
    back: I('<path d="M15 6l-6 6 6 6"/>'),
    chev: I('<path d="M9 6l6 6-6 6"/>', 2, 18),
    signal: I('<path d="M2 20h.01M7 20v-4M12 20v-8M17 20V8M22 4v16"/>', 2, 16),
    upload: I('<path d="M12 3v12M7 8l5-5 5 5"/><path d="M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>'),
    send: I('<path d="M3 11l18-8-8 18-2-8-8-2z"/>'),
    task: I('<path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9"/>'),
    bank: I('<path d="M3 10l9-6 9 6M5 10v8M19 10v8M9 10v8M15 10v8M3 20h18"/>'),
    shield: I('<path d="M12 2l8 4v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6z"/><path d="M9 12l2 2 4-4"/>', 2, 18),
    up: I('<path d="M12 19V5M5 12l7-7 7 7"/>', 2, 18), down: I('<path d="M12 5v14M5 12l7 7 7-7"/>', 2, 18),
    clock: I('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', 2, 18),
    tick: I('<path d="M5 12l5 5 9-10"/>', 3, 30),
    play: '<svg width="30" height="30" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>',
    pause: '<svg width="30" height="30" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>',
    next: I('<path d="M5 5l10 7-10 7zM19 5v14"/>'),
    eye: I('<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', 2, 20),
    user: I('<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>'),
    lock: I('<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'),
    help: I('<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.7M12 17h.01"/>'),
    users: I('<circle cx="9" cy="8" r="4"/><path d="M2 21c1-4 3.5-6 7-6s6 2 7 6M16 4a4 4 0 0 1 0 8M22 21c-.6-2.6-2-4.4-4-5.3"/>'),
    out: I('<path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 17l5-5-5-5M15 12H3"/>'),
    spark: I('<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>'),
    doc: I('<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>'),
    star: I('<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>'),
    google: '<svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.9 6.2C12.5 13.6 17.8 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.9 7.2l7.6 5.9c4.4-4.1 7.1-10.1 7.1-17.6z"/><path fill="#FBBC05" d="M10.6 28.5c-.5-1.4-.8-2.9-.8-4.5s.3-3.1.8-4.5l-7.9-6.2C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.9-6.2z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.2 0-11.5-4.1-13.4-9.8l-7.9 6.2C6.6 42.6 14.6 48 24 48z"/></svg>'
  };
  var LOGO = '<svg viewBox="0 0 120 120" aria-hidden="true"><defs><linearGradient id="lg1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5aa2ff"/><stop offset="1" stop-color="#2f6fdb"/></linearGradient></defs><rect width="120" height="120" rx="30" fill="#10284f"/><path d="M30 92V56a30 30 0 0 1 60 0v36z" fill="url(#lg1)"/><rect x="40" y="70" width="10" height="18" rx="3" fill="#eef2fb"/><rect x="55" y="60" width="10" height="28" rx="3" fill="#fff"/><rect x="70" y="48" width="10" height="40" rx="3" fill="#e2c06b"/><rect x="26" y="90" width="68" height="5" rx="2.5" fill="#eef2fb"/></svg>';
  var TMARK = '<svg class="mark" viewBox="0 0 200 200" aria-hidden="true"><defs><linearGradient id="tb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9cc6ff"/><stop offset=".5" stop-color="#2b6cff"/><stop offset="1" stop-color="#1638a8"/></linearGradient><linearGradient id="tg" gradientUnits="userSpaceOnUse" x1="62" y1="0" x2="158" y2="0"><stop offset="0" stop-color="#f6e2a8"/><stop offset=".5" stop-color="#c9973d"/><stop offset="1" stop-color="#f3d68e"/></linearGradient></defs><rect x="6" y="6" width="188" height="188" rx="48" fill="#0a1a46"/><g transform="skewX(-12) translate(22 0)"><path d="M62 52H158V84H124V152H96V84H62Z" fill="url(#tb)"/><path d="M62 52H158" stroke="url(#tg)" stroke-width="6" stroke-linecap="round"/><rect x="24" y="56" width="28" height="7" rx="3.5" fill="#59d1ff"/><rect x="34" y="69" width="18" height="7" rx="3.5" fill="#59d1ff" opacity=".7"/><rect x="42" y="80" width="10" height="5" rx="2.5" fill="#59d1ff" opacity=".45"/></g></svg>';
  function byTurbo() { return '<div class="byturbo"><span class="tm">' + TMARK + 'Riseroom by TURBO</span><span>Runs on TURBO OS · Payments by TURBO Pay</span></div>'; }

  // ================= Sheet =================
  function openSheet(html) { $('sheetBody').innerHTML = html; $('sheet').hidden = false; fitSheet(); }
  // iPhone keyboard: the dark backdrop always covers the whole screen; only the panel moves up above the keyboard
  function fitSheet() {
    var vv = window.visualViewport, sh = $('sheet'); if (!sh) return;
    document.documentElement.classList.toggle('sheet-open', !sh.hidden);   // page scroll is locked only while a sheet is open
    sh.style.top = ''; sh.style.height = ''; sh.style.bottom = '';
    var pn = sh.querySelector('.sheet-panel'); if (!pn) return;
    if (!vv || sh.hidden) { pn.style.marginBottom = ''; pn.style.maxHeight = ''; return; }
    var kb = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
    pn.style.marginBottom = kb > 60 ? kb + 'px' : '';
    pn.style.maxHeight = kb > 60 ? Math.max(240, vv.height - 16) + 'px' : '';
  }
  try { new MutationObserver(function () { fitSheet(); }).observe($('sheet'), { attributes: true, attributeFilter: ['hidden'] }); } catch (_) {}
  if (window.visualViewport) { visualViewport.addEventListener('resize', fitSheet); visualViewport.addEventListener('scroll', fitSheet); }
  document.addEventListener('focusout', function () { setTimeout(fitSheet, 350); });
  document.addEventListener('focusin', function (e) {
    var t = e.target; if (!t || !t.closest || !t.closest('#sheetBody')) return;
    setTimeout(function () { fitSheet(); try { t.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (_) {} }, 300);
  });
  function closeSheet() { $('sheet').hidden = true; $('sheetBody').innerHTML = ''; fitSheet(); }
  $('sheet').addEventListener('click', function (e) { if (e.target.closest('[data-close]')) closeSheet(); });

  // ================= Boot and sign-in =================
  function bootHtml(text) {
    return '<div class="boot"><div class="bootglow" aria-hidden="true"></div><div class="bootlogo">' + LOGO + '</div><b class="bootname">Riseroom</b><span class="boottext">' + esc(text || 'Opening Riseroom…') + '</span><div class="bootbar"><i></i></div>' +
      '<div class="bootos"><span class="tm">' + TMARK + 'TURBO OS</span><span>Riseroom by TURBO</span></div></div>';
  }
  function bootScreen(text) {
    var b = root.querySelector('.boot');
    if (b) { var t = b.querySelector('.boottext'); if (t) t.textContent = text || 'Opening Riseroom…'; return; }   // keep the same screen, just change the line
    root.innerHTML = bootHtml(text);
  }

  async function start() {
    if (!SB) { root.innerHTML = '<div class="boot"><span>Riseroom couldn\'t start. Check your connection and reopen the app.</span></div>'; ready(); return; }
    bootScreen();
    var s = null;
    try { var r = await SB.auth.getSession(); s = r && r.data && r.data.session; } catch (_) {}
    if (s && s.user) {
      // Open instantly with the last saved screen data, then check and refresh in the background.
      var c = readCache(s.user.id);
      if (c && c.account) { Object.assign(S, c); S.user = s.user; S.loadedAt = 0; go(startRoute(), true); }
      enter(s.user, !!(c && c.account));
    } else showAuth('login');
    SB.auth.onAuthStateChange(function (ev, session) {
      if (ev === 'SIGNED_IN' && session && session.user && !S.user) enter(session.user);
    });
  }

  var authMode = 'login', authBusy = false;
  function showAuth(mode, msg, kind) {
    S.user = null; S.account = null;
    authMode = mode || authMode;
    var signup = authMode === 'signup';
    root.innerHTML = '<div class="auth"><div class="wrap">' +
      '<div class="logo">' + LOGO + '<h1>' + (signup ? 'Join Riseroom' : 'Welcome back') + '</h1><p>' + (signup ? 'Artists get heard. Music lovers get paid to listen.' : 'Sign in to continue') + '</p></div>' +
      '<div class="seg" role="tablist"><button type="button" role="tab" data-mode="login" aria-selected="' + !signup + '">Sign in</button><button type="button" role="tab" data-mode="signup" aria-selected="' + signup + '">Create account</button></div>' +
      '<button type="button" class="btn google press" id="gBtn">' + IC.google + 'Continue with Google</button>' +
      '<div class="or">or use your email</div>' +
      (msg ? '<p class="msg ' + (kind || 'bad') + '" role="alert">' + esc(msg) + '</p>' : '') +
      '<form id="authForm" novalidate style="display:flex;flex-direction:column;gap:14px">' +
      (signup ? field('aName', 'Artist or display name', 'text', 'name', 'Your name') + field('aPhone', 'Phone number', 'tel', 'tel', '0803 123 4567') +
        field('aGenre', 'Main genre (optional)', 'text', 'off', 'Afrobeats, Gospel…') + field('aRef', 'Referral code (optional)', 'text', 'off', '') : '') +
      field('aEmail', 'Email address', 'email', 'email', 'you@example.com') +
      '<div class="field"><label for="aPass">Password</label><div class="pw"><input class="input" id="aPass" type="password" autocomplete="' + (signup ? 'new-password' : 'current-password') + '" placeholder="' + (signup ? 'At least 8 characters' : 'Your password') + '"><button type="button" id="pwT" aria-label="Show password">' + IC.eye + '</button></div></div>' +
      '<button type="submit" class="btn gold press" id="aGo">' + (signup ? 'Create account' : 'Sign in') + '</button>' +
      '</form>' +
      (signup ? '<p class="muted small" style="text-align:center;margin:0">By creating an account you agree to the <a href="/terms">Terms</a> and <a href="/privacy">Privacy policy</a>.</p>'
              : '<button type="button" class="btn ghost" id="forgot">Forgot password?</button>') +
      byTurbo() + '</div></div>';
    ready();
    root.querySelectorAll('[data-mode]').forEach(function (b) { b.onclick = function () { showAuth(b.dataset.mode); }; });
    $('pwT').onclick = function () { var p = $('aPass'); p.type = p.type === 'password' ? 'text' : 'password'; };
    $('gBtn').onclick = google;
    if ($('forgot')) $('forgot').onclick = function () {
      var e = ($('aEmail').value || '').trim().toLowerCase();
      location.href = '/artist-reset-password.html' + (/^[^\s@]+@[^\s@]+$/.test(e) ? '?email=' + encodeURIComponent(e) : '');
    };
    $('authForm').onsubmit = function (e) { e.preventDefault(); submitAuth(); };
  }
  function field(id, label, type, ac, ph) {
    return '<div class="field"><label for="' + id + '">' + label + '</label><input class="input" id="' + id + '" type="' + type + '" autocomplete="' + ac + '" placeholder="' + esc(ph) + '"' + (type === 'tel' ? ' inputmode="tel"' : '') + '></div>';
  }
  function setGo(on, label) { var b = $('aGo'); if (!b) return; b.disabled = on; b.innerHTML = on ? '<span class="spin"></span>' + esc(label) : (authMode === 'signup' ? 'Create account' : 'Sign in'); }

  async function google() {
    try {
      $('gBtn').disabled = true;
      var r = await SB.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: IS_APP ? 'https://riseroom.com.ng/artist-portal.html' : location.origin + '/app/index.html', queryParams: { prompt: 'select_account' } } });
      if (r.error) throw r.error;
    } catch (e) { showAuth(authMode, safeMsg(e)); }
  }

  async function submitAuth() {
    if (authBusy) return;
    var email = ($('aEmail').value || '').trim().toLowerCase(), pass = $('aPass').value || '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return showAuth(authMode, 'Enter a valid email address.');
    if (pass.length < (authMode === 'signup' ? 8 : 1)) return showAuth(authMode, authMode === 'signup' ? 'Use a password of at least 8 characters.' : 'Enter your password.');
    authBusy = true;
    try {
      if (authMode === 'signup') {
        var name = ($('aName').value || '').trim();
        if (name.length < 2) throw new Error('Enter your artist or display name.');
        setGo(true, 'Creating your account…');
        var dv = deviceId();
        if (dv) { var taken = await soft(SB.rpc('dee_device_taken', { p_device_id: dv })); if (taken === true) throw new Error('This phone already has a Riseroom account. Sign in with that account instead. Riseroom allows one account per person.'); }
        var ref = ($('aRef').value || '').trim().toUpperCase().replace(/^RISE/, 'DEE');
        var up = await SB.auth.signUp({ email: email, password: pass, options: { emailRedirectTo: IS_APP ? 'https://riseroom.com.ng/artist-portal.html' : location.origin + '/app/index.html', data: {
          account_type: 'dee_artist', display_name: name, phone: ($('aPhone').value || '').trim(), country: 'Nigeria',
          genre: ($('aGenre').value || '').trim(), referral_code: ref.indexOf('-') >= 0 ? '' : ref, promo_code: '' } } });
        if (up.error) throw up.error;
        var exists = up.data && up.data.user && Array.isArray(up.data.user.identities) && up.data.user.identities.length === 0;
        authBusy = false;
        if (exists) return showAuth('login', 'An account with this email already exists. Sign in instead.', 'info');
        if (up.data && up.data.session && up.data.user) return enter(up.data.user);
        return showAuth('login', 'Account created. We sent a link to ' + email + '. Open it to verify your email, then sign in. Check spam if you don\'t see it.', 'good');
      }
      setGo(true, 'Signing in…');
      var gate = await soft(SB.rpc('dee_login_gate', { p_email: email }));
      if (gate && gate.locked) throw new Error('Too many wrong passwords. Please wait ' + (gate.minutes || 15) + ' minutes, then try again.');
      var r = await SB.auth.signInWithPassword({ email: email, password: pass });
      if (r.error) {
        var f = await soft(SB.rpc('dee_login_failed', { p_email: email }));
        if (f && f.locked) throw new Error('Too many wrong passwords. Please wait 15 minutes, then try again.');
        throw new Error(/invalid login/i.test(r.error.message) ? 'Wrong email or password.' : /not confirmed/i.test(r.error.message) ? 'Verify your email first. Check your inbox for the link.' : r.error.message);
      }
      soft(SB.rpc('dee_login_ok', { p_email: email }));
      authBusy = false;
      enter(r.data.user);
    } catch (e) { authBusy = false; showAuth(authMode, safeMsg(e)); }
  }

  var CACHE_KEYS = ['account', 'bal', 'earn', 'acc', 'tasks', 'subs', 'stats', 'notes', 'unread'];
  function readCache(uid) { try { var c = JSON.parse(localStorage.getItem('rr-app-cache-' + uid) || 'null'); return c && typeof c === 'object' ? c : null; } catch (_) { return null; } }
  function saveCache() {
    if (!S.user) return;
    var c = {}; CACHE_KEYS.forEach(function (k) { c[k] = S[k]; });
    try { localStorage.setItem('rr-app-cache-' + S.user.id, JSON.stringify(c)); } catch (_) {}
  }
  var tabUsed = false;
  // The address remembers the screen you're on (#earn, #song/<id>), so a reload brings you back to it.
  var ROUTES = ['chart','album','summary','home','wallet','earn','music','submit','tasks','alerts','ai','profile','more','discover','song','promote','passes','pitch','distribute','services','support','payments','gifts','bills','rules'];
  function syncHash() {
    try {
      var r = S.route || 'home', h = r === 'home' ? '' : (r === 'song' && window.rrSongId && window.rrSongId() ? 'song/' + encodeURIComponent(window.rrSongId()) : r === 'album' && P.albumKey ? 'album/' + encodeURIComponent(P.albumKey) : r);
      if (ROUTES.indexOf(r) < 0) h = '';
      var want = location.pathname + location.search + (h ? '#' + h : '');
      if (location.pathname + location.search + location.hash !== want) history.replaceState(history.state, '', want);
    } catch (_) {}
    saveLast();
  }
  // TURBO OS remembers where you stopped: screen and scroll position, even after closing the app
  var restoreY = null, lastSaveT = 0, lastReady = false;
  function saveLast() {
    try { if (S.user && lastReady) localStorage.setItem('rr-last-' + S.user.id, JSON.stringify({ h: location.hash || '', y: Math.round(window.scrollY || 0), t: Date.now() })); } catch (_) {}
  }
  window.addEventListener('scroll', function () { var n = Date.now(); if (n - lastSaveT > 700) { lastSaveT = n; saveLast(); } }, { passive: true });
  document.addEventListener('visibilitychange', function () { if (document.hidden) saveLast(); });
  window.addEventListener('pagehide', saveLast);
  function lastRoute() {
    try {
      if (!S.user) return '';
      var L = JSON.parse(localStorage.getItem('rr-last-' + S.user.id) || 'null');
      if (!L || Date.now() - L.t > 7 * 864e5) return '';
      if (L.h) history.replaceState(history.state, '', location.pathname + location.search + L.h);
      var r = hashRoute() || (L.h ? '' : 'home');
      if (r) restoreY = Number(L.y) || 0;
      return r;
    } catch (_) { return ''; }
  }
  function hashRoute() {
    var h = decodeURIComponent((location.hash || '').slice(1));
    if (!h || h.indexOf('=') >= 0) return '';          // sign-in links put tokens in the address: not a screen
    var am = /^album\/(.+)$/.exec(h); if (am) { P.albumKey = am[1]; return 'album'; }
    var m = /^song\/(.+)$/.exec(h);
    if (m) { if (window.rrSetSong) { window.rrSetSong(m[1]); return 'song'; } return 'earn'; }
    return ROUTES.indexOf(h) >= 0 ? h : '';
  }
  function startRoute() {
    var fromHash = hashRoute(); if (fromHash) return fromHash;
    var q = new URLSearchParams(location.search), t = tabUsed ? '' : (q.get('tab') || '');
    tabUsed = true;
    if (q.has('tab')) { q.delete('tab'); try { history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') ); } catch (_) {} }
    if (!t) { var lr = lastRoute(); if (lr) return lr; }
    var map = { wallet: 'wallet', listen: 'earn', earn: 'earn', submit: 'submit', tasks: 'tasks', notifications: 'alerts', alerts: 'alerts', promote: 'promote', plans: 'passes', support: 'support', payments: 'payments', releases: 'music', music: 'music' };
    return map[t] || 'home';
  }

  var entering = false;
  async function enter(user, quiet) {
    if (entering || !user) return; entering = true;
    if (!quiet) bootScreen('Loading your account…');
    try {
      // Two-step sign-in, if this account uses an authenticator app
      var aal = await SB.auth.mfa.getAuthenticatorAssuranceLevel();
      if (aal.data && aal.data.nextLevel === 'aal2' && aal.data.currentLevel !== 'aal2') { entering = false; return mfaScreen(user); }
      var prov = (user.app_metadata && user.app_metadata.providers) || [];
      if ((user.app_metadata && user.app_metadata.provider) === 'google' || prov.indexOf('google') >= 0) {
        var g = await rpc('dee_complete_google_artist_signup');
        if (!g || !g.success) throw new Error('Google sign-in worked, but your account could not be prepared. Contact Riseroom support.');
      }
      var acct = null;
      for (var i = 0; i < 6 && !acct; i++) {
        var a = await SB.from('dee_artist_accounts').select('*').eq('auth_user_id', user.id).maybeSingle();
        acct = a.data;
        if (!acct) await new Promise(function (r) { setTimeout(r, 500 * (i + 1)); });
      }
      if (!acct) throw new Error('Your account is not ready yet. Try again in a moment.');
      var dc = await SB.rpc('dee_turbo_device_check', { p_device_id: deviceId(), p_user_agent: (navigator.userAgent || '').slice(0, 300) });
      if (dc.error || !dc.data || typeof dc.data !== 'object') throw new Error('Riseroom could not verify this phone. Check your connection and try again.');
      var wasIn = !!S.user;
      S.user = user; S.account = acct;
      soft(SB.rpc('dee_artist_touch_activity'));
      entering = false;
      if (!wasIn || !quiet) go(startRoute(), true);
      loadAll(true);
      pushSetup();
      liveAlerts();
      if (window.RRFeatures && window.RRFeatures.afterSignIn) window.RRFeatures.afterSignIn();
    } catch (e) {
      entering = false;
      root.innerHTML = '<div class="auth"><div class="wrap"><div class="logo">' + LOGO + '<h1>Couldn\'t open</h1><p>' + esc(safeMsg(e)) + '</p></div><button class="btn gold" id="retry">Try again</button><button class="btn ghost" id="so">Sign out</button></div></div>';
      ready();
      $('retry').onclick = function () { enter(user); };
      $('so').onclick = signOut;
    }
  }

  async function mfaScreen(user) {
    root.innerHTML = '<div class="auth"><div class="wrap"><div class="logo">' + LOGO + '<h1>Two-step sign-in</h1><p>Enter the 6-digit code from your authenticator app.</p></div>' +
      '<input class="input" id="mfaCode" inputmode="numeric" maxlength="6" placeholder="123456" style="text-align:center;font-size:24px;letter-spacing:.3em"><p class="msg bad" id="mfaMsg" hidden></p>' +
      '<button class="btn gold" id="mfaGo">Verify</button><button class="btn ghost" id="so">Sign out</button></div></div>';
    ready();
    $('so').onclick = signOut;
    $('mfaCode').oninput = function (e) { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 6); };
    $('mfaGo').onclick = async function () {
      var b = $('mfaGo'); b.disabled = true;
      try {
        var f = await SB.auth.mfa.listFactors(); var fac = ((f.data && f.data.totp) || []).find(function (x) { return x.status === 'verified'; });
        if (!fac) throw new Error('No authenticator found on this account. Contact Riseroom support.');
        var v = await SB.auth.mfa.challengeAndVerify({ factorId: fac.id, code: $('mfaCode').value.trim() });
        if (v.error) throw v.error;
        enter(user);
      } catch (e) { var m = $('mfaMsg'); m.hidden = false; m.textContent = /invalid/i.test(String(e.message)) ? 'That code didn\'t work. Try the newest code.' : safeMsg(e); b.disabled = false; }
    };
  }

  async function signOut() {
    stopSong();
    try { await SB.auth.signOut(); } catch (_) {}
    S = { user: null, account: null, route: 'home', stack: [], unread: 0, bal: null, earn: null, acc: null, tasks: null, subs: null, stats: null, notes: null, songs: null, loadedAt: 0 };
    showAuth('login');
  }

  // ================= Data =================
  async function loadAll(force) {
    if (!S.user) return;
    if (!force && Date.now() - S.loadedAt < 15000) return;
    S.loadedAt = Date.now();
    setTimeout(function () { if (!S.songs && P && !P.loading) loadSongs(true); }, 1500);   // songs and covers ready before Listen & Earn opens
    var uid = S.user.id;
    var res = await Promise.all([
      soft(SB.rpc('dee_balance_summary')), soft(SB.rpc('dee_my_earnings')), soft(SB.rpc('dee_my_payout_account')),
      soft(SB.rpc('dee_tasks_for_me')),
      soft(SB.from('dee_artist_portal_submissions').select('id,song_title,genre,status,created_at,album_title,paid_listens,listen_removed').eq('auth_user_id', uid).order('created_at', { ascending: false }).limit(40)),
      soft(SB.rpc('dee_my_artist_stats')),
      soft(SB.from('dee_artist_notifications').select('id,title,message,read_at,created_at').eq('auth_user_id', uid).order('created_at', { ascending: false }).limit(40))
    ]);
    if (res[0] && res[0].balance_kobo != null) S.bal = res[0];
    if (res[1]) { S.earn = res[1]; if (Number(res[1].min_withdraw_kobo) > 0) MIN_WD = Number(res[1].min_withdraw_kobo); }
    if (res[2] && res[2].account_number) S.acc = res[2];
    if (Array.isArray(res[3])) S.tasks = res[3];
    if (Array.isArray(res[4])) S.subs = res[4];
    S.stats = Array.isArray(res[5]) ? res[5][0] : (res[5] || S.stats);
    if (Array.isArray(res[6])) { S.notes = res[6].map(brandNote); S.unread = res[6].filter(function (n) { return !n.read_at; }).length; }
    if (!S.bal && !S.earn) { S.bal = S.bal || { balance_kobo: 0 }; }
    saveCache();
    paint();
  }
  function balance() { return S.bal ? Number(S.bal.balance_kobo) : (S.earn ? Number(S.earn.available_kobo || 0) : null); }
  function canWithdraw() { return Number(S.earn && (S.earn.withdrawable_kobo != null ? S.earn.withdrawable_kobo : S.earn.available_kobo) || 0); }
  // Withdrawals: Tuesdays only (Lagos time). The server's day list wins when it sends one.
  function lagosWeekday() { try { return new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone: 'Africa/Lagos' }).format(new Date()); } catch (_) { return ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][new Date().getDay()]; } }
  function wdDays() { var b = S.bal || {}; var d = b.withdraw_days && b.withdraw_days !== 'any day' ? String(b.withdraw_days) : 'Tuesday and Friday'; return d; }
  function wdToday() { var b = S.bal || {}; if (b.withdraw_next === 'today') return true; return wdDays().toLowerCase().indexOf(lagosWeekday().toLowerCase()) >= 0; }
  var EARLY = { left: null, at: 0 };
  function loadEarly(force) {
    if (!force && Date.now() - EARLY.at < 60000) return; EARLY.at = Date.now();
    soft(SB.rpc('dee_my_early_left')).then(function (d) { if (d && d.left != null) { var ch = EARLY.left !== Number(d.left); EARLY.left = Number(d.left); if (ch && S.route === 'wallet') paint(true); } });
  }
  var BOLT = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 2 4 14h7l-1 8 9-12h-7z"/></svg>';
  function breakCard() {
    if (!S.bal || (S.earn && S.earn.withdrawals_on === false)) return '';
    loadEarly();
    var left = EARLY.left == null ? 3 : EARLY.left, free = wdToday();
    var pips = '<span class="brkpips" aria-hidden="true">' + [0, 1, 2].map(function (i) { return '<i' + (i < left ? ' class="on"' : '') + '></i>'; }).join('') + '</span>';
    var sub = left === 0 ? 'You\'ve used all 3 this month. Withdraw free on ' + esc(wdDays()) + '.'
      : free ? 'Today is free. On other days you can break early, 3 times a month.'
      : 'Can\'t wait for ' + esc(wdDays()) + '? Withdraw today: you get half, half is the early fee.';
    var inner = '<span class="brkic">' + BOLT + '</span><span class="grow"><b>Break early · 50/50</b><span class="muted small">' + sub + '</span></span>' +
      '<span class="brkleft"><b>' + left + ' of 3</b><span>left this month</span>' + pips + '</span>';
    return free || left === 0 ? '<div class="brk">' + inner + '</div>' : '<button class="brk press" data-a="withdraw">' + inner + '</button>';
  }
  var WA_SVG = '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.3 2.2 2.2 0 0 0 .2-1.3c-.1-.1-.3-.2-.5-.3z"/></svg>';
  function alertCard() {
    if (!S.bal) return '';
    return '<a class="wacard press" href="https://wa.me/2347240517341?text=' + encodeURIComponent('Hi TURBO, alert me when my withdrawal lands') + '" target="_blank" rel="noopener">' +
      '<span class="waci">' + WA_SVG + '</span><span class="grow"><b>Turn on WhatsApp alerts</b><span class="muted small">Free. Message TURBO from the number on your profile and we\'ll tell you the moment your withdrawal lands.</span></span>' +
      '<span class="wago">Turn on</span></a>';
  }
  function wdBadge() {
    var b = S.bal; if (!b) return '';
    if ((S.earn && S.earn.withdrawals_on === false)) return '<span class="badge warn">Withdrawals paused</span>';
    return wdToday() ? '<span class="badge ok">Free withdrawal today</span>' : '<span class="badge">Next free withdrawal: ' + esc(b.withdraw_next && b.withdraw_next !== 'today' ? b.withdraw_next : wdDays()) + '</span>';
  }
  // Negative balance: unpaid song fees (₦50 every 2 days). Clear it with TURBO Pay.
  function debtKobo() { var o = Number(S.bal && S.bal.owed_kobo || 0), b = balance(); return Math.max(o, b != null && b < 0 ? -b : 0); }
  function debtCard() {
    var d = debtKobo(); if (!(d > 0)) return '';
    return '<section class="debt"><div class="row" style="gap:12px;align-items:flex-start">' + IC.alert + '<div class="grow"><b>Your balance is −' + naira(d) + '</b>' +
      '<p>Song fees (₦50 every 2 days) weren\'t covered. Pay with TURBO Pay to clear it and keep your songs in Listen &amp; Earn. Your next earnings will also pay it first.</p></div></div>' +
      '<button class="btn gold press" data-a="paydebt">Pay ' + naira(Math.max(d, 50000)) + ' with TURBO Pay</button>' +
      '<button class="linkbtn" data-go="music" style="align-self:center">Can\'t pay? Take a song down</button></section>';
  }
  // Take a song out of Listen & Earn at once: its ₦50 fee stops from now on.
  function takedownSheet(id, title) {
    openSheet('<h2>Take down “' + esc(title) + '”?</h2>' +
      '<ul class="tdlist"><li>It leaves Listen &amp; Earn and Discover <b>right away</b>.</li><li>The <b>₦50 every 2 days</b> fee stops for this song.</li><li>Fees you already owe stay until they\'re paid.</li><li>To bring it back later, submit it again.</li></ul>' +
      '<label class="agree"><input type="checkbox" id="tdOk"> <span>I agree to take this song down</span></label>' +
      '<p class="msg bad" id="tdMsg" hidden></p><button class="btn danger press" id="tdGo" disabled>Take it down now</button><button class="btn ghost" data-close>Keep my song</button>');
    var ok = $('tdOk'), go = $('tdGo');
    ok.onchange = function () { go.disabled = !ok.checked; };
    go.onclick = async function () {
      go.disabled = true; go.innerHTML = '<span class="spin"></span>Taking it down…';
      try {
        await rpc('dee_song_takedown', { p_song_id: String(id) });
        (S.subs || []).forEach(function (x) { if (String(x.id) === String(id)) x.status = 'taken_down'; });
        if (S.songs) S.songs = S.songs.filter(function (x) { return String(x.song_id) !== String(id); });
        saveCache(); closeSheet(); toast('“' + title + '” was taken down. Its fee has stopped.'); paint(true);
        S.loadedAt = 0; loadAll(true);
      } catch (e) {
        go.disabled = false; go.textContent = 'Take it down now';
        var m = $('tdMsg'); m.hidden = false;
        m.textContent = /dee_song_takedown|function|does not exist|schema cache/i.test(String(e && e.message)) ? 'Taking songs down isn\'t switched on yet. Message Support and we\'ll do it for you.' : safeMsg(e);
      }
    };
  }
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-takedown]'); if (b) { e.preventDefault(); takedownSheet(b.dataset.takedown, b.dataset.title); } });
  function owedHtml() { var o = Number(S.bal && S.bal.owed_kobo || 0); return o > 0 ? '<p class="owed">You owe ' + naira(o) + ' in song fees. Your next money pays this first.</p>' : ''; }
  function statusOf(s) {
    var st = String(s || '').toLowerCase();
    if (/awaiting_payment|unpaid/.test(st)) return { k: 'pay', label: 'Pay to send' };
    if (/live|approved|published|released|distributed|complete/.test(st)) return { k: 'live', label: 'Live' };
    if (/taken_down|takedown|removed/.test(st)) return { k: 'bad', label: 'Taken down' };
    if (/reject|declin|cancel/.test(st)) return { k: 'bad', label: 'Not approved' };
    return { k: 'review', label: 'In review' };
  }

  // ================= Navigation =================
  var TABS = IS_APP ? { home: 1, discover: 1, submit: 1, earn: 1, wallet: 1 } : { home: 1, promote: 1, submit: 1, wallet: 1, more: 1 };
  var soonDefault = 'Community';
  // Every screen remembers where you scrolled to; back (or returning to a tab) brings you there again.
  // While typing, hide the bottom bar so it doesn't float above the keyboard (iPhone and Android)
  document.addEventListener('focusin', function (e) { if (e.target.matches && e.target.matches('input:not([type=checkbox]):not([type=radio]):not([type=file]),textarea,select')) document.body.classList.add('typing'); });
  document.addEventListener('focusout', function () { setTimeout(function () { var a = document.activeElement; if (!a || !a.matches || !a.matches('input,textarea,select')) document.body.classList.remove('typing'); }, 120); });
  var SCROLLS = {};
  function keepScroll() { if (S.route) SCROLLS[S.route] = window.scrollY; }
  function backTo(y) {
    if (!y) { window.scrollTo(0, 0); return; }
    var tries = 0, stop = false, quit = function () { stop = true; };
    ['touchstart', 'wheel', 'keydown'].forEach(function (ev) { window.addEventListener(ev, quit, { once: true, passive: true }); });
    (function again() { if (stop) return; window.scrollTo(0, y); if (Math.abs(window.scrollY - y) > 4 && ++tries < 12) setTimeout(again, 120); })();
  }
  function go(route, reset) {
    keepScroll();
    var from = S.route;
    if (reset) S.stack = [];
    else if (S.route && S.route !== route && !TABS[route]) S.stack.push(S.route);
    else if (TABS[route]) S.stack = [];
    S.route = route;
    paint(true);
    // Tabs come back where you left them; a newly opened screen starts at the top
    if (restoreY != null) { var ry = restoreY; restoreY = null; backTo(ry); setTimeout(function () { lastReady = true; }, 2500); }
    else if (!lastReady) setTimeout(function () { lastReady = true; }, 1500);
    else if (TABS[route] && from !== route) backTo(SCROLLS[route] || 0); else window.scrollTo(0, 0);
    syncHash();
    if (route !== 'earn') ready();
  }
  window.rrAppBack = function () {
    if (!$('sheet').hidden) { closeSheet(); return true; }
    if (!S.user) return false;
    if (S.stack.length) { keepScroll(); S.route = S.stack.pop(); paint(true); backTo(SCROLLS[S.route] || 0); syncHash(); return true; }
    if (S.route !== 'home') { go('home', true); return true; }
    return false;
  };

  function shell(inner) {
    var r = S.route;
    var cur = function (n) { return r === n ? ' aria-current="page"' : ''; };
    return '<div class="screen"><div class="page" data-r="' + r + '">' + inner + '</div></div>' +
      '<nav class="nav" aria-label="App navigation">' +
      '<button class="navb" data-go="home"' + cur('home') + '>' + IC.home + 'Home</button>' +
      (IS_APP ? '<button class="navb" data-go="discover"' + cur('discover') + '>' + IC.search + 'Discover</button>'
              : '<button class="navb" data-go="promote"' + cur('promote') + '>' + IC.send + 'Promote</button>') +
      '<button class="navb cta" data-go="submit" aria-label="Submit a song"' + cur('submit') + '><span class="plus">' + IC.plus + '</span>Submit</button>' +
      (IS_APP ? '<button class="navb" data-go="earn"' + cur('earn') + '>' + IC.earn + 'Earn</button>'
              : '<button class="navb" data-go="wallet"' + cur('wallet') + '>' + IC.wallet + 'Wallet</button>') +
      (IS_APP ? '<button class="navb" data-go="wallet"' + cur('wallet') + '>' + IC.wallet + 'Wallet</button>'
              : '<button class="navb" data-go="more"' + cur('more') + '>' + IC.grid + 'More</button>') + '</nav>';
  }
  function head(title, back) {
    if (!title) {
      var a = S.account || {}; var name = a.display_name || a.artist_name || 'Riseroom';
      return '<header class="head"><div class="row" style="min-width:0"><button class="av" data-me data-go="profile" aria-label="Your profile">' + esc(initials(name)) + '</button><div class="grow"><p class="hi">' + greeting() + '</p><h1 class="ellip">' + esc(name) + '</h1></div></div>' +
        '<div class="row" style="gap:8px"><button class="ib" data-go="alerts" aria-label="Notifications">' + IC.bell + (S.unread ? '<span class="dot"></span>' : '') + '</button><button class="ib" data-go="more" aria-label="All sections">' + IC.grid + '</button></div></header>';
    }
    return '<header class="head"><div class="row">' + (back ? '<button class="back" data-back aria-label="Back">' + IC.back + '</button>' : '') + '<h1 class="title">' + esc(title) + '</h1></div>' +
      (back ? '' : '<button class="ib" data-go="more" aria-label="All sections">' + IC.grid + '</button>') + '</header>';
  }

  var lastHtml = '', paintedRoute = '', pendingPaint = false, touching = false, scrollQuietAt = 0, lastTap = 0;
  // Don't redraw while someone is touching or scrolling (it made the page jump). Taps redraw at once.
  function busyScrolling() { return (touching || Date.now() < scrollQuietAt) && Date.now() - lastTap > 700; }
  window.addEventListener('scroll', function () { scrollQuietAt = Date.now() + 350; }, { passive: true });
  window.addEventListener('touchstart', function () { touching = true; }, { passive: true, capture: true });
  window.addEventListener('touchend', function () { touching = false; setTimeout(flushPaint, 420); }, { passive: true, capture: true });
  window.addEventListener('touchcancel', function () { touching = false; setTimeout(flushPaint, 420); }, { passive: true, capture: true });
  document.addEventListener('click', function () { lastTap = Date.now(); }, true);
  function flushPaint() { if (pendingPaint && !busyScrolling()) { pendingPaint = false; if (S.route === 'earn') paintEarn(); else paint(); } else if (pendingPaint) setTimeout(flushPaint, 300); }
  function morph(a, b) {
    if (a.nodeType !== b.nodeType || a.nodeName !== b.nodeName) { a.replaceWith(b); return; }
    if (a.nodeType === 3) { if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue; return; }
    if (a.nodeType !== 1) return;
    if (a.isEqualNode(b)) return;
    if (a.nodeName === 'svg' || a.nodeName === 'INPUT' && a.type !== b.type) { a.replaceWith(b); return; }
    var i, at;
    for (i = a.attributes.length - 1; i >= 0; i--) { at = a.attributes[i].name; if (!b.hasAttribute(at)) a.removeAttribute(at); }
    for (i = 0; i < b.attributes.length; i++) { at = b.attributes[i]; if (a.getAttribute(at.name) !== at.value) a.setAttribute(at.name, at.value); }
    var ak = Array.prototype.slice.call(a.childNodes), bk = Array.prototype.slice.call(b.childNodes);
    if (ak.length !== bk.length) { a.replaceChildren.apply(a, bk); return; }
    for (i = 0; i < ak.length; i++) morph(ak[i], bk[i]);
  }
  function swap(html, r) {
    var same = paintedRoute === r, y = window.scrollY;
    if (same && root.firstElementChild) {
      var t = document.createElement('div'); t.innerHTML = html;
      var ok = true;
      try { if (t.childNodes.length === root.childNodes.length) { var kids = Array.prototype.slice.call(t.childNodes); for (var i = 0; i < kids.length; i++) morph(root.childNodes[i], kids[i]); } else ok = false; } catch (_) { ok = false; }
      if (!ok) root.innerHTML = html;
      if (Math.abs(window.scrollY - y) > 2) window.scrollTo(0, y);
      paintedRoute = r; return;
    }
    root.innerHTML = html;
    if (same) window.scrollTo(0, y);
    else { window.scrollTo(0, 0); var pg = root.querySelector('.page'); if (pg) pg.classList.add(TABS[r] ? 'in-tab' : 'in-push'); }
    paintedRoute = r;
  }
  function paint(force) {
    if (!S.user) return;
    if (busyScrolling() && paintedRoute === S.route) { pendingPaint = true; return; }
    var r = S.route, html;
    try {
    if (!IS_APP && APP_ONLY[r]) { html = shell(vGetApp(APP_ONLY[r])); if (html !== lastHtml || paintedRoute !== r) { lastHtml = html; swap(html, r); } ready(); return; }
    if (r === 'earn') return paintEarn(force);
    if (VIEWS[r]) html = VIEWS[r]();
    else html = r === 'wallet' ? vWallet() : r === 'music' ? vMusic() : r === 'submit' ? vSubmit() : r === 'tasks' ? vTasks() :
      r === 'alerts' ? vAlerts() : r === 'more' ? vMore() : r === 'ai' ? vAI() : r === 'profile' ? vProfile() : r === 'summary' ? vSummary() : r === 'soon' ? vSoon() : vHome();
    html = shell(html);
    if (html === lastHtml && paintedRoute === r) return;   // nothing changed: no flicker, no image reloads
    lastHtml = html;
    swap(html, r);
    if (AFTER[r]) AFTER[r]();
    animateNumbers(); paintAvatars();
    } catch (e) { crashScreen(e); }
  }
  var VIEWS = {}, AFTER = {};
  function crashScreen(e) {
    try { console.error('Riseroom screen error', e); } catch (_) {}
    root.innerHTML = '<div class="auth"><div class="wrap"><div class="logo">' + LOGO + '<h1>Something went wrong</h1><p>This screen had a problem. Your account and money are safe.</p></div>' +
      '<button class="btn gold" id="crHome">Go to Home</button><button class="btn ghost" id="crReload">Reload app</button></div></div>';
    ready();
    var h = $('crHome'), rl = $('crReload');
    if (h) h.onclick = function () { S.route = 'home'; S.stack = []; lastHtml = ''; paintedRoute = ''; paint(true); };
    if (rl) rl.onclick = function () { location.reload(); };
  }
  window.addEventListener('error', function (ev) { if (!root.innerHTML.trim()) crashScreen(ev.error || ev.message); });
  window.addEventListener('unhandledrejection', function (ev) { try { console.warn('Riseroom', ev.reason); } catch (_) {} });

  root.addEventListener('click', function (e) {
    var t = e.target.closest('[data-go],[data-back],[data-a],[data-wt],[data-mf],[data-task],[data-soon],[data-pick]');
    if (!t) return;
    if (t.hasAttribute('data-back')) return window.rrAppBack();
    if (t.dataset.go) { if (t.dataset.go === 'alerts') markRead(); return go(t.dataset.go); }
    if (t.dataset.wt) { walletTab = t.dataset.wt; return paint(true); }
    if (t.dataset.mf) { musicFilter = t.dataset.mf; return paint(true); }
    if (t.dataset.task) return taskSheet(t.dataset.task);
    if (t.dataset.soon) { soonName = t.dataset.soon; return go('soon'); }
    if (t.dataset.pick) return pickSong(t.dataset.pick);
    var a = t.dataset.a;
    if (a === 'withdraw') return withdrawSheet();
    if (a === 'add') return addMoneySheet();
    if (a === 'paydebt') return webAddMoney(null, Math.max(Math.ceil(debtKobo() / 100), Number(S.bal && S.bal.deposit_min_kobo || 50000) / 100), true);
    if (a === 'bank') return bankSheet(false);
    if (a === 'signout') return signOut();
    if (a === 'play') return togglePlay();
    if (a === 'next') return nextSong(1);
    if (a === 'prev') return nextSong(-1);
    if (a === 'share') return shareApp();
  });

  // ================= Screens =================
  function vHome() {
    var tasks = S.tasks || [], done = tasks.filter(function (t) { return t.my_status === 'approved'; }).length;
    var open = tasks.filter(function (t) { return t.my_status !== 'approved'; }).slice(0, 2);
    var latest = (S.subs || [])[0], mb = 0;
    try { mb = NATIVE && NATIVE.savedMB ? Number(NATIVE.savedMB()) || 0 : 0; } catch (_) {}
    return head() + debtCard() +
      '<section class="hero"><div class="between"><p class="lbl">Wallet balance</p>' + wdBadge() + '</div>' + amtHtml(balance()) + owedHtml() +
      '<div class="two"><button class="btn gold press" data-a="withdraw">Withdraw</button><button class="btn dark press" data-a="add">Add money</button></div></section>' +
      (VIEWS.streakCard ? VIEWS.streakCard() : '') + tgCard() +
      (IS_APP ? '<section class="quick">' + q('earn', 'Listen &amp; Earn', IC.earn) + q('promote', 'Promote', IC.send) + q('tasks', 'Tasks', IC.task) + q('distribute', 'Distribute', IC.upload) +
        q('gifts', 'Gift cards', IC.gift) + q('bills', 'Airtime', IC.phone) + q('music', 'My music', IC.music) + q('ai', 'TURBO AI', IC.spark) + '</section>'
       : '<section class="quick">' + q('earn', 'Listen &amp; Earn', IC.earn) + q('tasks', 'Tasks', IC.task) + q('promote', 'Promote', IC.send) + q('distribute', 'Distribute', IC.upload) +
        q('gifts', 'Gift cards', IC.gift) + q('bills', 'Airtime', IC.phone) + q('passes', 'Passes', IC.doc) + q('support', 'Support', IC.help) + '</section>') +
      (tasks.length && IS_APP ? '<section class="card"><div class="between"><h2>Today\'s tasks</h2><span class="muted">' + done + ' of ' + tasks.length + ' done</span></div><div class="prog"><i style="width:' + Math.round(done / tasks.length * 100) + '%"></i></div>' +
        (open.length ? open.map(function (t) { return '<button class="li" data-task="' + esc(t.id) + '"><span class="lii info">' + IC.task + '</span><span class="grow"><b class="ellip">' + esc(cleanTitle(t.title)) + '</b><span class="muted small ellip">' + taskState(t).label + '</span></span>' + (Number(t.reward_kobo) > 0 ? '<b style="color:var(--gold)">+' + naira(t.reward_kobo) + '</b>' : '') + '</button>'; }).join('')
          : '<p class="muted" style="margin:4px 0 0">All done for today. Come back tomorrow for new tasks.</p>') + '</section>' : '') +
      (latest ? '<button class="cardrow press" data-go="music"><span class="art" style="background:' + artFor(latest.id) + '">' + esc(initials(latest.song_title)) + '</span><span class="grow"><span class="muted small">Your latest release</span><b class="ellip">' + esc(latest.song_title || 'Untitled') + '</b><span class="tag ' + statusOf(latest.status).k + '" style="margin-top:4px">' + statusOf(latest.status).label + '</span></span>' + IC.chev + '</button>'
        : '<button class="cardrow press" data-go="submit"><span class="art" style="background:' + ART[1] + '">' + IC.plus + '</span><span class="grow"><b>Release your first song</b><span class="muted small">Reviewed and sent to stores by DEE RECORDS</span></span>' + IC.chev + '</button>') +
      hideWrap('invite', VIEWS.inviteCard ? VIEWS.inviteCard() : '');
  }
  var PLAY_URL = 'https://play.google.com/store/apps/details?id=ng.com.riseroom.app';
  // ---- Telegram channel ----
  var TG_URL = 'https://t.me/riseroom';
  var TG_IC = '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M21.9 4.3 18.7 19.4c-.2 1-.9 1.3-1.8.8l-4.9-3.6-2.4 2.3c-.3.3-.5.5-1 .5l.4-5 9.1-8.2c.4-.4-.1-.6-.6-.2L6.3 13 1.4 11.5c-1-.3-1-1 .2-1.5L20.6 2.7c.9-.3 1.6.2 1.3 1.6z"/></svg>';
  // banners people can close: the × remembers it on this phone
  function hiddenCard(key) { try { return !!localStorage.getItem('rr-hide-' + key); } catch (_) { return false; } }
  function hideWrap(key, html) {
    if (!html || hiddenCard(key)) return '';
    return '<div class="hidewrap">' + html + '<button class="tgx hidex" type="button" data-hide="' + esc(key) + '" aria-label="Hide">×</button></div>';
  }
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-hide]'); if (!t) return;
    e.preventDefault(); e.stopPropagation();
    try { localStorage.setItem('rr-hide-' + t.getAttribute('data-hide'), '1'); } catch (_) {}
    var c = t.closest('.hidewrap'); if (c) c.remove();
  }, true);
  function tgCard() {
    try { if (localStorage.getItem('rr-tg-hide')) return ''; } catch (_) {}
    return '<section class="tgcard"><span class="tgi">' + TG_IC + '</span><span class="grow"><b>Join Riseroom on Telegram</b><span>Free withdrawal day alerts, new tasks and news, first.</span></span>' +
      '<a class="tgbtn press" href="' + TG_URL + '" target="_blank" rel="noopener" data-tgjoin>Join</a><button class="tgx" type="button" data-tghide aria-label="Hide">×</button></section>';
  }
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-tgjoin],[data-tghide]'); if (!t) return;
    try { localStorage.setItem('rr-tg-hide', '1'); } catch (_) {}
    if (t.hasAttribute('data-tghide')) { e.preventDefault(); var c = t.closest('.tgcard'); if (c) c.remove(); }
    else setTimeout(function () { var c = document.querySelector('.tgcard'); if (c) c.remove(); }, 400);
  });
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-apphide]'); if (!t) return;
    e.preventDefault(); try { localStorage.setItem('rr-app-hide', '1'); } catch (_) {}
    var c = t.closest('.appcard'); if (c) c.remove();
  });
  function appCard(closable) {
    if (closable) { try { if (localStorage.getItem('rr-app-hide')) return ''; } catch (_) {} }
    return '<section class="card appcard">' + (closable ? '<button class="tgx" type="button" data-apphide aria-label="Hide">×</button>' : '') + '<div class="row"><span class="appicon">' + LOGO + '</span><span class="grow"><span class="tag pay" style="margin-bottom:4px">Coming soon</span><b style="font-size:17px">The Riseroom app is coming</b><span class="muted small">Get the Android app on Google Play: music keeps playing in the background, it uses less data and works like a real app.</span></span></div></section>';
  }
  function vGetApp(name) {
    return head(name, true) +
      '<div class="soon">' + LOGO.replace('<svg ', '<svg class="mark" ') + '<span class="badge">In the Riseroom app</span><h2>' + esc(name) + ' is in the app</h2><p class="muted" style="margin:0;line-height:1.55">Listening, earning, Discover and tasks are moving to the Riseroom app for Android. It\'s faster, uses less data and sends you alerts.</p></div>' +
      appCard() + '<p class="muted small" style="text-align:center;margin:0">Your account, wallet and songs are the same on the app and the website.</p>';
  }
  var QCOL = { earn: 'c1', promote: 'c2', tasks: 'c3', distribute: 'c4', gifts: 'c5', bills: 'c6', music: 'c7', ai: 'c8', pitch: 'c3', passes: 'c4', services: 'c7', payments: 'c6', support: 'c8' };
  function qBadge(go) {
    try {
      if (go === 'earn') { var left = DAY_MAX - getCount(); return left > 0 ? '<span class="qbadge">' + left + '</span>' : '<span class="qbadge done">✓</span>'; }
      if (go === 'tasks' && S.tasks) { var n = S.tasks.filter(function (t) { var k = taskState(t).k; return k === 'open' || k === 'rejected'; }).length; return n ? '<span class="qbadge">' + n + '</span>' : ''; }
    } catch (_) {}
    return '';
  }
  function q(go, label, icon) { return '<button class="q" data-go="' + go + '"><span class="qi ' + (QCOL[go] || '') + '">' + icon + qBadge(go) + '</span>' + label + '</button>'; }

  var walletTab = 'activity';
  var KIND = { listener: 'Listen earnings', owner: 'Song earnings', referral: 'Referral', migrated: 'Opening balance', admin_credit: 'Credit from Riseroom', task_reward: 'Task reward', gift: 'Gift from a fan', deposit: 'Added with TURBO Pay', song_fee: 'Song fee' };
  var ACT = { pending: 'Being checked', available: 'Available', requested: 'Withdrawing', paid: 'Paid out', reversed: 'Cancelled', spent: 'Spent' };
  var WST = { pending: 'Sending to your bank', paid: 'Sent to your bank', rejected: 'Returned to balance' };
  function vWallet() {
    var b = S.bal, e = S.earn, acc = S.acc;
    var list = walletTab === 'activity' ? (e && e.recent) || [] : (e && e.withdrawals) || [];
    return head('Wallet') + debtCard() +
      '<section class="hero"><div class="between"><p class="lbl">Total balance</p><span class="badge" style="color:var(--gold2)">TURBO Pay</span></div>' + amtHtml(balance()) + owedHtml() +
      (b && b.earn_kobo != null ? '<div class="split"><div><span>Earnings</span><b>' + naira(b.earn_kobo) + '</b><small class="ok">You can withdraw this</small></div><div><span>Added money</span><b>' + naira(b.added_kobo) + '</b><small>For gifts, promotions and services</small></div></div>' : '') +
      '<div class="two"><button class="btn gold press" data-a="withdraw">Withdraw</button><button class="btn dark press" data-a="add">Add money</button></div>' +
      '<div class="between">' + wdBadge() + '<span class="muted small">' + naira(WD_MAX) + ' · ₦50 charge</span></div></section>' + hideWrap('brk', breakCard()) +
      '<button class="cardrow press" data-a="bank"><span class="qi" style="width:44px;height:44px;border-radius:12px">' + IC.bank + '</span><span class="grow">' +
        (acc ? '<b class="ellip">' + esc(acc.bank_name || 'Bank') + ' · ' + esc(acc.account_name || '') + '</b><span class="muted small">•••• ' + esc(String(acc.account_number || '').slice(-4)) + '</span>' : '<b>Add your bank account</b><span class="muted small">Needed to withdraw your earnings</span>') +
      '</span><b style="color:var(--gold);font-size:14px">' + (acc ? 'Change' : 'Add') + '</b></button>' +
      (VIEWS.rewardrow ? VIEWS.rewardrow() : '') +
      '<div class="tabs" role="tablist"><button role="tab" data-wt="activity" aria-selected="' + (walletTab === 'activity') + '">Activity</button><button role="tab" data-wt="withdrawals" aria-selected="' + (walletTab === 'withdrawals') + '">Withdrawals</button></div>' +
      '<section>' + (e == null ? skel(3) : list.length ? list.slice(0, 25).map(function (r, i) {
        var isW = walletTab === 'withdrawals', neg = isW || Number(r.amount_kobo) < 0;
        var label = isW ? 'Withdrawal' + (r.account_last4 ? ' to •••• ' + esc(r.account_last4) : '') : esc(KIND[r.kind] || String(r.kind || 'Activity').replace(/_/g, ' '));
        var sub = isW ? (WST[r.status] || r.status) : (ACT[r.status] || r.status || '');
        var off = !isW && r.status === 'reversed';
        if (off) sub = (r.kind === 'admin_credit' && Number(r.amount_kobo) === 50000) ? 'Moved to Added money' : 'Cancelled · not in your balance';
        TX['w' + i] = { r: isW ? Object.assign({}, r, { fee_kobo: 5000, net_kobo: Math.max(Math.abs(Number(r.amount_kobo)) - 5000, 0) }) : r, title: label.replace(/&amp;/g, '&').replace(/&#39;/g, "'"), status: sub, neg: neg, amount: Math.abs(Number(r.amount_kobo)) };
        return '<button class="li press tap" data-tx="w' + i + '"><span class="lii ' + (neg ? 'out' : 'in') + '">' + (neg ? (r.status === 'pending' ? IC.clock : IC.down) : IC.up) + '</span><div class="grow"><b class="ellip">' + label + '</b><span class="muted small">' + esc(when(r.created_at)) + (sub ? ' · ' + esc(sub) : '') + '</span></div><b class="' + (off ? 'offamt' : neg ? '' : 'ok') + '">' + (off ? naira(Math.abs(Number(r.amount_kobo))) : neg ? '−' + naira(Math.abs(Number(r.amount_kobo))) : '+' + naira(r.amount_kobo)) + '</b></button>';
      }).join('') : '<p class="empty">' + (walletTab === 'activity' ? 'No earnings yet. Listen &amp; Earn to get started.' : 'No withdrawals yet.') + '</p>') + '</section>' +
      '<p class="turbo">' + IC.shield + '<span>Your wallet and withdrawals are protected by <b>TURBO Pay</b>. All payments are processed securely by Flutterwave.</span></p>';
  }
  function skel(n) { var s = ''; for (var i = 0; i < n; i++) s += '<div class="li"><span class="skel" style="width:40px;height:40px;border-radius:50%"></span><div class="grow"><span class="skel" style="width:60%"></span><span class="skel" style="width:35%;margin-top:6px"></span></div></div>'; return s; }

  var musicFilter = 'all';
  function vMusic() {
    var subs = S.subs, st = S.stats || {};
    var rows = (subs || []).filter(function (s) { var k = statusOf(s.status).k; return musicFilter === 'all' || (musicFilter === 'live' ? k === 'live' : k !== 'live'); });
    var f = function (id, l) { return '<button class="pill" data-mf="' + id + '" aria-pressed="' + (musicFilter === id) + '">' + l + '</button>'; };
    return head('My music') +
      '<button class="submitcard press" data-go="submit"><span class="si">' + IC.plus + '</span><span class="grow"><b>Submit a new release</b><span class="s">Reviewed and sent to stores by DEE RECORDS</span></span></button>' +
      '<section class="stats"><div><b>' + (subs ? subs.length : '–') + '</b><span>Releases</span></div><div><b>' + short(st.total_plays) + '</b><span>Plays</span></div><div><b>' + short(st.unique_listeners) + '</b><span>Listeners</span></div></section>' +
      '<div class="pills">' + f('all', 'All') + f('live', 'Live') + f('other', 'In progress') + '</div>' +
      '<section style="display:flex;flex-direction:column;gap:10px">' + (subs == null ? skel(3) : rows.length ? rows.map(function (s) {
        var so = statusOf(s.status);
        var down = so.k === 'live' ? '<button class="takedown press" data-takedown="' + esc(s.id) + '" data-title="' + esc(s.song_title || 'this song') + '">Take down</button>' : '';
        return '<div class="cardwrap"><div class="cardrow"><span class="art" style="background:' + artFor(s.id) + '">' + esc(initials(s.song_title)) + '</span><span class="grow"><b class="ellip">' + esc(s.song_title || 'Untitled') + '</b><span class="muted small">' + esc([s.album_title, s.genre].filter(Boolean).join(' · ') || when(s.created_at)) + '</span></span><span class="tag ' + so.k + '" style="align-self:center">' + so.label + '</span></div>' + down + '</div>';
      }).join('') : '<p class="empty">' + (subs.length ? 'Nothing here yet.' : 'No releases yet. Tap Submit to send your first song.') + '</p>') + '</section>';
  }

  function vSubmit() {
    return head('Submit a song') +
      '<section class="hero"><p class="lbl">Get your song heard</p><h2 style="font-size:24px">Submit for ₦1,550</h2><p style="margin:0;color:#dbe4f3;line-height:1.5">The DEE RECORDS team reviews your song. Once approved, it goes into Listen &amp; Earn, where real listeners play it.</p></section>' +
      '<section class="card"><h2>How it works</h2>' +
        step(1, 'Upload your song and cover art', 'Audio and artwork you own.') +
        step(2, 'Pay with TURBO Pay', '₦1,550, by bank transfer or card.') +
        step(3, 'DEE RECORDS reviews it', 'Usually within a few days. You get a notification.') +
        step(4, 'It goes live in Listen &amp; Earn', 'Listeners are paid to play it. You see every play.') + '</section>' +
      '<div class="soon"><span class="badge">Coming in the next update</span><h2>Submitting from the app</h2><p class="muted" style="margin:0;line-height:1.5">We\'re rebuilding song submission for the new app with uploads and wallet payment. Your releases and their status already show in My music.</p></div>';
  }
  function step(n, t, d) { return '<div class="row" style="align-items:flex-start"><span class="qi gold" style="width:34px;height:34px;border-radius:50%;font-weight:800;font-size:14px">' + n + '</span><span class="grow"><b>' + t + '</b><span class="muted small">' + d + '</span></span></div>'; }

  function taskState(t) {
    var st = String(t.my_status || '').toLowerCase();
    if (st === 'approved' && !t.my_reviewed) return { k: 'pending', label: 'In review', short: 'In review' };
    if (st === 'approved' || st === 'paid') return { k: 'paid', label: 'Paid', short: 'Paid' };
    if (st === 'pending' || st === 'submitted' || st === 'review') return { k: 'pending', label: 'In review', short: 'In review' };
    if (st === 'rejected') return { k: 'rejected', label: 'Not approved, send a new screenshot', short: 'Try again' };
    return { k: 'open', label: 'Do it, then send a screenshot', short: 'Start' };
  }
  // Each task gets its platform's look
  var TASK_BRAND = [
    [/instagram/i, 'Instagram', 'linear-gradient(135deg,#feda75,#fa7e1e 30%,#d62976 60%,#962fbf 85%,#4f5bd5)', '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/>'],
    [/tiktok/i, 'TikTok', 'linear-gradient(135deg,#25f4ee,#000 45%,#fe2c55)', '<path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5"/><path d="M14 3c.5 2.5 2.5 4.5 5 5"/>'],
    [/facebook|\bfb\b/i, 'Facebook', 'linear-gradient(135deg,#1877f2,#0b4fb3)', '<path d="M14 8h3V4h-3a4 4 0 0 0-4 4v3H7v4h3v6h4v-6h3l1-4h-4V8z"/>'],
    [/(^|\W)x(\W|$)|twitter/i, 'X', 'linear-gradient(135deg,#2b2b2b,#000)', '<path d="M4 4l16 16M20 4L4 20"/>'],
    [/whatsapp/i, 'WhatsApp', 'linear-gradient(135deg,#25d366,#128c7e)', '<path d="M4 20l1.5-4.5A8 8 0 1 1 8.5 18.5z"/><path d="M9 9.5c.5 2 2.5 4 4.5 4.5l1.2-1.2 2 1-.5 1.5c-3 .5-7-3.5-6.5-6.5L11 8.3l1 2z"/>'],
    [/youtube/i, 'YouTube', 'linear-gradient(135deg,#ff3b3b,#c00)', '<rect x="2.5" y="5" width="19" height="14" rx="4"/><path d="M10 9l5 3-5 3z" fill="currentColor"/>'],
    [/telegram/i, 'Telegram', 'linear-gradient(135deg,#37aee2,#1e96c8)', '<path d="M21 4L3 11l6 2 2 6 3-4 5 4z"/>'],
    [/turbo/i, 'TURBO', 'linear-gradient(135deg,#1d3a7a,#0b1736)', '<path d="M5 6h14M12 6v13"/>'],
    [/song|listen|music|release|comment|community|rise\s?room|dee\s?records|platform|explore/i, 'Riseroom', 'linear-gradient(135deg,#f3d27a,#c99a32)', '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>']
  ];
  function taskBrand(t) {
    var txt = (t.title || '') + ' ' + (t.platform || '') + ' ' + (t.link || t.url || '');
    for (var i = 0; i < TASK_BRAND.length; i++) if (TASK_BRAND[i][0].test(txt)) return TASK_BRAND[i];
    return [null, 'Task', 'linear-gradient(135deg,#5aa2ff,#2b5fd0)', '<path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>'];
  }
  function cleanTitle(x) { return String(x || 'Task').replace(/\*\*|__|`/g, '').replace(/\bRise ?Room\b/gi, 'Riseroom').replace(/ on x\b/i, ' on X').trim(); }
  var taskTab = 'todo';
  function vTasks() {
    var tasks = S.tasks;
    if (tasks == null) return head('Tasks', true) + skel(4);
    var rows = tasks.map(function (t) { return { t: t, s: taskState(t), b: taskBrand(t) }; });
    var todo = rows.filter(function (x) { return x.s.k === 'open' || x.s.k === 'rejected'; });
    var review = rows.filter(function (x) { return x.s.k === 'pending'; });
    var done = rows.filter(function (x) { return x.s.k === 'paid'; });
    var waiting = todo.reduce(function (a, x) { return a + Number(x.t.reward_kobo || 0); }, 0);
    var earned = done.reduce(function (a, x) { return a + Number(x.t.reward_kobo || 0); }, 0);
    var pct = rows.length ? Math.round(done.length / rows.length * 100) : 0;
    var list = taskTab === 'todo' ? todo : taskTab === 'review' ? review : done;
    var tab = function (id, label, n) { return '<button type="button" data-ttab="' + id + '" aria-selected="' + (taskTab === id) + '">' + label + (n ? ' <span class="tcount">' + n + '</span>' : '') + '</button>'; };
    return head('Tasks', true) +
      '<section class="thero"><div class="grow"><p class="lbl">Waiting for you</p><p class="tbig">' + naira(waiting) + '</p><p class="tsub">' + todo.length + ' task' + (todo.length === 1 ? '' : 's') + ' to do · ' + naira(earned) + ' earned so far</p></div>' +
        '<div class="tring"><svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="27" class="ringbg"/><circle cx="32" cy="32" r="27" class="ringfg" style="stroke-dasharray:170;stroke-dashoffset:' + Math.round(170 * (1 - pct / 100)) + '"/></svg><b>' + done.length + '/' + rows.length + '</b></div></section>' +
      '<div class="seg">' + tab('todo', 'To do', todo.length) + tab('review', 'In review', review.length) + tab('done', 'Done', done.length) + '</div>' +
      '<section class="tlist">' + (list.length ? list.map(function (x) {
        var t = x.t, k = x.s.k, daily = !!(t.is_daily || /daily/i.test(String(t.frequency || t.repeat || t.recurrence || t.cadence || '')));
        return '<button class="tcard press ' + k + '" data-task="' + esc(t.id) + '">' +
          '<span class="tic" style="background:' + x.b[2] + '"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + x.b[3] + '</svg></span>' +
          '<span class="grow"><b class="tname">' + esc(cleanTitle(t.title)) + '</b><span class="tmeta"><span class="tplat">' + esc(x.b[1]) + '</span>' + (daily ? '<span class="tdaily">Daily</span>' : '<span class="tonce">Once</span>') + '<span class="muted">' + esc(x.s.label) + '</span></span></span>' +
          '<span class="tright">' + (Number(t.reward_kobo) > 0 ? '<span class="treward">+' + naira(t.reward_kobo) + '</span>' : '') + '<span class="tbtn ' + k + '">' + x.s.short + '</span></span></button>';
      }).join('') : '<div class="tempty">' + (taskTab === 'todo' ? '<b>All done for now</b><span>New tasks show up here. Check back tomorrow.</span>' : taskTab === 'review' ? '<b>Nothing in review</b><span>Tasks you send proof for wait here until the team confirms them.</span>' : '<b>No paid tasks yet</b><span>Finish a task to see it here.</span>') + '</div>') + '</section>' +
      '<p class="muted small" style="margin:0;text-align:center">Send a clear screenshot as proof. Each task pays once, unless it says Daily.</p>';
  }
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-ttab]'); if (b) { taskTab = b.dataset.ttab; paint(true); } });

  var sumTab = 'listener';
  var streams = null, streamsAt = 0;
  function loadStreams() {
    if (Date.now() - streamsAt < 60000) return; streamsAt = Date.now();
    soft(SB.rpc('dee_my_song_streams')).then(function (d) { if (d && d.total_streams != null) { streams = d; if (S.route === 'summary') paint(); } });
  }
  function refShow(c) { return String(c || '').replace(/^DEE/i, 'RISE'); }
  function vSummary() {
    var tab = function (id, l) { return '<button type="button" data-stab="' + id + '" aria-selected="' + (sumTab === id) + '">' + l + '</button>'; };
    var body = '';
    var row = function (x, right) { return '<button class="cardrow press" data-song="' + esc(x.id) + '"><span class="art" style="' + songArt({ song_id: x.id }) + '"></span><span class="grow"><b class="ellip">' + esc(x.title) + '</b><span class="muted small ellip">' + esc((x.artist ? x.artist + ' · ' : '') + when(new Date(x.at).toISOString())) + '</span></span>' + right + '</button>'; };
    if (sumTab === 'listener') {
      var earned = logGet('rr-earned-log'), played = logGet('rr-played');
      var wk = Date.now() - 7 * 864e5, wkK = earned.filter(function (x) { return x.at > wk; }).reduce(function (a, x) { return a + (x.kobo || 0); }, 0);
      var allK = earned.reduce(function (a, x) { return a + (x.kobo || 0); }, 0);
      loadArts(earned.concat(played).slice(0, 40).map(function (x) { return x.id; }));
      var lv = window.rrLevel ? window.rrLevel() : null;
      if (lv && lv.week_kobo != null) wkK = Number(lv.week_kobo); if (lv && lv.earned_kobo != null) allK = Number(lv.earned_kobo);
      var plays = lv && lv.total != null ? Number(lv.total) : played.length;
      body = '<section class="sumstats"><div><b>' + getCount() + '/' + DAY_MAX + '</b><span>Songs earned today</span></div><div><b>' + naira(wkK) + '</b><span>Earned this week</span></div><div><b>' + naira(allK) + '</b><span>Earned in total</span></div><div><b>' + plays.toLocaleString('en-NG') + '</b><span>Songs played</span></div></section>' +
        '<h2 class="sumh">Songs you earned from</h2>' + (earned.length ? '<section class="sumlist">' + earned.slice(0, 30).map(function (x) { return row(x, '<b class="ok">+' + naira(x.kobo || 1000) + '</b>'); }).join('') + '</section>' : '<p class="empty">Listen to a song for 60 seconds to earn. It shows up here.</p>') +
        '<h2 class="sumh">Recently played</h2>' + (played.length ? '<section class="sumlist">' + played.slice(0, 20).map(function (x) { return row(x, wasEarned(x.id) ? '<span class="tag live">Earned</span>' : IC.chev); }).join('') + '</section>' : '<p class="empty">Songs you play show up here.</p>') +
        '<p class="muted small" style="margin:0;text-align:center">The lists show history on this phone. Your wallet has every payment.</p>';
    } else {
      loadStreams();
      var subs = S.subs || [], live = subs.filter(function (x) { return statusOf(x.status).k === 'live' && !x.listen_removed; });
      var per = {}; ((streams && streams.songs) || []).forEach(function (x) { per[String(x.song_id)] = x; });
      var sOf = function (x) { var p = per[String(x.id)]; return p ? Number(p.streams || 0) : Number(x.paid_listens || 0); };
      var paidT = subs.reduce(function (a, x) { return a + Number(x.paid_listens || 0); }, 0);
      var totS = streams ? Number(streams.total_streams || 0) : null;
      var sorted = subs.slice().sort(function (a, b) { return sOf(b) - sOf(a); });
      var top = Math.max(1, Math.max.apply(null, subs.map(sOf).concat([0])));
      loadArts(subs.map(function (x) { return x.id; }));
      body = '<section class="hero strhero"><p class="lbl">Total streams</p><b class="strbig">' + (totS == null ? '…' : totS.toLocaleString('en-NG')) + '</b>' +
          '<span class="muted small">' + (streams && streams.today ? '+' + Number(streams.today).toLocaleString('en-NG') + ' today · ' : '') + 'every 60-second listen on Riseroom</span></section>' +
        '<section class="sumstats"><div><b>' + paidT.toLocaleString('en-NG') + '</b><span>Paid listens</span></div><div><b>' + (streams ? Number(streams.listeners || 0).toLocaleString('en-NG') : short((S.stats || {}).unique_listeners)) + '</b><span>Listeners</span></div><div><b>' + subs.length + '</b><span>Releases</span></div><div><b>' + live.length + '</b><span>In Listen &amp; Earn</span></div></section>' +
        '<h2 class="sumh">Your songs</h2>' + (subs.length ? '<section class="sumlist">' + sorted.map(function (x, i) {
          var so = statusOf(x.listen_removed ? 'taken_down' : x.status), n = sOf(x), pd = Number(x.paid_listens || 0), p = per[String(x.id)];
          return '<div class="cardrow" style="flex-wrap:wrap"><span class="art" style="' + songArt({ song_id: x.id }) + '"></span><span class="grow"><b class="ellip">' + (i < 3 && n ? '<span class="strrank">#' + (i + 1) + '</span> ' : '') + esc(x.song_title || 'Untitled') + '</b><span class="muted small">' + n.toLocaleString('en-NG') + ' streams · ' + pd.toLocaleString('en-NG') + ' paid' + (p && p.listeners ? ' · ' + Number(p.listeners).toLocaleString('en-NG') + ' listeners' : '') + '</span></span><span class="tag ' + so.k + '">' + esc(so.label) + '</span>' +
            '<div class="prog" style="flex-basis:100%;height:6px"><i style="width:' + Math.round(n / top * 100) + '%"></i></div></div>';
        }).join('') + '</section>' : '<p class="empty">No releases yet. Tap Submit to send your first song.</p>');
    }
    return head('My summary', true) + '<div class="seg">' + tab('listener', 'Music lover') + tab('artist', 'Artist') + '</div>' + body;
  }
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-stab]'); if (b) { sumTab = b.dataset.stab; paint(true); } });

  function vAlerts() {
    var n = S.notes;
    return head('Notifications', true) + '<section class="card" style="padding:4px 16px">' + (n == null ? skel(3) : n.length ? n.map(function (x) {
      return '<div class="li"><span class="lii ' + (x.read_at ? 'info' : 'out') + '">' + IC.bell + '</span><div class="grow"><b>' + esc(x.title || 'Riseroom') + '</b><span class="muted small" style="white-space:normal;line-height:1.45">' + esc(x.message || '') + '</span><span class="faint small">' + esc(when(x.created_at)) + '</span></div></div>';
    }).join('') : '<p class="empty">No notifications yet.</p>') + '</section>';
  }
  async function markRead() {
    if (!S.unread || !S.user) return;
    S.unread = 0;
    try { await SB.from('dee_artist_notifications').update({ read_at: new Date().toISOString() }).eq('auth_user_id', S.user.id).is('read_at', null); } catch (_) {}
  }

  function vAI() {
    return head('TURBO AI', true) +
      '<div class="soon">' + TMARK + '<span class="badge">Coming soon</span><h2 style="font-size:26px">TURBO AI</h2><p class="muted" style="margin:0;line-height:1.55">Your Riseroom assistant. Ask anything about submitting songs, Listen &amp; Earn, payments and withdrawals, and get an answer straight away.</p></div>' +
      '<section class="card"><h2>What it will do</h2>' + step(1, 'Answer questions instantly', 'About songs, earnings, payments and withdrawals.') + step(2, 'Know your account', 'With your permission, answers about your own songs and earnings.') + step(3, 'Help you grow', 'Ideas for release plans, captions and promotion.') + '</section>';
  }

  var soonName = '';
  function vSoon() {
    return head(soonName || 'Coming soon', true) + '<div class="soon">' + TMARK + '<span class="badge">Coming in the next update</span><h2>' + esc(soonName) + '</h2><p class="muted" style="margin:0;line-height:1.55">We\'re rebuilding this for the new Riseroom app. It will be here in an upcoming update.</p></div>';
  }

  // free number check: the member sends "VERIFY 123456" to TURBO on WhatsApp
  var VER = { data: null, at: 0, poll: null };
  function loadVer(force) {
    if (!force && Date.now() - VER.at < 60000) return; VER.at = Date.now();
    soft(SB.rpc('dee_phone_verify_status')).then(function (d) { if (d) { var ch = !VER.data || VER.data.verified !== d.verified; VER.data = d; if (ch && S.route === 'profile') paint(true); } });
  }
  async function verifySheet() {
    var d = await soft(SB.rpc('dee_phone_verify_start'));
    if (!d || !d.code) return toast('Couldn\'t start the check. Please try again.');
    var link = 'https://wa.me/' + (d.whatsapp || '2347240517341') + '?text=' + encodeURIComponent(d.text || ('VERIFY ' + d.code));
    openSheet('<div class="done" style="gap:12px"><span class="ck" style="background:#25d366">' + WA_SVG + '</span><h2>Verify your number</h2>' +
      '<p class="muted" style="margin:0;line-height:1.55">Send TURBO the code below on WhatsApp, from the number you want on your account. It\'s free.</p>' +
      '<div class="vcode">VERIFY ' + esc(d.code) + '</div>' +
      '<a class="btn wabtn press" href="' + link + '" target="_blank" rel="noopener">Open WhatsApp and send</a>' +
      '<p class="muted small" id="verWait" style="margin:0">Waiting for your message… The code works for 30 minutes.</p>' +
      '<button class="btn ghost" data-close>Close</button></div>');
    clearInterval(VER.poll); var tries = 0;
    VER.poll = setInterval(async function () {
      tries++; if (tries > 100 || $('sheet').hidden) { clearInterval(VER.poll); return; }
      var st = await soft(SB.rpc('dee_phone_verify_status'));
      if (st && st.verified) {
        clearInterval(VER.poll); VER.data = st; VER.at = Date.now();
        if (S.account) S.account.phone = st.phone;
        openSheet('<div class="done"><span class="ck">' + IC.tick + '</span><h2>Number verified</h2><p class="muted" style="margin:0">' + esc(st.phone) + ' is now verified on your Riseroom account.</p><button class="btn gold" data-close>Done</button></div>');
        if (S.route === 'profile') paint(true);
      }
    }, 3000);
  }
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-a="verifyphone"]'); if (b) { e.preventDefault(); e.stopPropagation(); verifySheet(); } }, true);

  function vProfile() {
    var a = S.account || {}, u = S.user || {};
    var ver = false;
    return head('Profile', true) +
      '<section class="card" style="align-items:center;text-align:center;padding:24px 16px"><button class="av avbig press" id="avEdit" data-me aria-label="Change your avatar" style="width:84px;height:84px;font-size:28px">' + esc(initials(a.display_name)) + '</button><button class="linkbtn" id="avEdit2">Change avatar</button><h2 style="font-size:22px">' + esc(a.display_name || 'Riseroom member') + '</h2><span class="muted">' + esc(u.email || '') + '</span>' + (a.genre ? '<span class="tag review">' + esc(a.genre) + '</span>' : '') + '<button class="btn dark press" id="pfEdit" style="min-height:44px;width:auto;padding:0 18px;margin-top:4px">' + IC.edit + ' Edit profile</button>' + '</section>' +
      '<section class="menu">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:15px 16px;border-bottom:1px solid #16294a"><span class="muted">Phone</span><b>' + esc((ver && VER.data.phone) || a.phone || '–') + (ver ? ' <span class="vbadge">✓ Verified</span>' : '') + '</b></div>' +
        '<div style="display:flex;justify-content:space-between;padding:15px 16px;border-bottom:1px solid #16294a"><span class="muted">Referral code</span><b>' + esc(refShow(a.referral_code) || '–') + '</b></div>' +
        '<div style="display:flex;justify-content:space-between;padding:15px 16px"><span class="muted">Member since</span><b>' + esc(a.created_at ? new Date(a.created_at).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }) : '–') + '</b></div>' +
      '</section>' +
      (a.referral_code ? '<button class="btn line press" data-a="share">Invite friends with your code</button>' : '') +
      '<button class="btn line press" data-a="signout" style="color:var(--bad)">' + IC.out + 'Sign out</button>';
  }

  function vMore() {
    var m = function (icon, label, attr, tone) { return '<button ' + attr + '><span class="mi ' + (tone || '') + '">' + icon + '</span><span class="grow"><b>' + label + '</b></span>' + IC.chev + '</button>'; };
    return head(IS_APP ? 'Riseroom' : 'More', !IS_APP ? false : true) +
      (IS_APP ? '<p class="menuhead">Earn</p><section class="menu">' + m(IC.earn, 'Listen &amp; Earn', 'data-go="earn"', 'gold') + m(IC.task, 'Tasks', 'data-go="tasks"') + m(IC.wallet, 'Wallet', 'data-go="wallet"') + '</section>'
              : '<section class="menu">' + m(IC.phone, 'Android app <span class="tag pay" style="margin-left:6px">Coming soon</span>', 'data-soon="The Riseroom app"') + '</section><p class="menuhead">Earn</p><section class="menu">' + m(IC.earn, 'Listen &amp; Earn', 'data-go="earn"', 'gold') + m(IC.task, 'Tasks', 'data-go="tasks"') + m(IC.wallet, 'Wallet', 'data-go="wallet"') + '</section>') +
      '<p class="menuhead">Artists</p><section class="menu">' + m(IC.music, 'My music', 'data-go="music"') + m(IC.plus, 'Submit a song', 'data-go="submit"', 'gold') + m(IC.send, 'Promote a song', 'data-go="promote"', 'gold') + m(IC.gift, 'Gift cards', 'data-go="gifts"', 'gold') + m(IC.phone, 'Airtime', 'data-go="bills"') + m(IC.star, 'Playlist pitching', 'data-go="pitch"') + m(IC.upload, 'Distribution', 'data-go="distribute"') + m(IC.doc, 'Artist passes', 'data-go="passes"') + m(IC.grid, 'Services', 'data-go="services"') + '</section>' +
      '<p class="menuhead">Community</p><section class="menu">' + m(IC.users, 'Community <span class="tag pay" style="margin-left:6px">Coming soon</span>', 'data-soon="Community"') + m(IC.bell, 'Notifications', 'data-go="alerts"') + '</section>' +
      '<p class="menuhead">TURBO</p><section class="menu">' + m(IC.spark, 'TURBO AI <span class="tag pay" style="margin-left:6px">Coming soon</span>', 'data-go="ai"', 'gold') + m(IC.shield, 'TURBO Pay', 'data-go="wallet"') + m(IC.doc, 'Payments &amp; receipts', 'data-go="payments"') + '</section>' +
      '<p class="menuhead">Account</p><section class="menu">' + m(IC.user, 'Profile', 'data-go="profile"') + m(IC.help, 'Support', 'data-go="support"') +
        '<button data-go="summary"><span class="mi">' + IC.chart + '</span><span class="grow"><b>My summary</b><span class="muted small">Songs you earned from, your songs\' listens</span></span>' + IC.chev + '</button>' +
        '<button data-go="rules"><span class="mi">' + IC.doc + '</span><span class="grow"><b>Artist rules</b></span>' + IC.chev + '</button>' +
        '<a href="https://wa.me/2347240517341" target="_blank" rel="noopener"><span class="mi" style="color:#25d366"><svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.3 2.2 2.2 0 0 0 .2-1.3c-.1-.1-.3-.2-.5-.3z"/></svg></span><span class="grow"><b>WhatsApp us</b><span class="muted small">+234 724 051 7341 · help and support</span></span>' + IC.chev + '</a>' +
        '<a href="' + TG_URL + '" target="_blank" rel="noopener"><span class="mi" style="color:#2aabee">' + TG_IC + '</span><span class="grow"><b>Join our Telegram channel</b><span class="muted small">t.me/riseroom · news and alerts</span></span>' + IC.chev + '</a>' +
        '<a href="https://turbocore.com.ng/" target="_blank" rel="noopener"><span class="mi">' + TMARK + '</span><span class="grow"><b>Made by TURBO</b><span class="muted small">TURBO OS, TURBO Pay, TURBO AI and the TURBO Store</span></span>' + IC.chev + '</a>' +
        '<a href="https://x.com/riseroom8" target="_blank" rel="noopener"><span class="mi" style="color:#fff"><svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M17.8 3h3.1l-6.8 7.8L22 21h-6.2l-4.9-6.4L5.3 21H2.2l7.3-8.3L2 3h6.4l4.4 5.8zm-1.1 16.2h1.7L7.4 4.7H5.6z"/></svg></span><span class="grow"><b>Follow us on X</b><span class="muted small">@riseroom8</span></span>' + IC.chev + '</a>' +
        '<a href="https://www.instagram.com/officialriseroom/" target="_blank" rel="noopener"><span class="mi">' + IC.insta + '</span><span class="grow"><b>Follow us on Instagram</b><span class="muted small">@officialriseroom</span></span>' + IC.chev + '</a>' +
        '<a href="#chart" data-go="chart"><span class="mi" style="font-size:19px">🏆</span><span class="grow"><b>Weekly Top 10</b><span class="muted small">The most played songs this week</span></span>' + IC.chev + '</a>' +
        '<a href="#" data-a="myweek"><span class="mi" style="font-size:19px">📸</span><span class="grow"><b>Share my week</b><span class="muted small">Your songs, level and streak as an image</span></span>' + IC.chev + '</a>' +
        '<a href="#" onclick="window.rrPinSheet&&window.rrPinSheet();return false"><span class="mi">' + IC.lock + '</span><span class="grow"><b>TURBO Pay PIN</b><span class="muted small">Your 4-digit withdrawal PIN</span></span>' + IC.chev + '</a>' +
        '<a href="/privacy"><span class="mi">' + IC.lock + '</span><span class="grow"><b>Privacy</b></span>' + IC.chev + '</a>' +
        '<button data-a="signout"><span class="mi">' + IC.out + '</span><span class="grow"><b style="color:var(--bad)">Sign out</b></span></button></section>' +
      '<div class="os"><span class="tm">' + TMARK + 'Runs on TURBO OS</span><span>Riseroom by TURBO · Services powered by DEE RECORDS</span><span>Version ' + esc(NATIVE && NATIVE.version ? NATIVE.version() : '1.0') + '</span></div>';
  }

  // ================= Listen & Earn =================
  var DAY_MAX = 5, P = { song: null, audio: new Audio(), counted: false, msg: '', full: false, list: [], idx: -1, art: {}, limitsAt: 0, vis: 0, lastT: 0 };
  P.audio.preload = 'auto';
  function dayKey() { return 'dee-le-count-' + lagosDay(); }
  function getCount() {
    var n = 0; try { n = Number(localStorage.getItem(dayKey()) || 0); } catch (_) {}
    // the server knows listens from every phone and the website
    var lv = window.rrLevel ? window.rrLevel() : null; if (lv && lv.today != null) n = Math.max(n, Number(lv.today) || 0);
    return Math.min(DAY_MAX, n);
  }
  function setCount(n) { try { localStorage.setItem(dayKey(), String(Math.min(DAY_MAX, n))); } catch (_) {} }
  var PAIDC = { limit: 3, counts: {}, today: {}, at: 0 };
  function loadPaidCounts(force) {
    if (!force && Date.now() - PAIDC.at < 120000) return; PAIDC.at = Date.now();
    soft(SB.rpc('dee_my_song_paid_counts')).then(function (d) {
      if (!d || !d.counts) return;
      PAIDC.limit = Number(d.limit) || 3; PAIDC.counts = d.counts || {}; PAIDC.today = {};
      (d.today || []).forEach(function (x) { PAIDC.today[String(x)] = 1; });
      if (S.songs) S.songs.sort(songOrder);
      if (S.route === 'earn') paintEarn(); else if (S.route === 'song' || S.route === 'album') paint();
    });
  }
  // a song this member has already been paid for the most times can't pay again
  function maxedOut(id) { return Number(PAIDC.counts[String(id)] || 0) >= PAIDC.limit; }
  function songOrder(a, b) { var r = function (x) { return maxedOut(x.song_id) ? 2 : wasEarned(x.song_id) ? 1 : 0; }; return r(a) - r(b); }
  function wasEarned(id) { if (PAIDC.today[String(id)]) return true; try { return localStorage.getItem('dee-le-earned-' + id) === lagosDay() || localStorage.getItem('dee-le-earned-' + id) === '1'; } catch (_) { return false; } }
  function markEarned(id) { try { localStorage.setItem('dee-le-earned-' + id, lagosDay()); } catch (_) {} }
  // On-device history for the summary screen
  function logGet(k) { try { return JSON.parse(localStorage.getItem(k) || '[]') || []; } catch (_) { return []; } }
  function logAdd(k, e, max) { var a = logGet(k).filter(function (x) { return !(e.dedupe && String(x.id) === String(e.id)); }); delete e.dedupe; a.unshift(e); try { localStorage.setItem(k, JSON.stringify(a.slice(0, max || 80))); } catch (_) {} }
  function confetti() {
    var box = document.createElement('div'); box.className = 'confetti'; box.setAttribute('aria-hidden', 'true');
    var cols = ['#e2c06b', '#f0d991', '#59d1ff', '#7fb0ff', '#9fe0b9', '#ff9fb0'];
    for (var i = 0; i < 26; i++) { var p = document.createElement('i'); p.style.left = (35 + Math.random() * 30) + '%'; p.style.background = cols[i % cols.length]; p.style.setProperty('--dx', (Math.random() * 260 - 130) + 'px'); p.style.setProperty('--dy', (-120 - Math.random() * 220) + 'px'); p.style.setProperty('--r', (Math.random() * 720 - 360) + 'deg'); p.style.animationDelay = (Math.random() * .12) + 's'; box.appendChild(p); }
    document.body.appendChild(box); setTimeout(function () { box.remove(); }, 1600);
  }
  // Balance numbers count up the first time they appear
  var counted = {};
  function animateNumbers() {
    var el = root.querySelector('.amt[data-k]'); if (!el) return;
    var k = Number(el.dataset.k); if (!isFinite(k) || counted[k] || Math.abs(k) < 100) return;
    counted[k] = 1;
    var end = Math.abs(k) / 100, t0 = performance.now(), whole = el.querySelector('.w');
    if (!whole) return;
    (function step(t) { var p = Math.min(1, (t - t0) / 700), e = 1 - Math.pow(1 - p, 3); whole.textContent = Math.floor(end * e).toLocaleString('en-NG'); if (p < 1) requestAnimationFrame(step); })(t0);
  }
  // ================= Avatar (photo, chosen animated avatar, or a default one) =================
  function meMeta() { var m = Object.assign({}, (S.user && S.user.user_metadata) || {}); if (!m.dee_avatar_url && S.account && S.account.avatar_url) m.dee_avatar_url = S.account.avatar_url; return m; }
  function meSeed() { var m = meMeta(); return m.dee_display_name || (S.account && S.account.display_name) || (S.user && S.user.email) || 'dee'; }
  function paintAvatars() {
    if (!window.DeeAvatars) return;
    var m = meMeta(), seed = meSeed();
    document.querySelectorAll('[data-me]').forEach(function (el) { window.DeeAvatars.paint(el, m, seed, el.clientWidth || 48); });
  }
  function avatarSheet() {
    var D = window.DeeAvatars; if (!D) return;
    var m = meMeta(), cur = m.dee_avatar_url ? '' : (m.dee_avatar_style || D.pick(meSeed()));
    openSheet('<h2>Your avatar</h2><div class="row" style="gap:14px"><span class="av" data-me style="width:72px;height:72px"></span><p class="muted small" style="margin:0">Pick an animated avatar or use your own photo. It shows on your profile and around Riseroom.</p></div>' +
      '<div class="avgrid">' + D.keys.map(function (k) { return '<button type="button" class="avopt' + (k === cur ? ' on' : '') + '" data-av="' + k + '">' + D.svg(k, 52) + '<span>' + esc(D.label(k)) + '</span></button>'; }).join('') + '</div>' +
      '<label class="btn dark press" style="position:relative">' + IC.upload + ' Upload a photo<input type="file" id="avFile" accept="image/jpeg,image/png,image/webp" style="position:absolute;inset:0;opacity:0"></label>' +
      '<p class="msg" id="avMsg" hidden></p>');
    paintAvatars();
    async function save(data, ok) {
      var el = $('avMsg');
      try {
        var r = await SB.auth.updateUser({ data: data }); if (r.error) throw r.error;
        if (r.data && r.data.user) S.user = r.data.user;
        if (data.dee_avatar_url === '' && S.account) S.account.avatar_url = null;
        paintAvatars(); lastHtml = ''; paint(true); paintAvatars();
        toast(ok); closeSheet();
      } catch (e) { if (el) { el.hidden = false; el.className = 'msg bad'; el.textContent = safeMsg(e); } }
    }
    document.querySelectorAll('[data-av]').forEach(function (b) { b.onclick = function () { save({ dee_avatar_style: b.dataset.av, dee_avatar_url: '' }, 'Avatar updated'); }; });
    var f = $('avFile'); if (f) f.onchange = async function () {
      var file = f.files && f.files[0], el = $('avMsg'); if (!file) return;
      if (file.size > 5 * 1024 * 1024) { el.hidden = false; el.className = 'msg bad'; el.textContent = 'Choose a photo under 5 MB.'; return; }
      el.hidden = false; el.className = 'msg info'; el.textContent = 'Uploading your photo…';
      try {
        var ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg', path = S.user.id + '/avatar-' + Date.now() + '.' + ext;
        var up = await SB.storage.from('dee-artist-avatars').upload(path, file, { upsert: false, contentType: file.type, cacheControl: '31536000' });
        if (up.error) throw up.error;
        await save({ dee_avatar_url: SB.storage.from('dee-artist-avatars').getPublicUrl(path).data.publicUrl, dee_avatar_style: '' }, 'Photo saved');
      } catch (e) { el.className = 'msg bad'; el.textContent = 'Couldn\'t upload the photo. Pick an animated avatar for now, or try again.'; }
    };
  }
  window.rrAvatarSheet = avatarSheet;
  // Edit name, phone, genre and bio
  function profileSheet() {
    var a = S.account || {};
    openSheet('<h2>Edit profile</h2>' +
      '<div class="field"><label for="pfName">Your name or artist name</label><input class="input" id="pfName" maxlength="60" autocomplete="name" value="' + esc(a.display_name || '') + '"></div>' +
      '<div class="field"><label for="pfPhone">Phone</label><input class="input" id="pfPhone" type="tel" inputmode="tel" maxlength="20" placeholder="0803 123 4567" value="' + esc(a.phone || '') + '"></div>' +
      '<div class="field"><label for="pfGenre">Genre</label><input class="input" id="pfGenre" maxlength="40" placeholder="Afrobeats, Gospel…" value="' + esc(a.genre || '') + '"></div>' +
      '<div class="field"><label for="pfBio">Bio (optional)</label><textarea class="input" id="pfBio" rows="3" maxlength="300">' + esc(a.bio || '') + '</textarea></div>' +
      '<p class="msg bad" id="pfMsg" hidden></p><button class="btn gold press" id="pfSave">Save</button><button class="btn ghost" data-close>Cancel</button>');
    $('pfSave').onclick = async function () {
      var name = $('pfName').value.trim().replace(/\s+/g, ' '), phone = $('pfPhone').value.trim(), m = $('pfMsg');
      var fail = function (t) { m.hidden = false; m.textContent = t; };
      if (name.length < 2) return fail('Type a name with at least 2 letters.');
      if (phone && !/^\+?[0-9 ]{10,16}$/.test(phone)) return fail('Type a valid phone number, or leave it empty.');
      var b = $('pfSave'); b.disabled = true; b.textContent = 'Saving…';
      try {
        var r = await SB.from('dee_artist_accounts').update({ display_name: name, phone: phone || null, genre: $('pfGenre').value.trim() || null, bio: $('pfBio').value.trim() || null }).eq('auth_user_id', S.user.id).select().single();
        if (r.error) throw r.error;
        if (r.data) S.account = Object.assign({}, S.account, r.data);
        try { var u = await SB.auth.updateUser({ data: { dee_display_name: name } }); if (u.data && u.data.user) S.user = u.data.user; } catch (_) {}
        saveCache(); closeSheet(); toast('Profile saved'); paint(true);
      } catch (e) { b.disabled = false; b.textContent = 'Save'; fail(safeMsg(e)); }
    };
  }
  document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('#avEdit,#avEdit2')) { e.preventDefault(); e.stopPropagation(); avatarSheet(); } else if (e.target.closest && e.target.closest('#pfEdit')) { e.preventDefault(); e.stopPropagation(); profileSheet(); } }, true);
  // ================= Details of any money activity (tap a row) =================
  var TX = {};
  var TXLBL = { reference: 'Reference', payment_reference: 'Reference', tx_ref: 'Reference', song_title: 'Song', title: 'Title', note: 'Note', description: 'Description', reason: 'Reason', details: 'Details',
    service_name: 'Service', service: 'Service', package_name: 'Package', package: 'Package', bank_name: 'Bank', account_name: 'Account name', account_last4: 'Account', fee_kobo: 'Withdrawal charge', net_kobo: 'You receive',
    hold_until: 'Hold ends', available_at: 'Available', paid_at: 'Paid', processed_at: 'Processed', created_at: 'Date', updated_at: 'Updated', payment_method: 'Paid with', channel: 'Paid with', network: 'Network', phone: 'Phone',
    service_fee: 'Service fee', total_amount: 'Total', total_amount_kobo: 'Total', amount_kobo: 'Amount', kind: 'Type', id: 'Activity ID', base_amount_kobo: 'Price', base_amount: 'Price', service_fee_kobo: 'Service fee', customer_name: 'Name', customer_email: 'Email', email: 'Email', phone: 'Phone', created_at: 'Date' };
  var TXSKIP = /^(release_at|admin_note|reviewed_at|reviewed_by|currency|artist_link_payment_status|link_payment_status|payment_link|link|checkout_url|redirect_url|order_reference|deposit_id|gift_card_id|spend_id|withdrawal_id|source_event_id|user_id|auth_user_id|artist_id|artist_account_id|account_id|owner_id|song_id|order_id|status|payment_status|amount|amount_kobo|total_amount|total_amount_kobo|total|price|package_amount|custom_amount|service_fee|raw|payload|source|flw_ref|tx_id|transaction_id|gateway_response)$/;
  // Pull the readable sentence out of a details field that may hold technical data
  function humanText(v) {
    var o = v;
    if (typeof o === 'string') { var t = o.trim(); if (!/^[\[{]/.test(t)) return t.split(/\n/).filter(function (ln) { return !/\bID:\s*[0-9a-f-]{16,}/i.test(ln); }).join('\n'); try { o = JSON.parse(t); } catch (_) { return ''; } }
    if (!o || typeof o !== 'object') return '';
    var keys = ['request_details_text', 'details_text', 'text', 'message', 'note', 'description', 'details'];
    for (var i = 0; i < keys.length; i++) { var x = o[keys[i]]; if (typeof x === 'string' && x.trim() && !/^[\[{]/.test(x.trim())) return x.trim(); }
    for (var k in o) { if (o[k] && typeof o[k] === 'object') { var y = humanText(o[k]); if (y) return y; } }
    return '';
  }
  function txAmount(r) {
    var ko = ['total_amount_kobo', 'amount_kobo', 'total_kobo', 'price_kobo', 'paid_kobo'], na = ['total_amount', 'amount', 'total', 'package_amount', 'custom_amount', 'price'];
    for (var i = 0; i < ko.length; i++) if (Number(r[ko[i]]) > 0) return Number(r[ko[i]]);
    if (Number(r.base_amount_kobo) > 0) return Number(r.base_amount_kobo) + (Number(r.service_fee_kobo) || 0);
    for (var j = 0; j < na.length; j++) if (Number(r[na[j]]) > 0) return Math.round(Number(r[na[j]]) * 100);
    return 0;
  }
  function txVal(k, v) {
    if (/^(details|request_details|notes?|description|meta|metadata)$/.test(k)) return humanText(v);
    if (v == null || v === '' || typeof v === 'object') return '';
    if (typeof v === 'string' && /^[\[{]/.test(v.trim())) return humanText(v);
    if (/_kobo$/.test(k)) return naira(v);
    if (/_at$|_until$/.test(k)) { var d = new Date(v); return isNaN(d) ? String(v) : d.toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' }); }
    if ((k === 'service_fee' || k === 'total_amount') && isFinite(v)) return '₦' + Number(v).toLocaleString('en-NG');
    if (k === 'account_last4') return '•••• ' + v;
    return String(v).replace(/_/g, k === 'kind' ? ' ' : '_');
  }
  // Readable rows from a details text: keep "Song: Yo", drop IDs, storage paths, file names and empty values
  var DETAIL_SKIP = /(account|auth|user|uuid|\bid\b|storage|path|file ?name|filename|review notes|internal|webhook|meta|^amount$|^price$|^total$|^fee$)/i;
  var EMPTY_V = /^(none|null|n\/a|na|-|—|not specified|not provided|undefined|false)$/i;
  function detailPairs(text) {
    var out = [];
    String(text || '').split(/\n|;\s(?=[A-Z][\w ]{1,30}:)/).forEach(function (ln, n) {
      ln = ln.trim(); if (!ln) return;
      var m = ln.match(/^([A-Za-z][\w ()/&'-]{1,40}):\s*(.*)$/);
      if (m) {
        var lb = m[1].trim(), v = m[2].trim();
        if (!v || EMPTY_V.test(v) || DETAIL_SKIP.test(lb)) return;
        if (/[0-9a-f]{8}-[0-9a-f]{4}-/i.test(v) || /\.(mp3|wav|m4a|png|jpe?g|webp)$/i.test(v)) return;
        out.push([lb.charAt(0).toUpperCase() + lb.slice(1), v]);
      } else if (n === 0 && !/[0-9a-f]{8}-[0-9a-f]{4}-/i.test(ln)) {
        out.push(['About', ln.replace(/^artist portal\s+/i, '').replace(/^./, function (c) { return c.toUpperCase(); })]);
      }
    });
    return out;
  }
  function shortRef(v) { v = String(v || ''); return v.length > 22 ? v.slice(0, 12) + '…' + v.slice(-6) : v; }
  var PAYKEYS = /^(fee_kobo|net_kobo|service_fee|service_fee_kobo|base_amount|base_amount_kobo|total_amount_kobo|total_amount|payment_method|channel|created_at|paid_at|processed_at|hold_until|available_at|reference|payment_reference|tx_ref|id)$/;
  function txSheet(t) {
    var r = t.r || {}, info = [], payr = [], seen = {};
    var order = ['kind', 'song_title', 'title', 'service_name', 'service', 'package_name', 'package', 'note', 'description', 'reason', 'details', 'network', 'phone', 'bank_name', 'account_name', 'account_last4', 'customer_name', 'customer_email', 'email', 'base_amount_kobo', 'base_amount', 'fee_kobo', 'service_fee_kobo', 'service_fee', 'net_kobo', 'total_amount_kobo', 'total_amount', 'payment_method', 'channel', 'created_at', 'paid_at', 'processed_at', 'hold_until', 'available_at', 'reference', 'payment_reference', 'tx_ref', 'id'];
    Object.keys(r).forEach(function (k) { if (order.indexOf(k) < 0) order.push(k); });
    var titleL = String(t.title || '').toLowerCase();
    order.forEach(function (k) {
      if (!(k in r) || TXSKIP.test(k)) return;
      if (k === 'kind' && t.title) return;
      var lbl = TXLBL[k] || k.replace(/_kobo$/, '').replace(/_/g, ' ').replace(/^./, function (c) { return c.toUpperCase(); });
      if (seen[lbl]) return;
      if (/^(details|request_details|notes?|description|meta|metadata)$/.test(k)) {
        var txt = humanText(r[k]); if (!txt) return; seen[lbl] = 1;
        detailPairs(txt).forEach(function (pr) { if (!seen[pr[0]] && String(pr[1]).toLowerCase() !== titleL) { seen[pr[0]] = 1; info.push({ l: pr[0], v: pr[1] }); } });
        return;
      }
      var v = txVal(k, r[k]); if (!v || EMPTY_V.test(String(v))) return;
      if ((k === 'service_name' || k === 'service' || k === 'title') && String(v).toLowerCase() === titleL) return;   // already the heading
      seen[lbl] = 1;
      var row = { l: lbl, v: v, copy: /reference|tx_ref|^id$/.test(k) ? String(r[k]) : '' };
      (PAYKEYS.test(k) ? payr : info).push(row);
    });
    var tot = txAmount(r);
    if (tot > 0 && Number(r.service_fee_kobo || r.service_fee || 0) > 0 && !seen['Total']) payr.splice(Math.min(payr.length, 2), 0, { l: 'Total', v: naira(tot), strong: true });
    var rowHtml = function (x) { return '<div class="txr' + (x.strong ? ' tot' : '') + '"><span class="txl">' + esc(x.l) + '</span><span class="txv' + (x.copy ? ' mono' : '') + '">' + (x.copy ? esc(shortRef(x.v)) + '<button class="linkbtn" data-copy="' + esc(x.copy) + '">Copy</button>' : esc(x.v).replace(/\n/g, '<br>')) + '</span></div>'; };
    var st = String(t.status || '').replace(/_/g, ' '); st = st ? st.charAt(0).toUpperCase() + st.slice(1) : st;
    var bad = /fail|reject|revers|cancel|declin|expire/i.test(st), good = /paid|success|complete|credited|sent|approved|available/i.test(st);
    var notPaid = bad && String(r.payment_status || '').toLowerCase() !== 'paid' && t.neg;
    if (!(t.amount > 0)) { var am = txAmount(r); if (am > 0) t.amount = am; }
    var amt = t.amount > 0 ? (notPaid ? '' : t.neg ? (good || /spent|withdraw/i.test(st) ? '−' : '') : '+') + naira(t.amount) : esc(t.amountText || '');
    openSheet('<div class="txhead"><span class="txbrand">' + TMARK + 'TURBO Pay receipt</span>' +
      '<p class="txamt' + (notPaid ? ' void' : t.neg ? '' : ' ok') + '">' + amt + '</p><b class="txtitle">' + esc(t.title || 'Activity') + '</b>' +
      (st ? '<span class="tag ' + (good ? 'live' : bad ? 'bad' : 'review') + '">' + esc(st) + '</span>' : '') +
      (notPaid ? '<p class="muted small" style="margin:2px 0 0">No money was taken for this.</p>' : '') + '</div>' +
      (info.length ? '<p class="txsec">Details</p><div class="txlist">' + info.map(rowHtml).join('') + '</div>' : '') +
      (payr.length ? '<p class="txsec">Payment</p><div class="txlist">' + payr.map(rowHtml).join('') + '</div>' : '') +
      (!info.length && !payr.length ? '<p class="muted">No more details for this one.</p>' : '') +
      '<button class="btn dark press" data-go="support" data-close>Need help with this? Message support</button><button class="btn ghost" data-close>Close</button>');
    document.querySelectorAll('[data-copy]').forEach(function (b) { b.onclick = function () { try { navigator.clipboard.writeText(b.dataset.copy); toast('Copied'); } catch (_) {} }; });
  }
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-tx]'); if (b && TX[b.dataset.tx]) { e.preventDefault(); txSheet(TX[b.dataset.tx]); } });
  function mmss(t) { var x = Math.floor(t || 0); return Math.floor(x / 60) + ':' + String(x % 60).padStart(2, '0'); }

  // Songs from the same album (same album name and artist) show as one album tile
  function albumOf(s) { var a = (P.albums && P.albums[String(s.song_id)]) || s.album_title || ''; return String(a).trim(); }
  function groupAlbums(list) {
    var groups = {}, out = [];
    list.forEach(function (s) {
      var a = albumOf(s), key = a ? (a.toLowerCase() + '|' + String(s.artist_name || s.display_name || '').toLowerCase()) : '';
      if (!key) { out.push({ song: s }); return; }
      if (!groups[key]) { groups[key] = { album: a, artist: s.artist_name || s.display_name || '', tracks: [], key: key }; out.push(groups[key]); }
      groups[key].tracks.push(s);
    });
    return out.map(function (g) { return g.tracks && g.tracks.length === 1 ? { song: g.tracks[0] } : g; });
  }
  P.groups = {};
  async function loadSongs(fresh) {
    if (P.loading) return; P.loading = true;
    if (!fresh && S.songs && Date.now() - (P.songsAt || 0) < 300000) { P.loading = false; return; }
    try {
      var rows = await rpc('dee_community_releases', { p_limit: 200 });
      try { var al = await SB.rpc('dee_song_albums'); if (!al.error && Array.isArray(al.data)) { P.albums = {}; al.data.forEach(function (x) { if (x && x.album_title) P.albums[String(x.song_id)] = x.album_title; }); } } catch (_) {}
      var seen = {};
      S.songs = (rows || []).filter(function (r) { if (!r || !r.song_id || seen[r.song_id] || r.is_mine) return false; seen[r.song_id] = 1; return true; });
      // Songs that can still pay first, then earned today, then songs that have paid the most times they can
      S.songs.sort(songOrder);
      loadPaidCounts(true);
      P.songsAt = Date.now();
      setTimeout(function () { loadArts(S.songs.slice(0, 24).map(function (x) { return x.song_id; })); }, 800);
      try { localStorage.setItem('rr-songs-cache', JSON.stringify(S.songs.slice(0, 120))); } catch (_) {}
      loadArts(S.songs.slice(0, 60).map(function (s) { return s.song_id; }));
    } catch (e) { S.songs = S.songs || []; toast(safeMsg(e)); }
    P.loading = false;
    if (S.route === 'earn') paintEarn(); else if (S.route === 'discover' || S.route === 'song') paint();
    if (Date.now() - P.limitsAt > 60000) {
      P.limitsAt = Date.now();
      soft(SB.rpc('dee_my_limits')).then(function (l) { var m = Number(l && l.listen_max); if (m > 0 && m <= 20) { DAY_MAX = m; paintPlayer(); } });
    }
  }
  // Cover art is downloaded once, saved on the phone, and shown from there afterwards.
  var ART_CACHE = 'rr-art-v2', artBusy = {}, THUMB = {};
  try { THUMB = JSON.parse(localStorage.getItem('rr-thumbs') || '{}') || {}; } catch (_) { THUMB = {}; }
  function keepThumb(id, blob) {
    if (THUMB[id] || !window.createImageBitmap) return;
    createImageBitmap(blob).then(function (bm) {
      var c = document.createElement('canvas'); c.width = c.height = 72; var m = Math.min(bm.width, bm.height);
      c.getContext('2d').drawImage(bm, (bm.width - m) / 2, (bm.height - m) / 2, m, m, 0, 0, 72, 72);
      THUMB[id] = c.toDataURL('image/jpeg', 0.6);
      var keys = Object.keys(THUMB); if (keys.length > 160) keys.slice(0, keys.length - 160).forEach(function (k) { delete THUMB[k]; });
      try { localStorage.setItem('rr-thumbs', JSON.stringify(THUMB)); } catch (_) {}
    }).catch(function () {});
  }
  // Load every saved cover into memory right away, so screens draw with real artwork
  (async function warmArts() {
    try {
      var c = await caches.open(ART_CACHE), keys = await c.keys(), any = false;
      await Promise.all(keys.map(async function (rq) {
        var id = decodeURIComponent(rq.url.split('/__art/')[1] || ''); if (!id || P.art[id]) return;
        var r = await c.match(rq); if (!r) return; var b = await r.blob(); P.art[id] = URL.createObjectURL(b); any = true; keepThumb(id, b);
      }));
      if (any && S.user) repaintArt();
    } catch (_) {}
  })();
  async function artFromCache(id) {
    try { var c = await caches.open(ART_CACHE); var r = await c.match('/__art/' + encodeURIComponent(id)); if (r) return URL.createObjectURL(await r.blob()); } catch (_) {}
    return null;
  }
  async function shrink(b) {
    try {
      if (!window.createImageBitmap || b.size < 90000) return b;
      var bm = await createImageBitmap(b), n = 512, m = Math.min(bm.width, bm.height);
      var c = document.createElement('canvas'); c.width = n; c.height = n;
      c.getContext('2d').drawImage(bm, (bm.width - m) / 2, (bm.height - m) / 2, m, m, 0, 0, n, n);
      if (bm.close) bm.close();
      var out = await new Promise(function (r) { c.toBlob(r, 'image/jpeg', 0.84); });
      return out && out.size < b.size ? out : b;
    } catch (_) { return b; }
  }
  async function artSave(id, url) {
    try {
      var res = await fetch(url); if (!res.ok) return url;
      var b = await shrink(await res.blob()); keepThumb(id, b);
      try { var c = await caches.open(ART_CACHE); await c.put('/__art/' + encodeURIComponent(id), new Response(b, { headers: { 'Content-Type': b.type || 'image/jpeg' } })); } catch (_) {}
      return URL.createObjectURL(b);
    } catch (_) { return url; }
  }
  async function loadArts(ids) {
    var need = ids.filter(function (id) { return id && !(id in P.art) && !artBusy[id]; });
    if (!need.length) return;
    need.forEach(function (id) { artBusy[id] = 1; });
    var changed = false, still = [];
    await Promise.all(need.map(async function (id) { var u = await artFromCache(id); if (u) { P.art[id] = u; changed = true; } else still.push(id); }));
    if (changed) repaintArt();
    if (still.length) {
      try {
        var s = await SB.auth.getSession(); var tok = s.data.session && s.data.session.access_token;
        if (tok) {
          for (var i = 0; i < still.length; i += 60) {
            var chunk = still.slice(i, i + 60);
            var res = await fetch(URL0 + '/functions/v1/song-preview?arts=' + chunk.map(encodeURIComponent).join(','), { headers: { Authorization: 'Bearer ' + tok, apikey: KEY0 } });
            if (!res.ok) break;
            var out = await res.json().catch(function () { return {}; }), map = out.arts || {};
            // Save a few at a time so the phone isn't flooded
            var first = function () { return [window.rrArtFirst, P.song && String(P.song.song_id)]; };
            chunk.sort(function (x, y) { var f = first(); return (f.indexOf(String(y)) >= 0) - (f.indexOf(String(x)) >= 0); });
            for (var j = 0; j < chunk.length; j += 4) {
              await Promise.all(chunk.slice(j, j + 4).map(async function (id) { P.art[id] = map[id] ? await artSave(id, map[id]) : ''; }));
              repaintArt();
            }
          }
        }
      } catch (_) {}
    }
    need.forEach(function (id) { delete artBusy[id]; });
  }
  var artTimer = null;
  function repaintArt() { clearTimeout(artTimer); artTimer = setTimeout(function () { if (P.song && artSent !== String(P.song.song_id)) mediaState(); if (S.route === 'earn') paintEarn(); else if (S.route === 'discover' || S.route === 'song') paint(); }, 120); }
  function artUrl(id) { return P.art[id] || THUMB[id] || ''; }
  function songArt(s, cls) {
    var u = artUrl(s.song_id);
    return u ? 'background-image:url(\'' + esc(u) + '\')' : 'background:' + artFor(s.song_id);
  }

  function paintEarn(force) {
    if (!S.songs) { try { var cs = JSON.parse(localStorage.getItem('rr-songs-cache') || 'null'); if (Array.isArray(cs) && cs.length) S.songs = cs; } catch (_) {} loadSongs(true); }
    else loadSongs();
    var songs = S.songs || [], cur = P.song, count = getCount();
    var playing = cur && !P.audio.paused;
    var t = P.audio.currentTime || 0, lim = P.full ? (P.audio.duration || 60) : 60;
    var pct = cur ? Math.min(100, Math.round(t / Math.max(1, lim) * 100)) : 0;
    var html = head('Listen & Earn') +
      '<div class="between"><span class="chip" style="font-weight:700">' + count + ' of ' + DAY_MAX + ' songs today</span><span class="muted small">Open a song, listen 60s, earn ₦10</span></div>' +
      '<div class="prog"><i style="width:' + Math.round(count / DAY_MAX * 100) + '%"></i></div>' +
      (cur ? '<button class="nowbar press" data-song="' + esc(cur.song_id) + '"><span class="art" style="' + songArt(cur) + '">' + (playing ? '<span class="eqb"><i></i><i></i><i></i></span>' : '') + '</span><span class="grow"><span class="muted small">' + (playing ? 'Now playing' : 'Paused') + '</span><b class="ellip">' + esc(cur.song_title || cur.title || 'Song') + '</b></span><span class="nowring"><svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15" class="ringbg"/><circle id="ring2" cx="18" cy="18" r="15" class="ringfg" style="stroke-dasharray:94;stroke-dashoffset:' + Math.round(94 * (1 - Math.min(1, ((P.counted ? 60 : P.vis) || 0) / 60))) + '"/></svg></span>' + IC.chev + '</button>' : '') +
      '<button class="cardrow press top10" data-go="chart"><span class="qi gold" style="width:42px;height:42px;border-radius:13px;font-size:20px">🏆</span><span class="grow"><b>This week\'s Top 10</b><span class="muted small">The most played songs on Riseroom since Monday</span></span>' + IC.chev + '</button>' +
      hideWrap('sod-' + lagosDay(), VIEWS.sodcard ? VIEWS.sodcard() : '') +
      '<section class="rgrid">' + (S.songs == null ? '<div class="rcard sk"></div><div class="rcard sk"></div><div class="rcard sk"></div><div class="rcard sk"></div>' : songs.length ? groupAlbums(songs.slice(0, 60)).slice(0, 40).map(function (g) {
        if (g.tracks) { P.groups[g.key] = g; var lead = g.tracks[0], left = g.tracks.filter(function (x) { return !wasEarned(x.song_id) && !maxedOut(x.song_id); }).length, anyOn = g.tracks.some(function (x) { return cur && cur.song_id === x.song_id; });
          return '<button class="rcard press ralbum' + (anyOn ? ' on' : '') + '" data-album="' + esc(g.key) + '"><span class="rart" style="' + songArt(lead) + '">' + (artUrl(lead.song_id) ? '' : '<b>' + esc(initials(g.album)) + '</b>') + '<span class="rtag' + (left ? '' : ' done') + '">' + (left ? '+₦10 each' : 'Earned') + '</span><span class="rcount">' + g.tracks.length + ' songs</span>' + (anyOn && playing ? '<span class="eqb"><i></i><i></i><i></i></span>' : '') + '</span><b class="ellip">' + esc(g.album) + '</b><span class="muted small ellip">Album · ' + esc(g.artist || 'Riseroom artist') + '</span></button>'; }
        var s = g.song;
        var on = cur && cur.song_id === s.song_id, earned = wasEarned(s.song_id), maxed = !earned && maxedOut(s.song_id);
        return '<button class="rcard press' + (on ? ' on' : '') + '" data-song="' + esc(s.song_id) + '"><span class="rart" style="' + songArt(s) + '">' + (artUrl(s.song_id) ? '' : '<b>' + esc(initials(s.song_title || s.title)) + '</b>') +
          '<span class="rtag' + (earned || maxed ? ' done' : '') + '">' + (earned ? 'Earned' : maxed ? 'Maxed' : '+₦10') + '</span>' + (window.__rrSOD && window.__rrSOD === String(s.song_id) ? '<span class="rsod">★ Song of the day</span>' : '') + (on && playing ? '<span class="eqb"><i></i><i></i><i></i></span>' : '') + '</span>' +
          '<b class="ellip">' + esc(s.song_title || s.title || 'Song') + '</b><span class="muted small ellip">' + esc(s.artist_name || s.display_name || 'Riseroom artist') + '</span></button>';
      }).join('') : '<p class="empty" style="grid-column:1/-1">No songs to play right now. Check back soon.</p>') + '</section>' +
      '<div class="note">' + IC.signal + '<span>Data saver: only 60 seconds of each song is downloaded. Music plays in the background too; earnings count while Riseroom is open.</span></div>' +
      (VIEWS.leaderboard ? VIEWS.leaderboard() : '');
    html = shell(html);
    if (html === lastHtml && paintedRoute === 'earn') return;
    if (busyScrolling() && paintedRoute === 'earn') { pendingPaint = true; return; }
    lastHtml = html; swap(html, 'earn'); ready(); paintAvatars();
    if (AFTER.earn) AFTER.earn();
    tickEarn();
  }
  // The player on each song's release page
  function songBlock(s) {
    var cur = P.song, mine = !!(cur && String(cur.song_id) === String(s.song_id)), playing = mine && !P.audio.paused;
    var t = mine ? (P.audio.currentTime || 0) : 0, lim = mine && P.full ? (P.audio.duration || 60) : 60;
    var vis = mine ? (P.counted ? 60 : P.vis || 0) : 0, earned = wasEarned(s.song_id);
    return '<section class="player">' + (artUrl(s.song_id) ? '<div class="pbg" style="background-image:url(\'' + esc(artUrl(s.song_id)) + '\')"></div>' : '') +
      '<div class="cover" style="' + songArt(s) + '">' + (playing ? '<span class="badge"><span class="eqb" style="display:inline-flex;margin-right:6px;vertical-align:-2px"><i></i><i></i><i></i></span>Playing</span>' : '<span class="badge">' + (earned ? 'Earned today' : maxedOut(s.song_id) ? 'Paid ' + PAIDC.limit + ' times already' : 'Earn ₦10 at 60s') + '</span>') + '</div>' +
      '<div class="ptitle"><b class="ellip" style="max-width:290px">' + esc(s.song_title || s.title || 'Song') + '</b><span>' + esc(s.artist_name || s.display_name || 'Riseroom artist') + (s.genre ? ' · ' + esc(s.genre) : '') + '</span></div>' +
      '<div class="pbar"><div class="prog" style="height:6px"><i' + (mine ? ' id="pbar"' : '') + ' style="width:' + Math.min(100, Math.round(t / Math.max(1, lim) * 100)) + '%"></i></div><div class="times"><span' + (mine ? ' id="pt"' : '') + '>' + mmss(t) + '</span><span' + (mine ? ' id="pleft"' : '') + '>' + (earned || (mine && P.counted) ? 'Earned' : Math.max(0, Math.ceil(60 - vis)) + 's to earn') + '</span></div></div>' +
      '<div class="pctl"><button class="psec press" data-a="prev" aria-label="Previous song"><span style="display:inline-flex;transform:scaleX(-1)">' + IC.next + '</span></button><div class="ringwrap"><svg class="ringsvg" viewBox="0 0 92 92" aria-hidden="true"><circle cx="46" cy="46" r="42" class="ringbg"/><circle' + (mine ? ' id="ring"' : '') + ' cx="46" cy="46" r="42" class="ringfg" style="stroke-dashoffset:' + Math.round(264 * (1 - Math.min(1, vis / 60))) + '"/></svg>' +
      '<button class="pplay press" data-pick="' + esc(s.song_id) + '" aria-label="' + (playing ? 'Pause' : 'Play') + '">' + (playing ? IC.pause : IC.play) + '</button></div><button class="psec press" data-a="next" aria-label="Next song">' + IC.next + '</button></div>' +
      '<p class="pmsg"' + (mine ? ' id="pmsg"' : '') + '>' + esc(mine ? (P.msg || '') : '') + '</p></section>';
  }
  function paintPlayer() { if (S.route === 'earn') paintEarn(); else if (S.route === 'song') paint(); }
  function earnNeed() {
    var d = P.audio.duration;
    if (!P.full && d && isFinite(d) && d < 64) return Math.max(45, Math.floor(d) - 3);
    return 60;
  }
  function tickEarn() {
    if ((S.route !== 'earn' && S.route !== 'song') || !P.song) return;
    var need = earnNeed();
    var r2 = $('ring2'); if (r2) r2.style.strokeDashoffset = String(Math.round(94 * (1 - Math.min(1, P.counted ? 1 : P.vis / need))));
    var t = P.audio.currentTime || 0, lim = P.full ? (P.audio.duration || 60) : 60;
    var b = $('pbar'), pt = $('pt'), pl = $('pleft'), ring = $('ring');
    if (b) b.style.width = Math.min(100, Math.round(t / Math.max(1, lim) * 100)) + '%';
    if (pt) pt.textContent = mmss(t);
    if (pl) pl.textContent = P.counted ? 'Earned' : Math.max(0, Math.ceil(need - P.vis)) + 's to earn';
    if (ring) ring.style.strokeDashoffset = String(Math.round(264 * (1 - Math.min(1, P.counted ? 1 : P.vis / need))));
  }

  function pickSong(id) {
    var i = (S.songs || []).findIndex(function (s) { return String(s.song_id) === String(id); });
    if (i < 0) return;
    if (P.song && String(P.song.song_id) === String(id)) return togglePlay();
    playAt(i);
  }
  function togglePlay() {
    if (!P.song) { if ((S.songs || []).length) playAt(0); return; }
    if (P.audio.paused && P.msg !== 'Loading…') { if (P.audio.src === SILENT || !P.audio.src) { var i0 = P.idx; playTok++; return playAt(i0); } P.msg = ''; P.audio.play().catch(function () {}); }
    else { playTok++; P.audio.pause(); if (P.msg === 'Loading…') P.msg = ''; paintPlayer(); mediaState(); }
  }
  function nextSong(step) {
    var n = (S.songs || []).length; if (!n) return;
    var i = ((P.idx < 0 ? -1 : P.idx) + (step || 1) + n) % n;
    var onPage = S.route === 'song';
    playAt(i);
    if (onPage && window.rrOpenSong) window.rrOpenSong(S.songs[i].song_id, true);
  }
  function stopSong() { try { P.audio.pause(); } catch (_) {} P.song = null; P.idx = -1; }

  var playTok = 0;
  // Get a song's play link ahead of time, so a tap starts it at once (iPhone only allows sound started by a tap).
  var PRE = {}, SILENT = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';
  // Songs: each 60-second clip is downloaded once and kept on the phone (last 40 songs), so it plays instantly next time.
  var CLIP_CACHE = 'rr-clip-v1', CLIP_MAX = 40;
  async function clipLocal(id) {
    try { var c = await caches.open(CLIP_CACHE), r = await c.match('/__clip/' + encodeURIComponent(id)); if (r) return URL.createObjectURL(await r.blob()); } catch (_) {}
    return '';
  }
  async function clipSave(id, url) {
    // Download the clip once; play it from the phone. If the download isn't allowed, stream as before.
    try {
      var res = await fetch(url); if (!res.ok) return '';
      var b = await res.blob(); if (!b.size || b.size > 6e6) return '';
      var c = await caches.open(CLIP_CACHE);
      await c.put('/__clip/' + encodeURIComponent(id), new Response(b, { headers: { 'Content-Type': b.type || 'audio/mpeg' } }));
      var order = []; try { order = JSON.parse(localStorage.getItem('rr-clips') || '[]'); } catch (_) {}
      order = order.filter(function (x) { return x !== id; }); order.push(id);
      while (order.length > CLIP_MAX) { var old = order.shift(); c.delete('/__clip/' + encodeURIComponent(old)); }
      try { localStorage.setItem('rr-clips', JSON.stringify(order)); } catch (_) {}
      return URL.createObjectURL(b);
    } catch (_) { return ''; }
  }
  async function prepSong(id, linkOnly) {
    id = String(id); var p = PRE[id];
    if (p && (p.url || p.busy) && (p.local || Date.now() - p.at < 240000)) return;
    PRE[id] = { busy: true, at: Date.now() };
    var local = await clipLocal(id);
    if (local) { PRE[id] = { url: local, full: false, local: true, at: Date.now() }; return; }
    try {
      var ss = await SB.auth.getSession(); var token = ss.data.session && ss.data.session.access_token; if (!token) { delete PRE[id]; return; }
      var res = await fetch(URL0 + '/functions/v1/song-preview?song=' + encodeURIComponent(id), { headers: { Authorization: 'Bearer ' + token, apikey: KEY0 } });
      var out = await res.json().catch(function () { return {}; });
      if (res.ok && out.url) {
        PRE[id] = { url: out.url, full: !!out.full, at: Date.now() };
        if (!out.full && !linkOnly) { var b = await clipSave(id, out.url); if (b && PRE[id] && PRE[id].url === out.url) PRE[id] = { url: b, full: false, local: true, at: Date.now() }; }
      } else delete PRE[id];
    } catch (_) { delete PRE[id]; }
  }
  function unlockAudio() {
    // Called straight from a tap: lets the song start later even after waiting for the network.
    try { if (!P.audio.src || P.audio.paused) { P.audio.src = SILENT; var pr = P.audio.play(); if (pr && pr.catch) pr.catch(function () {}); } } catch (_) {}
  }
  async function playAt(i) {
    var s = S.songs[i]; if (!s) return;
    var tok = ++playTok;
    try { P.audio.pause(); } catch (_) {}
    logAdd('rr-played', { id: s.song_id, title: s.song_title || s.title || 'Song', artist: s.artist_name || s.display_name || '', at: Date.now(), dedupe: 1 }, 60);
    P.song = s; P.idx = i; P.counted = false; P.countTries = 0; P.msg = 'Loading…'; P.full = false; P.vis = 0; P.lastT = 0;
    var pre = PRE[String(s.song_id)];
    if (pre && pre.url && (pre.local || Date.now() - pre.at < 240000)) {
      // Ready: start right now, inside the tap
      delete PRE[String(s.song_id)];
      P.full = pre.full; P.audio.src = pre.url; P.msg = '';
      var pp = P.audio.play();
      paintPlayer(); mediaState();
      if (pp && pp.catch) pp.catch(function () { if (tok === playTok) { P.msg = 'Tap play to start.'; paintPlayer(); } });
      prepNext(i);
      return;
    }
    unlockAudio();
    paintPlayer(); mediaState();
    try {
      var lc = await clipLocal(s.song_id);
      if (lc) { if (tok !== playTok) return; P.audio.src = lc; P.msg = ''; await P.audio.play(); mediaState(); paintPlayer(); prepNext(i); return; }
      var ss = await SB.auth.getSession(); var token = ss.data.session && ss.data.session.access_token;
      if (!token) throw new Error('Sign in again to listen.');
      var res = await fetch(URL0 + '/functions/v1/song-preview?song=' + encodeURIComponent(s.song_id), { headers: { Authorization: 'Bearer ' + token, apikey: KEY0 } });
      var out = await res.json().catch(function () { return {}; });
      if (!res.ok || !out.url) throw new Error(out.error || 'Could not play this song.');
      if (tok !== playTok) return;
      P.full = !!out.full;
      var saved = out.full ? '' : await clipSave(String(s.song_id), out.url);
      if (tok !== playTok) return;
      P.audio.src = saved || out.url;
      P.msg = '';
      for (var k = 0; k < 4; k++) { try { await P.audio.play(); break; } catch (e) { if (tok !== playTok) return; if (k === 3) throw e; await new Promise(function (r) { setTimeout(r, 400); }); } }
      if ('mediaSession' in navigator) { try { navigator.mediaSession.metadata = new MediaMetadata({ title: s.song_title || 'Riseroom', artist: s.artist_name || 'Riseroom artist', album: 'Riseroom · Listen & Earn', artwork: P.art[s.song_id] ? [{ src: P.art[s.song_id], sizes: '512x512' }] : [] }); } catch (_) {} }
      mediaState();
      paintPlayer();
      prepNext(i);
    } catch (e) { if (tok === playTok) { P.msg = /not allowed|NotAllowed|interact|gesture/i.test(String(e && (e.name + e.message))) ? 'Tap play to start.' : safeMsg(e); paintPlayer(); } }
  }
  function prepNext(i) { var n = (S.songs || []).length; if (n > 1) { var nx = S.songs[(i + 1) % n]; if (nx) setTimeout(function () { prepSong(nx.song_id, true); }, 1500); } }
  async function countListen() {
    if (P.counted || !P.song) return;
    P.counted = true;
    var id = P.song.song_id, r = null;
    try { r = await rpc('dee_record_listen', { p_song_id: id }); }
    catch (_) {
      try { await new Promise(function (ok) { setTimeout(ok, 2500); }); r = await rpc('dee_record_listen', { p_song_id: id }); }
      catch (e2) { P.countTries = (P.countTries || 0) + 1; if (P.countTries < 3) P.counted = false; P.msg = P.countTries < 3 ? 'Could not check your earning right now. Keep listening and it will try again.' : 'Could not check your earning right now. Check your connection and play the song again.'; paintPlayer(); return; }
    }
    var why = r && r.reason;
    if (r && r.counted) { markEarned(id); PAIDC.today[String(id)] = 1; PAIDC.counts[String(id)] = Number(PAIDC.counts[String(id)] || 0) + 1; setCount(getCount() + 1); earnAlert(Number(r.amount_kobo) || 1000, (P.song && (P.song.song_title || P.song.title)) || '');
      logAdd('rr-earned-log', { id: id, title: (P.song && (P.song.song_title || P.song.title)) || 'Song', artist: (P.song && (P.song.artist_name || P.song.display_name)) || '', at: Date.now(), kobo: Number(r.amount_kobo) || 1000 }, 200); P.msg = r.amount_kobo ? 'You earned ' + naira(r.amount_kobo) + '!' : 'You earned for this listen!'; S.loadedAt = 0; setTimeout(function () { loadAll(true); }, 1800); try { navigator.vibrate && navigator.vibrate([30, 40, 60]); } catch (_) {} if (window.RRFeatures && window.RRFeatures.earned) window.RRFeatures.earned(); }
    else if (why === 'already_listened_today') { markEarned(id); P.msg = 'You already earned from this song today.'; }
    else if (why === 'own_song') P.msg = 'Listening to your own song isn\'t paid.';
    else if (why === 'daily_budget_reached') P.msg = 'Today\'s earning limit is reached. Try again tomorrow.';
    else if (why === 'feature_off' || why === 'payouts_off') P.msg = 'Earning isn\'t switched on yet.';
    else if (why === 'monthly_budget_reached') P.msg = 'This month\'s earning budget is used up.';
    else if (why === 'daily_song_limit') { setCount(DAY_MAX); P.msg = 'You\'ve reached today\'s limit of ' + DAY_MAX + ' songs.'; }
    else if (why === 'not_public') P.msg = 'This song isn\'t open for earning.';
    else if (why === 'song_limit_reached') { PAIDC.counts[String(id)] = PAIDC.limit; P.msg = 'You\'ve already been paid for this song ' + PAIDC.limit + ' times. Play a song marked +₦10 to keep earning.'; }
    else if (why === 'campaign_complete') P.msg = 'This song\'s earning campaign is complete. Play another song to keep earning.';
    else P.msg = 'This listen wasn\'t counted.';
    paintPlayer();
    var el = $('pmsg'); if (el && r && r.counted) { el.classList.add('earned'); requestAnimationFrame(confetti); }
  }
  P.audio.addEventListener('timeupdate', function () {
    if (P.audio.src === SILENT) return;
    if (!P.song) return;
    var t = P.audio.currentTime;
    // Earning counts only seconds listened with Riseroom open (rules: screen open). Music keeps playing in the background.
    var d = t - P.lastT; P.lastT = t;
    if (!document.hidden && d > 0 && d < 2) P.vis += d;
    if (!P.counted && P.vis >= earnNeed()) countListen();
    if (!P.full && t >= 60) {
      if (P.counted || document.hidden) { P.audio.pause(); if (document.hidden) nextSong(); else setTimeout(function () { if (P.song && P.audio.paused) nextSong(); }, 2200); }
    }
    tickEarn();
  });
  P.audio.addEventListener('ended', function () { if (P.audio.src === SILENT) return; if (!P.counted && P.vis >= earnNeed() - 2) countListen(); if (document.hidden) nextSong(); else setTimeout(nextSong, 1500); });
  P.audio.addEventListener('play', function () { if (P.audio.src === SILENT) return; if (/Could not play/.test(P.msg || '')) P.msg = ''; mediaState(); paintPlayer(); });
  P.audio.addEventListener('playing', function () { if (P.song && P.audio.src !== SILENT) delete RETRIED[String(P.song.song_id)]; });
  P.audio.addEventListener('pause', function () { if (P.audio.src === SILENT) return; mediaState(); paintPlayer(); });
  // Lock-screen and notification controls (the app's media notification)
  // Lock screen, notification and Control Centre (Android and iPhone): title, artist, cover, play/pause.
  var artSent = '', artData = {};
  function coverData(id) {
    if (artData[id]) return Promise.resolve(artData[id]);
    var src = P.art[id]; if (!src) return Promise.resolve('');
    return new Promise(function (res) {
      var img = new Image(); if (!/^blob:|^data:/.test(src)) img.crossOrigin = 'anonymous';
      img.onload = function () {
        try { var c = document.createElement('canvas'), n = 512; c.width = n; c.height = n; var g = c.getContext('2d'); var m = Math.min(img.naturalWidth, img.naturalHeight); g.drawImage(img, (img.naturalWidth - m) / 2, (img.naturalHeight - m) / 2, m, m, 0, 0, n, n); artData[id] = c.toDataURL('image/jpeg', 0.82); res(artData[id]); } catch (_) { res(''); }
      };
      img.onerror = function () { res(''); };
      img.src = src;
    });
  }
  function mediaState() {
    var s = P.song, on = !!(s && !P.audio.paused);
    var t = s ? (s.song_title || s.title || 'Riseroom') : '', ar = s ? (s.artist_name || s.display_name || 'Riseroom artist') : '';
    try { if (NATIVE && NATIVE.mediaState) NATIVE.mediaState(on, t, ar, !!s); } catch (_) {}
    if ('mediaSession' in navigator) {
      try {
        navigator.mediaSession.playbackState = s ? (on ? 'playing' : 'paused') : 'none';
        if (s && window.MediaMetadata) {
          var art = artData[s.song_id];
          navigator.mediaSession.metadata = new MediaMetadata({ title: t, artist: ar, album: 'Riseroom · Listen & Earn', artwork: art ? [{ src: art, sizes: '512x512', type: 'image/jpeg' }] : [{ src: '/assets/riseroom-logo.png', sizes: '512x512', type: 'image/png' }] });
        }
      } catch (_) {}
    }
    if (s && artSent !== String(s.song_id) && P.art[s.song_id]) {
      var id = s.song_id;
      coverData(id).then(function (d) {
        if (!d || !P.song || P.song.song_id !== id) return;
        artSent = String(id);
        try { if (NATIVE && NATIVE.mediaArt) NATIVE.mediaArt(d.split(',')[1]); } catch (_) {}
        mediaState();
      });
    }
    if (!s) artSent = '';
  }
  window.rrMediaAction = function (a) {
    if (a === 'play') { if (P.song) P.audio.play().catch(function () {}); else togglePlay(); }
    else if (a === 'pause') P.audio.pause();
    else if (a === 'next') nextSong();
    else if (a === 'prev') { if (P.audio.currentTime > 5) P.audio.currentTime = 0; else { var n = (S.songs || []).length; if (n) playAt((P.idx - 1 + n) % n); } }
    else if (a === 'stop') { stopSong(); mediaState(); paintPlayer(); }
  };
  if ('mediaSession' in navigator) {
    try {
      navigator.mediaSession.setActionHandler('play', function () { window.rrMediaAction('play'); });
      navigator.mediaSession.setActionHandler('pause', function () { window.rrMediaAction('pause'); });
      navigator.mediaSession.setActionHandler('nexttrack', function () { window.rrMediaAction('next'); });
      navigator.mediaSession.setActionHandler('previoustrack', function () { window.rrMediaAction('prev'); });
    } catch (_) {}
  }
  var RETRIED = {};
  P.audio.addEventListener('error', function () {
    var src = P.audio.src || '';
    if (!P.song || !src || src === SILENT || src.indexOf('data:audio') === 0) return;   // the silent unlock sound, not the song
    var id = String(P.song.song_id), tok = playTok;
    if (!RETRIED[id]) {   // a saved clip may be damaged or a link expired: drop it and fetch a fresh one, once
      RETRIED[id] = 1; delete PRE[id];
      (async function () { try { var c = await caches.open(CLIP_CACHE); await c.delete('/__clip/' + encodeURIComponent(id)); } catch (_) {} if (tok === playTok && P.song && String(P.song.song_id) === id) playAt(P.idx); })();
      return;
    }
    setTimeout(function () { if (tok === playTok && P.audio.paused && P.song && String(P.song.song_id) === id) { P.msg = 'Could not play this song. Tap play to try again.'; paintPlayer(); } }, 800);
  });
  // Music keeps playing in the background; the earning count waits until Riseroom is open again.
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { if (P.song && !P.audio.paused && !P.counted) P.msg = 'Playing in the background. Earning continues when you open Riseroom.'; }
    else if (S.user) { if (P.msg && /background/.test(P.msg)) P.msg = ''; S.loadedAt = 0; loadAll(true); paintPlayer(); }
  });

  // ================= Wallet actions =================
  // ---- Withdrawal PIN ----
  var PIN = { has: null };
  async function pinStatus() { if (PIN.has == null) { var r = await soft(SB.rpc('dee_withdraw_pin_status')); PIN.has = !!(r && r.has_pin); } return PIN.has; }
  // In-app number pad (no phone keyboard, so nothing jumps around)
  var BKSP = '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 5H9l-6 7 6 7h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1z"/><path d="M17 9l-5 6M12 9l5 6"/></svg>';
  function padHtml(title, sub) {
    var k = ''; ['1','2','3','4','5','6','7','8','9','','0','x'].forEach(function (d) {
      k += d === '' ? '<span></span>' : '<button type="button" class="pk press" data-k="' + d + '" aria-label="' + (d === 'x' ? 'Delete' : d) + '">' + (d === 'x' ? BKSP : d) + '</button>';
    });
    return '<div class="pinwrap"><b class="pintitle" id="padT">' + title + '</b><p class="muted small pinsub" id="padS">' + (sub || '') + '</p>' +
      '<div class="pindots" id="padD"><i></i><i></i><i></i><i></i></div><p class="msg bad pinmsg" id="padM" hidden></p><div class="pinkeys" id="padK">' + k + '</div></div>';
  }
  function padRun(done) {
    var v = '', busy = false, dots = $('padD');
    function draw() { [].forEach.call(dots.children, function (d, i) { d.classList.toggle('on', i < v.length); }); }
    var api = {
      reset: function (msg) { v = ''; busy = false; draw(); var m = $('padM'); if (msg) { m.hidden = false; m.textContent = msg; dots.classList.remove('shake'); void dots.offsetWidth; dots.classList.add('shake'); try { navigator.vibrate && navigator.vibrate(60); } catch (_) {} } else m.hidden = true; },
      busy: function (b) { busy = b; $('padK').classList.toggle('wait', b); },
      title: function (t, sub) { $('padT').textContent = t; if (sub != null) $('padS').textContent = sub; }
    };
    $('padK').onclick = function (e) {
      var b = e.target.closest('[data-k]'); if (!b || busy) return;
      var k = b.dataset.k; $('padM').hidden = true;
      if (k === 'x') v = v.slice(0, -1); else if (v.length < 4) v += k;
      draw();
      if (v.length === 4) { var got = v; setTimeout(function () { done(got, api); }, 120); }
    };
    return api;
  }
  function pinSheet(change, then) {
    var steps = change ? ['old', 'new', 'again'] : ['new', 'again'], st = 0, oldPin = null, first = null;
    var T = { old: ['Enter your current PIN', 'Your 4-digit TURBO Pay PIN'], new: [change ? 'Choose a new PIN' : 'Create your TURBO Pay PIN', 'You\'ll enter it every time you withdraw. Don\'t share it.'], again: ['Type it again', 'To make sure it\'s right'] };
    openSheet(padHtml(T[steps[0]][0], T[steps[0]][1]) + '<button class="btn ghost" data-close>Cancel</button>' +
      (change ? '<p class="muted small" style="margin:0;text-align:center">Forgot it? Message support to reset it.</p>' : ''));
    var pad = padRun(async function (v, api) {
      var cur = steps[st];
      if (cur === 'old') oldPin = v;
      if (cur === 'new') { if (/^(\d)\1{3}$/.test(v) || v === '1234' || v === '4321') return api.reset('Choose a PIN that is harder to guess.'); first = v; }
      if (cur === 'again') {
        if (v !== first) { st = steps.indexOf('new'); api.title(T.new[0], T.new[1]); return api.reset('The two PINs didn\'t match. Try again.'); }
        api.busy(true);
        var r = await SB.rpc('dee_withdraw_pin_set', { p_pin: v, p_old: oldPin });
        if (r.error || (r.data && r.data.ok === false)) {
          st = 0; api.title(T[steps[0]][0], T[steps[0]][1]); api.busy(false);
          return api.reset(safeMsg((r.data && r.data.message) || r.error));
        }
        PIN.has = true; toast(change ? 'PIN changed' : 'PIN saved');
        if (then) then(); else closeSheet();
        return;
      }
      st++; api.title(T[steps[st]][0], T[steps[st]][1]); api.reset();
    });
  }
  window.rrPinSheet = function () { pinStatus().then(function (h) { pinSheet(!!h); }); };
  // Ask for the TURBO Pay PIN on the in-app pad (used by airtime and other payments)
  window.rrPinAsk = async function (title, sub, onPin) {
    if (!(await pinStatus())) return pinSheet(false, function () { window.rrPinAsk(title, sub, onPin); });
    openSheet(padHtml(title, sub) + '<button class="btn ghost" data-close>Cancel</button>');
    padRun(function (pin, api) { onPin(pin, api); });
  };
  async function withdrawSheet() {
    if (!S.earn) await loadAll(true);
    var k0 = canWithdraw(), owed = Number(S.bal && S.bal.owed_kobo || 0);
    var max = Math.min(WD_MAX, Number(S.bal && S.bal.withdraw_max_kobo || WD_MAX)), k = Math.min(k0, max);
    var reason = '';
    if (S.earn && S.earn.withdrawals_on === false) reason = 'Withdrawals are paused right now. Check back soon.';
    else if (owed > 0) reason = 'You can withdraw once the ' + naira(owed) + ' in song fees is paid off.';
    else if (k0 < MIN_WD) reason = 'You can withdraw from ' + naira(MIN_WD) + '. ' + naira(MIN_WD - k0) + ' to go.';
    if (reason) return openSheet('<div class="between"><h2>Withdraw</h2><span class="badge" style="color:var(--gold2)">TURBO Pay</span></div><p class="msg info">' + reason + '</p>' + (k0 < MIN_WD ? '<div class="prog"><i style="width:' + Math.max(4, Math.min(100, Math.round(k0 / MIN_WD * 100))) + '%"></i></div>' : '') + '<button class="btn line" data-close>OK</button>');
    if (!S.acc) return bankSheet(true);
    if (!(await pinStatus())) return pinSheet(false, withdrawSheet);
    if (!wdToday() && (EARLY.left == null || Date.now() - EARLY.at > 60000)) { var ed = await soft(SB.rpc('dee_my_early_left')); if (ed && ed.left != null) { EARLY.left = Number(ed.left); EARLY.at = Date.now(); } }
    var early = !wdToday(), fee = (early ? Math.round(k * EARLY_PCT / 100) : 0) + FEE, used3 = early && EARLY.left === 0;
    openSheet('<div class="between"><h2>' + (early ? 'Withdraw early' : 'Withdraw') + '</h2><span class="badge" style="color:var(--gold2)">TURBO Pay</span></div>' +
      (used3 ? '<div class="wdearly"><b>You\'ve used your 3 early withdrawals this month</b><span>Withdraw free on ' + esc(wdDays()) + '. Your money stays safe in your wallet.</span></div>' : early ? '<div class="wdearly"><b>Break early · 50/50' + (EARLY.left != null ? ' · ' + EARLY.left + ' of 3 left this month' : '') + '</b><span>Today is not a free withdrawal day (free on ' + esc(wdDays()) + '). You can break early up to 3 times a month: you get half, half is the early fee, plus the ₦50 charge. You get ' + naira(k - fee) + '.</span></div>' : '<p class="muted" style="margin:0">' + naira(k) + ' · free day: only the ₦50 charge</p>') +
      '<input class="amtinput" id="wAmt" type="number" inputmode="numeric" min="' + MIN_WD / 100 + '" max="' + k / 100 + '" step="1" value="' + k / 100 + '" aria-label="Amount in naira" readonly>' +
      '<div class="cardrow" style="padding:12px"><span class="qi" style="width:40px;height:40px;border-radius:12px">' + IC.bank + '</span><span class="grow"><b class="ellip">' + esc(S.acc.account_name) + '</b><span class="muted small">' + esc(S.acc.bank_name) + ' · •••• ' + esc(String(S.acc.account_number).slice(-4)) + '</span></span><button class="btn ghost" style="width:auto;min-height:40px" id="wChg">Change</button></div>' +
      '<div><div class="kv"><span class="muted">Amount</span><b id="wA">' + naira(k) + '</b></div><div class="kv"><span class="muted">' + (early ? 'Early fee (' + EARLY_PCT + '%) + ₦50 charge' : 'Withdrawal charge') + '</span><b>' + (fee > 0 ? '−' + naira(fee) : 'Free') + '</b></div><div class="kv big"><span>You receive</span><span id="wR" class="ok">' + naira(Math.max(k - fee, 0)) + '</span></div></div>' +
      '<p class="muted small" style="margin:0"><b style="color:var(--gold2)">TURBO Pay</b> sends it to your bank instantly. If a check is needed, it arrives within 24 hours.</p><p class="msg bad" id="wMsg" hidden></p>' +
      '<button class="btn gold press" id="wGo"' + (used3 ? ' disabled' : '') + '>' + (early ? 'Break early · get ' + naira(k - fee) : 'Continue · get ' + naira(k - fee)) + '</button><button class="btn ghost" data-close>Cancel</button>');
    var inp = $('wAmt'), want = function () { return Math.floor(Number(inp.value) * 100); };
    inp.oninput = function () { var v = want(); $('wA').textContent = naira(v > 0 ? v : 0); $('wR').textContent = naira(Math.max(v - fee, 0)); };
    $('wChg').onclick = function () { bankSheet(true); };
    $('wGo').onclick = async function () {
      var v = want(), m = $('wMsg'), b = $('wGo');
      if (!(v >= MIN_WD && v <= k)) { m.hidden = false; m.textContent = 'Enter an amount from ' + naira(MIN_WD) + ' up to ' + naira(k) + '.'; return; }
      var acc = S.acc, back = withdrawSheet;
      openSheet(padHtml('Enter your TURBO Pay PIN', 'To send ' + naira(v - fee) + ' to ' + (acc.bank_name || 'your bank') + ' •••• ' + String(acc.account_number || '').slice(-4)) +
        '<button class="btn ghost" id="wBack">Back</button>');
      $('wBack').onclick = function () { back(); };
      padRun(async function (pin, api) {
        api.busy(true); api.title('Sending…', 'TURBO Pay is sending your withdrawal');
        var r = await SB.rpc('dee_request_withdrawal_pin', { p_bank_name: acc.bank_name, p_account_name: acc.account_name, p_account_number: acc.account_number, p_amount_kobo: v, p_pin: pin });
        if (r.error || (r.data && r.data.success === false)) {
          api.busy(false); api.title('Enter your TURBO Pay PIN', 'To send ' + naira(v - fee) + ' to ' + (acc.bank_name || 'your bank') + ' •••• ' + String(acc.account_number || '').slice(-4));
          return api.reset(safeMsg((r.data && r.data.message) || r.error));
        }
        done(r);
      });
      return;
    };
    function done(r) {
      openSheet('<div class="done"><span class="ck">' + IC.tick + '</span><h2>Request sent</h2><p class="muted" style="margin:0;line-height:1.5">' + esc((r.data && r.data.message && safeMsg(r.data.message)) || naira(Math.max(Number((r.data && r.data.amount_kobo) || k) - 5000, 0)) + ' to your ' + S.acc.bank_name + ' account now. Most arrive within minutes.') + '</p><button class="btn gold" data-close>Done</button></div>');
      walletTab = 'withdrawals'; S.loadedAt = 0; loadAll(true);
    }
  }

  var BANKS = null;
  var FALLBACK_BANKS = ['Access Bank', 'Citibank', 'Ecobank', 'Fidelity Bank', 'First Bank of Nigeria', 'First City Monument Bank (FCMB)', 'Globus Bank', 'Guaranty Trust Bank (GTBank)', 'Heritage Bank', 'Jaiz Bank', 'Keystone Bank', 'Kuda Bank', 'Moniepoint MFB', 'OPay', 'PalmPay', 'Parallex Bank', 'Polaris Bank', 'Providus Bank', 'Stanbic IBTC Bank', 'Standard Chartered Bank', 'Sterling Bank', 'SunTrust Bank', 'Titan Trust Bank', 'Union Bank', 'United Bank for Africa (UBA)', 'Unity Bank', 'VFD Microfinance Bank', 'Wema Bank (ALAT)', 'Zenith Bank'];
  async function payout(body) {
    try { var r = await SB.functions.invoke('dee-payout', { body: body }); if (r.error) return { ok: false, error: r.error.message }; return r.data; } catch (e) { return { ok: false, error: e.message }; }
  }
  async function bankSheet(thenWithdraw) {
    openSheet('<h2>' + (S.acc ? 'Change bank account' : 'Add bank account') + '</h2><p class="muted" style="margin:0">Withdrawals go to this account.</p>' +
      '<input class="input" id="bSearch" type="search" placeholder="Search your bank, e.g. OPay" autocomplete="off"><div class="banklist" id="bList"><p class="empty">Loading banks…</p></div>' +
      '<div class="field"><label for="bNum">Account number</label><input class="input" id="bNum" inputmode="numeric" maxlength="10" placeholder="10-digit account number" value="' + esc(S.acc ? S.acc.account_number : '') + '"></div>' +
      '<div id="bName"></div><p class="msg bad" id="bMsg" hidden></p><button class="btn gold press" id="bSave">Save account</button><button class="btn ghost" data-close>Cancel</button>');
    if (!BANKS) { var r = await payout({ action: 'banks' }); BANKS = r && r.ok && Array.isArray(r.banks) ? r.banks : []; }
    var list = BANKS.length ? BANKS : FALLBACK_BANKS.map(function (n) { return { code: '', name: n }; });
    var chosen = S.acc ? list.find(function (b) { return (S.acc.bank_code && b.code === S.acc.bank_code) || b.name.toLowerCase() === String(S.acc.bank_name).toLowerCase(); }) : null;
    var resolved = S.acc && S.acc.verified ? S.acc.account_name : '', seq = 0;
    var drawList = function () {
      var q = ($('bSearch').value || '').trim().toLowerCase();
      var hits = list.filter(function (b) { return !q || b.name.toLowerCase().indexOf(q) >= 0; }).slice(0, 80);
      $('bList').innerHTML = hits.length ? hits.map(function (b) { return '<button type="button" data-bank="' + esc(b.name) + '" aria-pressed="' + (chosen === b) + '">' + esc(b.name) + '</button>'; }).join('') : '<p class="empty">No bank matches that search.</p>';
    };
    var nameBox = function (v) { $('bName').innerHTML = resolved ? '<p class="msg good">' + esc(resolved) + '</p>' : '<div class="field"><label for="bAccName">Account name (as on the bank account)</label><input class="input" id="bAccName" maxlength="120" value="' + esc(v || '') + '"></div>'; };
    var resolve = async function () {
      var n = ($('bNum').value || '').replace(/\D/g, ''); if (!chosen || n.length !== 10) return;
      var my = ++seq; $('bName').innerHTML = '<p class="muted">Checking account…</p>';
      var r = await payout({ action: 'resolve', bank_code: chosen.code || '', bank_name: chosen.name, account_number: n });
      if (my !== seq) return;
      if (r && r.ok && r.account_name) { resolved = r.account_name; nameBox(); } else { resolved = ''; nameBox(S.acc && S.acc.account_name); }
    };
    drawList(); nameBox(S.acc && S.acc.account_name);
    $('bSearch').oninput = drawList;
    $('bList').onclick = function (e) { var b = e.target.closest('[data-bank]'); if (!b) return; chosen = list.find(function (x) { return x.name === b.dataset.bank; }); resolved = ''; drawList(); resolve(); };
    $('bNum').oninput = function (e) { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 10); resolved = ''; if (e.target.value.length === 10) resolve(); };
    $('bSave').onclick = async function () {
      var m = $('bMsg'), n = ($('bNum').value || '').replace(/\D/g, ''), name = resolved || (($('bAccName') && $('bAccName').value.trim()) || '');
      var fail = function (t) { m.hidden = false; m.textContent = t; };
      if (!chosen) return fail('Choose your bank.');
      if (n.length !== 10) return fail('Enter your 10-digit account number.');
      if (name.length < 3) return fail('Add the account name.');
      var b = $('bSave'); b.disabled = true; b.innerHTML = '<span class="spin"></span>Saving…';
      var r = await SB.rpc('dee_save_payout_account', { p_bank_name: chosen.name, p_bank_code: chosen.code || null, p_account_name: name, p_account_number: n, p_verified: !!resolved });
      if (r.error) { b.disabled = false; b.textContent = 'Save account'; return fail(safeMsg(r.error)); }
      S.acc = r.data; toast('Bank account saved'); paint(true);
      if (thenWithdraw && canWithdraw() >= MIN_WD) withdrawSheet(); else closeSheet();
    };
  }

  // ================= Add money (Google Play, TURBO Pay wallet) =================
  var PACKS = { turbo_500: 500, turbo_1000: 1000, turbo_2000: 2000, turbo_5000: 5000 };
  var billBusy = false, billProducts = null;
  function addMoneySheet() {
    var badge = '<div class="row" style="padding:12px 14px;border-radius:14px;background:rgba(226,192,107,.1);border:1px solid rgba(226,192,107,.35)">' + IC.shield + '<span class="small"><b style="color:var(--gold2)">TURBO Pay</b> · processed securely by Flutterwave</span></div>';
    if (!BILL) { return webAddMoney(badge); }
    openSheet('<h2>Add money to TURBO Pay</h2>' + badge + '<div id="packs"><p class="empty">Loading prices…</p></div><p class="msg info" id="pMsg" hidden></p>' +
      '<p class="muted small" style="margin:0">Added money pays for super likes, promotions, gift cards and services. It can\'t be withdrawn or used for airtime.</p><button class="btn ghost" data-close>Close</button>');
    try { BILL.products(); } catch (_) { packMsg('Google Play isn\'t available right now.'); }
  }
  // Website: add money with TURBO Pay (bank transfer or card), the same flow as before.
  function webAddMoney(badge, preset, isDebt) {
    if (!badge) badge = '<div class="row" style="padding:12px 14px;border-radius:14px;background:rgba(226,192,107,.1);border:1px solid rgba(226,192,107,.35)">' + IC.shield + '<span class="small"><b style="color:var(--gold2)">TURBO Pay</b> · processed securely by Flutterwave</span></div>';
    var amt = preset ? Math.ceil(preset) : 1000, MIN = Number(S.bal && S.bal.deposit_min_kobo || 50000) / 100, MAX = Number(S.bal && S.bal.deposit_max_kobo || 10000000) / 100;
    var quick = [500, 1000, 2000, 5000].filter(function (v) { return v >= MIN && v <= MAX; });
    if (preset && quick.indexOf(amt) < 0) quick.unshift(amt);
    openSheet('<h2>' + (isDebt ? 'Clear your balance' : 'Add money') + '</h2>' + (isDebt ? '<p class="msg info" style="margin:0">You owe ' + naira(debtKobo()) + ' in song fees. This payment clears it first; anything extra stays in your wallet.</p>' : '') + badge + '<div class="pills" style="flex-wrap:wrap">' + quick.map(function (v) { return '<button type="button" class="pill" data-amt="' + v + '" aria-pressed="' + (v === amt) + '">₦' + v.toLocaleString('en-NG') + '</button>'; }).join('') + '</div>' +
      '<input class="amtinput" id="wa" type="number" inputmode="numeric" min="' + MIN + '" max="' + MAX + '" value="' + amt + '" aria-label="Amount in naira">' +
      '<div><div class="kv"><span class="muted">Added to your wallet</span><b id="waW">₦' + amt.toLocaleString('en-NG') + '</b></div><div class="kv"><span class="muted">Checkout fee</span><b>₦50</b></div><div class="kv big"><span>You pay</span><span id="waT" style="color:var(--gold)">₦' + (amt + 50).toLocaleString('en-NG') + '</span></div></div>' +
      '<p class="msg bad" id="waMsg" hidden></p><button class="btn gold press" id="waGo">Pay with TURBO Pay</button>' +
      '<p class="muted small" style="margin:0">Added money pays for super likes, promotions, gift cards and services. It can\'t be withdrawn or used for airtime.</p><button class="btn ghost" data-close>Close</button>');
    var inp = $('wa');
    var sync = function () { amt = Math.floor(Number(inp.value) || 0); $('waW').textContent = '₦' + amt.toLocaleString('en-NG'); $('waT').textContent = '₦' + (amt + 50).toLocaleString('en-NG'); document.querySelectorAll('[data-amt]').forEach(function (b) { b.setAttribute('aria-pressed', String(Number(b.dataset.amt) === amt)); }); };
    inp.oninput = sync;
    document.querySelectorAll('[data-amt]').forEach(function (b) { b.onclick = function () { inp.value = b.dataset.amt; sync(); }; });
    $('waGo').onclick = async function () {
      var m = $('waMsg'), b = $('waGo');
      if (!(amt >= MIN)) { m.hidden = false; m.textContent = 'The smallest amount is ₦' + MIN.toLocaleString('en-NG') + '.'; return; }
      if (amt > MAX) { m.hidden = false; m.textContent = 'The most you can add at once is ₦' + MAX.toLocaleString('en-NG') + '.'; return; }
      b.disabled = true; b.innerHTML = '<span class="spin"></span>Getting your payment ready…';
      try {
        var dep = await rpc('dee_deposit_create', { p_amount_kobo: amt * 100 });
        if (!window.RRPay) throw new Error('Payments are loading. Try again in a moment.');
        await window.RRPay({ service: 'Riseroom wallet top-up', service_name: 'Riseroom wallet top-up', service_slug: 'wallet-top-up', package: 'Add ₦' + amt.toLocaleString('en-NG'), package_name: 'Add ₦' + amt.toLocaleString('en-NG'),
          custom_amount: amt, package_amount: amt, service_fee: 50, total_amount: amt + 50, email: String(dep.email || S.user.email || '').toLowerCase(),
          details: 'Riseroom wallet top-up\nDeposit ID: ' + dep.id + '\nAmount: ₦' + amt.toLocaleString('en-NG') }, 'Add ₦' + amt.toLocaleString('en-NG') + ' to your wallet',
          function (ref) { return rpc('dee_deposit_attach', { p_id: dep.id, p_reference: ref }); });
      } catch (e) { b.disabled = false; b.textContent = 'Pay with TURBO Pay'; m.hidden = false; m.textContent = safeMsg(e) + ' You have not been charged.'; }
    };
  }
  function packMsg(t) { var m = $('pMsg'); if (m) { m.hidden = !t; m.textContent = t || ''; } }
  function paintPacks() {
    var box = $('packs'); if (!box) return;
    var list = (billProducts || []).slice().sort(function (a, b) { return (PACKS[a.id] || 0) - (PACKS[b.id] || 0); });
    if (!list.length) { box.innerHTML = '<p class="msg info">Top-up packs aren\'t available yet. Try again later.</p>'; return; }
    box.innerHTML = '<div class="packs">' + list.map(function (p) { return '<button class="pack press" data-pack="' + esc(p.id) + '"><b>₦' + (PACKS[p.id] || 0).toLocaleString('en-NG') + '</b><span>' + esc(p.price) + '</span></button>'; }).join('') + '</div>';
    box.onclick = function (e) {
      var b = e.target.closest('[data-pack]'); if (!b || billBusy) return;
      billBusy = true; packMsg('Opening Google Play…');
      try { BILL.buy(b.dataset.pack, S.user.id); } catch (_) { billBusy = false; packMsg('Google Play couldn\'t open. Try again.'); }
    };
  }
  var inFlight = {};
  async function confirmPurchase(p) {
    if (!p || !p.token || inFlight[p.token]) return;
    inFlight[p.token] = 1;
    var productId = (p.products || [])[0];
    try {
      var ss = await SB.auth.getSession(); var s = ss.data.session; if (!s) return;
      var res = await fetch(URL0 + '/functions/v1/play-verify-purchase', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: KEY0, Authorization: 'Bearer ' + s.access_token }, body: JSON.stringify({ token: p.token, productId: productId, orderId: p.orderId || '' }) });
      var d = await res.json().catch(function () { return {}; });
      if (res.status === 202 || d.pending) { packMsg(d.error || 'Your payment is still being processed.'); return; }
      if (!res.ok || !d.ok) { packMsg((d.error || 'We couldn\'t add the money yet.') + ' We\'ll try again when you reopen the app.'); return; }
      BILL.finish(p.token);
      if (!d.already) toast('₦' + (PACKS[productId] || '').toLocaleString('en-NG') + ' added to your TURBO Pay wallet');
      closeSheet(); S.loadedAt = 0; loadAll(true);
    } catch (_) { packMsg('No connection. We\'ll add the money when you\'re back online.'); }
    finally { delete inFlight[p.token]; billBusy = false; }
  }
  window.rrBillingEvent = function (type, data) {
    if (type === 'products') { billProducts = Array.isArray(data) ? data : []; paintPacks(); }
    else if (type === 'purchase') { packMsg('Confirming your payment…'); confirmPurchase(data); }
    else if (type === 'pending') { billBusy = false; packMsg('Your payment is being processed. The money is added once Google confirms it.'); }
    else if (type === 'cancelled') { billBusy = false; packMsg(''); }
    else if (type === 'error') { billBusy = false; packMsg((data && data.message) || 'Something went wrong.'); }
  };

  // ================= Tasks =================
  function taskSheet(id) {
    var t = (S.tasks || []).find(function (x) { return String(x.id) === String(id); }); if (!t) return;
    var st = taskState(t), canSend = st.k === 'open' || st.k === 'rejected';
    var links = (Array.isArray(t.links) ? t.links : []).filter(function (l) { return l && /^https:\/\//.test(String(l.url || '')); });
    var share = /share/i.test(String(t.title || ''));
    openSheet('<h2>' + esc(t.title || 'Task') + '</h2>' + (Number(t.reward_kobo) > 0 ? '<span class="tag pay">Reward ' + naira(t.reward_kobo) + '</span>' : '') +
      '<p class="muted" style="margin:0;line-height:1.55;white-space:pre-line">' + esc(t.description || t.body || '') + '</p>' +
      links.map(function (l, i) { return share ? '<button class="btn line press" data-share-link="' + i + '">Share link</button>' : '<a class="btn line" href="' + esc(l.url) + '" target="_blank" rel="noopener">' + esc(l.label || 'Open link') + '</a>'; }).join('') +
      '<p class="msg info" style="margin:0">' + st.label + '</p>' +
      (canSend ? '<label class="btn dark press" for="proof" style="cursor:pointer">' + IC.upload + 'Choose screenshot</label><input id="proof" type="file" accept="image/*" hidden><p class="muted small" id="proofName" style="margin:0"></p><p class="msg bad" id="tMsg" hidden></p><button class="btn gold press" id="tGo" disabled>Send proof</button>' : '') +
      '<button class="btn ghost" data-close>Close</button>');
    $('sheetBody').querySelectorAll('[data-share-link]').forEach(function (b) {
      b.onclick = function () {
        var l = links[Number(b.dataset.shareLink)];
        var text = 'Join Riseroom: discover new Nigerian music and earn by listening. Sign up here:\n' + l.url + '\n\nShared for a reward from Riseroom';
        if (NATIVE && NATIVE.share) NATIVE.share('Riseroom', text, ''); else if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { toast('Copied'); });
      };
    });
    if (!canSend) return;
    var file = null;
    $('proof').onchange = function (e) { file = e.target.files && e.target.files[0]; $('proofName').textContent = file ? file.name : ''; $('tGo').disabled = !file; };
    $('tGo').onclick = async function () {
      var b = $('tGo'), m = $('tMsg'); var fail = function (x) { m.hidden = false; m.textContent = x; b.disabled = false; b.textContent = 'Send proof'; };
      if (!file) return; if (file.size > 8 * 1024 * 1024) return fail('That screenshot is over 8 MB. Use a smaller one.');
      b.disabled = true; b.innerHTML = '<span class="spin"></span>Sending…'; m.hidden = true;
      try {
        var lim = await soft(SB.rpc('dee_my_limits'));
        if (lim && Number(lim.tasks_max_kobo) > 0 && Number(lim.tasks_earned_kobo) >= Number(lim.tasks_max_kobo)) throw new Error('You\'ve reached today\'s ₦' + Math.round(Number(lim.tasks_max_kobo) / 100) + ' task limit. New tasks open tomorrow.');
        var buf = await file.arrayBuffer();
        var hex = Array.prototype.map.call(new Uint8Array(await crypto.subtle.digest('SHA-256', buf)), function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
        var seen = await soft(SB.rpc('dee_task_proof_seen', { p_hash: hex }));
        if (seen === true) throw new Error('This screenshot was already sent before. Send a new screenshot of your own.');
        var ext = ((file.name.split('.').pop() || 'jpg').toLowerCase()).replace(/[^a-z0-9]/g, '') || 'jpg';
        var path = S.user.id + '/' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '.' + ext;
        var up = await SB.storage.from('task-proofs').upload(path, file, { upsert: false, contentType: file.type });
        if (up.error) throw up.error;
        var r = await SB.rpc('dee_task_submit_proof', { p_task: t.id, p_proof_path: path });
        if (r.error) throw r.error;
        soft(SB.rpc('dee_task_record_proof_hash', { p_proof_path: path, p_hash: hex }));
        openSheet('<div class="done"><span class="ck">' + IC.tick + '</span><h2>Proof sent</h2><p class="muted" style="margin:0">Your reward shows as pending until we confirm it.</p><button class="btn gold" data-close>Done</button></div>');
        S.loadedAt = 0; loadAll(true);
      } catch (e) { fail(safeMsg(e)); }
    };
  }

  function shareApp() {
    var a = S.account || {};
    var text = 'Join me on Riseroom: discover new music and earn by listening. Use my code ' + refShow(a.referral_code) + ' when you sign up.';
    if (NATIVE && NATIVE.share) NATIVE.share('Riseroom', text, 'https://riseroom.com.ng/artist-portal.html?join=1');
    else if (navigator.share) navigator.share({ title: 'Riseroom', text: text, url: 'https://riseroom.com.ng' }).catch(function () {});
  }

  // ================= Live alerts, like a social app =================
  var liveCh = null, lastNoteId = null;
  function liveAlerts() {
    if (!S.user) return;
    lastNoteId = S.notes && S.notes[0] ? S.notes[0].id : lastNoteId;
    try {
      if (liveCh) SB.removeChannel(liveCh);
      liveCh = SB.channel('rr-notes-' + S.user.id)
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'dee_artist_notifications', filter: 'auth_user_id=eq.' + S.user.id }, function (p) { gotNote(p && p.new); })
        .subscribe();
    } catch (_) {}
  }
  function gotNote(n) {
    if (!n || (lastNoteId && n.id === lastNoteId)) return;
    lastNoteId = n.id;
    n = brandNote(n); S.notes = [n].concat((S.notes || []).filter(function (x) { return x.id !== n.id; }));
    S.unread = (S.unread || 0) + 1;
    saveCache();
    if (document.hidden) { try { if (NATIVE && NATIVE.notify) NATIVE.notify(n.title || 'Riseroom', n.message || '', 'https://riseroom.com.ng/app/index.html?tab=alerts'); } catch (_) {} }
    else banner(n.title || 'Riseroom', n.message || '');
    if (S.route !== 'earn') paint(true);
    S.loadedAt = 0; loadAll(true);
  }
  // Fallback when live updates aren't switched on for the table: check every 45 seconds.
  setInterval(async function () {
    if (!S.user) return;
    var r = await soft(SB.from('dee_artist_notifications').select('id,title,message,read_at,created_at').eq('auth_user_id', S.user.id).order('created_at', { ascending: false }).limit(1));
    var n = r && r[0];
    if (n && lastNoteId && n.id !== lastNoteId && !n.read_at) gotNote(n);
    else if (n && !lastNoteId) lastNoteId = n.id;
  }, 45000);
  // Earned money: instant alert. A banner in the app, and a phone notification when Riseroom is in the background.
  function earnAlert(kobo, title) {
    var head = 'You earned ' + naira(kobo || 1000) + '!', body = (title ? '“' + title + '” · ' : '') + 'Listen & Earn. It\'s in your wallet.';
    if (!document.hidden) { banner(head, body, 'earn'); return; }
    try {
      if (NATIVE && NATIVE.notify) NATIVE.notify(head, body, 'https://riseroom.com.ng/app/index.html?tab=wallet');
      else if (window.Notification && Notification.permission === 'granted') {
        if (navigator.serviceWorker && navigator.serviceWorker.ready) navigator.serviceWorker.ready.then(function (r) { r.showNotification(head, { body: body, icon: '/assets/riseroom-logo.png', tag: 'rr-earn' }); }).catch(function () { new Notification(head, { body: body }); });
        else new Notification(head, { body: body });
      }
    } catch (_) {}
  }
  function banner(title, body, kind) {
    title = brandText(title); body = brandText(body);
    var b = document.createElement('button');
    b.className = 'banner' + (kind === 'earn' ? ' earn' : '');
    b.innerHTML = '<span class="bi">' + (kind === 'earn' ? IC.wallet : IC.bell) + '</span><span class="grow"><b class="ellip">' + esc(title) + '</b><span class="small ellip">' + esc(body) + '</span></span>';
    b.onclick = function () { b.remove(); if (kind === 'earn') return go('wallet'); markRead(); go('alerts'); };
    document.body.appendChild(b);
    try { navigator.vibrate && navigator.vibrate(25); } catch (_) {}
    setTimeout(function () { b.classList.add('out'); setTimeout(function () { b.remove(); }, 400); }, 5000);
  }

  // ================= Pull down to refresh =================
  // Only from the very top, only a clear downward pull, and the page keeps its content while it refreshes.
  (function () {
    var y0 = null, x0 = 0, pull = 0, active = false, ind = null, refreshing = false;
    function drop() { if (ind) { var el = ind; ind = null; el.style.opacity = 0; setTimeout(function () { el.remove(); }, 250); } active = false; pull = 0; }
    window.addEventListener('touchstart', function (e) {
      y0 = null;
      if (refreshing || window.scrollY > 0 || !S.user || !$('sheet').hidden || document.querySelector('.tp-wrap')) return;
      y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; pull = 0; active = false;
    }, { passive: true });
    window.addEventListener('touchmove', function (e) {
      if (y0 == null) return;
      var dy = e.touches[0].clientY - y0, dx = Math.abs(e.touches[0].clientX - x0);
      if (window.scrollY > 0 || dy < 0 || (!active && dx > dy)) { y0 = null; drop(); return; }
      if (!active && dy > 28) active = true;
      if (!active) return;
      pull = Math.min(140, (dy - 28) * 0.55);
      if (pull > 18 && !ind) { ind = document.createElement('div'); ind.className = 'ptr'; ind.innerHTML = '<span class="spin"></span>'; document.body.appendChild(ind); }
      if (ind) { ind.style.opacity = Math.min(1, pull / 70); ind.style.transform = 'translate(-50%,' + Math.round(pull * 0.6) + 'px) rotate(' + Math.round(pull * 4) + 'deg)'; ind.classList.toggle('ready', pull >= 70); }
    }, { passive: true });
    window.addEventListener('touchcancel', function () { y0 = null; drop(); });
    window.addEventListener('touchend', async function () {
      if (y0 == null) { drop(); return; }
      y0 = null;
      if (!(active && pull >= 70 && S.user)) { drop(); return; }
      refreshing = true; if (ind) ind.classList.add('go');
      try {
        S.loadedAt = 0; await loadAll(true);
        if (S.route === 'earn' || S.route === 'discover') loadSongs(true);
        if (window.RRFeatures && window.RRFeatures.refresh) window.RRFeatures.refresh(S.route);
        try { navigator.vibrate && navigator.vibrate(12); } catch (_) {}
      } catch (_) {}
      refreshing = false; drop();
    });
  })();

  // ================= Push notifications =================
  window.rrNativeEvent = async function (type, data) {
    if (type !== 'pushToken' || !data || !data.token || !S.user) return;
    try {
      var up = await SB.from('dee_push_tokens').upsert({ token: data.token, user_id: S.user.id, platform: 'android_app', updated_at: new Date().toISOString() }, { onConflict: 'token' });
      if (!up.error) await SB.from('dee_push_tokens').delete().eq('user_id', S.user.id).neq('token', data.token);
    } catch (_) {}
  };
  function pushSetup() {
    if (!NATIVE || !NATIVE.enableNotifications) return;
    var asked = false; try { asked = localStorage.getItem('rr-app-notify-asked') === '1'; } catch (_) {}
    var allowed = false; try { allowed = NATIVE.notificationsAllowed(); } catch (_) {}
    if (allowed || !asked) setTimeout(function () { try { localStorage.setItem('rr-app-notify-asked', '1'); NATIVE.enableNotifications(); } catch (_) {} }, allowed ? 0 : 2500);
  }

  // Keep numbers fresh
  setInterval(function () { if (S.user && !document.hidden) { soft(SB.rpc('dee_artist_touch_activity')); loadAll(true); } }, 5 * 60 * 1000);

  // Album tile opens the album's own release page
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-album]'); if (!b) return;
    e.preventDefault(); P.albumKey = b.dataset.album; go('album');
  });
  function albumGroup(key) {
    if (P.groups[key]) return P.groups[key];
    var g = groupAlbums(S.songs || []).filter(function (x) { return x.tracks && x.key === key; })[0];
    if (g) P.groups[key] = g; return g || null;
  }
  VIEWS.album = function () {
    var g = albumGroup(P.albumKey || '');
    if (!g) {
      if (S.songs == null || P.loading) { loadSongs(); return head('Album', true) + '<div class="rel"><div class="skel" style="height:220px;border-radius:22px"></div><div class="skel" style="height:56px;border-radius:14px"></div><div class="skel" style="height:56px;border-radius:14px"></div></div>'; }
      return head('Album', true) + '<div class="tempty"><b>This album isn\'t in Listen &amp; Earn right now</b><span>Its songs may have finished their campaign.</span><button class="btn gold press" data-go="earn" style="margin-top:8px">Find more songs</button></div>';
    }
    var lead = g.tracks[0], cur = P.song, done = g.tracks.filter(function (x) { return wasEarned(x.song_id); }).length;
    loadArts(g.tracks.map(function (x) { return x.song_id; }));
    return head('Album', true) +
      '<section class="alhero"><span class="alcover" style="' + songArt(lead) + '"></span><div class="alinfo"><span class="lbl">Album</span><h1>' + esc(g.album) + '</h1>' +
        '<span class="muted">' + esc(g.artist || 'Riseroom artist') + ' · ' + g.tracks.length + ' songs</span>' +
        '<div class="alstats"><span><b>' + done + '/' + g.tracks.length + '</b> earned today</span><span><b>+₦10</b> per song</span></div></div>' +
        '<button class="btn gold press alplay" data-song="' + esc(lead.song_id) + '">' + IC.play + ' Play the album</button>' +
        '<button class="btn dark press" data-alshare="' + esc(g.key) + '">' + IC.share + ' Share album</button></section>' +
      '<section class="card" style="gap:8px"><h2>Songs</h2>' + g.tracks.map(function (x, i) {
        var ok = wasEarned(x.song_id), on = cur && cur.song_id === x.song_id;
        return '<button class="cardrow press altrack' + (on ? ' on' : '') + '" data-song="' + esc(x.song_id) + '"><span class="alnum">' + (on && !P.audio.paused ? '<span class="eqb"><i></i><i></i><i></i></span>' : (i + 1)) + '</span><span class="art" style="' + songArt(x) + '"></span><span class="grow"><b class="ellip">' + esc(x.song_title || x.title || 'Song') + '</b><span class="muted small">' + (ok ? 'Earned today' : 'Listen 60s · +₦10') + '</span></span>' + (ok ? '<span class="tag live">✓</span>' : IC.chev) + '</button>';
      }).join('') + '</section>';
  };
  AFTER.album = function () {
    var b = document.querySelector('[data-alshare]'); if (!b) return;
    b.onclick = function () {
      var g = albumGroup(b.dataset.alshare); if (!g) return;
      var url = location.origin + '/app/#album/' + encodeURIComponent(g.key), text = 'Listen to "' + g.album + '" by ' + (g.artist || 'a Riseroom artist') + ' on Riseroom';
      if (navigator.share) navigator.share({ title: g.album, text: text, url: url }).catch(function () {});
      else { try { navigator.clipboard.writeText(text + ' ' + url); toast('Link copied'); } catch (_) {} }
    };
  };
  window.RRApp = { hideWrap: hideWrap, artUrl: artUrl, syncHash: syncHash, TX: TX, txSheet: txSheet, txAmount: txAmount,
    SB: SB, S: S, IC: IC, LOGO: LOGO, TMARK: TMARK, NATIVE: NATIVE,
    $: $, esc: esc, naira: naira, amtHtml: amtHtml, safeMsg: safeMsg, when: when, initials: initials, artFor: artFor, short: short,
    toast: toast, openSheet: openSheet, closeSheet: closeSheet, go: go, paint: paint, head: head, skel: skel, step: step,
    rpc: rpc, soft: soft, loadAll: loadAll, saveCache: saveCache, ready: ready, balance: balance, statusOf: statusOf,
    view: function (name, fn, after) { VIEWS[name] = fn; if (after) AFTER[name] = after; },
    player: { prep: prepSong, block: songBlock, paint: paintPlayer, pick: function (id) { if (!S.songs) return; pickSong(id); }, toggle: togglePlay, current: function () { return P.song; }, playing: function () { return !!(P.song && !P.audio.paused); },
      songs: function () { return S.songs; }, load: loadSongs, art: function (id) { return artUrl(id); }, loadArts: loadArts, earned: wasEarned },
    state: function () { return S; }
  };
  // Wait until every Riseroom script has loaded, so a reload can open any screen.
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
