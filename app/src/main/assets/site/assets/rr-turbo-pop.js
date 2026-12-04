/* TURBO pop-up help for Riseroom pages.
   A floating "Ask TURBO" button opens the TURBO chat in a panel (turbo.html?embed=1). */
(function () {
  'use strict';
  if (window.__rrTurboPop) return; window.__rrTurboPop = true;
  var css =
    '.rr-tf{position:fixed;right:16px;bottom:calc(16px + env(safe-area-inset-bottom));z-index:2147482000;display:flex;align-items:center;gap:9px;' +
    'min-height:54px;padding:6px 18px 6px 6px;border-radius:999px;border:1px solid rgba(56,225,255,.35);background:#0a1a33;color:#f4f6ff;cursor:pointer;' +
    'font:600 15px/1 -apple-system,BlinkMacSystemFont,"Inter",system-ui,"Segoe UI",Roboto,sans-serif;box-shadow:0 14px 36px rgba(0,0,0,.5),0 0 26px rgba(56,225,255,.22);' +
    'transition:transform .25s cubic-bezier(.2,.75,.2,1),opacity .25s}' +
    '.rr-tf:hover{transform:translateY(-2px)}.rr-tf:active{transform:scale(.97)}.rr-tf:focus-visible{outline:3px solid #38e1ff;outline-offset:3px}' +
    '.rr-tf svg{width:42px;height:42px;flex:none}.rr-tf .rr-dot{position:absolute;left:38px;top:8px;width:10px;height:10px;border-radius:50%;background:#35d07f;box-shadow:0 0 0 2px #0a1a33}' +
    '.rr-tf.open{opacity:0;pointer-events:none;transform:scale(.9)}' +
    '.rr-tb{position:fixed;right:16px;bottom:calc(84px + env(safe-area-inset-bottom));z-index:2147482000;max-width:230px;padding:12px 14px;border-radius:16px 16px 4px 16px;' +
    'background:#f4f6ff;color:#0a1a33;font:500 14px/1.4 -apple-system,BlinkMacSystemFont,"Inter",system-ui,sans-serif;box-shadow:0 14px 34px rgba(0,0,0,.4);' +
    'opacity:0;transform:translateY(8px);transition:opacity .3s,transform .3s;pointer-events:none}.rr-tb.on{opacity:1;transform:none;pointer-events:auto;cursor:pointer}' +
    '.rr-tb b{display:block;font-weight:700}' +
    '.rr-tp{position:fixed;right:16px;bottom:calc(16px + env(safe-area-inset-bottom));z-index:2147482500;width:400px;height:min(640px,calc(100vh - 32px));height:min(640px,calc(100dvh - 32px));' +
    'border-radius:22px;overflow:hidden;background:#050912;border:1px solid rgba(56,225,255,.3);box-shadow:0 30px 80px rgba(0,0,0,.6);' +
    'opacity:0;transform:translateY(18px) scale(.97);transform-origin:100% 100%;transition:opacity .28s,transform .32s cubic-bezier(.2,.75,.2,1);pointer-events:none}' +
    '.rr-tp.on{opacity:1;transform:none;pointer-events:auto}.rr-tp iframe{display:block;width:100%;height:100%;border:0;background:#050912}' +
    '.rr-tp .rr-tl{position:absolute;inset:0;display:grid;place-items:center;color:#8fa3bb;font:500 14px -apple-system,system-ui,sans-serif}' +
    '@media (max-width:560px){.rr-tp{right:0;left:0;bottom:0;width:auto;height:calc(100vh - 40px);height:calc(100dvh - 40px);border-radius:22px 22px 0 0;border-bottom:0}}' +
    'body:has(.rr-cc.on) .rr-tf,body:has(.rr-cc.on) .rr-tb{display:none}' +
    '@media (prefers-reduced-motion:reduce){.rr-tf,.rr-tp,.rr-tb{transition:none}}';
  var icon = '<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false"><defs><linearGradient id="rrtg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#38e1ff"/><stop offset="1" stop-color="#e2c46d"/></linearGradient></defs>' +
    '<circle cx="50" cy="50" r="49" fill="#081426"/><polygon points="50,14 81,32 81,68 50,86 19,68 19,32" fill="none" stroke="url(#rrtg)" stroke-width="5"/>' +
    '<polygon points="50,30 67,40 67,60 50,70 33,60 33,40" fill="none" stroke="#e2c46d" stroke-width="3"/><circle cx="50" cy="50" r="8" fill="#38e1ff"/></svg>';

  function init() {
    var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    var fab = document.createElement('button');
    fab.type = 'button'; fab.className = 'rr-tf'; fab.setAttribute('aria-haspopup', 'dialog'); fab.setAttribute('aria-expanded', 'false');
    fab.innerHTML = icon + '<span class="rr-dot" aria-hidden="true"></span><span>Ask TURBO</span>';
    var bub = document.createElement('div'); bub.className = 'rr-tb'; bub.setAttribute('role', 'status');
    bub.innerHTML = '<b>Need help?</b>I’m TURBO. Ask me about Listen &amp; Earn, submitting a song or getting paid.';
    var panel = document.createElement('div');
    panel.className = 'rr-tp'; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'TURBO help'); panel.hidden = true;
    panel.innerHTML = '<div class="rr-tl">Starting TURBO…</div>';
    document.body.appendChild(bub); document.body.appendChild(panel); document.body.appendChild(fab);
    var frame = null, isOpen = false, bubTimer = null;

    function open() {
      if (isOpen) return; isOpen = true; hideBubble(true);
      if (!frame) {
        frame = document.createElement('iframe');
        frame.title = 'TURBO, the Riseroom helper'; frame.src = 'turbo.html?embed=1';
        frame.setAttribute('allow', 'clipboard-write');
        frame.addEventListener('load', function () { var l = panel.querySelector('.rr-tl'); if (l) l.remove(); });
        panel.appendChild(frame);
      }
      panel.hidden = false; fab.classList.add('open'); fab.setAttribute('aria-expanded', 'true');
      requestAnimationFrame(function () { panel.classList.add('on'); });
      setTimeout(function () { try { frame.focus(); } catch (e) {} }, 350);
    }
    function close() {
      if (!isOpen) return; isOpen = false;
      panel.classList.remove('on'); fab.classList.remove('open'); fab.setAttribute('aria-expanded', 'false');
      setTimeout(function () { if (!isOpen) panel.hidden = true; }, 340);
      fab.focus();
    }
    function hideBubble(forever) {
      bub.classList.remove('on'); clearTimeout(bubTimer);
      if (forever) try { sessionStorage.setItem('rr-turbo-bubble', '1'); } catch (e) {}
    }
    fab.addEventListener('click', function () { isOpen ? close() : open(); });
    bub.addEventListener('click', open);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && isOpen) close(); });
    document.addEventListener('click', function (e) {
      var t = e.target && e.target.closest ? e.target.closest('[data-rr-turbo]') : null;
      if (t) { e.preventDefault(); open(); }
    });
    window.addEventListener('message', function (e) {
      if (e.origin === location.origin && e.data && e.data.rr === 'turbo-close') close();
    });
    // A friendly hello once per visit, after a short pause.
    var seen = false; try { seen = sessionStorage.getItem('rr-turbo-bubble') === '1'; } catch (e) {}
    if (!seen) {
      setTimeout(function () {
        if (isOpen || document.querySelector('.rr-cc.on')) return;
        bub.classList.add('on'); try { sessionStorage.setItem('rr-turbo-bubble', '1'); } catch (e) {}
        bubTimer = setTimeout(function () { hideBubble(false); }, 9000);
      }, 7000);
    }
    if (/[?&]turbo=1(&|$)/.test(location.search)) open();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
