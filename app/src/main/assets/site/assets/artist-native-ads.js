(function(){
  'use strict';
  if (window.RRConsent && !window.RRConsent.ads()) return;
  // Adsterra native banner in the artist portal: after the 3rd song card on Listen & Earn,
  // or in the Wallet tab, whichever is open. One block per page.
  // The ad runs inside its own frame, so the song list redrawing (it redraws several times
  // while songs load) can't wipe it, and the portal's styles can't hide it. When the frame
  // moves to a new spot it loads a fresh ad there. "Sponsored" only shows once an ad has
  // actually loaded, so there is never an empty box.
  var KEY = '361fa71800f3f10343a041fe0ee48c17';
  var block = null, frame = null, label = null, tries = 0, fitTimer = null;

  function visible(id){
    var t = document.getElementById(id);
    if (!t || t.hidden) return null;
    var cs = window.getComputedStyle(t);
    return cs.display !== 'none' && cs.visibility !== 'hidden' && t.offsetHeight > 0 ? t : null;
  }

  function adPage(){
    return '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<base target="_blank">' +
      '<style>html,body{margin:0;padding:0;background:transparent;overflow:hidden;color:#f3efe6;font-family:system-ui,-apple-system,sans-serif}a{color:inherit}img{max-width:100%;height:auto}</style>' +
      '</head><body><div id="container-' + KEY + '"></div>' +
      '<script async data-cfasync="false" src="https://bicea.org/21/' + KEY + '"><\/script></body></html>';
  }

  function fit(){
    clearTimeout(fitTimer);
    var h = 0;
    try {
      var d = frame.contentDocument;
      var c = d && d.getElementById('container-' + KEY);
      if (c) h = Math.ceil(c.getBoundingClientRect().height);
      if (!h && d && d.body) h = d.body.scrollHeight;
    } catch (e) {}
    if (h > 20) {
      frame.style.height = h + 'px';
      label.hidden = false;
      block.style.margin = '4px 0 14px';
    }
    tries++;
    if (tries < 60) fitTimer = setTimeout(fit, tries < 30 ? 500 : 3000);
  }

  function make(){
    block = document.createElement('div');
    block.id = 'deeNativeBlock';
    block.style.cssText = 'margin:0;';
    label = document.createElement('div');
    label.className = 'dee-tabs-label';
    label.textContent = 'Sponsored';
    label.hidden = true;
    frame = document.createElement('iframe');
    frame.title = 'Sponsored';
    frame.setAttribute('scrolling', 'no');
    frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-forms');
    frame.style.cssText = 'width:100%;height:1px;border:0;display:block;background:transparent';
    // Every time the frame is put in a new place it reloads; measure the new ad each time.
    frame.addEventListener('load', function(){ tries = 0; fit(); });
    block.appendChild(label);
    block.appendChild(frame);
  }

  function place(){
    var where = null, mode = '';
    // Only in Listen & Earn, after the 3rd song. The Wallet keeps just the small 468x60 banner.
    var list = document.getElementById('leList');
    if (list && list.offsetHeight > 0) {
      var rows = list.querySelectorAll('.le-item');
      if (!rows.length) rows = list.querySelectorAll('.le-song');
      if (rows.length) { where = rows[Math.min(2, rows.length - 1)]; mode = 'after'; }
    }
    if (!where) return;
    var first = !block;
    if (first) make();
    var moved = false;
    if (mode === 'after') {
      if (where.nextElementSibling !== block) { where.insertAdjacentElement('afterend', block); moved = true; }
    } else {
      var anchor = document.getElementById('walletAdsBlock') || where.querySelector('header');
      if (anchor && anchor.parentNode === where) {
        if (anchor.nextElementSibling !== block) { anchor.insertAdjacentElement('afterend', block); moved = true; }
      } else if (block.parentNode !== where) {
        where.insertBefore(block, where.firstChild);
        moved = true;
      }
    }
    if (first) frame.srcdoc = adPage();
    else if (moved) { label.hidden = true; frame.style.height = '1px'; block.style.margin = '0'; }
  }

  var queued = false;
  new MutationObserver(function(){
    if (queued) return;
    queued = true;
    setTimeout(function(){ queued = false; place(); }, 250);
  }).observe(document.body, { childList: true, subtree: true });
  setInterval(place, 1500);
  place();
})();
