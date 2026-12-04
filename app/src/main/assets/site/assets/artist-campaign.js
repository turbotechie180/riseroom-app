/* DEE RECORDS: compact campaign progress, shown inside Recent activity on the artist home.
   A submitted song earns its artist a set number of paid listens (the limit, set by DEE RECORDS).
   Each row shows how many are used and ticks when the campaign is finished. */
(function () {
  var ctx = function () { return window.DeePortalCtx; };
  var db = function () { return ctx() && ctx().db; };
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };

  function card() {
    var sec = document.getElementById('apRecent');
    if (!sec) return null;
    var el = document.getElementById('campaignCard');
    if (!el) {
      el = document.createElement('div');
      el.id = 'campaignCard';
      el.style.cssText = 'margin:0 0 12px';
      var head = sec.querySelector('.artist-section-heading');
      if (head && head.nextSibling) sec.insertBefore(el, head.nextSibling);
      else sec.appendChild(el);
    }
    return el;
  }

  var title = '';
  var note = function (t) { return '<div class="p-small" style="margin:0 0 8px;opacity:.8">' + t + '</div>'; };

  function bar(used, limit, done) {
    var pct = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;
    return '<div style="height:5px;border-radius:99px;background:rgba(255,255,255,.08);overflow:hidden;margin:4px 0 0">' +
      '<i style="display:block;height:100%;width:' + pct + '%;background:' + (done ? '#7fd99a' : '#d9b65d') + '"></i></div>';
  }

  // Returns true once the card has loaded, false when the login or database is not ready yet.
  async function paint() {
    var el = card();
    if (!el || !db()) return false;
    try {
      var u = await db().auth.getUser();
      var uid = u && u.data && u.data.user && u.data.user.id;
      if (!uid) return false;

      var lim = await db().rpc('dee_song_listen_limit');
      var limit = (!lim.error && typeof lim.data === 'number') ? lim.data : 10;

      var res = await db().from('dee_artist_portal_submissions')
        .select('id,song_title,status,paid_listens,earn_limit_reached_at')
        .eq('auth_user_id', uid)
        .order('created_at', { ascending: false });
      if (res.error) return false;
      var rows = (res.data || []).filter(function (r) {
        var used = Number(r.paid_listens) || 0;
        var done = !!r.earn_limit_reached_at || (limit > 0 && used >= limit);
        return (r.status === 'approved' || used > 0) && !done;
      });
      if (!rows.length) { el.innerHTML = note('No active campaigns right now. Finished campaigns are under All campaigns.'); return true; }

      el.innerHTML = title + rows.map(function (r) {
        var used = Number(r.paid_listens) || 0;
        var done = !!r.earn_limit_reached_at || (limit > 0 && used >= limit);
        var label = done ? '✓ Complete' : (limit > 0 ? used + '/' + limit + ' paid listens' : used + ' paid listens');
        return '<div style="padding:7px 0;border-top:1px solid rgba(255,255,255,.07)">' +
          '<div style="display:flex;justify-content:space-between;gap:8px;align-items:center;font-size:14px">' +
          '<b>' + esc(r.song_title || 'Song') + '</b>' +
          '<span class="p-small" style="' + (done ? 'color:#7fd99a;font-weight:700' : '') + '">' + esc(label) + '</span>' +
          '</div>' +
          (limit > 0 ? bar(used, limit, done) : '') +
          '</div>';
      }).join('') + note('Each song earns ' + (limit > 0 ? limit : 'no limit') + ' paid listens. It stays in Listen &amp; Earn.');
      return true;
    } catch (e) {
      return false;
    }
  }

  // Retry quickly after login so the card appears straight away, then refresh every minute.
  function start() {
    var tries = 0;
    (function go() {
      tries++;
      paint().then(function (ok) { if (!ok && tries < 60) setTimeout(go, 400); });
    })();
    window.setInterval(function () { if (!document.hidden) paint(); }, 60000);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
