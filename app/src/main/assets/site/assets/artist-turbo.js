// TURBO floating button: shows on the artist portal Support tab only, when the admin switch is on.
// Tapping it opens the TURBO chat page in a new tab.
(function turbo(){
  'use strict';
  const ICON = '<svg width="46" height="46" viewBox="0 0 100 100" aria-hidden="true" focusable="false">' +
    '<polygon points="50,4 90,27 90,73 50,96 10,73 10,27" fill="#1e40af"/>' +
    '<polygon points="50,12 82,31 82,69 50,88 18,69 18,31" fill="#1e3a8a"/>' +
    '<path d="M38 40 L16 30 L20 54 L38 62 Z" fill="#38bdf8"/>' +
    '<path d="M62 40 L84 30 L80 54 L62 62 Z" fill="#38bdf8"/>' +
    '<path d="M50 24 L61 36 L61 64 L50 76 L39 64 L39 36 Z" fill="#cbd5e1"/>' +
    '<circle cx="50" cy="50" r="13" fill="#0f172a"/>' +
    '<circle cx="50" cy="50" r="10" fill="#38bdf8"/>' +
    '<circle cx="50" cy="50" r="13" fill="none" stroke="#d9b65d" stroke-width="2.5"/>' +
    '<circle cx="47" cy="47" r="2.8" fill="#ffffff"/></svg>';

  function ctx(){ return window.DeePortalCtx; }
  function sleep(ms){ return new Promise(r => setTimeout(r, ms)); }

  function onSupport(){ return document.body.getAttribute('data-artist-tab') === 'support'; }

  function build(){
    const a = document.createElement('a');
    a.id = 'turboBtn';
    a.href = 'turbo.html';
    a.target = '_blank';
    a.rel = 'noopener';
    a.setAttribute('aria-label', 'Open TURBO chat');
    a.title = 'TURBO';
    a.innerHTML = ICON;
    a.style.cssText = 'position:fixed;right:16px;bottom:calc(112px + env(safe-area-inset-bottom,0px));z-index:900;width:56px;height:56px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:#0f172a;box-shadow:0 0 0 1px #2a3a4f,0 6px 18px rgba(0,0,0,.35);text-decoration:none;cursor:pointer';
    document.body.appendChild(a);

    const sync = () => { a.hidden = !onSupport(); a.style.display = onSupport() ? 'flex' : 'none'; };
    sync();
    new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ['data-artist-tab'] });
  }

  async function start(){
    let c = null;
    for (let i = 0; i < 160 && !c; i++) {
      c = ctx() && ctx().db ? ctx() : null;
      if (!c) await sleep(250);
    }
    if (!c) return;
    for (let i = 0; i < 160 && !(c.account && c.account.id); i++) await sleep(250);
    if (!(c.account && c.account.id)) return;
    try {
      const r = await c.db.rpc('dee_turbo_enabled');
      if (r.error || r.data !== true) return;
      if (!document.getElementById('turboBtn')) build();
    } catch (_) {}
  }

  start();
})();
