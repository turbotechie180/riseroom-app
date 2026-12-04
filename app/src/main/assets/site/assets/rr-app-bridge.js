/* Riseroom Android app bridge.
   Does nothing in a normal browser. Inside the Riseroom app (which adds window.RiseroomApp):
   - hides the web bottom bar and web push banner, because the app shows its own
   - tells the app whether someone is signed in and which tab is open
   - saves the app's push notification token for the signed-in account */
(function () {
  'use strict';
  var app = window.RiseroomApp;
  if (!app || typeof app.postMessage !== 'function') return;

  document.documentElement.classList.add('rr-in-app');
  var st = document.createElement('style');
  st.textContent =
    'html.rr-in-app .artist-bottom-dock{display:none!important}' +
    'html.rr-in-app #pushBar{display:none!important}';
  (document.head || document.documentElement).appendChild(st);

  function visible(el) {
    if (!el || el.hidden) return false;
    var cs = getComputedStyle(el);
    return cs.display !== 'none' && cs.visibility !== 'hidden';
  }

  var last = '';
  function report() {
    var signedIn = visible(document.getElementById('dashboard'));
    var cur = document.querySelector('.artist-bottom-dock [aria-current="page"]');
    var tab = cur ? cur.getAttribute('data-tab') : '';
    if (visible(document.getElementById('apMoreSheet'))) tab = 'more';
    var s = JSON.stringify({ type: 'state', signedIn: signedIn, tab: tab || 'home' });
    if (s === last) return;
    last = s;
    try { app.postMessage(s); } catch (e) {}
  }
  setInterval(report, 700);
  document.addEventListener('click', function () { setTimeout(report, 80); }, true);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', report);
  else report();

  var db = null;
  function client() {
    if (db) return db;
    if (!window.supabase || !window.DEE_SUPABASE_URL || !window.DEE_SUPABASE_ANON_KEY) return null;
    db = window.supabase.createClient(window.DEE_SUPABASE_URL, window.DEE_SUPABASE_ANON_KEY);
    return db;
  }

  // Called by the app with its push token once the person is signed in.
  window.rrNativePush = function (token) {
    if (!token || window.__rrPushSaved === token) return;
    var c = client();
    if (!c) return;
    c.auth.getSession().then(function (r) {
      var s = r && r.data && r.data.session;
      if (!s) return null;
      return c.from('dee_push_tokens')
        .upsert({ token: token, user_id: s.user.id, platform: 'android', updated_at: new Date().toISOString() }, { onConflict: 'token' })
        .then(function (res) {
          if (res.error) return null;
          window.__rrPushSaved = token;
          // One phone, one token, so nobody gets the same alert twice.
          return c.from('dee_push_tokens').delete().eq('user_id', s.user.id).neq('token', token);
        });
    }).catch(function () {});
  };
})();
