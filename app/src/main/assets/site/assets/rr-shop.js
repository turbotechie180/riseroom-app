/* Riseroom / DEE RECORDS: Shop (Premium, VIP, frames, colours, verified, Top of Listen & Earn, spotlight, withdraw pass),
   Home extras (prime time, song battle, song of the day, favourites, top listeners, listening parties),
   song and album page actions (super like, gift, dedicate, boost), gift cards, and status cards for WhatsApp.
   Every naira is decided by the database (SQL_growth_pack.sql). Needs rr-spend.js first. */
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
  const fmtDay = (v) => new Date(v).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Africa/Lagos' });
  const fmtTime = (v) => new Date(v).toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', timeZone: 'Africa/Lagos' });
  const until = (v) => new Date(v).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Africa/Lagos' });
  const sheet = (t, b) => S().sheet(t, b);
  const close = () => S().close && S().close();
  const toast = (t) => S().toast && S().toast(t);
  const spent = () => { try { document.dispatchEvent(new CustomEvent('rr:spent')); } catch (_) {} };

  // ---------- styles ----------
  const css = document.createElement('style');
  css.textContent = `
  .rr-premium #walletAdsBlock,.rr-premium #deeNativeBlock,.rr-premium .rrr-adbox,.rr-premium .rrr-adl,.rr-premium .ap-ad-slot,.rr-premium .dee-native-ad,.rr-premium [data-rr-ad]{display:none!important}
  .rx-card{box-sizing:border-box;border-radius:22px;padding:14px 16px;background:#121d42;border:1px solid #2c3d73;color:#eef2fb;margin:0 0 14px}
  .rx-card h3{margin:0;font-size:16px}.rx-card .sub{font-size:12.5px;color:#a9b7d8;margin-top:2px}
  .rx-h{display:flex;justify-content:space-between;align-items:baseline;gap:10px}.rx-h a,.rx-h button.lk{background:none;border:0;color:#e2bd65;font:inherit;font-size:12.5px;font-weight:800;cursor:pointer;padding:0}
  .rx-prime{box-sizing:border-box;display:flex;gap:12px;align-items:center;width:100%;text-align:left;border-radius:22px;padding:14px 16px;margin:0 0 14px;border:1px solid #b06bd0;background:linear-gradient(120deg,#3b1d48,#1c1f4d);color:#f6ecff;font:inherit;cursor:pointer}
  .rx-prime .ic{font-size:26px;flex:none}.rx-prime b{display:block;font-size:15px}.rx-prime small{display:block;font-size:12.5px;color:#d9c6ef;margin-top:2px}
  .rx-prime em{flex:none;font-style:normal;font-size:12px;font-weight:900;padding:7px 12px;border-radius:999px;background:#e2bd65;color:#15110a}
  .rx-prime.live{border-color:#ff6b9a;animation:rxPulse 2.4s ease-in-out infinite}
  @keyframes rxPulse{0%,100%{box-shadow:0 0 0 0 rgba(255,107,154,.0)}50%{box-shadow:0 0 0 6px rgba(255,107,154,.18)}}
  @media (prefers-reduced-motion:reduce){.rx-prime.live{animation:none}}
  .rx-sotd{display:flex;gap:12px;align-items:center;margin-top:10px}
  .rx-art{flex:none;width:64px;height:64px;border-radius:14px;background:#0a1430 center/cover no-repeat;display:flex!important;align-items:center;justify-content:center;font-size:26px;color:#a9b7d8}
  .rx-sotd b{display:block;font-size:15.5px}.rx-sotd span{display:block;font-size:12.5px;color:#a9b7d8}
  .rx-play{flex:none;margin-left:auto;width:46px;height:46px;border-radius:50%;border:0;background:#e2bd65;color:#15110a;font-size:17px;cursor:pointer}
  .rx-row{display:flex;gap:10px;overflow-x:auto;margin:10px -16px 0;padding:0 16px 4px;scrollbar-width:none;-webkit-overflow-scrolling:touch}.rx-row::-webkit-scrollbar{display:none}
  .rx-fav{flex:none;width:96px;text-align:left;background:none;border:0;color:inherit;font:inherit;padding:0;cursor:pointer}
  .rx-fav .rx-art{width:96px;height:96px;border-radius:16px}.rx-fav b{display:block;font-size:12.5px;margin-top:6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.rx-fav span{display:block;font-size:11.5px;color:#a9b7d8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .rx-top{margin-top:8px}.rx-top div{display:flex;align-items:center;gap:10px;padding:7px 0;border-bottom:1px solid rgba(255,255,255,.06);font-size:14px}.rx-top div:last-child{border-bottom:0}
  .rx-top i{flex:none;width:24px;height:24px;border-radius:8px;display:grid;place-items:center;font-style:normal;font-size:12px;font-weight:900;background:rgba(226,189,101,.15);color:#e2bd65}
  .rx-top span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.rx-top em{font-style:normal;font-size:12.5px;color:#a9b7d8}.rx-top .me{color:#f3d98d}
  .rx-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:40px;padding:0 14px;border-radius:999px;border:1px solid #2c3d73;background:#0a1430;color:#eef2fb;font-family:inherit;font-size:13.5px;font-weight:800;cursor:pointer}
  .rx-btn.gold{background:linear-gradient(180deg,#ebc865,#c99a30);color:#15110a;border:0}
  .rx-acts{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:12px 0 4px}
  .rx-acts button{min-height:48px;border-radius:16px;border:1px solid #2c3d73;background:rgba(10,20,48,.7);color:#eef2fb;font-family:inherit;font-size:13.5px;font-weight:800;cursor:pointer;padding:0 6px}
  .rx-acts button small{display:block;font-size:11px;font-weight:700;opacity:.75;margin-top:1px}
  .rx-acts button.st{border-color:#e2bd65;background:#2b2140;color:#f3d98d}
  .rx-acts.own button{border-style:dashed}
  .rx-fans{font-size:12.5px;color:#cfd8f0;margin:6px 0 2px;text-align:center}.rx-fans b{color:#f3d98d}
  .rx-vf{display:inline-flex;align-items:center;gap:5px;font-size:12px;font-weight:800;color:#8cc4ff;margin:4px auto 0}
  .rx-vf i{display:inline-grid;place-items:center;width:15px;height:15px;border-radius:50%;background:#3b82f6;color:#fff;font-size:9px;font-style:normal}
  .rx-shop{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-top:12px}
  .rx-item{display:block;text-align:left;border-radius:16px;padding:12px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.09);color:inherit;font:inherit;cursor:pointer;min-width:0}
  .rx-item .e{font-size:22px;line-height:1}.rx-item b{display:block;font-size:14.5px;margin-top:6px}.rx-item small{display:block;font-size:12px;opacity:.75;margin-top:2px}
  .rx-item .on{display:inline-block;margin-top:6px;font-size:11px;font-weight:800;padding:3px 8px;border-radius:999px;background:rgba(127,211,158,.15);color:#8fe3b5}
  .rx-opts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:10px 0}
  .rx-opts button{min-height:50px;border-radius:14px;background:#0a1430;border:1px solid #2c3d73;color:#eef2fb;font-family:inherit;font-size:14px;font-weight:800;cursor:pointer}
  .rx-opts button.on{border:2px solid #e2bd65;background:#2b2140;color:#f3d98d}
  .rx-vs{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:10px 0}
  .rx-side{border-radius:18px;padding:12px;background:#0a1430;border:1px solid #2c3d73;text-align:center;min-width:0}
  .rx-side.lead{border-color:#e2bd65}
  .rx-side b{display:block;font-size:14.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.rx-side span{display:block;font-size:12px;color:#a9b7d8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .rx-side .pc{font-size:26px;font-weight:900;margin:6px 0 2px;color:#f3d98d}.rx-side .mv{font-size:11.5px;color:#8fe3b5;min-height:14px}
  .rx-side .vb{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:8px}
  .rx-side .vb button{min-height:40px;border-radius:12px;border:0;background:linear-gradient(180deg,#ebc865,#c99a30);color:#15110a;font-family:inherit;font-weight:900;font-size:13px;cursor:pointer}
  .rx-side .vb button+button{background:#2b2140;color:#f3d98d;border:1px solid #5a4a86}
  .rx-bar{display:flex;height:8px;border-radius:9px;overflow:hidden;background:#22305e;margin:4px 0 8px}.rx-bar i{display:block;background:#e2bd65}.rx-bar i+i{background:#b06bd0}
  #rxRoomEv{margin:0 16px 10px;display:grid;gap:8px;box-sizing:border-box}#rrRoom.typing #rxRoomEv{display:none}
  #rxRoomEv .ev{display:flex;align-items:center;gap:10px;border-radius:14px;padding:8px 10px;font-size:12.5px;background:rgba(43,33,64,.85);border:1px solid #5a4a86;color:#f6ecff}
  #rxRoomEv .ev b{font-size:13px}#rxRoomEv .ev span{flex:1;min-width:0;text-align:left}#rxRoomEv .ev>span:first-child{flex:none;font-size:20px;line-height:1}#rxRoomEv .ev small{display:block;color:#d9c6ef}
  #rxRoomEv .ev button{flex:none;min-height:34px;padding:0 12px;border-radius:999px;border:0;background:#e2bd65;color:#15110a;font-family:inherit;font-size:12px;font-weight:900;cursor:pointer}
  .rx-gc{display:block;width:100%;border-radius:18px;margin:6px 0 10px}
  .rx-gcl .row{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid rgba(255,255,255,.07);font-size:14px}
  .rx-gcl .row:last-child{border-bottom:0}.rx-gcl small{display:block;color:#a9b7d8;font-size:12px}.rx-gcl code{font-size:13px;letter-spacing:1px;color:#f3d98d}
  .rx-link{display:block;margin:8px 0 0;background:none;border:0;color:#f0d991;font:inherit;font-size:13px;font-weight:800;cursor:pointer;padding:0;position:relative;z-index:1}
  .rs-boost{display:inline-block;margin-left:6px;font-size:10.5px;font-weight:900;padding:2px 7px;border-radius:999px;background:linear-gradient(180deg,#ebc865,#c99a30);color:#15110a;vertical-align:2px}
  .rx-share{display:block;width:100%;margin-top:10px;min-height:42px;border-radius:14px;border:1px solid rgba(255,255,255,.14);background:rgba(37,211,102,.12);color:#9ff0bd;font-family:inherit;font-size:13.5px;font-weight:800;cursor:pointer}
  `;
  document.head.appendChild(css);

  // ---------- Premium: no ads ----------
  function premium(on, till) {
    document.documentElement.classList.toggle('rr-premium', !!on);
    try { if (on) localStorage.setItem('rr-premium', String(till || Date.now() + 86400000)); else localStorage.removeItem('rr-premium'); } catch (_) {}
  }
  try { const t = Number(localStorage.getItem('rr-premium') || 0); if (t > Date.now()) premium(true, t); } catch (_) {}

  // ---------- pictures for WhatsApp status and gift cards ----------
  function wrap(g, text, x, y, maxW, lh, maxLines) {
    const words = String(text || '').split(/\s+/); let line = '', n = 0;
    for (let i = 0; i < words.length; i++) {
      const t = line ? line + ' ' + words[i] : words[i];
      if (g.measureText(t).width > maxW && line) { g.fillText(line, x, y); y += lh; line = words[i]; if (++n >= maxLines - 1) { line = words.slice(i).join(' '); break; } }
      else line = t;
    }
    if (line) { while (g.measureText(line).width > maxW && line.length > 3) line = line.slice(0, -2); g.fillText(line, x, y); }
    return y + lh;
  }
  function rings(g, x, y, r1, w1, c1, r2, w2, c2) { g.lineWidth = w1; g.strokeStyle = c1; g.beginPath(); g.arc(x, y, r1, 0, Math.PI * 2); g.stroke(); g.lineWidth = w2; g.strokeStyle = c2; g.beginPath(); g.arc(x, y, r2, 0, Math.PI * 2); g.stroke(); }
  // 1080 × 1920 picture: kicker, big line, sub line, footer link
  function statusCard(o) {
    const c = document.createElement('canvas'); c.width = 1080; c.height = 1920; const g = c.getContext('2d');
    const bg = g.createLinearGradient(0, 0, 1080, 1920); bg.addColorStop(0, '#1a2a5c'); bg.addColorStop(1, '#0a1430'); g.fillStyle = bg; g.fillRect(0, 0, 1080, 1920);
    rings(g, 980, 220, 330, 70, '#1b2a58', 190, 36, '#2b2140');
    g.fillStyle = '#e2bd65'; g.font = '900 64px system-ui, -apple-system, Segoe UI, sans-serif'; g.fillText(BRAND, 90, 200);
    g.fillStyle = '#a9b7d8'; g.font = '600 38px system-ui, sans-serif'; g.fillText('by TURBO', 92, 252);
    g.fillStyle = '#cfd8f0'; g.font = '700 50px system-ui, sans-serif'; let y = wrap(g, o.kicker, 90, 760, 900, 64, 3);
    g.fillStyle = '#f3d98d'; g.font = '900 ' + (o.bigSize || 150) + 'px system-ui, sans-serif'; y = wrap(g, o.big, 90, y + 120, 900, (o.bigSize || 150) * 1.05, 3);
    g.fillStyle = '#eef2fb'; g.font = '600 52px system-ui, sans-serif'; y = wrap(g, o.sub, 90, y + 40, 900, 70, 5);
    g.fillStyle = 'rgba(226,189,101,.15)'; g.fillRect(90, 1640, 900, 150);
    g.fillStyle = '#f3d98d'; g.font = '800 46px system-ui, sans-serif'; g.fillText(o.cta || 'Join me on ' + BRAND, 130, 1705);
    g.fillStyle = '#eef2fb'; g.font = '600 40px system-ui, sans-serif'; g.fillText(o.link || HOST, 130, 1762);
    return c;
  }
  const DESIGN = { gold: ['#0a1430', '#1b2a58', '#2b2140', '#f3d98d', 'Gold'], birthday: ['#3b1d48', '#7a2d6b', '#c4467f', '#ffe08a', 'Birthday'],
    love: ['#4a0f22', '#8a1c3d', '#d9466f', '#ffd1dc', 'Love'], thanks: ['#0f3b2e', '#1d6b52', '#3fa47d', '#d7ffe9', 'Thank you'] };
  function giftCard(o) {
    const d = DESIGN[o.design] || DESIGN.gold;
    const c = document.createElement('canvas'); c.width = 1200; c.height = 756; const g = c.getContext('2d');
    const r = 48; g.beginPath(); g.moveTo(r, 0); g.arcTo(1200, 0, 1200, 756, r); g.arcTo(1200, 756, 0, 756, r); g.arcTo(0, 756, 0, 0, r); g.arcTo(0, 0, 1200, 0, r); g.closePath(); g.save(); g.clip();
    const bg = g.createLinearGradient(0, 0, 1200, 756); bg.addColorStop(0, d[0]); bg.addColorStop(1, d[1]); g.fillStyle = bg; g.fillRect(0, 0, 1200, 756);
    rings(g, 1110, 70, 260, 70, 'rgba(255,255,255,.07)', 140, 34, d[2]);
    g.fillStyle = '#fff'; g.font = '900 60px system-ui, -apple-system, Segoe UI, sans-serif'; g.fillText(BRAND, 64, 110);
    g.fillStyle = 'rgba(255,255,255,.72)'; g.font = '600 32px system-ui, sans-serif'; g.fillText('by TURBO  ·  Gift card' + (o.design && o.design !== 'gold' ? '  ·  ' + d[4] : ''), 66, 158);
    g.fillStyle = d[3]; g.font = '900 150px system-ui, sans-serif'; g.fillText(naira(o.amount), 60, 420);
    g.fillStyle = 'rgba(255,255,255,.8)'; g.font = '600 32px system-ui, sans-serif'; g.fillText(o.from ? 'From ' + o.from : 'For gifts, song requests, Premium and more', 64, 478);
    g.fillStyle = 'rgba(255,255,255,.65)'; g.font = '600 28px system-ui, sans-serif'; g.fillText('CODE', 64, 610);
    g.fillStyle = '#fff'; g.font = '800 58px ui-monospace, SFMono-Regular, Menlo, monospace'; g.fillText(o.code || 'RR-••••-••••', 62, 678);
    g.textAlign = 'right'; g.fillStyle = 'rgba(255,255,255,.65)'; g.font = '600 26px system-ui, sans-serif'; g.fillText('Redeem at', 1136, 640);
    g.fillStyle = '#fff'; g.font = '700 30px system-ui, sans-serif'; g.fillText(HOST + '/redeem', 1136, 680);
    g.restore(); return c;
  }
  async function shareCanvas(c, name, text) {
    const blob = await new Promise((res) => c.toBlob(res, 'image/png'));
    const file = new File([blob], name, { type: 'image/png' });
    try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
    toast('Picture saved. Post it on your WhatsApp status.');
  }
  const wa = (text) => { location.href = 'https://wa.me/?text=' + encodeURIComponent(text); };

  // ---------- Shop (Profile) ----------
  const ICON = { premium: '👑', vip: '💎', frame: '🖼️', color: '🎨', verified: '✔️', top_le: '🚀', spotlight: '🔦', withdraw_pass: '💸' };
  const FRAMES = [['gold', 'Gold'], ['neon', 'Neon'], ['fire', 'Fire'], ['ice', 'Ice']];
  const COLORS = [['gold', 'Gold'], ['pink', 'Pink'], ['green', 'Green'], ['blue', 'Blue'], ['purple', 'Purple']];
  let SHOP = null;
  async function shop(force) { if (!force && SHOP && Date.now() - SHOP._at < 20000) return SHOP; SHOP = await call('dee_shop'); SHOP._at = Date.now(); premium(!!(SHOP.perks && SHOP.perks.premium), SHOP.perks && SHOP.perks.premium && Date.parse(SHOP.perks.premium.until)); return SHOP; }
  function albumTargets() {
    // The artist's own albums, from the Listen & Earn list
    try {
      const rows = JSON.parse(sessionStorage.getItem('deeLeRows') || '[]') || [];
      const seen = {}; const out = [];
      rows.filter((r) => r && r.is_mine && r.album_title).forEach((r) => { const id = 'album:' + String(r.album_title).trim().toLowerCase() + '|' + String(r.artist_name || '').trim().toLowerCase(); if (!seen[id]) { seen[id] = 1; out.push({ id, title: r.album_title + ' (album)' }); } });
      return out;
    } catch (_) { return []; }
  }
  async function paintShop() {
    const tab = $('tab-profile'); if (!tab || !db()) return;
    let card = $('rxShop');
    let s; try { s = await shop(); } catch (e) { if (missing(e) && card) card.remove(); return; }
    if (!card) { card = document.createElement('div'); card.className = 'p-card'; card.id = 'rxShop'; const b = $('rsBirth'); if (b) b.insertAdjacentElement('beforebegin', card); else { const h = tab.querySelector('header'); if (h) h.insertAdjacentElement('afterend', card); else tab.prepend(card); } }
    const items = (s.items || []).filter((i) => i.for_whom !== 'artist' || s.is_artist);
    card.innerHTML = '<div class="rx-h"><h3 style="margin:0;font-size:17px">Shop</h3><span style="font-size:12.5px;opacity:.7">' + naira(s.balance_kobo) + ' in your wallet</span></div>' +
      '<p style="margin:3px 0 0;font-size:13px;opacity:.75">Paid from your wallet. Added money and gift cards work here too.</p>' +
      '<div class="rx-shop">' + items.map((i) => { const p = (s.perks || {})[i.item]; return '<button type="button" class="rx-item" data-buy="' + esc(i.item) + '"><span class="e">' + (ICON[i.item] || '⭐') + '</span><b>' + esc(i.label) + '</b><small>' + naira(i.price_kobo) + (i.days ? (i.days === 1 ? ' a day' : i.days === 7 ? ' a week' : i.days === 365 ? ' a year' : ' for ' + i.days + ' days') : '') + '</small>' + (p ? '<span class="on">On until ' + esc(until(p.until)) + '</span>' : (i.item === 'spotlight' && s.spotlight_credits > 0 ? '<span class="on">' + s.spotlight_credits + ' free</span>' : '')) + '</button>'; }).join('') + '</div>';
    card.onclick = (e) => { const b = e.target.closest('[data-buy]'); if (b) buy(b.dataset.buy); };
  }
  async function buy(item, preTarget) {
    const box = sheet('Shop', '<p class="rs-s">Loading…</p>');
    let s; try { s = await shop(true); } catch (e) { box.innerHTML = '<p class="rs-msg">' + esc(say(e)) + '</p>'; return; }
    const it = (s.items || []).find((x) => x.item === item); if (!it) { box.innerHTML = '<p class="rs-msg">This isn\'t available right now.</p>'; return; }
    box.closest('.rs-pn').querySelector('.rs-h h3').textContent = (ICON[item] || '') + ' ' + it.label;
    let opt = item === 'frame' ? 'gold' : item === 'color' ? 'gold' : null, target = preTarget || null;
    const songs = (s.songs || []).map((x) => ({ id: x.id, title: x.title })).concat(item === 'top_le' ? albumTargets() : []);
    if (!target && songs.length && (item === 'top_le' || item === 'spotlight')) target = songs[0].id;
    const cur = (s.perks || {})[item];
    const free = item === 'spotlight' && s.spotlight_credits > 0;
    box.innerHTML = '<p class="rs-s">' + esc(it.blurb || '') + '.' + (cur ? ' You have it until ' + esc(until(cur.until)) + '. Buying again adds more time.' : '') + '</p>' +
      (item === 'frame' ? '<div class="rx-opts" id="rxO">' + FRAMES.map(([k, l]) => '<button type="button" data-o="' + k + '">' + l + '</button>').join('') + '</div>' : '') +
      (item === 'color' ? '<div class="rx-opts" id="rxO">' + COLORS.map(([k, l]) => '<button type="button" data-o="' + k + '" style="color:' + { gold: '#f3d98d', pink: '#ff8fc8', green: '#7fe3a6', blue: '#8cc4ff', purple: '#c9a3ff' }[k] + '">' + l + '</button>').join('') + '</div>' : '') +
      (item === 'top_le' || item === 'spotlight' ? (songs.length ? '<span class="rs-lab">' + (item === 'top_le' ? 'Song or album' : 'Song') + '</span><div class="rs-songs" style="max-height:30dvh">' + songs.map((x) => '<button type="button" class="rs-song" data-t="' + esc(x.id) + '"><span>' + esc(x.title) + '</span></button>').join('') + '</div>' : '<p class="rs-msg">You need a song in Listen & Earn first.</p>') : '') +
      (item === 'spotlight' ? '<p class="rs-fine" style="text-align:left">' + (free ? 'You have ' + s.spotlight_credits + ' free spotlight' + (s.spotlight_credits > 1 ? 's' : '') + '. ' : '') + 'Every ' + (s.fans_per_spotlight || 5) + ' people who join with your invite link give you a free spotlight (' + Number(s.fans || 0) + ' so far).</p>' : '') +
      '<button type="button" class="rs-go" id="rxBuy">' + (free ? 'Use a free spotlight' : 'Pay ' + naira(it.price_kobo) + ' from your wallet') + '</button><p class="rs-msg" id="rxMsg" role="status"></p>' +
      (Number(s.balance_kobo) < it.price_kobo && !free ? '<button type="button" class="rx-link" id="rxAdd" style="margin:6px auto 0;display:block">＋ Add money</button>' : '') +
      '<p class="rs-fine">You have ' + naira(s.balance_kobo) + ' in your wallet.</p>';
    const paint = () => { box.querySelectorAll('[data-o]').forEach((b) => b.classList.toggle('on', b.dataset.o === opt)); box.querySelectorAll('[data-t]').forEach((b) => b.classList.toggle('on', b.dataset.t === target)); };
    box.querySelectorAll('[data-o]').forEach((b) => { b.onclick = () => { opt = b.dataset.o; paint(); }; });
    box.querySelectorAll('[data-t]').forEach((b) => { b.onclick = () => { target = b.dataset.t; paint(); }; });
    paint();
    const add = $('rxAdd'); if (add) add.onclick = () => { close(); setTimeout(() => S().addMoney && S().addMoney(), 250); };
    $('rxBuy').onclick = async () => {
      const go = $('rxBuy'), msg = $('rxMsg'); go.disabled = true; msg.textContent = '';
      try {
        const r = await call('dee_shop_buy', { p_item: item, p_target: target, p_option: opt });
        spent(); SHOP = null; paintShop(); if (item === 'top_le') loadBoost(true);
        if (item === 'premium') premium(true, Date.parse(r.until));
        S().done(box, ICON[item] || '✓', item === 'spotlight' ? 'Your song is in the spotlight' : item === 'withdraw_pass' ? 'You can withdraw today' : it.label + ' is on',
          item === 'spotlight' ? 'It plays in the music room at ' + fmtTime(r.first_play) + ', then twice more today.' :
          item === 'withdraw_pass' ? 'Go to Wallet and tap Withdraw.' : 'Until ' + until(r.until) + '.');
        if (item === 'withdraw_pass' && window.DeeArtistWalletLoad) window.DeeArtistWalletLoad();
      } catch (e) { go.disabled = false; msg.textContent = say(e); }
    };
  }

  // ---------- song and album pages ----------
  let actTok = 0;
  async function paintActions() {
    const d = $('leDetail'); if (!d || d.hidden) return;
    const card = d.querySelector('.ln-dcard'); if (!card) return;
    const album = d.dataset.album || '';
    const pb = $('leDPlay');
    const tracks = album ? [...d.querySelectorAll('.le-track[data-le-song]')].map((b) => ({ id: b.dataset.leSong, title: b.dataset.leTitle, artist: b.dataset.leArtist })) : [];
    const id = album || (pb && pb.dataset.leSong); if (!id) return;
    let w = $('rxActs');
    if (w && w.dataset.id === id && w.parentElement) return;
    if (w) w.remove();
    const first = album ? tracks[0] : { id, title: pb.dataset.leTitle, artist: pb.dataset.leArtist };
    if (!first || !first.id) return;
    w = document.createElement('div'); w.id = 'rxActs'; w.dataset.id = id;
    card.insertAdjacentElement('afterend', w);
    const tok = ++actTok;
    let x; try { x = await call('dee_song_extras', { p_song: first.id }); } catch (e) { x = missing(e) ? { lite: true } : {}; }   // lite: only the Gift button until the growth pack is installed
    if (tok !== actTok || !w.parentElement) return;
    const mine = !!x.mine;
    const fans = (x.top_fans || []);
    if (mine) {
      w.innerHTML = (x.verified ? '<div style="text-align:center"><span class="rx-vf"><i>✔</i>Verified artist</span></div>' : '') +
        '<div class="rx-acts own"><button type="button" data-a="boost">🚀 ' + (x.boosted_until ? 'Top until ' + esc(fmtTime(x.boosted_until)) : 'Put on top') + '</button>' +
        '<button type="button" data-a="spot">🔦 Spotlight</button><button type="button" data-a="card">📲 Share</button></div>' +
        '<p class="rx-fans">' + (Number(x.super_likes) ? '⭐ <b>' + x.super_likes + '</b> super likes' + (fans[0] ? ' · Top fan: <b>' + esc(fans[0].name) + '</b>' : '') : 'Super likes from fans show here.') + '</p>';
    } else if (x.lite) {
      w.innerHTML = '<div class="rx-acts" style="grid-template-columns:1fr"><button type="button" data-a="gift">🎁 Gift the artist<small>From ₦50</small></button></div>';
    } else {
      w.innerHTML = (x.verified ? '<div style="text-align:center"><span class="rx-vf"><i>✔</i>Verified artist</span></div>' : '') +
        '<div class="rx-acts"><button type="button" class="st" data-a="super">⭐ Super like<small>' + naira(x.price || 2000) + (Number(x.my_super_likes) ? ' · you ×' + x.my_super_likes : '') + '</small></button>' +
        '<button type="button" data-a="gift">🎁 Gift<small>From ₦50</small></button><button type="button" data-a="ded">💌 Dedicate<small>₦200</small></button></div>' +
        '<p class="rx-fans">' + (fans.length ? 'Top fans: ' + fans.slice(0, 3).map((f) => '<b>' + esc(f.me ? 'You' : f.name) + '</b> ⭐' + f.n).join(' · ') : 'Be the first to super like. The artist gets half.') + '</p>';
    }
    w.onclick = async (e) => {
      const b = e.target.closest('[data-a]'); if (!b) return;
      const a = b.dataset.a;
      if (a === 'gift') return S().gift && S().gift({ song: first.id, name: first.artist || 'the artist', title: first.title || '' });
      if (a === 'ded') return dedicate(album ? tracks : [first]);
      if (a === 'boost') return buy('top_le', id);
      if (a === 'spot') return buy('spotlight', first.id);
      if (a === 'card') return shareCanvas(statusCard({ kicker: 'New on ' + BRAND, big: first.title || 'My song', bigSize: 120, sub: 'Listen to it on ' + BRAND + ' and earn while you listen.', cta: 'Listen on ' + BRAND }), 'song.png', 'Listen on ' + BRAND + ': https://' + HOST);
      if (a === 'super') {
        if (album && tracks.length > 1) return superPick(tracks);
        return superLike(first.id, b);
      }
    };
  }
  async function superLike(song, btn) {
    if (btn) btn.disabled = true;
    try { await call('dee_super_like', { p_song: song }); spent(); toast('⭐ Super liked. The artist gets half.'); const w = $('rxActs'); if (w) { w.dataset.id = ''; } paintActions(); }
    catch (e) { toast(say(e)); }
    if (btn) btn.disabled = false;
  }
  function superPick(tracks) {
    const box = sheet('⭐ Super like a song', '<p class="rs-s">Pick a song from this album. Each super like is ₦20, and the artist gets half.</p><div class="rs-songs">' +
      tracks.map((t) => '<button type="button" class="rs-song" data-s="' + esc(t.id) + '"><span>' + esc(t.title || 'Track') + '</span></button>').join('') + '</div><p class="rs-msg" id="rxSM"></p>');
    box.querySelectorAll('[data-s]').forEach((b) => { b.onclick = async () => { b.disabled = true; try { await call('dee_super_like', { p_song: b.dataset.s }); spent(); b.classList.add('on'); $('rxSM').style.color = '#8fe3b5'; $('rxSM').textContent = '⭐ Super liked "' + (b.textContent || '') + '"'; } catch (e) { $('rxSM').style.color = ''; $('rxSM').textContent = say(e); } b.disabled = false; }; });
  }
  function dedicate(tracks) {
    let song = tracks[0].id;
    const box = sheet('💌 Dedicate a song', '<p class="rs-s">Send this song to someone special with your message. You get a link to send them on WhatsApp.</p>' +
      (tracks.length > 1 ? '<span class="rs-lab">Song</span><div class="rs-songs" style="max-height:24dvh">' + tracks.map((t) => '<button type="button" class="rs-song" data-s="' + esc(t.id) + '"><span>' + esc(t.title || 'Track') + '</span></button>').join('') + '</div>' : '') +
      '<label class="rs-lab" for="rxDT">To</label><input class="rs-in" id="rxDT" maxlength="40" placeholder="Their name">' +
      '<label class="rs-lab" for="rxDM">Your message</label><textarea class="rs-in" id="rxDM" maxlength="200" placeholder="Happy birthday! This one is for you."></textarea>' +
      '<button type="button" class="rs-go" id="rxDGo">Pay ₦200 and get the link</button><p class="rs-msg" id="rxDMsg" role="status"></p>');
    const paint = () => box.querySelectorAll('[data-s]').forEach((b) => b.classList.toggle('on', b.dataset.s === song));
    box.querySelectorAll('[data-s]').forEach((b) => { b.onclick = () => { song = b.dataset.s; paint(); }; }); paint();
    $('rxDGo').onclick = async () => {
      const to = $('rxDT').value.trim(), m = $('rxDM').value.trim(), go = $('rxDGo'), msg = $('rxDMsg');
      if (to.length < 2) { msg.textContent = 'Type their name.'; $('rxDT').focus(); return; }
      go.disabled = true; msg.textContent = '';
      try {
        const r = await call('dee_dedicate', { p_song: song, p_to: to, p_message: m || null }); spent();
        const url = location.origin + '/dedication.html?c=' + r.code;
        box.innerHTML = '<div class="rs-done"><div class="ck">💌</div><h3>Your dedication is ready</h3><p>Send this link to ' + esc(r.to) + '. They\'ll see your message and can play "' + esc(r.title) + '".</p></div>' +
          '<input class="rs-in" readonly value="' + esc(url) + '" style="margin-top:10px">' +
          '<button type="button" class="rs-go" id="rxDWa">Send on WhatsApp</button><button type="button" class="rx-share" id="rxDCard">📲 Post on my status</button>';
        $('rxDWa').onclick = () => wa('💌 ' + r.from + ' dedicated "' + r.title + '" to you on ' + BRAND + '. Open it: ' + url);
        $('rxDCard').onclick = () => shareCanvas(statusCard({ kicker: 'Dedicated to ' + r.to, big: '“' + r.title + '”', bigSize: 110, sub: m || 'This one is for you.', cta: 'Open it on ' + BRAND, link: url.replace(/^https?:\/\//, '') }), 'dedication.png', url);
      } catch (e) { go.disabled = false; msg.textContent = say(e); }
    };
  }

  // ---------- Top of Listen & Earn ----------
  let BOOST = new Set(), boostAt = 0;
  async function loadBoost(force) {
    if (!db() || (!force && Date.now() - boostAt < 120000)) return;
    boostAt = Date.now();
    try { const b = await call('dee_boosted'); BOOST = new Set((b || []).map(String)); if (window.DeeListenEarnRedraw && document.body.dataset.artistTab === 'listen') window.DeeListenEarnRedraw(); } catch (_) {}
  }
  window.RRBoost = (items) => {
    if (!BOOST.size || !Array.isArray(items)) return;
    const isB = (r) => BOOST.has(String(r.song_id)) || (r.tracks || []).some((t) => BOOST.has(String(t.song_id)));
    const top = items.filter(isB), rest = items.filter((r) => !isB(r));
    items.length = 0; top.concat(rest).forEach((r) => items.push(r));
  };
  function tagBoosted() {
    if (!BOOST.size) return;
    document.querySelectorAll('#leList [data-le-song]').forEach((b) => {
      if (b.querySelector('.rs-boost')) return;
      if (BOOST.has(String(b.dataset.leSong))) { const t = b.querySelector('b') || b; t.insertAdjacentHTML('beforeend', '<span class="rs-boost">Top</span>'); }
    });
  }

  // ---------- Home ----------
  let HOME = null, homeAt = 0;
  async function home(force) { if (!force && HOME && Date.now() - homeAt < 30000) return HOME; HOME = await call('dee_home_extras'); homeAt = Date.now(); if (HOME && HOME.free) premium(!!HOME.free.premium); return HOME; }
  function primeState(h) {
    const b = h && h.battle; const now = Date.now(), at = Date.parse(h.prime_at);
    if (b && b.status === 'live') return 'live';
    if (b && b.status === 'done' && b.day === (h.prime_at || '').slice(0, 10)) return 'done';
    return now < at ? 'soon' : now < at + 3600000 ? 'live' : 'done';
  }
  function cardAfter(id, anchor, cls) {
    let el = $(id);
    if (!el) { el = document.createElement('section'); el.id = id; el.className = cls || 'rx-card'; }
    if (anchor && anchor.parentElement && el.previousElementSibling !== anchor) anchor.insertAdjacentElement('afterend', el);
    return el;
  }
  async function paintHome(force) {
    const tab = $('tab-home'); if (!tab || !db()) return;
    let h; try { h = await home(force); } catch (e) { return; }
    let anchor = $('rsDay') || null;
    if (!anchor) { anchor = document.createElement('i'); anchor.id = 'rxAnchor'; anchor.hidden = true; if (!$('rxAnchor')) tab.insertBefore(anchor, tab.firstChild); else anchor = $('rxAnchor'); }
    // Prime time and tonight's battle
    const b = h.battle, st = primeState(h);
    const pr = cardAfter('rxPrime', anchor, 'rx-prime');
    pr.setAttribute('role', 'button'); pr.tabIndex = 0;
    pr.classList.toggle('live', st === 'live');
    const lead = b ? (b.a.votes === b.b.votes ? '' : (b.a.votes > b.b.votes ? b.a.title : b.b.title)) : '';
    pr.innerHTML = '<span class="ic">' + (st === 'done' && b && b.winner && b.winner !== 'tie' ? '🏆' : '⚔️') + '</span><span style="flex:1;min-width:0"><b>' +
      (st === 'live' ? 'Prime time is on now' : st === 'soon' ? 'Prime time at 8pm' : 'Tonight\'s battle is over') + '</b><small>' +
      (b ? (st === 'done' && b.winner && b.winner !== 'tie' ? '"' + esc(b.winner === 'a' ? b.a.title : b.b.title) + '" won with ' + Math.max(b.a.votes, b.b.votes) + ' votes' : '"' + esc(b.a.title) + '" vs "' + esc(b.b.title) + '"' + (lead ? ' · ' + esc(lead) + ' is leading' : '')) : 'The music room comes alive every night') +
      '</small></span><em>' + (st === 'done' ? 'See' : st === 'live' ? 'Join' : 'Vote') + '</em>';
    pr.onclick = () => { if (st === 'live' && window.DeeMusicRoom) { try { ctx().go('listen'); } catch (_) {} window.DeeMusicRoom.join(); setTimeout(battleSheet, 600); } else battleSheet(); };
    let last = pr;
    // Listening party coming up
    const p = (h.parties || [])[0];
    if (p) {
      const pc = cardAfter('rxParty', last);
      pc.innerHTML = '<div class="rx-h"><h3>🎉 Listening party</h3><span class="sub">' + esc(p.live ? 'On now' : fmtDay(p.starts_at)) + '</span></div><div class="sub" style="margin-top:4px">' + esc(p.title) + ' with ' + esc(p.artist) + ' · ' + p.tickets + ' going</div>' +
        '<div style="display:flex;gap:8px;margin-top:10px">' + (p.have || p.mine ? '<span class="rx-btn" style="cursor:default">✓ ' + (p.mine ? 'Your party' : 'You have a ticket') + '</span>' : '<button type="button" class="rx-btn gold" data-ticket="' + esc(p.id) + '">Get a ticket · ' + naira(p.price_kobo) + '</button>') + (p.live ? '<button type="button" class="rx-btn" data-join>Join the room</button>' : '') + '</div>';
      pc.onclick = (e) => { const t = e.target.closest('[data-ticket]'); if (t) ticket(p); if (e.target.closest('[data-join]') && window.DeeMusicRoom) { try { ctx().go('listen'); } catch (_) {} window.DeeMusicRoom.join(); } };
      last = pc;
    } else if ($('rxParty')) $('rxParty').remove();
    // Song of the day
    const sd = h.song_of_day;
    if (sd) {
      const sc = cardAfter('rxSotd', last);
      sc.innerHTML = '<div class="rx-h"><h3>Song of the day</h3><span class="sub">' + esc(sd.reason || '') + '</span></div><div class="rx-sotd"><span class="rx-art" id="rxSotdArt">🎵</span><span style="min-width:0"><b>' + esc(sd.title) + '</b><span>' + esc(sd.artist || '') + '</span></span><button type="button" class="rx-play" aria-label="Play the song of the day">▶</button></div>';
      sc.querySelector('.rx-play').onclick = () => openSong(sd.song_id);
      art(sd.song_id, sd.artwork, $('rxSotdArt'));
      last = sc;
    }
    // Favourites
    const fv = h.favorites || [];
    if (fv.length) {
      const fc = cardAfter('rxFav', last);
      fc.innerHTML = '<div class="rx-h"><h3>Your favourites</h3><span class="sub">' + fv.length + (fv.length === 1 ? ' song' : ' songs') + '</span></div><div class="rx-row">' +
        fv.slice(0, 15).map((f) => '<button type="button" class="rx-fav" data-song="' + esc(f.song_id) + '"><span class="rx-art" data-art="' + esc(f.song_id) + '">🎵</span><b>' + esc(f.title) + '</b><span>' + esc(f.artist || '') + '</span></button>').join('') + '</div>';
      fc.onclick = (e) => { const t = e.target.closest('[data-song]'); if (t) openSong(t.dataset.song); };
      fv.slice(0, 15).forEach((f) => art(f.song_id, f.artwork, fc.querySelector('[data-art="' + f.song_id + '"]')));
      last = fc;
    } else if ($('rxFav')) $('rxFav').remove();
    // Top listeners this week
    try {
      const w = await call('dee_listen_leaderboard_week', { p_limit: 5, p_weeks_ago: 0 });
      const ls = (w && w.listeners) || [];
      if (ls.length) {
        const tc = cardAfter('rxTop', last);
        const me = w.me || {};
        tc.innerHTML = '<div class="rx-h"><h3>Top listeners this week</h3><span class="sub">Resets Monday</span></div><div class="rx-top">' +
          ls.map((l, i) => '<div><i>' + (i + 1) + '</i><span class="' + (l.is_me ? 'me' : '') + '">' + esc(l.is_me ? 'You' : l.name) + '</span><em>' + l.listens + ' songs</em></div>').join('') + '</div>' +
          (me.rank && !ls.some((l) => l.is_me) ? '<p class="sub" style="margin:8px 0 0">You\'re #' + me.rank + ' of ' + me.listeners + ' with ' + me.listens + ' songs.</p>' : '');
        last = tc;
      }
    } catch (_) {}
    shareOnDay();
  }
  const ART = {};
  async function art(id, url, el) {
    if (!el) return;
    const put = (u) => { if (u) { el.style.backgroundImage = "url('" + String(u).replace(/'/g, '%27') + "')"; el.textContent = ''; } };
    if (url) return put(url);
    if (ART[id] !== undefined) return put(ART[id]);
    try { if (window.DeeListen && window.DeeListen.loadArts) { await window.DeeListen.loadArts([id]); ART[id] = window.DeeListen.art(id) || ''; put(ART[id]); } } catch (_) {}
  }
  function openSong(id) { if (window.DeeListenEarn && window.DeeListenEarn.openSong) window.DeeListenEarn.openSong(String(id)); else { try { ctx().go('listen'); } catch (_) {} } }
  function shareOnDay() {
    const d = $('rsDay'); if (!d || d.querySelector('.rx-share')) return;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'rx-share'; b.textContent = '📲 Share my day on WhatsApp status';
    b.onclick = () => { const big = (d.querySelector('.big') || {}).textContent || '₦0'; shareCanvas(statusCard({ kicker: 'I earned today on ' + BRAND, big, sub: 'Listening to new music, chatting in the music room and doing simple tasks.', cta: 'Join me on ' + BRAND }), 'my-day.png', 'I earned ' + big + ' today on ' + BRAND + '. Join me: https://' + HOST); };
    d.appendChild(b);
  }

  // ---------- song battle ----------
  async function battleSheet() {
    const box = sheet('⚔️ Song battle', '<p class="rs-s">Loading…</p>');
    let b; try { b = await call('dee_battle_now'); } catch (e) { box.innerHTML = '<p class="rs-msg">' + esc(say(e)) + '</p>'; return; }
    if (!b) { box.innerHTML = '<p class="rs-s">Tonight\'s battle is being picked. Check back soon.</p><button type="button" class="rs-go" data-rsx>OK</button>'; return; }
    const draw = () => {
      const tot = b.a.votes + b.b.votes, pa = tot ? Math.round(b.a.votes / tot * 100) : 50, open = b.status !== 'done';
      const side = (k, s) => '<div class="rx-side' + ((k === 'a' ? b.a.votes > b.b.votes : b.b.votes > b.a.votes) ? ' lead' : '') + '"><b>' + esc(s.title) + '</b><span>' + esc(s.artist || '') + '</span><div class="pc">' + (k === 'a' ? pa : 100 - pa) + '%</div><span>' + s.votes + (s.votes === 1 ? ' vote' : ' votes') + '</span><div class="mv">' + (s.mine ? 'You voted ' + s.mine + (s.mine === 1 ? ' time' : ' times') : '') + '</div>' +
        (open ? '<div class="vb"><button type="button" data-v="' + k + '" data-n="1">Vote ' + naira(b.price) + '</button><button type="button" data-v="' + k + '" data-n="5">×5 ' + naira(b.price * 5) + '</button></div>' : (b.winner === k ? '<div class="mv">🏆 Winner</div>' : '')) + '</div>';
      box.innerHTML = '<p class="rs-s">' + (b.status === 'done' ? 'This battle is over.' : b.status === 'live' ? 'It\'s on now in the music room. Voting closes at ' + esc(fmtTime(b.ends_at)) + '.' : 'Both songs play at 8pm in the music room. Voting closes at ' + esc(fmtTime(b.ends_at)) + '.') + ' Each artist gets half of the votes for their song.</p>' +
        '<div class="rx-bar"><i style="width:' + pa + '%"></i><i style="width:' + (100 - pa) + '%"></i></div><div class="rx-vs">' + side('a', b.a) + side('b', b.b) + '</div>' +
        '<p class="rs-msg" id="rxBM" role="status"></p><button type="button" class="rx-share" id="rxBShare">📲 Share the battle on WhatsApp</button>';
      box.querySelectorAll('[data-v]').forEach((x) => { x.onclick = async () => { x.disabled = true; try { b = await call('dee_battle_vote', { p_battle: b.id, p_side: x.dataset.v, p_votes: Number(x.dataset.n) }); spent(); draw(); homeAt = 0; } catch (e) { $('rxBM').textContent = say(e); x.disabled = false; } }; });
      $('rxBShare').onclick = () => shareCanvas(statusCard({ kicker: 'Song battle tonight at 8pm', big: b.a.title + ' vs ' + b.b.title, bigSize: 96, sub: 'Vote for your favourite in the ' + BRAND + ' music room.', cta: 'Vote on ' + BRAND }), 'battle.png', '⚔️ ' + b.a.title + ' vs ' + b.b.title + ' tonight at 8pm. Vote on ' + BRAND + ': https://' + HOST);
    };
    draw();
  }
  async function ticket(p) {
    const box = sheet('🎉 ' + p.title, '<p class="rs-s">' + esc(p.artist) + ' · ' + esc(fmtDay(p.starts_at)) + '. During the party the music room plays only ' + esc(p.artist) + '\'s songs, and only ticket holders can chat. The artist gets half of every ticket.</p>' +
      '<button type="button" class="rs-go" id="rxTGo">Get a ticket · ' + naira(p.price_kobo) + '</button><p class="rs-msg" id="rxTM" role="status"></p>');
    $('rxTGo').onclick = async () => { const go = $('rxTGo'); go.disabled = true; try { await call('dee_party_ticket', { p_party: p.id }); spent(); homeAt = 0; paintHome(true); S().done(box, '🎟️', 'You\'re going', 'We\'ll remind you 10 minutes before it starts.'); } catch (e) { go.disabled = false; $('rxTM').textContent = say(e); } };
  }

  // ---------- music room: battle and party bar ----------
  let roomAt = 0;
  async function paintRoom() {
    const room = $('rrRoom'); if (!room || room.hidden || !room.offsetParent && getComputedStyle(room).display === 'none') return;
    const row = room.querySelector('.rrr-now') || room.querySelector('.rrr-meta'); if (!row) return;
    let ev = $('rxRoomEv');
    if (!ev) { ev = document.createElement('div'); ev.id = 'rxRoomEv'; }
    if (ev.previousElementSibling !== row) row.insertAdjacentElement('afterend', ev);   // its own full-width row under "On air", not squeezed beside it
    if (Date.now() - roomAt < 25000 && ev.childElementCount) return;
    roomAt = Date.now();
    let h; try { h = await home(true); } catch (_) { return; }
    const out = [];
    const b = h.battle;
    if (b && b.status !== 'done') out.push('<div class="ev"><span>⚔️</span><span><b>' + esc(b.a.title) + ' vs ' + esc(b.b.title) + '</b><small>' + b.a.votes + ' – ' + b.b.votes + ' · ' + (b.status === 'live' ? 'on now' : 'at 8pm') + '</small></span><button type="button" data-ev="battle">Vote</button></div>');
    const p = (h.parties || []).find((x) => x.live);
    if (p) out.push('<div class="ev"><span>🎉</span><span><b>Listening party: ' + esc(p.artist) + '</b><small>' + (p.have || p.mine ? 'You can chat' : 'Only ticket holders can chat') + '</small></span>' + (p.have || p.mine ? '' : '<button type="button" data-ev="ticket">' + naira(p.price_kobo) + '</button>') + '</div>');
    ev.innerHTML = out.join('');
    ev.onclick = (e) => { const t = e.target.closest('[data-ev]'); if (!t) return; if (t.dataset.ev === 'battle') battleSheet(); else if (p) ticket(p); };
  }

  // ---------- gift cards ----------
  const GC_AMTS = [5000, 10000, 50000, 100000];
  async function giftcards(tab) {
    const box = sheet('🎁 Gift cards', '<div class="rs-seg" id="rxGS"><button type="button" data-g="buy">Buy</button><button type="button" data-g="mine">My cards</button></div><div id="rxGB"></div>');
    let mode = tab || 'buy';
    const show = () => { box.querySelectorAll('[data-g]').forEach((b) => b.classList.toggle('on', b.dataset.g === mode)); if (mode === 'buy') gcBuy($('rxGB')); else gcMine($('rxGB')); };
    box.querySelectorAll('[data-g]').forEach((b) => { b.onclick = () => { mode = b.dataset.g; show(); }; });
    show();
  }
  async function gcBuy(el) {
    let amt = 100000, design = 'gold', bal = 0;
    try { bal = Number((await S().summary(true)).spendable_kobo || 0); } catch (_) {}
    el.innerHTML = '<p class="rs-s">Send ' + BRAND + ' money to anyone. They add it with the code and spend it on gifts, song requests, Premium and more for free, or cash it out (' + BRAND + ' keeps 30%).</p>' +
      '<img class="rx-gc" id="rxGP" alt="Gift card preview">' +
      '<div class="rs-amts" id="rxGA">' + GC_AMTS.map((a) => '<button type="button" data-a="' + a + '">' + naira(a) + '</button>').join('') + '</div>' +
      '<div class="rx-opts" id="rxGD" style="grid-template-columns:repeat(4,minmax(0,1fr))">' + Object.keys(DESIGN).map((k) => '<button type="button" data-d="' + k + '" style="min-height:42px;font-size:12.5px">' + DESIGN[k][4] + '</button>').join('') + '</div>' +
      '<button type="button" class="rs-go" id="rxGW">Pay from wallet</button>' +
      '<button type="button" class="rx-share" id="rxGT" style="background:rgba(255,255,255,.06);color:#eef2fb">Pay with TURBO Pay</button><p class="rs-msg" id="rxGM" role="status"></p>';
    const paint = () => {
      el.querySelectorAll('[data-a]').forEach((b) => b.classList.toggle('on', Number(b.dataset.a) === amt));
      el.querySelectorAll('[data-d]').forEach((b) => b.classList.toggle('on', b.dataset.d === design));
      $('rxGP').src = giftCard({ amount: amt, design, code: 'RR-••••-••••' }).toDataURL('image/png');
      $('rxGW').textContent = 'Pay ' + naira(amt) + ' from wallet' + (bal < amt ? ' (you have ' + naira(bal) + ')' : '');
      $('rxGT').textContent = 'Pay ' + naira(amt + 5000) + ' with TURBO Pay (₦50 fee)';
    };
    el.querySelectorAll('[data-a]').forEach((b) => { b.onclick = () => { amt = Number(b.dataset.a); paint(); }; });
    el.querySelectorAll('[data-d]').forEach((b) => { b.onclick = () => { design = b.dataset.d; paint(); }; });
    paint();
    $('rxGW').onclick = async () => {
      const go = $('rxGW'); go.disabled = true; $('rxGM').textContent = '';
      try { const r = await call('dee_giftcard_buy', { p_amount_kobo: amt, p_design: design, p_pay: 'wallet' }); spent(); gcShow(el, r); }
      catch (e) { go.disabled = false; $('rxGM').textContent = say(e); }
    };
    $('rxGT').onclick = async () => {
      const go = $('rxGT'); go.disabled = true; $('rxGM').textContent = '';
      try {
        const g = await call('dee_giftcard_buy', { p_amount_kobo: amt, p_design: design, p_pay: 'turbo' });
        const { data: sd } = await db().auth.getSession(); const sess = sd && sd.session; if (!sess) throw new Error('Sign in again to continue.');
        const acc = (ctx() && ctx().account) || {}, n = amt / 100;
        const r = await fetch(String(window.DEE_SUPABASE_URL || '').replace(/\/$/, '') + '/functions/v1/flutterwave-initialize', {
          method: 'POST', headers: { 'Content-Type': 'application/json', apikey: window.DEE_SUPABASE_ANON_KEY, Authorization: 'Bearer ' + sess.access_token },
          body: JSON.stringify({ name: acc.display_name || BRAND + ' member', email: String(g.email || sess.user.email || acc.email || '').toLowerCase(),
            artist_email: sess.user.email || acc.email, artist_account_id: acc.id, artist_user_id: sess.user.id, source: 'artist_portal', country: acc.country || 'Nigeria', phone: acc.phone || '',
            service: 'Riseroom gift card', service_name: 'Riseroom gift card', service_slug: 'gift-card', package: 'Gift card ₦' + n.toLocaleString('en-NG'), package_name: 'Gift card ₦' + n.toLocaleString('en-NG'),
            custom_amount: n, package_amount: n, service_fee: 50, total_amount: n + 50, currency: 'NGN',
            details: 'Riseroom gift card\nGift card ID: ' + g.id + '\nAmount: ₦' + n.toLocaleString('en-NG'),
            payment_agreement_accepted: true, payment_agreement_version: 'DEE-PAYMENT-TERMS-2026-11-03-v1' }) });
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(d.error || d.message || 'Payment could not start.');
        const link = d.checkout_url || d.payment_link || d.link || (d.data && d.data.link), ref = d.tx_ref || d.reference || (d.data && (d.data.tx_ref || d.data.reference));
        if (!link || !ref) throw new Error('Payment could not start.');
        await call('dee_giftcard_attach', { p_id: g.id, p_reference: ref }).catch(() => {});
        close();
        const tp = { reference: ref, link, label: 'Gift card ' + naira(amt), returnTo: '/artist-portal?tab=wallet&giftcards=1' };
        tp.onClose = () => { setTimeout(() => giftcards('mine'), 400); };
        if (!(window.TurboPay && window.TurboPay.open(tp))) location.assign(link);
      } catch (e) { go.disabled = false; $('rxGM').textContent = say(e) + ' You have not been charged.'; }
    };
  }
  function gcShow(el, r) {
    const c = giftCard({ amount: r.amount_kobo, design: r.design, code: r.code, from: r.from });
    el.innerHTML = '<p class="rs-s" style="color:#8fe3b5">Your gift card is ready, and the code is in your email too. Send it to someone. They add it in Wallet with "Have a gift card or code?"</p><img class="rx-gc" alt="Gift card ' + esc(r.code) + '" src="' + c.toDataURL('image/png') + '">' +
      '<button type="button" class="rs-go" id="rxGWa">Send on WhatsApp</button><button type="button" class="rx-share" id="rxGSave" style="background:rgba(255,255,255,.06);color:#eef2fb">Save the picture</button>';
    const text = '🎁 A ' + naira(r.amount_kobo) + ' ' + BRAND + ' gift card for you! Code: ' + r.code + '. Add it at https://' + HOST + '/redeem.html?c=' + r.code;
    $('rxGWa').onclick = () => shareCanvas(c, 'gift-card.png', text).then(() => {}, () => wa(text));
    $('rxGSave').onclick = () => { const a = document.createElement('a'); a.href = c.toDataURL('image/png'); a.download = 'gift-card-' + r.code + '.png'; a.click(); };
  }
  async function gcMine(el) {
    el.innerHTML = '<p class="rs-s">Loading…</p>';
    let l; try { l = await call('dee_my_giftcards'); } catch (e) { el.innerHTML = '<p class="rs-msg">' + esc(say(e)) + '</p>'; return; }
    el.innerHTML = l.length ? '<div class="rx-gcl">' + l.map((g) => '<div class="row"><span>' + naira(g.amount_kobo) + ' · ' + esc((DESIGN[g.design] || DESIGN.gold)[4]) + '<small>' +
      (g.status === 'used' ? 'Used by ' + esc(g.used_by || 'someone') : g.status === 'unpaid' ? 'Waiting for payment' : 'Not used yet') + '</small></span>' +
      (g.code ? '<button type="button" class="rx-btn" data-show="' + esc(g.code) + '" data-amt="' + g.amount_kobo + '" data-d="' + esc(g.design) + '"><code>' + esc(g.code) + '</code></button>' : '') + '</div>').join('') + '</div>'
      : '<p class="rs-s">You haven\'t bought a gift card yet.</p>';
    el.querySelectorAll('[data-show]').forEach((b) => { b.onclick = () => gcShow(el, { code: b.dataset.show, amount_kobo: Number(b.dataset.amt), design: b.dataset.d }); });
  }
  function redeem(code) {
    const box = sheet('Add a gift card or code', '<p class="rs-s">Type the code from your gift card. The money goes to your added money: use it for gifts, song requests, Premium and more.</p>' +
      '<input class="rs-in" id="rxRC" placeholder="RR-ABCD-2345" autocapitalize="characters" autocomplete="off" value="' + esc(code || '') + '" style="text-transform:uppercase;letter-spacing:2px;font-weight:800">' +
      '<button type="button" class="rs-go" id="rxRGo">Add to my wallet</button><p class="rs-msg" id="rxRM" role="status"></p>');
    $('rxRGo').onclick = async () => {
      const go = $('rxRGo'); go.disabled = true; $('rxRM').textContent = '';
      try { const r = await call('dee_giftcard_redeem', { p_code: $('rxRC').value }); spent(); if (window.DeeArtistWalletLoad) window.DeeArtistWalletLoad(); S().done(box, '🎁', naira(r.amount_kobo) + ' added', 'From ' + r.from + '. Spend it in ' + BRAND + ' for free' + (r.cashable ? ', or cash it out from your Wallet (we keep ' + (r.fee_pct || 30) + '%).' : '.')); if (window.RRFans && window.RRFans.cash) window.RRFans.cash(true); }
      catch (e) { go.disabled = false; $('rxRM').textContent = say(e); }
    };
  }
  function paintWalletBits() {
    const t = document.querySelector('#rsWallet .rs-tiles');
    if (t && !t.querySelector('[data-rx="gc"]')) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'rs-tile'; b.dataset.rx = 'gc'; b.style.gridColumn = '1 / -1';
      b.innerHTML = '<span class="e">🎁</span><b>Gift cards</b><small>Send ' + BRAND + ' money to a friend, from ₦50</small>';
      b.onclick = (e) => { e.stopPropagation(); giftcards('buy'); };
      t.appendChild(b);
    }
    const hero = $('dwHero');
    if (hero && !$('rxRedeem')) {
      const a = document.createElement('button'); a.type = 'button'; a.id = 'rxRedeem'; a.className = 'rx-link'; a.textContent = '🎁 Have a gift card or code?';
      a.onclick = () => redeem('');
      const note = $('walletMinNote'); (note || hero.lastElementChild).insertAdjacentElement('afterend', a);
    }
  }
  async function buyPass() {
    try { const r = await call('dee_shop_buy', { p_item: 'withdraw_pass' }); spent(); return r; }
    catch (e) { if (/already have a pass/i.test(String(e && e.message))) return { ok: true }; throw e; }
  }

  // ---------- keep everything in place ----------
  let busy = false; const tried = {};
  const due = (k, ms) => { if (Date.now() - (tried[k] || 0) < (ms || 30000)) return false; tried[k] = Date.now(); return true; };
  function sweep() {
    if (busy || !db() || !(ctx() && ctx().user)) return;
    busy = true;
    setTimeout(() => {
      busy = false;
      const tab = document.body.dataset.artistTab || '';
      if ((tab === 'home' || !tab) && $('tab-home') && !$('rxPrime') && due('h')) paintHome(false);
      if ((tab === 'home' || !tab) && $('rsDay') && !$('rsDay').querySelector('.rx-share')) shareOnDay();
      if ((tab === 'home' || !tab) && $('rxPrime') && $('rsDay') && $('rxPrime').previousElementSibling !== $('rsDay') && !$('rxAnchor')) $('rsDay').insertAdjacentElement('afterend', $('rxPrime'));
      if (tab === 'profile' && !$('rxShop') && due('s')) paintShop();
      if (tab === 'wallet') paintWalletBits();
      if (tab === 'listen') { paintActions(); tagBoosted(); }
      if ($('rrRoom') && due('r', 25000)) paintRoom();
    }, 200);
  }
  let lastTab = '';
  function onTab() {
    const tab = document.body.dataset.artistTab || '';
    if (tab === lastTab) return; lastTab = tab;
    if (tab === 'home') paintHome(true);
    if (tab === 'profile') { SHOP = null; paintShop(); }
    if (tab === 'listen') loadBoost(false);
  }
  (function start(n) {
    if (!(ctx() && ctx().db && ctx().user && document.body && window.RRSpend && window.RRSpend.sheet)) { setTimeout(() => start(n + 1), n < 200 ? 250 : 1500); return; }
    new MutationObserver(sweep).observe(document.body, { childList: true, subtree: true });
    new MutationObserver(onTab).observe(document.body, { attributes: true, attributeFilter: ['data-artist-tab'] });
    onTab(); sweep(); loadBoost(true);
    document.addEventListener('rr:spent', () => { SHOP = null; homeAt = 0; });
    const q = new URLSearchParams(location.search);
    if (q.get('redeem')) setTimeout(() => { try { ctx().go('wallet'); } catch (_) {} redeem(q.get('redeem') === '1' ? '' : q.get('redeem')); }, 900);
    if (q.get('giftcards')) setTimeout(() => giftcards('mine'), 900);
    if (q.get('battle')) setTimeout(battleSheet, 900);
    setInterval(() => { if (document.hidden) return; const tab = document.body.dataset.artistTab || 'home'; if (tab === 'home') paintHome(true); if ($('rrRoom')) paintRoom(); }, 60000);
  })(0);

  window.RRShop = { buy, giftcards, redeem, battleSheet, dedicate, buyPass, statusCard, giftCard, shareCanvas, paintHome, paintShop };
})();
