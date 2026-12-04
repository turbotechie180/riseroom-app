window.deeSafeMsg=window.deeSafeMsg||function(m){var t=String(m||'');if(/column|relation|function|permission denied|violates|duplicate key|syntax|PGRST|schema|constraint|could not find|postgres|sql|jwt|rpc|stack/i.test(t))return 'Something went wrong on our side. Please try again. If it keeps happening, contact Riseroom support.';return t;};
(() => {
 'use strict';
 // Artists can change a release's title, genre, release date and notes until review starts.
 const db = () => window.DeePortalCtx && window.DeePortalCtx.db;
 const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const errText = (e) => String(window.deeSafeMsg(e && e.message) || 'Something went wrong').replace(/^.*?: /, '');

 const style = document.createElement('style');
 style.textContent = '.ae-form{display:grid;gap:10px;margin-top:10px;border-top:1px solid rgba(216,180,90,.2);padding-top:10px}.ae-form input,.ae-form textarea{width:100%;box-sizing:border-box;font:inherit;font-size:16px;padding:10px;border-radius:12px;border:1px solid rgba(255,255,255,.18);background:transparent;color:inherit}.ae-status{font-size:13px;min-height:18px}.ae-status.bad{color:#e07a5f}.ae-actions{display:flex;gap:8px;flex-wrap:wrap}';
 document.head.appendChild(style);

 document.addEventListener('click', async (e) => {
   const btn = e.target.closest && e.target.closest('[data-edit-release]');
   if (!btn) return;
   const row = btn.closest('.p-record');
   if (!row) return;
   if (row.querySelector('.ae-form')) { row.querySelector('.ae-form').remove(); return; }
   const id = btn.dataset.editRelease;
   const form = document.createElement('div');
   form.className = 'ae-form';
   form.innerHTML = '<p class="p-small">Loading…</p>';
   row.append(form);
   let cur = {};
   try {
     const { data, error } = await db().from('dee_artist_portal_submissions').select('song_title,genre,release_date').eq('id', id).maybeSingle();
     if (error) throw error;
     cur = data || {};
   } catch (err) { form.innerHTML = `<p class="ae-status bad">${esc(errText(err))}</p>`; return; }
   form.innerHTML = `
     <label class="p-small">Song title<input id="aeTitle" maxlength="180" value="${esc(cur.song_title || '')}"></label>
     <label class="p-small">Genre<input id="aeGenre" maxlength="80" value="${esc(cur.genre || '')}"></label>
     <label class="p-small">Preferred release date (optional)<input id="aeDate" type="date" value="${esc(cur.release_date || '')}"></label>
     <p class="p-small">You can change the title, genre and release date until DEE RECORDS starts reviewing the release. The audio and artwork cannot be changed here.</p>
     <div class="ae-actions"><button type="button" class="p-btn primary" id="aeSave">Save changes</button><button type="button" class="p-btn" id="aeCancel">Cancel</button></div>
     <p class="ae-status" id="aeMsg" role="status"></p>`;
   form.querySelector('#aeCancel').addEventListener('click', () => form.remove());
   form.querySelector('#aeSave').addEventListener('click', async () => {
     const title = form.querySelector('#aeTitle').value.trim();
     const msg = form.querySelector('#aeMsg');
     if (!title) { msg.textContent = 'Enter a song title.'; msg.classList.add('bad'); return; }
     const saveBtn = form.querySelector('#aeSave');
     saveBtn.disabled = true; msg.textContent = 'Saving…'; msg.classList.remove('bad');
     try {
       const { error } = await db().rpc('dee_artist_update_submission', {
         p_id: id,
         p_song_title: title,
         p_genre: form.querySelector('#aeGenre').value.trim() || null,
         p_release_date: form.querySelector('#aeDate').value || null
       });
       if (error) throw error;
       const h3 = row.querySelector('h3'); if (h3) h3.textContent = title;
       const genre = form.querySelector('#aeGenre').value.trim();
       // Row layout: h3 title, p.p-small kind, p.p-small meta (genre · detail · date).
       const metaEl = row.querySelectorAll('p.p-small')[1];
       if (metaEl) {
         const parts = metaEl.textContent.split(' · ');
         if (cur.genre && parts[0] === cur.genre) parts.shift();
         metaEl.textContent = [genre, ...parts].filter(Boolean).join(' · ');
       }
       msg.textContent = 'Saved.';
       setTimeout(() => form.remove(), 600);
     } catch (err) {
       msg.textContent = errText(err); msg.classList.add('bad');
     } finally { saveBtn.disabled = false; }
   });
 });
})();
