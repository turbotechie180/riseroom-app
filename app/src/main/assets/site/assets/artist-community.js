window.deeSafeMsg=window.deeSafeMsg||function(m){var t=String(m||'');if(/column|relation|function|permission denied|violates|duplicate key|syntax|PGRST|schema|constraint|could not find|postgres|sql|jwt|rpc|stack/i.test(t))return 'Something went wrong on our side. Please try again. If it keeps happening, contact Riseroom support.';return t;};
(() => {
 'use strict';
 // Community for the artist portal: feed, releases, connect, messages.
 // Talks only to the Build 18 backend RPCs. Every action checks the server's answer.
 const $ = (id) => document.getElementById(id);
 const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const db = () => window.DeePortalCtx && window.DeePortalCtx.db;
 const ready = () => !!(window.DeePortalCtx && window.DeePortalCtx.account && window.DeePortalCtx.account.id);
 const errText = (e) => String(window.deeSafeMsg(e && e.message) || 'Something went wrong').replace(/^.*?: /, '');
 const money = (k) => '₦' + (Number(k || 0) / 100).toLocaleString('en-NG', {maximumFractionDigits: 2});
 const when = (v) => v ? new Date(v).toLocaleString('en-GB', {day:'numeric', month:'short', hour:'2-digit', minute:'2-digit', timeZone:'Africa/Lagos'}) : '';
 const badge = (plan) => plan === 'annual'
   ? '<span class="ac-badge gold" title="Yearly pass">Gold</span>'
   : plan === 'monthly' ? '<span class="ac-badge silver" title="Monthly pass">Silver</span>' : '';

 const style = document.createElement('style');
 style.textContent = `
  #apCommunity{display:grid;gap:14px}
  .ac-compose{border:1px solid rgba(216,180,90,.25);border-radius:14px;background:rgba(255,255,255,.03);padding:10px 12px}
  .ac-prompt{width:100%;display:flex;gap:10px;align-items:center;border:0;background:transparent;color:inherit;font:inherit;font-size:15px;text-align:left;padding:2px 0;cursor:pointer;min-height:40px;opacity:.85}
  .ac-avatar{flex:0 0 32px;width:32px;height:32px;border-radius:50%;display:inline-grid;place-items:center;font-weight:700;font-size:14px;color:#1a1305;background:linear-gradient(135deg,hsl(var(--h,40) 65% 72%),#d8b45a)}
  .ac-form{display:grid;gap:8px;margin-top:10px}
  .ac-chips,.ac-starters{display:flex;gap:6px;flex-wrap:wrap}
  .ac-chip{border:1px solid rgba(255,255,255,.18);background:transparent;color:inherit;border-radius:999px;padding:5px 11px;font:inherit;font-size:12px;cursor:pointer;min-height:32px}
  .ac-chip[aria-checked="true"]{border-color:#d8b45a;background:rgba(216,180,90,.16);color:#f3dc9a}
  .ac-form textarea{width:100%;box-sizing:border-box;font:inherit;font-size:16px;padding:10px;border-radius:12px;border:1px solid rgba(255,255,255,.18);background:transparent;color:inherit;resize:vertical}
  .ac-feed-head{font-size:11px;letter-spacing:.14em;text-transform:uppercase;opacity:.65;margin:8px 2px 0}
  .ac-list{display:grid;gap:10px}
  .ac-post{display:grid;gap:8px;padding:12px}
  .ac-post-head{display:flex;gap:10px;align-items:center}
  .ac-post-who{min-width:0;display:grid;gap:1px}
  .ac-post-body{margin:0;white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.45;font-size:15px}
  .ac-actions{display:flex;gap:6px;flex-wrap:wrap}
  .ac-official{border-color:rgba(216,180,90,.35)}
  .ac-avatar-official{background:linear-gradient(135deg,#f3dc9a,#b8902f)}
  .ig-card{padding:0;overflow:hidden;border-radius:14px;background:#19284a}
  .ig-head{display:flex;align-items:center;gap:10px;padding:12px}
  .ig-ring{flex:0 0 auto;padding:2px;border-radius:50%;background:linear-gradient(135deg,#f6e3a1,#b8902f,#f6e3a1)}
  .ig-ring .ac-avatar{border:2px solid #0b0904;box-sizing:content-box}
  .ig-who{min-width:0;display:grid;gap:1px}
  .ig-media{width:100%;aspect-ratio:1/1;background:#15213a}
  .ig-media svg{display:block;width:100%;height:100%}
  .ig-textmedia{min-height:180px;display:grid;place-items:center;padding:28px 22px;background:linear-gradient(135deg,#3a2a0a,#b8902f 60%,#f3dc9a);text-align:center}
  .ig-textmedia p{margin:0;font-family:Georgia,serif;font-size:21px;line-height:1.35;color:#140e03;overflow-wrap:anywhere}
  .ig-bar{display:flex;align-items:center;gap:14px;padding:10px 12px 0}
  .ig-icon{background:none;border:0;color:inherit;padding:4px;cursor:pointer;display:inline-flex;min-width:36px;min-height:36px;align-items:center;justify-content:center;border-radius:8px}
  .ig-like.on{color:#e0584f}
  .ig-spacer{flex:1}
  .ig-count{margin:4px 12px 0;font-size:14px;font-weight:600}
  .ig-cap{margin:6px 12px 0;font-size:14px;line-height:1.45;overflow-wrap:anywhere}
  .ig-foot{display:flex;gap:12px;flex-wrap:wrap;padding:8px 12px 12px}
  .ig-link{background:none;border:0;color:#9fb0c8;font:inherit;font-size:12px;padding:4px 0;cursor:pointer;min-height:28px}
  .ig-cta,.ig-cta:visited,.ig-cta:hover,.ig-cta:active{color:#140e03;-webkit-text-fill-color:#140e03;text-decoration:none}
  .ig-cta{display:block;width:100%;text-align:center;border:0;border-radius:10px;padding:11px;background:linear-gradient(135deg,#f3dc9a,#c9a24b);color:#140e03;font:inherit;font-weight:700;font-size:14px;text-decoration:none;cursor:pointer;box-sizing:border-box}
  .ac-photo{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
  .ac-photo-btn{cursor:pointer}
  .ac-photo-prev{width:100%;max-height:260px;object-fit:cover;border-radius:12px;display:block}
  .ac-photo-prev[hidden]{display:none!important}
  .ac-photo-btn{display:inline-flex;align-items:center;min-height:34px}
  .ig-photo img{display:block;width:100%;aspect-ratio:1/1;object-fit:cover;background:#0b0904}
  .ig-banner{position:relative;min-height:200px;display:flex;flex-direction:column;justify-content:flex-end;gap:6px;padding:22px 18px;background:radial-gradient(120% 90% at 85% 10%,hsl(var(--h) 70% 55%) 0%,transparent 60%),linear-gradient(160deg,#2a1f08,#0b0904 70%)}
  .ig-banner-kicker{font-size:11px;letter-spacing:.2em;color:#f3dc9a;font-weight:700}
  .ig-banner-title{font-family:Georgia,serif;font-size:30px;line-height:1.1;color:#fff7dd;overflow-wrap:anywhere}
  .ig-banner-sub{font-size:14px;color:#e8d9a8;opacity:.9;overflow-wrap:anywhere}
  .ig-song{display:flex;align-items:center;gap:14px;padding:22px 18px;min-height:150px;background:radial-gradient(120% 100% at 0% 0%,hsl(var(--h) 60% 45%) 0%,transparent 65%),linear-gradient(160deg,#1a1408,#070503)}
  .ig-play{flex:0 0 64px;width:64px;height:64px;border-radius:50%;border:0;display:grid;place-items:center;background:linear-gradient(135deg,#f6e3a1,#b8902f);color:#140e03;font-size:22px;cursor:pointer;box-shadow:0 8px 24px rgba(216,180,90,.35);transition:transform .15s ease}
  .ig-play:active{transform:scale(.94)}
  .ig-play.playing{animation:igPulse 1.4s ease-in-out infinite}
  @keyframes igPulse{0%,100%{box-shadow:0 0 0 0 rgba(216,180,90,.5)}50%{box-shadow:0 0 0 12px rgba(216,180,90,0)}}
  .ig-song-meta{min-width:0;display:grid;gap:3px}
  .ig-song-meta b{font-size:18px;font-family:Georgia,serif;color:#fff7dd;overflow-wrap:anywhere}
  .ig-song-meta span{font-size:13px;color:#e8d9a8;opacity:.9;overflow-wrap:anywhere}
  .ig-play-t{font-size:12px !important;letter-spacing:.06em;color:#f3dc9a !important;opacity:1 !important}
  .ac-songpick{display:flex;gap:6px;flex-wrap:wrap}
  @media (prefers-reduced-motion:reduce){.ig-play.playing{animation:none}}
  .ig-banner-play{align-self:flex-start;margin-top:10px;border:0;border-radius:999px;padding:9px 16px;min-height:40px;background:#f3dc9a;color:#140e03;font:inherit;font-weight:700;font-size:13px;cursor:pointer}
  .ig-banner-play .ig-play-t{color:#140e03 !important;font-size:13px !important;letter-spacing:0}
  .ac-form:not([hidden]){position:fixed;inset:0;z-index:300;background:radial-gradient(circle at 100% 0,rgba(217,182,93,.16),transparent 55%),var(--bg);padding:max(16px,env(safe-area-inset-top,0px)) max(16px,env(safe-area-inset-right,0px)) 0 max(16px,env(safe-area-inset-left,0px));overflow-y:auto;display:grid;gap:14px;align-content:start;box-sizing:border-box}
  .ac-sheet-top{display:flex;align-items:center;justify-content:space-between;gap:8px}
  .ac-sheet-top b{font-size:17px}
  .ac-x{background:none;border:0;color:inherit;font-size:20px;min-width:40px;min-height:40px;cursor:pointer}
  .ac-sheet-who{display:flex;gap:12px;align-items:flex-start}
  .ac-sheet-name{display:grid;gap:8px;min-width:0}
  .ac-form textarea{border:0;background:transparent;font-size:19px;line-height:1.45;min-height:150px;padding:4px 0;resize:none}
  .ac-form textarea:focus{outline:none}
  .ac-count-row{display:flex;justify-content:flex-end}
  .ac-starters-head{font-size:11px;letter-spacing:.14em;text-transform:uppercase;opacity:.65}
  .ac-starters{flex-wrap:nowrap;overflow-x:auto;padding-bottom:4px}
  .ac-toolbar{position:sticky;bottom:0;display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:12px 0 calc(12px + env(safe-area-inset-bottom,0px));border-top:1px solid rgba(216,180,90,.22);background:#17243f;margin-top:auto}
  .ac-tool{display:inline-flex;align-items:center;gap:6px;border:1px solid rgba(216,180,90,.35);border-radius:999px;padding:8px 14px;background:rgba(216,180,90,.07);color:#f3dc9a;font:inherit;font-size:13px;min-height:40px;cursor:pointer}
  .ac-tool:active{transform:scale(.97)}
  .ac-starters .ac-chip{white-space:nowrap;flex:0 0 auto}
  .ac-toolbar .ac-tool{height:40px;padding:0 14px;line-height:1;box-sizing:border-box}
  .ac-empty{display:grid;justify-items:center;gap:6px;text-align:center;padding:20px 14px;border:1px dashed rgba(216,180,90,.3);border-radius:14px}
  .ac-tabs{display:flex;gap:6px;flex-wrap:wrap;overflow-x:auto}
  .ac-tab{border:1px solid rgba(255,255,255,.18);background:transparent;color:inherit;border-radius:999px;padding:7px 14px;font:inherit;font-size:14px;cursor:pointer;touch-action:manipulation}
  .ac-tab[aria-selected="true"]{background:rgba(216,180,90,.16);border-color:rgba(216,180,90,.6)}
  .ac-card{border:1px solid rgba(255,255,255,.1);border-radius:16px;padding:14px;background:rgba(255,255,255,.03);min-width:0}
  .ac-card textarea,.ac-card input,.ac-card select{width:100%;box-sizing:border-box;font:inherit;font-size:16px;padding:10px;border-radius:12px;border:1px solid rgba(255,255,255,.18);background:transparent;color:inherit}
  .ac-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
  .ac-muted{opacity:.7;font-size:13px}
  .ac-name{font-weight:700}
  .ac-badge{display:inline-block;font-size:11px;font-weight:700;padding:2px 8px;border-radius:999px;margin-left:6px;vertical-align:middle}
  .ac-badge.silver{background:#d7dbe0;color:#1a1d22}
  .ac-badge.gold{background:#d8b45a;color:#1a1408}
  .ac-btn{border:1px solid rgba(255,255,255,.2);background:transparent;color:inherit;border-radius:10px;padding:7px 12px;font:inherit;font-size:14px;cursor:pointer;touch-action:manipulation;min-height:36px}
  .ac-btn.primary{background:#d8b45a;color:#1a1408;border-color:transparent;font-weight:700}
  .ac-btn[disabled]{opacity:.5}
  .ac-post p{margin:8px 0;white-space:pre-wrap;overflow-wrap:anywhere}
  .ac-name-link{background:none;border:0;padding:0;color:inherit;font:inherit;font-weight:700;cursor:pointer;text-align:left}
  .ac-profile{position:fixed;inset:0;z-index:320;background:radial-gradient(circle at 100% 0,rgba(217,182,93,.14),transparent 55%),var(--bg);overflow-y:auto;padding:max(16px,env(safe-area-inset-top,0px)) max(16px,env(safe-area-inset-right,0px)) 24px max(16px,env(safe-area-inset-left,0px));box-sizing:border-box}
  .ac-profile[hidden]{display:none!important}
  .ac-profile-top{display:flex;justify-content:flex-start;margin-bottom:8px}
  .ac-profile-card{display:grid;justify-items:center;gap:6px;text-align:center;padding:12px 0 16px}
  .ac-avatar-big{width:88px;height:88px;font-size:34px;display:grid;place-items:center;border-radius:50%}
  .ac-profile-name{margin:4px 0 0;font-size:22px}
  .acp-cover{position:relative;height:156px;margin:calc(-1 * max(16px,env(safe-area-inset-top,0px))) -16px 0;overflow:hidden;background:radial-gradient(120% 150% at 88% -10%,rgba(242,196,109,.5),transparent 55%),radial-gradient(90% 130% at 0% 110%,rgba(77,155,255,.55),transparent 60%),linear-gradient(135deg,#0f2f78,#0a1c45 55%,#171034)}
  .acp-cover::after{content:'';position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,0) 35%,var(--bg,#0b1220) 100%);pointer-events:none}
  .acp-wave{position:absolute;left:0;right:0;bottom:24px;width:100%;height:64px;opacity:.28}
  .acp-close{position:absolute;z-index:2;top:max(12px,env(safe-area-inset-top,0px));left:12px;width:42px;height:42px;display:grid;place-items:center;border-radius:50%;border:1px solid rgba(255,255,255,.28);background:rgba(5,10,22,.45);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);color:#fff;cursor:pointer}
  .acp-card{position:relative;z-index:1;margin-top:-60px;gap:8px;padding:0 0 10px}
  .acp-ring{display:grid;place-items:center;width:118px;height:118px;padding:4px;border-radius:50%;background:conic-gradient(from 210deg,#f3dc9a,#b8902f,#4d9bff,#f3dc9a);box-shadow:0 16px 40px rgba(0,0,0,.45)}
  .acp-ring .ac-avatar-big{width:100%;height:100%;border:4px solid var(--bg,#0b1220);box-sizing:border-box;font-size:40px}
  .acp-card .ac-profile-name{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:8px;margin-top:8px;font-size:26px;line-height:1.15}
  .acp-meta{margin:0;font-size:14px;color:#aab3c2}
  .acp-stats{display:grid;grid-template-columns:repeat(3,1fr);width:100%;max-width:420px;margin:10px 0 4px;border:1px solid rgba(255,255,255,.08);border-radius:18px;background:rgba(255,255,255,.035);overflow:hidden}
  .acp-stats div{padding:12px 6px;text-align:center}
  .acp-stats div+div{border-left:1px solid rgba(255,255,255,.07)}
  .acp-stats b{display:block;font-size:21px;line-height:1.1;color:#f3f0e8}
  .acp-stats span{display:block;margin-top:3px;font-size:12px;color:#aab3c2}
  .acp-actions{display:flex;gap:10px;width:100%;max-width:420px;margin-top:6px}
  .acp-actions .ac-btn{flex:1;display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:46px;border-radius:999px;font-weight:700;font-size:15px}
  .acp-head{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:0 4px!important;margin-top:20px}
  .acp-count{display:inline-grid;place-items:center;min-width:22px;height:20px;margin-left:6px;padding:0 6px;border-radius:999px;background:rgba(217,182,93,.18);color:#f0d98a;font-style:normal;font-size:11px;letter-spacing:0;opacity:1}
  .acp-empty{display:flex;align-items:center;gap:12px;margin:8px 4px 0;padding:16px;border:1px dashed rgba(255,255,255,.14);border-radius:16px;color:#aab3c2;font-size:14.5px}
  .acp-empty svg{flex:none;width:36px;height:36px;padding:8px;box-sizing:border-box;border-radius:12px;background:rgba(217,182,93,.12);color:#f0d98a}
  @media (prefers-reduced-motion:no-preference){.acp-card{animation:acpIn .3s ease-out both}@keyframes acpIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}}
  .ac-comments{margin-top:8px;border-top:1px solid rgba(255,255,255,.08);padding-top:8px;display:grid;gap:6px}
  .ac-comment{font-size:14px;overflow-wrap:anywhere}
  .ac-msg{font-size:14px;padding:8px 10px;border-radius:12px;max-width:85%;overflow-wrap:anywhere}
  .ac-msg.me{margin-left:auto;background:rgba(216,180,90,.18)}
  .ac-msg.them{background:rgba(255,255,255,.07)}
  .ac-status{font-size:13px;min-height:18px}
  .ac-status.bad{color:#e07a5f}
  @media (prefers-reduced-motion:no-preference){.ac-card{animation:acIn .35s ease-out both}@keyframes acIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}}
 `;
 document.head.appendChild(style);

 const root = () => $('apCommunity');
 let tab = 'feed';
 let features = {};
 let busy = false;

 const rpc = async (name, args) => {
   const { data, error } = await db().rpc(name, args || {});
   if (error) throw error;
   return data;
 };
 const status = (id, text, bad) => {
   const el = document.getElementById(id);
   if (el) { el.textContent = text || ''; el.classList.toggle('bad', !!bad); }
 };
 const featureOn = (key) => features[key] !== false;

 async function loadFeatures() {
   try {
     const list = await rpc('dee_portal_features_get');
     features = {};
     (list || []).forEach((f) => { features[f.key] = f.enabled; });
   } catch (_) { features = {}; }
 }

 function shell() {
   const r = root();
   if (!r) return null;
   if (!r.dataset.built) {
     r.dataset.built = '1';
     r.innerHTML = `
       <div class="acb-head"><h2 class="ap-page-title acb-title">Community</h2>
       <div class="ac-tabs acb-seg" role="tablist" aria-label="Community sections">
         <button class="ac-tab" role="tab" data-ac="feed" aria-selected="true">Feed</button>
         <button class="ac-tab" role="tab" data-ac="releases" aria-selected="false">Releases</button>
       </div></div>
       <div id="acBody"></div>`;
     r.querySelectorAll('[data-ac]').forEach((b) => b.addEventListener('click', () => { tab = b.dataset.ac; paint(); }));
   }
   return $('acBody');
 }

 function paintTabs() {
   document.querySelectorAll('#apCommunity [data-ac]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.ac === tab)));
 }

 async function paint() {
   if (!root()) return;
   const body = shell();
   paintTabs();
   if (!body) return;
   if (!ready()) { body.innerHTML = '<div class="ac-card"><p class="ac-muted">Loading your account…</p></div>'; return; }
   if (tab === 'feed') return paintFeed(body);
   if (tab === 'releases') return paintReleases(body);
   if (tab === 'connect') return paintConnect(body);
   if (tab === 'messages') return paintMessages(body);
 }

 // ---------- FEED ----------
 const initial = (name) => esc(String(name || 'A').trim().charAt(0).toUpperCase() || 'A');
 const hue = (s) => { let h = 0; for (const c of String(s || '')) h = (h * 31 + c.charCodeAt(0)) % 360; return 28 + (h % 40); };  // gold to amber only, to keep the brand
 // ---------- Avatars: DEE logo for official posts, other artists' photos or vector avatars ----------
 const OFFICIAL_LOGO = '<span class="dee-mark" aria-label="Riseroom">R</span>';
 const avatarSlot = (name, id) => {
   const isOfficial = id === 'official';
   const init = isOfficial ? '' : initial(name);
   return '<span class="ac-avatar' + (isOfficial ? ' ac-avatar-official ac-logo' : '') + '" data-av="' + esc(id || '') + '" data-seed="' + esc(name || '') + '" style="--h:' + hue(name || '') + '">' + (isOfficial ? OFFICIAL_LOGO : esc(init)) + '</span>';
 };
 const paintAvatars = async () => {
   const els = [...document.querySelectorAll('[data-av]:not([data-avp])')];
   if (!els.length) return;
   els.forEach((el) => { el.dataset.avp = '1'; if (el.dataset.av === 'official') el.innerHTML = OFFICIAL_LOGO; });
   const ids = [...new Set(els.map((e) => e.dataset.av).filter((v) => v && v !== 'official'))];
   if (!ids.length) return;
   let map = {};
   try { const rows = await rpc('dee_artist_avatars', { p_artist_ids: ids }); (rows || []).forEach((r) => { map[r.artist_id] = r; }); } catch (_) { return; }
   if (!window.DeeAvatars) return;
   els.forEach((el) => {
     if (el.dataset.av === 'official') return;
     const r = map[el.dataset.av];
     if (r && (r.url || r.style)) window.DeeAvatars.paint(el, { dee_avatar_url: r.url, dee_avatar_style: r.style }, el.dataset.seed || '', 32);
   });
 };
 let avTimer = null;
 new MutationObserver(() => { clearTimeout(avTimer); avTimer = setTimeout(() => { paintAvatars(); paintPostLinks(); paintClipMeta(); }, 60); }).observe(document.documentElement, { childList: true, subtree: true });

 const PLOGO_NAME = { spotify: 'Spotify', apple_music: 'Apple Music', youtube: 'YouTube', other: 'Link' };
 const plogoIcon = (p) => { const d = LINK_DEFS.find((x) => x[0] === p); return d ? d[2] : '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1" fill="none" stroke="#f3dc9a" stroke-width="2" stroke-linecap="round"/></svg>'; };
 const paintPostLinks = async () => {
   const boxes = [...document.querySelectorAll('[data-plinks]:not([data-plp])')];
   if (!boxes.length) return;
   boxes.forEach((b) => { b.dataset.plp = '1'; });
   const ids = [...new Set(boxes.map((b) => b.dataset.plinks))];
   let rows = [];
   try { rows = (await rpc('dee_post_links_for', { p_post_ids: ids })) || []; } catch (_) { return; }
   const by = {};
   rows.forEach((r) => { (by[r.post_id] = by[r.post_id] || []).push(r); });
   boxes.forEach((b) => {
     const list = by[b.dataset.plinks];
     if (!list || !list.length) return;
     b.innerHTML = list.map((r) => '<a class="ac-plogo" href="' + esc(r.url) + '" target="_blank" rel="noopener" aria-label="Listen on ' + esc(PLOGO_NAME[r.platform] || 'link') + '" title="' + esc(PLOGO_NAME[r.platform] || 'Link') + '">' + plogoIcon(r.platform) + '</a>').join('');
   });
 };
 const paintClipMeta = async () => {
   const btns = [...document.querySelectorAll('[data-clip-play]:not([data-cmp])')];
   if (!btns.length) return;
   btns.forEach((b) => { b.dataset.cmp = '1'; });
   const ids = [...new Set(btns.map((b) => b.dataset.clipPlay))];
   let rows = [];
   try { rows = (await rpc('dee_clip_details_for', { p_post_ids: ids })) || []; } catch (_) { return; }
   const by = {};
   rows.forEach((r) => { by[r.post_id] = r; });
   btns.forEach((b) => {
     const d = by[b.dataset.clipPlay];
     if (!d) return;
     const card = b.closest('.ig-song');
     if (d.title) { b.dataset.title = d.title; const t = card && card.querySelector('.ig-song-meta b'); if (t) t.textContent = d.title; }
     if (d.artist) { b.dataset.artist = d.artist; const a = card && card.querySelector('.ig-song-meta span:not(.ig-play-t)'); if (a) a.textContent = d.artist; }
   });
 };
 const avatar = (name) => `<span class="ac-avatar" style="--h:${hue(name)}">${initial(name)}</span>`;
 // Ready-made starters, like the admin message presets. The artist edits the text before posting.
 const STARTERS = [
   ['New release', 'My new song is out now. Stream it here and tell me what you think.'],
   ['Studio update', 'Session day in the studio. New music is coming soon.'],
   ['Looking for a producer', 'Looking for a producer for an upcoming project. Open to collaborations.'],
   ['Looking for a collab', 'Looking for a featured artist for a new track. Let me know if you are interested.'],
   ['Thank you', 'Thank you to everyone who streamed and shared my music this week.'],
   ['Playlist pitch', 'I have a new release in playlist pitching. Keep an ear out for it.']
 ];

 async function paintFeed(body) {
   if (!featureOn('community')) { body.innerHTML = '<div class="ac-card"><p class="ac-muted">Community is paused right now.</p></div>'; return; }
   const canPost = featureOn('posts');
   const canLook = featureOn('connect');
   // A new-post sheet left open on another screen must not stay behind (it would block the page).
   document.querySelectorAll('body > #acForm').forEach((n) => n.remove());
   document.body.classList.remove('ac-composing');
   const me = window.DeePortalCtx && window.DeePortalCtx.account;
   body.innerHTML = `
     ${canPost ? `<div class="ac-compose">
       <button type="button" class="ac-prompt" id="acOpen" aria-expanded="false" aria-controls="acForm">
         ${avatarSlot(me && me.display_name, me && me.artist_id)}<span>What's on your mind?</span>
       </button>
       <div class="ac-form" id="acForm" hidden>
         <div class="ac-sheet-top">
           <button type="button" class="ac-x" id="acClose" aria-label="Close new post">✕</button>
           <b>New post</b>
           <button type="button" class="ac-btn primary" id="acPost">Post</button>
         </div>
         <div class="ac-sheet-who">
           ${avatarSlot(me && me.display_name, me && me.artist_id)}
           <div class="ac-sheet-name">
             <b>${esc((me && me.display_name) || 'You')}</b>
             <div class="ac-chips" role="radiogroup" aria-label="Who can see it">
               <button type="button" class="ac-chip" role="radio" aria-checked="true" data-vis="public">Everyone</button>
               <button type="button" class="ac-chip" role="radio" aria-checked="false" data-vis="close">Close connections</button>
             </div>
           </div>
         </div>
         <div class="ac-chips" role="radiogroup" aria-label="Post type">
           <button type="button" class="ac-chip" role="radio" aria-checked="true" data-kind="post">Update</button>
           ${canLook ? '<button type="button" class="ac-chip" role="radio" aria-checked="false" data-kind="looking_for">Looking for</button>' : ''}
         </div>
         <textarea id="acBodyIn" rows="6" maxlength="1000" placeholder="What's on your mind?"></textarea>
         <div class="ac-count-row"><span class="ac-muted" id="acCount">0 / 1000</span></div>
         <img id="acPhotoPrev" class="ac-photo-prev" alt="Photo to post" hidden>
         <div class="ac-songpick" id="acSongPick" hidden></div>
         <div class="ac-clipmeta" id="acClipMeta" hidden><p class="ac-muted ac-clipmeta-h">Name your 60-second clip</p><input id="acClipTitle" type="text" maxlength="120" placeholder="Song name" aria-label="Song name"><input id="acClipArtist" type="text" maxlength="120" value="${esc((me && me.display_name) || '')}" placeholder="Artist name" aria-label="Artist name"></div>
         <div class="ac-linkbox" id="acLinkBox" hidden><div class="ac-linkin"><select id="acLinkPlat" aria-label="Platform"><option value="spotify">Spotify</option><option value="apple_music">Apple Music</option><option value="youtube">YouTube</option><option value="other">Other link</option></select><input id="acLinkUrl" type="url" placeholder="Paste the link (https://)" aria-label="Link"><button type="button" class="ac-btn" id="acLinkAdd">Add</button></div><div class="ac-linklist" id="acLinkList"></div><p class="ac-muted ac-linkhint">Up to 5 links. Each one shows as a small logo.</p></div>
         <div class="ac-toolbar">
           <label class="ac-tool ac-photo-btn" title="Add a photo">
             <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-8 8"/></svg>
             Photo<input type="file" id="acPhotoIn" accept="image/*" hidden>
           </label>
           <button type="button" class="ac-tool" id="acSongBtn" aria-expanded="false" title="Attach a song">
             <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>
             Song
           </button>
           <button type="button" class="ac-tool" id="acLinksBtn" aria-expanded="false">Links</button>
           <button type="button" class="ac-tool" id="acClipBtn" title="Add a 60-second clip">Clip</button>
           <span class="ac-muted" id="acPhotoName"></span>
           <button type="button" class="ig-link" id="acPhotoClear" hidden>Remove photo</button>
           <span class="ac-muted" id="acSongName"></span>
           <button type="button" class="ig-link" id="acSongClear" hidden>Remove song</button>
           <span class="ac-muted" id="acClipName"></span>
           <button type="button" class="ig-link" id="acClipClear" hidden>Remove clip</button>
           <input id="acClipIn" type="file" accept="audio/mpeg,audio/mp4,audio/x-m4a,audio/wav" hidden>
           <input id="acLinkIn" type="url" placeholder="Optional: link to listen on a stream platform (https)" hidden style="width:100%">
         </div>
         <p class="ac-status" id="acPostMsg" role="status"></p>
       </div>
     </div>` : ''}
     <div id="acSpot"></div><div id="acTrend"></div>
     <div class="ac-feed-head">Latest from artists</div>
     <div id="acFeed" class="ac-list"><p class="ac-muted">Loading posts…</p></div>`;
   loadSpotlight();
   if (canPost) {
     let kind = 'post', vis = 'public';
     const form = $('acForm'), open = $('acOpen'), t = $('acBodyIn');
     // The new-post sheet covers the whole screen. Some parts of the page move or blur their content,
     // which traps a full-screen sheet inside them (top bar off screen, page stuck). So while it is open
     // the sheet sits directly on the page body, and it goes back when it closes.
     const home = document.createComment('acForm');
     form.parentNode.insertBefore(home, form);
     const place = () => {
       if (!form.hidden) { if (form.parentNode !== document.body) document.body.appendChild(form); }
       else if (form.parentNode === document.body && home.parentNode) home.parentNode.insertBefore(form, home.nextSibling);
       document.body.classList.toggle('ac-composing', !form.hidden);
       if (!form.hidden) { form.scrollTop = 0; }
       open.setAttribute('aria-expanded', String(!form.hidden));
     };
     new MutationObserver(place).observe(form, { attributes: true, attributeFilter: ['hidden'] });
     open.addEventListener('click', () => {
       const willOpen = form.hidden;
       form.hidden = !willOpen;
       document.body.classList.toggle('ac-composing', willOpen);
       open.setAttribute('aria-expanded', String(willOpen));
       if (willOpen) t.focus();
     });
     $('acClose').addEventListener('click', () => { form.hidden = true; document.body.classList.remove('ac-composing'); open.setAttribute('aria-expanded', 'false'); });
     const pick = (attr, value) => body.querySelectorAll(`[${attr}]`).forEach((b) => b.setAttribute('aria-checked', String(b.getAttribute(attr) === value)));
     body.querySelectorAll('[data-kind]').forEach((b) => b.addEventListener('click', () => { kind = b.dataset.kind; pick('data-kind', kind); }));
     body.querySelectorAll('[data-vis]').forEach((b) => b.addEventListener('click', () => { vis = b.dataset.vis; pick('data-vis', vis); }));
     body.querySelectorAll('[data-starter]').forEach((b) => b.addEventListener('click', () => {
       const st = STARTERS[Number(b.dataset.starter)];
       if (!st) return;
       t.value = st[1];
       $('acCount').textContent = `${t.value.length} / 1000`;
       t.focus();
     }));
     t.addEventListener('input', () => { $('acCount').textContent = `${t.value.length} / 1000`; });
     let pendingFile = null;
     let pendingSong = null;
     const songBtn = $('acSongBtn'), songPick = $('acSongPick');
     let pendingClip = null;
     const clipIn = $('acClipIn'), linkIn = $('acLinkIn');
     let pendingLinks = [];
     const linkBox = $('acLinkBox'), linkList = $('acLinkList');
     const PLAT_NAME = { spotify: 'Spotify', apple_music: 'Apple Music', youtube: 'YouTube', other: 'Link' };
     const LINK_HOST = {
       spotify: /^https:\/\/(open\.)?spotify\.com\//i,
       apple_music: /^https:\/\/(music\.)?apple\.com\//i,
       youtube: /^https:\/\/(www\.)?(youtube\.com|youtu\.be)\//i,
       other: /^https:\/\//i
     };
     const platIcon = (p) => {
       const d = LINK_DEFS.find((x) => x[0] === p);
       return d ? d[2] : '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1" fill="none" stroke="#f3dc9a" stroke-width="2" stroke-linecap="round"/></svg>';
     };
     const drawLinks = () => {
       linkList.innerHTML = pendingLinks.map((l, i) =>
         '<span class="ac-linkchip">' + platIcon(l.platform) + '<span>' + esc(PLAT_NAME[l.platform] || 'Link') + '</span>' +
         '<button type="button" class="ig-link" data-rm="' + i + '" aria-label="Remove link">✕</button></span>').join('');
       linkList.querySelectorAll('[data-rm]').forEach((b) => b.addEventListener('click', () => { pendingLinks.splice(Number(b.dataset.rm), 1); drawLinks(); }));
     };
     $('acLinksBtn').addEventListener('click', () => {
       linkBox.hidden = !linkBox.hidden;
       $('acLinksBtn').setAttribute('aria-expanded', String(!linkBox.hidden));
     });
     $('acLinkAdd').addEventListener('click', () => {
       const plat = $('acLinkPlat').value;
       const url = $('acLinkUrl').value.trim();
       if (pendingLinks.length >= 5) { status('acPostMsg', 'You can add up to 5 links.', true); return; }
       if (!LINK_HOST[plat].test(url)) {
         status('acPostMsg', plat === 'other' ? 'Links must start with https://' : 'That does not look like a ' + PLAT_NAME[plat] + ' link.', true);
         return;
       }
       pendingLinks.push({ platform: plat, url });
       $('acLinkUrl').value = '';
       status('acPostMsg', '');
       drawLinks();
     });
     const clipUi = () => { const el = $('acClipName'), clr = $('acClipClear'); if (el) el.textContent = pendingClip ? pendingClip.name : ''; if (clr) clr.hidden = !pendingClip; if (linkIn) linkIn.hidden = !pendingClip; };
     const clipMetaUi = () => { const m = $('acClipMeta'); if (m) m.hidden = !pendingClip; };
     if ($('acClipBtn') && clipIn) $('acClipBtn').addEventListener('click', () => clipIn.click());
     if (clipIn) clipIn.addEventListener('change', () => {
       const f = clipIn.files && clipIn.files[0];
       if (!f) return;
       if (f.size > 10 * 1024 * 1024) { status('acPostMsg', 'That clip is too big. Use a file under 10 MB.', true); clipIn.value = ''; return; }
       pendingClip = f; setSong(null); clipUi(); clipMetaUi();
     });
     if ($('acClipClear')) $('acClipClear').addEventListener('click', () => { pendingClip = null; if (clipIn) clipIn.value = ''; if (linkIn) linkIn.value = ''; clipUi(); clipMetaUi(); });
     const setSong = (song) => {
       pendingSong = song;
       $('acSongName').textContent = song ? song.song_title : '';
       const tb = $('acBodyIn'); if (tb) tb.placeholder = song ? 'Say something about your song (optional)' : "What's on your mind?";
       $('acSongClear').hidden = !song;
     };
     songBtn.addEventListener('click', async () => {
       const open = songPick.hidden;
       songBtn.setAttribute('aria-expanded', String(open));
       songPick.hidden = !open;
       if (!open) return;
       const ta = $('acBodyIn');
       if (ta && ta.parentNode) ta.parentNode.insertBefore(songPick, ta);
       songPick.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
       songPick.innerHTML = '<p class="ac-muted">Loading your reviewed songs…</p>';
       try {
         const list = (await rpc('dee_my_reviewed_songs')) || [];
         if (!list.length) { songPick.innerHTML = '<p class="ac-muted">Your reviewed songs will appear here once DEE RECORDS approves them.</p>'; return; }
         songPick.innerHTML = list.map((x) => '<button type="button" class="ac-chip" data-song-pick="' + esc(x.id) + '">' + esc(x.song_title || 'Untitled') + '</button>').join('');
         songPick.querySelectorAll('[data-song-pick]').forEach((b) => b.addEventListener('click', () => {
           const hit = list.find((x) => String(x.id) === b.dataset.songPick);
           setSong(hit ? { id: hit.id, song_title: hit.song_title || 'Untitled' } : null);
           songPick.hidden = true; songBtn.setAttribute('aria-expanded', 'false');
         }));
       } catch (e) { songPick.innerHTML = '<p class="ac-muted">' + esc(errText(e)) + '</p>'; }
     });
     $('acSongClear').addEventListener('click', () => setSong(null));
     const photoIn = $('acPhotoIn'), prev = $('acPhotoPrev');
     const clearPhoto = () => {
       pendingFile = null; photoIn.value = '';
       if (prev.src && prev.src.startsWith('blob:')) URL.revokeObjectURL(prev.src);
       prev.hidden = true; prev.removeAttribute('src');
       $('acPhotoName').textContent = ''; $('acPhotoClear').hidden = true;
     };
     photoIn.addEventListener('change', () => {
       const f = photoIn.files && photoIn.files[0];
       if (!f) return;
       if (window.DeeImageFix ? !window.DeeImageFix.looksImage(f) : !['image/jpeg', 'image/png', 'image/webp'].includes(f.type)) { status('acPostMsg', 'Use a JPG, PNG or WebP picture.', true); photoIn.value = ''; return; }
       if (!window.DeeImageFix && f.size > 5 * 1024 * 1024) { status('acPostMsg', 'That picture is over 5 MB. Choose a smaller one.', true); photoIn.value = ''; return; }
       pendingFile = f;
       prev.src = URL.createObjectURL(f); prev.hidden = false;
       $('acPhotoName').textContent = f.name.length > 28 ? f.name.slice(0, 25) + '…' : f.name;
       $('acPhotoClear').hidden = false;
       status('acPostMsg', '');
     });
     $('acPhotoClear').addEventListener('click', clearPhoto);
     $('acPost').addEventListener('click', async () => {
       const text = t.value.trim();
       if (!text && !pendingFile && !pendingSong && !pendingClip) { status('acPostMsg', 'Write something, or add a picture or a song first.', true); return; }
       try {
         $('acPost').disabled = true;
         let imagePath = null;
         if (pendingFile) {
           status('acPostMsg', 'Uploading picture…');
           const { data: sd, error: se } = await db().auth.getSession();
           if (se) throw se;
           const uid = sd && sd.session && sd.session.user && sd.session.user.id;
           if (!uid) throw new Error('Your secure session has expired. Sign in again.');
           if (window.DeeImageFix) pendingFile = await window.DeeImageFix.fix(pendingFile, { maxSide: 2400, maxBytes: 5 * 1024 * 1024 });
           const ext = pendingFile.type === 'image/png' ? 'png' : pendingFile.type === 'image/webp' ? 'webp' : 'jpg';
           imagePath = `${uid}/${crypto.randomUUID()}.${ext}`;
           const { error: upErr } = await db().storage.from('dee-post-images').upload(imagePath, pendingFile, { contentType: pendingFile.type || 'image/jpeg', upsert: false });
           if (upErr) throw upErr;
         }
         let clipMeta = null;
         let clipPath = null;
         if (pendingClip) {
           if (pendingSong) throw new Error('Choose either a song or a clip, not both.');
           const ctl = $('acClipTitle');
           const ctitle = ((ctl && ctl.value) || '').trim();
           if (!ctitle) throw new Error('Type the song name for your 60-second clip.');
           clipMeta = { title: ctitle, artist: (($('acClipArtist') && $('acClipArtist').value) || '').trim() };
           status('acPostMsg', 'Uploading clip…');
           const { data: sd2, error: se2 } = await db().auth.getSession();
           if (se2) throw se2;
           const uid2 = sd2 && sd2.session && sd2.session.user && sd2.session.user.id;
           if (!uid2) throw new Error('Your secure session has expired. Sign in again.');
           const nm = (pendingClip.name || '').toLowerCase();
           const ext2 = nm.endsWith('.wav') ? 'wav' : nm.endsWith('.m4a') ? 'm4a' : 'mp3';
           clipPath = `${uid2}/${crypto.randomUUID()}.${ext2}`;
           const { error: cErr } = await db().storage.from('dee-post-audio').upload(clipPath, pendingClip, { contentType: ({ mp3: 'audio/mpeg', wav: 'audio/wav', m4a: 'audio/mp4' })[ext2] || pendingClip.type || 'audio/mpeg', upsert: false });
           if (cErr) throw cErr;
         }
         // The database needs some text, so a post with only a song, clip or photo gets a short caption.
         let bodyText = text;
         if (!bodyText) {
           if (pendingSong) bodyText = '\ud83c\udfb5 ' + (pendingSong.song_title || 'New song');
           else if (clipMeta) bodyText = '\ud83c\udfb5 ' + clipMeta.title + (clipMeta.artist ? ' \u2014 ' + clipMeta.artist : '');
           else if (pendingFile) bodyText = '\ud83d\udcf8';
         }
         const payload = { p_kind: kind, p_body: bodyText, p_visibility: vis, p_image_path: imagePath, p_country: (me && me.country) || null };
         if (pendingSong) payload.p_song_id = pendingSong.id;
         if (clipPath) { payload.p_clip_path = clipPath; const lk = linkIn && linkIn.value.trim(); if (lk) payload.p_stream_url = lk; }
         const created = await rpc('dee_create_post', payload);
         if (clipMeta && created && created.id) {
           await rpc('dee_set_clip_details', { p_post: created.id, p_title: clipMeta.title, p_artist: clipMeta.artist });
         }
         if (pendingLinks.length && created && created.id) {
           await rpc('dee_set_post_links', { p_post: created.id, p_links: pendingLinks });
         }
         pendingLinks = []; drawLinks(); linkBox.hidden = true; $('acLinksBtn').setAttribute('aria-expanded', 'false');
         t.value = ''; $('acCount').textContent = '0 / 1000';
         clearPhoto(); setSong(null); pendingClip = null; if (clipIn) clipIn.value = ''; if (linkIn) linkIn.value = ''; clipUi();
         if ($('acClipTitle')) $('acClipTitle').value = ''; clipMetaUi();
         status('acPostMsg', 'Posted.');
         form.hidden = true; document.body.classList.remove('ac-composing'); open.setAttribute('aria-expanded', 'false');
         loadFeed();
       } catch (e) { status('acPostMsg', errText(e), true); }
       finally { $('acPost').disabled = false; }
     });
   }
   loadFeed();
 }

 // Three official DEE RECORDS posts, always shown at the top of the feed. Artwork is drawn inline (SVG).
 const ART = {
   welcome: '<svg viewBox="0 0 600 600" role="img" aria-label="Gold record"><defs><radialGradient id="ig1" cx="50%" cy="45%" r="60%"><stop offset="0" stop-color="#2a1f08"/><stop offset="1" stop-color="#0b0904"/></radialGradient><linearGradient id="ig2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f6e3a1"/><stop offset="1" stop-color="#a77d24"/></linearGradient></defs><rect width="600" height="600" fill="url(#ig1)"/><g fill="none" stroke="#d8b45a" stroke-opacity=".18" stroke-width="2"><circle cx="300" cy="290" r="200"/><circle cx="300" cy="290" r="230"/><circle cx="300" cy="290" r="260"/></g><circle cx="300" cy="290" r="170" fill="#141008" stroke="url(#ig2)" stroke-width="10"/><g fill="none" stroke="#d8b45a" stroke-opacity=".35" stroke-width="2"><circle cx="300" cy="290" r="130"/><circle cx="300" cy="290" r="100"/></g><circle cx="300" cy="290" r="36" fill="url(#ig2)"/><text x="300" y="520" text-anchor="middle" font-family="Georgia,serif" font-size="46" letter-spacing="8" fill="url(#ig2)">RISEROOM</text></svg>',
   tip: '<svg viewBox="0 0 600 600" role="img" aria-label="Sound wave"><defs><linearGradient id="ig3" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6e3a1"/><stop offset="1" stop-color="#8f6a1c"/></linearGradient><linearGradient id="ig4" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1b1408"/><stop offset="1" stop-color="#070503"/></linearGradient></defs><rect width="600" height="600" fill="url(#ig4)"/>' + [30,58,92,130,170,118,206,150,250,190,130,230,170,110,190,140,90,150,70,110,50,76,34,58,28,44,24].map(function(h,i){ var x = 40 + i*20; return '<rect x="'+x+'" y="'+(300-h/2)+'" width="11" height="'+h+'" rx="5.5" fill="url(#ig3)"/>'; }).join('') + '<text x="300" y="500" text-anchor="middle" font-family="Georgia,serif" font-size="34" letter-spacing="4" fill="#f3dc9a">RELEASE TIP</text></svg>',
   community: '<svg viewBox="0 0 600 600" role="img" aria-label="Connected artists"><defs><radialGradient id="ig5" cx="50%" cy="50%" r="70%"><stop offset="0" stop-color="#2a1f08"/><stop offset="1" stop-color="#0b0904"/></radialGradient><linearGradient id="ig6" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f6e3a1"/><stop offset="1" stop-color="#a77d24"/></linearGradient></defs><rect width="600" height="600" fill="url(#ig5)"/><g stroke="#d8b45a" stroke-opacity=".45" stroke-width="3"><line x1="300" y1="300" x2="130" y2="170"/><line x1="300" y1="300" x2="470" y2="170"/><line x1="300" y1="300" x2="150" y2="440"/><line x1="300" y1="300" x2="460" y2="440"/><line x1="300" y1="300" x2="300" y2="120"/><line x1="130" y1="170" x2="300" y2="120"/><line x1="470" y1="170" x2="300" y2="120"/></g><g fill="url(#ig6)"><circle cx="300" cy="300" r="46"/><circle cx="130" cy="170" r="30"/><circle cx="470" cy="170" r="30"/><circle cx="150" cy="440" r="30"/><circle cx="460" cy="440" r="30"/><circle cx="300" cy="120" r="24"/></g><text x="300" y="540" text-anchor="middle" font-family="Georgia,serif" font-size="34" letter-spacing="4" fill="#f3dc9a">COMMUNITY</text></svg>'
 };
 const OFFICIAL = [
   { kind: 'Welcome', art: 'welcome', body: 'Welcome to the Riseroom community. Share updates on your music, follow artists you like and connect with people you want to work with.', action: ['Submit music', 'submit'] },
   { kind: 'Tip', art: 'tip', body: 'Give your release a clear title and finished cover art before you submit. Complete submissions are easier for the team to review.', action: ['Open my music', 'releases'] },
   { kind: 'Community', art: 'community', body: 'Keep posts respectful and on topic. Posts flagged by three artists are hidden until the team reviews them.', action: ['Read the community rules', 'rules'] }
 ];

 const ICON = {
   heart: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 21s-7-4.4-9.3-9A5.2 5.2 0 0 1 12 6.3 5.2 5.2 0 0 1 21.3 12c-2.3 4.6-9.3 9-9.3 9z"/></svg>',
   heartOn: '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 21s-7-4.4-9.3-9A5.2 5.2 0 0 1 12 6.3 5.2 5.2 0 0 1 21.3 12c-2.3 4.6-9.3 9-9.3 9z"/></svg>',
   comment: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg>',
   send: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M22 2 11 13M22 2l-7 20-4-9-9-4z"/></svg>'
 };

 function officialHtml(o) {
   const cta = o.action[1] === 'rules'
     ? '<a class="ig-cta" href="artist-rules.html">' + esc(o.action[0]) + '</a>'
     : '<button type="button" class="ig-cta" data-official-go="' + esc(o.action[1]) + '">' + esc(o.action[0]) + '</button>';
   return '<article class="ac-card ig-card ig-official">' +
     '<header class="ig-head"><span class="ig-ring"><span class="ac-avatar ac-avatar-official ac-logo">' + OFFICIAL_LOGO + '</span></span>' +
     '<div class="ig-who"><span class="ac-name"><span class="ac-badge gold" aria-label="Official">Official</span> Riseroom <svg class="dee-diamond" width="15" height="15" viewBox="0 0 24 24" aria-label="Diamond badge" role="img"><path d="M6 3h12l4 6-10 12L2 9z" fill="#f3dc9a" stroke="#b8902f" stroke-width="1.2" stroke-linejoin="round"/><path d="M2 9h20M9 3l3 6 3-6M12 9v12" fill="none" stroke="#b8902f" stroke-width="0.9" opacity=".7"/></svg></span><span class="ac-muted">' + esc(o.kind) + '</span></div></header>' +
     '<div class="ig-media">' + ART[o.art] + '</div>' +
     '<div class="ig-bar"><span class="ig-icon" aria-hidden="true">' + ICON.heart + '</span><span class="ig-icon" aria-hidden="true">' + ICON.comment + '</span><span class="ig-icon" aria-hidden="true">' + ICON.send + '</span></div>' +
     '<p class="ig-cap"><b>Riseroom</b> ' + esc(o.body) + '</p>' +
     '<div class="ig-foot">' + cta + '</div></article>';
 }

 function upcomingBannerHtml(u) {
   const dateTxt = u.release_date ? new Date(String(u.release_date) + 'T00:00:00').toLocaleDateString('en-NG', { day: 'numeric', month: 'short', timeZone: 'Africa/Lagos' }) : '';
   const sub = esc(u.artist_name || 'Riseroom artist') + (u.genre ? ' · ' + esc(u.genre) : '') + (dateTxt ? ' · Out ' + esc(dateTxt) : '');
   return '<article class="ac-card ig-card ig-official">' +
     '<header class="ig-head"><span class="ig-ring"><span class="ac-avatar ac-avatar-official ac-logo">' + OFFICIAL_LOGO + '</span></span>' +
     '<div class="ig-who"><span class="ac-name"><span class="ac-badge gold" aria-label="Official">Official</span> Riseroom <svg class="dee-diamond" width="15" height="15" viewBox="0 0 24 24" aria-label="Diamond badge" role="img"><path d="M6 3h12l4 6-10 12L2 9z" fill="#f3dc9a" stroke="#b8902f" stroke-width="1.2" stroke-linejoin="round"/><path d="M2 9h20M9 3l3 6 3-6M12 9v12" fill="none" stroke="#b8902f" stroke-width="0.9" opacity=".7"/></svg></span><span class="ac-muted">Coming up next</span></div></header>' +
     '<div class="ig-banner" style="--h:' + hue(u.song_title) + '"><span class="ig-banner-kicker">UPCOMING</span>' +
     '<span class="ig-banner-title">' + esc(u.song_title || 'New release') + '</span><span class="ig-banner-sub">' + sub + '</span>' + playBtn(u.id, u.song_title, u.artist_name) + '</div>' +
     '<div class="ig-foot"><button type="button" class="ig-cta" data-official-go="releases">See my releases</button></div></article>';
 }

 function playBtn(songId, title, artist) {
   if (!songId) return '';
   return '<button type="button" class="ig-banner-play" data-song-play="' + esc(songId) + '" data-title="' + esc(title || '') + '" data-artist="' + esc(artist || '') + '"><span class="ig-play-t">Play 60s preview</span></button>';
 }

 function releaseBannerHtml(r) {
   const hueVal = r ? hue(r.song_title) : 40;
   const title = r ? esc(r.song_title) : 'Your next release';
   const sub = r ? esc(r.artist_name || 'Riseroom artist') + (r.genre ? ' · ' + esc(r.genre) : '') : 'New releases from Riseroom artists appear here';
   const cta = r && r.stream_url
     ? '<a class="ig-cta" href="' + esc(r.stream_url) + '" target="_blank" rel="noopener">Listen now</a>'
     : '<button type="button" class="ig-cta" data-official-go="releases">View my music</button>';
   return '<article class="ac-card ig-card ig-official">' +
     '<header class="ig-head"><span class="ig-ring"><span class="ac-avatar ac-avatar-official ac-logo">' + OFFICIAL_LOGO + '</span></span>' +
     '<div class="ig-who"><span class="ac-name"><span class="ac-badge gold" aria-label="Official">Official</span> Riseroom <svg class="dee-diamond" width="15" height="15" viewBox="0 0 24 24" aria-label="Diamond badge" role="img"><path d="M6 3h12l4 6-10 12L2 9z" fill="#f3dc9a" stroke="#b8902f" stroke-width="1.2" stroke-linejoin="round"/><path d="M2 9h20M9 3l3 6 3-6M12 9v12" fill="none" stroke="#b8902f" stroke-width="0.9" opacity=".7"/></svg></span><span class="ac-muted">' + (r ? 'New release' : 'Coming up') + '</span></div></header>' +
     '<div class="ig-banner" style="--h:' + hueVal + '"><span class="ig-banner-kicker">' + (r ? 'NOW OUT' : 'COMING UP') + '</span>' +
     '<span class="ig-banner-title">' + title + '</span><span class="ig-banner-sub">' + sub + '</span>' + playBtn(r && (r.song_id || r.id), r && r.song_title, r && r.artist_name) + '</div>' +
     '<div class="ig-foot">' + cta + '</div></article>';
 }

 // ---------- Song posts: 60-second preview, listen counts at 30 seconds ----------
 let feedAudio = null;
 const mmss = (t) => { const x = Math.floor(t || 0); return Math.floor(x / 60) + ':' + String(x % 60).padStart(2, '0'); };
 function stopFeedSong(endText) {
   hideNowBar();
   if (!feedAudio) return;
   const f = feedAudio; feedAudio = null;
   f.audio.pause(); f.audio.src = '';
   f.btn.classList.remove('playing');
   const t = f.btn.querySelector('.ig-play-t');
   if (t) t.textContent = endText || f.btn.dataset.idle || 'Play';
 }
 // ---------- Now playing bar: always visible at the top, so a tap on a song is never missed ----------
 let nowBar = null;
 function ensureNowBar() {
   if (nowBar) return nowBar;
   const el = document.createElement('div');
   el.id = 'deeNowBar';
   el.setAttribute('role', 'status');
   el.setAttribute('aria-live', 'polite');
   el.hidden = true;
   el.innerHTML = '<span class="dnb-icon" aria-hidden="true"><i></i><i></i><i></i></span><span class="dnb-text"><b class="dnb-title"></b><span class="dnb-artist"></span></span><span class="dnb-state"></span><button type="button" class="dnb-stop" aria-label="Stop">Stop</button>';
   el.querySelector('.dnb-stop').addEventListener('click', () => stopFeedSong());
   const st = document.createElement('style');
   st.textContent = `#deeNowBar{position:fixed;left:12px;right:12px;top:calc(env(safe-area-inset-top,0px) + 8px);z-index:9500;box-sizing:border-box;max-width:calc(100% - 24px);display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:16px;overflow:hidden;background:var(--panel,#1e2c3b);border:1px solid rgba(216,180,90,.55);box-shadow:0 10px 30px rgba(0,0,0,.45),0 0 16px rgba(216,180,90,.25)}
#deeNowBar[hidden]{display:none!important}
#deeNowBar::after{content:"";position:absolute;inset:0;background:linear-gradient(100deg,transparent 30%,rgba(243,220,154,.2) 50%,transparent 70%);transform:translateX(-120%);animation:dnb-sweep 3.6s ease-in-out infinite;pointer-events:none}
#deeNowBar.dnb-enter{animation:dnb-in .45s cubic-bezier(.2,.8,.2,1) both}
#deeNowBar .dnb-icon{flex:0 0 auto;width:34px;height:34px;border-radius:50%;display:flex;align-items:center;justify-content:center;gap:2px;background:linear-gradient(135deg,#f3dc9a,#b8902f)}
#deeNowBar .dnb-icon i{display:block;width:3px;height:14px;border-radius:2px;background:#15110a;transform:scaleY(.4);transform-origin:center}
#deeNowBar.is-live .dnb-icon{animation:dnb-pulse 1.6s ease-in-out infinite}
#deeNowBar.is-live .dnb-icon i{animation:dnb-eq .9s ease-in-out infinite}
#deeNowBar.is-live .dnb-icon i:nth-child(2){animation-delay:.18s}
#deeNowBar.is-live .dnb-icon i:nth-child(3){animation-delay:.36s}
#deeNowBar .dnb-text{flex:1 1 auto;min-width:0;display:grid;gap:2px;position:relative}
#deeNowBar .dnb-title{font-size:15px;line-height:1.25;color:var(--text,#f5efe0);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#deeNowBar .dnb-artist{font-size:12.5px;line-height:1.2;color:#d9b65d;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#deeNowBar .dnb-artist[hidden]{display:none}
#deeNowBar .dnb-state{flex:0 0 auto;font-size:12px;font-variant-numeric:tabular-nums;color:var(--muted,rgba(255,255,255,.65));position:relative}
#deeNowBar .dnb-stop{flex:0 0 auto;position:relative;border:0;border-radius:999px;padding:8px 14px;background:rgba(216,180,90,.18);color:#f3dc9a;font:inherit;font-weight:700;font-size:13px;min-height:36px;cursor:pointer;transition:transform .15s ease,background .15s ease}
#deeNowBar .dnb-stop:hover{background:rgba(216,180,90,.32)}
#deeNowBar .dnb-stop:active{transform:scale(.94)}
@keyframes dnb-in{from{opacity:0;transform:translateY(-18px) scale(.97)}to{opacity:1;transform:none}}
@keyframes dnb-eq{0%,100%{transform:scaleY(.35)}50%{transform:scaleY(1.05)}}
@keyframes dnb-pulse{0%,100%{box-shadow:0 0 0 0 rgba(216,180,90,.55)}50%{box-shadow:0 0 0 7px rgba(216,180,90,0)}}
@keyframes dnb-sweep{0%,55%{transform:translateX(-120%)}100%{transform:translateX(120%)}}
@media (prefers-reduced-motion:reduce){#deeNowBar,#deeNowBar::after,#deeNowBar .dnb-icon,#deeNowBar .dnb-icon i{animation:none!important}}`;
   document.head.appendChild(st);
   document.body.appendChild(el);
   nowBar = el;
   return el;
 }
 function showNowBar(title, artist, state) {
   const el = ensureNowBar();
   el.querySelector('.dnb-title').textContent = title || 'Song';
   const ar = el.querySelector('.dnb-artist');
   ar.textContent = artist || '';
   ar.hidden = !artist;
   if (el.hidden) { el.hidden = false; el.classList.remove('dnb-enter'); void el.offsetWidth; el.classList.add('dnb-enter'); }
   setNowState(state);
 }
 function setNowState(state) {
   if (!nowBar) return;
   nowBar.querySelector('.dnb-state').textContent = state || '';
   nowBar.classList.toggle('is-live', /^\d+:\d\d/.test(state || ''));
 }
 function hideNowBar() { if (nowBar) nowBar.hidden = true; }
 function songTitleFor(btn) {
   if (btn.dataset.title) return btn.dataset.title;
   const row = btn.closest('.ac-song-row, .ig-card, .ac-card, .ig-song');
   const t = row && row.querySelector('.ac-song-t, .ig-banner-title, .ig-song-meta b');
   return t ? t.textContent.replace(/\s+/g, ' ').trim() : 'Song';
 }
 function songArtistFor(btn) {
   if (btn.dataset.artist) return btn.dataset.artist;
   const row = btn.closest('.ig-song, .ig-card, .ac-card');
   const a = row && row.querySelector('.ig-song-meta span:not(.ig-play-t)');
   return a ? a.textContent.replace(/\s+/g, ' ').trim() : '';
 }

 // What the listener is told after 60 seconds. Official posts pay 5 naira; other songs keep the old rule.
 function earnNote(r, official) {
   const why = r && r.reason;
   if (r && r.counted) return official && r.amount_kobo ? 'You earned \u20a6' + Math.round(r.amount_kobo / 100) + ' for this listen.' : 'You earned for this listen.';
   if (why === 'already_listened_today') return 'You already earned from this today.';
   if (why === 'own_song') return 'Your own song does not earn. Only other listeners earn.';
   if (why === 'feature_off' || why === 'payouts_off') return 'Earning is not switched on yet, so this listen did not earn.';
   if (why === 'monthly_budget_reached') return 'Monthly earning budget reached, so this listen did not earn.';
   if (why === 'daily_song_limit') return 'You have reached today\u2019s limit of 3 songs.';
   if (why === 'not_public') return 'This song is not open for earning yet.';
   return 'This listen did not earn.';
 }

 function unlockedAudio() {
   const a = new Audio();
   try { a.src = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA='; const x = a.play(); if (x && x.catch) x.catch(() => {}); } catch (_) {}
   try { if (window.DeeMusicRoom && document.getElementById('rrRoom') && !document.getElementById('rrRoom').hidden) window.DeeMusicRoom.leave(); } catch (_) {}
   return a;
 }
 async function playFeedSong(btn) {
   const songId = btn.dataset.songPlay || '';
   const clipId = btn.dataset.clipPlay || '';
   const officialPost = btn.dataset.officialPost || '';
   const key = songId || ('clip:' + clipId);
   if (feedAudio && feedAudio.id === key) { stopFeedSong(); return; }
   stopFeedSong();
   const label = btn.querySelector('.ig-play-t');
   const setT = (t) => { if (label) label.textContent = t; setNowState(t); };
   showNowBar(songTitleFor(btn), songArtistFor(btn), 'Loading…');
   setT('Loading…');
   const audio = unlockedAudio();
   try {
     const { data: sess } = await db().auth.getSession();
     const token = sess && sess.session && sess.session.access_token;
     if (!token) throw new Error('Sign in again to listen.');
     const q = songId ? 'song=' + encodeURIComponent(songId) : 'clip=' + encodeURIComponent(clipId);
     const res = await fetch(`${window.DEE_SUPABASE_URL}/functions/v1/song-preview?${q}`, {
       headers: { Authorization: 'Bearer ' + token, apikey: window.DEE_SUPABASE_ANON_KEY }
     });
     const out = await res.json().catch(() => ({}));
     if (!res.ok) throw new Error(out.error || 'Could not play this.');
     const full = !!out.full;
     audio.src = out.url;
     audio.preload = 'auto';
     try { audio._deeMeta = { title: (btn && btn.dataset && btn.dataset.title) || 'Riseroom', artist: (btn && btn.dataset && btn.dataset.artist) || 'Riseroom artist', album: 'Riseroom · Community' }; } catch (_) {}
     const f = { id: key, audio, btn };
     feedAudio = f;
     btn.classList.add('playing');
     let counted = false;
     let note = '';
     const countListen = async () => {
       counted = true;
       try {
         const { data: r } = officialPost
           ? await db().rpc('dee_record_official_listen', { p_post: officialPost })
           : await db().rpc('dee_record_listen', { p_song_id: songId });
         note = earnNote(r, !!officialPost);
       } catch (_) { note = 'Could not check your earning right now.'; }
       setT(note);
     };
     audio.addEventListener('timeupdate', () => {
       if (!feedAudio || feedAudio.audio !== audio) return;
       const t = audio.currentTime;
       setT(note || (full ? mmss(t) : mmss(t) + ' of 1:00'));
       if ((songId || officialPost) && !counted && t >= 60) countListen();
       if (!full && t >= 60) stopFeedSong('Clip ended');
     });
     audio.addEventListener('ended', () => {
       if ((songId || officialPost) && !counted && audio.currentTime >= 60) countListen();
       stopFeedSong(full ? 'Song ended' : 'Clip ended');
     });
     await audio.play();
   } catch (err) {
     stopFeedSong();
     showNowBar(songTitleFor(btn), songArtistFor(btn), window.deeSafeMsg(err && err.message) || 'Could not play this.');
     setT(window.deeSafeMsg(err && err.message) || 'Could not play this.');
   }
 }

 function profileBind(root) {
   root.querySelectorAll('[data-ac-act]').forEach((b) => b.addEventListener('click', () => postAction(b)));
   root.querySelectorAll('[data-song-play]').forEach((b) => b.addEventListener('click', () => playFeedSong(b)));
   root.querySelectorAll('[data-clip-play]').forEach((b) => b.addEventListener('click', () => playFeedSong(b)));
   root.querySelectorAll('[data-profile]').forEach((b) => b.addEventListener('click', () => openProfile(b.dataset.profile)));
 }

 // ---------- Profile header pieces: cover with a sound wave, round close button, empty states ----------
 const ACP_WAVE = '<svg class="acp-wave" viewBox="0 0 240 60" preserveAspectRatio="none" aria-hidden="true">' + Array.from({ length: 60 }, (_, i) => { const h = 6 + Math.abs(Math.sin(i * 0.42) * Math.cos(i * 0.13)) * 48; return '<rect x="' + (i * 4) + '" y="' + (30 - h / 2).toFixed(1) + '" width="2.2" height="' + h.toFixed(1) + '" rx="1.1" fill="#f3dc9a"/>'; }).join('') + '</svg>';
 const ACP_TOP = '<div class="acp-cover"><button type="button" class="acp-close" id="acProfClose" aria-label="Close profile"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>' + ACP_WAVE + '</div>';
 const ACP_NOTE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>';
 const ACP_POST = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>';

 // ---------- Profile: small streaming links, approved songs, add a 60-second song ----------
 const LINK_DEFS = [
   ['spotify', 'Spotify', '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#1db954"/><path d="M6.4 9.2c3.6-1.1 7.9-.7 10.9 1.2M6.9 12.4c3.1-.9 6.5-.6 9 .9M7.5 15.5c2.5-.7 5.2-.5 7.1.7" stroke="#06140b" stroke-width="1.8" fill="none" stroke-linecap="round"/></svg>'],
   ['apple_music', 'Apple Music', '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><rect x="1" y="1" width="22" height="22" rx="6" fill="#fa243c"/><path d="M15.2 6.2v7.9a2.6 2.6 0 1 1-1.4-2.3V8.1l-4.6 1v6.1a2.6 2.6 0 1 1-1.4-2.3V6.9z" fill="#fff"/></svg>'],
   ['youtube', 'YouTube', '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><rect x="1" y="4.5" width="22" height="15" rx="4.5" fill="#ff0000"/><path d="M10 9.2l5.2 2.8-5.2 2.8z" fill="#fff"/></svg>']
 ];
 function linksRowHtml(links) {
   const l = links || {};
   const btns = LINK_DEFS.filter((d) => l[d[0]]).map((d) =>
     '<a class="ac-linkbtn" href="' + esc(l[d[0]]) + '" target="_blank" rel="noopener" aria-label="Listen on ' + d[1] + '" title="' + d[1] + '">' + d[2] + '</a>').join('');
   return btns ? '<div class="ac-linkrow">' + btns + '</div>' : '';
 }
 function profileSongsHtml(songs, isMe, artistName) {
   const rows = (songs || []).map((x) =>
     '<div class="ac-song-row"><span class="ac-song-t">' + esc(x.song_title || 'Untitled') + (x.genre ? '<span class="ac-muted"> · ' + esc(x.genre) + '</span>' : '') + '</span>' +
     '<button type="button" class="ac-song-play" data-song-play="' + esc(x.song_id) + '" data-title="' + esc(x.song_title || 'Untitled') + '" data-artist="' + esc(artistName || '') + '" data-idle="Play full song"><span class="ig-play-t">Play full song</span></button></div>').join('');
   const add = isMe ? '<button type="button" class="ac-btn primary ac-add-clip" data-add-clip="1">+ Add 60-second song</button>' : '';
   const editLinks = isMe ? '<button type="button" class="ig-link" data-edit-links="1">Edit streaming links</button>' : '';
   return '<div class="ac-feed-head acp-head"><span>Songs<i class="acp-count">' + (songs || []).length + '</i></span>' + add + '</div>' +
     '<div class="ac-song-list">' + (rows || '<div class="acp-empty">' + ACP_NOTE + '<span>' + (isMe ? 'No approved songs yet. Submit a song and it will show here once it is approved.' : 'No approved songs yet.') + '</span></div>') + '</div>' +
     '<div style="padding:0 4px">' + editLinks + '</div>' +
     (isMe ? '<form id="acLinksForm" class="ac-links-form" hidden>' +
       '<label class="ac-muted">Spotify<input type="url" name="spotify" placeholder="https://open.spotify.com/..."></label>' +
       '<label class="ac-muted">Apple Music<input type="url" name="apple" placeholder="https://music.apple.com/..."></label>' +
       '<label class="ac-muted">YouTube<input type="url" name="youtube" placeholder="https://youtube.com/..."></label>' +
       '<button type="submit" class="ac-btn primary">Save links</button><p class="ac-status" id="acLinksMsg" role="status"></p></form>' : '');
 }

 // ---------- DEE RECORDS official profile (diamond badge) ----------
 function openOfficialProfile() {
   let sheet = $('acProfile');
   if (!sheet) { sheet = document.createElement('div'); sheet.id = 'acProfile'; sheet.className = 'ac-profile'; document.body.appendChild(sheet); }
   sheet.hidden = false;
   const top = ACP_TOP;
   sheet.innerHTML = top +
     '<div class="ac-profile-card acp-card dee-official-card">' +
       '<span class="acp-ring"><span class="ac-avatar ac-avatar-big ac-avatar-official ac-logo">' + OFFICIAL_LOGO + '</span></span>' +
       '<h2 class="ac-profile-name">Riseroom ' + `<svg class="dee-diamond" width="15" height="15" viewBox="0 0 24 24" aria-label="Diamond badge" role="img"><path d="M6 3h12l4 6-10 12L2 9z" fill="#f3dc9a" stroke="#b8902f" stroke-width="1.2" stroke-linejoin="round"/><path d="M2 9h20M9 3l3 6 3-6M12 9v12" fill="none" stroke="#b8902f" stroke-width="0.9" opacity=".7"/></svg>` + '</h2>' +
       '<p class="ac-muted">Official label account · Music, releases and community news</p>' +
       '<div class="ac-row" style="justify-content:center;gap:8px"><button type="button" class="ac-btn primary" id="acOffSite">See our releases</button></div>' +
     '</div>' +
     '<div class="ac-feed-head" style="padding:0 4px">Our releases on Listen &amp; Earn</div>' +
     '<div class="ac-song-list" id="acOffList" style="padding:0 4px"><p class="ac-muted">Loading releases…</p></div>' +
     '<div class="ac-feed-head" style="padding:0 4px">Official posts</div>' +
     '<p class="ac-muted" style="padding:0 4px">Posts from Riseroom appear in the community feed.</p>';
   sheet.querySelector('#acProfClose').addEventListener('click', () => { sheet.hidden = true; });
   // "See our releases" opens the public website's releases page, not the portal.
   sheet.querySelector('#acOffSite').addEventListener('click', () => { window.location.href = 'releases.html'; });
   loadOfficialReleases(sheet);
   sheet.querySelectorAll('[data-official-go]').forEach((b) => b.addEventListener('click', () => {
     sheet.hidden = true;
     if (window.DeePortalCtx && window.DeePortalCtx.go) window.DeePortalCtx.go(b.dataset.officialGo);
   }));
 }
 // Every approved Listen & Earn song, shown on the official profile with a play button.
 async function loadOfficialReleases(sheet) {
   const box = sheet.querySelector('#acOffList');
   if (!box) return;
   try {
     const rows = await rpc('dee_community_releases', { p_limit: 200 });
     const seen = new Set();
     const songs = (rows || []).filter((r) => r && r.song_id && !seen.has(r.song_id) && seen.add(r.song_id));
     if (!songs.length) { box.innerHTML = '<p class="ac-muted">No releases yet.</p>'; return; }
     box.innerHTML = songs.map((x) =>
       '<div class="ac-song-row"><span class="ac-song-t">' + esc(x.song_title || 'Untitled') +
       '<span class="ac-muted"> · ' + esc(x.artist_name || '') + '</span></span>' +
       '<button type="button" class="ac-song-play" data-song-play="' + esc(x.song_id) + '" data-title="' + esc(x.song_title || 'Untitled') + '" data-artist="' + esc(x.artist_name || '') + '" data-idle="Play full song"><span class="ig-play-t">Play full song</span></button></div>').join('');
     box.querySelectorAll('[data-song-play]').forEach((b) => b.addEventListener('click', () => playFeedSong(b)));
   } catch (_) {
     box.innerHTML = '<p class="ac-muted">Could not load releases right now.</p>';
   }
 }
 function burstHearts(btn) {
   const r = btn.getBoundingClientRect();
   const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
   for (let i = 0; i < 7; i++) {
     const h = document.createElement('span');
     h.className = 'dee-heart-fx';
     h.textContent = '♥';
     const dx = (Math.random() * 90 - 45).toFixed(0) + 'px';
     const dy = (-40 - Math.random() * 50).toFixed(0) + 'px';
     h.style.left = cx + 'px'; h.style.top = cy + 'px';
     h.style.setProperty('--dx', dx); h.style.setProperty('--dy', dy);
     h.style.animationDelay = (i * 40) + 'ms';
     document.body.appendChild(h);
     setTimeout(() => h.remove(), 1100);
   }
 }

 async function openProfile(artistId) {
   if (!artistId) return;
   let sheet = $('acProfile');
   if (!sheet) { sheet = document.createElement('div'); sheet.id = 'acProfile'; sheet.className = 'ac-profile'; document.body.appendChild(sheet); }
   sheet.hidden = false;
   const top = ACP_TOP;
   sheet.innerHTML = top + '<p class="ac-muted" style="padding:16px">Loading profile…</p>';
   sheet.querySelector('#acProfClose').addEventListener('click', () => { sheet.hidden = true; });
   try {
     const pr = await rpc('dee_artist_public_profile', { p_artist_id: artistId });
     const a = (pr && pr.artist) || {};
     const posts = (pr && pr.posts) || [];
     const conn = a.connection || 'none';
     const connBtn = a.is_me ? '' : conn === 'connected' ? '<button type="button" class="ac-btn" disabled>Connected</button>'
       : conn === 'requested' ? '<button type="button" class="ac-btn" disabled>Request sent</button>'
       : conn === 'incoming' ? '<button type="button" class="ac-btn" disabled>Respond in Connect</button>'
       : '<button type="button" class="ac-btn primary" data-prof-connect="1">Connect</button>';
     const followBtn = a.is_me ? '' : '<button type="button" class="ac-btn" data-prof-follow="' + (a.following ? '0' : '1') + '">' + (a.following ? 'Following' : 'Follow') + '</button>';
     const n = a.followers || 0;
     sheet.innerHTML = top +
       '<div class="ac-profile-card acp-card">' +
         '<span class="acp-ring"><span class="ac-avatar ac-avatar-big" data-av="' + esc(a.artist_id || '') + '" data-seed="' + esc(a.name || '') + '">' + esc(String(a.name || 'A').charAt(0).toUpperCase()) + '</span></span>' +
         '<h2 class="ac-profile-name">' + esc(a.name || 'Artist') + (featureOn('pass_badges') ? badge(a.plan) : '') + '</h2>' +
         ([a.genre, a.country].filter(Boolean).length ? '<p class="acp-meta">' + esc([a.genre, a.country].filter(Boolean).join(' · ')) + '</p>' : '') +
         '<div class="acp-stats"><div><b>' + n + '</b><span>' + (n === 1 ? 'Follower' : 'Followers') + '</span></div><div><b>' + (pr.songs || []).length + '</b><span>Songs</span></div><div><b>' + posts.length + '</b><span>Posts</span></div></div>' +
         ((followBtn || connBtn) ? '<div class="acp-actions">' + followBtn + connBtn + '</div>' : '') + linksRowHtml(a.links) +
         '<p class="ac-status" id="acProfMsg" role="status"></p>' +
       '</div>' +
       profileSongsHtml(pr.songs || [], !!a.is_me, a.name) +
       '<div class="ac-feed-head acp-head"><span>Posts<i class="acp-count">' + posts.length + '</i></span></div>' +
       '<div id="acProfPosts" class="ac-list">' + (posts.length ? posts.map(postHtml).join('') : '<div class="acp-empty">' + ACP_POST + '<span>' + (a.is_me ? 'You have not posted yet. Share something in Community.' : 'No posts yet.') + '</span></div>') + '</div>';
     sheet.querySelector('#acProfClose').addEventListener('click', () => { sheet.hidden = true; });
     const fb = sheet.querySelector('[data-prof-follow]');
     if (fb) fb.addEventListener('click', async () => {
       try { await rpc('dee_toggle_follow', { p_artist_id: artistId, p_follow: fb.dataset.profFollow === '1' }); openProfile(artistId); }
       catch (e) { status('acProfMsg', errText(e), true); }
     });
     const cb = sheet.querySelector('[data-prof-connect]');
     if (cb) cb.addEventListener('click', async () => {
       try { await rpc('dee_request_connection', { p_artist_id: artistId }); openProfile(artistId); }
       catch (e) { status('acProfMsg', errText(e), true); }
     });
     profileBind(sheet);
     const addClip = sheet.querySelector('[data-add-clip]');
     if (addClip) addClip.addEventListener('click', () => {
       sheet.hidden = true;
       const tab = document.querySelector('[data-tab="community"]');
       if (tab) tab.click();
       let tries = 0;
       const wait = setInterval(() => {
         const o = $('acOpen');
         if (o || ++tries > 40) {
           clearInterval(wait);
           if (o && $('acForm') && $('acForm').hidden) o.click();
           const m = $('acPostMsg');
           if (m) { m.textContent = 'Tap Clip, then choose your 60-second song.'; }
         }
       }, 100);
     });
     const eb = sheet.querySelector('[data-edit-links]');
     const lf = sheet.querySelector('#acLinksForm');
     if (eb && lf) {
       eb.addEventListener('click', () => { lf.hidden = !lf.hidden; });
       const L = a.links || {};
       lf.elements.spotify.value = L.spotify || '';
       lf.elements.apple.value = L.apple_music || '';
       lf.elements.youtube.value = L.youtube || '';
       lf.addEventListener('submit', async (ev) => {
         ev.preventDefault();
         const msg = $('acLinksMsg');
         try {
           await rpc('dee_set_my_links', { p_spotify: lf.elements.spotify.value, p_apple: lf.elements.apple.value, p_youtube: lf.elements.youtube.value });
           openProfile(artistId);
         } catch (e) { if (msg) { msg.textContent = errText(e); msg.classList.add('bad'); } }
       });
     }
   } catch (e) {
     sheet.innerHTML = top + '<p class="ac-status bad" style="padding:16px">' + esc(errText(e)) + '</p>';
     sheet.querySelector('#acProfClose').addEventListener('click', () => { sheet.hidden = true; });
   }
 }


 // ---------- Live feed: new posts wait in a pill at the top, then slide in above the posts ----------
 let feedSeen = new Set();
 let feedNewQueue = [];
 const feedRows = (posts) => posts.map((p) => '<div class="ac-row-wrap" data-pid="' + esc(p.id) + '" style="display:contents">' + postHtml(p) + '</div>').join('');
 function bindFeedRows(scope) {
   scope.querySelectorAll('[data-ac-act]').forEach((b) => b.addEventListener('click', () => postAction(b)));
   scope.querySelectorAll('[data-song-play]').forEach((b) => b.addEventListener('click', () => playFeedSong(b)));
   scope.querySelectorAll('[data-clip-play]').forEach((b) => b.addEventListener('click', () => playFeedSong(b)));
   scope.querySelectorAll('[data-profile]').forEach((b) => b.addEventListener('click', () => openProfile(b.dataset.profile)));
 }
 function showNewPill(n) {
   const list = $('acFeed');
   let pill = document.getElementById('acNewPill');
   if (!n) { if (pill) pill.remove(); return; }
   if (!list) return;
   if (!pill) {
     pill = document.createElement('button');
     pill.type = 'button';
     pill.id = 'acNewPill';
     pill.className = 'ac-newpill';
     pill.addEventListener('click', applyNewPosts);
     list.parentNode.insertBefore(pill, list);
   }
   pill.textContent = '↑ ' + n + (n === 1 ? ' new post' : ' new posts');
 }
 function applyNewPosts() {
   const list = $('acFeed');
   if (!list || !feedNewQueue.length) return;
   list.querySelectorAll('.ac-empty').forEach((e) => e.remove());
   const holder = document.createElement('div');
   holder.innerHTML = feedRows(feedNewQueue);
   const anchor = list.querySelector('.ac-row-wrap');
   [...holder.children].forEach((el) => {
     if (anchor) list.insertBefore(el, anchor); else list.appendChild(el);
     bindFeedRows(el);
   });
   feedNewQueue.forEach((p) => feedSeen.add(p.id));
   feedNewQueue = [];
   showNewPill(0);
   list.scrollIntoView({ behavior: 'smooth', block: 'start' });
 }
 async function checkNewPosts() {
   const list = $('acFeed');
   if (!list || !list.offsetParent || !feedSeen.size) return 0;
   try {
     const posts = (await rpc('dee_community_feed', { p_kind: 'post', p_limit: 30 })) || [];
     const fresh = posts.filter((p) => !feedSeen.has(p.id) && !feedNewQueue.some((q) => q.id === p.id));
     if (fresh.length) { feedNewQueue = fresh.concat(feedNewQueue); showNewPill(feedNewQueue.length); }
     return fresh.length;
   } catch (_) { return 0; }
 }
 setInterval(() => { if (window.__deeCommunityLive && document.visibilityState === 'visible') checkNewPosts(); }, 30000);

 // Refresh button above the feed: tap it to load new posts. The site does not reload.
 function ensureRefreshBar() {
   const list = $('acFeed');
   if (!list || document.getElementById('acRefresh')) return;
   const bar = document.createElement('div');
   bar.className = 'ac-refreshbar';
   bar.innerHTML = '<button type="button" class="ac-btn ac-refresh" id="acRefresh">Refresh</button><span class="ac-muted" id="acRefreshMsg" role="status"></span>';
   list.parentNode.insertBefore(bar, list);
   $('acRefresh').addEventListener('click', manualRefresh);
 }
 async function manualRefresh() {
   const btn = $('acRefresh'), msg = $('acRefreshMsg');
   if (btn) btn.disabled = true;
   if (msg) msg.textContent = 'Checking…';
   try {
     if (!feedSeen.size) { await loadFeed(); if (msg) msg.textContent = ''; return; }
     const n = await checkNewPosts();
     if (n) { applyNewPosts(); if (msg) msg.textContent = ''; }
     else if (msg) { msg.textContent = 'You are up to date'; setTimeout(() => { msg.textContent = ''; }, 1600); }
   } finally {
     if (btn) btn.disabled = false;
   }
 }

 async function loadFeed() {
   const list = $('acFeed');
   if (!list) return;
   ensureRefreshBar();
   let latest = null, upcomingList = [];
   try { upcomingList = (await rpc('dee_community_upcoming', { p_limit: 3 })) || []; } catch (_) { upcomingList = []; }
   try { const rel = await rpc('dee_community_releases', { p_limit: 1 }); latest = (rel && rel[0]) || null; } catch (_) { latest = null; }
   const top = upcomingList.map(upcomingBannerHtml).join('') + (latest ? releaseBannerHtml(latest) : '');
   const official = top;
   const bindOfficial = () => list.querySelectorAll('[data-official-go]').forEach((b) => b.addEventListener('click', () => {
     if (window.DeePortalCtx && window.DeePortalCtx.go) window.DeePortalCtx.go(b.dataset.officialGo);
   }));
   try {
     const posts = await rpc('dee_community_feed', { p_kind: 'post', p_limit: 30 });
     const real = posts || [];
     feedSeen = new Set(real.map((p) => p.id));
     feedNewQueue = [];
     showNewPill(0);
     list.innerHTML = (real.length
       ? feedRows(real)
       : '<div class="ac-empty"><b>No artist posts yet</b><span class="ac-muted">Tap Share an update to post your first one.</span></div>') + official;
     list.querySelectorAll('[data-ac-act]').forEach((b) => b.addEventListener('click', () => postAction(b)));
     list.querySelectorAll('[data-song-play]').forEach((b) => b.addEventListener('click', () => playFeedSong(b)));
     list.querySelectorAll('[data-clip-play]').forEach((b) => b.addEventListener('click', () => playFeedSong(b)));
     list.querySelectorAll('[data-profile]').forEach((b) => b.addEventListener('click', () => openProfile(b.dataset.profile)));
     bindOfficial();
   } catch (e) {
     list.innerHTML = official + '<div class="ac-card"><p class="ac-status bad">' + esc(errText(e)) + '</p></div>';
     bindOfficial();
   }
 }

 function postHtml(p) {
   POSTS.set(String(p.id), p);
   const rp = parseRepost(p.body);
   if (rp) p = Object.assign({}, p, { body: rp.body });
   const mine = p.is_mine;
   const short = String(p.body || '').length <= 140;
   const hasPhoto = !!p.image_path;
   const hasSong = !!p.song_id;
   const hasClip = !!p.clip_path;
   const idleSong = p.song_full ? 'Play full song' : 'Play 60-second preview';
   const songCard = '<div class="ig-song" style="--h:' + hue(p.song_title || p.author_name) + '">' +
     '<button type="button" class="ig-play" data-official-post="' + esc(p.official_key ? p.id : '') + '" data-song-play="' + esc(p.song_id) + '" data-title="' + esc(p.song_title || 'New song') + '" data-artist="' + esc(p.author_name || '') + '" data-idle="' + esc(idleSong) + '" aria-label="' + esc(idleSong) + ' of ' + esc(p.song_title || 'this song') + '"><span class="ig-play-ico" aria-hidden="true">▶</span></button>' +
     '<div class="ig-song-meta"><b>' + esc(p.song_title || 'New song') + '</b><span>' + esc(p.display_song_artist || p.author_name) + (p.song_genre ? ' · ' + esc(p.song_genre) : '') + '</span>' +
     '<span class="ig-play-t">' + idleSong + '</span></div></div>';
   const clipCard = '<div class="ig-song" style="--h:' + hue(p.author_name) + '">' +
     '<button type="button" class="ig-play" data-official-post="' + esc(p.official_key ? p.id : '') + '" data-clip-play="' + esc(p.id) + '" data-idle="Play 60-second clip" aria-label="Play 60-second clip"><span class="ig-play-ico" aria-hidden="true">▶</span></button>' +
     '<div class="ig-song-meta"><b>' + esc(p.song_title || '60-second clip') + '</b><span>' + esc(p.display_song_artist || p.author_name) + '</span><span class="ig-play-t">Play 60-second clip</span></div></div>';
   const base = String(window.DEE_SUPABASE_URL || '').replace(/\/$/, '');
   const off = p.official_key ? OFFICIAL.find((o) => o.art === p.official_key) : null;
   const audioCard = hasClip ? clipCard : hasSong ? songCard : '';
   const media = off ? '<div class="ig-media">' + ART[off.art] + '</div>' + (audioCard ? '<div class="ig-audio-under">' + audioCard + '</div>' : '') : hasPhoto
     ? '<div class="ig-media ig-photo"><img src="' + esc(base + '/storage/v1/object/public/dee-post-images/' + p.image_path) + '" alt="Picture from ' + esc(p.author_name) + '" loading="lazy"></div>' + (audioCard ? '<div class="ig-audio-under">' + audioCard + '</div>' : '')
     : audioCard || (short ? '<div class="ig-textmedia"><p>' + esc(p.body) + '</p></div>' : '');
   const showCap = p.body && (hasPhoto || hasSong || !short);
   const cap = showCap ? '<p class="ig-cap"><b>' + esc(p.author_name) + '</b> ' + esc(p.body) + '</p>' : '';
   const on = !!p.i_supported;
   const ctaHtml = off ? (off.action[1] === 'rules'
     ? '<a class="ig-cta" href="artist-rules.html">' + esc(off.action[0]) + '</a>'
     : '<button type="button" class="ig-cta" data-official-go="' + esc(off.action[1]) + '">' + esc(off.action[0]) + '</button>') : '';
   const secondary = off ? ctaHtml : mine
     ? '<button class="ig-link" data-ac-act="toggle-comments" data-id="' + esc(p.id) + '" data-open="' + (p.comments_open ? '1' : '0') + '">' + (p.comments_open ? 'Turn off comments' : 'Turn on comments') + '</button>' +
       '<button class="ig-link" data-ac-act="delete" data-id="' + esc(p.id) + '">Delete</button>'
     : '<button class="ig-link" data-ac-act="flag" data-id="' + esc(p.id) + '">Report</button>' +
       '<button class="ig-link" data-ac-act="block" data-id="' + esc(p.author_artist_id) + '">Block artist</button>';
   const nameInner = esc(p.author_name) + (featureOn('pass_badges') ? badge(p.pass_plan) : '') + (p.official_key ? ' <span class="ig-official">Official</span>' : '');
   const isOfficialPost = !!p.official_key || p.author_name === 'DEE RECORDS';
  const nameHtml = p.author_artist_id ? '<button type="button" class="ac-name ac-name-link" data-profile="' + esc(p.author_artist_id) + '">' + nameInner + '</button>' : isOfficialPost ? '<button type="button" class="ac-name ac-name-link" data-official-profile="1">' + nameInner + '</button>' : '<span class="ac-name">' + nameInner + '</span>';
   const linkHtml = p.stream_url ? '<a class="ig-cta" href="' + esc(p.stream_url) + '" target="_blank" rel="noopener">Listen on the stream platform</a>' : '';
   return '<article class="ac-card ig-card" data-post="' + esc(p.id) + '">' +
     '<header class="ig-head">' + '<span class="ig-ring">' + avatarSlot(p.author_name, p.official_key ? 'official' : (p.author_artist_id || '')) + '</span>' +
     '<div class="ig-who">' + nameHtml +
     '<span class="ac-muted">' + esc(when(p.created_at)) + (p.author_country ? ' · ' + esc(p.author_country) : '') + (p.visibility === 'close' ? ' · Close connections' : '') + '</span></div></header>' +
     (rp ? '<div class="acb-rp">' + ICON_REPOST + '<span>Reposted from <b>' + esc(rp.name) + '</b></span></div>' : '') +
     media + cap +
     '<div class="ig-bar acb-bar">' +
       '<button class="ig-icon ig-like acb-pill' + (on ? ' on' : '') + '" data-ac-act="support" data-id="' + esc(p.id) + '" data-on="' + (on ? '0' : '1') + '" aria-pressed="' + (on ? 'true' : 'false') + '" aria-label="' + (on ? 'Unsupport' : 'Support') + ', ' + Number(p.support_count || 0) + '">' + (on ? ICON.heartOn : ICON.heart) + '<span>' + Number(p.support_count || 0) + '</span></button>' +
       '<button class="ig-icon acb-pill" data-ac-act="comments" data-id="' + esc(p.id) + '" aria-label="Comments, ' + Number(p.comment_count || 0) + '">' + ICON.comment + '<span data-ccount="' + esc(p.id) + '">' + Number(p.comment_count || 0) + '</span></button>' +
       '<span class="ig-spacer"></span>' +
       (!off && !mine && featureOn('posts') ? '<button class="ig-icon acb-round" data-ac-act="repost" data-id="' + esc(p.id) + '" aria-label="Repost">' + ICON_REPOST + '</button>' : '') +
       '<button class="ig-icon acb-round acb-wa" data-ac-act="wa" data-id="' + esc(p.id) + '" aria-label="Share to WhatsApp">' + ICON_WA + '</button>' +
     '</div>' +
     '<div class="ig-foot">' + linkHtml + '<div class="ac-plinks" data-plinks="' + esc(p.id) + '"></div>' + secondary + '</div>' +
     '<div class="ac-comments" id="acC-' + esc(p.id) + '" hidden></div>' +
   '</article>';
 }

 async function postAction(b) {
   const id = b.dataset.id; const act = b.dataset.acAct;
   try {
     if (act === 'support') {
       if (b.dataset.on === '1') { b.classList.add('pop'); burstHearts(b); }
       await rpc('dee_react_post', { p_post: id, p_on: b.dataset.on === '1' });
       return loadFeed();
     }
     if (act === 'repost') return repostPost(id, b);
     if (act === 'wa') return shareWhatsApp(id);
     if (act === 'comments') return toggleComments(id);
     if (act === 'toggle-comments') {
       await rpc('dee_set_post_comments_open', { p_post: id, p_open: b.dataset.open !== '1' });
       return loadFeed();
     }
     if (act === 'delete') {
       if (!window.confirm || !confirm('Delete this post? Other artists will no longer see it.')) return;
       await rpc('dee_delete_own_post', { p_post: id });
       return loadFeed();
     }
     if (act === 'flag') {
       const reason = window.prompt ? prompt('Why are you flagging this post? (optional)', '') : '';
       await rpc('dee_flag_post', { p_post: id, p_reason: reason || null });
       alert && alert('Thanks. The team will review it.');
       return loadFeed();
     }
     if (act === 'block') {
       if (!confirm('Block this artist? You will not see each other\'s posts, comments or messages.')) return;
       await rpc('dee_block_artist', { p_artist_id: id, p_block: true });
       return loadFeed();
     }
   } catch (e) { alert(errText(e)); }
   finally { if ($('acLf')) loadLooking(); }
 }

 async function toggleComments(postId) {
   const box = $('acC-' + postId);
   if (!box) return;
   if (!box.hidden && box.dataset.loaded) { box.hidden = true; return; }
   box.hidden = false;
   await drawComments(postId, box, true);
 }

 async function drawComments(postId, box, focus) {
   if (!box.dataset.loaded) box.innerHTML = '<p class="ac-muted">Loading comments…</p>';
   try {
     const comments = ((await rpc('dee_post_comments', { p_post: postId, p_limit: 50 })) || []).slice()
       .sort((x, y) => new Date(x.created_at) - new Date(y.created_at));
     const p = POSTS.get(String(postId)) || {};
     const closed = p.comments_open === false;
     const canComment = featureOn('comments') && !closed;
     // Likes (needs the comments update in Supabase; hidden until then)
     let likes = null;
     const ids = comments.map((c) => c.id).filter(Boolean);
     if (ids.length) {
       try { likes = {}; ((await rpc('dee_comment_likes_for', { p_kind: 'post', p_ids: ids })) || []).forEach((x) => { likes[x.id] = x; }); }
       catch (_) { likes = null; }
     }
     // Replies: a comment that starts with @Name sits under that person's comment
     const roots = [], kidsOf = {}, lastByName = {};
     comments.forEach((c, i) => {
       c._k = String(c.id || ('i' + i));
       const body = String(c.body || '');
       let parent = null;
       Object.keys(lastByName).sort((x, y) => y.length - x.length).some((n) => {
         if (body === '@' + n || body.indexOf('@' + n + ' ') === 0) { parent = lastByName[n]; return true; }
         return false;
       });
       if (parent) { const root = parent._root || parent; c._root = root; (kidsOf[root._k] = kidsOf[root._k] || []).push(c); }
       else roots.push(c);
       lastByName[String(c.author_name || '')] = c;
     });
     const isAuthor = (c) => p.author_artist_id && c.author_artist_id && String(c.author_artist_id) === String(p.author_artist_id);
     const badge = (p.song_id || p.clip_path) ? 'Artist' : 'Author';
     const HEART_S = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 21s-7-4.4-9.3-9A5.2 5.2 0 0 1 12 6.3 5.2 5.2 0 0 1 21.3 12c-2.3 4.6-9.3 9-9.3 9z"/></svg>';
     const HEART_SON = '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path fill="currentColor" d="M12 21s-7-4.4-9.3-9A5.2 5.2 0 0 1 12 6.3 5.2 5.2 0 0 1 21.3 12c-2.3 4.6-9.3 9-9.3 9z"/></svg>';
     const one = (c) => {
       const lk = likes && c.id ? (likes[c.id] || { total: 0, liked: false }) : null;
       const raw = String(c.body || '');
       const who = Object.keys(lastByName).sort((x, y) => y.length - x.length).find((n) => raw === '@' + n || raw.indexOf('@' + n + ' ') === 0);
       const body = who ? '<span class="acb-at">' + esc('@' + who) + '</span>' + esc(raw.slice(who.length + 1)) : esc(raw);
       return '<div class="acb-cm">' + avatarSlot(c.author_name, c.author_artist_id || '') +
         '<div class="acb-cm-w"><div class="acb-cm-b"><div class="acb-cm-h">' +
         (c.author_artist_id ? '<button type="button" class="ac-name ac-name-link" data-profile="' + esc(c.author_artist_id) + '">' + esc(c.author_name) + '</button>' : '<span class="ac-name">' + esc(c.author_name) + '</span>') +
         (isAuthor(c) ? '<span class="acb-badge">' + badge + '</span>' : '') +
         '<span class="ac-muted">' + esc(when(c.created_at)) + '</span></div><p>' + body + '</p></div>' +
         '<div class="acb-cm-a">' +
         (lk ? '<button type="button" class="acb-cact' + (lk.liked ? ' on' : '') + '" data-clike="' + esc(c.id) + '" aria-pressed="' + (lk.liked ? 'true' : 'false') + '" aria-label="Like comment, ' + Number(lk.total || 0) + ' likes">' + (lk.liked ? HEART_SON : HEART_S) + '<span>' + (Number(lk.total || 0) || '') + '</span></button>' : '') +
         (canComment ? '<button type="button" class="acb-cact" data-creply="' + esc(c.author_name) + '">Reply</button>' : '') +
         '</div></div></div>';
     };
     const list = roots.map((c) => '<div class="acb-ct">' + one(c) + ((kidsOf[c._k] || []).length ? '<div class="acb-creps">' + kidsOf[c._k].map(one).join('') + '</div>' : '') + '</div>').join('');
     box.innerHTML = '<div class="acb-cms">' + (list || '<p class="ac-muted">No comments yet. Start the conversation.</p>') + '</div>' +
       (canComment
         ? '<form class="acb-cin" data-cform="' + esc(postId) + '"><label class="acb-sr" for="acCi-' + esc(postId) + '">Write a comment</label>' +
           '<input id="acCi-' + esc(postId) + '" maxlength="500" placeholder="Write a comment" autocomplete="off" enterkeyhint="send">' +
           '<button type="submit" class="acb-send" aria-label="Send comment">' + ICON_SEND + '</button></form>' +
           '<p class="ac-status" id="acCm-' + esc(postId) + '" role="status"></p>'
         : (closed ? '<p class="ac-muted">Comments are turned off for this post.</p>' : ''));
     box.querySelectorAll('[data-creply]').forEach((el) => el.addEventListener('click', () => {
       const input = $('acCi-' + postId); if (!input) return;
       input.value = '@' + el.dataset.creply + ' ';
       input.focus();
       try { input.setSelectionRange(input.value.length, input.value.length); } catch (_) {}
     }));
     box.querySelectorAll('[data-clike]').forEach((el) => el.addEventListener('click', async () => {
       const id = el.dataset.clike, cur = likes[id] || { total: 0, liked: false };
       const want = !cur.liked;
       el.disabled = true;
       try {
         const r = await rpc('dee_comment_like', { p_kind: 'post', p_comment: id, p_like: want });
         likes[id] = { total: Number((r && r.total) || 0), liked: !!(r && r.liked) };
         el.classList.toggle('on', likes[id].liked);
         el.setAttribute('aria-pressed', likes[id].liked ? 'true' : 'false');
         el.innerHTML = (likes[id].liked ? HEART_SON : HEART_S) + '<span>' + (likes[id].total || '') + '</span>';
       } catch (err) { status('acCm-' + postId, errText(err), true); }
       el.disabled = false;
     }));
     const cnt = document.querySelector('[data-ccount="' + postId + '"]');
     if (cnt) cnt.textContent = String(comments.length);
     const form = box.querySelector('.acb-cin');
     if (form) {
       form.addEventListener('submit', async (e) => {
         e.preventDefault();
         const input = $('acCi-' + postId);
         const text = input.value.trim();
         if (!text) return;
         const btn = form.querySelector('.acb-send');
         btn.disabled = true; input.disabled = true;
         try {
           await rpc('dee_comment_post', { p_post: postId, p_body: text });
           input.value = '';
           await drawComments(postId, box, true);
           const last = box.querySelector('.acb-cms .acb-cm:last-child');
           if (last) last.scrollIntoView({ block: 'nearest' });
         } catch (err) { status('acCm-' + postId, errText(err), true); btn.disabled = false; input.disabled = false; }
       });
       if (focus) { const input = $('acCi-' + postId); if (input && window.innerWidth > 700) input.focus(); }
     }
     box.querySelectorAll('[data-profile]').forEach((el) => el.addEventListener('click', () => openProfile(el.dataset.profile)));
     box.dataset.loaded = '1';
   } catch (e) { box.innerHTML = '<p class="ac-status bad">' + esc(errText(e)) + '</p>'; }
 }

 // ---------- Repost and WhatsApp share ----------
 const POSTS = new Map();
 const REPOST_RE = /^Reposted from (.{1,80}?):\n/;
 const parseRepost = (body) => { const m = REPOST_RE.exec(String(body || '')); return m ? { name: m[1], body: String(body).slice(m[0].length) } : null; };
 const BRAND = /riseroom/i.test(location.hostname) ? 'Riseroom' : 'DEE RECORDS';
 const ICON_REPOST = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/></svg>';
 const ICON_WA = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20l1.3-4A8 8 0 1 1 8 18.7z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-1 .8a4 4 0 0 1-1.8-1.8l.8-1-1-2z"/></svg>';
 const ICON_SEND = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12l16-8-6 16-2-6z"/></svg>';
 const ICON_PLAY = '<svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4l13 8-13 8z" fill="currentColor"/></svg>';

 function toast(text) {
   const old = document.querySelector('.acb-toast'); if (old) old.remove();
   const t = document.createElement('div');
   t.className = 'acb-toast'; t.setAttribute('role', 'status'); t.textContent = text;
   document.body.appendChild(t);
   setTimeout(() => t.remove(), 2200);
 }

 async function repostPost(id, b) {
   const p = POSTS.get(String(id));
   if (!p) return;
   const rp = parseRepost(p.body);
   const name = rp ? rp.name : (p.author_name || 'an artist');
   const text = rp ? rp.body : String(p.body || '');
   if (!window.confirm || !confirm('Repost this to everyone on ' + BRAND + '?')) return;
   const me = window.DeePortalCtx && window.DeePortalCtx.account;
   const body = ('Reposted from ' + name + ':\n' + text).slice(0, 1000);
   const base = { p_kind: 'post', p_body: body, p_visibility: 'public', p_image_path: null, p_country: (me && me.country) || null };
   b.disabled = true;
   try {
     try {
       const full = Object.assign({}, base, { p_image_path: p.image_path || null });
       if (p.song_id) full.p_song_id = p.song_id;
       await rpc('dee_create_post', full);
     } catch (e1) {
       if (!p.image_path && !p.song_id) throw e1;
       const extra = p.song_title ? '\n' + p.song_title + ' by ' + (p.display_song_artist || p.author_name || '') : '';
       await rpc('dee_create_post', Object.assign({}, base, { p_body: (body + extra).slice(0, 1000) }));
     }
     b.classList.add('on');
     toast('Reposted');
     loadFeed();
   } finally { b.disabled = false; }
 }

 function shareWhatsApp(id) {
   const p = POSTS.get(String(id)) || {};
   const rp = parseRepost(p.body);
   const body = (rp ? rp.body : String(p.body || '')).trim();
   let text = (p.author_name || BRAND) + ' on ' + BRAND + ':';
   if (body) text += '\n"' + (body.length > 220 ? body.slice(0, 217) + '...' : body) + '"';
   if (p.song_title) text += '\nSong: ' + p.song_title + (p.display_song_artist ? ' by ' + p.display_song_artist : '');
   text += '\n\nJoin ' + BRAND + ' and listen: ' + location.origin + '/';
   const a = document.createElement('a');
   a.href = 'https://wa.me/?text=' + encodeURIComponent(text);
   a.target = '_blank'; a.rel = 'noopener';
   document.body.appendChild(a); a.click(); a.remove();
 }

 // ---------- Spotlight and trending (top of the feed) ----------
 let spotCache = null;
 function openRelease(id) {
   if (!id) return;
   window.__deeReturn = { tab: 'community', id: String(id) };
   if (window.DeeListenEarn && window.DeeListenEarn.openSong) window.DeeListenEarn.openSong(String(id));
 }
 async function loadSpotlight() {
   const spot = $('acSpot'), tr = $('acTrend');
   if (!spot || !tr || !featureOn('releases_feed')) return;
   try {
     let rows;
     if (spotCache && Date.now() - spotCache.at < 120000) rows = spotCache.rows;
     else {
       rows = ((await rpc('dee_community_releases', { p_limit: 12 })) || []).filter((r) => r && r.song_id);
       const likes = await Promise.all(rows.map((r) => rpc('dee_song_like_stats', { p_song: String(r.song_id) }).then((st) => Number((st && st.total) || 0)).catch(() => 0)));
       rows.forEach((r, i) => { r._likes = likes[i]; });
       rows = rows.slice().sort((x, y) => y._likes - x._likes);
       spotCache = { at: Date.now(), rows };
     }
     if (!rows.length || $('acSpot') !== spot) return;
     const s0 = rows[0];
     const likeTxt = s0._likes ? ' · ' + s0._likes + (s0._likes === 1 ? ' like' : ' likes') : '';
     spot.innerHTML = '<section class="acb-spot" aria-label="Spotlight release">' +
       '<button type="button" class="acb-vinyl" data-acb-open="' + esc(s0.song_id) + '" aria-label="Open ' + esc(s0.song_title) + '"><img data-rart="' + esc(s0.song_id) + '" src="assets/rr-player-art-512.png" alt=""></button>' +
       '<div class="acb-spot-txt"><span class="acb-kick">' + ICON.heartOn + 'Most loved right now</span>' +
       '<b class="acb-spot-t">' + esc(s0.song_title) + '</b>' +
       '<span class="acb-spot-a">' + esc(s0.artist_name || (BRAND + ' artist')) + likeTxt + '</span>' +
       '<div class="acb-spot-act"><button type="button" class="acb-btn dark" data-acb-play="' + esc(s0.song_id) + '">' + ICON_PLAY + 'Play</button>' +
       '<button type="button" class="acb-btn line" data-acb-open="' + esc(s0.song_id) + '">Open release</button></div>' +
       '<span class="ac-status acb-spot-msg" data-ac-play-msg="' + esc(s0.song_id) + '" role="status"></span></div></section>';
     const list = rows.slice(0, 8);
     tr.innerHTML = list.length > 1 ? '<div class="acb-sec"><b>Trending now</b><button type="button" class="acb-link" data-acb-all>See all</button></div>' +
       '<div class="acb-trend">' + list.map((r, i) => '<button type="button" class="acb-tile" data-acb-open="' + esc(r.song_id) + '" aria-label="Number ' + (i + 1) + ', ' + esc(r.song_title) + ' by ' + esc(r.artist_name || '') + '">' +
         '<span class="acb-art"><img data-rart="' + esc(r.song_id) + '" src="assets/rr-player-art-512.png" alt=""><span class="acb-rank" aria-hidden="true">' + (i + 1) + '</span></span>' +
         '<b>' + esc(r.song_title) + '</b><small>' + esc(r.artist_name || '') + '</small></button>').join('') + '</div>' : '';
     [spot, tr].forEach((el) => {
       el.querySelectorAll('[data-acb-open]').forEach((x) => x.addEventListener('click', () => openRelease(x.dataset.acbOpen)));
       el.querySelectorAll('[data-acb-play]').forEach((x) => x.addEventListener('click', () => playPreview(x.dataset.acbPlay)));
     });
     const all = tr.querySelector('[data-acb-all]');
     if (all) all.addEventListener('click', () => { tab = 'releases'; paint(); });
     loadReleaseArt(list.map((r) => r.song_id));
   } catch (_) { /* the spotlight is optional */ }
 }

 // ---------- 30-second preview player ----------
 // Counted listens are decided by the server (dee_record_listen). The browser only plays and reports 60 seconds.
 let current = null;
 async function playPreview(songId) {
   const msg = (t, bad) => { const el = document.querySelector(`[data-ac-play-msg="${songId}"]`); if (el) { el.textContent = t; el.classList.toggle('bad', !!bad); } };
   const audio = unlockedAudio();
   try {
     if (current) { current.audio.pause(); current.done(); current = null; }
     msg('Loading…');
     const { data: sess } = await db().auth.getSession();
     const token = sess && sess.session && sess.session.access_token;
     if (!token) { msg('Sign in again to listen.', true); return; }
     const res = await fetch(`${window.DEE_SUPABASE_URL}/functions/v1/song-preview?song=${encodeURIComponent(songId)}`, {
       headers: { Authorization: 'Bearer ' + token, apikey: window.DEE_SUPABASE_ANON_KEY }
     });
     const out = await res.json().catch(() => ({}));
     if (!res.ok) { msg(out.error || 'Could not play this preview.', true); return; }
     audio.src = out.url;
     audio.preload = 'auto';
     try { audio._deeMeta = { title: (btn && btn.dataset && btn.dataset.title) || 'Riseroom', artist: (btn && btn.dataset && btn.dataset.artist) || 'Riseroom artist', album: 'Riseroom · Community' }; } catch (_) {}
     let counted = false;
     const finish = () => { audio.pause(); audio.src = ''; if (current && current.audio === audio) current = null; };
     const onTime = async () => {
       if (!counted && audio.currentTime >= 60) {
         counted = true;
         try {
           const { data: r } = await db().rpc('dee_record_listen', { p_song_id: songId });
           msg(r && r.counted ? 'Counted. Playing the 60-second preview…' : 'Playing the 60-second preview…');
         } catch (_) { msg('Playing the 60-second preview…'); }
       }
       if (audio.currentTime >= 60) { msg('Preview ended.'); finish(); }
     };
     audio.addEventListener('timeupdate', onTime);
     audio.addEventListener('ended', () => { if (!counted) { counted = true; } finish(); msg('Preview finished.'); });
     audio.addEventListener('error', () => { msg('Could not play this preview.', true); finish(); });
     current = { audio, done: finish };
     await audio.play();
     msg('Playing…');
   } catch (e) { msg('Could not play this preview.', true); }
 }

 // ---------- RELEASES ----------
 async function paintReleases(body) {
   if (!featureOn('releases_feed')) { body.innerHTML = '<div class="ac-card"><p class="ac-muted">The releases feed is paused right now.</p></div>'; return; }
   body.innerHTML = `<div id="acRel" style="display:grid;gap:12px"><p class="ac-muted">Loading releases…</p></div>`;
   try {
     const rows = await rpc('dee_community_releases', { p_limit: 30 });
     const relHtml = (rows && rows.length)
       ? rows.map((r) => `<article class="ac-card acb-rel" data-open-card="${esc(r.song_id)}">
           <div class="acb-rel-top"><img class="acb-rel-art" data-rart="${esc(r.song_id)}" src="assets/rr-player-art-512.png" alt="${esc(r.song_title)} artwork">
           <div class="acb-rel-meta"><b>${esc(r.song_title)}</b>
           <span>${esc(r.artist_name || (BRAND + ' artist'))}${r.genre ? ' · ' + esc(r.genre) : ''}${r.is_mine ? ' · Your release' : ''}</span></div>
           <button type="button" class="acb-chev" data-open-release="1" aria-label="Open release: ${esc(r.song_title)}">›</button></div>
           <div class="ac-cprev acb-cprev" data-cprev="${esc(r.song_id)}"></div>
           <div class="acb-rel-act"><button type="button" class="acb-btn gold" data-ac-play="${esc(r.song_id)}" aria-label="Play a preview of ${esc(r.song_title)}">${ICON_PLAY}Play preview</button><button type="button" class="acb-btn soft acb-like" data-ac-like="${esc(r.song_id)}" data-liked="0" aria-label="Like ${esc(r.song_title)}">${ICON.heart}<span>0</span></button>${r.stream_url ? `<a class="acb-btn ghost" href="${esc(r.stream_url)}" target="_blank" rel="noopener">Full track</a>` : ''}</div>
           <span class="ac-status" data-ac-play-msg="${esc(r.song_id)}" role="status"></span>
         </article>`).join('')
       : '<div class="ac-card"><p class="ac-muted">No releases shared yet.</p></div>';
     $('acRel').innerHTML = relHtml;
     $('acRel').querySelectorAll('[data-ac-play]').forEach((b) => b.addEventListener('click', () => playPreview(b.dataset.acPlay)));
     $('acRel').addEventListener('click', (e) => {
       const card = e.target.closest('[data-open-card]');
       if (!card) return;
       const ctl = e.target.closest('button,a');
       if (ctl && !ctl.hasAttribute('data-open-release')) return;
       openRelease(card.dataset.openCard);
     });
     $('acRel').querySelectorAll('[data-ac-like]').forEach((b) => b.addEventListener('click', () => toggleReleaseLike(b)));
     loadReleaseLikes();
     loadReleaseArt(rows.map((r) => r.song_id).filter(Boolean));
     loadCommentPreviews(rows.map((r) => r.song_id).filter(Boolean));
   } catch (e) { $('acRel').innerHTML = `<div class="ac-card"><p class="ac-status bad">${esc(errText(e))}</p></div>`; }
 }

 // Like button per release, same like data as the release page and the home strip.
 function paintReleaseLike(btn, st) {
   if (!btn || !st) return;
   btn.dataset.liked = st.liked ? '1' : '0';
   btn.innerHTML = (st.liked ? ICON.heartOn : ICON.heart) + '<span>' + Number(st.total || 0) + '</span>';
   btn.classList.toggle('on', !!st.liked);
 }

 async function loadReleaseLikes() {
   const btns = Array.from(document.querySelectorAll('#acRel [data-ac-like]'));
   await Promise.all(btns.map(async (b) => {
     try { const st = await rpc('dee_song_like_stats', { p_song: String(b.dataset.acLike) }); paintReleaseLike(b, st); }
     catch (_) { /* keep 0 */ }
   }));
 }

 // Latest comment under each release card, with the total count.
 async function loadCommentPreviews(ids) {
   if (!ids.length) return;
   try {
     const rows = await rpc('dee_song_comments_preview', { p_songs: ids.map(String) });
     (rows || []).forEach((r) => {
       const el = document.querySelector('#acRel [data-cprev="' + r.song_id + '"]');
       if (!el) return;
       const n = Number(r.total || 0);
       el.innerHTML = '“' + esc(String(r.body).slice(0, 90)) + (String(r.body).length > 90 ? '…' : '') + '” · ' + esc(r.display_name) + ' · ' + n + (n === 1 ? ' comment' : ' comments');
     });
   } catch (_) { /* previews are optional */ }
 }

 // Real artwork for each release; songs without art keep the DEE default.
 async function loadReleaseArt(ids) {
   if (!ids.length) return;
   try {
     const { data: sess } = await db().auth.getSession();
     const token = sess && sess.session && sess.session.access_token;
     if (!token) return;
     const res = await fetch(`${window.DEE_SUPABASE_URL}/functions/v1/song-preview?arts=${ids.map(encodeURIComponent).join(',')}`, { headers: { Authorization: 'Bearer ' + token, apikey: window.DEE_SUPABASE_ANON_KEY } });
     if (!res.ok) return;
     const out = await res.json().catch(() => ({}));
     const map = (out && out.arts) || {};
     Object.keys(map).forEach((id) => {
       if (!map[id]) return;
       document.querySelectorAll('#apCommunity [data-rart]').forEach((img) => { if (img.dataset.rart === id) { img.onerror = () => { img.onerror = null; img.src = 'assets/rr-player-art-512.png'; }; img.src = map[id]; } });
     });
   } catch (_) { /* keep the default cover */ }
 }

 async function toggleReleaseLike(b) {
   const want = b.dataset.liked !== '1';
   b.disabled = true;
   try {
     const st = await rpc('dee_song_toggle_like', { p_song: String(b.dataset.acLike), p_like: want });
     paintReleaseLike(b, st);
   } catch (_) { b.title = 'Sign in to like songs'; }
   b.disabled = false;
 }

 async function loadSongStats() {
   try {
     const songs = await rpc('dee_artist_song_stats');
     const stats = $('acStats');
     if (stats) stats.innerHTML = (songs && songs.length)
       ? songs.map((x) => `<div class="ac-row" style="justify-content:space-between;border-bottom:1px solid rgba(255,255,255,.07);padding-bottom:6px"><span><span class="ac-name">${esc(x.song_title)}</span><div class="ac-muted">${x.listens_7d} listens this week · ${x.unique_listeners} listeners</div></span><strong>${money(x.earned_kobo)}</strong></div>`).join('')
       : '<p class="ac-muted">No songs yet.</p>';
     const listeners = await rpc('dee_artist_recent_listens', { p_limit: 15 });
     const box = $('acListeners');
     if (box) box.innerHTML = (listeners && listeners.length)
       ? listeners.map((l) => `<div class="ac-row" style="justify-content:space-between"><span>${esc(l.listener_name)}<div class="ac-muted">${esc(l.song_title)}</div></span><span class="ac-muted">${esc(when(l.listened_at))}</span></div>`).join('')
       : '<p class="ac-muted">No listens yet.</p>';
   } catch (e) {
     const stats = $('acStats'); if (stats) stats.innerHTML = `<p class="ac-status bad">${esc(errText(e))}</p>`;
   }
 }

 // ---------- CONNECT ----------
 async function paintConnect(body) {
   if (!featureOn('connect')) { body.innerHTML = '<div class="ac-card"><p class="ac-muted">Connect is paused right now.</p></div>'; return; }
   body.innerHTML = `
     <div class="ac-card"><div class="ac-name">Looking for</div><p class="ac-muted" style="margin:4px 0 8px">Tell artists what you need: a producer, a feature, a videographer.</p>
       <textarea id="acLfIn" rows="2" maxlength="1000" placeholder="For example: looking for a Lagos-based producer for an afrobeats EP"></textarea>
       <div class="ac-row" style="justify-content:space-between;margin-top:8px"><span class="ac-muted" id="acLfCount">0 / 1000</span><button class="ac-btn primary" id="acLfPost">Post request</button></div>
       <p class="ac-status" id="acLfMsg" role="status"></p>
       <div id="acLf" style="display:grid;gap:12px;margin-top:10px"><p class="ac-muted">Loading…</p></div>
     </div>
     <div class="ac-card"><div class="ac-name">Your connections</div><div id="acConns" style="display:grid;gap:8px;margin-top:8px"><p class="ac-muted">Loading…</p></div></div>
     <div class="ac-card"><div class="ac-name">Find artists</div>
       <div class="ac-row" style="margin:8px 0"><input id="acSearch" placeholder="Search by artist name" style="flex:1;min-width:160px"><button class="ac-btn" id="acSearchGo">Search</button></div>
       <div id="acDir" style="display:grid;gap:8px"></div>
     </div>
     <div class="ac-card"><div class="ac-name">Suggested for you</div><div id="acSug" style="display:grid;gap:8px;margin-top:8px"><p class="ac-muted">Loading…</p></div></div>`;
   const lfIn = $('acLfIn');
   lfIn.addEventListener('input', () => { $('acLfCount').textContent = `${lfIn.value.length} / 1000`; });
   $('acLfPost').addEventListener('click', async () => {
     const text = lfIn.value.trim();
     if (!text) { status('acLfMsg', 'Write what you are looking for first.', true); return; }
     try {
       $('acLfPost').disabled = true;
       await rpc('dee_create_post', { p_kind: 'looking_for', p_body: text, p_visibility: 'public' });
       lfIn.value = ''; $('acLfCount').textContent = '0 / 1000';
       status('acLfMsg', 'Posted.');
       loadLooking();
     } catch (e) { status('acLfMsg', errText(e), true); }
     finally { $('acLfPost').disabled = false; }
   });
   $('acSearchGo').addEventListener('click', () => loadDirectory($('acSearch').value.trim()));
   $('acSearch').addEventListener('keydown', (e) => { if (e.key === 'Enter') loadDirectory($('acSearch').value.trim()); });
   loadLooking(); loadConnections(); loadDirectory(''); loadSuggestions();
 }

 async function loadLooking() {
   const box = $('acLf'); if (!box) return;
   try {
     const rows = await rpc('dee_community_feed', { p_kind: 'looking_for', p_limit: 20 });
     box.innerHTML = (rows && rows.length) ? rows.map(postHtml).join('') : '<p class="ac-muted">No requests yet.</p>';
     box.querySelectorAll('[data-ac-act]').forEach((b) => b.addEventListener('click', () => postAction(b)));
   } catch (e) { box.innerHTML = `<p class="ac-status bad">${esc(errText(e))}</p>`; }
 }

 function artistRow(a, actionsHtml) {
   return `<div class="ac-row" style="justify-content:space-between;border-top:1px solid rgba(255,255,255,.07);padding-top:8px">
     <div><span class="ac-name">${esc(a.display_name)}</span>${featureOn('pass_badges') ? badge(a.pass_plan) : ''}<div class="ac-muted">${esc(a.genre || '')}${a.followers != null ? ' · ' + a.followers + ' followers' : ''}</div></div>
     <div class="ac-row">${actionsHtml}</div></div>`;
 }

 function connectButton(a) {
   const id = esc(a.artist_id);
   const follow = featureOn('follows') ? `<button class="ac-btn" data-ac-follow="${id}" data-on="${a.following ? '0' : '1'}">${a.following ? 'Following' : 'Follow'}</button>` : '';
   const conn = a.connection === 'connected' ? `<span class="ac-muted">Connected</span>${featureOn('messenger') ? `<button class="ac-btn primary" data-ac-msg="${id}">Message</button>` : ''}`
     : a.connection === 'requested' ? '<span class="ac-muted">Request sent</span>'
     : a.connection === 'incoming' ? '<span class="ac-muted">Wants to connect</span>'
     : `<button class="ac-btn primary" data-ac-connect="${id}">Connect</button>`;
   return follow + conn + `<button class="ac-btn" data-ac-block="${id}">Block</button>`;
 }

 function wireConnect(scope) {
   scope.querySelectorAll('[data-ac-connect]').forEach((b) => b.addEventListener('click', async () => {
     try { await rpc('dee_request_connection', { p_artist_id: b.dataset.acConnect }); refreshConnect(); }
     catch (e) { alert(errText(e)); }
   }));
   scope.querySelectorAll('[data-ac-msg]').forEach((b) => b.addEventListener('click', async () => {
     try {
       const r = await rpc('dee_open_thread', { p_artist_id: b.dataset.acMsg });
       tab = 'messages'; paint();
       setTimeout(() => openThread(r.thread_id), 250);
     } catch (e) { alert(errText(e)); }
   }));
   scope.querySelectorAll('[data-ac-follow]').forEach((b) => b.addEventListener('click', async () => {
     try { await rpc('dee_toggle_follow', { p_artist_id: b.dataset.acFollow, p_follow: b.dataset.on === '1' }); refreshConnect(); }
     catch (e) { alert(errText(e)); }
   }));
   scope.querySelectorAll('[data-ac-block]').forEach((b) => b.addEventListener('click', async () => {
     if (!confirm('Block this artist? You will not see each other\'s posts, comments or messages.')) return;
     try { await rpc('dee_block_artist', { p_artist_id: b.dataset.acBlock, p_block: true }); refreshConnect(); }
     catch (e) { alert(errText(e)); }
   }));
 }

 function refreshConnect() { if (tab === 'connect') { loadConnections(); loadDirectory($('acSearch') ? $('acSearch').value.trim() : ''); loadSuggestions(); } }

 async function loadConnections() {
   const box = $('acConns'); if (!box) return;
   try {
     const rows = await rpc('dee_my_connections');
     if (!rows || !rows.length) { box.innerHTML = '<p class="ac-muted">No connections yet. Find artists below.</p>'; return; }
     box.innerHTML = rows.map((c) => {
       const name = esc(c.other_name || 'Artist');
       if (c.status === 'pending' && c.direction === 'incoming') {
         return `<div class="ac-row" style="justify-content:space-between"><span><span class="ac-name">${name}</span> wants to connect</span><span class="ac-row"><button class="ac-btn primary" data-ac-resp="${esc(c.connection_id)}" data-accept="1">Accept</button><button class="ac-btn" data-ac-resp="${esc(c.connection_id)}" data-accept="0">Decline</button></span></div>`;
       }
       if (c.status === 'pending') return `<div class="ac-row" style="justify-content:space-between"><span class="ac-name">${name}</span><span class="ac-muted">Request sent</span></div>`;
       return `<div class="ac-row" style="justify-content:space-between"><span class="ac-name">${name}</span><span class="ac-muted">Connected</span></div>`;
     }).join('');
     box.querySelectorAll('[data-ac-resp]').forEach((b) => b.addEventListener('click', async () => {
       try { await rpc('dee_respond_connection', { p_id: b.dataset.acResp, p_accept: b.dataset.accept === '1' }); refreshConnect(); }
       catch (e) { alert(errText(e)); }
     }));
   } catch (e) { box.innerHTML = `<p class="ac-status bad">${esc(errText(e))}</p>`; }
 }

 async function loadDirectory(search) {
   const box = $('acDir'); if (!box) return;
   box.innerHTML = '<p class="ac-muted">Searching…</p>';
   try {
     const rows = await rpc('dee_artist_directory', { p_search: search || null, p_limit: 30 });
     box.innerHTML = (rows && rows.length) ? rows.map((a) => artistRow(a, connectButton(a))).join('') : '<p class="ac-muted">No artists found.</p>';
     wireConnect(box);
   } catch (e) { box.innerHTML = `<p class="ac-status bad">${esc(errText(e))}</p>`; }
 }

 async function loadSuggestions() {
   const box = $('acSug'); if (!box) return;
   try {
     const rows = await rpc('dee_artist_suggestions', { p_limit: 6 });
     box.innerHTML = (rows && rows.length) ? rows.map((a) => artistRow(a, `<span class="ac-muted">${esc(a.reason)}</span>` + connectButton(a))).join('') : '<p class="ac-muted">No suggestions right now.</p>';
     wireConnect(box);
   } catch (e) { box.innerHTML = `<p class="ac-status bad">${esc(errText(e))}</p>`; }
 }

 // ---------- MESSAGES ----------
 async function paintMessages(body) {
   if (!featureOn('messenger')) { body.innerHTML = '<div class="ac-card"><p class="ac-muted">Messages are paused right now.</p></div>'; return; }
   body.innerHTML = '<div class="ac-card"><div class="ac-name">Messages</div><p class="ac-muted" style="margin:6px 0 0">You can message artists you are connected with.</p><div id="acThreads" style="display:grid;gap:8px;margin-top:10px"><p class="ac-muted">Loading…</p></div></div><div id="acThread"></div>';
   try {
     const rows = await rpc('dee_my_threads');
     const tl = rows || [];
     tl.forEach((t) => { threadMeta[t.thread_id] = t; });
     $('acThreads').innerHTML = tl.length ? tl.map((t) => {
       const pr = presenceInfo(t.other_last_seen);
       return `<button class="ac-btn ac-thread-row" data-ac-thread="${esc(t.thread_id)}"><span class="ac-thread-who">${avatarSlot(t.other_name, t.other_artist_id)}<span class="ac-thread-text"><span class="ac-name">${esc(t.other_name || 'Artist')}</span><span class="ac-muted ac-thread-last">${esc(t.last_body || 'No messages yet')}</span>${presenceTag(pr)}</span></span>${t.unread ? `<span class="ac-badge gold">${t.unread}</span>` : ''}</button>`;
     }).join('')
: '<p class="ac-muted">No conversations yet. Connect with an artist, then message them from Connect.</p>';
     document.querySelectorAll('[data-ac-thread]').forEach((b) => b.addEventListener('click', () => openThread(b.dataset.acThread)));
   } catch (e) { $('acThreads').innerHTML = `<p class="ac-status bad">${esc(errText(e))}</p>`; }
 }

 // ---------- Messages: avatars and active status ----------
 let threadMeta = {};
 // Only a green "Active now" dot is shown. Nothing is shown when the artist is not active.
 const presenceInfo = (iso) => {
   const mins = iso ? Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 60000)) : Infinity;
   return mins < 3 ? { on: true, text: 'Active now' } : { on: false, text: '' };
 };
 const presenceTag = (pr) => (pr.on ? '<span class="ac-presence on">Active now</span>' : '');

 async function openThread(threadId) {
   const box = $('acThread'); if (!box) return;
   box.innerHTML = '<div class="ac-card"><p class="ac-muted">Loading…</p></div>';
     const meta = threadMeta[threadId] || {};
     const pr = presenceInfo(meta.other_last_seen);
     const headHtml = '<div class="ac-thread-head">' + avatarSlot(meta.other_name, meta.other_artist_id) + '<span style="min-width:0;display:grid;gap:2px"><b class="ac-name">' + esc(meta.other_name || 'Artist') + '</b>' + presenceTag(pr) + '</span></div>';

   try {
     await rpc('dee_mark_thread_read', { p_thread: threadId });
     const msgs = await rpc('dee_thread_messages', { p_thread: threadId, p_limit: 100 });
     box.innerHTML = `<div class="ac-card" style="display:grid;gap:8px">${headHtml}
       <div id="acMsgs" style="display:grid;gap:6px">${(msgs || []).map((m) => `<div class="ac-msg ${m.is_mine ? 'me' : 'them'}">${msgBodyHtml(m)}<div class="ac-muted" style="font-size:11px">${esc(when(m.created_at))}</div></div>`).join('') || '<p class="ac-muted">Say hello.</p>'}</div>
       <div class="ac-msg-tools"><button type="button" class="ac-btn" id="acPhotoBtn">Photo</button><button type="button" class="ac-btn" id="acFileBtn">File</button><button type="button" class="ac-btn" id="acStickerBtn">Sticker</button></div><div class="ac-stickers" id="acStickerTray" hidden>${STICKERS.map((s) => '<button type="button" class="ac-sticker-pick" data-sticker="' + s + '">' + s + '</button>').join('')}</div><div class="ac-row"><input id="acMsgIn" maxlength="1000" placeholder="Write a message" style="flex:1;min-width:160px"><button class="ac-btn primary" id="acMsgSend">Send</button></div>
       <p class="ac-status" id="acMsgStatus" role="status"></p></div>`;
     $('acMsgSend').addEventListener('click', async () => {
       const input = $('acMsgIn'); const text = input.value.trim();
       if (!text) return;
       try { await rpc('dee_send_message', { p_thread: threadId, p_body: text }); openThread(threadId); }
       catch (e) { status('acMsgStatus', errText(e), true); }
     });
     const list = $('acMsgs'); if (list) list.scrollTop = list.scrollHeight;
     wireMedia(threadId);
   } catch (e) { box.innerHTML = `<div class="ac-card"><p class="ac-status bad">${esc(errText(e))}</p></div>`; }
 }

 // ---------- Messenger: pictures, files and stickers ----------
 const STICKERS = ['😀', '😂', '😍', '🥳', '😎', '🔥', '❤️', '👏', '🙏', '🎵', '🎤', '💯'];
 const MSG_BUCKET = 'dee-message-media';
 const MSG_MAX_BYTES = 10 * 1024 * 1024;
 const msgPublicUrl = (path) => { try { return db().storage.from(MSG_BUCKET).getPublicUrl(path).data.publicUrl; } catch (_) { return ''; } };
 function msgBodyHtml(m) {
   if (m.attach_type === 'sticker') return '<div class="ac-sticker">' + esc(m.body) + '</div>';
   if (m.attach_type === 'image' && m.attach_path) {
     const src = esc(msgPublicUrl(m.attach_path));
     return '<a href="' + src + '" target="_blank" rel="noopener"><img class="ac-msg-img" alt="Picture" loading="lazy" src="' + src + '"></a>';
   }
   if (m.attach_type === 'file' && m.attach_path) {
     return '<a class="ac-msg-file" href="' + esc(msgPublicUrl(m.attach_path)) + '" target="_blank" rel="noopener">📎 ' + esc(m.attach_name || 'File') + '</a>';
   }
   return esc(m.body);
 }
 function wireMedia(threadId) {
   const setS = (t, bad) => status('acMsgStatus', t, bad);
   const fail = (err) => setS(errText(err), true);
   const upload = async (file) => {
     if (file.size > MSG_MAX_BYTES) throw new Error('Keep pictures and files under 10 MB.');
     const { data: sd, error: se } = await db().auth.getSession();
     if (se) throw se;
     const uid = sd && sd.session && sd.session.user && sd.session.user.id;
     if (!uid) throw new Error('Your secure session has expired. Sign in again.');
     const safe = (file.name || 'file').replace(/[^A-Za-z0-9._-]/g, '_').slice(-80);
     const path = uid + '/' + crypto.randomUUID() + '-' + safe;
     const { error } = await db().storage.from(MSG_BUCKET).upload(path, file, { contentType: file.type || 'application/octet-stream', upsert: false });
     if (error) throw error;
     return path;
   };
   const send = async (body, type, path, name) => {
     await rpc('dee_send_message', { p_thread: threadId, p_body: body, p_attach_type: type, p_attach_path: path, p_attach_name: name });
     openThread(threadId);
   };
   const pick = (accept, onFile) => {
     const i = document.createElement('input');
     i.type = 'file'; i.accept = accept; i.style.display = 'none';
     document.body.appendChild(i);
     i.addEventListener('change', () => { const f = i.files && i.files[0]; i.remove(); if (f) onFile(f); });
     i.click();
   };
   $('acPhotoBtn').addEventListener('click', () => pick('image/*', async (f) => {
     try { setS('Uploading picture…'); const p = await upload(f); await send('📷 Photo', 'image', p, null); }
     catch (e) { fail(e); }
   }));
   $('acFileBtn').addEventListener('click', () => pick('*/*', async (f) => {
     try { setS('Uploading file…'); const p = await upload(f); const nm = (f.name || 'File').slice(0, 120); await send('📎 ' + nm, 'file', p, nm); }
     catch (e) { fail(e); }
   }));
   $('acStickerBtn').addEventListener('click', () => { const t = $('acStickerTray'); t.hidden = !t.hidden; });
   $('acStickerTray').addEventListener('click', (e) => {
     const b = e.target.closest && e.target.closest('[data-sticker]');
     if (b) send(b.dataset.sticker, 'sticker', null, null).catch(fail);
   });
 }

 // ---------- start ----------
 document.addEventListener('click', (e) => {
   const t = e.target.closest && e.target.closest('[data-official-profile]');
   if (t) { e.preventDefault(); openOfficialProfile(); }
 });

 document.addEventListener('click', (e) => {
   const b = e.target.closest && e.target.closest('[data-compose="song"]');
   if (!b) return;
   e.preventDefault();
   const tab = document.querySelector('[data-tab="community"]');
   if (tab) tab.click();
   let tries = 0;
   const wait = setInterval(() => {
     const o = $('acOpen');
     if (o || ++tries > 40) {
       clearInterval(wait);
       if (o && $('acForm') && $('acForm').hidden) o.click();
       const s = $('acSongBtn');
       if (s) setTimeout(() => s.click(), 120);
     }
   }, 100);
 });

 async function start() {
   if (!root()) return;
   await loadFeatures();
   paint();
 }

 // Refresh when the Community tab opens, and once the account is ready.
 document.addEventListener('click', (e) => {
   const b = e.target.closest && e.target.closest('[data-tab="community"],[data-go-tab="community"]');
   if (b) setTimeout(() => { if (!window.__deeCommunityLive) { window.__deeCommunityLive = true; if (ready()) start(); } else { loadFeatures().then(paint); } }, 60);
 });
 let tries = 0;
 const boot = setInterval(() => {
   tries++;
   if (!ready() && tries < 90) return;
   clearInterval(boot);
   // Community loads when its tab is first opened, so the portal starts faster.
   if (ready() && (location.hash === '#tab-community' || document.body.dataset.artistTab === 'community')) { window.__deeCommunityLive = true; start(); }
 }, 300);
 // Let other parts of the portal (song comments) open a member's Community profile.

 (function () {
   const st = document.createElement('style');
   st.textContent = `
  .ac-form:not([hidden]){z-index:2147482000!important}
  body>.ac-form:not([hidden])>textarea{flex:1 1 auto!important;height:auto!important;min-height:160px!important}
  #apCommunity{grid-template-columns:minmax(0,1fr)}#apCommunity>*,#apCommunity #acBody>*,#acSpot,#acTrend{min-width:0}
  #apCommunity .acb-head{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
  #apCommunity .acb-title{margin:0!important;font-size:clamp(28px,8vw,36px)!important;line-height:1.05!important;letter-spacing:-.02em}
  #apCommunity .acb-seg{display:inline-flex!important;gap:4px;padding:4px!important;margin:0!important;border-radius:999px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.09)}
  #apCommunity .acb-seg .ac-tab{border:0!important;background:transparent!important;color:inherit!important;opacity:.78;border-radius:999px!important;padding:0 16px!important;min-height:38px;font-weight:600;font-size:14px;box-shadow:none!important}
  #apCommunity .acb-seg .ac-tab[aria-selected="true"]{background:#e3bd62!important;color:#14100a!important;opacity:1}
  #apCommunity .acb-spot{display:flex;align-items:center;gap:16px;padding:16px;border-radius:24px;background:#e3bd62;color:#14100a;box-shadow:0 14px 34px rgba(0,0,0,.28)}
  #apCommunity .acb-vinyl{flex:none;width:92px;height:92px;border-radius:50%;padding:0;border:0;cursor:pointer;display:grid;place-items:center;background:repeating-radial-gradient(circle,#0f1422 0 3px,#1c2436 3px 5px);box-shadow:0 10px 24px rgba(0,0,0,.3);animation:acbSpin 9s linear infinite}
  #apCommunity .acb-vinyl img{width:46px;height:46px;border-radius:50%;object-fit:cover;border:3px solid #0f1422;display:block}
  @keyframes acbSpin{to{transform:rotate(360deg)}}
  @media (prefers-reduced-motion:reduce){#apCommunity .acb-vinyl{animation:none}}
  #apCommunity .acb-spot-txt{flex:1;min-width:0;display:flex;flex-direction:column;gap:4px}
  #apCommunity .acb-kick{display:flex;align-items:center;gap:6px;font-size:12.5px;font-weight:700;color:#4a2a07}
  #apCommunity .acb-kick svg{width:15px;height:15px;color:#b3311c}
  #apCommunity .acb-spot-t{font-size:20px;font-weight:800;line-height:1.15;overflow-wrap:anywhere}
  #apCommunity .acb-spot-a{font-size:13px;font-weight:600;color:#3d2c0c}
  #apCommunity .acb-spot-act{display:flex;gap:8px;flex-wrap:wrap;margin-top:6px}
  #apCommunity .acb-spot-act .acb-btn{padding:0 13px;font-size:13.5px;min-height:44px}
  #apCommunity .acb-spot .ac-status{color:#14100a;font-size:12.5px;margin:2px 0 0;min-height:0}
  #apCommunity .acb-btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:42px;padding:0 16px;border-radius:999px;font:inherit;font-size:14px;font-weight:700;cursor:pointer;border:0;text-decoration:none;white-space:nowrap}
  #apCommunity .acb-btn svg{width:15px;height:15px;flex:none}
  #apCommunity .acb-btn.dark{background:#0f1422;color:#f3dc9a}
  #apCommunity .acb-btn.line{background:transparent;color:#14100a;border:1.5px solid rgba(20,16,10,.5)}
  #apCommunity .acb-btn.gold{background:#e3bd62;color:#14100a}
  #apCommunity .acb-btn.soft{background:rgba(255,255,255,.08);color:inherit}
  #apCommunity .acb-btn.ghost{background:transparent;color:inherit;border:1px solid rgba(255,255,255,.2)}
  #apCommunity .acb-btn.on,#apCommunity .acb-like.on{background:rgba(255,122,89,.18);color:#ffad96}
  #apCommunity .acb-sec{display:flex;justify-content:space-between;align-items:center;margin:4px 2px 10px}
  #apCommunity .acb-sec b{font-size:18px}
  #apCommunity .acb-link{background:none;border:0;color:#e3bd62;font:inherit;font-size:14px;font-weight:600;cursor:pointer;padding:8px 4px;min-height:44px}
  #apCommunity .acb-trend{display:flex;gap:12px;overflow-x:auto;scroll-snap-type:x mandatory;padding:0 2px 6px;scrollbar-width:none;-webkit-overflow-scrolling:touch}
  #apCommunity .acb-trend::-webkit-scrollbar{display:none}
  #apCommunity .acb-tile{flex:none;width:136px;scroll-snap-align:start;background:none;border:0;padding:0;color:inherit;text-align:left;font:inherit;cursor:pointer;display:flex;flex-direction:column;gap:6px}
  #apCommunity .acb-art{position:relative;display:block;width:136px;height:136px;border-radius:18px;overflow:hidden;background:#17233f;box-shadow:0 8px 20px rgba(0,0,0,.28)}
  #apCommunity .acb-art img{width:100%;height:100%;object-fit:cover;display:block}
  #apCommunity .acb-art::after{content:"";position:absolute;inset:45% 0 0;background:linear-gradient(transparent,rgba(0,0,0,.65))}
  #apCommunity .acb-rank{position:absolute;left:10px;bottom:4px;z-index:1;font-size:42px;font-weight:800;line-height:1;color:#fff}
  #apCommunity .acb-tile b{font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  #apCommunity .acb-tile small{font-size:12.5px;opacity:.72;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:-4px}
  #apCommunity .ig-card{border-radius:22px!important;padding:14px!important;background:rgba(255,255,255,.045)!important;border:1px solid rgba(255,255,255,.08)!important;box-shadow:none!important}
  #apCommunity .acb-rp{display:flex;align-items:center;gap:6px;font-size:13px;opacity:.82;margin:2px 0 8px}
  #apCommunity .acb-rp svg{width:15px;height:15px;flex:none}
  #apCommunity .acb-bar{display:flex!important;align-items:center;gap:8px!important;margin-top:12px;padding:0!important}
  #apCommunity .acb-pill{display:inline-flex!important;align-items:center;gap:6px;width:auto!important;height:auto!important;min-height:40px;padding:0 14px!important;border-radius:999px!important;background:rgba(255,255,255,.07)!important;border:0!important;color:inherit;font:inherit;font-size:14px;font-weight:700;cursor:pointer}
  #apCommunity .acb-pill svg{width:19px;height:19px}
  #apCommunity .acb-pill.ig-like.on{background:rgba(255,122,89,.18)!important;color:#ffad96}
  #apCommunity .acb-round{width:42px!important;height:42px!important;border-radius:50%!important;display:inline-grid!important;place-items:center;background:rgba(255,255,255,.07)!important;border:0!important;color:inherit;cursor:pointer;padding:0!important}
  #apCommunity .acb-round svg{width:19px;height:19px}
  #apCommunity .acb-round.on{background:rgba(143,227,192,.2)!important;color:#8fe3c0}
  #apCommunity .acb-wa{background:#25d366!important;color:#05301a!important}
  #apCommunity .ac-comments{margin-top:12px;padding:12px;border-radius:18px;background:rgba(0,0,0,.2)}
  #apCommunity .acb-cms{display:grid;gap:10px;max-height:380px;overflow-y:auto}
  #apCommunity .acb-cm{display:flex;gap:10px;align-items:flex-start}
  #apCommunity .acb-cm .ac-avatar{flex:0 0 30px;width:30px;height:30px;font-size:13px}
  #apCommunity .acb-cm-b{min-width:0;flex:1;background:rgba(255,255,255,.06);border-radius:4px 16px 16px 16px;padding:8px 12px}
  #apCommunity .acb-cm-h{display:flex;gap:8px;align-items:baseline;flex-wrap:wrap;font-size:13px}
  #apCommunity .acb-cm-h .ac-muted{font-size:11.5px}
  #apCommunity .acb-cm-b p{margin:3px 0 0;font-size:14.5px;line-height:1.45;overflow-wrap:anywhere}
  #apCommunity .acb-ct{display:grid;gap:8px}
  #apCommunity .acb-creps{display:grid;gap:8px;margin-left:40px;padding-left:10px;border-left:2px solid rgba(255,255,255,.08)}
  #apCommunity .acb-cm-w{min-width:0;flex:1}
  #apCommunity .acb-cm-a{display:flex;gap:2px;margin:2px 0 0 4px}
  #apCommunity .acb-cact{display:inline-flex;align-items:center;gap:5px;min-height:34px;padding:0 8px;border:0;border-radius:999px;background:none;color:inherit;opacity:.72;font:inherit;font-size:12.5px;font-weight:700;cursor:pointer}
  #apCommunity .acb-cact.on{opacity:1;color:#ff9b80}
  #apCommunity .acb-badge{font-size:10.5px;font-weight:800;color:#14100a;background:#e3bd62;padding:2px 7px;border-radius:999px}
  #apCommunity .acb-at{color:#e3bd62;font-weight:600}
  #apCommunity .acb-cin{display:flex;gap:8px;margin-top:12px}
  #apCommunity .acb-cin input{flex:1;min-width:0;min-height:46px;border-radius:999px;padding:0 16px;border:1px solid rgba(255,255,255,.14);background:rgba(0,0,0,.25);color:inherit;font:inherit;font-size:16px}
  #apCommunity .acb-send{flex:none;width:46px;height:46px;border-radius:50%;border:0;background:#e3bd62;color:#14100a;display:grid;place-items:center;cursor:pointer}
  #apCommunity .acb-send:disabled{opacity:.6}
  #apCommunity .acb-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
  #apCommunity .acb-rel{cursor:pointer;border-radius:22px!important;padding:14px!important;background:rgba(255,255,255,.045)!important;border:1px solid rgba(255,255,255,.08)!important}
  #apCommunity .acb-rel:active{transform:scale(.99)}
  #apCommunity .acb-rel-top{display:flex;gap:14px;align-items:center}
  #apCommunity .acb-rel-art{width:84px;height:84px;border-radius:16px;object-fit:cover;flex:none;box-shadow:0 8px 20px rgba(0,0,0,.3)}
  #apCommunity .acb-rel-meta{min-width:0;flex:1;display:grid;gap:4px}
  #apCommunity .acb-rel-meta b{font-size:17px;line-height:1.25;overflow-wrap:anywhere}
  #apCommunity .acb-rel-meta span{font-size:13.5px;opacity:.72}
  #apCommunity .acb-chev{flex:none;width:44px;height:44px;display:grid;place-items:center;background:none;border:0;color:inherit;font:inherit;font-size:32px;line-height:1;opacity:.55;cursor:pointer;padding:0}
  #apCommunity .acb-cprev{font-size:13.5px;line-height:1.45;opacity:.9;margin-top:12px;padding:9px 12px;border-radius:14px;background:rgba(255,255,255,.05)}
  #apCommunity .acb-cprev:empty{display:none}
  #apCommunity .acb-rel-act{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px;align-items:center}
  #apCommunity .acb-like svg{width:17px;height:17px}
  .acb-toast{position:fixed;left:50%;bottom:118px;transform:translateX(-50%);z-index:99999;background:#0f1422;color:#f3efe4;border:1px solid rgba(227,189,98,.45);padding:11px 18px;border-radius:999px;font-size:14px;font-weight:600;box-shadow:0 10px 30px rgba(0,0,0,.45)}
  @media (max-width:380px){#apCommunity .acb-vinyl{width:76px;height:76px}#apCommunity .acb-spot{gap:12px;padding:14px}}
   `;
   document.head.appendChild(st);
 })();
 window.DeeOpenProfile = (id) => openProfile(id);
})();
