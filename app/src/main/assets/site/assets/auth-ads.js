(function(){
  'use strict';
  if (window.RRConsent && !window.RRConsent.ads()) return;
  // 468x60 banner at the top of the artist sign-in page (same banner as the home page).
  function addBanner(area){
    if (document.getElementById('authAdBlock')) return;
    const wrap = document.createElement('div');
    wrap.id = 'authAdBlock';
    wrap.className = 'dee-tabs-block';
    wrap.style.cssText = 'margin:16px 0 0;';
    wrap.innerHTML = '<div class="dee-tabs-label">Sponsored</div><div class="ap-ad-slot" aria-label="Sponsored" style="max-width:100%;overflow:hidden;margin:12px auto;text-align:center"></div>';
    const slot = wrap.querySelector('.ap-ad-slot');
    const opts = document.createElement('script');
    opts.textContent = "atOptions = {'key':'babf7d2a7e60d4e1c0a9b9c4a3e76a8f','format':'iframe','height':60,'width':468,'params':{}};";
    const lib = document.createElement('script');
    lib.setAttribute('data-cfasync', 'false');
    lib.src = 'https://bicea.org/22/babf7d2a7e60d4e1c0a9b9c4a3e76a8f';
    slot.appendChild(opts);
    slot.appendChild(lib);
    // Put the banner above the sign-in form (at the top of the sign-in page).
    area.parentNode.insertBefore(wrap, area);
  }
  function check(){
    const area = document.getElementById('authArea');
    if (!area) return;
    const block = document.getElementById('authAdBlock');
    const cs = window.getComputedStyle(area);
    const loading = document.getElementById('artistSessionLoading');
    const dash = document.getElementById('dashboard');
    // Only show it when the sign-in form is really on screen: not while the session is still loading, and not once signed in.
    const showing = !area.hidden && cs.display !== 'none' && area.offsetHeight > 0
      && !(loading && !loading.hidden) && !(dash && !dash.hidden);
    // Once signed in the form is hidden, so take the banner away too (no double banner after login).
    if (!showing) { if (block) block.remove(); return; }
    if (!block) addBanner(area);
  }
  // Check often, so the banner appears whenever the sign-in form is shown, however it is revealed.
  setInterval(check, 800);
  check();
})();
