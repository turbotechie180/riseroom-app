/* DEE RECORDS song comments: the comment box and list on the release page.
   Replies, likes and an "Artist" badge for the song's own artist. If the database update for
   replies and likes has not been run yet, it falls back to plain comments. */
(() => {
 const ctx = () => window.DeePortalCtx;
 const db = () => ctx() && ctx().db;
 const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
 const ago = (iso) => {
   const m = Math.round((Date.now() - new Date(iso)) / 60000);
   if (m < 1) return 'just now';
   if (m < 60) return m + 'm ago';
   const h = Math.round(m / 60);
   if (h < 24) return h + 'h ago';
   return Math.round(h / 24) + 'd ago';
 };
 const missing = (e) => /PGRST202|could not find the function|does not exist/i.test(String((e && ((e.code || '') + ' ' + (e.message || ''))) || ''));
 const HEART = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 21s-7-4.4-9.3-9A5.2 5.2 0 0 1 12 6.3 5.2 5.2 0 0 1 21.3 12c-2.3 4.6-9.3 9-9.3 9z"/></svg>';
 const HEART_ON = '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path fill="currentColor" d="M12 21s-7-4.4-9.3-9A5.2 5.2 0 0 1 12 6.3 5.2 5.2 0 0 1 21.3 12c-2.3 4.6-9.3 9-9.3 9z"/></svg>';
 const CSS = '.sc-wrap{margin:14px 0 6px;text-align:left}.sc-h{font-size:12px;letter-spacing:.14em;text-transform:uppercase;opacity:.7;margin:0 0 8px;font-weight:700}.sc-h b{opacity:.75;font-weight:600;letter-spacing:0}.sc-form{display:flex;gap:8px;align-items:center}.sc-in{flex:1;min-width:0;height:44px;padding:0 14px;border-radius:999px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.05);color:inherit;font:inherit;font-size:16px}.sc-btn{height:44px;padding:0 16px;border-radius:999px;border:0;background:#c9a24a;color:#17130a;font-weight:700;font-size:14px}.sc-btn:disabled{opacity:.5}.sc-list{display:block;margin-top:6px}' +
   '.sc-item{display:flex;gap:10px;align-items:flex-start;padding:10px 0;border-bottom:1px solid rgba(255,255,255,.06)}.sc-thread:last-of-type>.sc-item{border-bottom:0}.sc-who{flex:none;padding:0;border:0;background:none;border-radius:50%;cursor:pointer}.sc-av{width:32px;height:32px;border-radius:50%;display:grid;place-items:center;font-size:13px;font-weight:700;color:#0e1420;background-size:cover;background-position:center;overflow:hidden}.sc-main{flex:1;min-width:0}.sc-top{display:flex;align-items:center;gap:6px;font-size:13px;line-height:1.3;flex-wrap:wrap}.sc-name{padding:0;border:0;background:none;color:inherit;font:inherit;font-weight:700;cursor:pointer;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:60%}' +
   '.sc-badge{font-size:10.5px;font-weight:800;letter-spacing:.02em;color:#17130a;background:#e3bd62;padding:2px 7px;border-radius:999px;display:inline-flex;align-items:center;gap:3px}.sc-badge svg{width:10px;height:10px}.sc-time{opacity:.55;font-size:12px;white-space:nowrap}.sc-body{font-size:14.5px;margin-top:2px;line-height:1.4;white-space:pre-wrap;overflow-wrap:anywhere}.sc-at{color:#e8d27a;font-weight:600}' +
   '.sc-acts{display:flex;align-items:center;gap:4px;margin-top:4px;margin-left:-8px}.sc-act{display:inline-flex;align-items:center;gap:5px;min-height:34px;padding:0 8px;border:0;border-radius:999px;background:none;color:inherit;opacity:.72;font:inherit;font-size:12.5px;font-weight:700;cursor:pointer}.sc-act:hover{opacity:1;background:rgba(255,255,255,.06)}.sc-act.on{opacity:1;color:#ff9b80}.sc-del{color:#e89a9a}' +
   '.sc-replies{margin:0 0 4px 42px;border-left:2px solid rgba(255,255,255,.08);padding-left:10px}.sc-replies .sc-item{padding:8px 0;border-bottom:0}.sc-replies .sc-av{width:26px;height:26px;font-size:11px}.sc-showrep{display:block;margin:0 0 6px 42px;padding:6px 0;background:none;border:0;color:#e8d27a;font:inherit;font-size:12.5px;font-weight:700;cursor:pointer}' +
   '.sc-rform{display:flex;gap:8px;align-items:center;margin:4px 0 10px 42px}.sc-rform .sc-in{height:40px;font-size:16px}.sc-rform .sc-btn{height:40px;padding:0 14px}.sc-msg{font-size:12px;margin-top:6px;color:#e89a9a}.sc-empty{font-size:13px;opacity:.7;margin:6px 0 0}.sc-more{display:block;margin-top:2px;padding:8px 0 2px;background:none;border:0;color:#e8d27a;font:inherit;font-size:13px;font-weight:700;text-align:left}';
 const MIC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M9 18V6l11-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/></svg>';
 let styled = false;
 function css() {
   if (styled) return;
   styled = true;
   const s = document.createElement('style');
   s.textContent = CSS;
   document.head.appendChild(s);
 }

 async function mount(host, songId) {
   css();
   const old = host.querySelector('.sc-wrap');
   if (old) old.remove();
   const w = document.createElement('section');
   w.className = 'sc-wrap';
   w.innerHTML = '<p class="sc-h">Comments</p>' +
     '<form class="sc-form" id="scForm"><label class="sc-sr" for="scIn" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)">Write a comment</label><input class="sc-in" id="scIn" maxlength="280" placeholder="Share what you think of this song" enterkeyhint="send">' +
     '<button class="sc-btn" id="scSend" type="submit">Post</button></form>' +
     '<p class="sc-msg" id="scMsg" hidden></p><div class="sc-list" id="scList"><p class="sc-empty">Loading comments…</p></div>';
   const wave = host.querySelector('.ln-dwave');
   if (wave) wave.parentNode.insertBefore(w, wave); else host.appendChild(w);
   const form = w.querySelector('#scForm');
   const input = w.querySelector('#scIn');
   const btn = w.querySelector('#scSend');
   const msg = w.querySelector('#scMsg');
   const list = w.querySelector('#scList');
   const say = (t) => { msg.textContent = t; msg.hidden = !t; };

   let all = [], byId = {}, tops = [], kids = {}, rich = true;
   const openReplies = new Set();
   let replyTo = null;
   const COLORS = ['#f2c46d', '#7fb0ff', '#7fdcd6', '#f59fb8', '#b9a3ff', '#9be29b'];
   const tint = (n) => { let h = 0; for (const ch of String(n || '?')) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return COLORS[h % COLORS.length]; };
   const bodyHtml = (t) => {
     const b = String(t || '');
     const names = [...new Set(all.map((c) => c.display_name).filter(Boolean))].sort((x, y) => y.length - x.length);
     for (const n of names) if (b === '@' + n || b.indexOf('@' + n + ' ') === 0) return '<span class="sc-at">' + esc('@' + n) + '</span>' + esc(b.slice(n.length + 1));
     return esc(b);
   };

   const row = (c) => '<div class="sc-item"><button type="button" class="sc-who" data-card="' + esc(c.id) + '" aria-label="See ' + esc(c.display_name) + '\'s profile">' +
     '<span class="sc-av" data-av="' + esc(c.id) + '" aria-hidden="true" style="background-color:' + tint(c.display_name) + '">' + esc(String(c.display_name || '?').trim().charAt(0).toUpperCase() || '?') + '</span></button>' +
     '<div class="sc-main"><div class="sc-top"><button type="button" class="sc-name" data-card="' + esc(c.id) + '">' + esc(c.display_name) + '</button>' +
     (c.is_artist ? '<span class="sc-badge" title="This is the artist of this song">' + MIC + 'Artist</span>' : '') +
     '<span class="sc-time">' + ago(c.created_at) + '</span></div><div class="sc-body">' + bodyHtml(c.body) + '</div>' +
     '<div class="sc-acts">' +
       (rich ? '<button type="button" class="sc-act' + (c.i_liked ? ' on' : '') + '" data-like="' + esc(c.id) + '" aria-pressed="' + (c.i_liked ? 'true' : 'false') + '" aria-label="Like comment, ' + Number(c.likes || 0) + ' likes">' + (c.i_liked ? HEART_ON : HEART) + '<span>' + (Number(c.likes || 0) || '') + '</span></button>' +
               '<button type="button" class="sc-act" data-reply="' + esc(c.id) + '">Reply</button>' : '') +
       (c.is_mine ? '<button type="button" class="sc-act sc-del" data-del="' + esc(c.id) + '">Delete</button>' : '') +
     '</div></div></div>';

   const replyForm = (rootId) => replyTo && replyTo.root === rootId
     ? '<form class="sc-rform" data-rform="' + esc(rootId) + '"><label style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)" for="scRi">Reply to ' + esc(replyTo.name) + '</label><input class="sc-in" id="scRi" maxlength="280" placeholder="Reply to ' + esc(replyTo.name) + '" enterkeyhint="send"><button class="sc-btn" type="submit">Reply</button></form>'
     : '';

   const thread = (c) => {
     const reps = kids[c.id] || [];
     const open = openReplies.has(c.id) || reps.length <= 2;
     let h = '<div class="sc-thread">' + row(c);
     if (reps.length) {
       if (open) h += '<div class="sc-replies">' + reps.map(row).join('') + '</div>';
       else h += '<button type="button" class="sc-showrep" data-showrep="' + esc(c.id) + '">View ' + reps.length + ' replies</button>';
     }
     return h + replyForm(c.id) + '</div>';
   };

   const paintAvatars = () => {
     if (!window.DeeMemberCard) return;
     list.querySelectorAll('.sc-av[data-av]').forEach((el) => { const c = byId[el.dataset.av]; if (c && (c.avatar_url || c.avatar_style)) window.DeeMemberCard.paintAvatar(el, c.display_name, c.avatar_url, c.avatar_style, 30); });
   };

   const FIRST = 3, STEP = 10;
   let shownCount = FIRST;
   function group() {
     byId = {}; kids = {}; tops = [];
     all.forEach((c) => { byId[c.id] = c; });
     all.forEach((c) => {
       if (c.parent_id && byId[c.parent_id]) (kids[c.parent_id] = kids[c.parent_id] || []).push(c);
       else tops.push(c);
     });
     Object.values(kids).forEach((arr) => arr.sort((a, b) => new Date(a.created_at) - new Date(b.created_at)));
     tops.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
   }
   function paint() {
     group();
     const head = w.querySelector('.sc-h');
     head.innerHTML = 'Comments' + (all.length ? ' <b>' + all.length + '</b>' : '');
     if (!tops.length) { list.innerHTML = '<p class="sc-empty">No comments yet. Be the first to share your thoughts.</p>'; return; }
     const n = Math.min(shownCount, tops.length);
     let html = tops.slice(0, n).map(thread).join('');
     if (n < tops.length) html += '<button class="sc-more" id="scMore" type="button">See ' + Math.min(STEP, tops.length - n) + ' more comment' + (Math.min(STEP, tops.length - n) > 1 ? 's' : '') + '</button>';
     else if (tops.length > FIRST) html += '<button class="sc-more" id="scLess" type="button">Show less</button>';
     list.innerHTML = html;
     paintAvatars();
     const more = list.querySelector('#scMore'), less = list.querySelector('#scLess');
     if (more) more.addEventListener('click', () => { shownCount += STEP; paint(); });
     if (less) less.addEventListener('click', () => { shownCount = FIRST; paint(); w.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); });
     const rf = list.querySelector('.sc-rform');
     if (rf) {
       const ri = rf.querySelector('#scRi');
       if (replyTo && replyTo.prefill && !ri.value) ri.value = replyTo.prefill;
       ri.focus();
       rf.addEventListener('submit', (e) => { e.preventDefault(); send(ri.value, replyTo && replyTo.parent, rf.querySelector('.sc-btn'), ri); });
     }
   }

   async function load() {
     try {
       const r = await db().rpc('dee_song_comments_thread', { p_song: String(songId), p_limit: 150 });
       if (r.error) throw r.error;
       rich = true;
       all = r.data || [];
       paint();
     } catch (e) {
       if (!missing(e)) { list.innerHTML = '<p class="sc-empty">Comments are not available right now.</p>'; return; }
       // The replies and likes update has not been run yet: plain comments.
       try {
         const { data, error } = await db().rpc('dee_song_comments_list', { p_song: String(songId), p_limit: 50 });
         if (error) throw error;
         rich = false;
         all = (data || []).map((c) => Object.assign({ parent_id: null }, c));
         paint();
       } catch (_) { list.innerHTML = '<p class="sc-empty">Comments are not available right now.</p>'; }
     }
   }

   async function send(text, parent, button, field) {
     const t = String(text || '').trim();
     if (!t) { say('Write something first.'); return; }
     button.disabled = true;
     say('');
     let r = rich ? await db().rpc('dee_song_comment_post', { p_song: String(songId), p_body: t, p_parent: parent || null }) : { error: { code: 'PGRST202' } };
     if (r.error && missing(r.error) && !parent) r = await db().rpc('dee_song_comment_add', { p_song: String(songId), p_body: t });
     button.disabled = false;
     if (r.error) { say(r.error.message || 'Could not post. Sign in to comment.'); return; }
     field.value = '';
     if (parent) { openReplies.add(replyTo ? replyTo.root : parent); replyTo = null; }
     load();
   }

   form.addEventListener('submit', (e) => { e.preventDefault(); send(input.value, null, btn, input); });

   list.addEventListener('click', async (e) => {
     const who = e.target.closest('[data-card]');
     if (who) { const c = byId[who.dataset.card]; if (c && window.DeeMemberCard) window.DeeMemberCard.open(c.id, { name: c.display_name, url: c.avatar_url, style: c.avatar_style }); return; }
     const sr = e.target.closest('[data-showrep]');
     if (sr) { openReplies.add(sr.dataset.showrep); paint(); return; }
     const rp = e.target.closest('[data-reply]');
     if (rp) {
       const c = byId[rp.dataset.reply]; if (!c) return;
       const root = c.parent_id && byId[c.parent_id] ? c.parent_id : c.id;
       if (replyTo && replyTo.parent === c.id) { replyTo = null; paint(); return; }
       replyTo = { root, parent: c.id, name: c.display_name, prefill: c.parent_id ? '@' + c.display_name + ' ' : '' };
       openReplies.add(root);
       paint();
       return;
     }
     const lk = e.target.closest('[data-like]');
     if (lk) {
       const c = byId[lk.dataset.like]; if (!c) return;
       const want = !c.i_liked;
       c.i_liked = want; c.likes = Math.max(0, Number(c.likes || 0) + (want ? 1 : -1)); paint();
       const { data, error } = await db().rpc('dee_comment_like', { p_kind: 'song', p_comment: c.id, p_like: want });
       if (error) { c.i_liked = !want; c.likes = Math.max(0, Number(c.likes || 0) + (want ? -1 : 1)); paint(); say(error.message || 'Could not like this comment.'); return; }
       if (data) { c.i_liked = !!data.liked; c.likes = Number(data.total || 0); paint(); }
       return;
     }
     const b = e.target.closest('[data-del]');
     if (!b) return;
     if (!window.confirm('Delete this comment?')) return;
     const { error } = await db().from('dee_song_comments').delete().eq('id', b.dataset.del);
     if (error) { say('Could not delete.'); return; }
     load();
   });

   load();
 }

 window.DeeSongComments = { mount };
})();
