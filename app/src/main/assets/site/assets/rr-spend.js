/* Riseroom / DEE RECORDS: spend your balance (gifts, room requests and shoutouts, airtime and data sent by hand), add money with TURBO Pay,
   birthdays, "Your day" on Home, and song and campaign reports.
   Every naira is decided by the database (SQL_listener_spend.sql); this page only asks and shows. */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const ctx = () => window.DeePortalCtx;
  const db = () => ctx() && ctx().db;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const naira = (k) => '₦' + Math.round(Number(k || 0) / 100).toLocaleString('en-NG');
  const RISEROOM = /riseroom/i.test(location.hostname);
  const BRAND = RISEROOM ? 'Riseroom' : 'DEE RECORDS';
  const missing = (e) => /could not find the function|schema cache|does not exist|PGRST202/i.test(String((e && e.message) || e || ''));
  const say = (e) => { const m = String((e && e.message) || e || ''); return missing(e) ? 'This opens soon.' : ((window.deeSafeMsg ? window.deeSafeMsg(m) : m) || 'Something went wrong. Try again.'); };
  async function call(fn, args) { const r = await db().rpc(fn, args || {}); if (r.error) throw r.error; return r.data; }
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const fmtT = (v) => v ? new Date(v).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Lagos' }) : '';
  const fmtD = (v) => v ? new Date(v).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Africa/Lagos' }) : '';
  const dayName = (d, i, n) => i === n - 1 ? 'Today' : new Date(d + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'short' });

  // ---------- styles ----------
  const css = document.createElement('style');
  css.textContent = `
  .rs-sheet{position:fixed;inset:0;z-index:2147483400;display:block;color:#eef2fb;font-family:inherit}
  .rs-sheet .rs-bg{position:absolute;inset:0 0 -100vh;background:rgba(2,5,14,.62);opacity:0;transition:opacity .2s}
  .rs-sheet.on .rs-bg{opacity:1}
  .rs-pn{position:absolute;left:0;right:0;bottom:0;max-width:560px;margin:0 auto;max-height:88dvh;overflow:auto;-webkit-overflow-scrolling:touch;
    padding:10px 18px calc(20px + env(safe-area-inset-bottom,0px));border-radius:26px 26px 0 0;background:#131f45;border:1px solid #2c3d73;border-bottom:0;box-shadow:0 100vh 0 0 #131f45;
    transform:translateY(30px);opacity:0;transition:transform .28s cubic-bezier(.2,.8,.2,1),opacity .2s}
  .rs-sheet.on .rs-pn{transform:none;opacity:1}
  .rs-grip{width:44px;height:4px;border-radius:4px;background:#3a4a7a;margin:0 auto 12px}
  .rs-h{display:flex;justify-content:space-between;align-items:center;gap:10px}
  .rs-h h3{margin:0;font-size:19px;line-height:1.25}
  .rs-x{flex:none;background:rgba(255,255,255,.08);border:0;color:inherit;width:34px;height:34px;border-radius:50%;font-size:18px;cursor:pointer}
  .rs-s{margin:4px 0 12px;color:#a9b7d8;font-size:13.5px;line-height:1.45}
  .rs-amts{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:10px 0}
  .rs-amts.three{grid-template-columns:repeat(3,minmax(0,1fr))}
  .rs-amts button,.rs-nets button{min-height:52px;border-radius:14px;background:#0a1430;border:1px solid #2c3d73;color:#eef2fb;font-family:inherit;font-size:16px;font-weight:900;cursor:pointer;font-family:inherit}
  .rs-amts button.on,.rs-nets button.on{border:2px solid #e2bd65;background:#2b2140;color:#f3d98d}
  .rs-amts button:disabled{opacity:.35;cursor:not-allowed}
  .rs-nets{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:8px 0}
  .rs-nets button{min-height:44px;font-size:13.5px}
  .rs-split{border-radius:14px;background:#0a1430;padding:8px 12px;font-size:13.5px}
  .rs-split div{display:flex;justify-content:space-between;gap:10px;padding:5px 0}.rs-split span{color:#a9b7d8}
  .rs-go{display:block;width:100%;margin-top:14px;min-height:52px;border:0;border-radius:16px;background:linear-gradient(180deg,#ebc865,#c99a30);color:#15110a;font-family:inherit;font-size:16px;font-weight:900;cursor:pointer;font-family:inherit}
  .rs-go:disabled{opacity:.5;cursor:not-allowed}
  .rs-fine{text-align:center;font-size:12.5px;color:#a9b7d8;margin:9px 0 0;line-height:1.45}
  .rs-msg{min-height:18px;margin:8px 0 0;font-size:13.5px;color:#ffb3a1;text-align:center}
  .rs-in{width:100%;box-sizing:border-box;min-height:48px;border-radius:14px;background:#0a1430;border:1px solid #2c3d73;color:#eef2fb;padding:12px 14px;font-size:16px;font-family:inherit}
  .rs-in:focus{outline:2px solid rgba(226,189,101,.55);border-color:transparent}
  textarea.rs-in{min-height:96px;resize:none}
  .rs-lab{display:block;font-size:13px;color:#a9b7d8;margin:12px 0 6px}
  .rs-songs{max-height:42dvh;overflow:auto;margin-top:8px}
  .rs-song{display:flex;align-items:center;gap:10px;width:100%;padding:9px 8px;border:0;border-radius:12px;background:none;color:inherit;font:inherit;text-align:left;cursor:pointer}
  .rs-song+.rs-song{border-top:1px solid #1f2c58}
  .rs-song img{flex:none;width:42px;height:42px;border-radius:10px;object-fit:cover;background:#0a1430}
  .rs-song span{flex:1;min-width:0;font-weight:700;font-size:14.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .rs-song small{display:block;font-weight:500;color:#a9b7d8;font-size:12.5px;overflow:hidden;text-overflow:ellipsis}
  .rs-song.on{background:#1b2a58}.rs-song.on:after{content:"Picked";flex:none;font-size:12px;font-weight:800;color:#15110a;background:#e2bd65;border-radius:999px;padding:5px 10px}
  .rs-done{text-align:center;padding:10px 0 4px}.rs-done .ck{width:68px;height:68px;margin:0 auto 10px;border-radius:50%;display:grid;place-items:center;font-size:32px;background:rgba(127,211,158,.14);border:2px solid #7fd39e}
  .rs-done h3{margin:0 0 6px}.rs-done p{margin:0;color:#a9b7d8;font-size:14px;line-height:1.45}
  .rs-plan{display:flex;justify-content:space-between;align-items:center;gap:10px;width:100%;padding:12px;border-radius:14px;border:1px solid #2c3d73;background:#0a1430;color:inherit;font:inherit;text-align:left;cursor:pointer;margin-top:8px}
  .rs-plan b{font-size:14.5px}.rs-plan small{display:block;color:#a9b7d8;font-size:12px}.rs-plan em{flex:none;font-style:normal;font-weight:900}
  .rs-plan.on{border:2px solid #e2bd65;background:#2b2140}
  .rs-seg{display:grid;grid-template-columns:1fr 1fr;gap:4px;padding:4px;border-radius:14px;background:#0a1430;border:1px solid #24315e;margin:2px 0 10px}
  .rs-seg button{min-height:40px;border:0;border-radius:10px;background:none;color:#a9b7d8;font-family:inherit;font-size:14.5px;font-weight:800;cursor:pointer}
  .rs-seg button.on{background:#2b2140;color:#f3d98d;box-shadow:inset 0 0 0 1px #e2bd65}
  .rs-wait{display:flex;gap:10px;align-items:flex-start;border-radius:16px;padding:11px 12px;background:#2b2140;border:1px solid #5a4a86;font-size:13.5px;margin:0 0 10px}
  .rs-wait .ic{font-size:20px;flex:none;line-height:1.2}.rs-wait span{flex:1;min-width:0}.rs-wait b{display:block;font-size:14px}.rs-wait small{display:block;color:#d9c6ef;font-size:12.5px;margin-top:2px;line-height:1.4}
  .rs-wait.ok{background:rgba(127,211,158,.1);border-color:rgba(127,211,158,.45)}.rs-wait.ok small{color:#bfe9cf}
  .rs-row .in{color:#7fd39e}
  /* wallet card */
  #rsWallet h3{margin:0;font-size:16px}#rsWallet .rs-sub{margin:3px 0 12px;opacity:.75;font-size:13px}
  .rs-tiles{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
  .rs-tile{display:block;text-align:left;border-radius:16px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.09);padding:12px;color:inherit;font:inherit;cursor:pointer;min-width:0}
  .rs-tile .e{font-size:22px;line-height:1}.rs-tile b{display:block;font-size:15px;margin-top:6px}.rs-tile small{display:block;opacity:.7;font-size:12px;margin-top:2px}
  .rs-chip{display:inline-block;margin:0 0 10px;font-size:12.5px;padding:6px 11px;border-radius:999px;background:rgba(176,107,208,.16);border:1px solid rgba(176,107,208,.5);color:#f0c8ff}
  .rs-list{margin-top:12px}.rs-list h4{margin:0 0 4px;font-size:14px;opacity:.85}
  .rs-row{display:flex;justify-content:space-between;gap:10px;padding:9px 0;border-bottom:1px solid rgba(255,255,255,.06);font-size:14px}
  .rs-row:last-child{border-bottom:0}.rs-row small{display:block;opacity:.65;font-size:12px;margin-top:2px}.rs-row b{flex:none}
  .rs-more{background:none;border:0;color:#d9b65d;font-family:inherit;font-size:13px;font-weight:700;cursor:pointer;padding:6px 0 0;font-family:inherit}
  /* your day */
  #rsDay{border-radius:22px;padding:16px;background:linear-gradient(160deg,#1a2a5c,#101a3d);border:1px solid #2f4180;color:#eef2fb;margin:0 0 14px}
  #rsDay .t{display:flex;justify-content:space-between;align-items:baseline;gap:8px}#rsDay .t b{font-size:17px}#rsDay .t span{font-size:12.5px;color:#a9b7d8}
  #rsDay .big{font-size:34px;font-weight:900;margin:6px 0 0;color:#f3d98d;letter-spacing:-.02em}#rsDay .sub{font-size:13px;color:#cfd8f0}
  .rs-g3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:12px}
  .rs-g3 div{border-radius:14px;background:rgba(5,10,30,.45);padding:10px 6px;text-align:center;min-width:0}
  .rs-g3 b{display:block;font-size:18px}.rs-g3 small{display:block;font-size:11.5px;color:#a9b7d8;margin-top:2px}.rs-g3 em{display:block;font-style:normal;font-size:12px;color:#8fe3b5;font-weight:700;margin-top:3px}
  .rs-bars{display:flex;align-items:flex-end;gap:7px;height:80px;margin:14px 2px 22px}
  .rs-bars div{flex:1;min-height:4px;border-radius:6px 6px 2px 2px;background:#2f4180;position:relative}
  .rs-bars div.now{background:#e2bd65}
  .rs-bars div span{position:absolute;bottom:-18px;left:-4px;right:-4px;text-align:center;font-size:10.5px;color:#a9b7d8}
  .rs-goal{border-radius:14px;background:rgba(5,10,30,.45);padding:10px 12px;font-size:13px}
  .rs-goal .p{height:7px;border-radius:9px;background:#22305e;margin-top:7px;overflow:hidden}.rs-goal .p i{display:block;height:100%;background:linear-gradient(90deg,#c99a30,#f0d991)}
  .rs-daysum{border-radius:22px;padding:16px;background:linear-gradient(160deg,#1a2a5c,#101a3d);border:1px solid #2f4180;color:#eef2fb}
  .rs-daysum .t{display:flex;justify-content:space-between;align-items:baseline;gap:8px}.rs-daysum .t b{font-size:17px}.rs-daysum .t span{font-size:12.5px;color:#a9b7d8}
  .rs-daysum .big{font-size:34px;font-weight:900;margin:6px 0 0;color:#f3d98d;letter-spacing:-.02em}.rs-daysum .sub{font-size:13px;color:#cfd8f0}
  .rs-lim{border-radius:14px;background:rgba(5,10,30,.45);padding:10px 12px;font-size:13px;margin-top:8px}
  .rs-lim .h{display:flex;justify-content:space-between;gap:8px}.rs-lim .h span{color:#a9b7d8}
  .rs-lim .p{height:7px;border-radius:9px;background:#22305e;margin:7px 0 8px;overflow:hidden}.rs-lim .p i{display:block;height:100%;background:linear-gradient(90deg,#3ddc84,#9fe8c4)}
  .rs-lim .g{display:flex;flex-wrap:wrap;gap:6px 12px;font-size:12px;color:#cfd8f0}.rs-lim .g b{color:#fff}
  .rs-lim small{display:block;margin-top:6px;color:#a9b7d8;font-size:12px}
  /* reports */
  .rs-kp{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:10px}
  .rs-kp div{border-radius:16px;background:#0a1430;border:1px solid #24315e;padding:12px}
  .rs-kp b{display:block;font-size:22px}.rs-kp small{color:#a9b7d8;font-size:12px}
  .rs-prog{border-radius:16px;background:#0a1430;border:1px solid #24315e;padding:12px;font-size:13.5px;margin-top:10px}
  .rs-prog .p{height:9px;border-radius:9px;background:#22305e;margin:8px 0 4px;overflow:hidden}.rs-prog .p i{display:block;height:100%;background:linear-gradient(90deg,#3ddc84,#9fe8c4)}
  .rs-legend{display:flex;gap:14px;font-size:12px;color:#a9b7d8;margin-top:4px}.rs-legend i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:5px;vertical-align:-1px}
  .rs-rep{display:flex;justify-content:space-between;align-items:center;gap:10px;width:100%;padding:12px 0;border:0;border-bottom:1px solid rgba(255,255,255,.07);background:none;color:inherit;font:inherit;text-align:left;cursor:pointer}
  .rs-rep:last-child{border-bottom:0}.rs-rep b{display:block;font-size:15px}.rs-rep small{display:block;opacity:.7;font-size:12.5px;margin-top:2px}.rs-rep em{flex:none;font-style:normal;color:#d9b65d;font-weight:800;font-size:13px}
  /* song reports card */
  .rs-srh{display:flex;justify-content:space-between;align-items:baseline;gap:10px}.rs-srh h3{margin:0;font-size:17px}.rs-srh span{font-size:12.5px;opacity:.65}
  .rs-srt{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin:12px 0 6px}
  .rs-srt div{border-radius:14px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.07);padding:9px 4px;text-align:center;min-width:0}
  .rs-srt b{display:block;font-size:17px;line-height:1.1}.rs-srt small{display:block;font-size:11px;opacity:.65;margin-top:2px}
  .rs-srt .up b{color:#7fd39e}
  .rs-srl{display:grid}.rs-srl[hidden]{display:none}
  .rs-sr{display:flex;align-items:center;gap:10px;width:100%;padding:11px 0;border:0;border-bottom:1px solid rgba(255,255,255,.07);background:none;color:inherit;font:inherit;text-align:left;cursor:pointer}
  .rs-sr .rk{flex:none;width:26px;height:26px;border-radius:9px;display:grid;place-items:center;font-size:12.5px;font-weight:800;background:rgba(217,182,93,.14);color:#e2bd65}
  .rs-sr .bd{flex:1;min-width:0;display:grid;gap:4px}
  .rs-sr .bd b{font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.rs-sr .bd b i{font-style:normal;font-weight:500;font-size:12px;opacity:.6}
  .rs-sr .st{display:flex;gap:12px;font-size:12.5px;opacity:.8}
  .rs-sr .br{display:block;height:4px;border-radius:9px;background:rgba(255,255,255,.07);overflow:hidden}.rs-sr .br i{display:block;height:100%;border-radius:9px;background:linear-gradient(90deg,#c99a30,#f0d991)}
  .rs-sr .wk{flex:none;text-align:right;font-weight:900;font-size:15px;color:#7fd39e;min-width:58px}
  .rs-sr .wk small{display:block;font-size:11px;font-weight:600;opacity:.75}
  .rs-sr .wk.none{color:#e2bd65;font-size:13px}
  .rs-srall{display:block;width:100%;margin-top:10px;min-height:44px;border-radius:14px;border:1px solid rgba(217,182,93,.4);background:rgba(217,182,93,.08);color:#f0d991;font-family:inherit;font-size:14px;font-weight:800;cursor:pointer}
  .rs-srn{margin:10px 0 0;font-size:12.5px;opacity:.6;text-align:center}
  /* birthdays */
  .rs-bday{display:flex;gap:10px;align-items:center;border-radius:16px;padding:11px 12px;background:linear-gradient(90deg,#3b1d48,#2a1d3f);border:1px solid #b06bd0;font-size:13.5px;color:#f6ecff;margin:0 0 12px}
  .rs-bday .ic{font-size:22px;flex:none}.rs-bday span{flex:1;min-width:0}.rs-bday small{display:block;color:#d9c6ef;font-size:12.5px}
  .rs-bday button{flex:none;padding:8px 12px;border-radius:999px;border:0;background:#e2bd65;color:#15110a;font-family:inherit;font-size:12.5px;font-weight:800;cursor:pointer;font-family:inherit}
  .rs-bdsel{display:grid;grid-template-columns:1fr 1.5fr;gap:8px;margin-top:10px}
  .rs-giftrel{display:flex;justify-content:center;margin:12px 0 4px}
  .rs-giftrel button{min-height:48px;padding:0 22px;border-radius:999px;border:1px solid #e2bd65;background:#2b2140;color:#f3d98d;font-family:inherit;font-size:15px;font-weight:800;cursor:pointer;font-family:inherit}
  `;
  document.head.appendChild(css);

  // ---------- bottom sheet (lives on <body> so it sits above everything, also the music room) ----------
  let openSheet = null;
  function close() {
    if (!openSheet) return;
    const w = openSheet; openSheet = null;
    try { const a = document.activeElement; if (a && w.contains(a) && a.blur) a.blur(); } catch (_) {}   // closes the phone keyboard and its bar
    w.classList.remove('on');
    if (w._vv && window.visualViewport) { visualViewport.removeEventListener('resize', w._vv); visualViewport.removeEventListener('scroll', w._vv); }
    setTimeout(() => w.remove(), 220);
  }
  function sheet(title, body) {
    close();
    const w = document.createElement('div');
    w.className = 'rs-sheet';
    w.innerHTML = '<div class="rs-bg" data-rsx></div><div class="rs-pn" role="dialog" aria-modal="true" aria-label="' + esc(title) + '"><div class="rs-grip"></div>' +
      '<div class="rs-h"><h3>' + esc(title) + '</h3><button type="button" class="rs-x" data-rsx aria-label="Close">×</button></div><div class="rs-body">' + body + '</div></div>';
    document.body.appendChild(w);
    w.addEventListener('click', (e) => { if (e.target.closest('[data-rsx]')) close(); });
    // Keep the sheet above the phone keyboard
    const pn = w.querySelector('.rs-pn');
    w._vv = () => { const vv = window.visualViewport; if (!vv) return; pn.style.bottom = Math.max(0, window.innerHeight - vv.height - vv.offsetTop) + 'px'; };
    if (window.visualViewport) { visualViewport.addEventListener('resize', w._vv); visualViewport.addEventListener('scroll', w._vv); }
    openSheet = w;
    requestAnimationFrame(() => w.classList.add('on'));
    return pn.querySelector('.rs-body');
  }
  function done(box, icon, title, text) {
    box.innerHTML = '<div class="rs-done"><div class="ck">' + icon + '</div><h3>' + esc(title) + '</h3><p>' + esc(text) + '</p></div><button type="button" class="rs-go" data-rsx>Done</button>';
  }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && openSheet) close(); });

  // ---------- balance summary ----------
  let SUM = null, sumAt = 0;
  async function summary(force) {
    if (!db()) throw new Error('Sign in first.');
    if (!force && SUM && Date.now() - sumAt < 20000) return SUM;
    SUM = await call('dee_balance_summary'); sumAt = Date.now();
    return SUM;
  }
  function spent() { sumAt = 0; try { document.dispatchEvent(new CustomEvent('rr:spent')); } catch (_) {} }

  // ---------- gift an artist ----------
  async function gift(o) {
    o = o || {};
    const name = o.name || 'this artist';
    const box = sheet('🎁 Gift ' + name, '<p class="rs-s">Loading your balance…</p>');
    let s; try { s = await summary(true); } catch (e) { box.innerHTML = '<p class="rs-msg">' + esc(say(e)) + '</p>'; return; }
    const fee = Number(s.gift_fee_bps || 1000) / 10000, hold = Number(s.gift_hold_days || 7);
    const daily = Number(s.gift_daily_kobo || 0);
    const left = daily > 0 ? Math.max(0, daily - Number(s.gifted_today_kobo || 0)) : Infinity;   // 0 = no daily limit
    const AM = [5000, 10000, 20000, 50000, 100000, 200000];
    const can = Math.min(left, s.spendable_kobo);
    let pick = can >= 10000 ? 10000 : 5000;
    box.innerHTML = '<p class="rs-s">' + esc(o.birthday ? 'It\'s ' + name + '\'s birthday today. Send some love.' : o.title ? 'Show love for “' + o.title + '”.' + (o.room ? ' Everyone in the room sees your gift.' : '') : 'Show love for their music.') + '</p>' +
      '<div class="rs-amts three">' + AM.map((a) => '<button type="button" data-a="' + a + '"' + (a > left ? ' disabled' : '') + '>' + naira(a) + '</button>').join('') + '</div>' +
      '<input class="rs-in" id="rsGOther" type="text" inputmode="numeric" autocomplete="off" placeholder="Or type an amount, like 3000" aria-label="Other gift amount in naira" style="margin-bottom:10px">' +
      '<div class="rs-split"><div><span>From your balance</span><b id="rsGFrom"></b></div><div><span>' + esc(name) + ' gets</span><b id="rsGGets"></b></div><div><span>' + BRAND + ' keeps</span><b id="rsGKeep"></b></div></div>' +
      '<button type="button" class="rs-go" id="rsGGo"></button><p class="rs-msg" id="rsGMsg" role="status"></p>' +
      '<p class="rs-fine">Your balance: ' + naira(s.spendable_kobo) + '. The artist gets their share after ' + hold + ' days' + (daily > 0 ? '. Up to ' + naira(daily) + ' a day' : '') + '. Gifts can\'t be undone.</p>';
    const paint = () => {
      box.querySelectorAll('[data-a]').forEach((b) => b.classList.toggle('on', Number(b.dataset.a) === pick));
      const keep = Math.round(pick * fee);
      $('rsGFrom').textContent = naira(pick); $('rsGGets').textContent = naira(pick - keep); $('rsGKeep').textContent = naira(keep) + ' (' + Math.round(fee * 100) + '%)';
      const go = $('rsGGo'); go.textContent = 'Send ' + naira(pick) + ' gift'; go.disabled = pick > s.spendable_kobo || pick > left;
      go.disabled = go.disabled || pick < 5000 || pick > 10000000;
      $('rsGMsg').textContent = left < 5000 ? 'You\'ve reached today\'s gift limit. Try again tomorrow.' : pick < 5000 ? 'The smallest gift is ₦50.' : pick > 10000000 ? 'The biggest gift is ₦100,000.' : pick > s.spendable_kobo ? 'Your balance is ' + naira(s.spendable_kobo) + '. Pick a smaller gift.' : '';
    };
    box.querySelectorAll('[data-a]').forEach((b) => { b.onclick = () => { pick = Number(b.dataset.a); $('rsGOther').value = ''; paint(); }; });
    $('rsGOther').addEventListener('input', () => {
      const v = Math.floor(Number(String($('rsGOther').value).replace(/[^\d]/g, '')) || 0);
      if (!v) { pick = can >= 10000 ? 10000 : 5000; paint(); return; }
      pick = v * 100; paint();
    });
    paint();
    $('rsGGo').onclick = async () => {
      const go = $('rsGGo'); go.disabled = true; go.textContent = 'Sending…'; $('rsGMsg').textContent = '';
      try {
        const r = await call('dee_gift_artist', { p_amount_kobo: pick, p_song: o.song || null, p_artist: o.artist || null, p_room: !!o.room });
        spent();
        done(box, '🎁', 'Gift sent', (r.name || name) + ' gets ' + naira(r.artist_kobo) + ' in ' + hold + ' days. Your balance is now ' + naira(r.balance_kobo) + '.');
        if (o.onDone) o.onDone(r);
      } catch (e) { $('rsGMsg').textContent = say(e); paint(); }
    };
  }

  // ---------- music room: request a song ----------
  async function requestSong(o) {
    const box = sheet('🎶 Request a song', '<p class="rs-s">Loading…</p>');
    let s; try { s = await summary(true); } catch (e) { box.innerHTML = '<p class="rs-msg">' + esc(say(e)) + '</p>'; return; }
    const price = Number(s.request_kobo || 5000);
    const songs = (o.songs || []).slice();
    const artOf = (x) => (o.arts && o.arts[x.song_id]) || x.artwork_url || o.fallbackArt || '';
    let pick = null;
    box.innerHTML = '<p class="rs-s">It plays next for everyone in the room' + (o.waiting ? '. ' + o.waiting + (o.waiting === 1 ? ' request is' : ' requests are') + ' waiting.' : '.') + '</p>' +
      '<label class="rs-lab" for="rsRQ">Search songs</label><input class="rs-in" id="rsRQ" placeholder="Song or artist" autocomplete="off">' +
      '<div class="rs-songs" id="rsRList"></div>' +
      '<button type="button" class="rs-go" id="rsRGo" disabled>Pick a song</button><p class="rs-msg" id="rsRMsg" role="status"></p>' +
      '<p class="rs-fine">Paid from your balance (' + naira(s.spendable_kobo) + '). Nothing is charged to your card.</p>';
    const list = $('rsRList');
    const paint = () => {
      const q = $('rsRQ').value.trim().toLowerCase();
      const rows = songs.filter((x) => !q || (String(x.song_title || '') + ' ' + String(x.artist_name || '')).toLowerCase().includes(q)).slice(0, 80);
      list.innerHTML = rows.map((x) => '<button type="button" class="rs-song' + (pick === x.song_id ? ' on' : '') + '" data-s="' + esc(x.song_id) + '"><img alt="" data-art="' + esc(x.song_id) + '" src="' + esc(artOf(x)) + '"><span>' + esc(x.song_title || 'Song') + '<small>' + esc(x.artist_name || '') + '</small></span></button>').join('') || '<p class="rs-s">No songs match.</p>';
      list.querySelectorAll('img').forEach((im) => { im.onerror = () => { im.onerror = null; if (o.fallbackArt) im.src = o.fallbackArt; }; });
      const go = $('rsRGo'); go.disabled = !pick || price > s.spendable_kobo; go.textContent = pick ? 'Request for ' + naira(price) : 'Pick a song';
      if (price > s.spendable_kobo) $('rsRMsg').textContent = 'Your balance is ' + naira(s.spendable_kobo) + '. A request costs ' + naira(price) + '.';
    };
    list.addEventListener('click', (e) => { const b = e.target.closest('[data-s]'); if (!b) return; pick = b.dataset.s; paint(); });
    // Cover art for every song in the list (60 at a time), then show each one as it arrives.
    loadArts(songs.map((x) => x.song_id).filter((id) => o.arts && o.arts[id] === undefined && !songs.find((x) => x.song_id === id && x.artwork_url)), o.arts)
      .then(() => { list.querySelectorAll('img[data-art]').forEach((im) => { const x = songs.find((y) => String(y.song_id) === im.dataset.art); const u = x && artOf(x); if (u && im.getAttribute('src') !== u) im.src = u; }); })
      .catch(() => {});
    $('rsRQ').addEventListener('input', paint);
    paint();
    $('rsRGo').onclick = async () => {
      const go = $('rsRGo'); go.disabled = true; go.textContent = 'Requesting…'; $('rsRMsg').textContent = '';
      try {
        if (o.before) await o.before();
        const r = await call('dee_room_request_song', { p_song: pick });
        spent(); close();
        if (o.onDone) o.onDone(r, songs.find((x) => x.song_id === pick));
      } catch (e) { $('rsRMsg').textContent = say(e); paint(); }
    };
  }

  async function loadArts(ids, into) {
    if (!ids.length || !into) return;
    const { data } = await db().auth.getSession();
    const tk = data && data.session && data.session.access_token; if (!tk) return;
    for (let i = 0; i < ids.length; i += 60) {
      const part = ids.slice(i, i + 60);
      try {
        const res = await fetch(String(window.DEE_SUPABASE_URL || '').replace(/\/$/, '') + '/functions/v1/song-preview?arts=' + encodeURIComponent(part.join(',')),
          { headers: { Authorization: 'Bearer ' + tk, apikey: window.DEE_SUPABASE_ANON_KEY } });
        const out = await res.json().catch(() => ({}));
        const arts = (out && out.arts) || {};
        part.forEach((id) => { if (into[id] === undefined || arts[id]) into[id] = arts[id] || ''; });
      } catch (_) { /* keep the Riseroom cover for these */ }
    }
  }

  // ---------- music room: shoutout ----------
  async function shoutout(o) {
    o = o || {};
    const box = sheet('📌 Shoutout', '<p class="rs-s">Loading…</p>');
    let s; try { s = await summary(true); } catch (e) { box.innerHTML = '<p class="rs-msg">' + esc(say(e)) + '</p>'; return; }
    const price = Number(s.shoutout_kobo || 10000), mins = Number(s.shoutout_minutes || 10);
    box.innerHTML = '<p class="rs-s">Your message stays pinned at the top of the room chat for ' + mins + ' minutes.</p>' +
      '<label class="rs-lab" for="rsSText">Your shoutout</label><textarea class="rs-in" id="rsSText" maxlength="140" placeholder="Happy birthday Tobi! This room is for you 🎉">' + esc(o.text || '') + '</textarea>' +
      '<p class="rs-fine" style="text-align:right;margin-top:6px"><span id="rsSN">0</span> / 140 · No links or phone numbers</p>' +
      '<button type="button" class="rs-go" id="rsSGo">Pin it for ' + naira(price) + '</button><p class="rs-msg" id="rsSMsg" role="status"></p>' +
      '<p class="rs-fine">Paid from your balance (' + naira(s.spendable_kobo) + '). If another shoutout is pinned, yours goes up next.</p>';
    const t = $('rsSText'), n = $('rsSN');
    const upd = () => { n.textContent = t.value.length; };
    t.addEventListener('input', upd); upd();
    if (price > s.spendable_kobo) { $('rsSGo').disabled = true; $('rsSMsg').textContent = 'Your balance is ' + naira(s.spendable_kobo) + '. A shoutout costs ' + naira(price) + '.'; }
    $('rsSGo').onclick = async () => {
      const text = t.value.trim();
      if (!text) { $('rsSMsg').textContent = 'Type your shoutout first.'; t.focus(); return; }
      const go = $('rsSGo'); go.disabled = true; go.textContent = 'Pinning…'; $('rsSMsg').textContent = '';
      try {
        if (o.before) await o.before();
        const r = await call('dee_room_shoutout', { p_body: text });
        spent(); close();
        if (o.onDone) o.onDone(r);
      } catch (e) { $('rsSMsg').textContent = say(e); go.disabled = false; go.textContent = 'Pin it for ' + naira(price); }
    };
  }

  // ---------- airtime and data ----------
  const NETS = [['mtn', 'MTN'], ['glo', 'Glo'], ['airtel', 'Airtel'], ['9mobile', '9mobile']];
  const PREFIX = {
    mtn: ['0803', '0806', '0703', '0706', '0813', '0816', '0810', '0814', '0903', '0906', '0913', '0916', '0704', '07025', '07026'],
    glo: ['0805', '0807', '0705', '0815', '0811', '0905', '0915'],
    airtel: ['0802', '0808', '0708', '0812', '0701', '0902', '0901', '0904', '0907', '0912', '0911'],
    '9mobile': ['0809', '0818', '0817', '0909', '0908']
  };
  const cleanPhone = (v) => { let d = String(v || '').replace(/\D/g, ''); if (/^234\d{10}$/.test(d)) d = '0' + d.slice(3); return d; };
  const guessNet = (p) => { p = cleanPhone(p); let best = ''; Object.keys(PREFIX).forEach((k) => PREFIX[k].forEach((x) => { if (p.startsWith(x) && x.length > best.length) best = k + '|' + x; })); return best.split('|')[0] || ''; };
  const netName = (k) => (NETS.find((x) => x[0] === String(k || '').toLowerCase()) || [0, String(k || '').toUpperCase()])[1];
  const left = (iso) => { const ms = new Date(iso) - Date.now(); if (ms <= 0) return 'any moment now'; const m = Math.ceil(ms / 60000); return m >= 60 ? '1 hour' : m + ' min'; };
  // Airtime and data are sent by hand by Riseroom. If they aren't sent within the hour, the money comes back by itself.
  async function topup(kind) {
    let isData = kind === 'data';
    const box = sheet(isData ? '📶 Get data' : '📱 Get airtime', '<p class="rs-s">Loading…</p>');
    let s; try { s = await summary(true); } catch (e) { box.innerHTML = '<p class="rs-msg">' + esc(say(e)) + '</p>'; return; }
    if (!s.topup_enabled) {
      box.innerHTML = '<p class="rs-s">Airtime and data from your balance are paused right now. Check back soon.</p><button type="button" class="rs-go" data-rsx>OK</button>';
      return;
    }
    const mins = Number(s.topup_minutes || 60);
    const w = (s.waiting || [])[0];
    if (w) {
      box.innerHTML = '<div class="rs-wait"><span class="ic">⏳</span><span><b>' + naira(w.amount_kobo) + ' ' + esc(netName(w.network)) + ' ' + esc(w.kind) + ' to ' + esc(w.phone) + '</b>' +
        '<small>Being sent. If it isn\'t sent in ' + esc(left(w.expires_at)) + ', your ' + naira(w.amount_kobo) + ' comes back by itself.</small></span></div>' +
        '<p class="rs-fine">You can ask for another one when this one is done.</p><button type="button" class="rs-go" data-rsx>OK</button>';
      return;
    }
    const max = Math.min(Number(s.topup_max_kobo || 30000), Number(s.topup_left_kobo || 0));
    let phone = s.last_phone || ((ctx() && ctx().account && ctx().account.phone) || '');
    let net = String(s.last_network || '').toLowerCase() || guessNet(phone), amt = 0;
    const AM = [10000, 20000, 30000].filter((a) => a >= Number(s.topup_min_kobo || 10000));
    box.innerHTML = '<div class="rs-seg" id="rsTK"><button type="button" data-k="airtime">Airtime</button><button type="button" data-k="data">Data</button></div>' +
      '<p class="rs-s">From your earnings: <b>' + naira(s.ready_kobo) + '</b> ready. Earnings are ready 24 hours after you earn them. Up to ' + naira(s.topup_daily_kobo) + ' a day' + (Number(s.topup_left_kobo) < Number(s.topup_daily_kobo) ? ' (' + naira(s.topup_left_kobo) + ' left today)' : '') + '.</p>' +
      '<label class="rs-lab" for="rsTP">Phone number</label><input class="rs-in" id="rsTP" type="tel" inputmode="tel" autocomplete="tel" placeholder="0803 123 4567" value="' + esc(phone) + '">' +
      '<div class="rs-nets" id="rsTN">' + NETS.map(([k, l]) => '<button type="button" data-n="' + k + '">' + l + '</button>').join('') + '</div>' +
      '<span class="rs-lab" id="rsTAL">Amount</span><div class="rs-amts three" id="rsTA">' + AM.map((a) => '<button type="button" data-a="' + a + '"' + (a > max ? ' disabled' : '') + '>' + naira(a) + '</button>').join('') + '</div>' +
      '<button type="button" class="rs-go" id="rsTGo" disabled>Pick an amount</button><p class="rs-msg" id="rsTMsg" role="status"></p>' +
      '<p class="rs-fine">We send it by hand. If it isn\'t sent within ' + (mins === 60 ? '1 hour' : mins + ' minutes') + ', the money goes back to your balance by itself.</p>';
    const go = $('rsTGo'), msg = $('rsTMsg');
    const paint = () => {
      box.querySelectorAll('[data-k]').forEach((b) => b.classList.toggle('on', (b.dataset.k === 'data') === isData));
      box.querySelectorAll('[data-n]').forEach((b) => b.classList.toggle('on', b.dataset.n === net));
      box.querySelectorAll('[data-a]').forEach((b) => b.classList.toggle('on', Number(b.dataset.a) === amt));
      $('rsTAL').textContent = isData ? 'Data worth' : 'Amount';
      go.disabled = !amt || !net || amt > s.ready_kobo || amt > max;
      go.textContent = !net ? 'Pick your network' : !amt ? 'Pick an amount' : 'Get ' + naira(amt) + ' ' + netName(net) + (isData ? ' data' : ' airtime');
      msg.textContent = amt && amt > s.ready_kobo ? 'You have ' + naira(s.ready_kobo) + ' in earnings ready to use. Added money can\'t be used for airtime or data.' : max < Number(s.topup_min_kobo || 10000) ? 'You\'ve reached today\'s limit. Try again tomorrow.' : '';
    };
    $('rsTP').addEventListener('input', () => { const g = guessNet($('rsTP').value); if (g) net = g; paint(); });
    box.querySelectorAll('[data-k]').forEach((b) => { b.onclick = () => { isData = b.dataset.k === 'data'; box.closest('.rs-pn').querySelector('.rs-h h3').textContent = isData ? '📶 Get data' : '📱 Get airtime'; paint(); }; });
    box.querySelectorAll('[data-n]').forEach((b) => { b.onclick = () => { net = b.dataset.n; paint(); }; });
    box.querySelectorAll('[data-a]').forEach((b) => { b.onclick = () => { amt = Number(b.dataset.a); paint(); }; });
    paint();
    go.onclick = async () => {
      const p = cleanPhone($('rsTP').value);
      if (!/^0[789][01]\d{8}$/.test(p)) { msg.textContent = 'Enter a Nigerian phone number, like 0803 123 4567.'; $('rsTP').focus(); return; }
      go.disabled = true; go.textContent = 'Sending your request…'; msg.textContent = '';
      try {
        await call('dee_topup_request', { p_kind: isData ? 'data' : 'airtime', p_network: net, p_phone: p, p_amount_kobo: amt });
        spent();
        done(box, '⏳', 'Request sent', naira(amt) + ' ' + netName(net) + (isData ? ' data' : ' airtime') + ' will be sent to ' + p + ' within ' + (mins === 60 ? '1 hour' : mins + ' minutes') + '. If it isn\'t, your ' + naira(amt) + ' comes back by itself. We\'ll let you know.');
      } catch (e) { paint(); msg.textContent = say(e); }
    };
  }

  // ---------- add money with TURBO Pay ----------
  const ADD_FEE = 50;   // checkout fee in naira (same as promotions)
  async function addMoney() {
    const box = sheet('Add money', '<p class="rs-s">Loading…</p>');
    let s; try { s = await summary(true); } catch (e) { box.innerHTML = '<p class="rs-msg">' + esc(say(e)) + '</p>'; return; }
    const MIN = Number(s.deposit_min_kobo || 50000) / 100, MAX = Number(s.deposit_max_kobo || 10000000) / 100;
    const QUICK = [500, 1000, 2000, 5000].filter((v) => v >= MIN && v <= MAX);
    let amt = QUICK[1] || QUICK[0] || MIN;
    box.innerHTML = '<p class="rs-s">Pay with TURBO Pay. The money is in your wallet as soon as the payment is confirmed.</p>' +
      '<div class="rs-amts" id="rsAA">' + QUICK.map((v) => '<button type="button" data-v="' + v + '">₦' + v.toLocaleString('en-NG') + '</button>').join('') + '</div>' +
      '<label class="rs-lab" for="rsAI">Or type an amount</label><input class="rs-in" id="rsAI" type="number" inputmode="numeric" min="' + MIN + '" max="' + MAX + '" step="1" placeholder="₦' + MIN.toLocaleString('en-NG') + ' or more">' +
      '<div class="rs-split" style="margin-top:12px"><div><span>Added to your wallet</span><b id="rsAW">—</b></div><div><span>Checkout fee</span><b>₦' + ADD_FEE + '</b></div><div><span>You pay</span><b id="rsAT">—</b></div></div>' +
      '<button type="button" class="rs-go" id="rsAGo">Pay with TURBO Pay</button><p class="rs-msg" id="rsAMsg" role="status"></p>' +
      '<p class="rs-fine">Added money is for gifts, song requests, shoutouts and promotions. It can\'t be withdrawn, or used for airtime or data.</p>';
    const go = $('rsAGo'), msg = $('rsAMsg'), inp = $('rsAI');
    const paint = () => {
      box.querySelectorAll('[data-v]').forEach((b) => b.classList.toggle('on', Number(b.dataset.v) === amt));
      $('rsAW').textContent = amt ? '₦' + amt.toLocaleString('en-NG') : '—';
      $('rsAT').textContent = amt ? '₦' + (amt + ADD_FEE).toLocaleString('en-NG') : '—';
      go.textContent = amt ? 'Pay ₦' + (amt + ADD_FEE).toLocaleString('en-NG') + ' with TURBO Pay' : 'Enter an amount';
    };
    box.querySelectorAll('[data-v]').forEach((b) => { b.onclick = () => { amt = Number(b.dataset.v); inp.value = ''; msg.textContent = ''; paint(); }; });
    inp.addEventListener('input', () => { amt = Math.floor(Number(inp.value) || 0); msg.textContent = ''; paint(); });
    paint();
    go.onclick = async () => {
      if (!(amt >= MIN)) { msg.textContent = 'The smallest amount is ₦' + MIN.toLocaleString('en-NG') + '.'; inp.focus(); return; }
      if (amt > MAX) { msg.textContent = 'The most you can add at once is ₦' + MAX.toLocaleString('en-NG') + '.'; inp.focus(); return; }
      go.disabled = true; go.textContent = 'Getting your payment ready…'; msg.textContent = '';
      try {
        const dep = await call('dee_deposit_create', { p_amount_kobo: amt * 100 });
        const { data: sd } = await db().auth.getSession();
        const sess = sd && sd.session; if (!sess) throw new Error('Sign in again to continue.');
        const acc = (ctx() && ctx().account) || {};
        let r;
        try {
          r = await fetch(String(window.DEE_SUPABASE_URL || '').replace(/\/$/, '') + '/functions/v1/flutterwave-initialize', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', apikey: window.DEE_SUPABASE_ANON_KEY, Authorization: 'Bearer ' + sess.access_token },
            body: JSON.stringify({
              name: acc.display_name || BRAND + ' member', email: String(dep.email || sess.user.email || acc.email || '').toLowerCase(),
              artist_email: sess.user.email || acc.email, artist_account_id: acc.id, artist_user_id: sess.user.id,
              source: 'artist_portal', country: acc.country || 'Nigeria', phone: acc.phone || '',
              service: 'Riseroom wallet top-up', service_name: 'Riseroom wallet top-up', service_slug: 'wallet-top-up',
              package: 'Add ₦' + amt.toLocaleString('en-NG'), package_name: 'Add ₦' + amt.toLocaleString('en-NG'),
              custom_amount: amt, package_amount: amt, service_fee: ADD_FEE, total_amount: amt + ADD_FEE, currency: 'NGN',
              details: 'Riseroom wallet top-up\nDeposit ID: ' + dep.id + '\nAmount: ₦' + amt.toLocaleString('en-NG'),
              payment_agreement_accepted: true, payment_agreement_version: 'DEE-PAYMENT-TERMS-2026-11-03-v1'
            })
          });
        } catch (_) { throw new Error('We couldn\'t reach the payment server. Check your connection and try again.'); }
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(d.error || d.message || 'Payment could not start.');
        const link = d.checkout_url || d.payment_link || d.link || (d.data && d.data.link);
        const ref = d.tx_ref || d.reference || (d.data && (d.data.tx_ref || d.data.reference));
        if (!link || !ref) throw new Error('Payment could not start.');
        await call('dee_deposit_attach', { p_id: dep.id, p_reference: ref }).catch(() => {});
        try { sessionStorage.setItem('rr-deposit', JSON.stringify({ id: dep.id, at: Date.now() })); } catch (_) {}
        close();
        const tp = { reference: ref, link, label: 'Add ₦' + amt.toLocaleString('en-NG') + ' to your wallet', returnTo: '/artist-portal?tab=wallet&wallet_return=1' };
        tp.onClose = () => { watchDeposit(); };
        if (!(window.TurboPay && window.TurboPay.open(tp))) location.assign(link);
      } catch (e) { go.disabled = false; paint(); msg.textContent = say(e) + ' You have not been charged.'; }
    };
  }
  // After paying: check every few seconds (for up to 2 minutes) until the money is in.
  let watching = 0;
  function watchDeposit() {
    let saved = null; try { saved = JSON.parse(sessionStorage.getItem('rr-deposit') || 'null'); } catch (_) {}
    if (!saved || Date.now() - saved.at > 30 * 60000 || watching) return;
    watching = Date.now();
    const tick = async () => {
      sumAt = 0;
      let s; try { s = await summary(true); } catch (_) { s = null; }
      const d = s && (s.deposits || []).find((x) => x.id === saved.id);
      if (d && d.status === 'paid') {
        watching = 0; try { sessionStorage.removeItem('rr-deposit'); } catch (_) {}
        toast('✓ ' + naira(d.amount_kobo) + ' added to your wallet'); spent();
        if (window.DeeArtistWalletLoad) window.DeeArtistWalletLoad();
        return;
      }
      if (d && d.status === 'needs_attention') { watching = 0; toast('We\'re checking your payment. It shows in your wallet once confirmed.'); return; }
      if (Date.now() - watching < 120000) setTimeout(tick, 5000);
      else { watching = 0; if ($('rsWallet')) paintWallet(); }
    };
    if ($('rsWallet')) paintWallet();
    tick();
  }

  // ---------- wallet: "Spend your balance" ----------
  const ICON = { room_request: '🎶', room_shoutout: '📌', gift: '🎁', airtime: '📱', data: '📶', listing_fee: '📣', promotion: '🚀' };
  let walletAll = false;
  async function paintWallet() {
    const sec = $('tab-wallet'), hero = $('dwHero');
    if (!sec || !hero) return;
    let card = $('rsWallet');
    if (!card) {
      card = document.createElement('div');
      card.className = 'p-card'; card.id = 'rsWallet';
      hero.insertAdjacentElement('afterend', card);
      card.innerHTML = '<h3>Spend your balance</h3><p class="rs-sub">Use it straight away. No ₦1,000 minimum.</p><div id="rsWStat"></div><div id="rsWChip"></div>' +
        '<div class="rs-tiles">' +
        '<button type="button" class="rs-tile" data-w="airtime"><span class="e">📱</span><b>Airtime</b><small>₦100 to ₦300, from earnings</small></button>' +
        '<button type="button" class="rs-tile" data-w="data"><span class="e">📶</span><b>Data</b><small>MTN, Glo, Airtel, 9mobile</small></button>' +
        '<button type="button" class="rs-tile" data-w="room"><span class="e">🎶</span><b>Request a song</b><small>₦50 in the music room</small></button>' +
        '<button type="button" class="rs-tile" data-w="gift"><span class="e">🎁</span><b>Gift an artist</b><small>From ₦50</small></button>' +
        '</div><div class="rs-list" id="rsWList"></div>';
      card.addEventListener('click', (e) => {
        const t = e.target.closest('[data-w]'); if (t) {
          const w = t.dataset.w;
          if (w === 'airtime' || w === 'data') topup(w);
          else if (w === 'room') { try { ctx().go('listen'); } catch (_) {} if (window.DeeMusicRoom) window.DeeMusicRoom.join(); }
          else { try { ctx().go('listen'); } catch (_) {} toast('Open any song and tap 🎁 Gift the artist'); }
          return;
        }
        if (e.target.closest('#rsWMore')) { walletAll = !walletAll; paintWallet(); }
      });
    }
    let s; try { s = await summary(); } catch (e) { if (missing(e)) card.hidden = true; return; }
    card.hidden = false;
    $('rsWChip').innerHTML = Number(s.gifts_coming_kobo) > 0 ? '<span class="rs-chip">🎁 ' + naira(s.gifts_coming_kobo) + ' in gifts arriving soon</span>' : '';
    // A recharge being sent, or a payment being checked
    const stat = [];
    (s.waiting || []).forEach((w) => stat.push('<div class="rs-wait"><span class="ic">⏳</span><span><b>' + naira(w.amount_kobo) + ' ' + esc(netName(w.network)) + ' ' + esc(w.kind) + ' to ' + esc(String(w.phone || '').slice(0, 4)) + '•••' + esc(String(w.phone || '').slice(-2)) + '</b><small>Being sent. If it isn\'t sent in ' + esc(left(w.expires_at)) + ', your ' + naira(w.amount_kobo) + ' comes back by itself.</small></span></div>'));
    const fresh = (d) => d.status === 'pending' && Date.now() - Date.parse(d.created_at) < 30 * 60000;   // an unfinished checkout stops showing after 30 minutes
    (s.deposits || []).filter(fresh).slice(0, 1).forEach((d) => stat.push('<div class="rs-wait"><span class="ic">💳</span><span><b>Checking your ' + naira(d.amount_kobo) + ' payment</b><small>It\'s added as soon as TURBO Pay confirms it. If you didn\'t finish paying, you can ignore this.</small></span></div>'));
    (s.deposits || []).filter((d) => d.status === 'needs_attention').slice(0, 1).forEach((d) => stat.push('<div class="rs-wait"><span class="ic">🔎</span><span><b>Your ' + naira(d.amount_kobo) + ' payment is being checked</b><small>We\'ll add it to your wallet once it\'s confirmed. Don\'t pay again.</small></span></div>'));
    $('rsWStat').innerHTML = stat.join('');
    // Spent and added, newest first
    const TOP = { processing: ' · Being sent', sent: ' · Sent' };
    const st = (r) => r.status === 'refunded' ? (r.topup_outcome === 'timeout' ? ' · Not sent in time, returned' : ' · Returned to your balance') : TOP[r.topup_status] || '';
    const items = (s.spends || []).map((r) => ({ at: r.created_at, html: '<div class="rs-row"><span>' + (ICON[r.purpose] || '•') + ' ' + esc(r.title || r.purpose) + '<small>' + esc(fmtT(r.created_at) + st(r)) + '</small></span><b>' + (r.status === 'refunded' ? '' : '−') + naira(r.amount_kobo) + '</b></div>' }))
      .concat((s.deposits || []).filter((d) => d.status === 'paid').map((d) => ({ at: d.paid_at || d.created_at, html: '<div class="rs-row"><span>💳 Added with TURBO Pay<small>' + esc(fmtT(d.paid_at || d.created_at)) + ' · Added money</small></span><b class="in">+' + naira(d.amount_kobo) + '</b></div>' })))
      .sort((x, y) => new Date(y.at) - new Date(x.at));
    const rows = items.slice(0, walletAll ? 30 : 4);
    $('rsWList').innerHTML = rows.length ? '<h4>Recent</h4>' + rows.map((x) => x.html).join('') +
      (items.length > 4 ? '<button type="button" class="rs-more" id="rsWMore">' + (walletAll ? 'Show less' : 'See all') + '</button>' : '') : '';
    clearTimeout(paintWallet._t);
    if ((s.waiting || []).length || (s.deposits || []).some(fresh)) paintWallet._t = setTimeout(() => { if (document.body.dataset.artistTab === 'wallet') { sumAt = 0; paintWallet(); } }, 30000);
  }
  function toast(text) {
    document.querySelectorAll('.rs-toast').forEach((x) => x.remove());
    const t = document.createElement('div'); t.className = 'rs-toast rrr-toast'; t.setAttribute('role', 'status'); t.textContent = text;
    t.style.cssText = 'position:fixed;left:50%;top:calc(env(safe-area-inset-top,0px) + 16px);transform:translateX(-50%);z-index:2147483600;background:#3ddc97;color:#05301a;padding:10px 18px;border-radius:18px;font-size:15px;font-weight:800;max-width:calc(100% - 32px);text-align:center;box-shadow:0 10px 30px rgba(0,0,0,.4)';
    document.body.appendChild(t); setTimeout(() => t.remove(), 3200);
  }

  // ---------- Home: "Your day" ----------
  let dayAt = 0, dayP = null;
  function paintDay(force) {
    if (dayP) return dayP;
    dayP = drawDay(force).finally(() => { dayP = null; });
    return dayP;
  }
  async function drawDay(force) {
    const home = $('tab-home'); if (!home || !db()) return;
    let card = $('rsDay');
    if (!force && card && Date.now() - dayAt < 60000) return;
    let d, lim = null;
    try { [d, lim] = await Promise.all([call('dee_my_day'), call('dee_my_limits').catch(() => null)]); } catch (e) { if (card) card.remove(); return; }
    if (!d || d.today_kobo == null) return;
    dayAt = Date.now();
    card = $('rsDay');
    if (!card) { card = document.createElement('section'); card.id = 'rsDay'; card.setAttribute('aria-label', 'Your day'); }
    if (card.parentElement !== home || home.firstElementChild !== card) home.insertBefore(card, home.firstChild);
    const week = d.week || [], mx = Math.max(1, ...week.map((w) => Number(w.kobo || 0)));
    const st = d.streak || {}, sn = Number(st.streak || st.days || st.current || 0);
    const best = Number(d.best_kobo || 0), today = Number(d.today_kobo || 0);
    const goal = best > today ? 'Earn ' + naira(best - today) + ' more today to match your best day' : today > 0 ? 'Your best day this month 🎉' : 'Play a song to start today';
    const pct = best > 0 ? Math.min(100, Math.round(today / best * 100)) : 0;
    card.innerHTML = '<div class="t"><b>Your day</b><span>Today so far</span></div>' +
      '<div class="big">' + naira(today) + '</div><div class="sub">earned today · ' + naira(d.balance_kobo) + ' in your balance</div>' +
      '<div class="rs-g3"><div><b>' + Number(d.songs || 0) + '</b><small>' + (Number(d.songs) === 1 ? 'song played' : 'songs played') + '</small><em>+' + naira(d.listen_kobo) + '</em></div>' +
      '<div><b>' + Number(d.room_minutes || 0) + ' min</b><small>in the music room</small><em>+' + naira(d.room_kobo) + '</em></div>' +
      '<div><b>' + Number(d.tasks_done || 0) + '</b><small>' + (Number(d.tasks_done) === 1 ? 'task done' : 'tasks done') + '</small><em>' + (Number(d.tasks_kobo) > 0 ? '+' + naira(d.tasks_kobo) : Number(d.tasks_open) > 0 ? d.tasks_open + ' open' : '—') + '</em></div></div>' +
      '<div class="rs-bars" aria-label="Earnings for the last 7 days">' + week.map((w, i) => '<div class="' + (i === week.length - 1 ? 'now' : '') + '" style="height:' + Math.max(5, Math.round(Number(w.kobo || 0) / mx * 100)) + '%" title="' + esc(naira(w.kobo)) + '"><span>' + esc(dayName(w.day, i, week.length)) + '</span></div>').join('') + '</div>' +
      '<div class="rs-goal">' + (sn > 0 ? '🔥 ' + sn + '-day streak · ' : '') + esc(goal) + '<div class="p"><i style="width:' + pct + '%"></i></div></div>' +
      limitsHtml(lim);
  }
  // Today's earning limit: Listen & Earn, music room and tasks
  function limitsHtml(l) {
    if (!l || l.total_max_kobo == null) return '';
    const pc = (a, b) => Math.max(0, Math.min(100, Math.round(Number(a || 0) / Math.max(1, Number(b || 0)) * 100)));
    const full = Number(l.total_earned_kobo) >= Number(l.total_max_kobo);
    return '<div class="rs-lim"><div class="h"><b>' + (full ? 'Today\'s limit reached' : 'Today\'s limit') + '</b><span>' + naira(l.total_earned_kobo) + ' of ' + naira(l.total_max_kobo) + '</span></div>' +
      '<div class="p"><i style="width:' + pc(l.total_earned_kobo, l.total_max_kobo) + '%"></i></div>' +
      '<div class="g"><span>🎧 Listens <b>' + Math.min(Number(l.listen_used || 0), Number(l.listen_max || 0)) + '/' + Number(l.listen_max || 0) + '</b></span>' +
      '<span>🎶 Room <b>' + naira(l.room_earned_kobo) + '/' + naira(l.room_max_kobo) + '</b></span>' +
      '<span>🎯 Tasks <b>' + naira(l.tasks_earned_kobo) + '/' + naira(l.tasks_max_kobo) + '</b></span></div>' +
      (full ? '<small>New earnings open again after midnight.</small>' : '') + '</div>';
  }

  // The same "Your day" card, drawn into another place (My summary)
  async function paintDayInto(el) {
    if (!el || !db()) return;
    el.innerHTML = '<p class="rs-s" style="color:inherit;opacity:.7">Loading your day…</p>';
    let d, lim = null;
    try { [d, lim] = await Promise.all([call('dee_my_day'), call('dee_my_limits').catch(() => null)]); }
    catch (e) { el.innerHTML = '<p class="rs-s" style="color:inherit;opacity:.7">' + esc(say(e)) + '</p>'; return; }
    const week = (d && d.week) || [], mx = Math.max(1, ...week.map((w) => Number(w.kobo || 0)));
    el.innerHTML = '<div id="rsDaySum" class="rs-daysum"><div class="t"><b>Today so far</b><span>' + esc(fmtD(new Date())) + '</span></div>' +
      '<div class="big">' + naira(d.today_kobo) + '</div><div class="sub">earned today · ' + naira(d.balance_kobo) + ' in your balance</div>' +
      '<div class="rs-g3"><div><b>' + Number(d.songs || 0) + '</b><small>' + (Number(d.songs) === 1 ? 'song played' : 'songs played') + '</small><em>+' + naira(d.listen_kobo) + '</em></div>' +
      '<div><b>' + Number(d.room_minutes || 0) + ' min</b><small>in the music room</small><em>+' + naira(d.room_kobo) + '</em></div>' +
      '<div><b>' + Number(d.tasks_done || 0) + '</b><small>' + (Number(d.tasks_done) === 1 ? 'task done' : 'tasks done') + '</small><em>' + (Number(d.tasks_kobo) > 0 ? '+' + naira(d.tasks_kobo) : '—') + '</em></div></div>' +
      limitsHtml(lim) +
      '<div class="rs-bars" aria-label="Earnings for the last 7 days">' + week.map((w, i) => '<div class="' + (i === week.length - 1 ? 'now' : '') + '" style="height:' + Math.max(5, Math.round(Number(w.kobo || 0) / mx * 100)) + '%" title="' + esc(naira(w.kobo)) + '"><span>' + esc(dayName(w.day, i, week.length)) + '</span></div>').join('') + '</div>' +
      '<p class="rs-s" style="margin:0">Week total: <b>' + naira(week.reduce((a, w) => a + Number(w.kobo || 0), 0)) + '</b>. Your report also arrives as a notification every morning at 7.</p></div>';
  }

  // ---------- Reports ----------
  async function report(o) {
    const box = sheet(o.campaign ? 'Campaign report' : 'Song report', '<p class="rs-s">Loading…</p>');
    let r; try { r = await call('dee_song_report', { p_song: o.song || null, p_campaign: o.campaign || null }); }
    catch (e) { box.innerHTML = '<p class="rs-msg">' + esc(say(e)) + '</p>'; return; }
    const c = r.campaign, t = r.totals, days = r.days || [];
    let html = '<p class="rs-s">' + esc((r.song && r.song.title) || (c && c.song_title) || '') + (c ? ' · ' + esc(c.label || 'Campaign') : '') + '</p>';
    if (c) {
      const pct = c.shares ? Math.round(100 * Math.min(c.done, c.shares) / c.shares) : 0;
      html += '<div class="rs-prog"><b>' + c.done + ' of ' + c.shares + ' shares done</b> · ' + Math.max(0, c.shares - c.done) + ' left<div class="p"><i style="width:' + pct + '%"></i></div><span style="color:#a9b7d8;font-size:12.5px">' + naira(c.price_kobo) + ' paid · ' + naira(c.used_kobo) + ' used so far</span></div>';
    }
    if (t) {
      html += '<div class="rs-kp"><div><small>Listens</small><b>' + Number(t.listens) + '</b></div><div><small>Music room plays</small><b>' + Number(t.room) + '</b></div>' +
        '<div><small>Likes</small><b>' + Number(t.likes) + '</b></div><div><small>Comments</small><b>' + Number(t.comments) + '</b></div>' +
        (Number(t.gifts_kobo) > 0 ? '<div style="grid-column:1/-1"><small>Gifts from fans</small><b>' + naira(t.gifts_kobo) + '</b><small>from ' + Number(t.gift_fans) + (Number(t.gift_fans) === 1 ? ' fan' : ' fans') + '</small></div>' : '') + '</div>';
    } else if (c) html += '<p class="rs-s" style="margin-top:10px">Listens show here once this song is on ' + BRAND + ' under the same title.</p>';
    const val = (d) => c ? Number(d.shares || 0) + (t ? Number(d.listens || 0) + Number(d.room || 0) : 0) : Number(d.listens || 0) + Number(d.room || 0);
    const mx = Math.max(1, ...days.map(val));
    html += '<span class="rs-lab">Last 7 days</span><div class="rs-bars">' + days.slice().reverse().map((d, i, a) => '<div class="' + (i === a.length - 1 ? 'now' : '') + '" style="height:' + Math.max(5, Math.round(val(d) / mx * 100)) + '%" title="' + val(d) + '"><span>' + esc(dayName(d.day, i, a.length)) + '</span></div>').join('') + '</div>' +
      '<div class="rs-legend">' + (c ? 'Shares' + (t ? ', listens and room plays' : '') : 'Listens and music room plays') + ' each day</div>' +
      '<p class="rs-fine">You also get a short report in Notifications every evening.</p>';
    box.innerHTML = html;
  }
  let repP = null;
  function paintReports() { if (!repP) repP = drawReports().finally(() => { repP = null; }); return repP; }
  async function drawReports() {
    const sec = $('tab-releases'); if (!sec || !db()) return;
    let rows; try { rows = await call('dee_my_song_reports'); } catch (e) { return; }
    rows = Array.isArray(rows) ? rows : [];
    let card = $('rsReports');
    if (!rows.length) { if (card) card.remove(); return; }
    if (!card) {
      card = document.createElement('div'); card.className = 'p-card'; card.id = 'rsReports';
      const head = sec.querySelector('header'); if (head) head.insertAdjacentElement('afterend', card); else sec.insertBefore(card, sec.firstChild);
      card.addEventListener('click', (e) => { const b = e.target.closest('[data-rep]'); if (b) report({ song: b.dataset.rep }); });
    }
    // Best songs first: this week's listens, then all-time listens, then likes
    const score = (x) => Number(x.listens_7d || 0) * 1000 + Number(x.listens || 0) * 3 + Number(x.likes || 0);
    rows = rows.slice().sort((a, b) => score(b) - score(a));
    const sum = (k) => rows.reduce((t, x) => t + Number(x[k] || 0), 0);
    const top = Math.max(1, ...rows.map((x) => Number(x.listens || 0)));
    const titleCount = {};
    rows.forEach((x) => { const k = String(x.song_title || '').trim().toLowerCase(); titleCount[k] = (titleCount[k] || 0) + 1; });
    const row = (x, i) => {
      const dup = titleCount[String(x.song_title || '').trim().toLowerCase()] > 1;
      const wk = Number(x.listens_7d || 0);
      return '<button type="button" class="rs-sr" data-rep="' + esc(x.song_id) + '">' +
        '<span class="rk">' + (i + 1) + '</span>' +
        '<span class="bd"><b>' + esc(x.song_title || 'Song') + (dup ? ' <i>· ' + esc(fmtD(x.created_at)) + '</i>' : '') + '</b>' +
        '<span class="st"><span>🎧 ' + Number(x.listens || 0) + '</span><span>📻 ' + Number(x.room_plays || 0) + '</span><span>♥ ' + Number(x.likes || 0) + '</span></span>' +
        '<span class="br"><i style="width:' + Math.max(3, Math.round(Number(x.listens || 0) / top * 100)) + '%"></i></span></span>' +
        '<span class="wk' + (wk ? '' : ' none') + '">' + (wk ? '+' + wk + '<small>this week</small>' : 'Report') + '</span></button>';
    };
    const SHOW = 4;
    card.innerHTML = '<div class="rs-srh"><h3>Song reports</h3><span>' + rows.length + (rows.length === 1 ? ' song' : ' songs') + '</span></div>' +
      '<div class="rs-srt"><div><b>' + sum('listens') + '</b><small>listens</small></div><div><b>' + sum('room_plays') + '</b><small>room plays</small></div>' +
      '<div><b>' + sum('likes') + '</b><small>likes</small></div><div class="up"><b>+' + sum('listens_7d') + '</b><small>this week</small></div></div>' +
      '<div class="rs-srl">' + rows.slice(0, SHOW).map(row).join('') + '</div>' +
      (rows.length > SHOW ? '<div class="rs-srl" id="rsRepMore" hidden>' + rows.slice(SHOW, 40).map((x, i) => row(x, i + SHOW)).join('') + '</div>' +
        '<button type="button" class="rs-srall" id="rsRepAll">See all ' + rows.length + ' songs</button>' : '') +
      '<p class="rs-srn">Tap a song for its last 7 days.</p>';
    const all = $('rsRepAll');
    if (all) all.onclick = () => { const m = $('rsRepMore'); m.hidden = !m.hidden; all.textContent = m.hidden ? 'See all ' + rows.length + ' songs' : 'Show fewer'; };
  }

  // ---------- Birthdays ----------
  let BD = null, bdAt = 0;
  async function birthdays() {
    if (!db()) return [];
    if (BD && Date.now() - bdAt < 600000) return BD;
    try { BD = await call('dee_birthdays_today'); } catch (_) { BD = []; }
    BD = Array.isArray(BD) ? BD : []; bdAt = Date.now();
    return BD;
  }
  function bdayHtml(list, room) {
    const others = list.filter((x) => !x.mine), me = list.find((x) => x.mine);
    let h = '';
    if (me) h += '<div class="rs-bday"><span class="ic">🎂</span><span><b>Happy birthday from ' + BRAND + '!</b><small>Fans can see your 🎂 today and send you gifts.</small></span></div>';
    others.slice(0, 3).forEach((x) => {
      h += '<div class="rs-bday"><span class="ic">🎂</span><span><b>It\'s ' + esc(x.name || 'an artist') + '\'s birthday!</b><small>' + (room ? 'Send love while the music plays' : 'Send them some love today') + '</small></span><button type="button" data-bdgift="' + esc(x.artist_id) + '" data-bdname="' + esc(x.name || '') + '">🎁 Gift</button></div>';
    });
    return h;
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-bdgift]'); if (!b) return;
    gift({ artist: b.dataset.bdgift, name: b.dataset.bdname || 'this artist', birthday: true, room: !!b.closest('#rrRoom') });
  });
  async function paintCommunityBirthdays() {
    const root = $('apCommunity'); if (!root) return;
    const list = await birthdays();
    let el = $('rsBdays');
    if (!list.length) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = 'rsBdays'; }
    const head = root.querySelector('.acb-head');
    if (head) { if (head.nextElementSibling !== el) head.insertAdjacentElement('afterend', el); }
    else if (root.firstElementChild !== el) root.insertBefore(el, root.firstChild);
    el.innerHTML = bdayHtml(list, false);
  }
  async function paintBirthdayForm() {
    const sec = $('tab-profile'); if (!sec || !db() || $('rsBirth')) return;
    let b; try { b = await call('dee_my_birthday'); } catch (_) { return; }
    if ($('rsBirth')) return;
    const card = document.createElement('div'); card.className = 'p-card'; card.id = 'rsBirth';
    sec.appendChild(card);
    const paint = () => {
      const set = b && b.day && b.month;
      if (set && !b.can_change) {
        card.innerHTML = '<h3 style="margin:0">Your birthday</h3><p class="p-muted" style="margin:6px 0 0">🎂 ' + Number(b.day) + ' ' + MONTHS[b.month - 1] + '. On that day fans see a 🎂 and can send you gifts. You can change it again after ' + esc(fmtD(new Date(new Date(b.set_at).getTime() + 180 * 864e5))) + '.</p>';
        return;
      }
      card.innerHTML = '<h3 style="margin:0">Your birthday</h3><p class="p-muted" style="margin:6px 0 0">On your birthday, fans see a 🎂 on ' + BRAND + ' and can send you gifts. We only save the day and month, never the year.</p>' +
        '<div class="rs-bdsel"><select id="rsBD" aria-label="Day"><option value="">Day</option>' + Array.from({ length: 31 }, (_, i) => '<option' + (set && b.day === i + 1 ? ' selected' : '') + '>' + (i + 1) + '</option>').join('') + '</select>' +
        '<select id="rsBM" aria-label="Month"><option value="">Month</option>' + MONTHS.map((m, i) => '<option value="' + (i + 1) + '"' + (set && b.month === i + 1 ? ' selected' : '') + '>' + m + '</option>').join('') + '</select></div>' +
        '<div style="margin-top:12px"><button type="button" class="p-btn primary" id="rsBSave">Save birthday</button></div><p class="p-small" id="rsBMsg" role="status" style="margin:8px 0 0"></p>' +
        '<p class="p-small" style="margin:6px 0 0;opacity:.7">Once saved, you can change it once every 6 months.</p>';
      $('rsBSave').onclick = async () => {
        const d = Number($('rsBD').value), m = Number($('rsBM').value);
        if (!d || !m) { $('rsBMsg').textContent = 'Pick the day and the month.'; return; }
        $('rsBSave').disabled = true; $('rsBMsg').textContent = 'Saving…';
        try { b = await call('dee_set_birthday', { p_day: d, p_month: m }); paint(); }
        catch (e) { $('rsBMsg').textContent = say(e); $('rsBSave').disabled = false; }
      };
    };
    paint();
  }

  // ---------- Release page: gift the artist ----------
  function mineSong(id) {
    try { const rows = JSON.parse(sessionStorage.getItem('deeLeRows') || '[]') || []; const r = rows.find((x) => x && String(x.song_id) === String(id)); return !!(r && r.is_mine); } catch (_) { return false; }
  }
  function paintReleaseGift() {
    if (window.RRShop) { const g = $('rsGiftRel'); if (g) g.remove(); return; }   // rr-shop.js draws the full action row instead
    const d = $('leDetail'); if (!d) return;
    const pb = $('leDPlay'), cardEl = d.querySelector('.ln-dcard');
    if (!pb || !cardEl) return;
    const id = pb.dataset.leSong; if (!id || String(id).startsWith('album:')) return;
    let w = $('rsGiftRel');
    if (w && w.dataset.song === id && w.parentElement) return;
    if (w) w.remove();
    if (mineSong(id)) return;
    w = document.createElement('div'); w.className = 'rs-giftrel'; w.id = 'rsGiftRel'; w.dataset.song = id;
    w.innerHTML = '<button type="button">🎁 Gift the artist</button>';
    w.querySelector('button').onclick = () => gift({ song: id, name: pb.dataset.leArtist || 'the artist', title: pb.dataset.leTitle || '' });
    cardEl.insertAdjacentElement('afterend', w);
  }

  // ---------- keep everything in place as the portal redraws ----------
  let busy = false; const tried = {};
  function sweep() {
    if (busy || !db() || !(ctx() && ctx().user)) return;
    busy = true;
    setTimeout(() => {
      busy = false;
      const tab = document.body.dataset.artistTab || '';
      // Each part is tried at most every 30 seconds, so a missing piece never floods the server.
      const due = (k) => { if (Date.now() - (tried[k] || 0) < 30000) return false; tried[k] = Date.now(); return true; };
      if (tab === 'wallet' && $('dwHero') && !$('rsWallet') && due('w')) paintWallet();
      if ((tab === 'home' || !tab) && $('tab-home') && !$('rsDay') && due('d')) paintDay(true);
      if (tab === 'profile' && !$('rsBirth') && due('b')) paintBirthdayForm();
      if (tab === 'releases' && !$('rsReports') && due('r')) paintReports();
      if (tab === 'community' && $('apCommunity') && !$('rsBdays') && due('c')) paintCommunityBirthdays();
      paintReleaseGift();
    }, 150);
  }
  let lastTab = '';
  function onTab() {
    const tab = document.body.dataset.artistTab || '';
    if (tab === lastTab) return; lastTab = tab;
    if (tab === 'wallet') { sumAt = 0; paintWallet(); }
    if (tab === 'home') paintDay(false);
    if (tab === 'releases') paintReports();
    if (tab === 'community') paintCommunityBirthdays();
  }
  (function start(tries) {
    if (!(ctx() && ctx().db && ctx().user && document.body)) { setTimeout(() => start(tries + 1), tries < 200 ? 250 : 1500); return; }
    new MutationObserver(sweep).observe(document.body, { childList: true, subtree: true });
    new MutationObserver(onTab).observe(document.body, { attributes: true, attributeFilter: ['data-artist-tab'] });
    onTab(); sweep(); paintDay(true);
    if (/[?&]wallet_return=1/.test(location.search)) { try { ctx().go('wallet'); } catch (_) {} setTimeout(watchDeposit, 600); }
    else { try { if (sessionStorage.getItem('rr-deposit')) setTimeout(watchDeposit, 1500); } catch (_) {} }
    document.addEventListener('rr:spent', () => { if ($('rsWallet')) paintWallet(); dayAt = 0; });
    document.addEventListener('dee:earned', () => { dayAt = 0; if ((document.body.dataset.artistTab || 'home') === 'home') paintDay(true); });
  })(0);

  window.RRSpend = { gift, requestSong, shoutout, topup, addMoney, watchDeposit, report, summary, birthdays, bdayHtml, close, naira, limitsHtml, paintDayInto,
    sheet, done, toast, say, call, spent, esc };
})();
