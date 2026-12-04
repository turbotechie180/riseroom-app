/* DEE RECORDS: one Listen & Earn helper shared by the listener and artist portals.
   - loadArts(db, ids): song cover art from the song-preview function (cached per page)
   - art(id): cover URL already loaded for a song, or ''
   - leaderboard(db, tab, period): today's or this week's board from the database
   Loaded before artist-listen-earn.js. Nothing here plays audio or pays anyone. */
(function () {
  var cache = {};

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  async function loadArts(db, ids) {
    var need = (ids || []).filter(function (id) { return id && !(id in cache); });
    if (!need.length || !db) return cache;
    try {
      var s = await db.auth.getSession();
      var token = s && s.data && s.data.session && s.data.session.access_token;
      if (!token) return cache;
      for (var i = 0; i < need.length; i += 60) {
        var chunk = need.slice(i, i + 60);
        var res = await fetch(window.DEE_SUPABASE_URL + '/functions/v1/song-preview?arts=' +
          chunk.map(encodeURIComponent).join(','), {
          headers: { Authorization: 'Bearer ' + token, apikey: window.DEE_SUPABASE_ANON_KEY }
        });
        if (!res.ok) break; // older function without artwork: keep the placeholder tiles
        var out = await res.json().catch(function () { return {}; });
        var map = out.arts || {};
        chunk.forEach(function (id) { cache[id] = map[id] || ''; });
      }
    } catch (e) { /* artwork is optional */ }
    return cache;
  }

  async function leaderboard(db, tab, period) {
    if (!db) return null;
    if (period === 'week') {
      var w = await db.rpc('dee_listen_leaderboard_week', { p_limit: 50, p_weeks_ago: 0 });
      return w.error ? null : w.data;
    }
    var t = await db.rpc('dee_listen_leaderboard_today', { p_limit: 50 });
    return t.error ? null : t.data;
  }

  window.DeeListen = {
    loadArts: loadArts,
    art: function (id) { return cache[id] || ''; },
    leaderboard: leaderboard,
    esc: esc
  };
})();
