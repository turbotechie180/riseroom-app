// Push messages. If the push library can't load (network blocked), the app shell below still works.
try {
importScripts('https://www.gstatic.com/firebasejs/10.12.0/firebase-app-compat.js','https://www.gstatic.com/firebasejs/10.12.0/firebase-messaging-compat.js');
firebase.initializeApp({
    apiKey: "AIzaSyAazku6leGpSIL5FHbhnYkMLwusSFlm7ec",
    authDomain: "dee-artists.firebaseapp.com",
    projectId: "dee-artists",
    storageBucket: "dee-artists.firebasestorage.app",
    messagingSenderId: "945368219353",
    appId: "1:945368219353:web:2a1e8b92b88e45e6b788c8"
  });
const messaging = firebase.messaging();
messaging.onBackgroundMessage(p => {
  const n = p.notification || {};
  return self.registration.showNotification(n.title || 'Riseroom', {
    body: n.body || '',
    icon: 'assets/icons/artist-icon-192.png',
    badge: 'assets/icons/artist-badge-96.png',
    data: { url: (p.fcmOptions && p.fcmOptions.link) || 'artist-portal.html' }
  });
});
} catch (err) { /* push not available right now */ }
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || 'artist-portal.html';
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(list => {
    for (const c of list) { if ('focus' in c) return c.focus(); }
    return self.clients.openWindow(url);
  }));
});
// DEE RECORDS app shell.
// Pages (HTML): get the fresh page first so updates show at once. If the network is slow (over 3.5 seconds) or offline, show the saved copy.
// Scripts, styles and images: show the saved copy straight away, then refresh it in the background. Pages load new versions by changing ?v=.
const CACHE = 'riseroom-shell-v67';
// Safari refuses pages served by a service worker if they were redirected. Rebuild any redirected reply as a plain one.
const clean = res => (res && res.redirected)
  ? res.blob().then(b => new Response(b, { status: res.status, statusText: res.statusText, headers: res.headers }))
  : Promise.resolve(res);
// Files the portal needs. They are saved during the update so the first open after an update is instant.
const CORE = ["./", "artist-portal.html", "artist-app.webmanifest", "assets/riseroom-logo.png", "assets/supabase-config.js", "assets/dee-error-log.js?v=1", "assets/dee-media-session.js?v=4", "assets/artist-portal-v2.css?v=3", "assets/artist-community-x.css?v=18", "assets/artist-extras.css?v=1", "assets/dee-motion.css?v=1", "assets/dee-blocks.css?v=1", "assets/icons/artist-apple-touch-icon.png", "assets/artist-theme.css?v=3", "assets/artist-app-feel.css?v=1", "assets/icons/artist-icon-192.png", "assets/riseroom-logo.png", "artist-policies.html", "artist-rules.html", "assets/dee-image-fix.js?v=1", "assets/artist-portal.js?v=907-artist-v18", "assets/artist-extras.js?v=4", "assets/artist-extras2.js?v=2", "assets/starfield.js?v=mobile-safe-2", "assets/dee-celebrate.js", "assets/dee-avatars.js", "assets/artist-avatar.js?v=2", "assets/artist-extras3.js", "assets/dee-sitecontrol.js?v=1", "assets/dee-blocks.js?v=1", "assets/artist-placement.js?v=1", "assets/artist-plans.js?v=1", "assets/artist-wallet.js?v=110", "assets/artist-invite.js?v=1", "assets/artist-pass-manage.js?v=2", "assets/dee-motion.js?v=1", "assets/dee-confetti.js?v=2", "assets/artist-theme.js?v=4", "assets/artist-community.js?v=51", "assets/artist-badges.js?v=8", "assets/artist-hub.js?v=4", "assets/artist-home18.js?v=26", "assets/dee-listen-shared.js?v=1", "assets/artist-listen-earn.js?v=84", "assets/artist-growth.js?v=3", "assets/artist-distribution.js?v=17", "assets/artist-earn-alerts.js?v=6", "assets/artist-edit-release.js?v=1", "assets/artist-retry-payment.js?v=1", "assets/theme.js?v=17144", "assets/dee-upload-overlay.js?v=1", "assets/listener.css?v=28", "assets/dee-whats-new.css?v=1", "assets/dee-whats-new.js?v=1", "assets/artist-campaign.js?v=4", "assets/artist-campaigns-all.js?v=2", "assets/artist-app-feel.js?v=2", "assets/artist-push.js?v=3", "assets/icons/artist-icon-512.png", "assets/icons/artist-badge-96.png", "assets/rr-spend.js?v=9", "assets/rr-room.js?v=18", "assets/rr-polish.css?v=1"];
self.addEventListener('install', e => e.waitUntil(
  caches.open(CACHE)
    .then(c => Promise.all(CORE.map(u => fetch(u, { cache: 'reload' })
      .then(r => { if (r.ok && !r.redirected) return c.put(u, r.clone()); })
      .catch(() => null))))
    .then(() => self.skipWaiting())
));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim())
));
self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  // Same-site GET requests only. Never cache database, payment or other outside calls.
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  // Admin pages and scripts are never served from the saved copy, so admin changes show straight away.
  if (/admin/i.test(url.pathname)) return;
  const isPage = req.mode === 'navigate' || /\.html$/.test(url.pathname) || url.pathname === '/' || url.pathname.endsWith('/');
  if (isPage) {
    e.respondWith((async () => {
      const c = await caches.open(CACHE);
      // Ask the server (not the phone's own web cache) for the page
      const net = fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }).catch(() => fetch(req)).then(res => {
        if (res && res.ok && !res.redirected) c.put(req, res.clone());
        return res;
      });
      const hit = await c.match(req);
      if (!hit) {
        try { return await clean(await net); }
        catch (err) { const fb = await c.match('./artist-portal.html'); if (fb) return clean(fb); throw err; }
      }
      try {
        const res = await Promise.race([net, new Promise(r => setTimeout(() => r(null), 3500))]);
        if (res && res.status < 500) return clean(res);
      } catch (_) {}
      // The saved page was shown because the network was slow. When the fresh page arrives and it is newer, tell the app.
      const old = hit.clone();
      net.then(async res => {
        if (!res || !res.ok) return;
        const [a, b] = await Promise.all([old.text(), res.clone().text()]);
        if (a !== b) (await self.clients.matchAll({ type: 'window' })).forEach(cl => cl.postMessage({ type: 'rr-update' }));
      }).catch(() => null);
      return clean(hit);
    })());
    return;
  }
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const hit = await c.match(req);
    const refresh = fetch(req).then(res => {
      if (res && res.ok && !res.redirected) c.put(req, res.clone());
      return res;
    });
    if (hit) { refresh.catch(() => null); return clean(hit); }
    return clean(await refresh);
  })());
});
