/* Artist portal: stats card at the top of the Music tab.
   Reads dee_my_artist_stats(). If that function is not set up yet, the card stays hidden. */
(function () {
  'use strict';
  var MOUNT_ID = 'ap-artist-stats';

  function getDb() {
    var ctx = window.DeePortalCtx || {};
    var d = ctx.db;
    return typeof d === 'function' ? d() : (d || null);
  }

  function num(n) { return Number(n || 0).toLocaleString('en-NG'); }
  function naira(kobo) { return '₦' + Math.round((Number(kobo) || 0) / 100).toLocaleString('en-NG'); }

  function cell(label, value) {
    return '<div style="background:rgba(127,127,127,.08);border-radius:12px;padding:12px">' +
      '<p style="font-size:13px;margin:0 0 4px;opacity:.75">' + label + '</p>' +
      '<p style="font-size:22px;font-weight:500;margin:0">' + value + '</p></div>';
  }

  function render(mount, s) {
    mount.innerHTML =
      '<div style="border:1px solid rgba(127,127,127,.25);border-radius:12px;padding:14px;margin:12px 0">' +
      '<p style="font-size:15px;font-weight:500;margin:0 0 10px">Your stats</p>' +
      '<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px">' +
      cell('Total plays', num(s.total_plays)) +
      cell('Unique listeners', num(s.unique_listeners)) +
      cell('Valid listens', num(s.valid_listens)) +
      cell('Earned from listens', naira(s.earned_kobo)) +
      '</div>' +
      '<p style="font-size:12px;opacity:.65;margin:10px 0 0">Your own listens are not counted.</p></div>';
    mount.hidden = false;
  }

  async function load() {
    var panel = document.getElementById('tab-releases');
    var head = panel && panel.querySelector('.ap-page-head');
    if (!head) return false;
    var db = getDb();
    if (!db) return false;
    var mount = document.getElementById(MOUNT_ID);
    if (!mount) {
      mount = document.createElement('div');
      mount.id = MOUNT_ID;
      mount.hidden = true;
      head.insertAdjacentElement('afterend', mount);
    }
    try {
      var r = await db.rpc('dee_my_artist_stats');
      if (r.error || !r.data) { mount.hidden = true; return true; }
      render(mount, r.data);
    } catch (e) {
      mount.hidden = true;
    }
    return true;
  }

  var tries = 0;
  function start() {
    load().then(function (ok) {
      if (!ok && tries++ < 30) setTimeout(start, 500);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
