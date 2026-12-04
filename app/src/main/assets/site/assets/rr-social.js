/* Riseroom / DEE RECORDS social pack: Discover mode, recently played, following (friends and artists), "Your week" card,
   emoji reactions on songs and comments, behind-the-song videos, artist "Today" dashboard, Community poll,
   collab board and the music room sleep timer. Uses SQL_social_pack.sql. Needs rr-spend.js and rr-shop.js. */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const ctx = () => window.DeePortalCtx;
  const db = () => ctx() && ctx().db;
  const S = () => window.RRSpend || {};
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const naira = (k) => '₦' + Math.round(Number(k || 0) / 100).toLocaleString('en-NG');
  const RISEROOM = /riseroom/i.test(location.hostname) || !/deerecords/i.test(location.hostname);
  const BRAND = RISEROOM ? 'Riseroom' : 'DEE RECORDS';
  const HOST = RISEROOM ? 'riseroom.com.ng' : location.hostname;
  const missing = (e) => /could not find the function|schema cache|does not exist|PGRST202/i.test(String((e && e.message) || e || ''));
  const say = (e) => { const m = String((e && e.message) || e || ''); return missing(e) ? 'This opens soon.' : ((window.deeSafeMsg ? window.deeSafeMsg(m) : m) || 'Something went wrong. Try again.'); };
  async function call(fn, args) { const r = await db().rpc(fn, args || {}); if (r.error) throw r.error; return r.data; }
  const toast = (t) => S().toast && S().toast(t);
  const ago = (v) => { const m = Math.round((Date.now() - Date.parse(v)) / 60000); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + 'h ago' : Math.round(m / 1440) + 'd ago'; };
  const EMO = [['fire', '🔥'], ['love', '❤️'], ['laugh', '😂'], ['clap', '🙌']];
  const off = {};   // features whose database part isn't installed yet: stop asking
  const guard = (k, e) => { if (missing(e)) off[k] = true; };

  const css = document.createElement('style');
  css.textContent = `
  .rz-card{box-sizing:border-box;border-radius:22px;padding:14px 16px;background:#121d42;border:1px solid #2c3d73;color:#eef2fb;margin:0 0 14px}
  .rz-card h3{margin:0;font-size:16px}.rz-sub{font-size:12.5px;color:#a9b7d8}
  .rz-h{display:flex;justify-content:space-between;align-items:baseline;gap:10px}
  .rz-disc{display:flex;gap:12px;align-items:center;width:100%;box-sizing:border-box;text-align:left;border-radius:22px;padding:14px 16px;margin:0 0 14px;border:1px solid #3a6fd8;background:linear-gradient(120deg,#16306b,#121d42);color:#eef2fb;font:inherit;cursor:pointer}
  .rz-disc .ic{font-size:28px}.rz-disc b{display:block;font-size:15px}.rz-disc small{display:block;font-size:12.5px;color:#bcd0f5;margin-top:2px}
  .rz-disc em{margin-left:auto;flex:none;font-style:normal;font-size:12px;font-weight:900;padding:7px 12px;border-radius:999px;background:#5b8cff;color:#fff}
  .rz-row{display:flex;gap:10px;overflow-x:auto;margin:10px -16px 0;padding:0 16px 4px;scrollbar-width:none}.rz-row::-webkit-scrollbar{display:none}
  .rz-tile{flex:none;width:96px;text-align:left;background:none;border:0;color:inherit;font:inherit;padding:0;cursor:pointer}
  .rz-art{display:flex!important;align-items:center;justify-content:center;width:96px;height:96px;border-radius:16px;background:#0a1430 center/cover no-repeat;font-size:26px;color:#a9b7d8}
  .rz-tile b{display:block;font-size:12.5px;margin-top:6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.rz-tile span{display:block;font-size:11.5px;color:#a9b7d8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .rz-fr div{display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid rgba(255,255,255,.06);font-size:14px}.rz-fr div:last-child{border-bottom:0}
  .rz-fr i{flex:none;width:9px;height:9px;border-radius:50%;background:#4b587a}.rz-fr i.on{background:#3ddc84;box-shadow:0 0 0 3px rgba(61,220,132,.2)}
  .rz-fr span{flex:1;min-width:0}.rz-fr small{display:block;font-size:12px;color:#a9b7d8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .rz-k{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:10px}
  .rz-k div{border-radius:14px;background:rgba(5,10,30,.45);padding:10px 12px}.rz-k b{display:block;font-size:20px}.rz-k small{display:block;font-size:11.5px;color:#a9b7d8}
  .rz-k em{font-style:normal;font-size:11.5px;font-weight:800}.rz-k em.up{color:#7fe3a6}.rz-k em.dn{color:#ffb3a1}
  .rz-fin{margin-top:10px;font-size:12.5px}.rz-fin div{display:flex;justify-content:space-between;gap:10px;padding:5px 0}.rz-fin span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .rz-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:40px;padding:0 16px;border-radius:999px;border:1px solid #2c3d73;background:#0a1430;color:#eef2fb;font-family:inherit;font-size:13.5px;font-weight:800;cursor:pointer}
  .rz-btn.gold{background:linear-gradient(180deg,#ebc865,#c99a30);color:#15110a;border:0}.rz-btn.on{background:#1b2a58;border-color:#5b8cff;color:#cfe0ff}
  .rz-share{display:block;width:100%;margin-top:10px;min-height:42px;border-radius:14px;border:1px solid rgba(255,255,255,.14);background:rgba(37,211,102,.12);color:#9ff0bd;font-family:inherit;font-size:13.5px;font-weight:800;cursor:pointer}
  #rzFollow{display:flex;align-items:center;justify-content:center;gap:10px;margin:8px 0 2px;font-size:13px;color:#cfd8f0}
  #rzFollow b{color:#fff}
  .rz-reacts{display:flex;justify-content:center;gap:8px;margin:8px 0 4px;flex-wrap:wrap}
  .rz-reacts button{min-height:36px;padding:0 12px;border-radius:999px;border:1px solid #2c3d73;background:rgba(10,20,48,.7);color:#eef2fb;font-family:inherit;font-size:14px;font-weight:800;cursor:pointer}
  .rz-reacts button.on{border-color:#e2bd65;background:#2b2140}
  .rz-creacts{display:flex;gap:6px;margin-top:6px}.rz-creacts button{min-height:26px;padding:0 8px;border-radius:999px;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.04);color:inherit;font-family:inherit;font-size:12px;cursor:pointer}
  .rz-creacts button.on{border-color:#e2bd65;background:rgba(226,189,101,.14)}
  .ln-dcover{position:relative}.ln-dcover video.rz-canvas{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;border-radius:inherit;pointer-events:none}
  .rz-vid{display:block;margin:8px auto 0;background:none;border:0;color:#f0d991;font-family:inherit;font-size:13px;font-weight:800;cursor:pointer}
  #leDetail .le-track .le-tp{display:inline-flex!important;align-items:center;justify-content:center;width:40px;height:40px;border-radius:50%;background:rgba(245,197,66,.16)}
  .rz-poll button.opt{display:block;width:100%;text-align:left;position:relative;overflow:hidden;margin-top:8px;min-height:48px;padding:10px 12px;border-radius:14px;border:1px solid #2c3d73;background:#0a1430;color:#eef2fb;font:inherit;cursor:pointer}
  .rz-poll button.opt i{position:absolute;left:0;top:0;bottom:0;background:rgba(91,140,255,.22)}.rz-poll button.opt.me{border-color:#5b8cff}
  .rz-poll button.opt span{position:relative;display:flex;justify-content:space-between;gap:10px}.rz-poll button.opt small{color:#a9b7d8}
  .rz-co{border-radius:16px;background:#0a1430;border:1px solid #24315e;padding:12px;margin-top:10px}
  .rz-co b{display:block;font-size:14.5px}.rz-co p{margin:4px 0 0;font-size:13px;color:#cfd8f0}.rz-co small{display:block;font-size:12px;color:#a9b7d8;margin-top:4px}
  .rz-co .acts{display:flex;gap:8px;margin-top:10px;flex-wrap:wrap}
  .rz-co .pp div{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:8px 0;border-top:1px solid rgba(255,255,255,.06);font-size:13px}
  #apCommunity:has([data-ac="releases"][aria-selected="true"]) #rzCollab{display:none}
  #rzDisc{position:fixed;inset:0;z-index:2147483300;background:#060b1d;color:#fff;overflow:hidden;box-shadow:0 0 0 100vmax #060b1d;--dz-bar:0px}
  #rzDisc.ios-web{--dz-bar:58px}
  body.rz-disc-on{overflow:hidden!important}
  #rzDisc .dz-top{position:absolute;left:0;right:0;top:0;z-index:3;display:grid;grid-template-columns:44px 1fr 44px;align-items:center;padding:calc(env(safe-area-inset-top,0px) + 8px) 12px 8px;background:linear-gradient(rgba(6,11,29,.55),rgba(6,11,29,0));pointer-events:none}
  #rzDisc .dz-top>*{pointer-events:auto}#rzDisc .dz-top b{text-align:center;font-size:16px;letter-spacing:.01em}
  #rzDisc .dz-top button{width:40px;height:40px;border-radius:50%;border:0;background:rgba(255,255,255,.12);color:#fff;font-size:18px;cursor:pointer}
  #rzDisc .dz-top span{text-align:right;font-size:12px;color:rgba(255,255,255,.7)}
  #rzDisc .dz-feed{position:absolute;inset:0;overflow-y:auto;scroll-snap-type:y mandatory;overscroll-behavior:contain;scrollbar-width:none}#rzDisc .dz-feed::-webkit-scrollbar{display:none}
  #rzDisc .dz-s{position:relative;height:100%;scroll-snap-align:start;scroll-snap-stop:always;overflow:hidden;display:flex;flex-direction:column;touch-action:pan-y}
  #rzDisc .dz-bg{position:absolute;inset:-60px;background:#16306b center/cover no-repeat;filter:blur(40px) saturate(1.4) brightness(.55);transform:scale(1.1)}
  #rzDisc .dz-s::after{content:'';position:absolute;inset:0;background:linear-gradient(180deg,rgba(6,11,29,.1) 0%,rgba(6,11,29,.25) 45%,rgba(6,11,29,.92) 78%);pointer-events:none}
  #rzDisc .dz-main{position:relative;z-index:1;flex:1;min-height:0;display:flex;align-items:center;justify-content:center;padding:calc(env(safe-area-inset-top,0px) + 58px) 20px 6px;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
  #rzDisc .dz-cv{position:relative;width:min(80vw,40dvh,400px);aspect-ratio:1/1;border:0;padding:0;border-radius:12px;background:#0a1430 center/cover no-repeat;box-shadow:0 30px 70px -18px rgba(0,0,0,.75);display:flex;align-items:center;justify-content:center;font-size:64px;color:#a9b7d8;cursor:pointer}
  #rzDisc .dz-pp{position:absolute;inset:0;margin:auto;width:76px;height:76px;border-radius:50%;background:rgba(6,11,29,.55);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);display:none;align-items:center;justify-content:center;font-size:30px;color:#fff;padding-left:4px;box-sizing:border-box}
  #rzDisc .dz-s.paused .dz-pp{display:flex}
  #rzDisc .dz-burst{position:absolute;left:50%;top:50%;width:0;height:0;display:flex;align-items:center;justify-content:center;font-size:110px;line-height:1;color:#ff4f7b;opacity:0;pointer-events:none;text-shadow:0 10px 40px rgba(0,0,0,.5);z-index:4}
  #rzDisc .dz-burst.go{animation:dzBurst .85s ease-out}@keyframes dzBurst{0%{opacity:0;transform:scale(.3) rotate(-12deg)}25%{opacity:1;transform:scale(1.15) rotate(0)}70%{opacity:1;transform:scale(1) translateY(-6px)}100%{opacity:0;transform:scale(1.2) translateY(-40px)}}
  #rzDisc .dz-low{position:relative;z-index:1;display:flex;align-items:flex-end;gap:14px;padding:0 12px calc(env(safe-area-inset-bottom,0px) + 16px + var(--dz-bar)) 18px}
  #rzDisc .dz-info{flex:1;min-width:0}
  #rzDisc .dz-cmt{display:flex;align-items:center;gap:9px;width:100%;box-sizing:border-box;margin:0 0 12px;padding:8px 6px 8px 10px;border-radius:16px;background:rgba(255,255,255,.11);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);color:#fff;text-align:left;cursor:pointer;transition:opacity .25s ease}
  #rzDisc .dz-cmt.fade{opacity:0}#rzDisc .dz-cmt[hidden]{display:none}
  #rzDisc .dz-cmt .av{flex:none;width:30px;height:30px;padding:0;border:0;border-radius:50%;display:flex;align-items:center;justify-content:center;font-family:inherit;font-size:12.5px;font-weight:800;color:#0b1430;background:#f2c46d center/cover no-repeat;overflow:hidden;cursor:pointer}
  #rzDisc .dz-cmt .tx b[data-pf]{cursor:pointer}
  #rzDisc .dz-cmt .tx{flex:1;min-width:0;font-size:13px;line-height:1.32;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;word-break:break-word}
  #rzDisc .dz-cmt .tx b{font-size:12.5px;color:rgba(255,255,255,.72);margin-right:4px}#rzDisc .dz-cmt .tx i{font-style:normal;font-size:11px;font-weight:800;color:#f5c542;margin-right:4px}
  #rzDisc .dz-cmt .lk{flex:none;display:flex;flex-direction:column;align-items:center;gap:1px;min-width:36px;border:0;background:none;color:rgba(255,255,255,.8);font-family:inherit;font-size:11px;font-weight:700;cursor:pointer;padding:2px}
  #rzDisc .dz-cmt .lk svg{width:18px;height:18px}#rzDisc .dz-cmt .lk.on{color:#ff4f7b}#rzDisc .dz-cmt .lk.on svg{fill:#ff4f7b}
  #rzDisc .dz-cmt.empty{font-size:13px;font-weight:700;color:rgba(255,255,255,.8);padding:10px 12px}
  #rzDisc .dz-t{display:block;font-size:23px;font-weight:800;line-height:1.15;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  #rzDisc .dz-a{display:flex;align-items:center;gap:10px;margin-top:4px;min-width:0}
  #rzDisc .dz-a span{font-size:15px;color:rgba(255,255,255,.78);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  #rzDisc .dz-fol{flex:none;min-height:28px;padding:0 12px;border-radius:999px;border:1px solid rgba(255,255,255,.55);background:none;color:#fff;font-family:inherit;font-size:12.5px;font-weight:800;cursor:pointer}
  #rzDisc .dz-fol.on{border-color:transparent;background:rgba(255,255,255,.16)}
  #rzDisc .dz-wave{display:flex;align-items:center;gap:2px;height:42px;margin-top:12px;cursor:pointer;touch-action:none}
  #rzDisc .dz-wave i{flex:1;min-width:2px;border-radius:2px;background:rgba(255,255,255,.3);transition:background .15s}
  #rzDisc .dz-wave i.on{background:#f5c542}
  #rzDisc .dz-time{display:flex;justify-content:space-between;font-size:11.5px;color:rgba(255,255,255,.6);margin-top:4px;font-variant-numeric:tabular-nums}
  #rzDisc .dz-lab{display:block;font-size:12px;color:rgba(255,255,255,.7);margin:10px 0 6px}
  #rzDisc .dz-lk{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;margin-right:-12px;padding-right:12px}#rzDisc .dz-lk::-webkit-scrollbar{display:none}
  #rzDisc .dz-lk a,#rzDisc .dz-lk button{flex:none;display:inline-flex;align-items:center;gap:7px;min-height:36px;padding:0 13px;border-radius:999px;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.1);color:#fff;font-family:inherit;font-size:13px;font-weight:700;text-decoration:none;cursor:pointer}
  #rzDisc .dz-lk button{background:#f5c542;border-color:#f5c542;color:#17130a}
  #rzDisc .dz-lk i{width:8px;height:8px;border-radius:50%;flex:none}
  #rzDisc .dz-rail{flex:none;display:flex;flex-direction:column;gap:10px;padding-bottom:2px}
  #rzDisc .dz-rail button{display:flex;flex-direction:column;align-items:center;gap:4px;width:58px;border:0;background:none;color:#fff;font-family:inherit;cursor:pointer;padding:0}
  #rzDisc .dz-rail span{width:48px;height:48px;border-radius:50%;background:rgba(255,255,255,.13);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);display:flex;align-items:center;justify-content:center}
  #rzDisc .dz-rail svg{width:24px;height:24px}
  #rzDisc .dz-rail small{font-size:11.5px;font-weight:700;color:rgba(255,255,255,.85);font-variant-numeric:tabular-nums}
  #rzDisc .dz-rail button.on span{background:rgba(255,79,123,.2)}#rzDisc .dz-rail button.on svg{color:#ff4f7b;fill:#ff4f7b}
  #rzDisc .dz-hint{position:absolute;left:50%;top:calc(env(safe-area-inset-top,0px) + 62px);transform:translateX(-50%);z-index:2;margin:0;white-space:nowrap;padding:6px 12px;border-radius:999px;background:rgba(6,11,29,.6);font-size:12px;font-weight:700;color:#fff;pointer-events:none;animation:dzHint 5s ease forwards}
  @keyframes dzHint{0%,80%{opacity:1}100%{opacity:0}}
  #rzDisc .dz-empty{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;text-align:center;padding:30px;color:#a9b7d8;font-size:15px}
  @media (prefers-reduced-motion:reduce){#rzDisc .dz-burst.go{animation:none}#rzDisc .dz-feed{scroll-behavior:auto}}
  `;
  document.head.appendChild(css);

  // ---------- plays (recently played and finish rate) ----------
  const lastPlay = {};
  function played(song, source) {
    if (!song || off.play || !db()) return;
    if (Date.now() - (lastPlay[song] || 0) < 20000) return; lastPlay[song] = Date.now();
    db().rpc('dee_play_start', { p_song: String(song), p_source: source || 'listen' }).then((r) => { if (r && r.error) guard('play', r.error); });
  }
  document.addEventListener('rr:play', (e) => played(e.detail && e.detail.song, 'listen'));

  const ART = {};
  async function art(id, url, el) {
    if (!el) return;
    const put = (u) => { if (u) { el.style.backgroundImage = "url('" + String(u).replace(/'/g, '%27') + "')"; el.textContent = ''; } };
    if (url) return put(url);
    if (ART[id] !== undefined) return put(ART[id]);
    try { if (window.DeeListen && window.DeeListen.loadArts) { await window.DeeListen.loadArts([id]); ART[id] = window.DeeListen.art(id) || ''; put(ART[id]); } } catch (_) {}
  }
  const openSong = (id) => { if (window.DeeListenEarn && window.DeeListenEarn.openSong) window.DeeListenEarn.openSong(String(id)); };
  function after(id, anchorId, html, cls) {
    let el = $(id);
    const home = $('tab-home'); if (!home) return null;
    if (!el) { el = document.createElement('section'); el.id = id; el.className = cls || 'rz-card'; }
    const a = anchorId && $(anchorId);
    if (a && a.parentElement === home) { if (el.previousElementSibling !== a) a.insertAdjacentElement('afterend', el); }
    else if (!el.parentElement) home.appendChild(el);
    if (html != null) el.innerHTML = html;
    return el;
  }
  const lastCard = () => ['rxTop', 'rxFav', 'rxSotd', 'rxParty', 'rxPrime', 'rsDay'].find((k) => $(k) && $(k).parentElement === $('tab-home'));

  // ---------- Home ----------
  let homeAt = 0;
  async function paintHome(force) {
    if (!$('tab-home') || !db() || (!force && Date.now() - homeAt < 45000)) return;
    homeAt = Date.now();
    // Discover button, right after the day / prime time cards
    const disc = after('rzDisc0', $('rxPrime') ? 'rxPrime' : 'rsDay', '<span class="ic">🔀</span><span style="min-width:0"><b>Discover new music</b><small>Hear new songs. Like, comment and follow as you go.</small></span><em>Start</em>', 'rz-disc');
    if (disc) { disc.setAttribute('role', 'button'); disc.tabIndex = 0; disc.onclick = () => discover(); prepare(); }
    const [today, recent, fol, week] = await Promise.all([
      off.today ? null : call('dee_artist_today').catch((e) => { guard('today', e); return null; }),
      off.recent ? null : call('dee_recently_played', { p_limit: 15 }).catch((e) => { guard('recent', e); return null; }),
      off.fol ? null : call('dee_following_feed').catch((e) => { guard('fol', e); return null; }),
      off.week ? null : call('dee_my_week').catch((e) => { guard('week', e); return null; })]);
    let prev = lastCard() || 'rzDisc0';
    // Artist: today for your music
    if (today) {
      const d = (a, b) => { a = Number(a || 0); b = Number(b || 0); return a === b ? '' : '<em class="' + (a > b ? 'up' : 'dn') + '">' + (a > b ? '▲' : '▼') + ' ' + Math.abs(a - b) + ' vs yesterday</em>'; };
      const fin = (today.finish || []).filter((f) => Number(f.starts) > 0);
      after('rzToday', 'rsDay', '<div class="rz-h"><h3>Today for your music</h3><span class="rz-sub">' + Number(today.songs) + ' live ' + (Number(today.songs) === 1 ? 'song' : 'songs') + '</span></div>' +
        '<div class="rz-k"><div><b>' + Number(today.plays || 0) + '</b><small>plays</small>' + d(today.plays, today.plays_y) + '</div><div><b>' + Number(today.likes || 0) + '</b><small>likes</small>' + d(today.likes, today.likes_y) + '</div>' +
        '<div><b>' + Number(today.super_likes || 0) + ' · ' + naira(today.gifts_kobo) + '</b><small>super likes · gifts</small></div><div><b>' + Number(today.followers || 0) + '</b><small>followers</small>' + (Number(today.new_followers) ? '<em class="up">+' + today.new_followers + ' today</em>' : '') + '</div></div>' +
        (fin.length ? '<div class="rz-fin"><span class="rz-sub">Finish rate, last 7 days (played the full 60 seconds)</span>' + fin.map((f) => '<div><span>' + esc(f.title) + '</span><b>' + Math.min(100, Math.round(Number(f.finished || 0) / Number(f.starts) * 100)) + '%</b></div>').join('') + '</div>' : ''));
    } else if ($('rzToday')) $('rzToday').remove();
    // Recently played
    if (recent && recent.length) {
      const el = after('rzRecent', prev, '<div class="rz-h"><h3>Recently played</h3></div><div class="rz-row">' + recent.map((r) => '<button type="button" class="rz-tile" data-song="' + esc(r.song_id) + '"><span class="rz-art" data-art="' + esc(r.song_id) + '">🎵</span><b>' + esc(r.title) + '</b><span>' + esc(r.artist || '') + '</span></button>').join('') + '</div>');
      el.onclick = (e) => { const t = e.target.closest('[data-song]'); if (t) openSong(t.dataset.song); };
      recent.forEach((r) => art(r.song_id, r.artwork, el.querySelector('[data-art="' + r.song_id + '"]')));
      prev = 'rzRecent';
    }
    // Following
    if (fol && fol.length) {
      const inRoom = fol.filter((f) => f.in_room);
      const el = after('rzFol', prev, '<div class="rz-h"><h3>Following</h3><span class="rz-sub">' + (inRoom.length ? inRoom.length + ' in the music room now' : fol.length + ' people') + '</span></div><div class="rz-fr">' +
        fol.slice(0, 8).map((f) => '<div><i class="' + (f.in_room ? 'on' : '') + '"></i><span><b>' + esc(f.name) + '</b><small>' + (f.in_room ? 'In the music room now' : f.last_song ? 'Played "' + esc(f.last_song) + '" ' + esc(ago(f.last_at)) : 'Not playing yet') + '</small></span>' +
          (f.in_room ? '<button type="button" class="rz-btn" data-join>Join</button>' : '') + '</div>').join('') + '</div>');
      el.onclick = (e) => { if (e.target.closest('[data-join]') && window.DeeMusicRoom) { try { ctx().go('listen'); } catch (_) {} window.DeeMusicRoom.join(); } };
      prev = 'rzFol';
    }
    // Your week
    if (week && (Number(week.songs) || Number(week.room_minutes) || Number(week.earned_kobo))) {
      const el = after('rzWeek', prev, '<div class="rz-h"><h3>Your week in music</h3><span class="rz-sub">Since Monday</span></div>' +
        '<div class="rz-k"><div><b>' + Number(week.songs || 0) + '</b><small>songs played</small></div><div><b>' + Number(week.room_minutes || 0) + ' min</b><small>in the music room</small></div>' +
        '<div><b>' + naira(week.earned_kobo) + '</b><small>earned</small></div><div><b>' + Number(week.likes || 0) + '</b><small>songs liked</small></div></div>' +
        (week.top_song ? '<p class="rz-sub" style="margin:10px 0 0">Your top song: <b style="color:#f3d98d">' + esc(week.top_song.title) + '</b> by ' + esc(week.top_song.artist || '') + '</p>' : '') +
        '<button type="button" class="rz-share">📲 Share my week on WhatsApp status</button>');
      el.querySelector('.rz-share').onclick = () => {
        const R = window.RRShop; if (!R) return;
        R.shareCanvas(R.statusCard({ kicker: 'My week in music on ' + BRAND, big: Number(week.songs || 0) + ' songs', sub: Number(week.room_minutes || 0) + ' minutes in the music room' + (week.top_song ? '. Top song: ' + week.top_song.title : '') + '.', cta: 'Join me on ' + BRAND }), 'my-week.png', 'My week in music on ' + BRAND + ': https://' + HOST);
      };
    }
  }

  // ---------- Discover: a full-screen feed like Spotify's. Swipe up for the next song. ----------
  const WAVE_N = 54;
  function waveBars(id) {
    let h = 2166136261; for (const c of String(id)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
    const rnd = () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
    const out = []; let v = 0.55;
    for (let k = 0; k < WAVE_N; k++) { v = Math.max(0.18, Math.min(1, v + (rnd() - 0.5) * 0.6)); const env = 0.55 + 0.45 * Math.sin(Math.PI * (k + 2) / (WAVE_N + 3)); out.push(Math.round((0.16 + 0.84 * v * env) * 100)); }
    return out;
  }
  const DOT = { Spotify: '#1ed760', 'Apple Music': '#fa2d48', Audiomack: '#ffa200', YouTube: '#ff3b30', 'YouTube Music': '#ff3b30', Boomplay: '#2f7bff', Deezer: '#a238ff', Tidal: '#e8eaf0' };
  const SV = (d, fill) => '<svg viewBox="0 0 24 24" fill="' + (fill || 'none') + '" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
  const IC = {
    heart: SV('<path d="M12 20.5s-7.2-4.5-9.4-9.1A5.3 5.3 0 0 1 12 6.1a5.3 5.3 0 0 1 9.4 5.3c-2.2 4.6-9.4 9.1-9.4 9.1z"/>'),
    talk: SV('<path d="M20.5 11.5a8.5 8.5 0 0 1-12.3 7.6L3.5 20.5l1.4-4.4A8.5 8.5 0 1 1 20.5 11.5z"/>'),
    gift: SV('<rect x="3.5" y="8" width="17" height="4.5" rx="1"/><path d="M5.5 12.5v8h13v-8M12 8v12.5M12 8S10.6 3.8 8.2 4.6 8.9 8 12 8zm0 0s1.4-4.2 3.8-3.4S15.1 8 12 8z"/>'),
    share: SV('<path d="M4.5 12.5v6.5a1.5 1.5 0 0 0 1.5 1.5h12a1.5 1.5 0 0 0 1.5-1.5v-6.5M12 3.5V15M7.5 8 12 3.5 16.5 8"/>') };
  const SILENT = 'data:audio/wav;base64,UklGRkQDAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YSADAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgA==';   // a tenth of a second of silence
  const PRE = {}, PREV = {};   // preview links: being fetched, and ready (with the time, as links expire)
  const FRESH = 20 * 60000;
  function previewUrl(id) {
    if (PRE[id] && !(PREV[id] && Date.now() - PREV[id].at > FRESH)) return PRE[id];
    delete PREV[id];
    PRE[id] = (async () => {
      const { data: sd } = await db().auth.getSession(); const tk = sd && sd.session && sd.session.access_token;
      const res = await fetch(String(window.DEE_SUPABASE_URL || '').replace(/\/$/, '') + '/functions/v1/song-preview?song=' + encodeURIComponent(id), { headers: { Authorization: 'Bearer ' + tk, apikey: window.DEE_SUPABASE_ANON_KEY } });
      const out = await res.json().catch(() => ({}));
      if (!out || !out.url) delete PRE[id]; else PREV[id] = { out, at: Date.now() };
      return out || {};
    })().catch(() => { delete PRE[id]; return {}; });
    return PRE[id];
  }
  const readyUrl = (id) => (PREV[id] && Date.now() - PREV[id].at < FRESH) ? PREV[id].out : null;
  // The phone only lets sound start from a tap. So the song list and the first song's link are fetched before the tap,
  // and the tap itself starts the music. One audio player is kept and reused.
  let DZA = null, PRELIST = null, prepping = false;
  const player = () => { if (!DZA) { DZA = new Audio(); DZA.preload = 'auto'; DZA.setAttribute('playsinline', ''); } return DZA; };
  function buildList(rows) {
    let seen = {}; try { seen = JSON.parse(localStorage.getItem('rz-seen') || '{}') || {}; } catch (_) {}
    const uniq = new Set();
    const list = (rows || []).filter((r) => r && r.song_id && !r.is_mine && !uniq.has(String(r.song_id)) && uniq.add(String(r.song_id)));
    for (let k = list.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [list[k], list[j]] = [list[j], list[k]]; }
    list.sort((a, b) => (seen[a.song_id] || 0) - (seen[b.song_id] || 0));   // songs you haven't seen come first
    return list;
  }
  async function prepare() {
    if (prepping || !db() || (PRELIST && Date.now() - PRELIST.at < 10 * 60000 && PRELIST.list[0] && readyUrl(PRELIST.list[0].song_id))) return;
    prepping = true;
    try {
      const rows = await call('dee_community_releases', { p_limit: 200 });
      PRELIST = { list: buildList(rows), at: Date.now() };
      if (PRELIST.list[0]) await previewUrl(PRELIST.list[0].song_id);
    } catch (_) {}
    prepping = false;
  }
  const mmss = (t) => { t = Math.max(0, Math.floor(t || 0)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };

  // opts: { list: [{song_id, song_title, artist_name, public_artwork_url}], title, start }  (a playlist uses this too)
  async function discover(opts) {
    opts = (opts && typeof opts === 'object' && !opts.type) ? opts : {};
    if ($('rzDisc')) return;
    try { if (window.DeeListenEarn && window.DeeListenEarn.stop) window.DeeListenEarn.stop(); } catch (_) {}
    const audio = player();
    let list = opts.list ? opts.list.slice() : null;
    if (!list && PRELIST && Date.now() - PRELIST.at < 10 * 60000) { list = PRELIST.list; PRELIST = null; }
    // Start the sound inside this tap: the first song if its link is ready, otherwise a moment of silence that unlocks the player
    { const f = list && list[Math.max(0, Math.min(list.length - 1, Number(opts.start) || 0))], ready = f && readyUrl(f.song_id);
      try { audio.onended = audio.ontimeupdate = audio.onloadedmetadata = null; audio.src = ready ? ready.url : SILENT; const p = audio.play(); if (p && p.catch) p.catch(() => {}); } catch (_) {} }
    const w = document.createElement('div'); w.id = 'rzDisc'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-label', opts.title || 'Discover');
    const standalone = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true || /wv\)|RiseroomApp|DeeApp/i.test(navigator.userAgent);
    if (/iP(hone|ad|od)/.test(navigator.userAgent) && !standalone) w.classList.add('ios-web');   // room for Safari's bottom bar
    try { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); } catch (_) {}
    w.innerHTML = '<div class="dz-top"><button type="button" data-x aria-label="Close">✕</button><b>' + esc(opts.title || 'Discover') + '</b><span data-n></span></div><div class="dz-feed"><p class="dz-empty">Loading songs…</p></div>';
    document.body.appendChild(w); document.body.classList.add('rz-disc-on');
    const feed = w.querySelector('.dz-feed');
    // If the phone blocked sound at the start, the next touch anywhere starts it
    let blocked = false, unblockedAt = 0;
    const unblock = () => { if (!blocked || closed || cur < 0) return; blocked = false; unblockedAt = Date.now(); const sl = slide(cur); audio.play().then(() => { if (sl) sl.classList.remove('paused'); }).catch(() => { blocked = true; }); };
    w.addEventListener('touchend', unblock, { passive: true }); w.addEventListener('click', unblock);
    let rotT = 0;
    let cur = -1, tok = 0, liked = 0, made = 0, START = 0, LEN = 30, closed = false;
    let seen = {}; try { seen = JSON.parse(localStorage.getItem('rz-seen') || '{}') || {}; } catch (_) {}
    const done = () => {
      if (closed) return; closed = true; tok++;
      try { audio.pause(); audio.onended = audio.ontimeupdate = audio.onloadedmetadata = null; audio.removeAttribute('src'); audio.load(); } catch (_) {}
      setTimeout(prepare, 1500);   // ready for next time
      try { io.disconnect(); } catch (_) {} clearInterval(rotT);
      document.removeEventListener('keydown', keys); w.remove(); document.body.classList.remove('rz-disc-on');
      try { localStorage.setItem('rz-seen', JSON.stringify(seen)); } catch (_) {}
      if (liked) { homeAt = 0; if (window.RRShop) window.RRShop.paintHome(true); paintHome(true); toast('♥ ' + liked + (liked === 1 ? ' song' : ' songs') + ' added to your favourites'); }
    };
    w.querySelector('[data-x]').onclick = done;
    const keys = (e) => { if (e.key === 'Escape') done(); if (e.key === 'ArrowDown') go(cur + 1); if (e.key === 'ArrowUp') go(cur - 1); if (e.key === ' ') { e.preventDefault(); toggle(); } };
    document.addEventListener('keydown', keys);
    if (!list) {
      try { list = buildList(await call('dee_community_releases', { p_limit: 200 })); }
      catch (e) { feed.innerHTML = '<p class="dz-empty">' + esc(say(e)) + '</p>'; return; }
    }
    if (closed) return;
    if (list[0]) previewUrl(list[0].song_id);
    if (!list.length) { feed.innerHTML = '<p class="dz-empty">No songs here yet. Come back soon.</p>'; return; }
    feed.innerHTML = '';
    const slide = (i) => feed.querySelector('.dz-s[data-i="' + i + '"]');
    const io = new IntersectionObserver((ents) => { ents.forEach((en) => { if (en.isIntersecting && en.intersectionRatio >= 0.6) activate(Number(en.target.dataset.i)); }); }, { root: feed, threshold: [0.6] });
    function make(n) {
      const end = Math.min(list.length, made + n);
      for (; made < end; made++) {
        const r = list[made], i = made;
        const s = document.createElement('section'); s.className = 'dz-s paused'; s.dataset.i = i;
        s.innerHTML = '<div class="dz-bg"></div><div class="dz-main"><button type="button" class="dz-cv" data-cv aria-label="Play or pause. Tap twice to like.">🎵<span class="dz-pp">▶</span></button><span class="dz-burst">♥</span></div>' +
          '<div class="dz-low"><div class="dz-info"><div class="dz-cmt" data-cmt role="button" tabindex="0" hidden></div><b class="dz-t">' + esc(r.song_title || r.title || 'Song') + '</b>' +
          '<div class="dz-a"><span>' + esc(r.artist_name || r.artist || '') + '</span><button type="button" class="dz-fol" data-f hidden>Follow</button></div>' +
          '<div class="dz-wave" data-w role="slider" aria-label="Move through the preview" aria-valuemin="0" aria-valuemax="30" aria-valuenow="0">' + waveBars(r.song_id).map((h) => '<i style="height:' + h + '%"></i>').join('') + '</div>' +
          '<div class="dz-time"><span data-cur>0:00</span><span data-len>0:30</span></div>' +
          '<span class="dz-lab">Love it? Listen on</span><div class="dz-lk" data-lk><button type="button" data-open>▶ Full song here</button></div></div>' +
          '<div class="dz-rail"><button type="button" data-like aria-label="Like"><span>' + IC.heart + '</span><small data-ln>Like</small></button>' +
          '<button type="button" data-cm aria-label="Comments"><span>' + IC.talk + '</span><small data-cn>Comment</small></button>' +
          '<button type="button" data-gift aria-label="Gift the artist"><span>' + IC.gift + '</span><small>Gift</small></button>' +
          '<button type="button" data-share aria-label="Share"><span>' + IC.share + '</span><small>Share</small></button></div></div>' +
          (i === 0 && list.length > 1 ? '<p class="dz-hint">↑ Swipe up for the next song</p>' : '');
        feed.appendChild(s);
        const cv = s.querySelector('[data-cv]'), bg = s.querySelector('.dz-bg');
        const put = (u) => { if (!u) return; const v = "url('" + String(u).replace(/'/g, '%27') + "')"; cv.style.backgroundImage = v; bg.style.backgroundImage = v; if (cv.firstChild && cv.firstChild.nodeType === 3) cv.firstChild.remove(); };
        if (r.public_artwork_url || r.artwork_url || r.artwork) put(r.public_artwork_url || r.artwork_url || r.artwork);
        else { const tmp = document.createElement('span'); art(r.song_id, '', tmp).then(() => { const m = /url\(['"]?(.*?)['"]?\)/.exec(tmp.style.backgroundImage || ''); if (m) put(m[1]); }); }
        const main = s.querySelector('.dz-main'); let tapT = 0, last = 0, lx = 0, ly = 0;
        cv.onclick = (e) => e.preventDefault();
        main.addEventListener('dblclick', (e) => e.preventDefault());
        main.addEventListener('pointerup', (e) => {
          if (e.pointerType === 'mouse' && e.button !== 0) return;
          const now = Date.now(), near = Math.abs(e.clientX - lx) < 40 && Math.abs(e.clientY - ly) < 40;
          if (now - last < 320 && near) { clearTimeout(tapT); tapT = 0; last = 0; like(i, true, e.clientX, e.clientY); return; }
          last = now; lx = e.clientX; ly = e.clientY;
          clearTimeout(tapT); tapT = setTimeout(() => { tapT = 0; if (i === cur) toggle(); else go(i); }, 320);
        });
        const wv = s.querySelector('[data-w]');
        const seek = (x) => { if (i !== cur || !audio.duration) return; const b = wv.getBoundingClientRect(); audio.currentTime = START + Math.max(0, Math.min(1, (x - b.left) / b.width)) * LEN; };
        wv.addEventListener('pointerdown', (e) => { seek(e.clientX); wv.setPointerCapture && wv.setPointerCapture(e.pointerId); });
        wv.addEventListener('pointermove', (e) => { if (e.buttons) seek(e.clientX); });
        s.querySelector('[data-like]').onclick = () => like(i, false);
        s.querySelector('[data-cm]').onclick = () => comments(r, i);
        const strip = s.querySelector('[data-cmt]');
        strip.addEventListener('click', (e) => {
          const lb = e.target.closest('[data-cl]'); if (lb) { e.stopPropagation(); likeComment(i, lb); return; }
          const pf = e.target.closest('[data-pf]'); if (pf) { e.stopPropagation(); profile(i, pf.dataset.pf); return; }
          comments(r, i);
        });
        strip.addEventListener('keydown', (e) => { if (e.key === 'Enter') comments(r, i); });
        s.querySelector('[data-gift]').onclick = () => { if (S().gift) S().gift({ song: r.song_id, name: r.artist_name || r.artist || 'the artist', title: r.song_title || r.title || '' }); else toast('Gifts open soon.'); };
        s.querySelector('[data-share]').onclick = () => share(r);
        s.querySelector('[data-open]').onclick = () => { done(); openSong(r.song_id); };
        io.observe(s);
      }
    }
    function go(i) { if (i < 0 || i >= list.length) return; if (i >= made) make(i - made + 3); feed.scrollTo({ top: i * feed.clientHeight, behavior: 'smooth' }); }
    function toggle() { if (cur < 0 || Date.now() - unblockedAt < 800) return; const s = slide(cur); blocked = false; if (audio.paused) { if (!audio.src || audio.src === SILENT) play(cur); else audio.play().then(() => { s.classList.remove('paused'); played(list[cur].song_id, 'discover'); }).catch(() => {}); } else { audio.pause(); s.classList.add('paused'); } }
    function activate(i) {
      if (i === cur || closed) return;
      if (cur >= 0) { const o = slide(cur); if (o) o.classList.add('paused'); }
      cur = i; seen[list[i].song_id] = Date.now();
      w.querySelector('[data-n]').textContent = list.length > 1 ? (i + 1) + ' / ' + list.length : '';
      if (i >= made - 3) make(6);
      details(i); play(i);
      clearInterval(rotT); rotT = setInterval(() => rotate(i), 5000);
      if (list[i + 1]) previewUrl(list[i + 1].song_id);   // the next song starts with no wait
    }
    async function play(i) {
      const my = ++tok, s = slide(i), r = list[i];
      const pre = readyUrl(r.song_id), same = !!(pre && audio.src === pre.url);   // already started by the tap
      if (!same) { try { audio.pause(); } catch (_) {} s.classList.add('paused'); }
      paintWave(s, 0);
      const out = await previewUrl(r.song_id);
      if (my !== tok || closed) return;
      if (!out.url) { s.querySelector('[data-cur]').textContent = 'Preview not ready'; return; }
      START = 0; LEN = 30;
      const meta = () => { if (my !== tok) return; const d = audio.duration || 30; START = out.full && d > 80 ? 30 : 0; LEN = Math.max(1, Math.min(30, d - START)); s.querySelector('[data-len]').textContent = mmss(LEN); try { if (START && audio.currentTime < START) audio.currentTime = START; } catch (_) {} };
      audio.onloadedmetadata = meta;
      audio.ontimeupdate = () => { if (my !== tok) return; const t = audio.currentTime - START; paintWave(s, t / LEN); s.querySelector('[data-cur]').textContent = mmss(t); if (t >= LEN - 0.2) { audio.pause(); i + 1 < list.length ? go(i + 1) : s.classList.add('paused'); } };
      audio.onended = () => { if (my === tok) { i + 1 < list.length ? go(i + 1) : s.classList.add('paused'); } };
      if (audio.src !== out.url) audio.src = out.url; else if (audio.readyState >= 1) meta();
      if (!audio.paused) { blocked = false; s.classList.remove('paused'); played(r.song_id, 'discover'); return; }
      try { await audio.play(); blocked = false; if (my === tok) { s.classList.remove('paused'); played(r.song_id, 'discover'); } } catch (_) { s.classList.add('paused'); blocked = true; }   // the next touch (or the ▶ on the cover) starts it
    }
    function paintWave(s, p) {
      const n = Math.round(Math.max(0, Math.min(1, p || 0)) * WAVE_N), bars = s.querySelectorAll('.dz-wave i');
      bars.forEach((b, k) => b.classList.toggle('on', k < n));
      s.querySelector('[data-w]').setAttribute('aria-valuenow', String(Math.round((p || 0) * 30)));
    }
    async function details(i) {
      const s = slide(i), r = list[i]; if (s._got) return; s._got = true;
      const id = String(r.song_id);
      Promise.resolve(db().rpc('dee_song_like_stats', { p_song: id })).then((x) => { if (x && x.data) paintLike(s, x.data); }).catch(() => {});
      loadComments(i);
      if (!off.follow) call('dee_follow_info', { p_kind: 'song', p_ref: id }).then((x) => paintFol(s, r, x)).catch((e) => guard('follow', e));
      try {
        const links = window.DeeListenEarn && window.DeeListenEarn.links ? await window.DeeListenEarn.links(r) : [];
        const lk = s.querySelector('[data-lk]');
        if (!(links || []).length) s.querySelector('.dz-lab').textContent = 'Love it?';
        (links || []).forEach(([label, url]) => { const a = document.createElement('a'); a.href = url; a.target = '_blank'; a.rel = 'noopener'; a.innerHTML = '<i style="background:' + (DOT[label] || '#cfd8f0') + '"></i>' + esc(label); lk.appendChild(a); });
      } catch (_) {}
    }
    function paintLike(s, st) {
      s._liked = !!(st && st.liked); const b = s.querySelector('[data-like]');
      b.classList.toggle('on', s._liked); b.setAttribute('aria-pressed', String(s._liked));
      s.querySelector('[data-ln]').textContent = Number(st && st.total) ? Number(st.total).toLocaleString('en-NG') : 'Like';
    }
    function paintFol(s, r, x) {
      const b = s.querySelector('[data-f]'); if (!x || x.me) { b.hidden = true; return; }
      b.hidden = false; b.classList.toggle('on', !!x.following); b.textContent = x.following ? 'Following' : 'Follow';
      b.onclick = async () => { b.disabled = true; try { const y = await call('dee_follow', { p_kind: 'song', p_ref: String(r.song_id), p_on: !x.following }); paintFol(s, r, y); if (!x.following) toast('You\'ll hear when ' + (y.name || x.name) + ' releases a song.'); } catch (e) { toast(say(e)); } b.disabled = false; };
    }
    async function like(i, fromTap, px, py) {
      const s = slide(i), r = list[i]; if (!s) return;
      if (fromTap) {
        const bu = s.querySelector('.dz-burst'), m = s.querySelector('.dz-main').getBoundingClientRect();
        if (px != null) { bu.style.left = (px - m.left) + 'px'; bu.style.top = (py - m.top) + 'px'; } else { bu.style.left = '50%'; bu.style.top = '50%'; }
        bu.classList.remove('go'); void bu.offsetWidth; bu.classList.add('go');
        try { navigator.vibrate && navigator.vibrate(12); } catch (_) {}
        if (s._liked) return;
      }
      const want = fromTap ? true : !s._liked, b = s.querySelector('[data-like]');
      b.disabled = true;
      const x = await Promise.resolve(db().rpc('dee_song_toggle_like', { p_song: String(r.song_id), p_like: want })).catch((e) => ({ error: e }));
      b.disabled = false;
      if (x.error) { toast(say(x.error)); return; }
      paintLike(s, x.data || { liked: want, total: 0 });
      if (want) liked++; else liked = Math.max(0, liked - 1);
    }
    // Comments on the song show right on the card (the most liked first) and can be liked there
    const TINT = ['#f2c46d', '#7fb0ff', '#7fdcd6', '#f59fb8', '#b9a3ff', '#9be29b'];
    const tint = (n) => { let h = 0; for (const ch of String(n || '?')) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return TINT[h % TINT.length]; };
    async function loadComments(i) {
      const s = slide(i), r = list[i]; if (!s) return;
      let rows = null, rich = true;
      try { const x = await db().rpc('dee_song_comments_thread', { p_song: String(r.song_id), p_limit: 60 }); if (x.error) throw x.error; rows = x.data || []; }
      catch (e) {
        rich = false;
        try { const x = await db().rpc('dee_song_comments_list', { p_song: String(r.song_id), p_limit: 40 }); if (x.error) throw x.error; rows = x.data || []; } catch (_) { rows = null; }
      }
      if (rows == null || closed) return;
      const tops = rows.filter((c) => c && c.body && !c.parent_id)
        .sort((a, b) => (Number(b.likes || 0) - Number(a.likes || 0)) || (Date.parse(b.created_at) - Date.parse(a.created_at))).slice(0, 5);
      s._cm = { all: rows, tops, rich, k: 0 };
      s.querySelector('[data-cn]').textContent = rows.length ? Number(rows.length).toLocaleString('en-NG') : 'Comment';
      paintCmt(s);
    }
    function paintCmt(s) {
      const st = s._cm, el = s.querySelector('[data-cmt]'); if (!st || !el) return;
      el.hidden = false;
      if (!st.tops.length) { el.className = 'dz-cmt empty'; el.innerHTML = '💬 Be the first to comment'; el.setAttribute('aria-label', 'Write the first comment'); return; }
      const c = st.tops[st.k % st.tops.length];
      el.className = 'dz-cmt';
      el.setAttribute('aria-label', 'Comments. ' + (c.display_name || 'A member') + ' said: ' + c.body);
      el.innerHTML = '<button type="button" class="av" data-av data-pf="' + esc(c.id) + '" aria-label="See ' + esc(c.display_name || 'this member') + '\'s profile" style="background-color:' + tint(c.display_name) + '">' + esc(String(c.display_name || '?').trim().charAt(0).toUpperCase() || '?') + '</button>' +
        '<span class="tx"><b data-pf="' + esc(c.id) + '" role="button" tabindex="0">' + esc(c.display_name || 'A member') + '</b>' + (c.is_artist ? '<i>Artist</i>' : '') + esc(c.body) + '</span>' +
        (st.rich ? '<button type="button" class="lk' + (c.i_liked ? ' on' : '') + '" data-cl="' + esc(c.id) + '" aria-pressed="' + !!c.i_liked + '" aria-label="Like this comment">' + IC.heart + '<span>' + (Number(c.likes) ? Number(c.likes) : '') + '</span></button>' : '');
      const av = el.querySelector('[data-av]');
      if (av && window.DeeMemberCard && window.DeeMemberCard.paintAvatar && (c.avatar_url || c.avatar_style)) { try { window.DeeMemberCard.paintAvatar(av, c.display_name, c.avatar_url, c.avatar_style, 28); } catch (_) {} }
    }
    function profile(i, id) {
      const s = slide(i), c = s && s._cm && s._cm.all.find((x) => String(x.id) === String(id)); if (!c) return;
      clearInterval(rotT); rotT = setInterval(() => rotate(i), 5000);
      if (window.DeeMemberCard && window.DeeMemberCard.open) window.DeeMemberCard.open(c.id, { name: c.display_name, url: c.avatar_url, style: c.avatar_style });
      else comments(list[i], i);
    }
    function rotate(i) {
      const s = slide(i); if (!s || i !== cur || !s._cm || s._cm.tops.length < 2) return;
      const el = s.querySelector('[data-cmt]'); el.classList.add('fade');
      setTimeout(() => { s._cm.k++; paintCmt(s); }, 260);
    }
    async function likeComment(i, b) {
      const s = slide(i); if (!s || !s._cm) return;
      const c = s._cm.all.find((x) => String(x.id) === b.dataset.cl); if (!c) return;
      const want = !c.i_liked;
      c.i_liked = want; c.likes = Math.max(0, Number(c.likes || 0) + (want ? 1 : -1)); paintCmt(s);
      clearInterval(rotT); rotT = setInterval(() => rotate(i), 5000);   // stay on this comment a little longer
      const x = await Promise.resolve(db().rpc('dee_comment_like', { p_kind: 'song', p_comment: c.id, p_like: want })).catch((e) => ({ error: e }));
      if (x.error) { c.i_liked = !want; c.likes = Math.max(0, Number(c.likes || 0) + (want ? -1 : 1)); paintCmt(s); toast(say(x.error)); return; }
      if (x.data) { c.i_liked = !!x.data.liked; c.likes = Number(x.data.total || 0); paintCmt(s); }
    }
    function comments(r, i) {
      if (!S().sheet) return;
      S().sheet('💬 ' + (r.song_title || r.title || 'Comments'), '<div id="rzDcm"><p class="rs-s">Loading comments…</p></div>');
      const h = $('rzDcm');
      if (window.DeeSongComments && window.DeeSongComments.mount) { h.innerHTML = ''; window.DeeSongComments.mount(h, String(r.song_id)); }
      else h.innerHTML = '<p class="rs-s">Open the song page to read and write comments.</p>';
      // when the comments close, bring the card up to date
      const t = setInterval(() => { if (document.body.contains(h)) return; clearInterval(t); if (!closed && i != null) loadComments(i); }, 600);
    }
    function share(r) {
      const url = location.origin + location.pathname + '?song=' + encodeURIComponent(r.song_id);
      const text = (r.song_title || 'This song') + ' by ' + (r.artist_name || 'an artist') + ' on ' + BRAND;
      if (navigator.share) { navigator.share({ title: text, text, url }).catch(() => {}); return; }
      try { navigator.clipboard.writeText(text + ': ' + url); toast('Link copied'); } catch (_) { toast(url); }
    }
    make(Math.min(6, list.length));
    const st = Math.max(0, Math.min(list.length - 1, Number(opts.start) || 0));
    if (st) { if (st >= made) make(st - made + 3); feed.scrollTop = st * feed.clientHeight; }
  }

  // ---------- song and album pages: follow the artist, reactions, behind-the-song video ----------
  let pageTok = 0;
  async function paintSongPage() {
    const d = $('leDetail'); if (!d || d.hidden) return;
    const card = d.querySelector('.ln-dcard'); if (!card) return;
    const album = d.dataset.album || '';
    const firstTrack = album ? d.querySelector('.le-track[data-le-song]') : null;
    const pb = $('leDPlay');
    const song = album ? (firstTrack && firstTrack.dataset.leSong) : (pb && pb.dataset.leSong);
    if (!song) return;
    const key = album || song;
    let f = $('rzFollow');
    if (f && f.dataset.key === key && f.parentElement) return;
    if (f) f.remove(); const old = $('rzReacts'); if (old) old.remove(); const ov = $('rzVid'); if (ov) ov.remove();
    f = document.createElement('div'); f.id = 'rzFollow'; f.dataset.key = key;
    const r = document.createElement('div'); r.id = 'rzReacts'; r.className = 'rz-reacts'; r.dataset.key = key;
    card.insertAdjacentElement('beforebegin', f);
    (($('rxActs') && $('rxActs').parentElement === card.parentElement) ? $('rxActs') : card).insertAdjacentElement('afterend', r);
    const my = ++pageTok;
    const [info, rx, cv] = await Promise.all([
      off.follow ? null : call('dee_follow_info', { p_kind: 'song', p_ref: song }).catch((e) => { guard('follow', e); return null; }),
      off.react ? null : call('dee_reactions_get', { p_type: 'song', p_ids: [key] }).catch((e) => { guard('react', e); return null; }),
      off.canvas ? null : call('dee_canvas_get', { p_songs: [song] }).catch((e) => { guard('canvas', e); return null; })]);
    if (my !== pageTok) return;
    // follow
    const paintF = (x) => {
      if (!x) { f.innerHTML = ''; return; }
      f.innerHTML = '<span><b>' + esc(x.name) + '</b> · ' + Number(x.followers || 0) + (Number(x.followers) === 1 ? ' follower' : ' followers') + '</span>' +
        (x.me ? '' : '<button type="button" class="rz-btn' + (x.following ? ' on' : '') + '" data-f>' + (x.following ? '✓ Following' : '+ Follow') + '</button>');
      const b = f.querySelector('[data-f]');
      if (b) b.onclick = async () => { b.disabled = true; try { paintF(await call('dee_follow', { p_kind: 'song', p_ref: song, p_on: !x.following })); if (!x.following) toast('You\'ll get a notification when ' + x.name + ' releases a song.'); } catch (e) { toast(say(e)); b.disabled = false; } };
    };
    paintF(info);
    // reactions (an album's reactions belong to the album)
    const paintR = (x) => {
      if (off.react) { r.innerHTML = ''; return; }
      x = x || {}; const mine = new Set(x.mine || []);
      r.innerHTML = EMO.map(([k, e]) => '<button type="button" data-e="' + k + '" class="' + (mine.has(k) ? 'on' : '') + '" aria-pressed="' + mine.has(k) + '">' + e + (Number(x[k]) ? ' ' + x[k] : '') + '</button>').join('');
      r.onclick = async (ev) => { const b = ev.target.closest('[data-e]'); if (!b) return; b.disabled = true; try { paintR(await call('dee_react', { p_type: 'song', p_id: key, p_emoji: b.dataset.e, p_on: !mine.has(b.dataset.e) }) || {}); } catch (e) { toast(say(e)); b.disabled = false; } };
    };
    paintR(rx && rx[key]);
    // video behind the cover
    const cover = d.querySelector('.ln-dcover');
    const path = cv && cv[song];
    if (cover) {
      const v0 = cover.querySelector('video.rz-canvas'); if (v0) v0.remove();
      if (path) {
        const v = document.createElement('video'); v.className = 'rz-canvas'; v.muted = true; v.loop = true; v.playsInline = true; v.autoplay = true; v.setAttribute('playsinline', ''); v.setAttribute('muted', '');
        v.src = String(window.DEE_SUPABASE_URL || '').replace(/\/$/, '') + '/storage/v1/object/public/song-canvas/' + path.split('/').map(encodeURIComponent).join('/');
        cover.appendChild(v); v.play().catch(() => {});
      }
    }
    if (info && info.me && !album && !off.canvas) {
      const b = document.createElement('button'); b.type = 'button'; b.id = 'rzVid'; b.className = 'rz-vid'; b.textContent = path ? '🎬 Change the video behind your song' : '🎬 Add a video behind your song (3 to 15 seconds)';
      b.onclick = () => uploadVideo(song, !!path);
      r.insertAdjacentElement('afterend', b);
    }
  }
  function uploadVideo(song, has) {
    const box = S().sheet('🎬 Video behind your song', '<p class="rs-s">A short looping video (3 to 15 seconds, up to 10 MB) that plays behind your cover on your song page. No sound is played from it. It goes live straight away; videos that break the rules are removed.</p>' +
      '<input type="file" id="rzVF" accept="video/mp4,video/quicktime,video/webm" class="rs-in" style="padding:10px">' +
      '<video id="rzVP" muted loop playsinline style="display:none;width:100%;max-height:40dvh;border-radius:16px;margin-top:10px;object-fit:cover"></video>' +
      '<button type="button" class="rs-go" id="rzVGo" disabled>Upload the video</button>' + (has ? '<button type="button" class="rz-vid" id="rzVDel">Remove the video</button>' : '') + '<p class="rs-msg" id="rzVM" role="status"></p>');
    let file = null;
    $('rzVF').onchange = () => {
      file = $('rzVF').files[0]; const m = $('rzVM'); m.textContent = ''; $('rzVGo').disabled = true;
      if (!file) return;
      if (file.size > 10 * 1024 * 1024) { m.textContent = 'This video is too big. Keep it under 10 MB.'; file = null; return; }
      const v = $('rzVP'); v.src = URL.createObjectURL(file); v.style.display = 'block';
      v.onloadedmetadata = () => { if (v.duration > 16) { m.textContent = 'Keep it 15 seconds or shorter.'; file = null; return; } if (v.duration < 2) { m.textContent = 'Use a video of at least 3 seconds.'; file = null; return; } v.play().catch(() => {}); $('rzVGo').disabled = false; };
      v.onerror = () => { m.textContent = 'This video can\'t be read. Try an MP4.'; file = null; };
    };
    $('rzVGo').onclick = async () => {
      if (!file) return; const go = $('rzVGo'), m = $('rzVM'); go.disabled = true; m.textContent = 'Uploading…';
      try {
        const uid = ctx().user.id, ext = (file.name.split('.').pop() || 'mp4').toLowerCase().replace(/[^a-z0-9]/g, '') || 'mp4';
        const path = uid + '/' + song + '-' + Date.now() + '.' + ext;
        const up = await db().storage.from('song-canvas').upload(path, file, { contentType: file.type || 'video/mp4', upsert: false });
        if (up.error) throw up.error;
        await call('dee_canvas_set', { p_song: song, p_path: path });
        S().done(box, '🎬', 'Your video is live', 'It plays behind your cover on your song page.');
        const f = $('rzFollow'); if (f) f.dataset.key = ''; paintSongPage();
      } catch (e) { go.disabled = false; m.textContent = say(e); }
    };
    const del = $('rzVDel'); if (del) del.onclick = async () => { try { await call('dee_canvas_remove', { p_song: song }); S().done(box, '✓', 'Video removed', ''); const f = $('rzFollow'); if (f) f.dataset.key = ''; paintSongPage(); } catch (e) { $('rzVM').textContent = say(e); } };
  }

  // ---------- reactions on comments ----------
  // The row is added at once with its full height (no jumping), then the numbers are filled in.
  const CR = {};
  let cTimer = 0;
  function paintCommentReacts() {
    if (off.react) return;
    const items = [...document.querySelectorAll('.sc-item')].filter((it) => !it.querySelector('.rz-creacts'));
    const need = [];
    items.forEach((it) => {
      const b = it.querySelector('[data-card]'); const id = b && b.dataset.card; if (!id) return;
      const box = document.createElement('div'); box.className = 'rz-creacts'; box.dataset.id = id;
      const paint = (x) => { x = x || {}; const mine = new Set(x.mine || []);
        box.innerHTML = EMO.slice(0, 3).map(([k, e]) => '<button type="button" data-e="' + k + '" class="' + (mine.has(k) ? 'on' : '') + '">' + e + (Number(x[k]) ? ' ' + x[k] : '') + '</button>').join('');
        box.onclick = async (ev) => { const t = ev.target.closest('[data-e]'); if (!t) return; t.disabled = true; try { CR[id] = await call('dee_react', { p_type: 'comment', p_id: id, p_emoji: t.dataset.e, p_on: !mine.has(t.dataset.e) }); paint(CR[id]); } catch (e2) { toast(say(e2)); t.disabled = false; } };
      };
      box._paint = paint; paint(CR[id]);
      (it.querySelector('.sc-main') || it).appendChild(box);
      if (CR[id] === undefined) need.push(id);
    });
    if (!need.length) return;
    clearTimeout(cTimer);
    cTimer = setTimeout(async () => {
      let map = {};
      try { map = await call('dee_reactions_get', { p_type: 'comment', p_ids: need }) || {}; } catch (e) { guard('react', e); if (off.react) document.querySelectorAll('.rz-creacts').forEach((x) => x.remove()); return; }
      need.forEach((id) => { CR[id] = map[id] || {}; document.querySelectorAll('.rz-creacts[data-id="' + id + '"]').forEach((x) => x._paint && x._paint(CR[id])); });
    }, 300);
  }

  // ---------- member card: follow ----------
  let lastRef = null;
  document.addEventListener('click', (e) => {
    const c = e.target.closest && e.target.closest('[data-card]'); if (c) { lastRef = { kind: 'comment', ref: c.dataset.card }; return; }
    const a = e.target.closest && e.target.closest('[data-artist]'); if (a) lastRef = { kind: 'account', ref: a.dataset.artist };
  }, true);
  async function paintCardFollow() {
    const body = $('mcBody'); if (!body || !lastRef || off.follow) return;
    if (body.querySelector('#rzMcF') || body.querySelector('.mc-sub') && /Loading/.test(body.querySelector('.mc-sub').textContent)) return;
    const box = document.createElement('div'); box.id = 'rzMcF'; box.style.cssText = 'display:flex;justify-content:center;margin:12px 0 4px';
    const top = body.querySelector('.mc-top'); if (!top) return; top.insertAdjacentElement('afterend', box);
    const ref = lastRef;
    let x; try { x = await call('dee_follow_info', { p_kind: ref.kind, p_ref: ref.ref }); } catch (e) { guard('follow', e); box.remove(); return; }
    if (!x || x.me) { box.remove(); return; }
    const paint = (y) => { box.innerHTML = '<button type="button" class="rz-btn' + (y.following ? ' on' : ' gold') + '">' + (y.following ? '✓ Following' : '+ Follow') + '</button><span class="rz-sub" style="align-self:center;margin-left:10px">' + Number(y.followers || 0) + ' followers</span>';
      box.querySelector('button').onclick = async (ev) => { ev.stopPropagation(); try { paint(await call('dee_follow', { p_kind: ref.kind, p_ref: ref.ref, p_on: !y.following })); } catch (e) { toast(say(e)); } }; };
    paint(x);
  }

  // ---------- Community: daily poll and collab board ----------
  // Under the "Community · Feed | Releases" heading, not above it
  function placeC(host, el, after) {
    const head = host.querySelector('.acb-head');
    const a = (after && after.parentElement === host) ? after : (head && head.parentElement === host ? head : null);
    if (a) { if (el.previousElementSibling !== a) a.insertAdjacentElement('afterend', el); }
    else if (el.parentElement !== host) host.insertBefore(el, host.firstChild);
  }
  // ---------- Music tab: Tonight's pick (free vote for the song that plays in the music room at 8:30pm) ----------
  let POLL = null, pollAt = 0, pollBusy = false;
  async function paintPoll(force) {
    const root = $('leRoot'); if (!root || !root.querySelector('.le-top') || off.poll) return;
    if ((force || Date.now() - pollAt > 60000) && !pollBusy) {
      pollBusy = true;
      try { POLL = await call('dee_poll_now'); } catch (e) { guard('poll', e); POLL = null; }
      pollAt = Date.now(); pollBusy = false;
    }
    let el = $('rzPoll');
    const p = POLL;
    if (!p || !p.options || !p.options.length) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('section'); el.id = 'rzPoll'; el.className = 'rz-card rz-poll'; }
    const bar = $('rzMBar');
    const anchor = bar && bar.parentElement === root ? bar : null;
    if (anchor) { if (el.previousElementSibling !== anchor) anchor.insertAdjacentElement('afterend', el); }
    else if (el.parentElement !== root || root.firstElementChild !== el) root.insertBefore(el, root.firstChild);
    const key = JSON.stringify([p.mine, p.winner, p.options.map((o) => o.votes)]);
    if (el.dataset.key === key) return;
    el.dataset.key = key;
    const tot = p.options.reduce((a, o) => a + Number(o.votes || 0), 0) || 0, closed = !!p.winner, shown = p.mine || closed;
    el.innerHTML = '<div class="rz-h"><h3>🗳️ Tonight\'s pick</h3><span class="rz-sub">' + (closed ? 'Closed' : 'Plays at 8:30pm') + '</span></div><p class="rz-sub" style="margin:4px 0 0">Which song should play in the music room tonight? Free, one vote.</p>' +
      p.options.map((o) => { const pc = tot ? Math.round(o.votes / tot * 100) : 0; return '<button type="button" class="opt' + (p.mine === o.n ? ' me' : '') + '" data-n="' + o.n + '"' + (closed ? ' disabled' : '') + '><i style="width:' + (shown ? pc : 0) + '%"></i><span><span>' + (p.winner === o.n ? '🏆 ' : '') + esc(o.title) + ' <small>' + esc(o.artist || '') + '</small></span>' + (shown ? '<b>' + pc + '%</b>' : '') + '</span></button>'; }).join('');
    el.onclick = async (e) => { const b = e.target.closest('[data-n]'); if (!b || b.disabled) return; b.disabled = true; try { await call('dee_poll_vote', { p_choice: Number(b.dataset.n) }); toast('🗳️ Vote counted. The winner plays at 8:30pm.'); await paintPoll(true); } catch (err) { b.disabled = false; toast(say(err)); } };
  }

  // ---------- Community: collab board ----------
  async function paintCommunity() {
    const host = $('apCommunity'); if (!host || !db()) return;
    const oldPoll = host.querySelector('#rzPoll'); if (oldPoll) oldPoll.remove();   // Tonight's pick lives on the Music tab now
    // collab board
    if (!off.collab) {
      let l; try { l = await call('dee_collab_list'); } catch (e) { guard('collab', e); return; }
      let el = $('rzCollab');
      if (!el) { el = document.createElement('section'); el.id = 'rzCollab'; el.className = 'rz-card'; }
      placeC(host, el, null);
      const isArtist = (() => { try { return (JSON.parse(sessionStorage.getItem('deeLeRows') || '[]') || []).some((r) => r && r.is_mine); } catch (_) { return false; } })();
      el.innerHTML = '<div class="rz-h"><h3>🤝 Collab board</h3>' + (isArtist ? '<button type="button" class="rz-btn gold" data-post style="min-height:34px">Post</button>' : '') + '</div><p class="rz-sub" style="margin:4px 0 0">Artists looking for features, producers and writers.</p>' +
        (l.length ? l.slice(0, 6).map((c) => '<div class="rz-co"><b>' + esc(c.title) + '</b><small>' + esc(c.name) + (c.genre ? ' · ' + esc(c.genre) : '') + ' · ' + Number(c.interested || 0) + ' interested</small>' + (c.details ? '<p>' + esc(c.details) + '</p>' : '') +
          '<div class="acts">' + (c.mine ? '<button type="button" class="rz-btn" data-close="' + esc(c.id) + '">Close</button>' : c.me_in ? '<span class="rz-btn on" style="cursor:default">✓ You\'re interested</span>' : '<button type="button" class="rz-btn gold" data-in="' + esc(c.id) + '">I\'m interested</button>') + '</div>' +
          (c.mine && (c.people || []).length ? '<div class="pp">' + c.people.map((p) => '<div><span><b>' + esc(p.name) + '</b> · ' + Number(p.songs || 0) + ' songs' + (p.message ? '<br><small>' + esc(p.message) + '</small>' : '') + '</span>' + (p.accepted ? '<span class="rz-sub">Connected</span>' : '<button type="button" class="rz-btn" data-ok="' + esc(p.id) + '">Connect</button>') + '</div>').join('') + '</div>' : '') + '</div>').join('')
          : '<p class="rz-sub" style="margin:10px 0 0">No collabs yet.' + (isArtist ? ' Be the first to post.' : '') + '</p>');
      el.onclick = async (e) => {
        if (e.target.closest('[data-post]')) return postCollab();
        const i = e.target.closest('[data-in]'); if (i) return interested(i.dataset.in);
        const c = e.target.closest('[data-close]'); if (c) { await call('dee_collab_close', { p_id: c.dataset.close }).catch(() => {}); return paintCommunity(); }
        const o = e.target.closest('[data-ok]'); if (o) { o.disabled = true; try { const r = await call('dee_collab_accept', { p_interest: o.dataset.ok }); toast('Connected. Their email: ' + (r.email || 'sent to your notifications')); paintCommunity(); } catch (err) { toast(say(err)); o.disabled = false; } }
      };
    }
  }
  function postCollab() {
    const box = S().sheet('🤝 Post a collab', '<label class="rs-lab" for="rzCT">What are you looking for?</label><input class="rs-in" id="rzCT" maxlength="80" placeholder="Need a female singer for an afrobeat hook">' +
      '<label class="rs-lab" for="rzCG">Genre</label><input class="rs-in" id="rzCG" maxlength="30" placeholder="Afrobeat">' +
      '<label class="rs-lab" for="rzCD">Details (optional)</label><textarea class="rs-in" id="rzCD" maxlength="300" placeholder="Tempo, mood, deadline… No phone numbers or links. You share contacts when you connect."></textarea>' +
      '<button type="button" class="rs-go" id="rzCGo">Post it</button><p class="rs-msg" id="rzCM" role="status"></p>');
    $('rzCGo').onclick = async () => { const go = $('rzCGo'); go.disabled = true; try { await call('dee_collab_post', { p_title: $('rzCT').value, p_genre: $('rzCG').value, p_details: $('rzCD').value }); S().done(box, '🤝', 'Your collab is posted', 'Artists who are interested show up on your post. Tap Connect to swap emails.'); paintCommunity(); } catch (e) { go.disabled = false; $('rzCM').textContent = say(e); } };
  }
  function interested(id) {
    const box = S().sheet('🤝 I\'m interested', '<label class="rs-lab" for="rzIM">A short message (optional)</label><textarea class="rs-in" id="rzIM" maxlength="200" placeholder="I sing afrobeat. Check my songs on Riseroom."></textarea>' +
      '<button type="button" class="rs-go" id="rzIGo">Send</button><p class="rs-msg" id="rzIMs" role="status"></p>');
    $('rzIGo').onclick = async () => { const go = $('rzIGo'); go.disabled = true; try { await call('dee_collab_interested', { p_id: id, p_message: $('rzIM').value }); S().done(box, '🤝', 'Sent', 'They\'ll see your name and songs. If they connect, you both get each other\'s email.'); paintCommunity(); } catch (e) { go.disabled = false; $('rzIMs').textContent = say(e); } };
  }

  // ---------- music room: sleep timer ----------
  let sleepAt = 0, sleepT = 0;
  function paintSleep() {
    const top = document.querySelector('#rrRoom .rrr-top'); if (!top || $('rzSleep')) return;
    const b = document.createElement('button'); b.type = 'button'; b.id = 'rzSleep'; b.className = 'rrr-leave'; b.setAttribute('aria-label', 'Sleep timer'); b.style.marginLeft = '6px';
    const lab = () => { b.textContent = sleepAt ? '🌙 ' + Math.max(1, Math.ceil((sleepAt - Date.now()) / 60000)) + 'm' : '🌙'; };
    lab(); setInterval(lab, 30000);
    b.onclick = () => {
      const box = S().sheet('🌙 Sleep timer', '<p class="rs-s">The music room stops by itself after:</p><div class="rx-opts" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px">' +
        [15, 30, 45, 60].map((m) => '<button type="button" class="rs-go" style="margin:0" data-m="' + m + '">' + m + ' min</button>').join('') + '</div>' +
        (sleepAt ? '<button type="button" class="rz-vid" data-m="0">Turn the timer off</button>' : ''));
      box.querySelectorAll('[data-m]').forEach((x) => { x.onclick = () => {
        clearTimeout(sleepT); const m = Number(x.dataset.m);
        sleepAt = m ? Date.now() + m * 60000 : 0;
        if (m) sleepT = setTimeout(() => { sleepAt = 0; lab(); try { if (window.DeeMusicRoom) window.DeeMusicRoom.leave(); } catch (_) {} toast('🌙 Good night. The music room stopped.'); }, m * 60000);
        lab(); S().close && S().close(); if (m) toast('🌙 The music stops in ' + m + ' minutes');
      }; });
    };
    const leave = top.querySelector('#rrrLeave'); (leave || top.firstChild).insertAdjacentElement('afterend', b);
  }

  // ---------- keep it all in place ----------
  let busy = false; const tried = {};
  const due = (k, ms) => { if (Date.now() - (tried[k] || 0) < (ms || 30000)) return false; tried[k] = Date.now(); return true; };
  function sweep() {
    if (busy || !db() || !(ctx() && ctx().user)) return;
    busy = true;
    setTimeout(() => {
      busy = false;
      const tab = document.body.dataset.artistTab || '';
      if ((tab === 'home' || !tab) && $('tab-home') && !$('rzDisc0') && due('h')) paintHome(true);
      if ((tab === 'home' || !tab) && $('rzDisc0') && $('rxPrime') && $('rzDisc0').previousElementSibling !== $('rxPrime')) $('rxPrime').insertAdjacentElement('afterend', $('rzDisc0'));
      if (tab === 'listen') paintSongPage();
      if ([...document.querySelectorAll('.sc-item')].some((it) => !it.querySelector('.rz-creacts'))) paintCommentReacts();
      if ($('mcSheet') && !$('mcSheet').hidden) paintCardFollow();
      if (tab === 'community' && $('apCommunity') && !$('rzCollab') && due('c')) paintCommunity();
      if (tab === 'community' && $('apCommunity')) { const h = $('apCommunity'); if ($('rzCollab')) placeC(h, $('rzCollab'), null); }
      if (tab === 'listen' && $('leRoot') && !off.poll) paintPoll(false);
      if ($('rrRoom')) paintSleep();
    }, 250);
  }
  let lastTab = '';
  function onTab() {
    const tab = document.body.dataset.artistTab || '';
    if (tab === lastTab) return; lastTab = tab;
    if (tab === 'home') paintHome(false);
    if (tab === 'community') paintCommunity();
  }
  (function start(n) {
    if (!(ctx() && ctx().db && ctx().user && document.body && window.RRSpend && window.RRSpend.sheet)) { setTimeout(() => start(n + 1), n < 200 ? 250 : 1500); return; }
    new MutationObserver(sweep).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
    new MutationObserver(onTab).observe(document.body, { attributes: true, attributeFilter: ['data-artist-tab'] });
    onTab(); sweep();
  })(0);

  window.RRSocial = { discover, prepare, paintHome, paintCommunity, paintPoll };
})();
