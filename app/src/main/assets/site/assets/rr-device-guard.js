/* Riseroom: one account per person (per phone).
   After sign-in (and on every visit), asks the database whether this account may be used on this phone.
   - A new account made on a phone that already has a Riseroom account is suspended (dee_device_guard).
   - A suspended account is signed out with a clear message.
   The CEO's own phones are exempt (dee_device_guard_exempt). Needs SQL_one_account_per_phone_1.sql. */
(function () {
  'use strict';
  if (!window.supabase || !window.DEE_SUPABASE_URL || !window.DEE_SUPABASE_ANON_KEY) return;
  var c;
  try { c = window.supabase.createClient(window.DEE_SUPABASE_URL, window.DEE_SUPABASE_ANON_KEY, { auth: { detectSessionInUrl: false } }); } catch (_) { return; }
  var shown = false, checking = false;

  function deviceId() {
    var d = null;
    try { d = localStorage.getItem('dee_device_id'); if (!d) { d = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(36).slice(2)); localStorage.setItem('dee_device_id', d); } } catch (_) {}
    return d;
  }

  function block(reason) {
    if (shown) return; shown = true;
    var second = reason === 'second_account';
    var title = second ? 'One account per person' : 'This account is suspended';
    var text = second
      ? 'This phone already has a Riseroom account, so this new account can\'t be used. Sign in with your first account instead.'
      : 'You can\'t use this account right now.';
    var w = document.createElement('div');
    w.setAttribute('role', 'alertdialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-labelledby', 'rrBlockT');
    w.style.cssText = 'position:fixed!important;inset:0!important;z-index:2147483646!important;display:grid!important;place-items:center;padding:24px;background:rgba(5,9,18,.94);color:#eef4ff;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;text-align:center';
    w.innerHTML = '<div style="max-width:360px"><img src="assets/riseroom-logo.png" alt="" width="56" height="56" style="border-radius:14px;margin:0 auto 16px;display:block">' +
      '<h2 id="rrBlockT" style="margin:0 0 10px;font-size:22px">' + title + '</h2>' +
      '<p style="margin:0 0 10px;color:#b8c6dc;line-height:1.5">' + text + '</p>' +
      '<p style="margin:0 0 20px;color:#93a6c2;font-size:14px;line-height:1.5">If you think this is a mistake, email <a href="mailto:riseroom.ng@gmail.com" style="color:#9cc8ff">riseroom.ng@gmail.com</a>.</p>' +
      '<button type="button" id="rrBlockOk" style="min-height:50px;padding:0 28px;border:0;border-radius:999px;background:#4a7be0;color:#fff;font-size:16px;font-weight:700;cursor:pointer">' + (second ? 'Sign in with my first account' : 'OK') + '</button></div>';
    (document.body || document.documentElement).appendChild(w);
    var ok = w.querySelector('#rrBlockOk'); ok.focus();
    try { c.auth.signOut(); } catch (_) {}
    ok.addEventListener('click', function () { location.replace(location.pathname.indexOf('artist-portal') >= 0 ? location.pathname : '/artist-portal'); });
  }

  async function check() {
    if (checking || shown) return; checking = true;
    try {
      var s = await c.auth.getSession();
      if (!(s && s.data && s.data.session)) return;
      var r = await c.rpc('dee_device_guard', { p_device_id: deviceId() });
      if (r && r.data && r.data.ok === false) block(r.data.reason);
    } catch (_) { /* never lock people out because of a network error */ }
    finally { checking = false; }
  }

  // Give the portal a moment to record the sign-in (dee_record_sign_in) first.
  setTimeout(check, 2500);
  try { c.auth.onAuthStateChange(function (ev) { if (ev === 'SIGNED_IN') setTimeout(check, 2500); }); } catch (_) {}
  window.rrDeviceId = deviceId;
})();
