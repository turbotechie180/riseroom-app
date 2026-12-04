/* Riseroom / DEE RECORDS: fan level, playlists, song reviews, favourites and the Music tab shortcuts
   (Discover, Favourites, Playlists). Uses SQL_fans_playlists_reviews.sql. Needs rr-spend.js and rr-social.js. */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const ctx = () => window.DeePortalCtx;
  const db = () => ctx() && ctx().db;
  const S = () => window.RRSpend || {};
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const RISEROOM = /riseroom/i.test(location.hostname) || !/deerecords/i.test(location.hostname);
  const BRAND = RISEROOM ? 'Riseroom' : 'DEE RECORDS';
  const missing = (e) => /could not find the function|schema cache|does not exist|PGRST202/i.test(String((e && e.message) || e || ''));
  const say = (e) => { const m = String((e && e.message) || e || ''); return missing(e) ? 'This opens soon.' : ((window.deeSafeMsg ? window.deeSafeMsg(m) : m) || 'Something went wrong. Try again.'); };
  async function call(fn, args) { const r = await db().rpc(fn, args || {}); if (r.error) throw r.error; return r.data; }
  const toast = (t) => S().toast && S().toast(t);
  const off = {};
  const openSong = (id) => { S().close && S().close(); if (window.DeeListenEarn && window.DeeListenEarn.openSong) window.DeeListenEarn.openSong(String(id)); };
  const play = (list, title, start) => { S().close && S().close(); if (window.RRSocial && window.RRSocial.discover) window.RRSocial.discover({ list, title, start }); };
  const asRow = (x) => ({ song_id: String(x.song_id), song_title: x.title || x.song_title || 'Song', artist_name: x.artist || x.artist_name || '', public_artwork_url: x.artwork || x.public_artwork_url || '' });
  const stars = (n) => '★★★★★'.slice(0, Math.round(n)) + '☆☆☆☆☆'.slice(0, 5 - Math.round(n));

  const css = document.createElement('style');
  css.textContent = `
  #rzMBar{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:0 0 14px}
  #rzMBar button{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;min-height:64px;border-radius:18px;border:1px solid #2c3d73;background:#121d42;color:#eef2fb;font-family:inherit;font-size:13px;font-weight:800;cursor:pointer}
  #rzMBar button span{font-size:20px;line-height:1}#rzMBar button.disc{background:linear-gradient(135deg,#1d3f8f,#121d42);border-color:#3a6fd8}
  #rzFan .fl{margin-top:10px}#rzFan .fl div{display:flex;justify-content:space-between;gap:10px;font-size:13px}#rzFan .fl b{font-variant-numeric:tabular-nums}
  #rzFan .fb{height:8px;border-radius:9px;background:#0a1430;margin-top:6px;overflow:hidden}#rzFan .fb i{display:block;height:100%;border-radius:9px;background:linear-gradient(90deg,#5b8cff,#f5c542)}
  #rzFan .fl.ok .fb i{background:#3ddc84}
  .rz-pl{display:flex;align-items:center;gap:12px;width:100%;padding:10px 4px;border:0;border-bottom:1px solid #1f2c58;background:none;color:inherit;font:inherit;text-align:left;cursor:pointer}
  .rz-pl:last-child{border-bottom:0}.rz-pl .pc{flex:none;width:48px;height:48px;border-radius:10px;background:#0a1430 center/cover no-repeat;display:flex;align-items:center;justify-content:center;font-size:20px}
  .rz-pl span{flex:1;min-width:0}.rz-pl b{display:block;font-size:14.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.rz-pl small{display:block;font-size:12px;color:#a9b7d8}
  .rz-pl em{flex:none;font-style:normal;font-size:18px;color:#a9b7d8}.rz-pl em.on{color:#3ddc84}
  .rz-pl .rm{flex:none;width:36px;height:36px;border-radius:50%;border:0;background:rgba(255,255,255,.06);color:#ffb3a1;font-size:15px;cursor:pointer}
  .rz-plnew{display:flex;gap:8px;margin:4px 0 10px}.rz-plnew .rs-in{flex:1;min-height:44px}.rz-plnew button{flex:none;min-height:44px;padding:0 16px;border-radius:14px;border:0;background:#5b8cff;color:#fff;font-family:inherit;font-weight:800;cursor:pointer}
  .rz-pla{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:2px 0 8px}
  .rz-pla button{min-height:44px;border-radius:14px;border:1px solid #2c3d73;background:#0a1430;color:#eef2fb;font-family:inherit;font-size:14px;font-weight:800;cursor:pointer}
  .rz-pla button.go{background:linear-gradient(180deg,#ebc865,#c99a30);color:#15110a;border:0}
  #rzPlBtn{display:block;margin:6px auto 0;min-height:38px;padding:0 16px;border-radius:999px;border:1px solid #2c3d73;background:rgba(10,20,48,.7);color:#eef2fb;font-family:inherit;font-size:13.5px;font-weight:800;cursor:pointer}
  #rzRev{box-sizing:border-box;border-radius:20px;background:#121d42;border:1px solid #2c3d73;padding:14px 16px;margin:14px 0;text-align:left;color:#eef2fb}
  #rzRev .rh{display:flex;justify-content:space-between;align-items:center;gap:10px}#rzRev h3{margin:0;font-size:16px}
  #rzRev .avg{display:flex;align-items:center;gap:12px;margin-top:8px}#rzRev .avg b{font-size:34px;line-height:1}#rzRev .avg span{color:#f5c542;font-size:18px;letter-spacing:2px}
  #rzRev .avg small{display:block;font-size:12px;color:#a9b7d8;letter-spacing:0}
  #rzRev .rv{padding:10px 0;border-top:1px solid rgba(255,255,255,.07);margin-top:10px}#rzRev .rv div{display:flex;justify-content:space-between;gap:8px;font-size:13px}
  #rzRev .rv .st{flex:none;color:#f5c542;letter-spacing:1px;font-size:13px}#rzRev .rv p{margin:4px 0 0;font-size:13.5px;line-height:1.45;color:#dfe6f7}
  .rz-critic{font-size:10.5px;font-weight:800;color:#17130a;background:#e3bd62;padding:1px 7px;border-radius:999px;margin-left:6px}
  .rz-stars{display:flex;justify-content:center;gap:6px;margin:6px 0 4px}.rz-stars button{width:50px;height:50px;border:0;border-radius:14px;background:#0a1430;color:#3a4670;font-size:28px;cursor:pointer}
  .rz-stars button.on{color:#f5c542;background:#1d2547}
  #leDetail .ln-dpp{flex-wrap:wrap;row-gap:10px}#leDetail .ln-dpp .ln-dtxt{flex:1 0 100%;min-width:0;text-align:center}
  #leDetail #leDLike{padding:10px 16px!important;font-size:16px!important;min-width:0!important}
  #rzCash{display:flex;align-items:center;gap:12px;margin:12px 0 0;padding:12px 14px;border-radius:16px;background:rgba(61,220,132,.1);border:1px solid rgba(61,220,132,.35);text-align:left}
  #rzCash div{flex:1;min-width:0}#rzCash b{display:block;font-size:14.5px;color:#eafff2}#rzCash small{display:block;font-size:12.5px;color:#b9d9c7;margin-top:2px;line-height:1.35}
  #rzCash button{flex:none;min-height:40px;padding:0 16px;border-radius:999px;border:0;background:#3ddc84;color:#04220f;font-family:inherit;font-size:13.5px;font-weight:900;cursor:pointer}
  #rzNew ul{margin:8px 0 0;padding:0;list-style:none}#rzNew li{display:flex;gap:10px;padding:7px 0;font-size:13.5px;line-height:1.4;color:#dfe6f7}#rzNew li span{flex:none;width:22px;text-align:center}
  #rzNew .ok{display:block;width:100%;margin-top:10px;min-height:42px;border-radius:14px;border:1px solid #2c3d73;background:#0a1430;color:#eef2fb;font-family:inherit;font-weight:800;cursor:pointer}
  #rzUpd{position:fixed;left:50%;top:calc(env(safe-area-inset-top,0px) + 10px);transform:translateX(-50%);z-index:2147483550;display:flex;align-items:center;gap:10px;max-width:calc(100% - 24px);box-sizing:border-box;padding:8px 8px 8px 14px;border-radius:999px;background:#121d42;border:1px solid #3a6fd8;color:#eef2fb;font-size:13.5px;font-weight:700;box-shadow:0 12px 30px rgba(0,0,0,.45)}
  #rzUpd button{flex:none;min-height:34px;padding:0 14px;border-radius:999px;border:0;background:#5b8cff;color:#fff;font-family:inherit;font-weight:900;cursor:pointer}
  `;
  document.head.appendChild(css);

  // ---------- fan level ----------
  let FAN = null, fanAt = 0;
  async function fan(force) {
    if (off.fan || !db()) return null;
    if (!force && FAN && Date.now() - fanAt < 60000) return FAN;
    try { FAN = await call('dee_fan_status'); fanAt = Date.now(); } catch (e) { if (missing(e)) off.fan = true; }
    return FAN;
  }
  // Listen & Earn asks this after a counted listen; while the warm-up runs it says so (and the listen pays nothing).
  function note(r) {
    if (!FAN || !r || !r.counted || FAN.listen_on) return '';
    FAN.listens = Number(FAN.listens || 0) + 1;
    const need = Number(FAN.listens_needed || 5);
    setTimeout(() => { fan(true).then(paintFan); }, 1500);
    if (FAN.listens > need) { FAN.listen_on = true; return ''; }
    return FAN.listens < need ? 'Verified listen ' + FAN.listens + ' of ' + need + ' ✅ Listen & Earn pays from your ' + (need + 1) + 'th verified listen.'
      : 'Verified listen ' + need + ' of ' + need + ' ✅ Your next verified listen pays.';
  }
  async function paintFan() {
    const home = $('tab-home'); if (!home) return;
    const f = await fan(false);
    let el = $('rzFan');
    if (!f || (f.listen_on && f.task_on)) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('section'); el.id = 'rzFan'; el.className = 'rz-card'; }
    const anchor = $('rzDisc0');
    if (anchor && anchor.parentElement === home) { if (el.previousElementSibling !== anchor) anchor.insertAdjacentElement('afterend', el); }
    else if (!el.parentElement) home.insertBefore(el, home.firstChild);
    const L = Math.min(Number(f.listens || 0), Number(f.listens_needed || 5)), Ln = Number(f.listens_needed || 5);
    const T = Math.min(Number(f.tasks || 0), Number(f.tasks_needed || 2)), Tn = Number(f.tasks_needed || 2);
    el.innerHTML = '<div class="rz-h"><h3>Your fan level</h3><span class="rz-sub">Level ' + Number(f.level || 1) + ' of 3</span></div>' +
      '<p class="rz-sub" style="margin:6px 0 0">New members warm up first. It keeps ' + BRAND + ' free and fair for real music lovers.</p>' +
      '<div class="fl' + (f.listen_on ? ' ok' : '') + '"><div><span>🎧 Listen & Earn</span><b>' + (f.listen_on ? 'Paying ✓' : L + ' of ' + Ln + ' verified listens') + '</b></div><div class="fb"><i style="width:' + Math.round(L / Ln * 100) + '%"></i></div>' +
      (f.listen_on ? '' : '<small class="rz-sub">Pays from your ' + (Ln + 1) + 'th verified listen (a full 60 seconds).</small>') + '</div>' +
      '<div class="fl' + (f.task_on ? ' ok' : '') + '"><div><span>✅ Tasks</span><b>' + (f.task_on ? 'Paying ✓' : T + ' of ' + Tn + ' free tasks') + '</b></div><div class="fb"><i style="width:' + Math.round(T / Tn * 100) + '%"></i></div>' +
      (f.task_on ? '' : '<small class="rz-sub">Your first ' + Tn + ' approved tasks are free. Every task after that pays.</small>') + '</div>';
  }

  // ---------- Music tab shortcuts ----------
  function paintBar() {
    const root = $('leRoot'); if (!root || !root.querySelector('.le-top')) return;
    let b = $('rzMBar');
    if (b && b.parentElement === root && root.firstElementChild === b) return;
    if (!b) {
      b = document.createElement('div'); b.id = 'rzMBar';
      b.innerHTML = '<button type="button" class="disc" data-m="disc"><span>🔀</span>Discover</button><button type="button" data-m="fav"><span>♥</span>Favourites</button><button type="button" data-m="pl"><span>🎵</span>Playlists</button>';
      b.onclick = (e) => { const x = e.target.closest('[data-m]'); if (!x) return; const m = x.dataset.m; if (m === 'disc') { if (window.RRSocial) window.RRSocial.discover(); } else if (m === 'fav') favourites(); else playlists(); };
    }
    root.insertBefore(b, root.firstChild);
    if (window.RRSocial && window.RRSocial.prepare) window.RRSocial.prepare();   // so Discover starts playing on the tap
  }

  // ---------- favourites ----------
  async function favourites() {
    const box = S().sheet('♥ Your favourites', '<p class="rs-s">Loading…</p>');
    let favs = [];
    try { const h = await call('dee_home_extras'); favs = (h && h.favorites) || []; } catch (e) { if (!missing(e)) { box.innerHTML = '<p class="rs-msg">' + esc(say(e)) + '</p>'; return; } }
    if (!favs.length) { box.innerHTML = '<p class="rs-s">Tap <b>♡ Favourite</b> on any song, or ♥ in Discover, and it shows up here.</p><button type="button" class="rs-go" data-d>🔀 Start Discover</button>'; box.querySelector('[data-d]').onclick = () => { S().close(); window.RRSocial && window.RRSocial.discover(); }; return; }
    const rows = favs.map(asRow);
    box.innerHTML = '<div class="rz-pla"><button type="button" class="go" data-all>▶ Play all</button><button type="button" data-mix>🔀 Shuffle</button></div>' +
      '<div class="rs-songs">' + rows.map((r, i) => '<button type="button" class="rz-pl" data-i="' + i + '"><span class="pc" data-pc="' + i + '">🎵</span><span><b>' + esc(r.song_title) + '</b><small>' + esc(r.artist_name) + '</small></span><em>›</em></button>').join('') + '</div>';
    rows.forEach((r, i) => { if (r.public_artwork_url) box.querySelector('[data-pc="' + i + '"]').style.backgroundImage = "url('" + r.public_artwork_url.replace(/'/g, '%27') + "')"; });
    box.querySelector('[data-all]').onclick = () => play(rows, 'Favourites', 0);
    box.querySelector('[data-mix]').onclick = () => { const x = rows.slice(); for (let k = x.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [x[k], x[j]] = [x[j], x[k]]; } play(x, 'Favourites', 0); };
    box.querySelectorAll('[data-i]').forEach((x) => { x.onclick = () => openSong(rows[Number(x.dataset.i)].song_id); });
  }

  // ---------- playlists ----------
  const cover = (el, songId, url) => { if (url) { el.style.backgroundImage = "url('" + String(url).replace(/'/g, '%27') + "')"; el.textContent = ''; return; } if (!songId || !window.DeeListen || !window.DeeListen.loadArts) return; window.DeeListen.loadArts([songId]).then(() => { const u = window.DeeListen.art(songId); if (u) { el.style.backgroundImage = "url('" + u + "')"; el.textContent = ''; } }).catch(() => {}); };
  async function playlists() {
    const box = S().sheet('🎵 Playlists', '<p class="rs-s">Loading…</p>');
    let mine, pub;
    try { [mine, pub] = await Promise.all([call('dee_my_playlists', { p_song: null }), call('dee_playlists_public', { p_limit: 10 }).catch(() => [])]); }
    catch (e) { box.innerHTML = '<p class="rs-msg">' + esc(say(e)) + '</p>'; return; }
    const row = (p, by) => '<button type="button" class="rz-pl" data-p="' + esc(p.id) + '"><span class="pc" data-c="' + esc(p.cover_song || '') + '">🎵</span><span><b>' + esc(p.title) + '</b><small>' + Number(p.count || 0) + (Number(p.count) === 1 ? ' song' : ' songs') + (by && p.by_name ? ' · by ' + esc(p.by_name) : '') + (p.is_public === false ? ' · only you' : '') + '</small></span><em>›</em></button>';
    box.innerHTML = '<div class="rz-plnew"><input class="rs-in" id="rzPlN" maxlength="40" placeholder="New playlist name"><button type="button" id="rzPlC">Create</button></div><p class="rs-msg" id="rzPlM" style="margin:0"></p>' +
      '<span class="rs-lab">Your playlists</span>' + ((mine || []).length ? '<div>' + mine.map((p) => row(p)).join('') + '</div>' : '<p class="rs-s">No playlists yet. Make one above, then tap <b>➕ Playlist</b> on any song.</p>') +
      ((pub || []).length ? '<span class="rs-lab">From the community</span><div>' + pub.map((p) => row(p, true)).join('') + '</div>' : '');
    box.querySelectorAll('[data-c]').forEach((el) => cover(el, el.dataset.c));
    box.querySelectorAll('[data-p]').forEach((b) => { b.onclick = () => openPlaylist(b.dataset.p); });
    $('rzPlC').onclick = async () => { const c = $('rzPlC'); c.disabled = true; try { await call('dee_playlist_create', { p_title: $('rzPlN').value, p_public: true }); toast('🎵 Playlist made'); playlists(); } catch (e) { c.disabled = false; $('rzPlM').textContent = say(e); } };
  }
  async function openPlaylist(id) {
    const box = S().sheet('🎵 Playlist', '<p class="rs-s">Loading…</p>');
    let p; try { p = await call('dee_playlist_get', { p_playlist: id }); } catch (e) { box.innerHTML = '<p class="rs-msg">' + esc(say(e)) + '</p>'; return; }
    if (!p) { box.innerHTML = '<p class="rs-s">This playlist isn\'t available.</p>'; return; }
    const h = box.parentElement.querySelector('.rs-h h3'); if (h) h.textContent = '🎵 ' + p.title;
    const rows = (p.songs || []).map(asRow);
    box.innerHTML = '<p class="rs-s">' + rows.length + (rows.length === 1 ? ' song' : ' songs') + (p.mine ? '' : ' · by ' + esc(p.by_name)) + '</p>' +
      (rows.length ? '<div class="rz-pla"><button type="button" class="go" data-all>▶ Play all</button><button type="button" data-sh>📲 Share</button></div>' : '<p class="rs-s">Empty for now. Tap <b>➕ Playlist</b> on any song to add it here.</p>') +
      '<div class="rs-songs">' + rows.map((r, i) => '<div class="rz-pl" data-i="' + i + '" role="button" tabindex="0"><span class="pc" data-pc="' + i + '">🎵</span><span><b>' + esc(r.song_title) + '</b><small>' + esc(r.artist_name) + '</small></span>' + (p.mine ? '<button type="button" class="rm" data-rm="' + i + '" aria-label="Remove from playlist">✕</button>' : '<em>›</em>') + '</div>').join('') + '</div>' +
      (p.mine ? '<button type="button" class="rz-vid" style="color:#ffb3a1;margin-top:14px" data-del>Delete this playlist</button>' : '');
    rows.forEach((r, i) => cover(box.querySelector('[data-pc="' + i + '"]'), r.song_id, r.public_artwork_url));
    const all = box.querySelector('[data-all]'); if (all) all.onclick = () => play(rows, p.title, 0);
    const sh = box.querySelector('[data-sh]'); if (sh) sh.onclick = () => {
      const url = location.origin + location.pathname + '?playlist=' + encodeURIComponent(p.id), text = '🎵 ' + p.title + ' on ' + BRAND;
      if (navigator.share) navigator.share({ title: text, text, url }).catch(() => {}); else { try { navigator.clipboard.writeText(text + ': ' + url); toast('Link copied'); } catch (_) { toast(url); } }
    };
    box.querySelectorAll('[data-i]').forEach((x) => { x.onclick = (e) => { if (e.target.closest('[data-rm]')) return; play(rows, p.title, Number(x.dataset.i)); }; });
    box.querySelectorAll('[data-rm]').forEach((x) => { x.onclick = async () => { x.disabled = true; try { await call('dee_playlist_add', { p_playlist: p.id, p_song: rows[Number(x.dataset.rm)].song_id, p_on: false }); openPlaylist(p.id); } catch (e) { x.disabled = false; toast(say(e)); } }; });
    const del = box.querySelector('[data-del]'); if (del) del.onclick = async () => { if (del.dataset.sure !== '1') { del.dataset.sure = '1'; del.textContent = 'Tap again to delete "' + p.title + '"'; return; } try { await call('dee_playlist_delete', { p_playlist: p.id }); toast('Playlist deleted'); playlists(); } catch (e) { toast(say(e)); } };
  }
  async function addTo(songs) {
    const ids = songs.map(String), one = ids.length === 1;
    const box = S().sheet('➕ Add to a playlist', '<p class="rs-s">Loading…</p>');
    async function paint() {
      let mine; try { mine = await call('dee_my_playlists', { p_song: one ? ids[0] : null }); } catch (e) { box.innerHTML = '<p class="rs-msg">' + esc(say(e)) + '</p>'; return; }
      box.innerHTML = (one ? '' : '<p class="rs-s">Adds all ' + ids.length + ' songs from this album.</p>') +
        '<div class="rz-plnew"><input class="rs-in" id="rzAN" maxlength="40" placeholder="New playlist name"><button type="button" id="rzAC">Create</button></div><p class="rs-msg" id="rzAM" style="margin:0"></p>' +
        ((mine || []).length ? '<div>' + mine.map((p) => '<button type="button" class="rz-pl" data-p="' + esc(p.id) + '" data-has="' + (p.has ? 1 : 0) + '"><span class="pc">🎵</span><span><b>' + esc(p.title) + '</b><small>' + Number(p.count || 0) + (Number(p.count) === 1 ? ' song' : ' songs') + '</small></span><em class="' + (p.has ? 'on' : '') + '">' + (p.has ? '✓' : '＋') + '</em></button>').join('') + '</div>' : '<p class="rs-s">Give your first playlist a name above.</p>');
      const put = async (pid, on) => { for (const s of ids) await call('dee_playlist_add', { p_playlist: pid, p_song: s, p_on: on }); };
      $('rzAC').onclick = async () => { const c = $('rzAC'); c.disabled = true; try { const p = await call('dee_playlist_create', { p_title: $('rzAN').value, p_public: true }); await put(p.id, true); toast('🎵 Added to "' + p.title + '"'); paint(); } catch (e) { c.disabled = false; $('rzAM').textContent = say(e); } };
      box.querySelectorAll('[data-p]').forEach((b) => { b.onclick = async () => { b.disabled = true; const on = b.dataset.has !== '1'; try { await put(b.dataset.p, on); toast(on ? '🎵 Added' : 'Removed'); paint(); } catch (e) { b.disabled = false; $('rzAM').textContent = say(e); } }; });
    }
    paint();
  }

  // ---------- song and album pages: ➕ Playlist and reviews ----------
  let pageTok = 0;
  async function paintPage() {
    const d = $('leDetail'); if (!d || d.hidden) return;
    const card = d.querySelector('.ln-dcard'); if (!card) return;
    const album = d.dataset.album || '';
    const tracks = album ? [...d.querySelectorAll('.le-track[data-le-song]')].map((b) => b.dataset.leSong).filter(Boolean) : [];
    const pb = $('leDPlay'); const song = album ? tracks[0] : (pb && pb.dataset.leSong);
    if (!song) return;
    const key = album || song;
    let pl = $('rzPlBtn'), rv = $('rzRev');
    if (pl && pl.dataset.key === key && pl.parentElement && (off.rev || (rv && rv.parentElement))) return;
    if (pl) pl.remove(); if (rv) rv.remove();
    const anchor = ($('rzReacts') && $('rzReacts').parentElement === card.parentElement) ? $('rzReacts') : ($('rxActs') && $('rxActs').parentElement === card.parentElement) ? $('rxActs') : card;
    if (!off.pl) {
      pl = document.createElement('button'); pl.type = 'button'; pl.id = 'rzPlBtn'; pl.dataset.key = key; pl.textContent = '➕ Playlist';
      pl.onclick = () => addTo(album ? tracks : [song]);
      anchor.insertAdjacentElement('afterend', pl);
    }
    if (off.rev) return;
    rv = document.createElement('section'); rv.id = 'rzRev'; rv.dataset.key = key;
    const cm = d.querySelector('.sc-wrap');
    if (cm && cm.parentElement) cm.insertAdjacentElement('beforebegin', rv); else (pl || anchor).insertAdjacentElement('afterend', rv);
    const my = ++pageTok;
    let x; try { x = await call('dee_reviews_get', { p_song: key }); } catch (e) { if (missing(e)) { off.rev = true; rv.remove(); } return; }
    if (my !== pageTok) return;
    paintRev(rv, key, x, !!album);
  }
  function paintRev(rv, key, x, isAlbum) {
    x = x || {}; const n = Number(x.count || 0), list = x.list || [];
    rv.innerHTML = '<div class="rh"><h3>Reviews</h3><button type="button" class="rz-btn" data-w>' + (x.mine ? '✏️ Edit yours' : '★ Write a review') + '</button></div>' +
      (n ? '<div class="avg"><b>' + Number(x.avg).toFixed(1) + '</b><span>' + stars(Number(x.avg)) + '<small>' + n + (n === 1 ? ' review' : ' reviews') + '</small></span></div>' : '<p class="rz-sub" style="margin:8px 0 0">No reviews yet. Played it? Be the first to say what you think.</p>') +
      list.slice(0, 3).map(rvItem).join('') +
      (list.length > 3 ? '<button type="button" class="rz-vid" data-all>See more reviews</button>' : '');
    rv.querySelector('[data-w]').onclick = () => write(rv, key, x, isAlbum);
    const all = rv.querySelector('[data-all]'); if (all) all.onclick = () => S().sheet('★ Reviews', '<div id="rzRevAll">' + list.map(rvItem).join('') + '</div>');
  }
  const rvItem = (r) => '<div class="rv"><div><b>' + esc(r.name) + (r.critic ? '<span class="rz-critic">Critic</span>' : '') + '</b><span class="st">' + stars(Number(r.stars)) + '</span></div>' + (r.body ? '<p>' + esc(r.body) + '</p>' : '') + '</div>';
  function write(rv, key, x, isAlbum) {
    let n = Number((x.mine && x.mine.stars) || 0);
    const box = S().sheet(isAlbum ? '★ Review this album' : '★ Review this song',
      '<p class="rs-s">How many stars? Reviews help other listeners find good music, and the artist sees them.</p><div class="rz-stars">' + [1, 2, 3, 4, 5].map((k) => '<button type="button" data-s="' + k + '" aria-label="' + k + ' stars">★</button>').join('') + '</div>' +
      '<label class="rs-lab" for="rzRT">What did you like? (optional)</label><textarea class="rs-in" id="rzRT" maxlength="300" placeholder="The hook, the beat, the message…"></textarea>' +
      '<button type="button" class="rs-go" id="rzRS">Post review</button><p class="rs-msg" id="rzRM"></p>');
    const sb = box.querySelectorAll('[data-s]'); const paint = () => sb.forEach((b) => b.classList.toggle('on', Number(b.dataset.s) <= n)); paint();
    sb.forEach((b) => { b.onclick = () => { n = Number(b.dataset.s); paint(); }; });
    $('rzRT').value = (x.mine && x.mine.body) || '';
    $('rzRS').onclick = async () => {
      if (!n) { $('rzRM').textContent = 'Pick 1 to 5 stars first.'; return; }
      const go = $('rzRS'); go.disabled = true;
      try { const y = await call('dee_review_save', { p_song: key, p_stars: n, p_body: $('rzRT').value }); S().done(box, '★', 'Thanks for your review', 'It shows on the ' + (isAlbum ? 'album' : 'song') + ' page now.'); if (rv.parentElement) paintRev(rv, key, y, isAlbum); }
      catch (e) { go.disabled = false; $('rzRM').textContent = say(e); }
    };
  }

  // ---------- Wallet: cash out gift money (we keep 30%) ----------
  let CASH = null, cashAt = 0;
  async function cash(force) {
    if (off.cash || !db()) return null;
    if (!force && CASH && Date.now() - cashAt < 20000) return CASH;
    try { CASH = await call('dee_cashout_info'); cashAt = Date.now(); } catch (e) { if (missing(e)) off.cash = true; return null; }
    paintCash();
    return CASH;
  }
  const naira = (k) => '₦' + Math.round(Number(k || 0) / 100).toLocaleString('en-NG');
  function paintCash() {
    const hero = $('dwHero'); let el = $('rzCash');
    const c = CASH, ok = c && c.on && Number(c.cash_kobo) >= Number(c.min_kobo || 10000);
    if (!hero || !ok) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = 'rzCash'; }
    const anchor = $('dwSplit') && !$('dwSplit').hidden ? $('dwSplit') : hero.querySelector('.dw-sub') || hero.firstElementChild;
    if (el.previousElementSibling !== anchor) anchor.insertAdjacentElement('afterend', el);
    const pct = Math.round(Number(c.fee_bps || 3000) / 100);
    el.innerHTML = '<div><b>💸 ' + naira(c.cash_kobo) + ' gift money</b><small>Spend it here for free, or cash it out. ' + BRAND + ' keeps ' + pct + '%.</small></div><button type="button">Cash out</button>';
    el.querySelector('button').onclick = cashOut;
  }
  function cashOut() {
    const c = CASH; if (!c) return;
    const fee = Number(c.fee_bps || 3000) / 10000, pct = Math.round(fee * 100), max = Math.floor(Number(c.cash_kobo) / 100), min = Math.ceil(Number(c.min_kobo || 10000) / 100);
    const box = S().sheet('💸 Cash out gift money', '<p class="rs-s">You have <b>' + naira(c.cash_kobo) + '</b> from gift cards and gifts. Spending it in ' + BRAND + ' costs nothing. Cashing out moves it to your Earnings, and ' + BRAND + ' keeps ' + pct + '%.</p>' +
      '<label class="rs-lab" for="rzCA">How much? (₦' + min.toLocaleString('en-NG') + ' to ₦' + max.toLocaleString('en-NG') + ')</label><input class="rs-in" id="rzCA" type="number" inputmode="numeric" min="' + min + '" max="' + max + '" value="' + max + '">' +
      '<div class="rs-split" style="margin-top:12px"><div><span>Cash out</span><b id="rzC1">—</b></div><div><span>' + BRAND + ' keeps</span><b id="rzC2">—</b></div><div><span>Goes to Earnings</span><b id="rzC3">—</b></div></div>' +
      '<button type="button" class="rs-go" id="rzCGo">Cash out</button><p class="rs-msg" id="rzCM" role="status"></p>' +
      '<p class="rs-fine">Withdraw your Earnings on Tuesday or Friday. Money you added yourself and free promo codes stay for spending in ' + BRAND + '.</p>');
    const calc = () => { const n = Math.floor(Number($('rzCA').value || 0)), k = Math.round(n * fee); $('rzC1').textContent = '₦' + n.toLocaleString('en-NG'); $('rzC2').textContent = '₦' + k.toLocaleString('en-NG'); $('rzC3').textContent = '₦' + (n - k).toLocaleString('en-NG'); $('rzCGo').textContent = 'Cash out · get ₦' + (n - k).toLocaleString('en-NG'); };
    $('rzCA').addEventListener('input', calc); calc();
    $('rzCGo').onclick = async () => {
      const n = Math.floor(Number($('rzCA').value || 0)), go = $('rzCGo');
      if (n < min || n > max) { $('rzCM').textContent = 'Pick ₦' + min.toLocaleString('en-NG') + ' to ₦' + max.toLocaleString('en-NG') + '.'; return; }
      go.disabled = true; $('rzCM').textContent = '';
      try {
        const r = await call('dee_cashout', { p_amount_kobo: n * 100 });
        CASH = r.info || null; cashAt = Date.now(); paintCash();
        if (S().spent) S().spent(); if (window.DeeArtistWalletLoad) window.DeeArtistWalletLoad();
        S().done(box, '💸', naira(r.net_kobo) + ' is in your Earnings', BRAND + ' kept ' + naira(r.fee_kobo) + '. Withdraw it on Tuesday or Friday.');
      } catch (e) { go.disabled = false; $('rzCM').textContent = say(e); }
    };
  }
  document.addEventListener('rr:spent', () => { cashAt = 0; if ((document.body.dataset.artistTab || '') === 'wallet') setTimeout(() => cash(true), 1200); });

  // ---------- Home: what's new (once) ----------
  function paintNew() {
    const home = $('tab-home'); if (!home) return;
    let seen = false; try { seen = !!localStorage.getItem('rz-new-2'); } catch (_) {}
    let el = $('rzNew');
    if (seen) { if (el) el.remove(); return; }
    if (!el) {
      el = document.createElement('section'); el.id = 'rzNew'; el.className = 'rz-card';
      el.innerHTML = '<div class="rz-h"><h3>✨ What\'s new on ' + BRAND + '</h3></div><ul>' +
        '<li><span>🔀</span><span><b>Discover</b>: swipe through new songs, like, comment and follow as you go.</span></li>' +
        '<li><span>💸</span><span><b>Gift money can be cashed out.</b> Spend it here for free, or cash it out and we keep 30%.</span></li>' +
        '<li><span>🎧</span><span><b>Fair for real fans.</b> Listen & Earn pays from your 6th verified listen, and tasks from your 3rd. It keeps out fake accounts.</span></li>' +
        '<li><span>🎵</span><span><b>Playlists and reviews</b> on every song. Tap ➕ Playlist or ★ Write a review.</span></li></ul>' +
        '<button type="button" class="ok">Got it</button>';
      el.querySelector('.ok').onclick = () => { try { localStorage.setItem('rz-new-2', '1'); } catch (_) {} el.remove(); };
    }
    const a = $('rzFan') || $('rzDisc0');
    if (a && a.parentElement === home) { if (el.previousElementSibling !== a) a.insertAdjacentElement('afterend', el); }
    else if (!el.parentElement) home.insertBefore(el, home.firstChild);
  }

  // ---------- new versions: show them without the app having to be reloaded by hand ----------
  (function updates() {
    if (!('serviceWorker' in navigator)) return;
    const had = !!navigator.serviceWorker.controller; let pending = false;
    const ready = () => {
      if (pending) return; pending = true;
      if (document.hidden) return;   // reloads when the app is opened again
      if ($('rzUpd')) return;
      const b = document.createElement('div'); b.id = 'rzUpd'; b.setAttribute('role', 'status');
      b.innerHTML = '<span>✨ A new version of ' + BRAND + ' is ready</span><button type="button">Update</button>';
      b.querySelector('button').onclick = () => location.reload();
      document.body.appendChild(b);
    };
    navigator.serviceWorker.addEventListener('message', (e) => { if (e.data && e.data.type === 'rr-update') ready(); });
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) ready(); });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) return;
      if (pending && !(document.querySelector('audio') && [...document.querySelectorAll('audio')].some((a) => !a.paused))) { location.reload(); return; }
      navigator.serviceWorker.getRegistration().then((r) => r && r.update()).catch(() => {});
    });
  })();

  // ---------- keep it all in place ----------
  let busy = false, homeAt = 0;
  function sweep() {
    if (busy || !db() || !(ctx() && ctx().user)) return;
    busy = true;
    setTimeout(() => {
      busy = false;
      const tab = document.body.dataset.artistTab || '';
      if (tab === 'listen') { paintBar(); paintPage(); }
      if ((tab === 'home' || !tab) && $('tab-home') && !off.fan && Date.now() - homeAt > 60000) { homeAt = Date.now(); paintFan(); }
      if ((tab === 'home' || !tab) && $('rzFan') && $('rzDisc0') && $('rzFan').previousElementSibling !== $('rzDisc0')) $('rzDisc0').insertAdjacentElement('afterend', $('rzFan'));
      if ((tab === 'home' || !tab) && $('tab-home') && $('rzDisc0')) paintNew();
      if (tab === 'wallet' && $('dwHero')) { if (CASH && !$('rzCash') && Number(CASH.cash_kobo) >= Number(CASH.min_kobo || 10000)) paintCash(); if (Date.now() - cashAt > 20000) cash(true); }
    }, 300);
  }
  (function start(n) {
    if (!(ctx() && ctx().db && ctx().user && document.body && window.RRSpend && window.RRSpend.sheet)) { setTimeout(() => start(n + 1), n < 200 ? 250 : 1500); return; }
    new MutationObserver(sweep).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'data-artist-tab'] });
    fan(true).then(() => { homeAt = Date.now(); paintFan(); });
    sweep();
    try { const pid = new URL(location.href).searchParams.get('playlist'); if (pid) setTimeout(() => openPlaylist(pid), 800); } catch (_) {}
  })(0);

  window.RRFans = { note, fan, paintFan, favourites, playlists, openPlaylist, addTo, cash, cashOut };
})();
