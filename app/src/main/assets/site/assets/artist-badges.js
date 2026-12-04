/* Artist portal: unread badges.
   - Header bell and Community tab show how many updates you have not checked yet.
   - Opening Updates (the bell) lists community alerts, then clears them. Nothing else clears the badge. */
(() => {
  'use strict';
  const db = () => (window.DeePortalCtx && window.DeePortalCtx.db) || null;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (n) => (n > 9 ? '9+' : String(n));

  const setBadge = (el, n) => {
    if (!el) return;
    const text = fmt(n);
    if (el.textContent !== text) el.textContent = text;
    if (el.hidden !== !n) el.hidden = !n;
  };

  const paintCommunityTab = (n) => {
    document.querySelectorAll('[data-tab="community"]').forEach((btn) => {
      btn.style.position = 'relative';
      let b = btn.querySelector('.comm-badge');
      if (!b) {
        b = document.createElement('span');
        b.className = 'comm-badge';
        b.setAttribute('aria-label', 'New community activity');
        btn.appendChild(b);
      }
      setBadge(b, n);
    });
  };

  const userId = async (d) => {
    const { data } = await d.auth.getSession();
    return (data && data.session && data.session.user && data.session.user.id) || null;
  };

  // Count = community alerts not yet checked + Updates not yet read.
  const refresh = async () => {
    ensureTools();
    try {
      const d = db();
      if (!d) return;
      const uid = await userId(d);
      if (!uid) return;
      const [c, n] = await Promise.all([
        d.rpc('dee_community_unread_count'),
        d.from('dee_artist_notifications').select('id', { count: 'exact', head: true }).eq('auth_user_id', uid).is('read_at', null)
      ]);
      const community = Number(c && c.data) || 0;
      const updates = (n && typeof n.count === 'number') ? n.count : 0;
      paintCommunityTab(community);
      const bell = document.getElementById('headerBellCount');
      if (bell) bell.setAttribute('data-unread-badge', '');
      setBadge(bell, community + updates);
      setBadge(document.querySelector('.ap-nav-item[data-tab="notifications"] .ap-count'), community + updates);
      setCountText(community + updates);
    } catch (_) { /* badges are optional */ }
  };

  const KIND = {
    request: 'sent you a connection request',
    follow: 'started following you',
    comment: 'commented on your post',
    like: 'liked your post'
  };

  // Opening Updates: show community alerts (unread ones marked), then clear everything.
  const checkUpdates = async () => {
    const d = db();
    if (!d) return;
    try {
      const uid = await userId(d);
      if (!uid) return;
      const { data: rows } = await d.rpc('dee_my_community_alerts', { p_limit: 30 });
      renderAlerts(Array.isArray(rows) ? rows : []);
      await d.rpc('dee_mark_community_read');
      await d.from('dee_artist_notifications').update({ read_at: new Date().toISOString() }).eq('auth_user_id', uid).is('read_at', null);
      paintCommunityTab(0);
      setBadge(document.getElementById('headerBellCount'), 0);
      setTimeout(refresh, 800);
    } catch (_) { /* keep badge if the check failed */ }
  };

  const renderAlerts = (rows) => {
    const page = document.getElementById('tab-notifications');
    if (!page) return;
    let box = document.getElementById('communityAlerts');
    if (!box) {
      box = document.createElement('div');
      box.id = 'communityAlerts';
      box.className = 'comm-alerts';
      const list = document.getElementById('notificationList');
      if (list) list.parentNode.insertBefore(box, list); else page.appendChild(box);
    }
    if (!rows.length) { box.innerHTML = '<p class="comm-alerts-empty">No community activity yet.</p>'; return; }
    box.innerHTML = '<div class="comm-alerts-head">Community</div>' + rows.map((r) => {
      const when = r.created_at ? new Date(r.created_at).toLocaleString('en-NG', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Lagos' }) : '';
      const unread = !r.read_at;
      return '<div class="comm-alert' + (unread ? ' new' : '') + '"><span class="comm-alert-dot" aria-hidden="true"></span>' +
        '<div><b>' + esc(r.actor_name || 'An artist') + '</b> ' + esc(KIND[r.kind] || 'interacted with you') + '<div class="comm-alert-when">' + esc(when) + '</div></div></div>';
    }).join('');
  };

  const st = document.createElement('style');
  st.textContent = [
    '.comm-badge{position:absolute;top:2px;right:calc(50% - 22px);min-width:18px;height:18px;padding:0 5px;border-radius:999px;background:#d9b65d;color:#15110a;font-size:11px;font-weight:800;display:inline-grid;place-items:center;line-height:1;box-shadow:0 0 0 2px var(--bg)}',
    '.comm-badge[hidden]{display:none!important}',
    '.comm-alerts{display:grid;gap:8px;margin:0 0 14px}',
    '.comm-alerts-head{font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#f3dc9a;margin-top:4px}',
    '.comm-alerts-empty{color:rgba(255,255,255,.55);font-size:14px;margin:0}',
    '.comm-alert{display:flex;gap:10px;align-items:flex-start;padding:12px 14px;border-radius:14px;background:var(--panel2);border:1px solid rgba(216,180,90,.14);font-size:14px}',
    '.comm-alert.new{border-color:rgba(216,180,90,.55);box-shadow:0 0 14px rgba(216,180,90,.18)}',
    '.comm-alert-dot{flex:0 0 8px;width:8px;height:8px;margin-top:6px;border-radius:50%;background:transparent}',
    '.comm-alert.new .comm-alert-dot{background:#f3dc9a;box-shadow:0 0 8px rgba(243,220,154,.8)}',
    '.comm-alert-when{font-size:12px;color:rgba(255,255,255,.5);margin-top:2px}'
  ].join('');
  document.head.appendChild(st);

  const setCountText = (n) => {
    const el = document.getElementById('updCount');
    if (el) el.textContent = n ? n + ' new' : 'Nothing new';
  };

  // Read all / Clear bar at the top of Updates.
  const loadAlerts = async () => {
    const d = db();
    if (!d) return;
    const { data } = await d.rpc('dee_my_community_alerts', { p_limit: 30 });
    renderAlerts(Array.isArray(data) ? data : []);
  };

  // Show the change at once, then save it. The screen is not waited on.
  const showRead = () => {
    document.querySelectorAll('#notificationList button').forEach((b) => { if (/mark as read/i.test(b.textContent || '')) b.remove(); });
    document.querySelectorAll('#notificationList *').forEach((el) => {
      el.childNodes.forEach((n) => { if (n.nodeType === 3 && n.nodeValue.trim() === 'New') n.nodeValue = ' Read'; });
    });
    document.querySelectorAll('#communityAlerts .comm-alert.new').forEach((el) => el.classList.remove('new'));
    const c = document.getElementById('updCount'); if (c) c.textContent = 'Nothing new';
    paintCommunityTab(0);
    setBadge(document.getElementById('headerBellCount'), 0);
  };

  const readAll = async () => {
    const d = db();
    if (!d) return;
    showRead();
    try {
      const uid = await userId(d);
      if (!uid) return;
      await d.rpc('dee_mark_community_read');
      await d.from('dee_artist_notifications').update({ read_at: new Date().toISOString() }).eq('auth_user_id', uid).is('read_at', null);
      document.dispatchEvent(new Event('dee:artist'));
    } catch (_) { /* the screen already shows it; the next refresh corrects it */ }
  };

  const clearAll = async () => {
    const d = db();
    if (!d) return;
    const box = document.getElementById('communityAlerts');
    if (box) box.innerHTML = '<p class="comm-alerts-empty">No community activity yet.</p>';
    const list = document.getElementById('notificationList');
    if (list) list.innerHTML = '<p class="p-muted">No updates right now.</p>';
    const c = document.getElementById('updCount'); if (c) c.textContent = 'Nothing new';
    setBadge(document.getElementById('headerBellCount'), 0);
    paintCommunityTab(0);
    document.dispatchEvent(new Event('dee:artist'));
    const { error } = await d.rpc('dee_clear_my_alerts');
    if (error) { const tab = document.querySelector('[data-tab="notifications"]'); if (tab) tab.click(); }
  };

  const ensureTools = () => {
    const page = document.getElementById('tab-notifications');
    if (!page || document.getElementById('updTools')) return;
    const bar = document.createElement('div');
    bar.id = 'updTools';
    bar.className = 'upd-tools';
    bar.innerHTML = '<span class="upd-count" id="updCount" aria-live="polite"></span>' +
      '<span class="upd-btns"><button type="button" class="upd-btn" data-upd="readall">Read all</button>' +
      '<button type="button" class="upd-btn danger" data-upd="clear">Clear</button></span>';
    const anchor = document.getElementById('communityAlerts') || document.getElementById('notificationList');
    if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(bar, anchor); else page.appendChild(bar);
    bar.addEventListener('click', async (e) => {
      const b = e.target.closest && e.target.closest('[data-upd]');
      if (!b) return;
      b.disabled = true;
      try { if (b.dataset.upd === 'readall') await readAll(); else await clearAll(); }
      catch (_) { /* keep the list as it is */ }
      finally { b.disabled = false; }
    });
  };

  const st2 = document.createElement('style');
  st2.textContent = [
    '.upd-tools{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;margin:14px 0 10px}',
    '.upd-count{font-size:13px;font-weight:700;letter-spacing:.04em;color:#f3dc9a;padding:6px 12px;border-radius:999px;border:1px solid rgba(216,180,90,.4)}',
    '.upd-btns{display:flex;gap:8px}',
    '.upd-btn{min-height:36px;padding:6px 14px;border-radius:999px;border:1px solid rgba(216,180,90,.45);background:rgba(216,180,90,.12);color:#f3dc9a;font:inherit;font-weight:700;font-size:13px;cursor:pointer;transition:transform .15s ease,background .15s ease}',
    '.upd-btn:hover{background:rgba(216,180,90,.24)}',
    '.upd-btn:active{transform:scale(.94)}',
    '.upd-btn:disabled{opacity:.55;cursor:wait}',
    '.upd-btn.danger{border-color:rgba(255,130,130,.4);color:#ff9b9b;background:rgba(255,130,130,.08)}',
    '@media (prefers-reduced-motion:reduce){.upd-btn{transition:none}}'
  ].join('');
  document.head.appendChild(st2);

  refresh();
  setInterval(refresh, 30000);

  // Presence: tell the server this artist is active, so messages can show Active now.
  const beat = async () => { const d = db(); if (!d) return; try { if (await userId(d)) await d.rpc('dee_heartbeat'); } catch (_) { /* presence is optional */ } };
  beat();
  setInterval(() => { if (document.visibilityState === 'visible') beat(); }, 60000);

  // Opening Updates is what checks them.
  document.addEventListener('click', (e) => {
    const go = e.target.closest && e.target.closest('[data-go-tab="notifications"],[data-tab="notifications"],#headerBell');
    if (go) setTimeout(checkUpdates, 150);
  });
  document.addEventListener('dee:community-changed', refresh);
  document.addEventListener('dee:artist', refresh);

  // One owner for the bell: the portal hands its count updates to us instead of writing the bell itself.
  // (Before, both wrote it in turn, so the number flickered and the bell kept reloading.)
  let soon = null;
  window.DeeBadges = { refresh: () => { clearTimeout(soon); soon = setTimeout(refresh, 400); } };
})();
