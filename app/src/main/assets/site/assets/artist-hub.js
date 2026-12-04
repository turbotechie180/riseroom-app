window.deeSafeMsg=window.deeSafeMsg||function(m){var t=String(m||'');if(/column|relation|function|permission denied|violates|duplicate key|syntax|PGRST|schema|constraint|could not find|postgres|sql|jwt|rpc|stack/i.test(t))return 'Something went wrong on our side. Please try again. If it keeps happening, contact Riseroom support.';return t;};
/* Artist hub: an artist makes a link page for their own approved release (single, EP or album),
   and adds their platform links (Spotify, Apple Music and so on) to it. */
(() => {
  'use strict';
  const client = () => (window.DeePortalCtx && window.DeePortalCtx.db) || null;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const SITE = 'https://deerecords.com.ng';
  const PLATFORMS = [
    ['spotify_url', 'Spotify'], ['apple_music_url', 'Apple Music'], ['audiomack_url', 'Audiomack'],
    ['youtube_url', 'YouTube'], ['boomplay_url', 'Boomplay'], ['deezer_url', 'Deezer'], ['tidal_url', 'Tidal']
  ];
  const slugify = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50) || 'release';
  const pageUrl = (slug) => SITE + '/dee.html?release=' + encodeURIComponent(slug);

  const say = (t, bad) => { const el = document.getElementById('hubMsg'); if (el) { el.textContent = t; el.style.color = bad ? '#ff8f8f' : ''; } };
  const copy = async (text) => {
    try { await navigator.clipboard.writeText(text); say('Link copied.'); }
    catch (_) { say(text); }
  };

  const linkFields = (id, current) => PLATFORMS.map(([key, label]) =>
    '<label style="display:grid;gap:4px"><span class="p-muted" style="font-size:13px">' + esc(label) + '</span>' +
    '<input type="url" inputmode="url" placeholder="https://…" value="' + esc((current && current[key]) || '') + '" ' +
    'data-hub-link="' + esc(key) + '" data-hub-id="' + esc(id) + '" style="width:100%;min-width:0"></label>'
  ).join('');

  const rowHtml = (r) => {
    const head = '<div style="display:grid;gap:4px"><strong>' + esc(r.title) + '</strong><span class="p-muted" style="font-size:13px">' + esc(r.status || 'approved') + '</span></div>';
    if (r.page_id) {
      const url = pageUrl(r.slug);
      return '<div class="p-card" style="display:grid;gap:10px;padding:14px">' + head +
        '<input readonly value="' + esc(url) + '" style="width:100%;min-width:0" aria-label="Your link for ' + esc(r.title) + '">' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="p-btn" data-hub-copy="' + esc(url) + '">Copy link</button>' +
        '<a class="p-btn" href="' + esc(url) + '" target="_blank" rel="noopener">Open</a></div>' +
        '<div style="display:grid;gap:8px">' + linkFields(r.id, r.platform_links) + '</div>' +
        '<div><button type="button" class="p-btn primary" data-hub-save="' + esc(r.id) + '">Save my platform links</button></div></div>';
    }
    return '<div class="p-card" style="display:grid;gap:10px;padding:14px">' + head +
      '<label style="display:grid;gap:4px"><span class="p-muted" style="font-size:13px">Link name (letters, numbers, dashes)</span>' +
      '<input value="' + esc(slugify(r.title)) + '" maxlength="60" data-hub-slug="' + esc(r.id) + '" style="width:100%;min-width:0"></label>' +
      '<div style="display:grid;gap:8px">' + linkFields(r.id, {}) + '</div>' +
      '<div><button type="button" class="p-btn primary" data-hub-create="' + esc(r.id) + '">Create my link page</button></div></div>';
  };

  const load = async () => {
    const box = document.getElementById('hubBody');
    const d = client();
    if (!box || !d) return;
    box.innerHTML = '<p class="p-muted">Loading your releases…</p>';
    try {
      const { data, error } = await d.rpc('dee_artist_hub_releases');
      if (error) throw error;
      const rows = Array.isArray(data) ? data : [];
      box.innerHTML = rows.length
        ? rows.map(rowHtml).join('')
        : '<p class="p-muted">No approved releases yet. Once a single, EP or album is approved, you can make its link page here.</p>';
    } catch (e) {
      box.innerHTML = '<p class="p-muted" style="color:#ff8f8f">Could not load your releases: ' + esc(window.deeSafeMsg(e.message) || e) + '</p>';
    }
  };

  // Reads the platform boxes for one release. Only https links are kept.
  const collectLinks = (id) => {
    const out = {};
    document.querySelectorAll('[data-hub-link][data-hub-id="' + id + '"]').forEach((i) => {
      const v = (i.value || '').trim();
      if (v) out[i.dataset.hubLink] = v;
    });
    return out;
  };

  const create = async (id) => {
    const input = document.querySelector('[data-hub-slug="' + id + '"]');
    const d = client();
    if (!input || !d) return;
    const slug = slugify(input.value);
    if (!/^[a-z0-9-]{2,60}$/.test(slug)) { say('Use 2 to 60 letters, numbers or dashes for the link name.', true); return; }
    say('Creating your link page…');
    try {
      const { data, error } = await d.rpc('dee_artist_hub_create_page', { p_submission: id, p_slug: slug, p_links: collectLinks(id) });
      if (error) throw error;
      say(data && data.existing ? 'That release already has a link page.' : 'Your link page is ready.');
      await load();
    } catch (e) {
      say(e.message || 'Could not create the link page.', true);
    }
  };

  const saveLinks = async (id) => {
    const d = client();
    if (!d) return;
    say('Saving your links…');
    try {
      const { error } = await d.rpc('dee_artist_hub_save_links', { p_submission: id, p_links: collectLinks(id) });
      if (error) throw error;
      say('Your platform links are saved. The link page now shows them.');
      await load();
    } catch (e) {
      say(e.message || 'Could not save the links.', true);
    }
  };

  document.addEventListener('click', (e) => {
    const c = e.target.closest && e.target.closest('[data-hub-create],[data-hub-save],[data-hub-copy],[data-go-tab="hub"],[data-go="hub"],[data-tab="hub"]');
    if (!c) return;
    if (c.dataset.hubCreate) { create(c.dataset.hubCreate); return; }
    if (c.dataset.hubSave) { saveLinks(c.dataset.hubSave); return; }
    if (c.dataset.hubCopy) { copy(c.dataset.hubCopy); return; }
    setTimeout(load, 60);
  });
})();
