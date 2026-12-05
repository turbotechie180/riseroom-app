/* Riseroom app by TURBO: Discover, song pages, likes and comments.
   Uses the same songs, likes and comments as the website. */
(function () {
  'use strict';
  var A = window.RRApp;
  if (!A) return;
  var SB = A.SB, IC = A.IC, esc = A.esc, $ = A.$, PL = A.player;
  function S() { return A.state(); }
  var D = { q: '', genre: 'All', song: null, likes: {}, comments: {}, replyTo: null };

  function ago(iso) {
    var m = Math.round((Date.now() - new Date(iso)) / 60000);
    if (m < 1) return 'just now'; if (m < 60) return m + 'm';
    var h = Math.round(m / 60); if (h < 24) return h + 'h';
    return Math.round(h / 24) + 'd';
  }
  function artStyle(s) { var u = PL.art(s.song_id); return u ? 'background-image:url(\'' + esc(u) + '\')' : 'background:' + A.artFor(s.song_id); }
  function title(s) { return s.song_title || s.title || 'Song'; }
  function artist(s) { return s.artist_name || s.display_name || 'Riseroom artist'; }
  function isNew(s) { return s.created_at && (Date.now() - new Date(s.created_at)) < 7 * 864e5; }

  // ---------- Likes ----------
  async function likeStats(id) {
    if (D.likes[id]) return D.likes[id];
    var d = await A.soft(SB.rpc('dee_song_like_stats', { p_song: String(id) }));
    D.likes[id] = { liked: !!(d && d.liked), total: Number(d && d.total || 0) };
    return D.likes[id];
  }
  async function toggleLike(id) {
    var cur = D.likes[id] || { liked: false, total: 0 }, want = !cur.liked;
    D.likes[id] = { liked: want, total: Math.max(0, cur.total + (want ? 1 : -1)) };
    A.paint(true);
    try { navigator.vibrate && navigator.vibrate(15); } catch (_) {}
    var r = await SB.rpc('dee_song_toggle_like', { p_song: String(id), p_like: want });
    if (r.error) { D.likes[id] = cur; A.paint(true); return A.toast('Couldn\'t save your like. Try again.'); }
    if (r.data) D.likes[id] = { liked: !!r.data.liked, total: Number(r.data.total || 0) };
    if (want) A.toast('Saved to your favourites');
    A.paint(true);
  }

  // Like / comments / share row (also shown under the Listen & Earn player)
  A.view('songActions', function (s) {
    var id = s.song_id, l = D.likes[id];
    if (!l) likeStats(id).then(function () { A.paint(true); });
    var c = D.comments[id];
    return '<div class="sact"><button class="press' + (l && l.liked ? ' on' : '') + '" data-like="' + esc(id) + '" aria-label="Like">' + (l && l.liked ? IC.heartOn : IC.heart) + '<span>' + (l ? l.total : '') + '</span></button>' +
      '<button class="press" data-song="' + esc(id) + '" aria-label="Comments">' + IC.chat + '<span>' + (c ? c.length : 'Comments') + '</span></button>' +
      '<button class="press" data-sshare="' + esc(id) + '" aria-label="Share">' + IC.share + '<span>Share</span></button></div>';
  });

  // ---------- Discover ----------
  A.view('discover', function () {
    var songs = PL.songs();
    if (!songs) { PL.load(); return A.head('Discover') + A.skel(5); }
    var genres = ['All'];
    songs.forEach(function (s) { var g = String(s.genre || '').trim(); if (g && genres.indexOf(g) < 0 && genres.length < 12) genres.push(g); });
    var q = D.q.toLowerCase();
    var list = songs.filter(function (s) {
      return (D.genre === 'All' || String(s.genre || '') === D.genre) && (!q || (title(s) + ' ' + artist(s)).toLowerCase().indexOf(q) >= 0);
    });
    var fresh = songs.filter(isNew).slice(0, 12);
    if (!fresh.length) fresh = songs.slice(0, 10);
    var cur = PL.current(), playing = PL.playing();
    return A.head('Discover') +
      '<div class="search">' + IC.search + '<input id="dq" type="search" placeholder="Search songs or artists" value="' + esc(D.q) + '" autocomplete="off"></div>' +
      (q ? '' : '<section><div class="between"><h2 style="font-size:18px">New this week</h2></div><div class="hscroll">' + fresh.map(function (s) {
        return '<button class="tile press" data-song="' + esc(s.song_id) + '"><span class="tart" style="' + artStyle(s) + '">' + (PL.art(s.song_id) ? '' : esc(A.initials(title(s)))) + (cur && cur.song_id === s.song_id && playing ? '<span class="eqb"><i></i><i></i><i></i></span>' : '') + '</span><b class="ellip">' + esc(title(s)) + '</b><span class="muted small ellip">' + esc(artist(s)) + '</span></button>';
      }).join('') + '</div></section>') +
      '<div class="pills">' + genres.map(function (g) { return '<button class="pill" data-genre="' + esc(g) + '" aria-pressed="' + (D.genre === g) + '">' + esc(g) + '</button>'; }).join('') + '</div>' +
      '<section class="card" style="padding:8px">' + (list.length ? list.slice(0, 80).map(function (s) {
        var on = cur && cur.song_id === s.song_id;
        return '<div class="song' + (on ? ' on' : '') + '"><button class="art press" style="' + artStyle(s) + '" data-play="' + esc(s.song_id) + '" aria-label="Play ' + esc(title(s)) + '">' + (on && playing ? '<span class="eqb"><i></i><i></i><i></i></span>' : PL.art(s.song_id) ? '' : esc(A.initials(title(s)))) + '</button>' +
          '<button class="grow" data-song="' + esc(s.song_id) + '" style="text-align:left"><b class="ellip">' + esc(title(s)) + '</b><span class="muted small ellip">' + esc(artist(s)) + (s.genre ? ' · ' + esc(s.genre) : '') + '</span></button>' +
          (PL.earned(s.song_id) ? '<span class="tag live">Earned</span>' : '<b style="color:var(--gold);font-size:13px">+₦10</b>') + '</div>';
      }).join('') : '<p class="empty">No songs match. Try another search.</p>') + '</section>';
  }, function () {
    var songs = PL.songs(); if (songs) PL.loadArts(songs.slice(0, 80).map(function (s) { return s.song_id; }));
    var dq = $('dq');
    if (dq) dq.oninput = function () { D.q = dq.value; var pos = dq.selectionStart; A.paint(true); var n = $('dq'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (_) {} } };
  });

  // ---------- Song page with comments ----------
  // Streams and views for the release page
  D.stats = D.stats || {}; D.viewed = D.viewed || {};
  async function loadStats(id) {
    D.stats[id] = D.stats[id] || { loading: true };
    if (!D.viewed[id]) { D.viewed[id] = 1; try { await SB.rpc('dee_song_view', { p_song: String(id) }); } catch (_) {} }
    var r = await SB.rpc('dee_song_stats', { p_song: String(id) });
    D.stats[id] = r.error ? { failed: true } : (r.data || {});
    A.paint(true);
  }
  function fmtN(n) { n = Number(n) || 0; return n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : n >= 1e3 ? (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'K' : String(n); }
  function statsRow(id) {
    var st = D.stats[id];
    if (!st) loadStats(id);
    if (!st || st.loading) return '<div class="relstats"><div class="skel" style="height:64px;border-radius:16px"></div><div class="skel" style="height:64px;border-radius:16px"></div><div class="skel" style="height:64px;border-radius:16px"></div></div>';
    if (st.failed) return '';
    var cell = function (n, l) { return '<div><b>' + fmtN(n) + '</b><span>' + l + '</span></div>'; };
    return '<div class="relstats">' + cell(st.streams, 'Streams') + cell(st.listeners, 'Listeners') + cell(st.views, 'Views') + '</div>';
  }
  async function loadComments(id) {
    var r = await SB.rpc('dee_song_comments_thread', { p_song: String(id), p_limit: 150 });
    if (r.error) {
      var f = await SB.rpc('dee_song_comments_list', { p_song: String(id), p_limit: 150 });
      D.comments[id] = f.error ? [] : (f.data || []);
      D.rich = false;
    } else { D.comments[id] = r.data || []; D.rich = true; }
    try { var au = await SB.rpc('dee_comment_authors', { p_song: String(id) }); if (!au.error && au.data) { D.authors = D.authors || {}; D.authors[id] = au.data; } } catch (_) {}
    // level badges for everyone in the thread
    try {
      var ids = {}; (D.comments[id] || []).forEach(function (c) { var w = c.author_artist_id || c.artist_id || c.author_id || c.auth_user_id || c.user_id || ((D.authors || {})[id] || {})[c.id]; if (w) ids[w] = 1; });
      var list = Object.keys(ids);
      if (list.length) { var lv = await SB.rpc('dee_member_levels', { p_ids: list }); if (!lv.error && lv.data) { D.levels = D.levels || {}; Object.assign(D.levels, lv.data); } }
    } catch (_) {}
    if (S().route === 'song' && D.song === id) A.paint(true);
  }
  A.view('song', function () {
    var songs = PL.songs() || [], s = songs.find(function (x) { return String(x.song_id) === String(D.song); });
    if (!s) {
      // Songs still loading (for example right after a reload): wait for them instead of saying it's missing
      if (!songs.length || PL.loading && PL.loading()) { if (PL.load) PL.load(true); return A.head('Release', true) + '<div class="rel"><div class="skel" style="height:190px;border-radius:22px"></div><div class="skel" style="height:44px;border-radius:12px"></div><div class="skel" style="height:44px;border-radius:12px"></div></div>'; }
      return A.head('Release', true) + '<div class="tempty"><b>This song isn\'t in Listen &amp; Earn right now</b><span>It may have finished its campaign or been taken down.</span><button class="btn gold press" data-go="earn" style="margin-top:8px">Find more songs</button></div>';
    }
    var cur = PL.current(), playingThis = cur && cur.song_id === s.song_id && PL.playing();
    var cs = D.comments[s.song_id];
    if (!cs) loadComments(s.song_id);
    var when = function (c) { var t = Date.parse(c.created_at || ''); return isNaN(t) ? 0 : t; };
    // Newest comments first; replies stay oldest-first under their comment so the conversation reads in order
    var roots = (cs || []).filter(function (c) { return !c.parent_id; }).sort(function (a, b) { return when(b) - when(a); });
    var replies = function (id) { return (cs || []).filter(function (c) { return c.parent_id === id; }).sort(function (a, b) { return when(a) - when(b); }); };
    return A.head('Release', true) +
      '<div class="rel">' + (window.__rrSOD === String(s.song_id) ? '<div class="sodtag">★ Song of the day</div>' : '') + PL.block(s) + statsRow(s.song_id) + linkRow(s) + actRow(s) +
        '<button class="btn superlike press" data-super="' + esc(s.song_id) + '" data-title="' + esc(title(s)) + '"><span class="slstar">★</span> Super like this song <span class="slprice">₦20</span></button>' + '</div>' +
      '<section class="card" id="comments"><h2>Comments' + (cs ? ' · ' + cs.length : '') + '</h2>' +
        (cs == null ? A.skel(2) : roots.length ? (D.cOpen
          ? '<div class="clist">' + roots.map(function (c) { return comment(c, replies(c.id)); }).join('') + '</div><button type="button" class="cmore" data-cmore="0">Show less</button>'
          : roots.slice(0, 2).map(function (c) { return comment(c, replies(c.id)); }).join('') + (roots.length > 2 ? '<button type="button" class="cmore" data-cmore="1">View all ' + cs.length + ' comments</button>' : ''))
          : '<p class="muted" style="margin:0">No comments yet. Be the first.</p>') +
      '<form id="cForm" class="replybar">' + (D.replyTo ? '<span class="replying">Replying to ' + esc(D.replyTo.name) + ' <button type="button" id="cCancel" aria-label="Cancel reply">×</button></span>' : '') +
        '<textarea class="input" id="cText" rows="1" maxlength="500" placeholder="' + (D.replyTo ? 'Write a reply' : 'Add a comment') + '"></textarea><button class="btn gold press" id="cGo" style="width:auto;padding:0 18px" aria-label="Post">' + IC.send + '</button></form></section>';
  }, function () {
    var s = (PL.songs() || []).find(function (x) { return String(x.song_id) === String(D.song); });
    if (s) PL.loadArts([s.song_id]);
    loadLinks();
    var f = $('cForm'); if (!f) return;
    document.querySelectorAll('[data-cmore]').forEach(function (b) { b.onclick = function () { D.cOpen = b.dataset.cmore === '1'; A.paint(true); if (!D.cOpen) { var c = $('comments'); if (c) c.scrollIntoView({ block: 'start' }); } }; });
    var cc = $('cCancel'); if (cc) cc.onclick = function () { D.replyTo = null; A.paint(true); };
    var ta = $('cText'); if (ta) ta.oninput = function () { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 120) + 'px'; };
    f.onsubmit = async function (e) {
      e.preventDefault();
      var t = String($('cText').value || '').trim(); if (!t) return;
      var b = $('cGo'); b.disabled = true;
      var r = D.rich !== false ? await SB.rpc('dee_song_comment_post', { p_song: String(D.song), p_body: t, p_parent: D.replyTo ? D.replyTo.id : null }) : { error: { code: 'PGRST202' } };
      if (r.error && !D.replyTo) r = await SB.rpc('dee_song_comment_add', { p_song: String(D.song), p_body: t });
      b.disabled = false;
      if (r.error) return A.toast(A.safeMsg(r.error));
      D.replyTo = null; loadComments(D.song);
    };
  });
  // Listen on Spotify, Audiomack and YouTube (when the song has those links)
  var LINKS = null, linksBusy = false;
  function norm(v) { return String(v || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, ''); }
  function safeUrl(u) { u = String(u || '').trim(); return /^https:\/\/[^\s"'<>]+$/i.test(u) ? u : ''; }
  function loadLinks() {
    if (LINKS || linksBusy) return; linksBusy = true;
    try { LINKS = JSON.parse(sessionStorage.getItem('rr-links') || 'null'); } catch (_) {}
    if (LINKS) return;
    var map = {};
    function add(t, o) { var k = norm(t); if (!k || !o) return; var e = map[k] || (map[k] = {}); ['spotify_url', 'audiomack_url', 'youtube_url'].forEach(function (f) { var u = safeUrl(o[f]); if (u && !e[f]) e[f] = u; }); }
    Promise.all([
      A.soft(SB.from('dee_public_releases').select('*').eq('is_published', true).limit(500)).then(function (d) { (d || []).forEach(function (r) { add(r.title, r); }); }),
      A.soft(SB.from('dee_link_pages').select('*').eq('kind', 'release').eq('is_visible', true).limit(500)).then(function (d) { (d || []).forEach(function (p) { add(p.match_name, p.platform_links || {}); }); })
    ]).then(function () { LINKS = map; linksBusy = false; try { sessionStorage.setItem('rr-links', JSON.stringify(map)); } catch (_) {} if (S().route === 'song') A.paint(); });
  }
  function linksFor(s) {
    var out = {}, e = (LINKS || {})[norm(title(s))] || {};
    var soc = s.social_links; if (typeof soc === 'string') { try { soc = JSON.parse(soc); } catch (_) { soc = []; } }
    (Array.isArray(soc) ? soc : []).forEach(function (x) { if (x && x.type && safeUrl(x.url)) out[x.type] = safeUrl(x.url); });
    ['spotify', 'audiomack', 'youtube'].forEach(function (k) { var u = safeUrl(s[k + '_url']) || e[k + '_url']; if (u) out[k] = u; });
    return out;
  }
  var BRAND = { spotify: ['Spotify', '#1DB954', '<path d="M7 9.5c3.5-1 7.5-.6 10.5 1M7.5 12.8c3-.8 6-.4 8.5 1M8 16c2.4-.6 4.6-.3 6.5.8"/><circle cx="12" cy="12" r="10"/>'],
    audiomack: ['Audiomack', '#FFA200', '<path d="M3 14l3-4 3 6 3-9 3 7 3-4 3 4"/>'],
    youtube: ['YouTube', '#FF0000', '<rect x="2.5" y="5" width="19" height="14" rx="4"/><path d="M10 9l5 3-5 3z" fill="currentColor"/>'] };
  function linkRow(s) {
    var L = linksFor(s), keys = ['spotify', 'audiomack', 'youtube'].filter(function (k) { return L[k]; });
    if (!keys.length) return '';
    return '<div class="lnks" aria-label="Listen to the full song">' + keys.map(function (k) {
      return '<a class="lnk press" href="' + esc(L[k]) + '" target="_blank" rel="noopener" style="--b:' + BRAND[k][1] + '"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + BRAND[k][2] + '</svg>' + BRAND[k][0] + '</a>';
    }).join('') + '</div>';
  }
  // Profile of anyone who comments: name, followers, Follow, and their songs
  function openProfile(id) {
    A.openSheet('<div class="pf"><div class="skel" style="height:90px;border-radius:20px"></div><div class="skel" style="height:60px;border-radius:16px"></div></div>');
    Promise.all([A.soft(SB.rpc('dee_artist_public_profile', { p_artist_id: id })), A.soft(SB.rpc('dee_member_listened', { p_artist_id: id }))]).then(function (rr) {
      var pr = rr[0], heard = Array.isArray(rr[1]) ? rr[1] : [];
      var a = (pr && pr.artist) || {}, songs = (pr && pr.songs) || [];
      if (!pr || !a) { A.openSheet('<p class="empty">This profile isn\'t available.</p><button class="btn ghost" data-close>Close</button>'); return; }
      var name = a.name || 'Riseroom member', n = Number(a.followers || 0);
      var all = PL.songs() || [];
      A.openSheet('<div class="pf">' +
        '<div class="pfhead"><span class="av pfav">' + (a.avatar_url && /^https:\/\//.test(a.avatar_url) ? '<img alt="" src="' + esc(a.avatar_url) + '">' : esc(A.initials(name))) + '</span>' +
        '<div class="grow"><h2 style="margin:0">' + esc(name) + '</h2><span class="muted small">' + esc([a.genre, a.country].filter(Boolean).join(' · ') || 'Riseroom member') + '</span></div></div>' +
        '<div class="pfstats"><div><b>' + n.toLocaleString('en-NG') + '</b><span>' + (n === 1 ? 'Follower' : 'Followers') + '</span></div><div><b>' + songs.length + '</b><span>Songs</span></div></div>' +
        (a.is_me ? '' : '<button class="btn ' + (a.following ? 'dark' : 'gold') + ' press" id="pfFollow">' + (a.following ? 'Following' : 'Follow') + '</button>') +
        '<h3 style="margin:6px 0 0">Songs</h3>' +
        (songs.length ? songs.map(function (x) {
          var inEarn = all.some(function (y) { return String(y.song_id) === String(x.song_id); });
          return '<button class="cardrow press pfsong"' + (inEarn ? ' data-song="' + esc(x.song_id) + '"' : ' disabled') + '><span class="art" style="' + (PL.art(x.song_id) ? 'background-image:url(\'' + esc(PL.art(x.song_id)) + '\')' : 'background:' + A.artFor(x.song_id)) + '"></span><span class="grow"><b class="ellip">' + esc(x.song_title || 'Untitled') + '</b><span class="muted small">' + esc(x.genre || '') + '</span></span>' + (inEarn ? A.IC.chev : '') + '</button>';
        }).join('') : '<p class="muted" style="margin:0">No approved songs yet.</p>') +
        (heard.length ? '<h3 style="margin:6px 0 0">Recently listened to</h3>' + heard.map(function (x) {
          var inEarn = all.some(function (y) { return String(y.song_id) === String(x.song_id); });
          return '<button class="cardrow press pfsong"' + (inEarn ? ' data-song="' + esc(x.song_id) + '"' : ' disabled') + '><span class="art" style="' + (PL.art(x.song_id) ? 'background-image:url(\'' + esc(PL.art(x.song_id)) + '\')' : 'background:' + A.artFor(x.song_id)) + '"></span><span class="grow"><b class="ellip">' + esc(x.song_title || 'Song') + '</b><span class="muted small ellip">' + esc(x.artist_name || '') + '</span></span>' + (inEarn ? IC.chev : '') + '</button>';
        }).join('') : '') +
        '<button class="btn ghost" data-close>Close</button></div>');
      var f = $('pfFollow'); if (f) f.onclick = async function () {
        f.disabled = true;
        try { await A.rpc('dee_toggle_follow', { p_artist_id: id, p_follow: !a.following }); openProfile(id); }
        catch (e) { f.disabled = false; A.toast(A.safeMsg(e)); }
      };
    });
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-profile]'); if (b) { e.preventDefault(); e.stopPropagation(); openProfile(b.dataset.profile); return; }
    var sg = e.target.closest && e.target.closest('.pf [data-song]'); if (sg) { A.closeSheet(); }
  }, true);

  // Super like: ₦20 from your super-like credit or wallet; the artist gets half
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-super]'); if (!b) return;
    var id = b.dataset.super, t = b.dataset.title || 'this song';
    A.openSheet('<div class="done" style="gap:12px"><span class="rwtrophy" style="font-size:44px">★</span><h2>Super like “' + esc(t) + '”?</h2><p class="muted" style="margin:0;line-height:1.5">₦20 from your wallet. Half goes straight to the artist, and they see you as a top fan.</p><button class="btn gold press" id="slGo">Super like · ₦20</button><button class="btn ghost" data-close>Not now</button></div>');
    $('slGo').onclick = async function () {
      var g = $('slGo'); g.disabled = true; g.innerHTML = '<span class="spin"></span>Sending…';
      try { await A.rpc('dee_super_like', { p_song: id }); A.closeSheet(); A.toast('★ Super liked! The artist gets half.'); if (window.RRRewards) window.RRRewards.load(true); S().loadedAt = 0; A.loadAll(true); }
      catch (err) { g.disabled = false; g.textContent = 'Super like · ₦20'; A.toast(A.safeMsg(err)); }
    };
  });
  window.rrSongId = function () { return D.song || ''; };
  window.rrSetSong = function (id) { D.song = String(id); D.cOpen = false; window.rrArtFirst = String(id); };
  window.rrOpenSong = function (id, replace) { D.song = String(id); D.cOpen = false; window.rrArtFirst = String(id); PL.loadArts([id]); if (PL.prep) PL.prep(id); D.replyTo = null; if (replace && S().route === 'song') { A.paint(); window.scrollTo(0, 0); if (A.syncHash) A.syncHash(); } else A.go('song'); };

  function actRow(s) {
    var id = s.song_id, l = D.likes[id];
    if (!l) likeStats(id).then(function () { if (S().route === 'song') A.paint(); });
    var c = D.comments[id];
    return '<div class="sact"><button class="press' + (l && l.liked ? ' on' : '') + '" data-like="' + esc(id) + '">' + (l && l.liked ? IC.heartOn : IC.heart) + '<span>' + (l ? (l.total ? Number(l.total).toLocaleString('en-NG') : 'Like') : 'Like') + '</span></button>' +
      '<button class="press" data-focus-comment>' + IC.chat + '<span>' + (c && c.length ? c.length.toLocaleString('en-NG') : 'Comment') + '</span></button>' +
      '<button class="press" data-sshare="' + esc(id) + '">' + IC.share + '<span>Share</span></button></div>';
  }
  function comment(c, reps) {
    var one = function (x, isReply) {
      var who = x.author_artist_id || x.artist_id || x.author_id || x.auth_user_id || x.user_id || ((D.authors || {})[D.song] || {})[x.id] || '';
      var tapA = who ? '<button class="cwho" data-profile="' + esc(who) + '" aria-label="Open ' + esc(x.display_name || 'listener') + '\'s profile">' : '<span>';
      var tapZ = who ? '</button>' : '</span>';
      return '<div class="cmt' + (isReply ? ' reply' : '') + '">' + tapA + '<span class="av" style="width:34px;height:34px;font-size:13px">' + (x.avatar_url && /^https:\/\//.test(x.avatar_url) ? '<img alt="" src="' + esc(x.avatar_url) + '">' : esc(A.initials(x.display_name))) + '</span>' +
        tapZ + '<div class="grow"><span class="small">' + (who ? '<button class="cwho cname" data-profile="' + esc(who) + '"><b>' + esc(x.display_name || 'Listener') + '</b></button>' : '<b>' + esc(x.display_name || 'Listener') + '</b>') + (who && D.levels && D.levels[who] && A.lvBadge ? ' ' + A.lvBadge(D.levels[who], true) : '') + (x.is_artist ? ' <span class="tag pay">Artist</span>' : '') + ' <span class="faint">' + ago(x.created_at) + '</span></span>' +
        '<span style="white-space:pre-wrap;line-height:1.45">' + esc(x.body) + '</span>' +
        '<span class="cacts">' + (D.rich ? '<button data-clike="' + esc(x.id) + '" data-on="' + (x.i_liked ? 1 : 0) + '" class="' + (x.i_liked ? 'on' : '') + '">' + (x.i_liked ? 'Liked' : 'Like') + (x.likes ? ' · ' + x.likes : '') + '</button>' : '') +
        (D.rich && !isReply ? '<button data-reply="' + esc(x.id) + '" data-name="' + esc(x.display_name || 'Listener') + '">Reply</button>' : '') +
        (x.is_mine ? '<button data-cdel="' + esc(x.id) + '">Delete</button>' : '') + '</span></div></div>';
    };
    return one(c, false) + reps.map(function (r) { return one(r, true); }).join('');
  }

  // ---------- Taps ----------
  document.addEventListener('click', async function (e) {
    var t = e.target.closest('[data-like],[data-song],[data-play],[data-sshare],[data-genre],[data-clike],[data-reply],[data-cdel],[data-focus-comment]');
    if (!t || !document.getElementById('root').contains(t)) return;
    if (t.dataset.like) return toggleLike(t.dataset.like);
    if (t.dataset.song) { return window.rrOpenSong(t.dataset.song); }
    if (t.dataset.play) { PL.pick(t.dataset.play); return setTimeout(function () { A.paint(true); }, 300); }
    if (t.dataset.genre) { D.genre = t.dataset.genre; return A.paint(true); }
    if (t.hasAttribute('data-focus-comment')) { var ta = $('cText'); if (ta) { ta.focus(); ta.scrollIntoView({ block: 'center' }); } return; }
    if (t.dataset.reply) D.cOpen = true; if (t.dataset.reply) { D.replyTo = { id: t.dataset.reply, name: t.dataset.name }; A.paint(true); var x = $('cText'); if (x) x.focus(); return; }
    if (t.dataset.clike) {
      var want = t.dataset.on !== '1';
      var r = await SB.rpc('dee_comment_like', { p_kind: 'song', p_comment: t.dataset.clike, p_like: want });
      if (!r.error) loadComments(D.song);
      return;
    }
    if (t.dataset.cdel) {
      var d = await SB.from('dee_song_comments').delete().eq('id', t.dataset.cdel);
      if (!d.error) loadComments(D.song); else A.toast('Couldn\'t delete it.');
      return;
    }
    if (t.dataset.sshare) {
      var s = (PL.songs() || []).find(function (x) { return x.song_id === t.dataset.sshare; }) || {};
      var link = 'https://riseroom.com.ng/artist-portal.html?song=' + encodeURIComponent(t.dataset.sshare);
      var text = 'Listen to "' + title(s) + '" by ' + artist(s) + ' on Riseroom. Discover new music and earn while you listen.';
      if (A.NATIVE && A.NATIVE.share) A.NATIVE.share('Riseroom', text, link);
      else if (navigator.share) navigator.share({ title: 'Riseroom', text: text, url: link }).catch(function () {});
    }
  });
  // A shared song link opens its song page
  var sid = new URLSearchParams(location.search).get('song');
  if (sid) { var tries = 0, iv = setInterval(function () { if (++tries > 40) return clearInterval(iv); var st = S(); if (st.user && PL.songs()) { clearInterval(iv); D.song = sid; A.go('song'); } else if (st.user && !PL.songs()) PL.load(); }, 500); }
})();
