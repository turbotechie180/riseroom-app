window.deeSafeMsg=window.deeSafeMsg||function(m){var t=String(m||'');if(/column|relation|function|permission denied|violates|duplicate key|syntax|PGRST|schema|constraint|could not find|postgres|sql|jwt|rpc|stack/i.test(t))return 'Something went wrong on our side. Please try again. If it keeps happening, contact Riseroom support.';return t;};
(() => {
  'use strict';
  // Artists paste the full lyrics for any of their releases (old or new, not rejected).
  const db = () => window.DeePortalCtx && window.DeePortalCtx.db;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const style = document.createElement('style');
  style.textContent =
    '.rl-btn{margin-top:10px;padding:8px 14px;border-radius:999px;border:1px solid rgba(216,180,90,.5);background:transparent;color:#d8b45a;font-size:13px;font-weight:600}' +
    '.rl-panel{display:grid;gap:10px;margin-top:12px;border-top:1px solid rgba(216,180,90,.2);padding-top:12px}' +
    '.rl-panel textarea{width:100%;box-sizing:border-box;min-height:220px;font:inherit;font-size:16px;line-height:1.5;padding:12px;border-radius:12px;border:1px solid rgba(255,255,255,.18);background:transparent;color:inherit}' +
    '.rl-hint{font-size:13px;opacity:.7;margin:0}' +
    '.rl-status{font-size:13px;min-height:18px;margin:0}' +
    '.rl-status.bad{color:#e07a5f}' +
    '.rl-actions{display:flex;gap:8px}' +
    '.rl-save{flex:1;padding:12px;border-radius:12px;border:0;background:#d8b45a;color:#1b1a17;font-weight:700}' +
    '.rl-close{padding:12px 16px;border-radius:12px;border:1px solid rgba(255,255,255,.2);background:transparent;color:inherit}';
  document.head.appendChild(style);

  function addButtons() {
    document.querySelectorAll('article.p-record[data-id]').forEach((row) => {
      if (row.querySelector('.rl-btn')) return;
      if (String(row.dataset.status || '').toLowerCase() === 'rejected') return;
      const a = document.createElement('button');
      a.type = 'button';
      a.className = 'rl-btn rl-art-btn';
      a.textContent = 'Artwork';
      row.appendChild(a);
    });
  }

  async function openPanel(row) {
    const id = row.dataset.id;
    const old = row.querySelector('.rl-panel');
    if (old) { old.remove(); return; }
    const panel = document.createElement('div');
    panel.className = 'rl-panel';
    panel.innerHTML = '<p class="rl-hint">Loading…</p>';
    row.appendChild(panel);
    let cur = {};
    try {
      const { data, error } = await db().from('dee_artist_portal_submissions').select('lyrics_text,song_title').eq('id', id).maybeSingle();
      if (error) throw error;
      cur = data || {};
    } catch (err) {
      panel.innerHTML = '<p class="rl-status bad">' + esc((err && window.deeSafeMsg(err.message)) || 'Could not load this release.') + '</p>';
      return;
    }
    panel.innerHTML =
      '<p class="rl-hint">Paste the full lyrics for ' + esc(cur.song_title || 'this song') + '. Use one line per lyric line. Lyric timing is added later by the DEE RECORDS team.</p>' +
      '<textarea id="rlText" maxlength="20000" placeholder="Paste the full lyrics here">' + esc(cur.lyrics_text || '') + '</textarea>' +
      '<p class="rl-status" id="rlStatus"></p>' +
      '<div class="rl-actions"><button type="button" class="rl-save" id="rlSave">Save lyrics</button><button type="button" class="rl-close" id="rlClose">Close</button></div>';
    panel.querySelector('#rlClose').addEventListener('click', () => panel.remove());
    panel.querySelector('#rlSave').addEventListener('click', async () => {
      const status = panel.querySelector('#rlStatus');
      const btn = panel.querySelector('#rlSave');
      btn.disabled = true;
      status.className = 'rl-status';
      status.textContent = 'Saving…';
      try {
        const { error } = await db().rpc('dee_artist_set_lyrics_text', { p_id: id, p_text: panel.querySelector('#rlText').value });
        if (error) throw error;
        status.textContent = 'Lyrics saved. They will show on the radio once the song is live.';
      } catch (err) {
        status.className = 'rl-status bad';
        status.textContent = (err && window.deeSafeMsg(err.message)) || 'Could not save. Try again.';
      } finally {
        btn.disabled = false;
      }
    });
  }

  // Artwork: upload a square picture for this release (stored in the public artist image bucket).
  const BUCKET = 'dee-artist-avatars';
  function pickArtwork(row) {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/jpeg,image/png,image/webp';
    input.addEventListener('change', async () => {
      const f = input.files && input.files[0];
      if (!f) return;
      const note = document.createElement('p');
      note.className = 'rl-status';
      note.textContent = 'Uploading artwork…';
      row.appendChild(note);
      try {
        const d = db();
        const sess = await d.auth.getSession();
        const uid = sess && sess.data && sess.data.session && sess.data.session.user && sess.data.session.user.id;
        if (!uid) throw new Error('Sign in again to upload artwork.');
        const ext = f.type === 'image/png' ? 'png' : f.type === 'image/webp' ? 'webp' : 'jpg';
        const path = uid + '/song-' + row.dataset.id + '-' + Date.now() + '.' + ext;
        const up = await d.storage.from(BUCKET).upload(path, f, { upsert: false, contentType: f.type, cacheControl: '3600' });
        if (up.error) throw up.error;
        const url = d.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
        const { error } = await d.rpc('dee_artist_set_song_artwork', { p_id: row.dataset.id, p_url: url });
        if (error) throw error;
        note.textContent = 'Artwork saved. It will show on the radio and Listen & Earn.';
      } catch (err) {
        note.className = 'rl-status bad';
        note.textContent = (err && window.deeSafeMsg(err.message)) || 'Could not upload artwork. Try again.';
      }
    });
    input.click();
  }

  document.addEventListener('click', (e) => {
    const art = e.target.closest && e.target.closest('.rl-art-btn');
    if (art) {
      const r = art.closest('article.p-record[data-id]');
      if (r) pickArtwork(r);
      return;
    }
  });

  let timer = null;
  const schedule = () => { clearTimeout(timer); timer = setTimeout(addButtons, 150); };
  new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', addButtons);
  else addButtons();
})();
