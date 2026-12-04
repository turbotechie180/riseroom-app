/* Riseroom Android app: runs first. The app shows no ads, so cookie choice is
   "essential only" (no ad or advertising cookies) and the cookie banner isn't needed. */
(function () {
  try {
    if (!localStorage.getItem('rr-cookie-consent')) {
      localStorage.setItem('rr-cookie-consent', JSON.stringify({ v: 'essential', t: Date.now() }));
    } else {
      var o = JSON.parse(localStorage.getItem('rr-cookie-consent') || 'null');
      if (!o || o.v !== 'essential') localStorage.setItem('rr-cookie-consent', JSON.stringify({ v: 'essential', t: Date.now() }));
    }
  } catch (e) {}
  document.documentElement.classList.add('rr-app', 'rr-noads');
})();
