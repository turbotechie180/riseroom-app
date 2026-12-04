window.deeSafeMsg=window.deeSafeMsg||function(m){var t=String(m||'');if(/column|relation|function|permission denied|violates|duplicate key|syntax|PGRST|schema|constraint|could not find|postgres|sql|jwt|rpc|stack/i.test(t))return 'Something went wrong on our side. Please try again. If it keeps happening, contact Riseroom support.';return t;};
/* Artist portal: lyrics sync editor in the Music tab.
   The artist pastes lyrics, plays the song, and taps "Mark line" at the start of each line.
   Saves through dee_save_song_lyrics(). */
(function () {
  'use strict';
  var MOUNT_ID = 'ap-artist-lyrics';
  var SB = (window.DEE_SUPABASE_URL || '') + '/storage/v1/object/public/';
  var R2 = 'https://pub-ccfbe5d5b61e425d8815709d3d588637.r2.dev/';
  var BUCKETS = ['site-assets','release-artwork','dee-brand-assets','artist-profiles','newsletter-assets','dee-public-releases','dee-spotlight-audio','dee-message-media','dee-post-images','dee-artist-avatars'];
  var st = { songs: [], audio: null, lines: [], times: [], k: 0, songId: null, fellBack: false };

  function getDb() { var d = (window.DeePortalCtx || {}).db; return typeof d === 'function' ? d() : (d || null); }
  function r2Url(u) {
    if (typeof u !== 'string' || u.indexOf(SB) !== 0) return u;
    var rest = u.slice(SB.length).split('?')[0];
    return BUCKETS.indexOf(rest.split('/')[0]) < 0 ? u : R2 + rest;
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]; }); }
  function $(id) { return document.getElementById(id); }
  function status(t) { var el = $('ap-lyrics-status'); if (el) el.textContent = t; }

  function paint() {
    var mount = $(MOUNT_ID);
    if (!mount) return;
    var opts = st.songs.map(function (s) {
      return '<option value="' + esc(s.id) + '">' + esc(s.song_title) + '</option>';
    }).join('');
    var next = st.lines[st.k];
    mount.innerHTML =
      '<div style="border:1px solid rgba(127,127,127,.25);border-radius:12px;padding:14px;margin:12px 0">' +
      '<p style="font-size:15px;font-weight:500;margin:0 0 10px">Song lyrics</p>' +
      '<label style="font-size:13px;display:block;margin-bottom:6px">Song</label>' +
      '<select id="ap-lyrics-song" style="width:100%;padding:10px;border-radius:8px;margin-bottom:10px">' + opts + '</select>' +
      '<label style="font-size:13px;display:block;margin-bottom:6px">Lyrics, one line per row</label>' +
      '<textarea id="ap-lyrics-text" rows="6" style="width:100%;padding:10px;border-radius:8px;box-sizing:border-box" placeholder="Paste your own lyrics here">' + esc(st.lines.join('\n')) + '</textarea>' +
      '<div style="display:flex;gap:8px;margin:10px 0">' +
      '<button type="button" data-lyr="start" style="flex:1;padding:10px;border-radius:8px">Start sync</button>' +
      '<button type="button" data-lyr="mark" style="flex:1;padding:10px;border-radius:8px">Mark line</button>' +
      '<button type="button" data-lyr="undo" style="padding:10px;border-radius:8px">Undo</button></div>' +
      '<p style="font-size:13px;margin:0 0 10px;opacity:.8">' + (next ? 'Next line: ' + esc(next) : (st.lines.length ? 'All lines marked. Save when ready.' : 'Paste lyrics, then start sync.')) + '</p>' +
      '<label style="font-size:13px;display:flex;gap:8px;align-items:flex-start;margin-bottom:10px"><input type="checkbox" id="ap-lyrics-own"><span>I wrote these lyrics or have the right to publish them.</span></label>' +
      '<button type="button" data-lyr="save" style="width:100%;padding:10px;border-radius:8px">Save lyrics</button>' +
      '<p id="ap-lyrics-status" style="font-size:13px;margin:10px 0 0;opacity:.8"></p></div>';
    var sel = $('ap-lyrics-song');
    if (sel && st.songId) sel.value = st.songId;
  }

  function loadPicked() {
    st.songId = $('ap-lyrics-song') ? $('ap-lyrics-song').value : null;
    var s = st.songs.find(function (x) { return x.id === st.songId; });
    st.audio = st.audio || new Audio();
    st.audio.pause();
    st.fellBack = false;
    st.audio.src = r2Url(s.public_stream_url);
    st.audio.onerror = function () {
      if (st.fellBack) return; st.fellBack = true; st.audio.src = s.public_stream_url;
    };
  }

  function action(name) {
    var textEl = $('ap-lyrics-text');
    if (name === 'start') {
      var lines = (textEl.value || '').split('\n').map(function (l) { return l.trim(); }).filter(Boolean);
      if (!lines.length) { status('Paste your lyrics first.'); return; }
      if (!st.songId) { status('Pick a song first.'); return; }
      st.lines = lines; st.times = []; st.k = 0;
      loadPicked();
      st.audio.currentTime = 0;
      st.audio.play().catch(function () { status('Tap play on the song if it did not start.'); });
      paint(); status('Syncing. Tap Mark line as each line starts.');
      return;
    }
    if (name === 'mark') {
      if (!st.audio || st.k >= st.lines.length) return;
      st.times[st.k] = Math.round(st.audio.currentTime * 100) / 100;
      st.k++;
      paint(); status('Marked at ' + st.times[st.k - 1] + 's');
      return;
    }
    if (name === 'undo') {
      if (st.k > 0) { st.k--; st.times.length = st.k; paint(); status('Undone.'); }
      return;
    }
    if (name === 'save') {
      var d = getDb();
      if (!d) return;
      var own = $('ap-lyrics-own');
      if (!own || !own.checked) { status('Tick the box to confirm you own these lyrics.'); return; }
      if (!st.songId) { status('Pick a song first.'); return; }
      var lines2 = st.lines.length ? st.lines : ((textEl.value || '').split('\n').map(function (l) { return l.trim(); }).filter(Boolean));
      var payload = lines2.map(function (text, i) {
        return { t: typeof st.times[i] === 'number' ? st.times[i] : null, text: text };
      });
      status('Saving...');
      d.rpc('dee_save_song_lyrics', { p_song_id: st.songId, p_lines: payload, p_owner_confirmed: true }).then(function (r) {
        status(r.error ? ('Could not save: ' + r.window.deeSafeMsg(error.message)) : 'Lyrics saved.');
      });
    }
  }

  async function load() {
    var panel = $('tab-releases');
    var head = panel && panel.querySelector('.ap-page-head');
    if (!head) return false;
    var d = getDb();
    if (!d) return false;
    var sess = await d.auth.getSession();
    var uid = sess && sess.data && sess.data.session && sess.data.session.user && sess.data.session.user.id;
    if (!uid) return true;
    var mount = $(MOUNT_ID);
    if (!mount) {
      mount = document.createElement('div');
      mount.id = MOUNT_ID;
      var radio = $('ap-artist-stats') || head;
      radio.insertAdjacentElement('afterend', mount);
      mount.addEventListener('click', function (e) {
        var b = e.target.closest && e.target.closest('[data-lyr]');
        if (b) action(b.getAttribute('data-lyr'));
      });
      var pickSong = function (e) {
        if (e.target && e.target.id === 'ap-lyrics-song' && e.target.value !== st.songId) { st.songId = e.target.value; st.lines = []; st.times = []; st.k = 0; paint(); }
      };
      mount.addEventListener('change', pickSong);
      mount.addEventListener('input', pickSong);
    }
    var r = await d.from('dee_artist_portal_submissions').select('id,song_title,public_stream_url').eq('auth_user_id', uid).not('public_stream_url', 'is', null).order('created_at', { ascending: false });
    st.songs = (!r.error && Array.isArray(r.data)) ? r.data : [];
    if (!st.songs.length) { mount.hidden = true; return true; }
    if (!st.songId) st.songId = st.songs[0].id;
    mount.hidden = false;
    paint();
    return true;
  }

  var tries = 0;
  function start() { load().then(function (ok) { if (!ok && tries++ < 30) setTimeout(start, 500); }); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
