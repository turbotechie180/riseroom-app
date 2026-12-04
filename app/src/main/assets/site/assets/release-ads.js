(function(){
  'use strict';
  if (window.RRConsent && !window.RRConsent.ads()) return;
  // 468x60 banner shown on the Listen & Earn release page (same banner as the home page).
  function makeBlock(){
    const wrap = document.createElement('div');
    wrap.id = 'releaseAdBlock';
    wrap.className = 'dee-tabs-block';
    wrap.style.cssText = 'margin:12px 0;';
    wrap.innerHTML = '<div class="dee-tabs-label">Sponsored</div><div class="ap-ad-slot" aria-label="Sponsored" style="max-width:100%;overflow:hidden;margin:12px auto;text-align:center"></div>';
    const slot = wrap.querySelector('.ap-ad-slot');
    const KEY = 'babf7d2a7e60d4e1c0a9b9c4a3e76a8f';
    const f = document.createElement('iframe');
    f.setAttribute('width', '468'); f.setAttribute('height', '60');
    f.setAttribute('scrolling', 'no'); f.setAttribute('frameborder', '0');
    f.title = 'Sponsored'; f.style.border = '0'; f.style.maxWidth = '100%';
    // The ad script draws inside its own small page, which works even after the portal has loaded.
    f.srcdoc = '<script>atOptions = {"key":"' + KEY + '","format":"iframe","height":60,"width":468,"params":{}};<\/script>' +
      '<script src="https://bicea.org/22/' + KEY + '"><\/script>';
    slot.appendChild(f);
    return wrap;
  }
  function check(){
    const detail = document.getElementById('leDetail');
    if (!detail) return;
    const card = detail.querySelector('.ln-dcard');
    if (!card || document.getElementById('releaseAdBlock')) return;
    card.insertAdjacentElement('afterend', makeBlock());
  }
  new MutationObserver(check).observe(document.body, {childList: true, subtree: true});
  check();
})();
