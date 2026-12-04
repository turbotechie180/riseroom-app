(function(){
  'use strict';
  if (window.RRConsent && !window.RRConsent.ads()) return;
  // 468x60 banner in the Wallet tab. Built only while the Wallet is visible,
  // so the ad draws at its real size and stays after the page finishes loading.
  function tabVisible(){
    const tab = document.getElementById('tab-wallet');
    if (!tab) return false;
    const cs = window.getComputedStyle(tab);
    return cs.display !== 'none' && cs.visibility !== 'hidden' && tab.offsetHeight > 0;
  }
  function build(){
    const wrap = document.createElement('div');
    wrap.id = 'walletAdsBlock';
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
    if (!tabVisible()) return;
    const tab = document.getElementById('tab-wallet');
    const existing = document.getElementById('walletAdsBlock');
    if (existing && existing.isConnected) return;
    // Below the balance and the "Spend your balance" card, so the money comes first and the ad never pushes it down.
    const hero = document.getElementById('dwHero');
    if (!hero || hero.parentNode !== tab) return;
    const spend = document.getElementById('rsWallet');
    const after = spend && spend.parentNode === tab ? spend : hero;
    after.insertAdjacentElement('afterend', build());
  }
  setInterval(check, 1000);
  check();
})();
