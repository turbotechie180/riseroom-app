/* Riseroom Android app: the new app screens from the design preview.
   Home, Wallet and My music are drawn here, from the same database as the website.
   Everything else (Listen & Earn, Submit, Community, settings, payments) opens the
   existing screens, styled to match. Money actions (withdraw, add money) use the
   existing, tested wallet code, so all rules stay the same.
   Does nothing in a normal browser. */
(function () {
  'use strict';
  if (!window.RiseroomNative) return;

  var $ = function (id) { return document.getElementById(id); };
  var ctx = function () { return window.DeePortalCtx || null; };
  var dbc = function () { var c = ctx(); return c && c.db; };
  var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); };
  var naira = function (k) { var n = Math.round((Number(k) || 0) / 100); return (n < 0 ? '−₦' : '₦') + Math.abs(n).toLocaleString('en-NG'); };
  var nairaParts = function (k) {
    var v = Math.abs(Number(k) || 0) / 100;
    var whole = Math.floor(v), kobo = Math.round((v - whole) * 100);
    return { sign: Number(k) < 0 ? '−' : '', whole: whole.toLocaleString('en-NG'), kobo: (kobo < 10 ? '0' : '') + kobo };
  };

  // ---------- Icons (stroke SVG, no downloads) ----------
  var I = function (d, sw) { return '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (sw || 2) + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; };
  var IC = {
    home: I('<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>'),
    music: I('<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>'),
    plus: I('<path d="M12 5v14M5 12h14"/>', 2.5),
    earn: I('<path d="M3 14v-2a9 9 0 0 1 18 0v2"/><rect x="2" y="14" width="5" height="7" rx="2"/><rect x="17" y="14" width="5" height="7" rx="2"/>'),
    wallet: I('<rect x="2" y="6" width="20" height="14" rx="3"/><path d="M16 13h2M2 10h20"/>'),
    bell: I('<path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 0 0 4 0"/>'),
    menu: I('<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>'),
    signal: I('<path d="M2 20h.01M7 20v-4M12 20v-8M17 20V8M22 4v16"/>'),
    upload: I('<path d="M12 3v12M7 8l5-5 5 5"/><path d="M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>'),
    send: I('<path d="M3 11l18-8-8 18-2-8-8-2z"/>'),
    check: I('<path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9"/>'),
    chev: I('<path d="M9 6l6 6-6 6"/>'),
    bank: I('<path d="M3 10l9-6 9 6M5 10v8M19 10v8M9 10v8M15 10v8M3 20h18"/>'),
    shield: I('<path d="M12 2l8 4v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6z"/><path d="M9 12l2 2 4-4"/>'),
    up: I('<path d="M12 19V5M5 12l7-7 7 7"/>'),
    down: I('<path d="M12 5v14M5 12l7 7 7-7"/>'),
    clock: I('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
    tick: I('<path d="M5 12l5 5 9-10"/>', 3)
  };

  // ---------- State ----------
  var mode = 'home', shown = false, loadedAt = 0, loading = false;
  var D = { S: null, E: null, ACC: null, tasks: null, subs: null, stats: null };
  var walletTab = 'activity', musicFilter = 'all';

  // ---------- Shell ----------
  var app = document.createElement('div');
  app.id = 'rrApp';
  app.hidden = true;
  var nav = document.createElement('nav');
  nav.id = 'rrNav';
  nav.setAttribute('aria-label', 'App navigation');
  nav.hidden = true;
  nav.innerHTML =
    navBtn('home', 'Home', IC.home) + navBtn('music', 'Music', IC.music) +
    '<button type="button" data-n="submit" class="rr-nav-cta" aria-label="Submit a release"><span class="rr-plus">' + IC.plus + '</span><span>Submit</span></button>' +
    navBtn('earn', 'Earn', IC.earn) + navBtn('wallet', 'Wallet', IC.wallet);
  function navBtn(id, label, icon) { return '<button type="button" data-n="' + id + '">' + icon + '<span>' + label + '</span></button>'; }
  function mount() {
    if (!document.body) return false;
    if (!app.parentNode) document.body.appendChild(app);
    if (!nav.parentNode) document.body.appendChild(nav);
    return true;
  }

  nav.addEventListener('click', function (e) {
    var b = e.target.closest('[data-n]'); if (!b) return;
    var n = b.dataset.n;
    if (n === 'submit') return portal('submit');
    if (n === 'earn') return portal('listen');
    show(n);
  });

  function show(m) {
    mode = m;
    app.hidden = false;
    app.scrollTop = 0;
    paintNav();
    render();
    if (Date.now() - loadedAt > 20000) load();
  }
  function portal(tab) {
    mode = 'portal';
    loadedAt = 0; // numbers refresh when coming back
    app.hidden = true;
    portalTab = tab;
    paintNav();
    try { if (ctx() && ctx().go) ctx().go(tab); } catch (_) {}
    window.scrollTo(0, 0);
  }
  var portalTab = '';
  function paintNav() {
    var cur = mode === 'portal' ? (portalTab === 'listen' ? 'earn' : '') : mode;
    nav.querySelectorAll('[data-n]').forEach(function (b) {
      if (b.dataset.n === cur) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
  }

  // Back button (called by the app): portal screens and other tabs go back to Home.
  window.rrAppBack = function () {
    if (!shown) return false;
    if (mode !== 'home') { show('home'); return true; }
    return false;
  };

  // Any other way of opening a portal screen (More menu, links inside pages) leaves the app screens.
  document.addEventListener('click', function (e) {
    if (!shown) return;
    var t = e.target.closest && e.target.closest('[data-tab],[data-go-tab]');
    if (!t || app.contains(t) || nav.contains(t)) return;
    var tab = t.getAttribute('data-tab') || t.getAttribute('data-go-tab');
    if (tab === 'home') { setTimeout(function () { show('home'); }, 0); return; }
    if (tab === 'wallet') { setTimeout(function () { closeSheets(); show('wallet'); }, 0); return; }
    if (tab === 'releases') { setTimeout(function () { closeSheets(); show('music'); }, 0); return; }
    mode = 'portal'; portalTab = tab; app.hidden = true; paintNav();
  }, true);
  function closeSheets() { var c = document.querySelector('.ap-sheet:not([hidden]) [data-sheet-close]'); if (c) c.click(); }

  // ---------- Data (read-only; same calls as the website) ----------
  async function load() {
    var db = dbc(); if (!db || loading) return;
    loading = true;
    try {
      var acct = ctx() && ctx().account, user = ctx() && ctx().user;
      var calls = [
        db.rpc('dee_balance_summary').then(function (r) { return r; }, function () { return {}; }),
        db.rpc('dee_my_earnings').then(function (r) { return r; }, function () { return {}; }),
        db.rpc('dee_my_payout_account').then(function (r) { return r; }, function () { return {}; }),
        db.rpc('dee_tasks_for_me').then(function (r) { return r; }, function () { return {}; }),
        user ? db.from('dee_artist_portal_submissions').select('id,song_title,genre,status,created_at,album_title').eq('auth_user_id', user.id).order('created_at', { ascending: false }).limit(30).then(function (r) { return r; }, function () { return {}; }) : Promise.resolve({}),
        db.rpc('dee_my_artist_stats').then(function (r) { return r; }, function () { return {}; })
      ];
      var r = await Promise.all(calls);
      D.S = r[0] && !r[0].error && r[0].data && r[0].data.balance_kobo != null ? r[0].data : D.S;
      D.E = r[1] && !r[1].error && r[1].data ? r[1].data : D.E;
      D.ACC = r[2] && !r[2].error && r[2].data && r[2].data.account_number ? r[2].data : D.ACC;
      D.tasks = r[3] && !r[3].error && Array.isArray(r[3].data) ? r[3].data : D.tasks;
      D.subs = r[4] && !r[4].error && Array.isArray(r[4].data) ? r[4].data : D.subs;
      var st = r[5] && !r[5].error ? r[5].data : null;
      D.stats = Array.isArray(st) ? st[0] : (st || D.stats);
      loadedAt = Date.now();
      void acct;
    } catch (_) { /* keep what we have */ }
    loading = false;
    render();
  }

  // ---------- Pieces ----------
  function balanceKobo() { return D.S ? Number(D.S.balance_kobo) : (D.E ? Number(D.E.available_kobo || 0) : null); }
  function withdrawBadge() {
    var S = D.S; if (!S) return '';
    if (S.withdrawals_on === false || (D.E && D.E.withdrawals_on === false)) return '<span class="rr-badge warn">Withdrawals paused</span>';
    var days = S.withdraw_days && S.withdraw_days !== 'any day' ? S.withdraw_days : '';
    if (!days || S.withdraw_next === 'today') return '<span class="rr-badge ok">Withdrawals open today</span>';
    return '<span class="rr-badge">Next withdrawal: ' + esc(S.withdraw_next || days) + '</span>';
  }
  function amountHtml(k, big) {
    if (k == null) return '<p class="rr-amt' + (big ? ' big' : '') + '"><span class="rr-skel" style="width:160px"></span></p>';
    var p = nairaParts(k);
    return '<p class="rr-amt' + (big ? ' big' : '') + '">' + p.sign + '₦' + p.whole + '<span>.' + p.kobo + '</span></p>';
  }
  function owedHtml() {
    var owed = Number(D.S && D.S.owed_kobo || 0);
    if (!(owed > 0)) return '';
    return '<p class="rr-owed">You owe ' + naira(owed) + ' in song fees. Your next money pays this first.</p>';
  }
  function greeting() {
    var h = new Date().getHours();
    return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  }
  function initials(t) { return String(t || '?').replace(/[^A-Za-z ]/g, '').split(' ').filter(Boolean).slice(0, 2).map(function (w) { return w[0]; }).join('').toUpperCase() || 'R'; }
  function statusOf(s) {
    var st = String(s || '').toLowerCase();
    if (/awaiting_payment|unpaid|pay/.test(st)) return { k: 'pay', label: 'Pay to send' };
    if (/live|approved|published|released|distributed|complete/.test(st)) return { k: 'live', label: 'Live' };
    if (/reject|declin|cancel/.test(st)) return { k: 'bad', label: 'Not approved' };
    return { k: 'review', label: 'In review' };
  }
  var ARTS = ['linear-gradient(135deg,#e2c06b,#b8912f)', 'linear-gradient(135deg,#2b6fe0,#1b3f80)', 'linear-gradient(135deg,#7a5cd6,#2b2a4a)', 'linear-gradient(135deg,#2f7a57,#0f3a2b)', 'linear-gradient(135deg,#d6705c,#5a1f2b)'];
  var KIND = { listen: 'Listen & Earn', listen_reward: 'Listen & Earn', room: 'Music room', task_reward: 'Task reward', referral: 'Referral bonus', withdrawal: 'Withdrawal', deposit: 'Added money', song_fee: 'Song fee', promo: 'Promotion', gift: 'Gift', refund: 'Refund' };
  function kindLabel(k) { return KIND[k] || String(k || 'Activity').replace(/_/g, ' ').replace(/^./, function (c) { return c.toUpperCase(); }); }
  function when(t) { try { return new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Africa/Lagos' }); } catch (_) { return ''; } }

  function header(title) {
    var a = (ctx() && ctx().account) || {};
    var name = a.display_name || a.artist_name || 'Riseroom';
    if (!title) {
      return '<header class="rr-head"><div class="rr-who"><span class="rr-av">' + esc(initials(name)) + '</span><div><p class="rr-hi">' + greeting() + '</p><h1>' + esc(name) + '</h1></div></div>' +
        '<div class="rr-head-btns"><button type="button" class="rr-ibtn" data-a="notifications" aria-label="Notifications">' + IC.bell + '</button>' +
        '<button type="button" class="rr-ibtn" data-a="more" aria-label="All sections">' + IC.menu + '</button></div></header>';
    }
    return '<header class="rr-head"><h1 class="rr-title">' + esc(title) + '</h1><div class="rr-head-btns"><button type="button" class="rr-ibtn" data-a="more" aria-label="All sections">' + IC.menu + '</button></div></header>';
  }
  function saverChip() {
    var mb = 0; try { mb = Number(window.RiseroomNative.savedMB()) || 0; } catch (_) {}
    return '<div class="rr-chip ok">' + IC.signal + '<span>Data saver on' + (mb >= 0.1 ? ' · ' + mb.toLocaleString('en-NG') + ' MB saved this week' : '') + '</span></div>';
  }

  // ---------- Screens ----------
  function homeHtml() {
    var tasks = D.tasks || [];
    var done = tasks.filter(function (t) { return t.my_status === 'approved'; }).length;
    var open = tasks.filter(function (t) { return t.my_status !== 'approved'; }).slice(0, 2);
    var pct = tasks.length ? Math.round(done / tasks.length * 100) : 0;
    var latest = (D.subs || [])[0];
    return header() + saverChip() +
      '<section class="rr-card-hero"><div class="rr-row-b"><p class="rr-lbl">Wallet balance</p>' + withdrawBadge() + '</div>' +
      amountHtml(balanceKobo(), true) + owedHtml() +
      '<div class="rr-two"><button type="button" class="rr-btn gold" data-a="withdraw">Withdraw</button><button type="button" class="rr-btn dark" data-a="add">Add money</button></div></section>' +
      '<section class="rr-quick">' +
        quick('listen', 'Listen &amp; Earn', IC.earn, 'gold') + quick('distribute', 'Distribute', IC.upload) +
        quick('promote', 'Promote', IC.send) + quick('tasks', 'Tasks', IC.check) +
      '</section>' +
      (tasks.length ? '<section class="rr-card"><div class="rr-row-b"><h2>Today\'s tasks</h2><span class="rr-muted">' + done + ' of ' + tasks.length + ' done</span></div>' +
        '<div class="rr-prog"><i style="width:' + pct + '%"></i></div>' +
        (open.length ? open.map(function (t) {
          return '<button type="button" class="rr-task" data-a="tasks"><span class="rr-dot"></span><span class="rr-task-t">' + esc(t.title || 'Task') + '</span>' + (Number(t.reward_kobo) > 0 ? '<b>+' + naira(t.reward_kobo) + '</b>' : '') + '</button>';
        }).join('') : '<p class="rr-muted" style="margin:10px 0 0">All done for today. 🎉</p>') + '</section>' : '') +
      (latest ? '<button type="button" class="rr-card rr-latest" data-a="music"><span class="rr-art" style="background:' + ARTS[0] + '"></span><span class="rr-grow"><span class="rr-muted sm">Your latest release</span><b>' + esc(latest.song_title || 'Untitled') + '</b><span class="rr-tag ' + statusOf(latest.status).k + '">' + statusOf(latest.status).label + '</span></span><span class="rr-ibtn round">' + IC.chev + '</span></button>'
        : '<button type="button" class="rr-card rr-latest" data-a="submit"><span class="rr-art" style="background:' + ARTS[1] + '"></span><span class="rr-grow"><b>Release your first song</b><span class="rr-muted sm">Reviewed and sent to stores by DEE RECORDS</span></span><span class="rr-ibtn round">' + IC.chev + '</span></button>');
  }
  function quick(tab, label, icon, tone) {
    return '<button type="button" class="rr-q" data-tab-go="' + tab + '"><span class="rr-q-ic ' + (tone || '') + '">' + icon + '</span>' + label + '</button>';
  }

  function walletHtml() {
    var S = D.S, E = D.E, ACC = D.ACC;
    var list = walletTab === 'activity' ? (E && E.recent) || [] : (E && E.withdrawals) || [];
    return header('Wallet') +
      '<section class="rr-card-hero"><p class="rr-lbl">Total balance</p>' + amountHtml(balanceKobo(), true) + owedHtml() +
      (S ? '<div class="rr-split"><div><span>Earnings</span><b>' + naira(S.earn_kobo) + '</b><small class="ok">You can withdraw this</small></div><div><span>Added money</span><b>' + naira(S.added_kobo) + '</b><small>For gifts, promotions and services</small></div></div>' : '') +
      '<div class="rr-two"><button type="button" class="rr-btn gold" data-a="withdraw">Withdraw to bank</button><button type="button" class="rr-btn dark" data-a="add">Add money</button></div>' +
      '<div class="rr-row-b" style="margin-top:2px">' + withdrawBadge() + '</div></section>' +
      '<button type="button" class="rr-card rr-bank" data-a="bank"><span class="rr-q-ic">' + IC.bank + '</span><span class="rr-grow">' +
        (ACC ? '<b>' + esc(ACC.bank_name || 'Bank') + ' · ' + esc(ACC.account_name || '') + '</b><span class="rr-muted sm">•••• ' + esc(String(ACC.account_number || '').slice(-4)) + '</span>'
             : '<b>Add your bank account</b><span class="rr-muted sm">Needed to withdraw your earnings</span>') +
      '</span><span class="rr-link">' + (ACC ? 'Change' : 'Add') + '</span></button>' +
      '<div class="rr-tabs" role="tablist"><button type="button" role="tab" data-wt="activity" aria-selected="' + (walletTab === 'activity') + '">Activity</button><button type="button" role="tab" data-wt="withdrawals" aria-selected="' + (walletTab === 'withdrawals') + '">Withdrawals</button></div>' +
      '<section class="rr-list">' + (E == null ? skelRows(3) : list.length ? list.slice(0, 15).map(function (r) {
        var neg = walletTab === 'withdrawals' || Number(r.amount_kobo) < 0;
        var label = walletTab === 'withdrawals' ? 'Withdrawal' + (r.account_last4 ? ' to •••• ' + esc(r.account_last4) : '') : esc(kindLabel(r.kind));
        var sub = walletTab === 'withdrawals' ? ({ pending: 'Waiting for approval', paid: 'Sent to your bank', rejected: 'Returned to balance' }[r.status] || r.status) : ({ pending: 'Being checked', available: 'Available', requested: 'Withdrawing', paid: 'Paid out', reversed: 'Reversed', spent: 'Spent' }[r.status] || r.status || '');
        return '<div class="rr-li"><span class="rr-li-ic ' + (neg ? 'out' : 'in') + '">' + (neg ? (r.status === 'pending' ? IC.clock : IC.down) : IC.up) + '</span><div class="rr-grow"><b>' + label + '</b><span class="rr-muted sm">' + esc(when(r.created_at)) + (sub ? ' · ' + esc(sub) : '') + '</span></div><b class="' + (neg ? '' : 'ok') + '">' + (neg ? '−' + naira(Math.abs(Number(r.amount_kobo))) : '+' + naira(r.amount_kobo)) + '</b></div>';
      }).join('') : '<p class="rr-empty">' + (walletTab === 'activity' ? 'No earnings yet. Listen &amp; Earn to get started.' : 'No withdrawals yet.') + '</p>') + '</section>' +
      '<p class="rr-turbo">' + IC.shield + '<span>Your wallet and withdrawals are protected by <b>TURBO Pay</b>, Riseroom\'s secure and fast payment system.</span></p>';
  }

  function musicHtml() {
    var subs = D.subs, st = D.stats || {};
    var rows = (subs || []).filter(function (s) {
      var k = statusOf(s.status).k;
      return musicFilter === 'all' || (musicFilter === 'live' ? k === 'live' : k !== 'live');
    });
    var f = function (id, label) { return '<button type="button" data-mf="' + id + '" aria-pressed="' + (musicFilter === id) + '">' + label + '</button>'; };
    return header('My music') +
      '<button type="button" class="rr-submit" data-a="submit"><span class="rr-submit-ic">' + IC.plus + '</span><span class="rr-grow"><b>Submit a new release</b><span>Reviewed and sent to stores by DEE RECORDS</span></span></button>' +
      '<section class="rr-stats"><div><b>' + (subs ? subs.length : '–') + '</b><span>Releases</span></div><div><b>' + shortNum(st.total_plays) + '</b><span>Plays</span></div><div><b>' + shortNum(st.unique_listeners) + '</b><span>Listeners</span></div></section>' +
      '<div class="rr-filters">' + f('all', 'All') + f('live', 'Live') + f('other', 'In progress') + '</div>' +
      '<section class="rr-songs">' + (subs == null ? skelRows(3) : rows.length ? rows.map(function (s, i) {
        var so = statusOf(s.status);
        return '<button type="button" class="rr-song" data-a="releases"><span class="rr-art" style="background:' + ARTS[i % ARTS.length] + '"></span><span class="rr-grow"><b>' + esc(s.song_title || 'Untitled') + '</b><span class="rr-muted sm">' + esc([s.album_title, s.genre].filter(Boolean).join(' · ') || when(s.created_at)) + '</span></span><span class="rr-tag ' + so.k + '">' + so.label + '</span></button>';
      }).join('') : '<p class="rr-empty">' + (subs.length ? 'Nothing here yet.' : 'No releases yet. Tap Submit to send your first song.') + '</p>') + '</section>';
  }
  function shortNum(n) {
    if (n == null) return '–';
    n = Number(n) || 0;
    return n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'm' : n >= 1e3 ? (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'k' : String(n);
  }
  function skelRows(n) { var s = ''; for (var i = 0; i < n; i++) s += '<div class="rr-li"><span class="rr-skel" style="width:40px;height:40px;border-radius:50%"></span><div class="rr-grow"><span class="rr-skel" style="width:60%"></span><span class="rr-skel" style="width:35%;margin-top:6px"></span></div></div>'; return s; }

  function render() {
    if (app.hidden) return;
    app.innerHTML = '<div class="rr-page" data-screen="' + mode + '">' + (mode === 'wallet' ? walletHtml() : mode === 'music' ? musicHtml() : homeHtml()) + '</div>';
  }

  // ---------- Actions ----------
  app.addEventListener('click', function (e) {
    var t = e.target.closest('[data-a],[data-tab-go],[data-wt],[data-mf]'); if (!t) return;
    if (t.dataset.tabGo) return portal(t.dataset.tabGo);
    if (t.dataset.wt) { walletTab = t.dataset.wt; return render(); }
    if (t.dataset.mf) { musicFilter = t.dataset.mf; return render(); }
    var a = t.dataset.a;
    if (a === 'withdraw') return withdraw();
    if (a === 'add') { if (window.RRSpend && window.RRSpend.addMoney) window.RRSpend.addMoney(); return; }
    if (a === 'bank') return portal('wallet');
    if (a === 'music') return show('music');
    if (a === 'submit') return portal('submit');
    if (a === 'releases') return portal('releases');
    if (a === 'tasks') return portal('tasks');
    if (a === 'notifications') return portal('notifications');
    if (a === 'more') { var m = $('apMoreBtn'); if (m) m.click(); }
  });

  // Withdrawals use the existing wallet screen and its rules (payout days, minimum, fees, 24-hour hold).
  function withdraw() {
    portal('wallet');
    setTimeout(function () {
      var b = $('walletWithdrawBtn');
      if (b && !b.disabled) { b.click(); return; }
      var note = $('walletMinNote');
      if (note) note.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 450);
  }

  // ---------- Show the app screens once signed in ----------
  function signedIn() {
    var d = $('dashboard');
    return !!(d && !d.hidden && getComputedStyle(d).display !== 'none');
  }
  function startTab() {
    var t = new URLSearchParams(location.search).get('tab') || '';
    if (t === 'wallet') return 'wallet';
    if (t === 'releases') return 'music';
    if (t && t !== 'home') return 'portal:' + t;
    return 'home';
  }
  setInterval(function () {
    if (!mount()) return;
    var on = signedIn();
    if (on && !shown) {
      shown = true;
      document.documentElement.classList.add('rr-app-screens');
      nav.hidden = false;
      var s = startTab();
      if (s.indexOf('portal:') === 0) portal(s.slice(7)); else show(s);
      load();
    } else if (!on && shown) {
      shown = false;
      document.documentElement.classList.remove('rr-app-screens');
      app.hidden = true; nav.hidden = true;
      D = { S: null, E: null, ACC: null, tasks: null, subs: null, stats: null };
    }
  }, 500);

  // Fresh numbers after money changes or when the app comes back.
  document.addEventListener('visibilitychange', function () { if (!document.hidden && shown) { loadedAt = 0; if (!app.hidden) load(); } });
  document.addEventListener('dee:artist', function () { if (shown) load(); });
  var _spent = null;
  setInterval(function () {
    if (window.RRSpend && window.RRSpend.spent && window.RRSpend.spent !== _spent && !window.RRSpend.spent.__rr) {
      var orig = window.RRSpend.spent;
      var w = function () { try { orig.apply(this, arguments); } finally { loadedAt = 0; setTimeout(load, 800); } };
      w.__rr = true; window.RRSpend.spent = w; _spent = w;
    }
  }, 1500);
})();
