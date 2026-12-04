/* Signed-in move from the old DEE RECORDS artist portal.
   deerecords.com.ng/artist-portal.html sends people here with their sign-in in the link
   (after the #, which never reaches any server). This saves that sign-in, removes it from
   the address bar straight away, and reloads the portal already signed in. */
(function () {
  'use strict';
  var h = location.hash || '';
  if (h.indexOf('rr_rt=') < 0) return;
  var p = new URLSearchParams(h.slice(1));
  var at = p.get('rr_at');
  var rt = p.get('rr_rt');
  var clean = location.pathname + location.search;
  try { history.replaceState(null, '', clean); } catch (e) {}
  if (!at || !rt || !window.supabase || !window.DEE_SUPABASE_URL) return;

  var st = document.createElement('style');
  st.textContent = 'html.rr-handoff body{visibility:hidden}' +
    'html.rr-handoff{background:#081833}';
  document.head.appendChild(st);
  document.documentElement.classList.add('rr-handoff');

  var finished = false;
  function done() {
    if (finished) return;
    finished = true;
    location.replace(clean);
  }
  try {
    var c = window.supabase.createClient(window.DEE_SUPABASE_URL, window.DEE_SUPABASE_ANON_KEY, {
      auth: { detectSessionInUrl: false }
    });
    c.auth.setSession({ access_token: at, refresh_token: rt }).then(done, done);
  } catch (e) { done(); }
  // Never leave the page hidden for long, even on a very slow connection.
  setTimeout(done, 8000);
})();
