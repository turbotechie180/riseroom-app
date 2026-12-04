/* Riseroom Android app: phone features.
   Does nothing in a normal browser. Inside the app (which adds window.RiseroomNative):
   - Share buttons open the phone's share sheet (WhatsApp, Instagram, SMS ...)
   - After sign-in, the app asks once to allow notifications, then saves this phone's
     push token for the signed-in account, so alerts arrive even when the app is closed */
(function () {
  'use strict';
  var nat = window.RiseroomNative;
  if (!nat || typeof nat.share !== 'function') return;
  document.documentElement.classList.add('rr-in-app-native');

  // ---------- Share ----------
  try {
    navigator.share = function (d) {
      d = d || {};
      nat.share(String(d.title || ''), String(d.text || ''), String(d.url || ''));
      return Promise.resolve();
    };
    navigator.canShare = function () { return true; };
  } catch (_) {}

  // ---------- Tell the app when the screen is ready (ends the opening animation) ----------
  (function readyWatch() {
    var shown = function (id) { var e = document.getElementById(id); return e && !e.hidden && getComputedStyle(e).display !== 'none'; };
    var n = 0, iv = setInterval(function () {
      if (shown('dashboard') || shown('authArea') || ++n > 40) {
        clearInterval(iv);
        try { if (nat.ready) nat.ready(); } catch (_) {}
      }
    }, 150);
  })();

  // ---------- App logo on the sign-in screen ----------
  (function logo() {
    var card = document.querySelector('#authArea .ap-auth-card');
    if (!card) { setTimeout(logo, 300); return; }
    if (document.querySelector('.rr-app-logo')) return;
    var d = document.createElement('div');
    d.className = 'rr-app-logo';
    d.innerHTML = '<svg viewBox="0 0 120 120" aria-hidden="true"><defs><linearGradient id="rrLg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5aa2ff"/><stop offset="1" stop-color="#2f6fdb"/></linearGradient></defs>' +
      '<rect width="120" height="120" rx="28" fill="#10284f"/><path d="M30 92V56a30 30 0 0 1 60 0v36z" fill="url(#rrLg)"/>' +
      '<rect x="40" y="70" width="10" height="18" rx="3" fill="#eef2fb"/><rect x="55" y="60" width="10" height="28" rx="3" fill="#fff"/><rect x="70" y="48" width="10" height="40" rx="3" fill="#e2c06b"/>' +
      '<rect x="26" y="90" width="68" height="5" rx="2.5" fill="#eef2fb"/></svg>';
    card.parentNode.insertBefore(d, card);
  })();

  // ---------- Push notifications ----------
  var client = null;
  function db() {
    if (!client && window.supabase && window.DEE_SUPABASE_URL && window.DEE_SUPABASE_ANON_KEY) {
      client = window.supabase.createClient(window.DEE_SUPABASE_URL, window.DEE_SUPABASE_ANON_KEY);
    }
    return client;
  }
  var savedFor = '';
  async function saveToken(token) {
    var c = db(); if (!c || !token) return;
    var r = await c.auth.getSession();
    var s = r && r.data && r.data.session; if (!s) return;
    if (savedFor === s.user.id + ':' + token) return;
    var up = await c.from('dee_push_tokens').upsert(
      { token: token, user_id: s.user.id, platform: 'android_app', updated_at: new Date().toISOString() },
      { onConflict: 'token' });
    if (up.error) return;
    savedFor = s.user.id + ':' + token;
    // One phone, one token, so nobody gets the same alert twice.
    await c.from('dee_push_tokens').delete().eq('user_id', s.user.id).neq('token', token);
  }

  window.rrNativeEvent = function (type, data) {
    if (type === 'pushToken' && data && data.token) saveToken(data.token).catch(function () {});
  };

  function signedIn() {
    var d = document.getElementById('dashboard');
    return !!(d && !d.hidden && getComputedStyle(d).display !== 'none');
  }
  var ASKED = 'rr-app-notify-asked';
  var done = false;
  setInterval(function () {
    if (done || !signedIn()) return;
    done = true;
    var asked = false; try { asked = localStorage.getItem(ASKED) === '1'; } catch (_) {}
    if (nat.notificationsAllowed() || !asked) {
      // Already allowed: just fetch the token. Not asked yet: Android shows its question once.
      setTimeout(function () {
        try { localStorage.setItem(ASKED, '1'); } catch (_) {}
        nat.enableNotifications();
      }, nat.notificationsAllowed() ? 0 : 2500);
    }
  }, 1500);
})();
