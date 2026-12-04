/* Riseroom cookie choices.
   Loads first in <head>. Ads and analytics only run after "Accept all".
   Choice is saved on this device; "Cookie settings" links reopen the panel. */
(function () {
  'use strict';
  var KEY = 'rr-cookie-consent';
  var AD_KEY = 'babf7d2a7e60d4e1c0a9b9c4a3e76a8f';
  var AD_SRC = 'https://bicea.org/22/';
  var root = document.documentElement;
  var inFrame = false;
  try { inFrame = window.top !== window.self; } catch (e) { inFrame = true; }

  function read() {
    try { var o = JSON.parse(localStorage.getItem(KEY) || 'null'); return o && (o.v === 'all' || o.v === 'essential') ? o.v : null; }
    catch (e) { return null; }
  }
  var choice = read();
  function adsOK() { return choice === 'all'; }
  if (!adsOK()) root.classList.add('rr-noads');

  window.RRConsent = {
    choice: function () { return choice; },
    ads: adsOK,
    analytics: adsOK,
    set: set,
    open: function () { show(true); }
  };

  // Hide empty "Sponsored" boxes when ads are off.
  var css = 'html.rr-noads #homeAdsBlock,html.rr-noads #listenAdsBlock,html.rr-noads #tasksAdsBlock,html.rr-noads #communityAdsBlock,' +
    'html.rr-noads #authAdBlock,html.rr-noads #releaseAdBlock,html.rr-noads #walletAdsBlock,html.rr-noads #deeNativeBlock,html.rr-noads [data-rr-ad-block]{display:none!important}' +
    '.rr-cc{position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:2147483000;max-width:540px;margin:0 auto;' +
    'background:#0f2242;color:#eef4ff;border:1px solid rgba(120,170,255,.28);border-radius:20px;padding:18px 18px 16px;box-shadow:0 24px 60px rgba(0,0,0,.55);' +
    'font:15px/1.5 -apple-system,BlinkMacSystemFont,"Inter",system-ui,"Segoe UI",Roboto,sans-serif;transform:translateY(24px);opacity:0;transition:transform .35s cubic-bezier(.2,.75,.2,1),opacity .35s}' +
    '.rr-cc.on{transform:none;opacity:1}.rr-cc h2{margin:0 0 6px;font-size:17px;font-weight:700;letter-spacing:-.01em;color:#eef4ff}.rr-cc p{margin:0 0 14px;color:#c9d6ec}' +
    '.rr-cc a{color:#9cc8ff;font-weight:600}.rr-cc .rr-cc-b{display:grid;grid-template-columns:1fr 1fr;gap:10px}' +
    '.rr-cc button{min-height:46px;border-radius:999px;font-weight:600;font-size:15px;line-height:1;font-family:inherit;cursor:pointer;border:1px solid rgba(120,170,255,.3);background:rgba(255,255,255,.06);color:#eef4ff}' +
    '.rr-cc button.rr-yes{background:#2f72d9;border-color:#2f72d9;color:#fff}.rr-cc button:focus-visible{outline:3px solid #9cc8ff;outline-offset:2px}' +
    '.rr-cc .rr-cc-now{margin:-6px 0 12px;font-size:13px;color:#9fb3d1}' +
    '@media (prefers-reduced-motion:reduce){.rr-cc{transition:none}}';
  css += '.rr-ad-pending{height:0!important;min-height:0!important;margin-top:0!important;margin-bottom:0!important;padding-top:0!important;padding-bottom:0!important;overflow:hidden!important;border:0!important}';
  var st = document.createElement('style'); st.textContent = css;
  (document.head || root).appendChild(st);

  function pageHasAds() {
    return !!document.querySelector('#homeAdsBlock,#listenAdsBlock,#tasksAdsBlock,#communityAdsBlock,[data-rr-ad],[data-rr-ad-block],script[src*="ads.js"]');
  }

  // Ad spots written as <div data-rr-ad></div> load only when allowed.
  function activateAds() {
    if (!adsOK()) return;
    var spots = document.querySelectorAll('[data-rr-ad]:not([data-rr-ad-done])');
    for (var i = 0; i < spots.length; i++) {
      var s = spots[i]; s.setAttribute('data-rr-ad-done', '1');
      var key = s.getAttribute('data-rr-ad') || AD_KEY;
      var f = document.createElement('iframe');
      f.setAttribute('width', '468'); f.setAttribute('height', '60'); f.setAttribute('scrolling', 'no'); f.setAttribute('frameborder', '0');
      f.setAttribute('title', 'Sponsored'); f.style.border = '0'; f.style.maxWidth = '100%';
      f.srcdoc = '<script>atOptions = {"key":"' + key + '","format":"iframe","height":60,"width":468,"params":{}};<\/script><script src="' + AD_SRC + key + '"><\/script>';
      s.appendChild(f);
    }
  }

  // A "Sponsored" box stays folded away until an ad has really drawn inside it,
  // so the page never shows an empty gap when no ad comes back.
  var AD_BLOCKS = '#homeAdsBlock,#releaseAdBlock,#walletAdsBlock,#communityAdsBlock,#tasksAdsBlock,#listenAdsBlock,#authAdBlock,[data-rr-ad-block]';
  function adDrawn(block) {
    var frames = block.querySelectorAll('iframe');
    for (var i = 0; i < frames.length; i++) {
      var f = frames[i], d = null;
      try { d = f.contentDocument; } catch (e) { d = null; }
      if (d && d.body) {
        var inner = d.body.querySelectorAll('iframe,img,a,ins,div,span');
        for (var j = 0; j < inner.length; j++) {
          var r = inner[j].getBoundingClientRect();
          if (r.height > 20 && r.width > 50) return true;
        }
      } else if (f.getAttribute('src') && f.offsetHeight > 20) {
        return true; // another site's frame that has drawn at a real size
      }
    }
    return false;
  }
  function watchAds() {
    if (!adsOK()) return;
    var blocks = document.querySelectorAll(AD_BLOCKS);
    for (var i = 0; i < blocks.length; i++) {
      var b = blocks[i];
      if (b.getAttribute('data-rr-filled') === '1') continue;
      if (adDrawn(b)) { b.classList.remove('rr-ad-pending'); b.setAttribute('data-rr-filled', '1'); }
      else b.classList.add('rr-ad-pending');
    }
  }
  if (!inFrame) setInterval(watchAds, 800);

  var box = null;
  function show(fromSettings) {
    if (inFrame) return;
    if (!document.body) { document.addEventListener('DOMContentLoaded', function () { show(fromSettings); }); return; }
    if (!box) {
      box = document.createElement('div');
      box.className = 'rr-cc'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Cookie choices');
      var priv = /\/privacy(\.html)?$/.test(location.pathname) ? '#cookies' : 'privacy#cookies';
      box.innerHTML = '<h2>Cookies on Riseroom</h2>' +
        '<p>We use essential cookies to keep you signed in and the site working. With your OK, we also use analytics and advertising cookies from us and our ad partners. <a href="' + priv + '">Cookie details</a></p>' +
        '<p class="rr-cc-now" hidden></p>' +
        '<div class="rr-cc-b"><button type="button" class="rr-no">Essential only</button><button type="button" class="rr-yes">Accept all</button></div>';
      box.querySelector('.rr-yes').addEventListener('click', function () { set('all'); });
      box.querySelector('.rr-no').addEventListener('click', function () { set('essential'); });
      document.body.appendChild(box);
    }
    var now = box.querySelector('.rr-cc-now');
    if (fromSettings && choice) { now.hidden = false; now.textContent = 'Your choice now: ' + (choice === 'all' ? 'Accept all' : 'Essential only') + '.'; }
    else now.hidden = true;
    box.hidden = false;
    requestAnimationFrame(function () { box.classList.add('on'); });
  }
  function hide() { if (!box) return; box.classList.remove('on'); setTimeout(function () { if (box) box.hidden = true; }, 360); }

  function set(v) {
    var before = choice;
    choice = v === 'all' ? 'all' : 'essential';
    try { localStorage.setItem(KEY, JSON.stringify({ v: choice, t: Date.now() })); } catch (e) {}
    root.classList.toggle('rr-noads', !adsOK());
    hide();
    // Ads are set up as the page loads, so reload once to switch them on or off.
    if (before !== choice && pageHasAds() && (choice === 'all' || before === 'all')) { setTimeout(function () { location.reload(); }, 250); return; }
    activateAds();
  }

  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('[data-rr-cookie-settings]') : null;
    if (t) { e.preventDefault(); show(true); }
  });
  document.addEventListener('DOMContentLoaded', function () {
    activateAds();
    if (!choice) show(false);
  });
})();
