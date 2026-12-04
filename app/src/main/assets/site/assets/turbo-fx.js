/* TURBO FX: the shared motion layer for TURBO sites (DEE RECORDS, Riseroom).
   Decorative only: it adds no text, links or headings, so it never changes what search engines read.
   Colours come from the page's CSS: --tf-1 (main), --tf-2 (light), --tf-3 (spark). */
(() => {
  if (window.__turboFx) return;
  window.__turboFx = 1;
  const root = document.documentElement;
  const reduce = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const cssVar = (n, d) => (getComputedStyle(root).getPropertyValue(n) || '').trim() || d;
  const C1 = cssVar('--tf-1', '#e3b95b'), C2 = cssVar('--tf-2', '#f3d98f'), C3 = cssVar('--tf-3', '#59d1ff');
  root.classList.add('tf-on');

  // ---------- Haptics: a short buzz on Android, a light tick on iPhone (iOS 18+ Safari, taps only) ----------
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let lastBuzz = 0;
  const buzz = pattern => {
    const now = Date.now();
    if (now - lastBuzz < 60) return;
    lastBuzz = now;
    if (typeof navigator.vibrate === 'function') { try { navigator.vibrate(pattern); } catch (e) {} return; }
    if (!ios) return;
    try {
      const l = document.createElement('label'); l.setAttribute('aria-hidden', 'true'); l.style.display = 'none';
      const c = document.createElement('input'); c.type = 'checkbox'; c.setAttribute('switch', ''); l.appendChild(c);
      document.head.appendChild(l); l.click(); l.remove();
    } catch (e) {}
  };
  window.turboBuzz = buzz;
  document.addEventListener('click', e => {
    if (!e.isTrusted || !e.target || !e.target.closest) return;
    const t = e.target.closest('a[href],button,[role=button],[role=tab],summary,select,input[type=checkbox],input[type=radio],input[type=submit]');
    if (!t || t.disabled) return;
    buzz(t.matches('.btn.gold,.btn.primary,.primary,[type=submit]') ? 14 : 9);
  }, true);
  const canBuzzOnScroll = () => typeof navigator.vibrate === 'function' && (!navigator.userActivation || navigator.userActivation.hasBeenActive);

  // ---------- Pictures that fail to load show a neat brand tile, never the browser's broken-image icon ----------
  const PH = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><defs><radialGradient id="g" cx=".5" cy=".42" r=".75"><stop offset="0" stop-color="' + C1 + '" stop-opacity=".3"/><stop offset="1" stop-color="#05070a"/></radialGradient></defs><rect width="400" height="400" fill="#05070a"/><rect width="400" height="400" fill="url(#g)"/><circle cx="200" cy="200" r="92" fill="none" stroke="' + C1 + '" stroke-opacity=".55" stroke-width="3"/><circle cx="200" cy="200" r="58" fill="none" stroke="' + C1 + '" stroke-opacity=".3" stroke-width="2"/><circle cx="200" cy="200" r="16" fill="' + C1 + '"/></svg>');
  const healable = i => i && i.tagName === 'IMG' && !i.dataset.tfPh && i.getAttribute('src') && !/^data:|\.svg(\?|$)/i.test(i.getAttribute('src'));
  const heal = i => { i.dataset.tfPh = '1'; i.src = PH; };
  // wait a moment: the site's own media switch may retry another copy first
  document.addEventListener('error', e => { const i = e.target; if (!healable(i)) return; setTimeout(() => { if (healable(i) && i.complete && i.naturalWidth === 0) heal(i); }, 80); }, true);
  const sweep = () => document.querySelectorAll('img').forEach(i => { if (healable(i) && i.complete && i.naturalWidth === 0) heal(i); });
  if (document.readyState === 'complete') sweep(); else addEventListener('load', sweep);
  setTimeout(sweep, 4000);

  if (reduce) return;

  const make = (id, html) => { const d = document.createElement('div'); d.id = id; d.setAttribute('aria-hidden', 'true'); if (html) d.innerHTML = html; document.body.appendChild(d); return d; };
  const prog = make('tf-prog');
  const speed = make('tf-speed', '<i></i><i></i>');
  const gauge = make('tf-gauge', '<svg viewBox="0 0 76 76"><defs><linearGradient id="tfG"><stop offset="0" stop-color="' + C2 + '"/><stop offset=".6" stop-color="' + C1 + '"/><stop offset="1" stop-color="' + C3 + '"/></linearGradient></defs>' +
    '<circle cx="38" cy="38" r="31" fill="none" stroke="rgba(255,255,255,.1)" stroke-width="4" stroke-dasharray="146 195" stroke-linecap="round"/>' +
    '<circle class="tf-ga" cx="38" cy="38" r="31" fill="none" stroke="url(#tfG)" stroke-width="4" stroke-dasharray="0 195" stroke-linecap="round"/></svg><b>0</b><small>BOOST</small>');
  const arc = gauge.querySelector('.tf-ga'), num = gauge.querySelector('b');

  // ---------- Warp streaks behind the first hero ----------
  const host = document.querySelector('[data-tf-warp], section.hero:not(.card), .rr-hero, .fb-hero');
  let warp = null;
  if (host && !host.querySelector('canvas')) {
    if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
    host.classList.add('tf-warp-host');
    const cv = document.createElement('canvas'); cv.className = 'tf-warp'; cv.setAttribute('aria-hidden', 'true');
    host.appendChild(cv); // last child, so the page's own :first-child rules are untouched
    const ctx = cv.getContext('2d');
    let W = 0, H = 0, R = 1, ox = 0, oy = 0, live = true;
    const P = [], cols = [C1, C1, C2, '#ffffff', C3];
    const size = () => {
      const dpr = Math.min(devicePixelRatio || 1, 1.5);
      W = cv.clientWidth; H = cv.clientHeight; cv.width = Math.max(1, W * dpr); cv.height = Math.max(1, H * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ox = W * (W < 700 ? 0.5 : 0.72); oy = H * 0.5; R = Math.max(1, Math.hypot(Math.max(ox, W - ox), Math.max(oy, H - oy)));
    };
    const spawn = (p, fresh) => { p.a = Math.random() * 6.283; p.r = fresh ? Math.random() * R : Math.random() * R * 0.08; p.v = 0.4 + Math.random() * 1.1; p.c = cols[(Math.random() * cols.length) | 0]; p.w = Math.random() < 0.15 ? 2 : 1.1; return p; };
    size(); for (let i = 0, n = innerWidth < 700 ? 70 : 140; i < n; i++) P.push(spawn({}, true));
    if ('ResizeObserver' in window) new ResizeObserver(size).observe(cv);
    if ('IntersectionObserver' in window) new IntersectionObserver(es => { live = es[0].isIntersecting; }).observe(cv);
    warp = dt => {
      if (!live) return;
      ctx.clearRect(0, 0, W, H); const spd = 1 + boost;
      for (const p of P) {
        const k = p.r / R, step = p.v * spd * (0.6 + k * 9) * dt; p.r += step; if (p.r > R) spawn(p, false);
        const len = Math.min(220, step * (6 + spd * 1.6)), r0 = Math.max(0, p.r - len), ca = Math.cos(p.a), sa = Math.sin(p.a);
        ctx.globalAlpha = Math.min(1, 0.12 + k * 1.5); ctx.strokeStyle = p.c; ctx.lineWidth = p.w;
        ctx.beginPath(); ctx.moveTo(ox + ca * r0, oy + sa * r0); ctx.lineTo(ox + ca * p.r, oy + sa * p.r); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    };
  }

  // ---------- Scroll at speed: progress bar, edge streaks, Boost gauge, turbo kick ----------
  let boost = 2, y0 = scrollY, vel = 0, lastMove = -1e9, armed = true, lastKick = -1e9, shown = -1, t0 = performance.now();
  addEventListener('scroll', () => { const d = Math.abs(scrollY - y0); boost = Math.min(10, boost + d / 45); }, { passive: true });
  let py = scrollY;
  const frame = now => {
    const dt = Math.min(3, (now - t0) / 16.7); t0 = now;
    const y = scrollY, d = y - py; py = y; y0 = y;
    vel += (d / dt - vel) * 0.25;
    const av = Math.abs(vel);
    if (av > 0.6) lastMove = now;
    const h = root.scrollHeight - innerHeight;
    prog.style.transform = 'scaleX(' + (h > 0 ? Math.min(1, y / h) : 0).toFixed(4) + ')';
    speed.style.opacity = String(Math.min(0.9, Math.max(0, (av - 3) / 28)));
    if (av > 0.2) { const ty = 'translate3d(0,' + (-(y * 1.4) % 600).toFixed(1) + 'px,0)'; speed.firstChild.style.transform = ty; speed.lastChild.style.transform = ty; }
    const pct = Math.round(Math.min(1, boost / 10) * 100), on = y > 260 && now - lastMove < 900;
    gauge.classList.toggle('on', on);
    if (on && pct !== shown) { shown = pct; arc.setAttribute('stroke-dasharray', (146 * pct / 100).toFixed(1) + ' 195'); num.textContent = pct; }
    if (boost < 6) armed = true;
    if (armed && boost > 9.5 && now - lastKick > 1800 && y > 260) {
      armed = false; lastKick = now;
      gauge.classList.remove('max'); void gauge.offsetWidth; gauge.classList.add('max');
      speed.classList.add('kick'); setTimeout(() => speed.classList.remove('kick'), 500);
      if (canBuzzOnScroll()) navigator.vibrate([8, 28, 14]);
    }
    if (warp && !document.hidden) warp(dt);
    boost = Math.max(0.8, boost * Math.pow(0.95, dt) - 0.004 * dt);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);

  // ---------- A light tick as each section heading passes the middle of the screen (Android) ----------
  if ('IntersectionObserver' in window && typeof navigator.vibrate === 'function') {
    let lastTick = 0;
    const det = new IntersectionObserver(es => es.forEach(e => {
      const now = performance.now();
      if (e.isIntersecting && Math.abs(vel) > 1 && now - lastTick > 140 && canBuzzOnScroll()) { lastTick = now; try { navigator.vibrate(5); } catch (x) {} }
    }), { rootMargin: '-49% 0px -49% 0px' });
    document.querySelectorAll('main h2, section h2').forEach(h2 => det.observe(h2));
  }
})();
