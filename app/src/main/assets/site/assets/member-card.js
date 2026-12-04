/* Riseroom member card: tap a commenter to see who they are and what they have done on Riseroom
   (songs listened, tasks done, songs released, member since). Each person can hide this in Profile.
   Light motion only, because the portal is used every day. */
(() => {
  'use strict';
  const ctx = () => window.DeePortalCtx;
  const db = () => ctx() && ctx().db;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const since = (iso) => { const d = new Date(iso); return isNaN(d) ? '' : MONTHS[d.getMonth()] + ' ' + d.getFullYear(); };
  const howLong = (iso) => {
    const days = Math.floor((Date.now() - new Date(iso)) / 86400000);
    if (!(days >= 0)) return '';
    if (days < 1) return 'joined today';
    if (days < 7) return days + (days === 1 ? ' day' : ' days');
    if (days < 60) return Math.floor(days / 7) + (days < 14 ? ' week' : ' weeks');
    if (days < 730) return Math.floor(days / 30) + ' months';
    return Math.floor(days / 365) + ' years';
  };
  const day = (d) => { const x = new Date(d + 'T12:00:00'); return isNaN(x) ? '' : x.getDate() + ' ' + MONTHS[x.getMonth()]; };
  const num = (n) => Number(n || 0).toLocaleString('en-NG');
  const safeUrl = (u) => { try { const x = new URL(u); return x.protocol === 'https:' ? x.href : ''; } catch (e) { return ''; } };

  const CSS = '#mcSheet{position:fixed;inset:0;z-index:2147483500;display:flex;align-items:flex-end;justify-content:center;background:rgba(3,6,12,.6)}' +
    '#mcSheet[hidden]{display:none}' +
    '.mc-panel{width:min(520px,100%);max-height:88vh;overflow:auto;padding:12px 18px calc(22px + env(safe-area-inset-bottom,0px));border-radius:24px 24px 0 0;background:linear-gradient(180deg,#1d2b3a,#141f2b);border:1px solid rgba(217,182,93,.22);border-bottom:0;color:#eef2f8;animation:mcUp .22s ease-out}' +
    '@keyframes mcUp{from{transform:translateY(24px);opacity:.6}to{transform:none;opacity:1}}' +
    '@media(prefers-reduced-motion:reduce){.mc-panel{animation:none}}' +
    '.mc-grab{width:40px;height:4px;border-radius:4px;background:rgba(255,255,255,.18);margin:0 auto 14px}' +
    '.mc-top{display:flex;align-items:center;gap:14px}' +
    '.mc-av{flex:none;width:64px;height:64px;border-radius:50%;display:grid;place-items:center;font-size:26px;font-weight:700;color:#0e1420;background-size:cover;background-position:center;overflow:hidden;box-shadow:0 0 0 2px rgba(217,182,93,.45)}' +
    '.mc-name{margin:0;font-size:20px;font-weight:700;line-height:1.2;overflow-wrap:anywhere}' +
    '.mc-sub{margin:3px 0 0;font-size:13px;color:#a9b4c4}' +
    '.mc-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:18px 0 0}' +
    '.mc-stat{padding:12px 8px;border-radius:14px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.07);text-align:center}' +
    '.mc-stat b{display:block;font-size:22px;line-height:1.1;color:#f2d27a}' +
    '.mc-stat span{display:block;margin-top:4px;font-size:11.5px;line-height:1.25;color:#a9b4c4}' +
    '.mc-h{margin:18px 0 6px;font-size:12px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:#d9b65d}' +
    '.mc-recent{list-style:none;margin:0;padding:0}' +
    '.mc-recent li{display:flex;justify-content:space-between;gap:10px;padding:8px 0;border-bottom:1px solid rgba(255,255,255,.06);font-size:14px}' +
    '.mc-recent li:last-child{border-bottom:0}' +
    '.mc-recent em{font-style:normal;color:#a9b4c4;font-size:12.5px;white-space:nowrap}' +
    '.mc-private{display:flex;gap:10px;align-items:flex-start;margin:18px 0 0;padding:12px 14px;border-radius:14px;background:rgba(255,255,255,.04);font-size:14px;color:#cfd6e2}' +
    '.mc-private svg{flex:none;width:18px;height:18px;margin-top:1px}' +
    '.mc-note{margin:12px 0 0;font-size:12.5px;color:#a9b4c4}' +
    '.mc-row{display:flex;gap:10px;margin-top:18px}' +
    '.mc-row button{flex:1;min-height:46px;border-radius:999px;font:inherit;font-weight:700;font-size:14px;cursor:pointer}' +
    '.mc-go{border:0;background:#c9a24a;color:#17130a}' +
    '.mc-x{border:1px solid rgba(255,255,255,.18);background:transparent;color:#eef2f8}' +
    '.mc-muted{padding:22px 0;text-align:center;color:#a9b4c4;font-size:14px}' +
    '.mc-sw{display:flex;align-items:center;justify-content:space-between;gap:14px}' +
    '.mc-sw p{margin:4px 0 0;font-size:13px;color:#a9b4c4}' +
    '.mc-toggle{position:relative;flex:none;width:52px;height:30px;border-radius:30px;border:0;background:#3a4656;cursor:pointer;transition:background-color .2s}' +
    '.mc-toggle::after{content:"";position:absolute;top:3px;left:3px;width:24px;height:24px;border-radius:50%;background:#fff;transition:transform .2s}' +
    '.mc-toggle[aria-checked="true"]{background:#c9a24a}' +
    '.mc-toggle[aria-checked="true"]::after{transform:translateX(22px)}' +
    '.mc-toggle:disabled{opacity:.5}';
  let styled = false;
  const css = () => { if (styled) return; styled = true; const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s); };
  const LOCK = '<svg viewBox="0 0 24 24" fill="none" stroke="#d9b65d" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';

  // Photo first, then the animated avatar they chose, then their first letter.
  function paintAvatar(el, name, url, style, size) {
    const u = safeUrl(url);
    if (u) { el.textContent = ''; el.style.backgroundImage = 'url("' + u.replace(/"/g, '%22') + '")'; el.style.color = 'transparent'; return; }
    if (style && window.DeeAvatars) { window.DeeAvatars.paint(el, { dee_avatar_style: style }, name || '', size); return; }
    el.textContent = String(name || '?').trim().charAt(0).toUpperCase() || '?';
  }

  let sheet = null, lastFocus = null;
  function close() { if (!sheet) return; sheet.hidden = true; document.body.style.overflow = ''; if (lastFocus && lastFocus.focus) lastFocus.focus(); }
  function ensureSheet() {
    css();
    if (sheet) return sheet;
    sheet = document.createElement('div');
    sheet.id = 'mcSheet'; sheet.hidden = true;
    sheet.innerHTML = '<div class="mc-panel" role="dialog" aria-modal="true" aria-label="Member card"><div class="mc-grab" aria-hidden="true"></div><div id="mcBody"></div></div>';
    sheet.addEventListener('click', (e) => { if (e.target === sheet || e.target.closest('.mc-x')) close(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && sheet && !sheet.hidden) close(); });
    document.body.appendChild(sheet);
    return sheet;
  }

  async function open(commentId, hint) {
    const s = ensureSheet(), body = s.querySelector('#mcBody');
    lastFocus = document.activeElement;
    hint = hint || {};
    body.innerHTML = '<div class="mc-top"><span class="mc-av" id="mcAv"></span><div><p class="mc-name">' + esc(hint.name || 'Member') + '</p><p class="mc-sub">Loading…</p></div></div>';
    paintAvatar(body.querySelector('#mcAv'), hint.name, hint.url, hint.style, 64);
    s.hidden = false; document.body.style.overflow = 'hidden';
    let d;
    try {
      const r = await db().rpc('dee_comment_member_card', { p_comment: String(commentId) });
      if (r.error) throw r.error;
      d = r.data || {};
    } catch (e) {
      body.innerHTML = '<p class="mc-muted">This profile card is not available right now.</p><div class="mc-row"><button type="button" class="mc-x">Close</button></div>';
      body.querySelector('.mc-x').focus();
      return;
    }
    const name = d.name || hint.name || 'Member';
    let html = '<div class="mc-top"><span class="mc-av" id="mcAv"></span><div><p class="mc-name">' + esc(name) + (d.is_me ? ' <span style="font-size:13px;color:#a9b4c4;font-weight:600">(you)</span>' : '') + '</p>' +
      '<p class="mc-sub">' + (d.visible && d.joined ? 'Member since ' + esc(since(d.joined)) + ' · ' + esc(howLong(d.joined)) : 'Riseroom member') + '</p></div></div>';
    if (d.visible) {
      html += '<div class="mc-stats">' +
        '<div class="mc-stat"><b>' + num(d.listens) + '</b><span>songs listened</span></div>' +
        '<div class="mc-stat"><b>' + num(d.tasks) + '</b><span>tasks done</span></div>' +
        '<div class="mc-stat"><b>' + num(d.songs) + '</b><span>songs released</span></div></div>';
      const rec = Array.isArray(d.recent) ? d.recent : [];
      if (rec.length) html += '<p class="mc-h">Recently listened</p><ul class="mc-recent">' + rec.map((x) => '<li><span>' + esc(x.title || 'Song') + '</span><em>' + esc(day(x.on)) + '</em></li>').join('') + '</ul>';
      if (d.is_me && d.private) html += '<p class="mc-note">Your activity is hidden from other people. Only you can see this. You can change it in Profile.</p>';
    } else {
      html += '<div class="mc-private">' + LOCK + '<span>' + esc(name) + ' keeps their Riseroom activity private.</span></div>';
    }
    const canProfile = d.artist_id && typeof window.DeeOpenProfile === 'function';
    html += '<div class="mc-row">' + (canProfile ? '<button type="button" class="mc-go" id="mcGo">View profile</button>' : '') + '<button type="button" class="mc-x">Close</button></div>';
    body.innerHTML = html;
    paintAvatar(body.querySelector('#mcAv'), name, d.avatar_url, d.avatar_style, 64);
    const go = body.querySelector('#mcGo');
    if (go) go.addEventListener('click', () => { close(); window.DeeOpenProfile(d.artist_id); });
    (go || body.querySelector('.mc-x')).focus();
  }

  // Privacy switch in the Profile tab
  async function privacyCard() {
    const tab = document.getElementById('tab-profile');
    if (!tab || document.getElementById('mcPrivacy') || !db()) return;
    css();
    const c = document.createElement('section');
    c.className = 'ap-card'; c.id = 'mcPrivacy';
    c.innerHTML = '<div class="mc-sw"><div><strong>Show my activity</strong><p>When on, people who tap your name in comments see when you joined, songs you listened to and tasks you did.</p></div>' +
      '<button type="button" class="mc-toggle" role="switch" aria-checked="true" aria-label="Show my activity to other people" disabled></button></div><p class="mc-note" id="mcPrivMsg" role="status"></p>';
    const anchor = document.getElementById('apAvCard');
    if (anchor && anchor.parentNode === tab) anchor.insertAdjacentElement('afterend', c); else tab.appendChild(c);
    const t = c.querySelector('.mc-toggle'), msg = c.querySelector('#mcPrivMsg');
    try {
      const r = await db().rpc('dee_my_activity_visibility');
      if (r.error) throw r.error;
      t.setAttribute('aria-checked', String(r.data !== false)); t.disabled = false;
    } catch (e) { c.remove(); return; }
    t.addEventListener('click', async () => {
      const next = t.getAttribute('aria-checked') !== 'true';
      t.disabled = true;
      try {
        const r = await db().rpc('dee_set_activity_visibility', { p_show: next });
        if (r.error) throw r.error;
        t.setAttribute('aria-checked', String(next));
        msg.textContent = next ? 'Your activity is visible.' : 'Your activity is now private.';
      } catch (e) { msg.textContent = 'Could not save. Try again.'; }
      t.disabled = false;
    });
  }
  let tries = 0;
  const boot = setInterval(() => { tries++; if (db() && document.getElementById('tab-profile')) { clearInterval(boot); privacyCard(); } else if (tries > 60) clearInterval(boot); }, 500);

  window.DeeMemberCard = { open, paintAvatar };
})();
