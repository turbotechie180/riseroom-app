/* TURBO Pay checkout screen, powered by DEE RECORDS: all payments are received by DEE RECORDS through its Flutterwave account.
   Every payment in Riseroom (song submission, services, playlist pitching, passes, distribution,
   retry) creates its order exactly as before. Instead of going straight to the Flutterwave page,
   the person sees TURBO Pay: bank transfer to a one-time account number (confirmed by itself), or card.
   Card opens the same Flutterwave page as before. A confirmed transfer returns through the same
   "payment return" path as card payments, so the order is verified and fulfilled the same way.
   The same file runs on deerecords.com.ng (service checkouts and /pay links), where people pay
   without signing in: the order reference is the key, and a confirmed payment goes to
   payment-return.html like a card payment does. */
(function () {
  'use strict';
  if (window.TurboPay) return;

  var POLL_MS = 5000;
  // Riseroom portal: back to Payments & receipts. Everywhere else (DEE public site): payment-return.html.
  var PORTAL = /artist-portal/.test(location.pathname);
  // Pages can choose where a confirmed payment lands (Riseroom /pay sets '/pay').
  var RETURN_TO = window.TURBO_PAY_RETURN || '/payment-return.html';
  var state = null; // { reference, link, order, account, timer, poll, expiresAt }

  function fnUrl() { return (window.DEE_SUPABASE_URL || '') + '/functions/v1/turbo-pay'; }
  var client = null;
  function db() {
    if (!client && window.supabase && window.DEE_SUPABASE_URL && window.DEE_SUPABASE_ANON_KEY) {
      client = window.supabase.createClient(window.DEE_SUPABASE_URL, window.DEE_SUPABASE_ANON_KEY);
    }
    return client;
  }
  async function call(action) {
    var c = null, token = null;
    try { c = db(); var s = c ? await c.auth.getSession() : null; token = s && s.data && s.data.session && s.data.session.access_token; } catch (_) {}
    // Not signed in (DEE public site): the order reference is enough.
    if (!token) token = window.DEE_SUPABASE_ANON_KEY;
    var r = null;
    for (var tries = 0; tries < 2 && !r; tries++) {
      try {
        r = await fetch(fnUrl(), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', apikey: window.DEE_SUPABASE_ANON_KEY, Authorization: 'Bearer ' + token },
          body: JSON.stringify({ action: action, reference: state.reference })
        });
      } catch (_) { if (tries) { var ne = new Error('No connection. Check your data or Wi-Fi and tap Try again.'); ne.network = true; throw ne; } await new Promise(function (res) { setTimeout(res, 1200); }); }
    }
    var data = {};
    try { data = await r.json(); } catch (_) {}
    if (!r.ok) { var e = new Error(friendly(data.error) || 'TURBO Pay is busy right now. Please try again.'); e.status = r.status; throw e; }
    return data;
  }

  function friendly(m) {
    m = String(m || '');
    if (!m || /failed to fetch|network|load failed|column|relation|function|permission|violates|syntax|PGRST|schema|jwt|sql|stack|undefined|null/i.test(m)) return '';
    return m;
  }
  function naira(n) { return '₦' + Number(n || 0).toLocaleString('en-NG', { maximumFractionDigits: 2 }); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function groupDigits(acct) { var a = String(acct || ''); return a.length === 10 ? a.slice(0, 4) + ' ' + a.slice(4, 7) + ' ' + a.slice(7) : a; }

  function css() {
    if (document.getElementById('tp-style')) return;
    var st = document.createElement('style');
    st.id = 'tp-style';
    st.textContent =
      // Host sites (DEE RECORDS) style every button; keep TURBO Pay's own look.
      'html body .tp-wrap.tp-wrap.tp-wrap button.tp-x,html body .tp-wrap.tp-wrap.tp-wrap button.tp-btn,html body .tp-wrap.tp-wrap.tp-wrap button.tp-link,html body .tp-wrap.tp-wrap.tp-wrap button.tp-copy{font-family:inherit!important;text-transform:none!important;letter-spacing:normal!important;box-shadow:none!important;transform:none!important;background-image:none!important;filter:none!important;text-shadow:none!important}' +
      'html body .tp-wrap.tp-wrap.tp-wrap .tp-x.tp-x{width:44px!important;height:44px!important;min-height:0!important;padding:0!important;border-radius:14px!important;border:1px solid rgba(120,170,255,.2)!important;background:#0c1d37!important;color:#e8f0ff!important;font-size:20px!important}' +
      'html body .tp-wrap.tp-wrap.tp-wrap .tp-btn.tp-btn{width:100%!important;min-height:56px!important;padding:0 16px!important;border-radius:16px!important;border:0!important;background:#2f72d9!important;color:#fff!important;font-weight:700!important;font-size:17px!important}' +
      'html body .tp-wrap.tp-wrap.tp-wrap .tp-btn.tp-btn[style*="0c1d37"]{background:#0c1d37!important;border:1px solid rgba(120,170,255,.28)!important}' +
      'html body .tp-wrap.tp-wrap.tp-wrap .tp-link.tp-link{width:100%!important;min-height:44px!important;padding:0!important;border:0!important;border-radius:0!important;background:none!important;color:#9cc8ff!important;font-weight:600!important;font-size:15px!important}' +
      'html body .tp-wrap.tp-wrap.tp-wrap .tp-copy.tp-copy{min-width:76px!important;width:auto!important;height:44px!important;min-height:0!important;padding:0 12px!important;border-radius:12px!important;border:1px solid #2f72d9!important;background:transparent!important;color:#9cc8ff!important;font-weight:700!important;font-size:14px!important}' +
      'html body .tp-wrap.tp-wrap.tp-wrap .tp-copy.tp-copy[style*="e8f0ff"]{border-color:rgba(120,170,255,.28)!important;color:#e8f0ff!important}' +
      'html body>.tp-wrap{position:fixed!important;top:0!important;right:0!important;bottom:0!important;left:0!important;width:auto!important;height:auto!important;margin:0!important;transform:none!important;z-index:2147483000!important;display:block!important}' +
      '.tp-wrap{position:fixed;inset:0;z-index:2147483000;background:#081528;color:#e8f0ff;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;overflow-y:auto;-webkit-overflow-scrolling:touch}' +
      '.tp-in{max-width:440px;margin:0 auto;min-height:100%;box-sizing:border-box;padding:16px 20px calc(24px + env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:16px}' +
      '.tp-top{display:flex;align-items:center;justify-content:space-between;height:44px}' +
      '.tp-x{display:inline-flex;align-items:center;justify-content:center;text-align:center;padding:0;flex:none;width:44px;height:44px;border-radius:14px;border:1px solid rgba(120,170,255,.2);background:#0c1d37;color:#e8f0ff;font-size:20px;line-height:1;cursor:pointer}.tp-x svg{margin:0;display:block}' +
      '.tp-brand{display:flex;flex-direction:column;align-items:center;line-height:1.1}.tp-brand b{font-size:16px;letter-spacing:.06em}.tp-brand small{font-size:11px;color:#8aa3c7;margin-top:3px}' +
      '.tp-card{background:#102445;border:1px solid rgba(120,170,255,.2);border-radius:20px;padding:16px 18px}' +
      '.tp-muted{color:#8aa3c7;font-size:13px}.tp-soft{color:#b8c9e4;font-size:14px;line-height:1.45}' +
      '.tp-row{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid rgba(120,170,255,.14)}.tp-row:last-child{border-bottom:0}' +
      '.tp-gold{color:#e8c66b}.tp-h{font-size:28px;font-weight:900;margin:0;letter-spacing:-.01em}.tp-h2{font-size:17px;font-weight:800;margin:0}' +
      '.tp-opt{display:flex;gap:14px;align-items:flex-start;padding:16px;border-radius:18px;border:1px solid rgba(120,170,255,.2);background:#0c1d37;cursor:pointer}' +
      '.tp-opt.on{border:2px solid #e2c06b;background:rgba(226,192,107,.08)}.tp-opt input{-webkit-appearance:none;appearance:none;margin:3px 0 0;width:22px;height:22px;border-radius:50%;border:2px solid rgba(180,200,235,.45);background:transparent;flex:none;display:grid;place-content:center;transition:border-color .15s}.tp-opt input:checked{border-color:#e2c06b}.tp-opt input:checked::after{content:"";width:10px;height:10px;border-radius:50%;background:#e2c06b;box-shadow:0 0 8px rgba(226,192,107,.7)}' +
      '.tp-tag{font-size:11px;font-weight:700;color:#fff;background:#2f72d9;border-radius:999px;padding:3px 9px;margin-left:8px}' +
      '.tp-btn{display:flex;align-items:center;justify-content:center;width:100%;min-height:56px;border-radius:16px;border:0;background:#2f72d9;color:#fff;font-weight:700;font-size:17px;cursor:pointer;text-decoration:none}' +
      '.tp-btn[disabled]{opacity:.6}.tp-link{display:flex;align-items:center;justify-content:center;min-height:44px;background:none;border:0;color:#9cc8ff;font-weight:600;font-size:15px;cursor:pointer;width:100%}' +
      '.tp-copy{min-width:76px;height:44px;border-radius:12px;border:1px solid #2f72d9;background:transparent;color:#9cc8ff;font-weight:700;font-size:14px;cursor:pointer}' +
      '.tp-acct{font-size:26px;font-weight:800;letter-spacing:.06em}' +
      '.tp-wait{display:flex;align-items:center;gap:12px;padding:14px 16px;border-radius:16px;background:rgba(77,155,255,.1);border:1px solid rgba(77,155,255,.35)}' +
      '.tp-dot{flex:none;width:10px;height:10px;border-radius:50%;background:#4d9bff;animation:tpPulse 1.8s infinite}' +
      '@keyframes tpPulse{0%{box-shadow:0 0 0 0 rgba(77,155,255,.6)}70%{box-shadow:0 0 0 10px rgba(77,155,255,0)}100%{box-shadow:0 0 0 0 rgba(77,155,255,0)}}' +
      '@media (prefers-reduced-motion:reduce){.tp-dot{animation:none}}' +
      '.tp-in [tabindex="-1"]:focus{outline:none}' +
      '.tp-intro{position:absolute;inset:0;z-index:5;display:flex;flex-direction:column;align-items:center;justify-content:center;overflow:hidden;background:radial-gradient(circle at 50% 44%,#123a7a 0%,#081528 58%);animation:tpOut .4s ease 1.55s forwards;cursor:pointer}' +
      '.tp-flash{position:absolute;inset:0;background:#cfe3ff;opacity:0;animation:tpFlash .55s ease .28s}' +
      '.tp-core{position:relative;width:118px;height:118px;border-radius:50%;background:radial-gradient(circle,#fff 0%,#cfe3ff 22%,#4d9bff 48%,rgba(47,114,217,0) 70%);filter:drop-shadow(0 0 26px #4d9bff);animation:tpCore 1.2s cubic-bezier(.2,.8,.2,1) both}' +
      '.tp-ring{position:absolute;left:50%;top:44%;width:118px;height:118px;margin:-59px 0 0 -59px;border-radius:50%;border:3px solid #4d9bff;opacity:0;animation:tpRing 1.1s ease-out .12s forwards}' +
      '.tp-ring.r2{border-color:#9cc8ff;animation-delay:.3s}.tp-ring.r3{border-color:#e8c66b;animation-delay:.48s}' +
      '.tp-arcs{position:absolute;left:50%;top:44%;width:360px;height:360px;margin:-180px 0 0 -180px;pointer-events:none}' +
      '.tp-arcs polyline{fill:none;stroke:#cfe3ff;stroke-width:3;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:160;stroke-dashoffset:160;filter:drop-shadow(0 0 6px #4d9bff);animation:tpArc .7s ease-out .2s forwards}' +
      '.tp-arcs polyline:nth-child(2n){animation-delay:.32s;stroke:#9cc8ff}.tp-arcs polyline:nth-child(3n){animation-delay:.42s;stroke:#e8c66b}' +
      '.tp-streak{position:absolute;left:-45%;height:2px;width:45%;border-radius:2px;background:linear-gradient(90deg,transparent,#9cc8ff,#fff);animation:tpStreak .55s ease-in forwards;opacity:.9}' +
      '.tp-word{margin-top:34px;font-weight:900;font-style:italic;font-size:46px;letter-spacing:.07em;color:#fff;text-shadow:0 0 18px #4d9bff,0 0 2px #fff;opacity:0;transform:translateX(-120%) skewX(-12deg);animation:tpWord .55s cubic-bezier(.2,.9,.2,1) .55s forwards;position:relative}' +
      '.tp-word small{font-size:22px;color:#e8c66b;letter-spacing:.12em;margin-left:8px;text-shadow:0 0 12px rgba(232,198,107,.6)}' +
      '.tp-sub{margin-top:10px;font-size:11px;letter-spacing:.32em;color:#8aa3c7;opacity:0;animation:tpFade .4s ease 1s forwards;position:relative}' +
      '@keyframes tpCore{0%{transform:scale(.08);opacity:0}35%{transform:scale(1.18);opacity:1}55%{transform:scale(.92)}100%{transform:scale(1)}}' +
      '@keyframes tpRing{0%{transform:scale(.4);opacity:.95}100%{transform:scale(3.3);opacity:0}}' +
      '@keyframes tpArc{0%{stroke-dashoffset:160;opacity:1}70%{stroke-dashoffset:0;opacity:1}100%{stroke-dashoffset:0;opacity:0}}' +
      '@keyframes tpStreak{0%{left:-45%}100%{left:110%}}' +
      '@keyframes tpWord{0%{opacity:0;transform:translateX(-120%) skewX(-12deg)}70%{opacity:1;transform:translateX(6%) skewX(-12deg)}100%{opacity:1;transform:translateX(0) skewX(-12deg)}}' +
      '@keyframes tpFade{to{opacity:1}}@keyframes tpFlash{0%{opacity:0}25%{opacity:.35}100%{opacity:0}}@keyframes tpOut{to{opacity:0;visibility:hidden}}' +
      '.tp-spin{display:inline-block;width:18px;height:18px;margin-right:10px;border-radius:50%;border:3px solid rgba(255,255,255,.35);border-top-color:#fff;animation:tpSpin .7s linear infinite;vertical-align:-3px}' +
      '@keyframes tpSpin{to{transform:rotate(360deg)}}' +
      '.tp-burst{position:relative;width:88px;height:88px;margin:28px auto 10px}.tp-burst .tp-tick{margin:0;animation:tpPop .55s cubic-bezier(.2,.9,.3,1.4) both}' +
      '.tp-sring{position:absolute;inset:0;border-radius:50%;border:3px solid #4d9bff;opacity:0;animation:tpRing 1s ease-out .1s forwards}.tp-sring.s2{border-color:#e8c66b;animation-delay:.3s}' +
      '.tp-spark{position:absolute;left:50%;top:50%;width:7px;height:7px;margin:-3.5px;border-radius:50%;background:#e8c66b;opacity:0;box-shadow:0 0 8px #e8c66b;animation:tpSpark .8s ease-out .18s forwards}' +
      '.tp-spark.b{background:#9cc8ff;box-shadow:0 0 8px #4d9bff}' +
      '@keyframes tpPop{0%{transform:scale(.2)}100%{transform:scale(1)}}' +
      '@keyframes tpSpark{0%{opacity:1;transform:rotate(var(--a)) translateY(0)}100%{opacity:0;transform:rotate(var(--a)) translateY(-86px)}}' +
      '.tp-wait{position:relative;overflow:hidden}.tp-wait:after{content:"";position:absolute;left:-30%;bottom:0;height:2px;width:30%;background:linear-gradient(90deg,transparent,#4d9bff,transparent);animation:tpCharge 2.4s ease-in-out infinite}' +
      '@keyframes tpCharge{0%{left:-30%}100%{left:100%}}' +
      '@media (prefers-reduced-motion:reduce){.tp-intro{display:none}.tp-burst .tp-tick,.tp-sring,.tp-spark,.tp-wait:after,.tp-spin{animation:none!important}.tp-sring,.tp-spark{display:none}}' +
      '.tp-ol{margin:0;padding-left:20px;display:flex;flex-direction:column;gap:6px;color:#b8c9e4;font-size:14px;line-height:1.45}' +
      '.tp-err{color:#ffb4a8;font-size:14px;line-height:1.45}.tp-ok{color:#b8f5c4;font-size:14px}' +
      '.tp-foot{margin-top:auto;display:flex;flex-direction:column;gap:8px}' +
      '.tp-tick{width:88px;height:88px;border-radius:50%;background:#2f72d9;display:flex;align-items:center;justify-content:center;box-shadow:0 0 0 10px rgba(77,155,255,.18);margin:24px auto 8px}';
    document.head.appendChild(st);
  }

  var wrap = null, inner = null;
  function shell() {
    css();
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.className = 'tp-wrap';
      wrap.setAttribute('role', 'dialog');
      wrap.setAttribute('aria-modal', 'true');
      wrap.setAttribute('aria-label', 'TURBO Pay');
      inner = document.createElement('div');
      inner.className = 'tp-in';
      wrap.appendChild(inner);
    }
    if (!wrap.parentNode) document.body.appendChild(wrap);
    document.documentElement.style.overflow = 'hidden';
  }

  function intro() {
    if (!wrap || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
    var arcs = '';
    for (var i = 0; i < 8; i++) {
      var a = i * 45 + 12, r = Math.PI / 180;
      var pts = [], len = 0;
      for (var k = 0; k <= 4; k++) {
        len = 70 + k * 26;
        var jitter = (k % 2 ? 9 : -9);
        pts.push((180 + Math.cos((a + jitter) * r) * len).toFixed(1) + ',' + (180 + Math.sin((a + jitter) * r) * len).toFixed(1));
      }
      arcs += '<polyline points="' + pts.join(' ') + '"></polyline>';
    }
    var streaks = '';
    [18, 31, 57, 69, 82].forEach(function (t, j) { streaks += '<span class="tp-streak" style="top:' + t + '%;animation-delay:' + (0.15 + j * 0.09).toFixed(2) + 's"></span>'; });
    var el = document.createElement('div');
    el.className = 'tp-intro';
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = '<div class="tp-flash"></div>' + streaks +
      '<span class="tp-ring"></span><span class="tp-ring r2"></span><span class="tp-ring r3"></span>' +
      '<svg class="tp-arcs" viewBox="0 0 360 360">' + arcs + '</svg>' +
      '<div class="tp-core"></div><div class="tp-word">TURBO<small>PAY</small></div><div class="tp-sub">POWERED BY DEE RECORDS</div>';
    var done = function () { if (el.parentNode) el.parentNode.removeChild(el); };
    el.addEventListener('click', done);
    wrap.appendChild(el);
    setTimeout(done, 2000);
  }
  function top(back) {
    return '<div class="tp-top"><button type="button" class="tp-x" data-tp="' + (back ? 'back' : 'close') + '" aria-label="' + (back ? 'Back to payment options' : 'Close TURBO Pay') + '">' + (back ? '‹' : '✕') + '</button>' +
      '<div class="tp-brand"><b>TURBO PAY</b><small>powered by DEE RECORDS</small></div><div style="width:44px"></div></div>';
  }
  function bind() {
    inner.querySelectorAll('[data-tp]').forEach(function (b) { b.onclick = function () { act(b.getAttribute('data-tp'), b); }; });
    inner.querySelectorAll('.tp-opt input').forEach(function (r) {
      r.onchange = function () {
        inner.querySelectorAll('.tp-opt').forEach(function (o) { o.classList.toggle('on', o.contains(r) && r.checked); });
        var pay = inner.querySelector('[data-tp="pay"]');
        if (pay && !state.order && state.link) { pay.disabled = r.value !== 'card'; pay.textContent = r.value === 'card' ? 'Continue to card payment' : 'Waiting for your order'; }
        if (pay && state.order) pay.textContent = r.value === 'card' ? 'Pay ' + naira(state.order.amount_kobo / 100) + ' by card' : 'Pay ' + naira(state.order.amount_kobo / 100) + ' by transfer';
      };
    });
    var h = inner.querySelector('h1,h2');
    if (h) { h.setAttribute('tabindex', '-1'); try { h.focus({ preventScroll: true }); } catch (_) {} }
  }

  function stopTimers() {
    if (state && state.timer) clearInterval(state.timer);
    if (state && state.poll) clearTimeout(state.poll);
    if (state) { state.timer = null; state.poll = null; }
  }

  // ---------- screen 1: choose how to pay ----------
  function renderChoose(errMsg) {
    stopTimers();
    var o = state.order;
    var amount = o ? naira(o.amount_kobo / 100) : '…';
    inner.innerHTML = top() +
      '<div class="tp-card"><div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px">' +
      '<div><div class="tp-muted">You\'re paying for</div><div class="tp-h2" style="font-size:19px;margin-top:4px">' + esc(o ? (state.label || o.service) : (state.label || 'Loading your order…')) + '</div></div>' +
      '<div class="tp-gold" style="font-size:24px;font-weight:900">' + amount + '</div></div></div>' +
      '<div style="display:flex;flex-direction:column;gap:10px"><h1 class="tp-h2">How do you want to pay?</h1>' +
      '<label class="tp-opt on"><input type="radio" name="tp-method" value="transfer" checked><span style="display:flex;flex-direction:column;gap:4px"><span style="font-weight:700;font-size:16px">Bank transfer<span class="tp-tag">Recommended</span></span><span class="tp-muted" style="font-size:14px;line-height:1.45">Send from any bank app. It confirms by itself, no receipt needed.</span></span></label>' +
      '<label class="tp-opt"><input type="radio" name="tp-method" value="card"><span style="display:flex;flex-direction:column;gap:4px"><span style="font-weight:700;font-size:16px">Card</span><span class="tp-muted" style="font-size:14px">Visa, Mastercard or Verve.</span></span></label></div>' +
      (errMsg ? '<p class="tp-err" role="alert">' + esc(friendly(errMsg) || 'Something went wrong. Please try again.') + '</p>' + (o ? '' : '<button type="button" class="tp-link" data-tp="retry">Try again</button>') : '') +
      '<div class="tp-foot"><button type="button" class="tp-btn" data-tp="pay"' + (o ? '' : ' disabled') + '>' + (o ? 'Pay ' + amount + ' by transfer' : (errMsg ? 'Waiting for your order' : '<span class="tp-spin" aria-hidden="true"></span>Loading your order…')) + '</button>' +
      '<p class="tp-muted" style="font-size:12px;line-height:1.5;margin:4px 4px 0">Payments go to DEE RECORDS and are processed securely by Flutterwave. We never see your card details.</p></div>';
    bind();
  }

  // ---------- screen 2: pay by bank transfer ----------
  function renderTransfer(msg, msgKind) {
    var a = state.account;
    inner.innerHTML = top(true) +
      '<div><h1 class="tp-h">Transfer ' + naira(a.amount) + '</h1><p class="tp-muted" style="font-size:14px;line-height:1.5;margin:6px 0 0"><b style="color:#ffd27a">Send exactly ' + naira(a.amount) + ', not more and not less.</b> A different amount is sent back to you automatically. This account number is for this payment only.</p></div>' +
      '<div class="tp-card" style="padding:6px 18px">' +
      '<div class="tp-row"><div><div class="tp-muted" style="font-size:12px">Account number</div><div class="tp-acct">' + esc(groupDigits(a.account_number)) + '</div></div><button type="button" class="tp-copy" data-tp="copy-acct">Copy</button></div>' +
      '<div class="tp-row"><span class="tp-muted">Bank</span><b style="font-size:15px;text-align:right">' + esc(a.bank || 'Shown in your bank app') + '</b></div>' +
      '<div class="tp-row"><span class="tp-muted">Paying to</span><b style="font-size:15px">DEE RECORDS</b></div>' +
      '<div class="tp-row"><div><div class="tp-muted">Amount</div><b class="tp-gold" style="font-size:17px">' + naira(a.amount) + '</b></div><button type="button" class="tp-copy" style="border-color:rgba(120,170,255,.28);color:#e8f0ff" data-tp="copy-amt">Copy</button></div></div>' +
      '<div class="tp-wait" aria-live="polite"><span class="tp-dot" aria-hidden="true"></span><div style="flex:1"><b style="font-size:15px">Waiting for your transfer</b><div class="tp-soft" style="font-size:13px">This page updates by itself when the money arrives.</div></div><b id="tp-left" style="color:#9cc8ff;font-size:16px" aria-label="Time left"></b></div>' +
      (msg ? '<p class="' + (msgKind === 'ok' ? 'tp-ok' : 'tp-err') + '" role="status">' + esc(msg) + '</p>' : '') +
      '<ol class="tp-ol"><li>Open your bank app and choose Transfer.</li><li>Send ' + naira(a.amount) + ' to the account above.</li><li>Come back here. No receipt needed.</li></ol>' +
      '<div class="tp-foot"><button type="button" class="tp-btn" data-tp="check">I\'ve sent the money</button><button type="button" class="tp-link" data-tp="card">Pay with card instead</button></div>';
    bind();
    tick();
  }
  function tick() {
    if (state.timer) clearInterval(state.timer);
    var show = function () {
      var el = document.getElementById('tp-left');
      var left = Math.max(0, Math.floor((new Date(state.account.expires_at).getTime() - Date.now()) / 1000));
      if (el) el.textContent = Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0');
      if (left <= 0) { clearInterval(state.timer); state.timer = null; renderExpired(); }
    };
    show();
    state.timer = setInterval(show, 1000);
    schedulePoll();
  }
  function schedulePoll() {
    if (state.poll) clearTimeout(state.poll);
    state.poll = setTimeout(async function () {
      if (!state || !state.account) return;
      try { var s = await call('status'); if (s.paid) return paid(s.transaction_id); } catch (_) {}
      schedulePoll();
    }, POLL_MS);
  }
  function renderExpired() {
    stopTimers();
    inner.innerHTML = top() +
      '<div><h1 class="tp-h">This account number has expired</h1><p class="tp-soft" style="margin:8px 0 0">If you already sent the money, wait a moment while we check. Otherwise, get a new account number.</p></div>' +
      '<div class="tp-foot"><button type="button" class="tp-btn" data-tp="check">Check my transfer</button><button type="button" class="tp-btn" style="background:#0c1d37;border:1px solid rgba(120,170,255,.28)" data-tp="pay">Get a new account number</button><button type="button" class="tp-link" data-tp="card">Pay with card instead</button></div>';
    bind();
  }

  function sparks() {
    var h = '';
    for (var i = 0; i < 12; i++) h += '<span class="tp-spark' + (i % 2 ? ' b' : '') + '" style="--a:' + (i * 30) + 'deg"></span>';
    return h;
  }
  // ---------- screen 3: payment received ----------
  function paid(transactionId) {
    stopTimers();
    var back = state && state.returnTo;
    var ret = (back ? back + (back.indexOf('?') >= 0 ? '&' : '?')
      : PORTAL ? location.pathname + '?tab=payments&artist_payment_return=1&' : RETURN_TO + (RETURN_TO.indexOf('?') >= 0 ? '&' : '?')) +
      'status=successful&tx_ref=' + encodeURIComponent(state.reference) +
      (transactionId ? '&transaction_id=' + encodeURIComponent(transactionId) : '');
    var amount = state.account ? state.account.amount : (state.order ? state.order.amount_kobo / 100 : 0);
    inner.innerHTML = top() +
      '<div class="tp-burst"><span class="tp-sring"></span><span class="tp-sring s2"></span>' + sparks() +
      '<div class="tp-tick" role="img" aria-label="Paid"><svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"></path></svg></div></div>' +
      '<div style="text-align:center"><h1 class="tp-h">Payment received</h1><div class="tp-gold" style="font-size:24px;font-weight:800;margin-top:8px">' + naira(amount) + '</div><p class="tp-soft" style="margin:10px auto 0;max-width:320px">Finishing up your order…</p></div>';
    try { sessionStorage.removeItem('turbo-pay'); } catch (_) {}
    setTimeout(function () { location.replace(ret); }, 2000);
  }

  async function act(what, btn) {
    if (what === 'retry') {
      renderChoose();
      call('order').then(function (o) { if (o.paid) return paid(null); state.order = o; if (!state.account) renderChoose(); }).catch(function (e) { if (!state.account) renderChoose(e.message); });
      return;
    }
    if (what === 'back') { stopTimers(); state.account = null; try { sessionStorage.removeItem('turbo-pay'); } catch (_) {} return renderChoose(); }
    if (what === 'close') return close(true);
    if (what === 'card') { stopTimers(); try { sessionStorage.removeItem('turbo-pay'); } catch (_) {} location.assign(state.link); return; }
    if (what === 'copy-acct' || what === 'copy-amt') {
      var text = what === 'copy-acct' ? state.account.account_number : String(state.account.amount);
      try { await navigator.clipboard.writeText(text); } catch (_) {}
      btn.textContent = 'Copied'; setTimeout(function () { btn.textContent = 'Copy'; }, 1600);
      return;
    }
    if (what === 'pay') {
      var picked = inner.querySelector('.tp-opt input:checked');
      if (picked && picked.value === 'card' && state.link) { stopTimers(); try { sessionStorage.removeItem('turbo-pay'); } catch (_) {} location.assign(state.link); return; }
      if (picked && picked.value === 'card') return act('card');
      btn.disabled = true; btn.innerHTML = '<span class="tp-spin" aria-hidden="true"></span>Getting your account number…';
      try {
        var acc = await call('transfer');
        if (acc.paid) return paid(null);
        state.account = acc;
        try { sessionStorage.setItem('turbo-pay', JSON.stringify({ reference: state.reference, link: state.link, label: state.label, returnTo: state.returnTo, account: acc })); } catch (_) {}
        renderTransfer();
      } catch (e) { renderChoose(e.message || 'Bank transfer is not available right now. Please pay with card.'); }
      return;
    }
    if (what === 'check') {
      btn.disabled = true; btn.innerHTML = '<span class="tp-spin" aria-hidden="true"></span>Checking…';
      try {
        var s = await call('status');
        if (s.paid) return paid(s.transaction_id);
        if (state.account && new Date(state.account.expires_at).getTime() > Date.now()) renderTransfer('Not received yet. Bank transfers can take a minute or two. We keep checking automatically.', 'err');
        else { btn.disabled = false; btn.textContent = 'Check my transfer'; }
      } catch (e) { btn.disabled = false; btn.textContent = 'I\'ve sent the money'; }
    }
  }

  function close(toPayments) {
    stopTimers();
    var onClose = state && state.onClose;
    try { sessionStorage.removeItem('turbo-pay'); } catch (_) {}
    if (wrap && wrap.parentNode) wrap.parentNode.removeChild(wrap);
    document.documentElement.style.overflow = '';
    state = null;
    // The order stays pending. On Riseroom, Payments & receipts shows it, with a way to pay again.
    if (toPayments && PORTAL) location.replace(location.pathname + '?tab=payments');
    if (toPayments && typeof onClose === 'function') { try { onClose(); } catch (_) {} }
  }

  async function open(opts) {
    if (!opts || !opts.reference || !opts.link) return false;
    if (!window.DEE_SUPABASE_URL || !window.DEE_SUPABASE_ANON_KEY) return false;
    stopTimers();
    state = { reference: String(opts.reference), link: String(opts.link), order: null, account: opts.account || null,
      label: opts.label ? String(opts.label).slice(0, 120) : '', onClose: opts.onClose || null,
      returnTo: /^\/[A-Za-z0-9_\-\/?=&.]*$/.test(String(opts.returnTo || '')) ? String(opts.returnTo) : '' };
    shell();
    if (!opts.resume) intro();
    if (state.account && new Date(state.account.expires_at).getTime() > Date.now()) { renderTransfer(); }
    else { state.account = null; renderChoose(); }
    try {
      var o = await call('order');
      if (o.paid) return paid(null);
      state.order = o;
      if (!state.account) renderChoose();
    } catch (e) {
      // TURBO Pay can't load this order: fall back to the normal Flutterwave page.
      if (e.status === 401 || e.status === 403 || e.status === 404 || e.status >= 500) {
        var link = (state && state.link) || opts.link;
        close(false);
        if (!opts.resume) location.assign(link);
        return true;
      }
      if (!state.account) renderChoose(e.message || 'retry');
    }
    return true;
  }

  window.TurboPay = {
    open: function (opts) {
      if (!opts || !opts.reference || !opts.link || !window.DEE_SUPABASE_URL || !window.DEE_SUPABASE_ANON_KEY) return false;
      try { open(opts); return true; } catch (_) { return false; }
    },
    // After someone closes TURBO Pay: show a message and a "Pay now" button that reopens the SAME order,
    // so pressing the form button again doesn't create a second order.
    again: function (el, opts, message) {
      if (!el || !opts) return;
      el.textContent = (message || 'Payment not finished. Your order is saved.') + ' ';
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = 'Pay now';
      b.style.cssText = 'margin:8px 0 0;min-height:44px;padding:0 18px;border-radius:12px;border:0;background:#2f72d9;color:#fff;font-weight:700;font-size:15px;cursor:pointer;display:inline-flex;align-items:center';
      b.onclick = function () {
        var again = {}; for (var k in opts) again[k] = opts[k];
        again.onClose = function () { window.TurboPay.again(el, opts, message); };
        el.textContent = 'Opening TURBO Pay…';
        if (!window.TurboPay.open(again)) location.assign(opts.link);
      };
      el.appendChild(b);
    }
  };

  // Resume a transfer that was waiting if the page was reloaded or the app was reopened.
  function resume() {
    var saved = null;
    try { saved = JSON.parse(sessionStorage.getItem('turbo-pay') || 'null'); } catch (_) {}
    if (saved && saved.reference && saved.link) { saved.resume = true; open(saved); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(resume, 600); });
  else setTimeout(resume, 600);
})();
