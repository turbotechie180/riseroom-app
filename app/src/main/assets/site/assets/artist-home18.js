(() => {
 'use strict';
 // Build 18 home, shaped like the approved preview: greeting, next step, three stats,
 // new releases strip and three quick actions. The older overview hero and eight quick actions
 // are hidden. Everything reads from existing backend data and fails quietly.
 const $ = (id) => document.getElementById(id);
 const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const db = () => window.DeePortalCtx && window.DeePortalCtx.db;
 const ready = () => !!(window.DeePortalCtx && window.DeePortalCtx.account && window.DeePortalCtx.account.id);
 const hue = (s) => { let h = 0; for (const c of String(s || '')) h = (h * 31 + c.charCodeAt(0)) % 360; return 28 + (h % 40); };  // gold to amber only, to keep the brand
 const REVIEW = ['submitted','under_review','processing','awaiting_information','changes_requested','pending','awaiting_payment','payment_pending'];
 const LIVE = ['published','approved','live','released'];

 const style = document.createElement('style');
 style.textContent = `
  #tab-home .ap-hero, #tab-home .ap-qa-top, #apNextStep { display: none !important; }
  .ah-top { display: grid; gap: 10px; margin: 0 0 12px; }
  .ah-eyebrow { font-size: 12px; letter-spacing: .16em; text-transform: uppercase; opacity: .7; margin: 0; }
  .ah-name { font-size: 20px; line-height: 1.2; margin: 2px 0 0; overflow-wrap: anywhere; }
  .ah-stats { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
  .ah-stat { border: 1px solid rgba(216,180,90,.22); border-radius: 12px; padding: 8px 6px; text-align: center; background: rgba(216,180,90,.04); min-width: 0; }
  .ah-stat b { display: block; font-size: 18px; }
  .ah-stat span { font-size: 12px; opacity: .7; }
  .ah-strip-head { display: flex; justify-content: space-between; align-items: center; }
  .ah-link { border: 0; background: transparent; color: #e7c97a; font: inherit; font-size: 14px; cursor: pointer; padding: 8px 0; min-height: 36px; }
  .ah-strip { display: flex; gap: 10px; overflow-x: auto; scroll-snap-type: x mandatory; padding-bottom: 6px; -webkit-overflow-scrolling: touch; }
  .ah-tile { flex: 0 0 112px; scroll-snap-align: start; border: 1px solid rgba(255,255,255,.1); border-radius: 12px; padding: 6px; min-width: 0; background: rgba(255,255,255,.03); }
  .ah-art { position: relative; width: 100%; aspect-ratio: 1; height: auto; border-radius: 10px; margin-bottom: 6px; overflow: hidden; background-size: cover; background-position: center; box-shadow: 0 6px 14px rgba(0,0,0,.35); }
  .ah-art.def { background: radial-gradient(circle closest-side,#120e06 0 8%,hsl(var(--h) 70% 58%) 8.5% 19%,#111 19.5% 28%,#1d1d1d 28.5% 29.5%,#111 30% 41%,#1d1d1d 41.5% 42.5%,#111 43% 55%,#1d1d1d 55.5% 56.5%,#111 57% 69%,#1d1d1d 69.5% 70.5%,#0e0e0e 71% 96%,rgba(0,0,0,.6) 97%,rgba(0,0,0,0) 99%), linear-gradient(135deg, hsl(var(--h) 50% 30%), #0b0904);
    background-size: 84% 84%, 100% 100%; background-repeat: no-repeat; background-position: center; }
  .ah-art.def::after { content: "DEE"; position: absolute; left: 6px; bottom: 4px; font-size: 9px; font-weight: 800; letter-spacing: .14em; color: rgba(243,220,154,.85); }
  .ah-art.real { animation: ahArtIn .5s ease both; }
  .ah-art.real::after { content: ""; position: absolute; inset: 0; background: linear-gradient(115deg, transparent 35%, rgba(255,255,255,.28) 50%, transparent 65%); transform: translateX(-130%); animation: ahShine 6s ease-in-out infinite; }
  .ah-tile { cursor: pointer; transition: transform .18s ease; }
  .ah-tile:active { transform: scale(.97); }
  @keyframes ahArtIn { from { opacity: .3; transform: scale(.92); } to { opacity: 1; transform: none; } }
  @keyframes ahShine { 0%, 70% { transform: translateX(-130%); } 100% { transform: translateX(130%); } }
  .ah-tile b { display: block; overflow-wrap: anywhere; font-size: 12px; }
  .ah-tile span { display: block; font-size: 12px; opacity: .7; overflow-wrap: anywhere; }
  .ah-tile a { display: inline-block; margin-top: 6px; font-size: 13px; }
  .ah-qa { display: flex; gap: 8px; flex-wrap: wrap; }
  .ah-qa-head { margin: 16px 0 10px; } .ah-qa-head strong { font-size: 17px; }
  .ah-qa { display: grid !important; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px 8px; margin-bottom: 6px; }
  .ah-qa button { position: relative; display: flex !important; flex-direction: column; align-items: center; justify-content: flex-start; gap: 7px; min-height: 0 !important; padding: 0 !important; border: 0 !important; border-radius: 0 !important; background: none !important; animation: none !important; font-size: 11.5px !important; line-height: 1.25; text-align: center; color: inherit; }
  .ah-qa button i { font-style: normal; display: grid; place-items: center; width: 54px; height: 54px; border-radius: 18px; font-size: 23px; background: linear-gradient(160deg, rgba(255,255,255,.08), rgba(255,255,255,.02)); border: 1px solid rgba(255,255,255,.1); box-shadow: 0 8px 18px -12px rgba(0,0,0,.9); }
  .ah-qa button span:not(.ah-le-badge) { display: block; max-width: 100%; overflow-wrap: anywhere; opacity: .92; font-weight: 600; }
  #ahMid .ah-qa button.ah-le { background: none !important; border: 0 !important; animation: none !important; box-shadow: none !important; }
  .ah-qa .ah-le i { border-color: rgba(216,180,90,.75); background: linear-gradient(160deg, rgba(216,180,90,.32), rgba(216,180,90,.06)); animation: le-pulse 2.6s ease-in-out infinite; }
  .ah-qa .ah-dist i { border-color: rgba(216,180,90,.4); }
  .ah-qa .ah-le-badge { top: -8px !important; right: -6px !important; left: auto !important; transform: none !important; display: inline-block !important; white-space: nowrap !important; font-size: 11px !important; padding: 3px 8px !important; line-height: 1.2 !important; } .ah-qa #ahTaskBadge[hidden] { display: none !important; }
  @media (max-width: 340px) { .ah-qa button i { width: 48px; height: 48px; font-size: 21px; } }

  .ah-qa button { border: 1px solid rgba(255,255,255,.16); border-radius: 999px; padding: 8px 14px; background: rgba(255,255,255,.03); color: inherit; font: inherit; font-size: 13px; cursor: pointer; min-height: 40px; }
  .ah-muted { opacity: .7; font-size: 13px; }
  .ah-hero-card { position: relative; overflow: hidden; border-radius: 18px; padding: 16px; border: 1px solid rgba(216,180,90,.35);
    background: radial-gradient(120% 120% at 100% 0%, rgba(216,180,90,.22), transparent 55%), linear-gradient(160deg, #17120a, #0b0904); }
  .ah-hero-card::after { content: ""; position: absolute; inset: 0; pointer-events: none;
    background: linear-gradient(100deg, transparent 30%, rgba(255,240,190,.12) 50%, transparent 70%); transform: translateX(-100%); }
  .ah-chip-slot { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 12px; }
  .ah-chip-slot:empty { display: none; }
  .ah-badge { display: inline-grid; place-items: center; width: 22px; height: 22px; border-radius: 50%; margin-right: 8px; vertical-align: 2px; background: linear-gradient(135deg, #f0d991, #b8912f); color: #15110a; box-shadow: 0 0 0 3px rgba(217,182,93,.18); }
  .ah-badge svg { width: 13px; height: 13px; } .ah-badge { margin-left: 10px !important; margin-right: 0 !important; } #artistAccountStatus { display: none !important; } .ah-badge { position: relative; z-index: 2; flex-shrink: 0; } .ah-badge[data-tier=green] { background: linear-gradient(135deg, #8ff0b6, #2ecc71); box-shadow: 0 0 0 3px rgba(46,204,113,.2); color: #06130b; } .ah-badge[data-tier=blue] { background: linear-gradient(135deg, #9cc9ff, #3b82f6); box-shadow: 0 0 0 3px rgba(59,130,246,.2); color: #06130b; }
  .ah-stat { position: relative; overflow: hidden; }
  .ah-stat::before { content: ""; position: absolute; left: 0; right: 0; top: 0; height: 2px; background: linear-gradient(90deg, transparent, #e7c97a, transparent); }
  .ah-stat b { font-variant-numeric: tabular-nums; }
  @media (prefers-reduced-motion: no-preference) {
    .ah-hero-card::after { animation: ahShine 5s ease-in-out 0.6s infinite; }
    @keyframes ahShine { 0% { transform: translateX(-100%); } 55%, 100% { transform: translateX(100%); } }
    .ah-rise { animation: ahRise .55s cubic-bezier(.2,.7,.2,1) both; }
    .ah-rise.d1 { animation-delay: .08s; } .ah-rise.d2 { animation-delay: .16s; } .ah-rise.d3 { animation-delay: .24s; } .ah-rise.d4 { animation-delay: .32s; }
    @keyframes ahRise { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
    .ah-strip .ah-tile { animation: ahRise .5s ease-out both; }
    .ah-qa button { transition: transform .15s ease, border-color .15s ease; }
    .ah-qa button:active { transform: scale(.97); }
  }

  
 `;
 document.head.appendChild(style);

 let built = false;
 function build() {
   const home = $('tab-home');
   const next = $('apNextStep');
   if (!home || !next) return false;
   if (built) return true;
   built = true;

   // Shows how many tasks still need the artist's action, so it is the first thing they see.
   function paintTaskBadge(n) {
     const b = document.getElementById('ahTaskBadge');
     if (!b) return;
     const count = Number(n) || 0;
     b.hidden = count <= 0;
     b.textContent = count === 1 ? '1 new' : count + ' new';
   }

   const top = document.createElement('div');
   top.id = 'apHomeTop';
   top.className = 'ah-top';
   top.innerHTML = '<div class="ah-hero-card ah-rise"><div><p class="ah-eyebrow" id="ahEyebrow">Hello</p><h1 class="ah-name" id="ahName">Artist</h1></div><div class="ah-chip-slot" id="ahChipSlot"></div></div>';
   home.insertBefore(top, next);
   const chips = $('apChips');
   const slot = $('ahChipSlot');
   if (chips && slot) slot.appendChild(chips);

   const mid = document.createElement('div');
   mid.id = 'ahMid';
   mid.className = 'ah-top';
   mid.innerHTML = `
     <div class="ah-stats">
       <div class="ah-stat ah-rise d1"><b id="ahReview">—</b><span>In review</span></div>
       <div class="ah-stat ah-rise d2"><b id="ahLive">—</b><span>Live releases</span></div>
       <div class="ah-stat ah-rise d3"><b id="ahDays">—</b><span>Days left</span></div>
     </div>
     <div class="ah-qa-head"><strong>Quick actions</strong></div>
     <div class="ah-qa">
       <button type="button" data-go="submit"><i>⬆️</i><span>Submit music</span></button>
       <button type="button" data-go="listen" class="ah-le"><i>🎧</i><span>Listen &amp; Earn</span><span class="ah-le-badge" id="ahLeBadge">…</span></button>
       <button type="button" data-go="distribute" data-dist="1" class="ah-dist"><i>🚀</i><span>Distribute</span></button>
       <button type="button" data-go="wallet"><i>💸</i><span>Wallet</span></button>
       <button type="button" data-summary="1"><i>📊</i><span>My summary</span></button>
       <button type="button" data-go="promote"><i>📣</i><span>Promote</span></button>
       <button type="button" data-go="tasks" class="ah-le"><i>✅</i><span>Tasks</span><span class="ah-le-badge" id="ahTaskBadge" hidden></span></button>
       <button type="button" data-go="hub"><i>🔗</i><span>Artist hub</span></button>
     </div>
     <div class="ah-strip-head"><strong>New releases</strong><button type="button" class="ah-link" data-go="listen" data-sort="new">See all</button></div>
     <div class="ah-strip" id="ahStrip"><p class="ah-muted">Loading…</p></div>`;
   next.insertAdjacentElement('afterend', mid);
   paintTaskBadge(window.__deeTaskOpen);
   document.addEventListener('dee:tasks-count', (e) => paintTaskBadge(e.detail));
   mid.querySelectorAll('[data-summary]').forEach((b) => b.addEventListener('click', () => { if(window.DeePortalCtx){window.DeePortalCtx.go('summary');}else{window.location.href='artist-summary.html';} }));
   mid.querySelectorAll('[data-radio-open]').forEach((b) => b.addEventListener('click', () => window.dispatchEvent(new Event('dee:radio-open'))));
   mid.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => {
     if (b.dataset.sort && window.DeeListenEarn) { window.DeeListenEarn.open(b.dataset.sort); return; }
     if (b.dataset.dist) { /* handled below */ }
     else if (window.DeePortalCtx && window.DeePortalCtx.go) window.DeePortalCtx.go(b.dataset.go);
     if (b.dataset.dist) {
       let n = 0;
       const t = setInterval(() => {
         if (window.DeeDistribute) { clearInterval(t); window.DeeDistribute.open(); }
         else if (++n > 40) { clearInterval(t); location.href = 'distribute.html'; }
       }, 100);
     }
   }));
   return true;
 }

 function greet() {
   const h2 = $('artistHomeWelcome');
   const named = h2 && h2.querySelector('.ap-name');
   const account = window.DeePortalCtx && window.DeePortalCtx.account;
   const name = (named && named.textContent) || (account && account.display_name) || 'Artist';
   let hour = 12;
   try { hour = Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hour12: false, timeZone: 'Africa/Lagos' }).format(new Date())); } catch (_) {}
   const eb = $('ahEyebrow'); const nm = $('ahName');
   if (eb) eb.textContent = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
   if (nm) nm.textContent = name;
   syncBadge();
   [500, 1500, 3000, 6000, 12000].forEach((ms) => setTimeout(syncBadge, ms));
 }

 function syncBadge() {
   const nm = $('ahName');
   if (!nm) return;
   const src = document.getElementById('artistVerificationBadge');
   const show = !!src && !src.hidden;
   let b = nm.querySelector('.ah-badge');
   if (show) {
     if (!b) {
       b = document.createElement('span');
       b.className = 'ah-badge';
       b.setAttribute('role', 'img');
       b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
       nm.append(' ', b);
     }
     const tier = String(src.dataset.tier || 'gold');
     b.dataset.tier = tier;
     const label = src.getAttribute('aria-label') || 'Verified artist';
     b.setAttribute('aria-label', label);
     b.title = src.title || label;
   } else if (b) {
     b.remove();
   }
 }

 function countUp(el, to) {
   if (!el) return;
   const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
   if (reduce || !to) { el.textContent = String(to); return; }
   const start = performance.now(), dur = 800;
   const step = (now) => {
     const k = Math.min(1, (now - start) / dur);
     const eased = 1 - Math.pow(1 - k, 3);
     el.textContent = String(Math.round(to * eased));
     if (k < 1) requestAnimationFrame(step);
   };
   requestAnimationFrame(step);
 }

 async function loadStats() {
   const d = db(); if (!d) return;
   try {
     const { data } = await d.from('dee_artist_portal_submissions').select('status');
     const rows = data || [];
     const s = (r) => String(r.status || '').toLowerCase();
     countUp($('ahReview'), rows.filter((r) => REVIEW.includes(s(r))).length);
     countUp($('ahLive'), rows.filter((r) => LIVE.includes(s(r))).length);
   } catch (_) { $('ahReview').textContent = '—'; $('ahLive').textContent = '—'; }
   const chip = $('artistPassChip');
   const m = chip && chip.textContent.match(/(\d+)\s*days?\s*left/i);
   if (m) countUp($('ahDays'), Number(m[1])); else $('ahDays').textContent = '—';
 }

 // Tracks of one album show as a single tile (the newest track's artwork).
 function groupAlbums(rows) {
   const out = []; const seen = new Map();
   rows.forEach((r) => {
     if (!r.album_title) { out.push(r); return; }
     const key = String(r.album_title).trim().toLowerCase() + '|' + String(r.artist_name || '').trim().toLowerCase();
     if (seen.has(key)) { seen.get(key).count++; return; }
     const g = { song_id: r.song_id, song_title: r.album_title, artist_name: r.artist_name, genre: r.genre, stream_url: null, is_album: true, count: 1 };
     seen.set(key, g); out.push(g);
   });
   return out;
 }

 async function loadStrip() {
   const d = db(); if (!d) return;
   const strip = $('ahStrip');
   try {
     const { data: allRows } = await d.rpc('dee_community_releases', { p_limit: 24 }); const data = groupAlbums(allRows || []).slice(0, 8);
     if (!data || !data.length) { strip.innerHTML = '<p class="ah-muted">No releases shared yet. Released songs appear here once DEE RECORDS approves them.</p>'; return; }
     strip.innerHTML = data.map((r) => `<article class="ah-tile" data-song="${esc(r.song_id)}"><div class="ah-art def" data-art="${esc(r.song_id)}" style="--h:${hue(r.song_title)}"></div><b>${esc(r.song_title)}</b><span>${esc(r.artist_name || 'Riseroom artist')}${r.genre ? ' · ' + esc(r.genre) : ''}${r.is_album ? ' · Album · ' + r.count + ' song' + (r.count === 1 ? '' : 's') : ''}</span>${!r.is_album && r.song_id ? `<button type="button" class="ah-tlike" data-like-id="${esc(r.song_id)}" aria-label="Like this song" style="margin-top:6px;padding:4px 12px;border-radius:999px;border:1px solid #c9a227;background:rgba(245,197,66,.14);color:#f5e6a8;font-weight:800;font-size:13px">♡ <span>0</span></button>` : ''}${r.stream_url ? `<a href="${esc(r.stream_url)}" target="_blank" rel="noopener">Listen</a>` : ''}</article>`).join('');
     strip.querySelectorAll('.ah-tile').forEach((t) => t.addEventListener('click', (e) => {
       if (e.target.closest('a') || e.target.closest('.ah-tlike')) return;
       const id = t.dataset.song;
       if (id && !String(id).startsWith('album:') && window.DeeListenEarn && window.DeeListenEarn.openSong) { window.DeeListenEarn.openSong(id); return; }
       if (window.DeeListenEarn) window.DeeListenEarn.open('new'); else if (window.DeePortalCtx && window.DeePortalCtx.go) window.DeePortalCtx.go('listen');
     }));
     strip.querySelectorAll('.ah-tlike').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); e.preventDefault(); toggleStripLike(b); }));
     loadStripLikes();
     loadStripArt(data.map((r) => r.song_id).filter(Boolean));
   } catch (_) { strip.innerHTML = '<p class="ah-muted">Releases are not available right now.</p>'; }
 }

 // Heart + count on each New releases card, same data the release page uses.
function paintStripLike(btn, st) {
  if (!btn || !st) return;
  btn.dataset.liked = st.liked ? '1' : '0';
  btn.innerHTML = (st.liked ? '♥' : '♡') + ' <span>' + Number(st.total || 0) + '</span>';
}

async function loadStripLikes() {
  const d = db(); if (!d) return;
  const btns = Array.from(document.querySelectorAll('#ahStrip .ah-tlike'));
  await Promise.all(btns.map(async (btn) => {
    try {
      const r = await d.rpc('dee_song_like_stats', { p_song: String(btn.dataset.likeId) });
      if (r && r.data) paintStripLike(btn, r.data);
    } catch (_) { /* keep 0 */ }
  }));
}

async function toggleStripLike(btn) {
  const d = db(); if (!d) return;
  const want = btn.dataset.liked !== '1';
  btn.disabled = true;
  try {
    const r = await d.rpc('dee_song_toggle_like', { p_song: String(btn.dataset.likeId), p_like: want });
    if (r && !r.error && r.data) paintStripLike(btn, r.data);
    else btn.title = 'Sign in to like songs';
  } catch (_) { btn.title = 'Sign in to like songs'; }
  btn.disabled = false;
}

// Real cover art for songs that have it; the rest keep the DEE vinyl cover.
 async function loadStripArt(ids) {
   const d = db(); if (!d || !ids.length) return;
   const CACHE_KEY = 'dee-art-cache';
   const paint = (map) => {
     Object.keys(map).forEach((id) => {
       const el = document.querySelector('#ahStrip [data-art="' + (window.CSS && CSS.escape ? CSS.escape(id) : id) + '"]');
       if (!el || !map[id] || el.classList.contains('real')) return;
       const img = new Image();
       img.onload = () => { el.classList.remove('def'); el.classList.add('real'); el.style.backgroundImage = 'url("' + map[id].replace(/"/g, '%22') + '")'; };
       img.src = map[id];
     });
   };
   // Paint covers from the last visit straight away, so artwork shows on login without waiting.
   let cache = {};
   try { cache = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}') || {}; } catch (_) { cache = {}; }
   const cached = {}; ids.forEach((id) => { if (cache[id]) cached[id] = cache[id]; });
   paint(cached);
   try {
     const { data: sess } = await d.auth.getSession();
     const token = sess && sess.session && sess.session.access_token; if (!token) return;
     const res = await fetch(`${window.DEE_SUPABASE_URL}/functions/v1/song-preview?arts=${ids.map(encodeURIComponent).join(',')}`, { headers: { Authorization: 'Bearer ' + token, apikey: window.DEE_SUPABASE_ANON_KEY } });
     if (!res.ok) return;
     const out = await res.json().catch(() => ({}));
     const map = (out && out.arts) || {};
     paint(map);
     try {
       const merged = Object.assign({}, cache, map);
       const keys = Object.keys(merged).slice(-60);
       const trimmed = {}; keys.forEach((k) => { trimmed[k] = merged[k]; });
       localStorage.setItem(CACHE_KEY, JSON.stringify(trimmed));
     } catch (_) { /* storage full or blocked: skip caching */ }
   } catch (_) { /* keep the default covers */ }
 }

 function refresh() { if (!build()) return; greet(); loadStats(); loadStrip(); }

 document.addEventListener('click', (e) => {
   const b = e.target.closest && e.target.closest('[data-tab="home"],[data-go-tab="home"]');
   if (b) setTimeout(refresh, 80);
 });

 let tries = 0;
 const boot = setInterval(() => {
   tries++;
   if (!ready() && tries < 90) return;
   clearInterval(boot);
   if (ready()) refresh();
 }, 300);
})();
