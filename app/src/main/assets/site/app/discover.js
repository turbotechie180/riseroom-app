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
  async function loadComments(id) {
    var r = await SB.rpc('dee_song_comments_thread', { p_song: String(id), p_limit: 150 });
    if (r.error) {
      var f = await SB.rpc('dee_song_comments_list', { p_song: String(id), p_limit: 150 });
      D.comments[id] = f.error ? [] : (f.data || []);
      D.rich = false;
    } else { D.comments[id] = r.data || []; D.rich = true; }
    if (S().route === 'song' && D.song === id) A.paint(true);
  }
  A.view('song', function () {
    var songs = PL.songs() || [], s = songs.find(function (x) { return x.song_id === D.song; });
    if (!s) return A.head('Song', true) + '<p class="empty">This song isn\'t available.</p>';
    var cur = PL.current(), playingThis = cur && cur.song_id === s.song_id && PL.playing();
    var cs = D.comments[s.song_id];
    if (!cs) loadComments(s.song_id);
    var roots = (cs || []).filter(function (c) { return !c.parent_id; });
    var replies = function (id) { return (cs || []).filter(function (c) { return c.parent_id === id; }); };
    return A.head('Song', true) +
      '<section class="player"><div class="cover" style="' + artStyle(s) + '">' + (isNew(s) ? '<span class="badge">New</span>' : '<span class="badge">Earn ₦10 at 60s</span>') + '</div>' +
      '<div class="ptitle"><b class="ellip" style="max-width:290px">' + esc(title(s)) + '</b><span>' + esc(artist(s)) + (s.genre ? ' · ' + esc(s.genre) : '') + '</span></div>' +
      '<button class="btn gold press" data-play="' + esc(s.song_id) + '" style="width:auto;padding:0 28px">' + (playingThis ? IC.pause.replace(/30/g, '20') + 'Pause' : IC.play.replace(/30/g, '20') + 'Play and earn') + '</button>' +
      actRow(s) + '</section>' +
      '<section class="card"><h2>Comments' + (cs ? ' · ' + cs.length : '') + '</h2>' +
        (cs == null ? A.skel(2) : roots.length ? roots.map(function (c) { return comment(c, replies(c.id)); }).join('') : '<p class="muted" style="margin:0">No comments yet. Be the first.</p>') +
      '</section>' +
      '<form id="cForm" class="replybar">' + (D.replyTo ? '<span class="replying">Replying to ' + esc(D.replyTo.name) + ' <button type="button" id="cCancel" aria-label="Cancel reply">×</button></span>' : '') +
        '<textarea class="input" id="cText" rows="1" maxlength="500" placeholder="' + (D.replyTo ? 'Write a reply' : 'Add a comment') + '"></textarea><button class="btn gold press" id="cGo" style="width:auto;padding:0 18px" aria-label="Post">' + IC.send + '</button></form>';
  }, function () {
    var s = (PL.songs() || []).find(function (x) { return x.song_id === D.song; });
    if (s) PL.loadArts([s.song_id]);
    var f = $('cForm'); if (!f) return;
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
  function actRow(s) {
    var id = s.song_id, l = D.likes[id];
    if (!l) likeStats(id).then(function () { if (S().route === 'song') A.paint(true); });
    var c = D.comments[id];
    return '<div class="sact"><button class="press' + (l && l.liked ? ' on' : '') + '" data-like="' + esc(id) + '">' + (l && l.liked ? IC.heartOn : IC.heart) + '<span>' + (l ? l.total + (l.total === 1 ? ' like' : ' likes') : 'Like') + '</span></button>' +
      '<button class="press" data-focus-comment>' + IC.chat + '<span>' + (c ? c.length + ' comments' : 'Comment') + '</span></button>' +
      '<button class="press" data-sshare="' + esc(id) + '">' + IC.share + '<span>Share</span></button></div>';
  }
  function comment(c, reps) {
    var one = function (x, isReply) {
      return '<div class="cmt' + (isReply ? ' reply' : '') + '"><span class="av" style="width:34px;height:34px;font-size:13px">' + (x.avatar_url && /^https:\/\//.test(x.avatar_url) ? '<img alt="" src="' + esc(x.avatar_url) + '">' : esc(A.initials(x.display_name))) + '</span>' +
        '<div class="grow"><span class="small"><b>' + esc(x.display_name || 'Listener') + '</b>' + (x.is_artist ? ' <span class="tag pay">Artist</span>' : '') + ' <span class="faint">' + ago(x.created_at) + '</span></span>' +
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
    if (t.dataset.song) { D.song = t.dataset.song; D.replyTo = null; return A.go('song'); }
    if (t.dataset.play) { PL.pick(t.dataset.play); return setTimeout(function () { A.paint(true); }, 300); }
    if (t.dataset.genre) { D.genre = t.dataset.genre; return A.paint(true); }
    if (t.hasAttribute('data-focus-comment')) { var ta = $('cText'); if (ta) { ta.focus(); ta.scrollIntoView({ block: 'center' }); } return; }
    if (t.dataset.reply) { D.replyTo = { id: t.dataset.reply, name: t.dataset.name }; A.paint(true); var x = $('cText'); if (x) x.focus(); return; }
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
