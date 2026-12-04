/* DEE RECORDS: All campaigns page in the Artist Portal.
   Lists every song the artist has submitted, with paid listens used, the campaign limit,
   and whether the campaign is complete. Shows active and finished campaigns together. */
(function () {
  var ctx = function () { return window.DeePortalCtx; };
  var db = function () { return ctx() && ctx().db; };
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  var box = function () { return document.getElementById('allCampaigns'); };

  function bar(used, limit, done) {
    var pct = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;
    return '<div style="height:6px;border-radius:99px;background:rgba(255,255,255,.08);overflow:hidden;margin:8px 0 0">' +
      '<i style="display:block;height:100%;width:' + pct + '%;background:' + (done ? '#7fd99a' : '#d9b65d') + '"></i></div>';
  }

  function card(r, limit) {
    var used = Number(r.paid_listens) || 0;
    var done = limit > 0 && (!!r.earn_limit_reached_at || used >= limit);
    var tag = done ? 'Complete' : (r.status === 'approved' ? 'Active' : 'In review');
    var tagColor = done ? '#7fd99a' : (r.status === 'approved' ? '#d9b65d' : '#9aa6b8');
    var label = done ? used + (limit > 0 ? '/' + limit : '') + ' paid listens' : (limit > 0 ? used + '/' + limit + ' paid listens' : used + ' paid listens');
    return '<article style="padding:14px 16px;margin:0 0 10px;border:1px solid rgba(255,255,255,.08);border-radius:16px;background:rgba(255,255,255,.03)">' +
      '<div style="display:flex;justify-content:space-between;gap:10px;align-items:center">' +
      '<strong style="font-size:15px">' + esc(r.song_title || 'Song') + '</strong>' +
      '<span style="font-size:12px;font-weight:700;color:' + tagColor + '">' + esc(tag) + '</span></div>' +
      '<div class="p-small" style="margin-top:4px;opacity:.85">' + esc(label) + '</div>' +
      (limit > 0 && r.status === 'approved' ? bar(used, limit, done) : '') +
      '</article>';
  }

  async function paint() {
    var el = box();
    if (!el || !db()) return;
    try {
      var u = await db().auth.getUser();
      var uid = u && u.data && u.data.user && u.data.user.id;
      if (!uid) { el.textContent = 'Sign in to see your campaigns.'; return; }

      var lim = await db().rpc('dee_song_listen_limit');
      var limit = (!lim.error && typeof lim.data === 'number') ? lim.data : 10;

      var res = await db().from('dee_artist_portal_submissions')
        .select('id,song_title,status,paid_listens,earn_limit_reached_at,created_at')
        .eq('auth_user_id', uid)
        .order('created_at', { ascending: false });
      if (res.error) { el.textContent = 'Campaigns could not load. Please try again.'; return; }

      var rows = res.data || [];
      if (!rows.length) { el.textContent = 'You have no campaigns yet. Submit a song to start one.'; return; }

      var active = rows.filter(function (r) {
        var used = Number(r.paid_listens) || 0;
        var done = limit > 0 && (!!r.earn_limit_reached_at || used >= limit);
        return !done;
      });
      var finished = rows.filter(function (r) { return active.indexOf(r) === -1; });

      var html = '';
      if (active.length) html += '<p class="p-small" style="font-weight:700;color:#d9b65d;margin:0 0 8px">Active</p>' + active.map(function (r) { return card(r, limit); }).join('');
      if (finished.length) html += '<p class="p-small" style="font-weight:700;color:#d9b65d;margin:14px 0 8px">Complete</p>' + finished.map(function (r) { return card(r, limit); }).join('');
      html += '<p class="p-small" style="opacity:.75;margin-top:10px">' + (limit > 0 ? 'Each song earns ' + limit + ' paid listens. Songs stay in Listen &amp; Earn after their campaign completes.' : 'There is no limit on paid listens: your approved songs keep getting paid listens for as long as they stay in Listen &amp; Earn.') + '</p>';
      el.innerHTML = html;
    } catch (e) {
      el.textContent = 'Campaigns could not load. Please try again.';
    }
  }

  function start() {
    paint();
    var t = document.getElementById('tab-campaigns');
    if (t) new MutationObserver(function () { if (!t.hidden) paint(); }).observe(t, { attributes: true, attributeFilter: ['hidden'] });
    window.setInterval(function () { if (!document.hidden) paint(); }, 60000);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
