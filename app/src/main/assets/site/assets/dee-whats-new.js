/* DEE RECORDS official updates. Read-only for the public; admins post from Admin → Official updates.
   Artist home fills #deeUpdates. Listener home calls window.DeeUpdates.load('listeners'). */
(function () {
  'use strict';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]; }); }
  var db = null;
  try {
    db = window.supabase.createClient(window.DEE_SUPABASE_URL, window.DEE_SUPABASE_ANON_KEY, {
      auth: { persistSession: false, autoRefreshToken: false, storageKey: 'dee-updates-anon' }
    });
  } catch (e) { db = null; }

  function card(rows) {
    if (!rows.length) return '';
    return '<section class="dwn-card" aria-label="Official updates"><div class="dwn-eyebrow">OFFICIAL UPDATES</div><div class="dwn-list">' +
      rows.map(function (u, i) {
        var when = u.created_at ? new Date(u.created_at).toLocaleDateString('en-GB') : '';
        return '<article class="dwn-item" style="animation-delay:' + (0.07 * i) + 's"><strong>' + esc(u.title) +
          '</strong>' + (when ? '<small>' + esc(when) + '</small>' : '') + '<p>' + esc(u.body) + '</p></article>';
      }).join('') + '</div></section>';
  }

  async function load(audience) {
    if (!db) return '';
    var r = await db.from('dee_site_updates')
      .select('id,title,body,created_at')
      .eq('published', true)
      .in('audience', ['all', audience])
      .order('created_at', { ascending: false })
      .limit(8);
    if (r.error) return '';
    return card(r.data || []);
  }

  window.DeeUpdates = { load: load };
  var slot = document.getElementById('deeUpdates');
  if (slot) load('artists').then(function (h) { slot.innerHTML = h; });
})();
