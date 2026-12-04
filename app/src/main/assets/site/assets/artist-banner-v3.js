/* DEE RECORDS artist portal: banner slot placed BELOW the quick actions (v3).
   Replaces artist-banner-v2.js. Same script tag, new file name:
   <script src="assets/artist-banner-v3.js" defer></script>
   Needs: DeePortalCtx.db and SQL_site_banners.sql + SQL_banner_v2.sql.

   Placement: right after the quick-actions block. If that block has none of the ids/classes
   below, the banner goes after the first child of #tab-hub. Add your quick-actions id to
   QUICK_ACTIONS_SELECTOR if it differs.
   When there are no live banners, nothing is added and the page is unchanged. */
(function () {
  'use strict';

  var STYLE_ID = 'dee-banner-style';
  var HOST_ID = 'dee-banner-host';
  var QUICK_ACTIONS_SELECTOR = '.ap-qa-top, #quick-actions, .quick-actions, [data-hub="quick-actions"]';

  function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    var s = document.createElement('style');
    s.id = STYLE_ID;
    s.textContent =
      '#' + HOST_ID + ':empty{display:none}' +
      '#' + HOST_ID + '{margin:10px 12px 12px}' +
      '.dee-banner{position:relative;display:flex;align-items:stretch;min-height:112px;margin:0 0 8px;' +
        'border-radius:14px;overflow:hidden;box-sizing:border-box;color:#fff;cursor:pointer;' +
        'background:linear-gradient(115deg,#1a2038 0%,#2b2157 100%);border:1px solid rgba(214,168,59,.25)}' +
      '.dee-banner-text{flex:1;min-width:0;padding:12px 12px;display:flex;flex-direction:column;justify-content:center}' +
      '.dee-banner-badge{font-size:9px;letter-spacing:.08em;text-transform:uppercase;color:#e8d27a}' +
      '.dee-banner-title{font-size:14px;font-weight:700;line-height:1.25;margin-top:3px;word-wrap:break-word}' +
      '.dee-banner-title em{font-style:normal;color:#e8d27a}' +
      '.dee-banner-body{font-size:11px;color:#d7d9e6;margin-top:4px;line-height:1.4}' +
      '.dee-banner-pill{align-self:flex-start;margin-top:6px;font-size:9px;padding:3px 8px;border-radius:999px;' +
        'background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.35)}' +
      '.dee-banner-cta{align-self:flex-start;margin-top:6px;font-size:11px;font-weight:600;color:#1b1206;' +
        'background:#d6a83b;padding:5px 10px;border-radius:8px;text-decoration:none}' +
      '.dee-banner-art{flex:0 0 100px;width:100px;height:100px;align-self:center;margin:0 10px 0 0;border-radius:10px;overflow:hidden;background-size:contain;background-repeat:no-repeat;background-position:center;' +
        'background-color:#0f1426;display:flex;align-items:center;justify-content:center;font-size:30px}' +
      '.dee-banner-x{position:absolute;top:6px;right:6px;width:20px;height:20px;border-radius:50%;border:0;' +
        'background:rgba(0,0,0,.35);color:#fff;font-size:12px;line-height:20px;cursor:pointer;padding:0;transition:transform .2s,background .2s}' +
      '.dee-banner-x:hover{transform:rotate(90deg);background:rgba(0,0,0,.55)}' +
      '@keyframes deeBannerIn{from{opacity:0;transform:translateY(14px) scale(.97)}to{opacity:1;transform:none}}' +
      '@keyframes deeBannerOut{to{opacity:0;transform:translateY(-8px) scale(.97)}}' +
      '@keyframes deeShine{from{transform:translateX(-120%)}to{transform:translateX(260%)}}' +
      '@keyframes deeArt{from{transform:scale(1)}to{transform:scale(1.08)}}' +
      '@keyframes deeCtaPulse{0%,100%{box-shadow:0 0 0 0 rgba(214,168,59,.55)}70%{box-shadow:0 0 0 8px rgba(214,168,59,0)}}' +
      '.dee-banner{animation:deeBannerIn .6s cubic-bezier(.2,.7,.2,1) both;transition:transform .2s,box-shadow .2s}' +
      '.dee-banner:hover{transform:translateY(-2px);box-shadow:0 10px 26px rgba(0,0,0,.35)}' +
      '.dee-banner::after{content:"";position:absolute;inset:0;pointer-events:none;background:linear-gradient(105deg,transparent 35%,rgba(232,210,122,.16) 50%,transparent 65%);animation:deeShine 3.8s ease-in-out .6s infinite}' +
      '.dee-banner-art{animation:deeArt 9s ease-in-out infinite alternate}' +
      '.dee-banner-cta{animation:deeCtaPulse 2.4s ease-out infinite}' +
      '.dee-banner.dee-out{animation:deeBannerOut .28s ease-in forwards}' +
      '@media (prefers-reduced-motion:reduce){.dee-banner,.dee-banner::after,.dee-banner-art,.dee-banner-cta{animation:none!important}.dee-banner{transition:none}}';
    document.head.appendChild(s);
  }

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function safeUrl(u) {
    return u && /^https?:\/\//i.test(u) ? u : null;
  }

  function titleHtml(t) {
    return esc(t).replace(/\*\*(.+?)\*\*/g, '<em>$1</em>');
  }

  function validTill(iso) {
    if (!iso) return '';
    try {
      return new Date(iso).toLocaleDateString('en-GB', {
        day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Lagos'
      });
    } catch (e) { return ''; }
  }

  function db() {
    return window.DeePortalCtx && window.DeePortalCtx.db;
  }

  function host() {
    var el = document.getElementById(HOST_ID);
    if (el) return el;

    el = document.createElement('section');
    el.id = HOST_ID;

    var quick = document.querySelector(QUICK_ACTIONS_SELECTOR);
    if (quick && quick.parentNode) {
      quick.parentNode.insertBefore(el, quick.nextSibling);
    } else {
      var hub = document.getElementById('tab-hub') || document.body;
      var anchor = hub.firstElementChild;
      if (anchor && anchor.nextSibling) {
        hub.insertBefore(el, anchor.nextSibling);
      } else {
        hub.appendChild(el);
      }
    }
    return el;
  }

  function card(b) {
    var url = safeUrl(b.cta_url);
    var img = safeUrl(b.image_url);
    var el = document.createElement('div');
    el.className = 'dee-banner';

    var pill = b.ends_at ? '<span class="dee-banner-pill">Valid till ' + esc(validTill(b.ends_at)) + '</span>' : '';
    var cta = url ? '<span class="dee-banner-cta">' + esc(b.cta_label || 'Open') + '</span>' : '';
    var art = img
      ? '<div class="dee-banner-art" style="background-image:url(\'' + encodeURI(img).replace(/'/g, '%27') + '\')"></div>'
      : '<div class="dee-banner-art">📣</div>';

    el.innerHTML =
      '<div class="dee-banner-text">' +
        (b.badge ? '<div class="dee-banner-badge">' + esc(b.badge) + '</div>' : '') +
        '<div class="dee-banner-title">' + titleHtml(b.title) + '</div>' +
        (b.body ? '<div class="dee-banner-body">' + esc(b.body) + '</div>' : '') +
        pill + cta +
      '</div>' + art +
      '<button type="button" class="dee-banner-x" aria-label="Dismiss">×</button>';

    el.querySelector('.dee-banner-x').addEventListener('click', function (ev) {
      ev.stopPropagation();
      var c = db();
      if (c) c.rpc('dee_dismiss_banner', { p_banner: b.id });
      el.classList.add('dee-out');
      setTimeout(function () { el.remove(); }, 280);
      if (!document.querySelector('.dee-banner')) {
        var h = document.getElementById(HOST_ID);
        if (h) h.innerHTML = '';
      }
    });

    if (url) {
      el.addEventListener('click', function () {
        window.open(url, '_blank', 'noopener');
      });
    }
    return el;
  }

  function render(list) {
    var root = host();
    root.innerHTML = '';
    list.forEach(function (b) { root.appendChild(card(b)); });
  }

  // Popups: shown once per login (not on every reload). The key uses the account's last sign-in time,
  // which only changes when the artist signs in again.
  function showPopup(p) {
    var url = safeUrl(p.cta_url);
    var st = document.createElement('style');
    st.textContent = '@keyframes deePopIn{from{opacity:0}to{opacity:1}}@keyframes deePopUp{from{transform:translateY(16px) scale(.97);opacity:0}to{transform:none;opacity:1}}';
    document.head.appendChild(st);
    var wrap = document.createElement('div');
    wrap.id = 'dee-popup';
    wrap.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:20px;transition:opacity .25s;animation:deePopIn .35s ease both';
    wrap.innerHTML =
      '<div style="position:relative;width:100%;max-width:360px;background:#1e2c3b;color:#f2efe6;border-radius:18px;overflow:hidden;border:1px solid rgba(232,210,122,.35);animation:deePopUp .45s cubic-bezier(.2,.7,.2,1) both">' +
        (p.image_url ? '<div style="width:100%;aspect-ratio:16/9;background:#0f1426 url(\'' + encodeURI(p.image_url).replace(/'/g, '%27') + '\') center/contain no-repeat"></div>' : '') +
        '<div style="padding:16px 18px 18px;text-align:center">' +
          (p.badge ? '<div style="font-size:11px;letter-spacing:.08em;color:#e8d27a">' + esc(p.badge) + '</div>' : '') +
          '<div style="font-size:18px;font-weight:600;margin-top:4px;line-height:1.25">' + titleHtml(p.title) + '</div>' +
          (p.body ? '<div style="font-size:13px;color:#d7d9e6;margin-top:6px;line-height:1.5">' + esc(p.body) + '</div>' : '') +
          (url ? '<a href="' + esc(url) + '" target="_blank" rel="noopener" style="display:inline-block;margin-top:14px;font-size:14px;font-weight:600;color:#1b1206;background:#e8d27a;padding:10px 22px;border-radius:999px;text-decoration:none">' + esc(p.cta_label || 'Open') + '</a>' : '') +
        '</div>' +
        '<button type="button" aria-label="Close" style="position:absolute;top:8px;right:8px;width:32px;height:32px;border-radius:50%;border:0;background:rgba(0,0,0,.55);color:#fff;font-size:18px">×</button>' +
      '</div>';
    document.body.appendChild(wrap);
    var close = function () {
      wrap.style.opacity = '0';
      setTimeout(function () { wrap.remove(); }, 250);
      document.removeEventListener('keydown', onKey);
    };
    var onKey = function (e) { if (e.key === 'Escape') close(); };
    wrap.querySelector('button').addEventListener('click', close);
    wrap.addEventListener('click', function (e) { if (e.target === wrap) close(); });
    document.addEventListener('keydown', onKey);
  }

  async function loadPopup(c) {
    try {
      var r = await c.rpc('dee_active_banners', { p_placement: 'artist_popup' });
      if (r.error || !r.data || !r.data.length) return;
      var s = await c.auth.getSession();
      var user = s && s.data && s.data.session && s.data.session.user;
      if (!user) return;
      var stamp = user.last_sign_in_at || 'signed-in';
      var unseen = r.data.filter(function (p) {
        try { return !localStorage.getItem('dee-popup-seen:' + p.id + ':' + stamp); } catch (_) { return true; }
      });
      if (!unseen.length) return;
      try { localStorage.setItem('dee-popup-seen:' + unseen[0].id + ':' + stamp, '1'); } catch (_) {}
      setTimeout(function () { showPopup(unseen[0]); }, 1200);
    } catch (e) { /* popups are optional; fail silently */ }
  }

  async function load() {
    var c = db();
    if (!c) {
      // artist-portal.js creates DeePortalCtx a moment after it loads; retry briefly
      if (load.tries === undefined) load.tries = 0;
      if (load.tries++ < 30) setTimeout(load, 300);
      return;
    }
    loadPopup(c);
    try {
      var r = await c.rpc('dee_active_banners', { p_placement: 'artist_portal' });
      if (r.error || !r.data || !r.data.length) return;
      injectStyle();
      render(r.data);
    } catch (e) {
      /* banners are optional; fail silently so the portal is unaffected */
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', load);
  } else {
    load();
  }

  window.DeeBanners = { reload: load };
})();
