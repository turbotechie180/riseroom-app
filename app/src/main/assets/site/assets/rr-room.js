(function () {
  'use strict';
  // Music Community room on the Listen & Earn page.
  // Everyone in the room hears the approved label songs back to back, sees who is online and can chat.
  // The server decides every naira (dee_room_beat): this page only says "still here" every 30 seconds
  // while music plays and the room is on screen.
  const $ = (id) => document.getElementById(id);
  const ctx = () => window.DeePortalCtx;
  const db = () => ctx() && ctx().db;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const RISEROOM = /riseroom/i.test(location.hostname);
  const NAME = RISEROOM ? 'Riseroom Music Community' : 'DEE RECORDS Music Community';
  const SILENT = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=';
  const DEFAULT_ART = RISEROOM ? 'assets/rr-player-art-512.png' : 'assets/dee-player-art-256.png';
  const LABEL = RISEROOM ? 'Riseroom' : 'DEE RECORDS';
  const BEAT_MS = 30000, FEED_MS = 6000;
  const TOUCH = (() => { try { return matchMedia('(pointer: coarse)').matches; } catch (_) { return 'ontouchstart' in window; } })();

  const S = {
    open: false, songs: [], order: [], pos: 0, cur: null, decks: [], di: 0, ac: null, noFade: false,
    beatT: null, feedT: null, tickT: null, lastBeatAt: 0, seconds: 0, step: 180, paidToday: 0, cap: 5, amount: 1000,
    nudged: -1, online: 0, requests: [], reqDone: new Set(), joinedAt: 0, nextReq: null, likes: {}, myLikes: new Set(), lastMsgAt: null, seen: new Set(), backend: true, fails: 0, playToken: 0, arts: {}
  };
  const FADE = 4;  // seconds the songs overlap when one ends and the next starts
  // The song playing now. Two players take turns so one song can fade out while the next fades in.
  Object.defineProperty(S, 'audio', { get() { return S.decks[S.di] ? S.decks[S.di].el : null; } });
  function makeDecks() {
    S.decks.forEach((d) => stopDeck(d));
    S.decks = [0, 1].map(() => {
      const el = new Audio();
      el.preload = 'auto';
      el._deeRadio = true;  // lock screen: no skipping or seeking, like a radio
      el.setAttribute('playsinline', '');
      return { el, fadeT: null, lastT: 0 };
    });
    S.di = 0;
  }
  function stopDeck(d) {
    if (!d) return;
    clearInterval(d.fadeT);
    try { d.el.onended = d.el.ontimeupdate = d.el.onerror = d.el.onpause = d.el.onplay = null; d.el.pause(); d.el.removeAttribute('src'); d.el.load(); } catch (_) {}
  }
  // Some phones (iPhone) don't let a website change the volume; there songs simply follow each other.
  S.volOK = (() => { try { const t = new Audio(); t.volume = 0.5; return Math.abs(t.volume - 0.5) < 0.01; } catch (_) { return false; } })();
  function ramp(d, from, to, secs) {
    if (!d || !S.volOK) return;
    clearInterval(d.fadeT);
    const t0 = Date.now(), ms = secs * 1000;
    try { d.el.volume = from; } catch (_) {}
    d.fadeT = setInterval(() => {
      const k = Math.min(1, (Date.now() - t0) / ms);
      try { d.el.volume = Math.max(0, Math.min(1, from + (to - from) * k)); } catch (_) {}
      if (k >= 1) clearInterval(d.fadeT);
    }, 50);
  }
  const canFade = () => !!(S.volOK && !S.noFade && S.decks.length === 2);
  function wakeAudio() {}
  function countPlay(id) { if (db() && id) call('dee_room_play', { p_song: String(id) }).catch(() => {}); }

  const css = `
  .rrr-card{position:relative;display:grid;gap:12px;margin:0 0 16px;padding:18px;border-radius:24px;background:#0f1d42;border:1px solid rgba(227,189,98,.38);color:#eef2ff;box-shadow:0 14px 34px rgba(0,0,0,.25)}
  .rrr-row{display:flex;align-items:center;justify-content:space-between;gap:10px}
  .rrr-live{display:inline-flex;align-items:center;gap:7px;font-size:12.5px;font-weight:700;color:#8fe3c0}
  .rrr-live i{width:8px;height:8px;border-radius:50%;background:#3ddc97;box-shadow:0 0 0 0 rgba(61,220,151,.6);animation:rrrPulse 2s ease-out infinite}
  @keyframes rrrPulse{70%{box-shadow:0 0 0 8px rgba(61,220,151,0)}100%{box-shadow:0 0 0 0 rgba(61,220,151,0)}}
  .rrr-on{font-size:12.5px;font-weight:600;color:#cfd8f0}
  .rrr-t{font-size:21px;font-weight:800;line-height:1.2;margin:0}
  .rrr-p{font-size:14px;line-height:1.5;color:#cfd8f0;margin:0}
  .rrr-join{display:flex;align-items:center;justify-content:center;gap:8px;min-height:52px;border:0;border-radius:16px;background:#e3bd62;color:#14100a;font:inherit;font-size:16px;font-weight:800;cursor:pointer}
  .rrr-join svg{width:18px;height:18px}
  #rrRoom{position:fixed;left:0;right:0;top:0;height:100%;z-index:2147483000;overscroll-behavior:contain;background:#0a1430;color:#eef2ff;display:flex;justify-content:center}
  #rrRoom[hidden]{display:none}
  #rrRoomBack{position:fixed;left:0;right:0;top:-100vh;bottom:-100vh;background:#0a1430;z-index:2147482999;touch-action:none}
  #rrRoomBack[hidden]{display:none}
  .rrr-in{width:100%;max-width:560px;height:100%;display:flex;flex-direction:column;padding:calc(env(safe-area-inset-top,0px) + 10px) 0 env(safe-area-inset-bottom,0px)}
  .rrr-top{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:4px 16px 8px}
  .rrr-leave{display:inline-flex;align-items:center;gap:6px;min-height:44px;padding:0 16px;border:0;border-radius:999px;background:rgba(255,255,255,.09);color:#eef2ff;font:inherit;font-size:14px;font-weight:600;cursor:pointer}
  .rrr-leave svg{width:16px;height:16px}
  .rrr-pill{display:inline-flex;align-items:center;gap:7px;min-height:34px;padding:0 12px;border-radius:999px;background:rgba(61,220,151,.14);color:#8fe3c0;font-size:13px;font-weight:700}
  .rrr-pill i{width:8px;height:8px;border-radius:50%;background:#3ddc97}
  .rrr-now{display:flex;align-items:center;gap:14px;padding:6px 16px 12px}
  .rrr-vinyl{flex:none;width:100px;height:100px;border-radius:50%;display:grid;place-items:center;background:repeating-radial-gradient(circle,#0a1430 0 3px,#1b2a55 3px 5px);box-shadow:0 0 0 3px rgba(227,189,98,.35);animation:rrrSpin 8s linear infinite;animation-play-state:paused}
  #rrRoom.playing .rrr-vinyl{animation-play-state:running}
  .rrr-vinyl img{width:44px;height:44px;border-radius:50%;object-fit:cover;border:4px solid #0a1430}
  @keyframes rrrSpin{to{transform:rotate(360deg)}}
  .rrr-meta{flex:1;min-width:0;display:flex;flex-direction:column;gap:4px}
  .rrr-k{font-size:11.5px;font-weight:700;color:#e3bd62}
  .rrr-st{font-size:19px;font-weight:800;line-height:1.15;overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
  .rrr-sa{font-size:13px;color:#9fb0d6;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .rrr-eq{display:flex;align-items:flex-end;gap:3px;height:18px;margin-top:2px}
  .rrr-eq i{width:4px;height:18px;border-radius:2px;background:#e3bd62;transform-origin:bottom;transform:scaleY(.35);animation:rrrEq .9s ease-in-out infinite;animation-play-state:paused}
  .rrr-eq i:nth-child(2){animation-duration:.7s;animation-delay:-.3s}.rrr-eq i:nth-child(3){animation-duration:1.1s;animation-delay:-.5s}.rrr-eq i:nth-child(4){animation-duration:.8s;animation-delay:-.2s}
  #rrRoom.playing .rrr-eq i{animation-play-state:running}
  @keyframes rrrEq{0%,100%{transform:scaleY(.35)}50%{transform:scaleY(1)}}
  .rrr-next{font-size:11.5px;color:#9fb0d6;margin-left:6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .rrr-ctl{display:flex;gap:8px;margin-top:6px}
  .rrr-ctl button{display:inline-grid;place-items:center;width:44px;height:44px;border:0;border-radius:50%;background:rgba(255,255,255,.09);color:#eef2ff;cursor:pointer}
  .rrr-ctl button svg{width:18px;height:18px}
  .rrr-ctl .rrr-start{width:auto;height:44px;padding:0 16px;gap:8px;display:inline-flex;align-items:center;border-radius:999px;background:#e3bd62;color:#14100a;font:inherit;font-size:14px;font-weight:800}
  .rrr-ctl .rrr-start[hidden]{display:none}
  .rrr-links{display:flex;gap:8px;flex-wrap:wrap}
  .rrr-links:empty{display:none}
  .rrr-ctl a.rrr-ln{width:40px;height:40px;border-radius:50%;display:inline-grid;place-items:center;color:#fff;text-decoration:none;box-shadow:0 6px 16px -8px rgba(0,0,0,.6)}
  .rrr-ctl a.rrr-ln svg{width:20px;height:20px}
  .rrr-earn{margin:0 16px 10px;padding:12px 14px;border-radius:18px;background:#e3bd62;color:#14100a;display:flex;align-items:center;gap:12px}
  .rrr-earn.close{animation:rrrGlow 1.2s ease-in-out infinite}
  @keyframes rrrGlow{0%,100%{box-shadow:0 0 0 0 rgba(227,189,98,.0)}50%{box-shadow:0 0 0 6px rgba(227,189,98,.35)}}
  .rrr-toast.nudge{background:#e3bd62;color:#14100a}
  .rrr-toast.warn{background:#ffb4a3;color:#3a0d02}
  .rrr-ring{position:relative;width:54px;height:54px;flex:none;border-radius:50%;background:conic-gradient(#14100a var(--p,0%),rgba(20,16,10,.18) 0)}
  .rrr-ring b{position:absolute;inset:6px;border-radius:50%;background:#e3bd62;display:grid;place-items:center;font-size:12px;font-weight:800}
  .rrr-et{flex:1;display:flex;flex-direction:column;gap:2px;min-width:0}
  .rrr-et strong{font-size:15px;font-weight:800}
  .rrr-et span{font-size:12.5px;font-weight:600}
  .rrr-ad{margin:0 16px 10px;display:flex;flex-direction:column;align-items:center;gap:3px}
  .rrr-ad:empty{display:none}
  .rrr-adl{font-size:10px;font-weight:700;letter-spacing:.08em;color:#9fb0d6}
  .rrr-adbox{position:relative;overflow:hidden;border-radius:6px}
  .rrr-adbox iframe{position:absolute;left:0;top:0;width:468px;height:60px;border:0;transform-origin:0 0}
  .rrr-chat{flex:1;min-height:0;margin:0 16px;border-radius:20px 20px 0 0;background:#111f45;display:flex;flex-direction:column}
  .rrr-ch{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:12px 14px 6px}
  .rrr-ch b{font-size:14px}.rrr-ch span{font-size:11.5px;color:#9fb0d6}
  .rrr-msgs{flex:1;min-height:0;overflow-y:auto;padding:4px 14px 8px;display:flex;flex-direction:column;gap:8px;-webkit-overflow-scrolling:touch}
  .rrr-m{display:flex;gap:8px;align-items:flex-start}
  .rrr-m .rrr-av{width:30px;height:30px;flex:none;border-radius:50%;display:grid;place-items:center;font-size:12px;font-weight:700;color:#14100a;background:#e3bd62;overflow:hidden}
  .rrr-mb{background:rgba(255,255,255,.06);border-radius:4px 14px 14px 14px;padding:6px 10px;max-width:calc(100% - 40px)}
  .rrr-m.mine .rrr-mb{background:rgba(227,189,98,.16)}
  .rrr-mb b,.rrr-nm{font-size:12px;color:#e3bd62;font-weight:700}
  .rrr-avb{flex:none;padding:0;border:0;background:none;border-radius:50%;cursor:pointer}
  .rrr-nm{display:block;padding:0;border:0;background:none;font-family:inherit;text-align:left;cursor:pointer}
  .rrr-m .rrr-av{background-size:cover;background-position:center}
  .rrr-at{color:#e3bd62;font-weight:600}
  .rrr-m:not(.mine){cursor:pointer}
  .rrr-mb p{margin:1px 0 0;font-size:14px;line-height:1.4;overflow-wrap:anywhere}
  .rrr-empty{font-size:13px;color:#9fb0d6;text-align:center;margin:auto 0}
  .rrr-form{display:flex;gap:8px;padding:8px 12px 12px;border-top:1px solid rgba(255,255,255,.07)}
  .rrr-form input{flex:1;min-width:0;min-height:46px;border-radius:999px;border:1px solid rgba(255,255,255,.14);background:#0a1430;color:#eef2ff;padding:0 16px;font:inherit;font-size:16px}
  .rrr-form button{flex:none;width:46px;height:46px;border:0;border-radius:50%;background:#e3bd62;color:#14100a;display:grid;place-items:center;cursor:pointer}
  .rrr-form button svg{width:18px;height:18px}
  .rrr-msg{font-size:12.5px;color:#ffb4a3;padding:0 14px 8px;margin:0;min-height:0}
  .rrr-ctl .rrr-gift{width:auto;height:40px;padding:0 14px;border-radius:999px;border:1px solid #e3bd62;background:#2b2140;color:#f3d98d;font:inherit;font-size:13.5px;font-weight:800;display:inline-flex;align-items:center;gap:6px}
  .rrr-ctl .rrr-gift[hidden]{display:none}
  .rrr-pin{margin:0 12px 8px;border-radius:14px;padding:8px 12px;background:linear-gradient(90deg,#3a2c0c,#2a2310);border:1px solid #e3bd62;font-size:13.5px;line-height:1.4}
  .rrr-pin small{display:block;color:#e3bd62;font-weight:800;font-size:11.5px;margin-bottom:2px}
  .rrr-pin small button{padding:0;border:0;background:none;color:inherit;font:inherit;cursor:pointer}
  .rrr-pin[hidden]{display:none}
  #rrrBday{padding:0 12px}#rrrBday:empty{display:none}#rrrBday .rs-bday{margin:0 0 8px}
  .rrr-ev{align-self:center;max-width:94%;text-align:center;font-size:12.5px;color:#cfd8f0;padding:6px 11px;border-radius:999px;background:#1a2a55;border:1px solid #2c3d73;line-height:1.35}
  .rrr-ev.g{background:#2b2140;border-color:#6b5426;color:#f3d98d}
  .rrr-ev button{padding:0;border:0;background:none;color:inherit;font:inherit;font-weight:700;cursor:pointer}
  .rrr-acts{display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:8px 12px 0}
  .rrr-acts button{min-height:46px;border-radius:14px;background:#1a2547;border:1px solid #2c3d73;color:#eef2ff;font:inherit;font-weight:800;font-size:13.5px;cursor:pointer;line-height:1.2;padding:6px 8px}
  .rrr-acts button small{display:block;font-weight:600;color:#9fb0d6;font-size:11.5px;margin-top:2px}
  #rrRoom.typing .rrr-acts,#rrRoom.typing .rrr-pin,#rrRoom.typing #rrrBday{display:none}
  .rrr-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
  .rrr-toast{max-width:calc(100% - 32px);text-align:center;line-height:1.35;position:fixed;left:50%;top:calc(env(safe-area-inset-top,0px) + 16px);transform:translateX(-50%);z-index:2147483600;background:#3ddc97;color:#05301a;padding:10px 18px;border-radius:18px;font-size:15px;font-weight:800;box-shadow:0 10px 30px rgba(0,0,0,.4)}
  body.rrr-lock{overflow:hidden}
  .rrr-mini{display:none;flex:1;min-width:0;font-size:12.5px;font-weight:700;color:#e3bd62;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-align:center}
  #rrRoom.typing .rrr-mini{display:block}
  #rrRoom.typing .rrr-now,#rrRoom.typing .rrr-earn,#rrRoom.typing .rrr-ad,#rrRoom.typing .rrr-ch{display:none}
  #rrRoom.typing .rrr-chat{border-radius:20px;margin-bottom:6px}
  #rrRoom.typing .rrr-form{order:-2;border-top:0;border-bottom:1px solid rgba(255,255,255,.08);padding:12px}
  #rrRoom.typing .rrr-msg{order:-1;padding-top:8px}
  .rrr-msg:empty{display:none}
  .rrr-bd{font-style:normal;margin-left:5px;font-size:11px;vertical-align:1px}
  .rrr-bd.vf{display:inline-grid;place-items:center;width:14px;height:14px;border-radius:50%;background:#3b82f6;color:#fff;font-size:9px}
  .rrr-bd.vp{font-weight:900;font-size:9.5px;letter-spacing:.04em;padding:1px 5px;border-radius:6px;background:linear-gradient(180deg,#ebc865,#c99a30);color:#15110a}
  .rrr-nm.nc-gold{color:#f3d98d!important}.rrr-nm.nc-pink{color:#ff8fc8!important}.rrr-nm.nc-green{color:#7fe3a6!important}.rrr-nm.nc-blue{color:#8cc4ff!important}.rrr-nm.nc-purple{color:#c9a3ff!important}
  .rrr-avb.fr-gold .rrr-av{box-shadow:0 0 0 2px #e2bd65}.rrr-avb.fr-neon .rrr-av{box-shadow:0 0 0 2px #3df5ff,0 0 8px #3df5ff}
  .rrr-avb.fr-fire .rrr-av{box-shadow:0 0 0 2px #ff7a2f,0 0 8px #ff3d00}.rrr-avb.fr-ice .rrr-av{box-shadow:0 0 0 2px #bfe8ff,0 0 6px #7fd0ff}
  #rrRoom.typing .rrr-top{padding-bottom:6px}
  /* Gentle motion that draws the eye without getting in the way */
  #rrRoom:before{content:"";position:absolute;left:50%;top:-140px;width:520px;height:380px;margin-left:-260px;border-radius:50%;pointer-events:none;
    background:radial-gradient(closest-side,rgba(227,189,98,.16),rgba(77,155,255,.07) 55%,transparent);opacity:.5;transition:opacity .8s}
  #rrRoom.playing:before{opacity:1;animation:rrrAura 9s ease-in-out infinite}
  @keyframes rrrAura{0%,100%{transform:translateX(-18px) scale(1)}50%{transform:translateX(18px) scale(1.08)}}
  .rrr-in{position:relative}
  .rrr-vinyl{position:relative}
  #rrRoom.playing .rrr-vinyl{box-shadow:0 0 0 3px rgba(227,189,98,.45),0 0 0 0 rgba(227,189,98,.35);animation:rrrSpin 8s linear infinite,rrrHalo 2.6s ease-out infinite}
  @keyframes rrrHalo{0%{box-shadow:0 0 0 3px rgba(227,189,98,.45),0 0 0 0 rgba(227,189,98,.35)}100%{box-shadow:0 0 0 3px rgba(227,189,98,.45),0 0 0 16px rgba(227,189,98,0)}}
  .rrr-k:before{content:"";display:inline-block;width:7px;height:7px;border-radius:50%;background:#ff5c5c;margin-right:6px;vertical-align:1px}
  #rrRoom.playing .rrr-k:before{animation:rrrBlink 1.6s ease-in-out infinite}
  @keyframes rrrBlink{0%,100%{opacity:1}50%{opacity:.25}}
  .rrr-pill i{animation:rrrPulse 2s ease-out infinite;box-shadow:0 0 0 0 rgba(61,220,151,.6)}
  .rrr-swap{animation:rrrSwap .6s cubic-bezier(.2,.8,.2,1)}
  @keyframes rrrSwap{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
  .rrr-earn{position:relative;overflow:hidden}
  .rrr-earn:after{content:"";position:absolute;top:0;bottom:0;left:-60%;width:45%;pointer-events:none;background:linear-gradient(100deg,transparent,rgba(255,255,255,.45),transparent);transform:skewX(-18deg);animation:rrrShine 6s ease-in-out infinite}
  @keyframes rrrShine{0%,72%{left:-60%}100%{left:130%}}
  .rrr-earn.won{animation:rrrWon .9s cubic-bezier(.2,.8,.2,1)}
  @keyframes rrrWon{0%{transform:scale(1)}30%{transform:scale(1.04)}60%{transform:scale(.99)}100%{transform:scale(1)}}
  .rrr-pin{position:relative;overflow:hidden}
  .rrr-pin:after{content:"";position:absolute;top:0;bottom:0;left:-50%;width:35%;pointer-events:none;background:linear-gradient(100deg,transparent,rgba(255,223,140,.28),transparent);transform:skewX(-18deg);animation:rrrShine 5s ease-in-out infinite}
  .rrr-ctl .rrr-gift{animation:rrrNudge 8s ease-in-out infinite;transform-origin:50% 100%}
  @keyframes rrrNudge{0%,88%,100%{transform:none}91%{transform:rotate(-7deg) scale(1.06)}94%{transform:rotate(6deg) scale(1.06)}97%{transform:rotate(-3deg)}}
  .rrr-chip{transition:transform .15s}
  .rrr-chip:active{transform:scale(.96)}
  .rrr-chip{animation:rrrCall 9s ease-in-out infinite}
  .rrr-chip+.rrr-chip{animation-delay:4.5s}
  @keyframes rrrCall{0%,84%,100%{box-shadow:0 0 0 0 rgba(227,189,98,0);border-color:#2c3d73}90%{box-shadow:0 0 0 4px rgba(227,189,98,.22);border-color:#e3bd62}}
  .rrr-m.new,.rrr-ev.new{animation:rrrIn .35s cubic-bezier(.2,.8,.2,1)}
  @keyframes rrrIn{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
  .rrr-ev.g.new{animation:rrrIn .35s cubic-bezier(.2,.8,.2,1),rrrGiftGlow 1.6s ease-out .35s}
  @keyframes rrrGiftGlow{0%{box-shadow:0 0 0 0 rgba(227,189,98,.55)}100%{box-shadow:0 0 0 12px rgba(227,189,98,0)}}
  @media (prefers-reduced-motion:reduce){.rrr-vinyl,.rrr-eq i,.rrr-live i,.rrr-pill i,.rrr-earn,.rrr-earn:after,.rrr-pin:after,.rrr-k:before,.rrr-swap,.rrr-ctl .rrr-gift,.rrr-chip,.rrr-m.new,.rrr-ev.new,#rrRoom:before{animation:none!important}#rrRoom.playing .rrr-vinyl{animation:none!important}}
  /* Compact layout: more room for the chat */
  .rrr-top{padding:2px 16px 6px}
  .rrr-now{padding:2px 16px 8px;gap:12px}
  .rrr-vinyl{width:86px;height:86px}.rrr-vinyl img{width:38px;height:38px}
  .rrr-st{font-size:18px}
  .rrr-meta{gap:3px}
  .rrr-ctl{margin-top:4px;align-items:center}
  .rrr-ctl a.rrr-ln{width:36px;height:36px}.rrr-ctl a.rrr-ln svg{width:18px;height:18px}
  .rrr-ctl .rrr-gift{height:36px;padding:0 12px;font-size:13px}
  .rrr-earn{margin:0 16px 8px;padding:8px 12px;border-radius:16px;gap:10px}
  .rrr-ring{width:44px;height:44px}.rrr-ring b{inset:5px;font-size:11px}
  .rrr-et strong{font-size:14.5px}.rrr-et span{font-size:12px}
  .rrr-ad{margin:0 16px 8px}
  .rrr-chat{border-radius:18px 18px 0 0}
  .rrr-ch{padding:9px 10px 7px 14px}
  .rrr-ch b{font-size:14px;flex:none}
  .rrr-chips{display:flex;gap:6px;min-width:0}
  .rrr-chip{min-height:34px;padding:0 11px;border-radius:999px;border:1px solid #2c3d73;background:#1a2547;color:#eef2ff;font:inherit;font-size:12.5px;font-weight:800;white-space:nowrap;cursor:pointer}
  .rrr-chip em{font-style:normal;color:#e3bd62}
  .rrr-pin{display:flex;align-items:center;gap:8px;margin:0 10px 6px;padding:7px 10px;border-radius:12px;cursor:pointer}
  .rrr-pin .pk{flex:none;font-size:14px}
  .rrr-pin .pb{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:13.5px}
  .rrr-pin.open .pb{white-space:normal}
  .rrr-pin .pb b{color:#e3bd62}.rrr-pin .pb b button{padding:0;border:0;background:none;color:inherit;font:inherit;font-weight:800;cursor:pointer}
  .rrr-pin .pt{flex:none;font-size:11.5px;font-weight:800;color:#e3bd62;background:rgba(227,189,98,.14);border-radius:999px;padding:2px 7px}
  #rrrBday{padding:0 10px}#rrrBday .rs-bday{margin:0 0 6px;padding:6px 8px 6px 10px;border-radius:12px;font-size:12.5px}
  #rrrBday .rs-bday .ic{font-size:17px}#rrrBday .rs-bday small{display:none}#rrrBday .rs-bday button{padding:6px 10px;font-size:12px}
  .rrr-msgs{padding-top:2px}
  .rrr-mb{position:relative}
  .rrr-mfoot{flex:none;align-self:center}
  .rrr-like{display:inline-flex;flex-direction:column;align-items:center;justify-content:center;min-width:34px;min-height:40px;padding:0 4px;border:0;border-radius:12px;background:none;color:#9fb0d6;font:inherit;font-size:11px;font-weight:700;line-height:1.1;cursor:pointer}
  .rrr-mb{max-width:calc(100% - 78px)!important}
  .rrr-like i{font-style:normal;font-size:14px;line-height:1}
  .rrr-like.on{color:#ff7a90}
  .rrr-like.on i{animation:rrrHeart .35s cubic-bezier(.2,.8,.2,1)}
  .rrr-like span:empty{display:none}
  span.rrr-like{cursor:default}
  @keyframes rrrHeart{0%{transform:scale(.6)}60%{transform:scale(1.35)}100%{transform:scale(1)}}
  @media (prefers-reduced-motion:reduce){.rrr-like.on i{animation:none}}
  @media (max-height:760px){.rrr-vinyl{width:72px;height:72px}.rrr-vinyl img{width:32px;height:32px}.rrr-now{padding-bottom:6px}.rrr-st{font-size:17px}}
  @media (max-width:350px){.rrr-ch b{display:none}.rrr-chip{padding:0 9px;font-size:12px}}
  `;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  const ICON = {
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4l13 8-13 8z" fill="currentColor"/></svg>',
    pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z" fill="currentColor"/></svg>',
    next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l10 7-10 7z" fill="currentColor"/><path d="M17 5h2v14h-2z" fill="currentColor"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>',
    send: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12l16-8-6 16-2-6z"/></svg>'
  };
  const missing = (e) => /PGRST202|could not find the function|does not exist/i.test(String((e && (e.code + ' ' + e.message)) || e || ''));

  async function call(fn, args) {
    const { data, error } = await db().rpc(fn, args || {});
    if (error) throw error;
    return data;
  }

  // ---------- The card on the Listen & Earn page ----------
  function card() {
    const root = $('leRoot');
    if (!root || !db()) return;
    if ($('rrrCard') || !root.querySelector('.le-top')) return;
    const el = document.createElement('section');
    el.id = 'rrrCard'; el.className = 'rrr-card'; el.setAttribute('aria-label', NAME);
    el.innerHTML = '<div class="rrr-row"><span class="rrr-live"><i aria-hidden="true"></i>Live now</span><span class="rrr-on" id="rrrCardOn"></span></div>' +
      '<h3 class="rrr-t">' + esc(NAME) + '</h3>' +
      '<p class="rrr-p">Join the room and listen to ' + LABEL + ' songs with everyone, nonstop. Stay 3 minutes with the room open on your screen and earn ₦10, up to ₦50 a day. Leaving the room for over a minute starts the 3 minutes again.</p>' +
      '<button type="button" class="rrr-join" id="rrrJoin">' + ICON.play + 'Join the room</button>';
    root.insertBefore(el, root.firstChild);
    $('rrrJoin').addEventListener('click', join);
    refreshCardCount();
  }
  async function refreshCardCount() {
    const on = $('rrrCardOn');
    if (!on || !db()) return;
    try { const f = await call('dee_room_feed', { p_after: new Date().toISOString(), p_limit: 0 }); paintOnline(Number((f && f.online) || 0)); }
    catch (_) { on.textContent = ''; }
  }
  function paintOnline(n) {
    S.online = n;
    const a = $('rrrCardOn'); if (a) a.textContent = n ? (n === 1 ? '1 online' : n + ' online') : 'Be the first in';
    const m = S.open ? Math.max(n, 1) : n;
    const b = $('rrrOnline'); if (b) b.textContent = m === 1 ? '1 online' : m + ' online';
  }

  // ---------- The room ----------
  function shell() {
    let r = $('rrRoom');
    if (r) return r;
    r = document.createElement('div');
    r.id = 'rrRoom'; r.hidden = true;
    r.setAttribute('role', 'dialog'); r.setAttribute('aria-modal', 'true'); r.setAttribute('aria-label', NAME);
    r.innerHTML = '<div class="rrr-in">' +
      '<div class="rrr-top"><button type="button" class="rrr-leave" id="rrrLeave">' + ICON.back + 'Leave</button><span class="rrr-mini" id="rrrMini" aria-hidden="true"></span><span class="rrr-pill"><i aria-hidden="true"></i><span id="rrrOnline">Live</span></span></div>' +
      '<div class="rrr-now"><div class="rrr-vinyl" aria-hidden="true"><img id="rrrArt" src="' + DEFAULT_ART + '" alt=""></div>' +
      '<div class="rrr-meta"><span class="rrr-k">On air in the room</span><span class="rrr-st" id="rrrTitle">Loading songs…</span><span class="rrr-sa" id="rrrArtist"></span>' +
      '<div class="rrr-eq"><i aria-hidden="true"></i><i aria-hidden="true"></i><i aria-hidden="true"></i><i aria-hidden="true"></i><span class="rrr-next" id="rrrNext"></span></div>' +
      '<div class="rrr-ctl"><button type="button" class="rrr-start" id="rrrStart" hidden>' + ICON.play + 'Tap to start the music</button><div class="rrr-links" id="rrrLinks"></div><button type="button" class="rrr-gift" id="rrrGift" hidden>🎁 Gift</button></div></div></div>' +
      '<div class="rrr-earn" aria-live="polite"><div class="rrr-ring" id="rrrRing"><b>₦10</b></div><div class="rrr-et"><strong id="rrrClock">Starting…</strong><span id="rrrToday"></span></div></div>' +
      '<div class="rrr-ad" id="rrRoomAd"></div>' +
      '<div class="rrr-chat"><div class="rrr-ch"><b>Chat</b><div class="rrr-chips"><button type="button" class="rrr-chip" id="rrrReq">🎶 Request <em>₦50</em></button><button type="button" class="rrr-chip" id="rrrShout">📌 Shoutout <em>₦100</em></button></div></div>' +
      '<div class="rrr-pin" id="rrrPin" hidden aria-live="polite"></div><div id="rrrBday"></div>' +
      '<div class="rrr-msgs" id="rrrMsgs" aria-live="polite"><p class="rrr-empty">Loading chat…</p></div>' +
      '<p class="rrr-msg" id="rrrErr" role="status"></p>' +
      '<form class="rrr-form" id="rrrForm"><label class="rrr-sr" for="rrrIn">Message the room</label><input id="rrrIn" maxlength="300" placeholder="Say something to the room" autocomplete="off" enterkeyhint="send"><button type="submit" aria-label="Send message">' + ICON.send + '</button></form></div>' +
      '</div>';
    const back = document.createElement('div');
    back.id = 'rrRoomBack'; back.hidden = true; back.setAttribute('aria-hidden', 'true');
    document.body.appendChild(back);
    document.body.appendChild(r);
    $('rrrLeave').addEventListener('click', leave);
    $('rrrStart').addEventListener('click', startMusic);
    $('rrrForm').addEventListener('submit', sendMsg);
    $('rrrGift').addEventListener('click', () => {
      const c = S.cur; if (!c || !window.RRSpend) return;
      window.RRSpend.gift({ song: c.song_id, name: c.artist_name || 'the artist', title: c.song_title || '', room: true, onDone: () => feed() });
    });
    $('rrrReq').addEventListener('click', () => {
      if (!window.RRSpend) return;
      if (!S.songs.length) { toast('The songs are still loading. Try again in a moment.', 'warn'); return; }
      const waiting = (S.requests || []).filter((q) => !S.reqDone.has(q.id) && Date.parse(q.play_from) > Date.now() - 60000).length;
      window.RRSpend.requestSong({ songs: S.songs, arts: S.arts, fallbackArt: DEFAULT_ART, waiting, before: checkIn,
        onDone: (r, song) => { toast('🎶 “' + ((song && song.song_title) || 'Your song') + '” plays next for everyone'); feed(); } });
    });
    $('rrrShout').addEventListener('click', () => {
      if (!window.RRSpend) return;
      window.RRSpend.shoutout({ before: checkIn, onDone: (r) => {
        const wait = r && r.pinned_from ? Math.round((Date.parse(r.pinned_from) - Date.now()) / 60000) : 0;
        toast(wait > 0 ? '📌 Your shoutout goes up in about ' + wait + ' min' : '📌 Your shoutout is pinned'); feed();
      } });
    });
    $('rrrPin').addEventListener('click', (e) => { const b = e.target.closest('[data-artist]'); if (b) { openProfile(b.dataset.artist); return; } $('rrrPin').classList.toggle('open'); });
    const inp = $('rrrIn');
    inp.addEventListener('focus', () => {
      if (!TOUCH) return;  // computers have no on-screen keyboard: keep the normal layout
      S.focusAt = Date.now();
      r.classList.add('typing');
      const box = $('rrrMsgs'); if (box) box.scrollTop = box.scrollHeight;
      [0, 120, 350, 700].forEach((t) => setTimeout(fitViewport, t));
    });
    inp.addEventListener('blur', () => {
      // wait a moment so a tap on Send still lands before the layout changes back
      setTimeout(() => { if (document.activeElement !== inp) { r.classList.remove('typing'); fitViewport(); const box = $('rrrMsgs'); if (box) box.scrollTop = box.scrollHeight; } }, 300);
    });
    $('rrrMsgs').addEventListener('click', (e) => {
      const lk = e.target.closest('[data-like]');
      if (lk) { toggleLike(lk.dataset.like); return; }
      const prof = e.target.closest('[data-artist]');
      if (prof) { openProfile(prof.dataset.artist); return; }
      const m = e.target.closest('.rrr-m');
      if (!m) { if (document.activeElement === $('rrrIn')) $('rrrIn').blur(); return; }
      if (m.classList.contains('mine')) return;
      const input = $('rrrIn'); input.value = '@' + m.dataset.name + ' '; input.focus();
      try { input.setSelectionRange(input.value.length, input.value.length); } catch (_) {}
    });
    return r;
  }

  async function loadSongs() {
    if (S.songs.length) return;
    let rows = [];
    try { rows = JSON.parse(sessionStorage.getItem('deeLeRows') || '[]') || []; } catch (_) { rows = []; }
    try { const fresh = await call('dee_community_releases', { p_limit: 200 }); if (Array.isArray(fresh) && fresh.length) rows = fresh; } catch (_) { /* use the saved list */ }
    const seen = new Set();
    S.songs = rows.filter((r) => r && r.song_id && !seen.has(r.song_id) && seen.add(r.song_id));
    // Like a radio: everyone gets the same running order today, and joins where the room is now.
    S.songs.sort((a, b) => String(a.song_id).localeCompare(String(b.song_id)));
    let day = 0; try { day = Number(new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos' }).format(new Date()).replace(/-/g, '')); } catch (_) { day = Math.floor(Date.now() / 864e5); }
    let seed = day >>> 0;
    const rnd = () => { seed = (seed + 0x6D2B79F5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    S.order = S.songs.map((_, i) => i);
    for (let i = S.order.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [S.order[i], S.order[j]] = [S.order[j], S.order[i]]; }
    S.pos = S.order.length ? Math.floor(Date.now() / 1000 / 210) % S.order.length : 0;
  }

  function join() {
    // Unlock audio inside the tap, so the first song can start straight after it loads (iPhone needs this).
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (_) {}
    if (!S.decks.length) makeDecks();
    S.decks.forEach((d) => { try { d.el.src = SILENT; const x = d.el.play(); if (x && x.catch) x.catch(() => {}); } catch (_) {} });
    try { if (window.DeeListenEarn && window.DeeListenEarn.stop) window.DeeListenEarn.stop(); } catch (_) {}
    const r = shell();
    r.hidden = false; S.open = true;
    try { sessionStorage.setItem('rrRoomOpen', '1'); } catch (_) {}
    const back = $('rrRoomBack'); if (back) back.hidden = false;
    document.body.classList.add('rrr-lock');
    S.scrollY = window.scrollY || 0;
    document.body.style.position = 'fixed'; document.body.style.top = (-S.scrollY) + 'px'; document.body.style.left = '0'; document.body.style.right = '0';
    fitViewport();
    S.seen.clear(); S.lastMsgAt = null; S.backend = true; S.fails = 0;
    S.lastBeatAt = 0; S.seconds = 0; S.nudged = -1; S.needTap = false; S.progressAt = 0;
    S.joinedAt = Date.now(); S.requests = []; S.reqDone = new Set(); S.nextReq = null;
    paintPin(null);
    if (window.RRSpend) window.RRSpend.birthdays().then((list) => { const b = $('rrrBday'); if (b && S.open) b.innerHTML = window.RRSpend.bdayHtml(list, true); }).catch(() => {});
    $('rrrMsgs').innerHTML = '<p class="rrr-empty">Loading chat…</p>';
    $('rrrErr').textContent = '';
    const on = $('rrrOnline'); if (on) on.textContent = S.online ? (Math.max(S.online, 1) + ' online') : 'Live';
    paintEarn();
    mountAd();
    loadSongs().then(() => {
      if (!S.open) return;
      if (!S.songs.length) { $('rrrTitle').textContent = 'No songs in the room yet'; return; }
      playAt(S.pos);
    });
    beat();
    clearInterval(S.beatT); S.beatT = setInterval(beat, BEAT_MS);
    feed();
    clearInterval(S.feedT); S.feedT = setInterval(feed, FEED_MS);
    S.notPlayingFor = 0;
    clearInterval(S.tickT); S.tickT = setInterval(() => {
      // If the music hasn't moved for 8 seconds (slow network, or the phone wants a tap), offer the start button.
      if (S.open && S.songs.length && !playing()) { S.notPlayingFor = (S.notPlayingFor || 0) + 1; if (S.notPlayingFor >= 8) S.needTap = true; }
      else S.notPlayingFor = 0;
      paintPlaying(); fitViewport();
    }, 1000);
    setTimeout(() => { const b = $('rrrLeave'); if (b) b.focus(); }, 50);
  }

  function leave() {
    S.open = false; S.playToken++;
    try { sessionStorage.removeItem('rrRoomOpen'); } catch (_) {}
    clearInterval(S.beatT); clearInterval(S.feedT); clearInterval(S.tickT);
    S.decks.forEach((d) => stopDeck(d));
    const r = $('rrRoom'); if (r) { r.hidden = true; r.classList.remove('playing', 'typing'); }
    const back = $('rrRoomBack'); if (back) back.hidden = true;
    document.body.classList.remove('rrr-lock');
    document.body.style.position = ''; document.body.style.top = ''; document.body.style.left = ''; document.body.style.right = '';
    try { window.scrollTo(0, S.scrollY || 0); } catch (_) {}
    if (db()) call('dee_room_leave').catch(() => {});
    setTimeout(refreshCardCount, 600);
    const j = $('rrrJoin'); if (j) j.focus();
  }

  function songAt(i) { return S.songs[S.order[((i % S.order.length) + S.order.length) % S.order.length]]; }

  async function playAt(i, fade, override) {
    if (!S.open || !S.songs.length) return;
    if (!S.decks.length) makeDecks();
    S.pos = ((i % S.order.length) + S.order.length) % S.order.length;
    const song = override || songAt(S.pos), token = ++S.playToken;
    S.cur = song;
    const gb = $('rrrGift'); if (gb) gb.hidden = !!song.is_mine || !window.RRSpend;
    $('rrrTitle').textContent = song.song_title || 'Song';
    ['rrrTitle', 'rrrArtist'].forEach((k) => { const el = $(k); if (!el) return; el.classList.remove('rrr-swap'); void el.offsetWidth; el.classList.add('rrr-swap'); });
    $('rrrMini').textContent = 'Now playing: ' + (song.song_title || 'Song');
    $('rrrArtist').textContent = (song.artist_name || LABEL + ' artist') + ' · ' + LABEL;
    paintNext();
    paintArt(song.song_id);
    paintLinks(song);
    try {
      const { data: sess } = await db().auth.getSession();
      const tk = sess && sess.session && sess.session.access_token;
      if (!tk) throw new Error('Sign in again to listen.');
      const res = await fetch(window.DEE_SUPABASE_URL + '/functions/v1/song-preview?song=' + encodeURIComponent(song.song_id), { headers: { Authorization: 'Bearer ' + tk, apikey: window.DEE_SUPABASE_ANON_KEY } });
      const out = await res.json().catch(() => ({}));
      if (token !== S.playToken || !S.open) return;
      if (!res.ok || !out.url) throw new Error(out.error || 'Could not play this song.');
      const crossing = !!fade && canFade();
      const oldDeck = S.decks[S.di];
      const newIdx = crossing ? 1 - S.di : S.di;
      const d = S.decks[newIdx], a = d.el;
      if (!crossing) stopDeck(S.decks[1 - S.di]);
      a.src = out.url;
      a._deeMeta = { title: song.song_title || 'Song', artist: song.artist_name || LABEL, album: NAME, art: S.arts[song.song_id] || '' };
      let advanced = false, counted = false;
      d.lastT = 0;
      a.ontimeupdate = () => {
        if (token !== S.playToken) return;
        if (a.currentTime > d.lastT + 0.05) {
          d.lastT = a.currentTime; S.progressAt = Date.now();
          // The 3 minutes only start once the music is really playing.
          if (!S.lastBeatAt) beat();
        }
        // Each song heard for 30 seconds in the room counts as a play for its artist.
        if (!counted && a.currentTime >= 30) { counted = true; countPlay(song.song_id); }
        if (advanced) return;
        const end = out.full ? (a.duration || Infinity) : 60;
        if (canFade() && S.order.length > 1 && isFinite(end) && end > FADE * 3 && a.currentTime >= end - FADE) { advanced = true; advance(true); }
        else if (!out.full && a.currentTime >= 60) { advanced = true; next(); }
      };
      a.onended = () => { if (token === S.playToken && !advanced) { advanced = true; next(); } };
      a.onerror = () => {
        if (token !== S.playToken || String(a.src).indexOf('data:') === 0) return;
        skipAfterFail();
      };
      a.onplay = paintPlaying;
      a.onpause = () => {
        paintPlaying();
        if (!S.open || S.audio !== a || a.ended || document.visibilityState !== 'visible') return;
        setTimeout(() => { if (S.open && S.audio === a && a.paused && !a.ended) a.play().then(() => { S.needTap = false; paintPlaying(); }).catch(() => { S.needTap = true; paintPlaying(); }); }, 400);
      };
      clearInterval(d.fadeT);
      try { a.volume = crossing ? 0 : 1; } catch (_) {}
      await a.play();
      if (token !== S.playToken) return;
      S.di = newIdx;
      if (crossing && oldDeck && oldDeck !== d) {
        ramp(d, 0, 1, FADE);
        ramp(oldDeck, 1, 0, FADE);
        setTimeout(() => { if (S.decks[S.di] !== oldDeck) stopDeck(oldDeck); }, FADE * 1000 + 250);
      }
      S.fails = 0; S.needTap = false;
      if (!/^(Earnings|Your ₦)/.test($('rrrErr').textContent)) $('rrrErr').textContent = '';
      paintPlaying();
    } catch (e) {
      if (token !== S.playToken) return;
      if (e && e.name === 'NotAllowedError') { S.needTap = true; paintPlaying(); return; }
      skipAfterFail();
    }
  }
  function skipAfterFail() {
    S.fails++;
    if (S.fails >= 5) { S.needTap = true; $('rrrErr').textContent = 'The music could not load. Check your connection, then tap to start.'; paintPlaying(); return; }
    setTimeout(() => next(), 600);
  }
  function next() { if (S.open) advance(false); }
  // A song someone paid to request plays next for everyone in the room (once each), then the radio carries on.
  function dueRequest() {
    const now = Date.now();
    return (S.requests || []).find((q) => !S.reqDone.has(q.id) && Date.parse(q.play_from) <= now + 5000 &&
      Date.parse(q.play_from) >= S.joinedAt - 60000 && S.songs.some((x) => x.song_id === q.song_id)) || null;
  }
  function advance(fade) {
    const q = dueRequest();
    if (q) {
      S.reqDone.add(q.id);
      const song = S.songs.find((x) => x.song_id === q.song_id);
      playAt(S.pos, fade, Object.assign({}, song, { _req: q }));
      return;
    }
    playAt(S.pos + 1, fade);
  }
  function paintNext() {
    const el = $('rrrNext'); if (!el) return;
    const cur = S.cur;
    const KN = { spotlight: '🔦 Spotlight from ', battle: '⚔️ Song battle · ', party: '🎉 Listening party · ' };
    if (cur && cur._req) { el.textContent = KN[cur._req.kind] ? KN[cur._req.kind] + (cur._req.name || 'an artist') : 'Requested by ' + (cur._req.name || 'a member'); return; }
    const q = (S.requests || []).find((x) => !S.reqDone.has(x.id) && Date.parse(x.play_from) >= S.joinedAt - 60000 && S.songs.some((y) => y.song_id === x.song_id));
    if (q) { el.textContent = 'Next: ' + (q.song_title || 'a request') + (KN[q.kind] ? ' · ' + KN[q.kind].replace(/ (from|·) $/, '') : ' · requested by ' + (q.name || 'a member')); return; }
    const nx = S.order.length > 1 ? songAt(S.pos + 1) : null;
    el.textContent = nx ? 'Next: ' + (nx.song_title || '') : '';
  }
  function paintPin(p) {
    const el = $('rrrPin'); if (!el) return;
    if (!p || !p.body) { el.hidden = true; el.innerHTML = ''; return; }
    const left = Math.max(1, Math.ceil((Date.parse(p.until) - Date.now()) / 60000));
    const who = p.artist_id ? '<button type="button" data-artist="' + esc(p.artist_id) + '">' + esc(p.name || 'Member') + '</button>' : esc(p.name || 'Member');
    el.innerHTML = '<span class="pk" aria-hidden="true">📌</span><span class="pb"><b>' + who + '</b> ' + esc(p.body) + '</span><span class="pt">' + left + 'm</span>';
    el.setAttribute('aria-label', 'Shoutout from ' + (p.name || 'a member') + ', ' + left + ' minutes left: ' + p.body);
    el.hidden = false;
  }
  function paintLike(el) {
    if (!el) return;
    const id = el.dataset.lk, n = Number(S.likes[id] || 0), on = S.myLikes.has(id);
    const mine = el.tagName !== 'BUTTON';
    el.hidden = mine && !n;
    el.classList.toggle('on', on || (mine && n > 0));
    const i = el.querySelector('i'); if (i) i.textContent = (on || mine) ? '♥' : '♡';
    const sp = el.querySelector('span'); if (sp) sp.textContent = n ? String(n) : '';
    if (!mine) el.setAttribute('aria-pressed', on ? 'true' : 'false');
  }
  async function toggleLike(id) {
    if (!id || S.likeBusy) return;
    const want = !S.myLikes.has(id);
    S.likeBusy = true; S.liking = true;
    if (want) S.myLikes.add(id); else S.myLikes.delete(id);
    S.likes[id] = Math.max(0, Number(S.likes[id] || 0) + (want ? 1 : -1));
    const el = document.querySelector('#rrrMsgs [data-like="' + (window.CSS && CSS.escape ? CSS.escape(id) : id) + '"]');
    paintLike(el);
    try {
      const r = await call('dee_room_like', { p_message: id, p_like: want });
      if (r && r.count != null) { S.likes[id] = Number(r.count); paintLike(el); }
    } catch (x) {
      if (want) S.myLikes.delete(id); else S.myLikes.add(id);
      S.likes[id] = Math.max(0, Number(S.likes[id] || 0) + (want ? -1 : 1));
      paintLike(el);
      if (!missing(x)) toast((window.deeSafeMsg ? window.deeSafeMsg(x && x.message) : '') || 'Could not like that. Try again.', 'warn');
    } finally { S.likeBusy = false; setTimeout(() => { S.liking = false; }, 1500); }
  }
  async function checkIn() { if (!S.lastBeatAt || Date.now() - S.lastBeatAt > 90000) { S.lastBeatAt = 0; await beat(); } }
  function startMusic() {
    const a = S.audio;
    const stuck = (S.notPlayingFor || 0) >= 8;
    if (!/^(Earnings|Your ₦)/.test($('rrrErr').textContent)) $('rrrErr').textContent = '';
    S.fails = 0; S.needTap = false; S.notPlayingFor = 0; paintPlaying();
    if (!a || !a.src || String(a.src).indexOf('data:') === 0 || (stuck && a.paused === false)) { playAt(S.pos); return; }
    a.play().catch(() => playAt(S.pos));
  }
  // Playing = the song is really moving forward (not paused, not stuck loading).
  function playing() { const a = S.audio; return !!a && !a.paused && !a.ended && !!a.src && String(a.src).indexOf('data:') !== 0 && Date.now() - (S.progressAt || 0) < 4000; }
  function paintPlaying() {
    const r = $('rrRoom'); if (!r) return;
    const on = playing();
    r.classList.toggle('playing', on);
    const b = $('rrrStart'); if (b) b.hidden = on || !S.needTap;
    paintEarn();
  }
  async function paintArt(id) {
    const img = $('rrrArt'); if (!img) return;
    img.src = S.arts[id] || DEFAULT_ART;
    if (S.arts[id] !== undefined) return;
    try {
      const { data: sess } = await db().auth.getSession();
      const tk = sess && sess.session && sess.session.access_token; if (!tk) return;
      const res = await fetch(window.DEE_SUPABASE_URL + '/functions/v1/song-preview?arts=' + encodeURIComponent(id), { headers: { Authorization: 'Bearer ' + tk, apikey: window.DEE_SUPABASE_ANON_KEY } });
      const out = await res.json().catch(() => ({}));
      const url = out && out.arts && out.arts[id];
      if (url || S.arts[id] === undefined) S.arts[id] = url || '';
      if (url && S.cur && S.cur.song_id === id && $('rrrArt')) $('rrrArt').src = url;
      if (url && S.cur && S.cur.song_id === id && window.DeeMedia && S.audio) { try { window.DeeMedia.update(S.audio, { art: url }); } catch (_) {} }
    } catch (_) { if (S.arts[id] === undefined) S.arts[id] = ''; }
  }

  // ---------- Profiles and streaming links ----------
  function openProfile(id) {
    if (!id || !window.DeeOpenProfile) return;
    try { if (document.activeElement === $('rrrIn')) $('rrrIn').blur(); } catch (_) {}
    window.DeeOpenProfile(id);
    const sh = document.getElementById('acProfile');
    if (sh) sh.style.zIndex = '2147483300';  // show the profile above the room
  }
  const safeUrl = (u) => { try { const x = new URL(String(u || '')); return x.protocol === 'https:' ? x.href : ''; } catch (_) { return ''; } };
  const normT = (v) => String(v || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '');
  const PLAT = {
    spotify: { name: 'Spotify', bg: '#1DB954', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6.5 9.5c3.8-1.1 7.6-.7 11 1"/><path d="M7.2 12.8c3-.8 6-.4 8.6 1"/><path d="M8 16c2.3-.6 4.5-.3 6.3.8"/></svg>' },
    audiomack: { name: 'Audiomack', bg: '#FFA200', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M4 13.5v-3M8 17V7M12 15V9M16 18.5v-13M20 13.5v-3"/></svg>' },
    youtube: { name: 'YouTube', bg: '#FF0000', icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 8.5l6.5 3.5-6.5 3.5z" fill="currentColor"/></svg>' }
  };
  let pubLinks = null;
  async function loadPubLinks() {
    if (pubLinks) return pubLinks;
    pubLinks = {};
    try {
      const { data } = await db().from('dee_public_releases').select('title,spotify_url,audiomack_url,youtube_url,is_published').eq('is_published', true).limit(500);
      (data || []).forEach((r) => { const k = normT(r.title); if (k && !pubLinks[k]) pubLinks[k] = r; });
    } catch (_) {}
    return pubLinks;
  }
  async function paintLinks(song) {
    const box = $('rrrLinks'); if (!box) return;
    box.innerHTML = '';
    const urls = {};
    let soc = song.social_links;
    if (typeof soc === 'string') { try { soc = JSON.parse(soc); } catch (_) { soc = []; } }
    (Array.isArray(soc) ? soc : []).forEach((x) => { if (x && PLAT[x.type] && safeUrl(x.url) && !urls[x.type]) urls[x.type] = safeUrl(x.url); });
    ['spotify', 'audiomack', 'youtube'].forEach((k) => { const u = safeUrl(song[k + '_url']); if (u && !urls[k]) urls[k] = u; });
    if (Object.keys(urls).length < 3 && window.DeeListenEarn && window.DeeListenEarn.links) {
      try {
        (await window.DeeListenEarn.links(song)).forEach(([label, url]) => {
          const k = /spotify/i.test(label) ? 'spotify' : /audiomack/i.test(label) ? 'audiomack' : /youtube/i.test(label) ? 'youtube' : '';
          const u = safeUrl(url); if (k && u && !urls[k]) urls[k] = u;
        });
      } catch (_) {}
    }
    if (Object.keys(urls).length < 3) {
      const pl = (await loadPubLinks())[normT(song.song_title)];
      if (pl) ['spotify', 'audiomack', 'youtube'].forEach((k) => { const u = safeUrl(pl[k + '_url']); if (u && !urls[k]) urls[k] = u; });
    }
    if (!S.cur || S.cur.song_id !== song.song_id) return;
    box.innerHTML = ['spotify', 'audiomack', 'youtube'].filter((k) => urls[k]).map((k) =>
      '<a class="rrr-ln" href="' + esc(urls[k]) + '" target="_blank" rel="noopener" style="background:' + PLAT[k].bg + '" aria-label="Listen to ' + esc(song.song_title || 'this song') + ' on ' + PLAT[k].name + '">' + PLAT[k].icon + '</a>').join('');
  }

  // ---------- Small 468x60 banner in the room (keeps the chat in view) ----------
  const AD_KEY = 'babf7d2a7e60d4e1c0a9b9c4a3e76a8f';
  function fitAd() {
    const slot = $('rrRoomAd'), box = slot && slot.querySelector('.rrr-adbox');
    if (!box) return;
    const w = Math.min(468, Math.max(200, (slot.clientWidth || 358)));
    const k = w / 468;
    box.style.width = Math.round(468 * k) + 'px';
    box.style.height = Math.round(60 * k) + 'px';
    const f = box.querySelector('iframe'); if (f) f.style.transform = 'scale(' + k + ')';
  }
  function mountAd() {
    if (window.RRConsent && window.RRConsent.ads && !window.RRConsent.ads()) return;
    const slot = $('rrRoomAd'); if (!slot) return;
    if (!slot.firstChild) {
      slot.innerHTML = '<span class="rrr-adl">Sponsored</span><div class="rrr-adbox"></div>';
      const f = document.createElement('iframe');
      f.title = 'Sponsored'; f.setAttribute('scrolling', 'no'); f.setAttribute('frameborder', '0');
      f.srcdoc = '<style>html,body{margin:0;padding:0;overflow:hidden;background:transparent}</style><script>atOptions = {"key":"' + AD_KEY + '","format":"iframe","height":60,"width":468,"params":{}};<\/script>' +
        '<script src="https://bicea.org/22/' + AD_KEY + '"><\/script>';
      slot.querySelector('.rrr-adbox').appendChild(f);
    }
    requestAnimationFrame(fitAd);
  }
  addEventListener('resize', fitAd);

  // ---------- Earnings ----------
  async function beat() {
    if (!S.open || !db() || !S.backend) return;
    if (document.visibilityState !== 'visible' || !playing()) return;
    try {
      const r = await call('dee_room_beat', { p_song: S.cur ? String(S.cur.song_id) : null });
      const before = S.seconds + (S.lastBeatAt ? Math.min(60, (Date.now() - S.lastBeatAt) / 1000) : 0);
      const restarted = S.lastBeatAt && !r.paid && Number(r.seconds || 0) === 0 && before > 45 && Number(r.paid_today || 0) < Number(r.cap || 5);
      S.lastBeatAt = Date.now();
      S.seconds = Number(r.seconds || 0); S.step = Number(r.step || 180);
      if (restarted) toast('Your 3 minutes started again because the room was paused or closed for over a minute.', 'warn');
      S.paidToday = Number(r.paid_today || 0); S.cap = Number(r.cap || 5); S.amount = Number(r.amount_kobo || 1000);
      paintOnline(Number(r.online || 0));
      if (r.paid) celebrate();
      const er = $('rrrErr');
      if (r.pay_error) {
        toast('Your ₦10 could not be added yet: ' + String(r.pay_error).slice(0, 120), 'warn');
        if (er) er.textContent = 'Your ₦10 could not be added yet: ' + String(r.pay_error).slice(0, 160);
      } else if (er && /^Earnings/.test(er.textContent)) er.textContent = '';
      if (r.paid && er && /^Your ₦/.test(er.textContent)) er.textContent = '';
      paintEarn();
    } catch (e) {
      if (missing(e)) { S.backend = false; paintEarn(); return; }
      const er = $('rrrErr'); if (er) er.textContent = 'Earnings could not update: ' + String((e && e.message) || 'network problem').slice(0, 120);
    }
  }
  function paintEarn() {
    const clock = $('rrrClock'), today = $('rrrToday'), ring = $('rrrRing');
    if (!clock) return;
    const naira = (k) => '₦' + Math.round(k / 100).toLocaleString('en-NG');
    if (!S.backend) { clock.textContent = 'Room earnings start soon'; today.textContent = 'Enjoy the music meanwhile'; ring.style.setProperty('--p', '0%'); return; }
    if (S.paidToday >= S.cap) { clock.textContent = 'Today’s ' + naira(S.cap * S.amount) + ' is yours'; today.textContent = 'Come back tomorrow to earn again'; ring.style.setProperty('--p', '100%'); return; }
    const since = S.lastBeatAt ? (Date.now() - S.lastBeatAt) / 1000 : 0;
    const stale = since > 75;  // away for over a minute: the server starts the 3 minutes again
    const live = playing() && document.visibilityState === 'visible' && S.lastBeatAt && !stale;
    const extra = live ? Math.min(32, since) : 0;
    const done = Math.min(S.step, (stale ? 0 : S.seconds) + extra);
    const left = Math.max(0, Math.ceil(S.step - done));
    const mmss = Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0');
    if (live && left === 0 && since > 21 && !S.beating) { S.beating = true; beat().finally(() => { S.beating = false; }); }
    if (live && left === 0) { S.zeroAt = S.zeroAt || Date.now(); } else { S.zeroAt = 0; }
    const close = !!live && left > 0 && left <= 30;
    clock.textContent = !playing() ? (S.lastBeatAt && !stale ? 'Waiting for the music…' : 'Your 3 minutes start when the music plays') : !S.lastBeatAt || stale ? 'Your 3 minutes start now' : left === 0 ? (S.zeroAt && Date.now() - S.zeroAt > 45000 ? 'Still adding your ' + naira(S.amount) + '…' : 'Adding your ' + naira(S.amount) + '…') : close ? 'Almost there! ' + mmss + ' to your ' + naira(S.amount) : mmss + ' to your next ' + naira(S.amount);
    const card = clock.closest('.rrr-earn'); if (card) card.classList.toggle('close', close);
    if (close && S.nudged !== S.paidToday) {
      S.nudged = S.paidToday;
      toast('Almost there! ' + left + ' seconds to your ' + naira(S.amount) + '. Keep the room open.', 'nudge');
      try { if (navigator.vibrate) navigator.vibrate(60); } catch (_) {}
    }
    today.textContent = 'Earned today: ' + naira(S.paidToday * S.amount) + ' of ' + naira(S.cap * S.amount);
    ring.style.setProperty('--p', Math.round((done / S.step) * 100) + '%');
  }
  function toast(text, kind) {
    document.querySelectorAll('.rrr-toast').forEach((x) => x.remove());
    const t = document.createElement('div');
    t.className = 'rrr-toast' + (kind ? ' ' + kind : ''); t.setAttribute('role', 'status'); t.textContent = text;
    document.body.appendChild(t); setTimeout(() => t.remove(), kind === 'warn' ? 4200 : 2800);
  }
  function celebrate() {
    toast('+₦' + Math.round(S.amount / 100) + ' added to your earnings');
    const card = document.querySelector('#rrRoom .rrr-earn');
    if (card) { card.classList.remove('won'); void card.offsetWidth; card.classList.add('won'); setTimeout(() => card.classList.remove('won'), 1000); }
    try { if (window.DeeConfetti && window.DeeConfetti.burst) window.DeeConfetti.burst(); } catch (_) {}
    try { document.dispatchEvent(new CustomEvent('dee:earned')); } catch (_) {}
  }
  document.addEventListener('visibilitychange', () => { if (S.open && document.visibilityState === 'visible') { wakeAudio(); if (!playing() && S.songs.length) startMusic(); beat(); feed(); } });

  // ---------- Chat ----------
  async function feed() {
    if (!S.open || !db()) return;
    try {
      const f = await call('dee_room_feed', { p_after: S.lastMsgAt, p_limit: 40 });
      paintOnline(Number((f && f.online) || 0));
      if (f && 'pinned' in f) paintPin(f.pinned);
      if (f && Array.isArray(f.requests)) { S.requests = f.requests; paintNext(); }
      if (f && f.likes && typeof f.likes === 'object' && !S.liking) {
        S.likes = f.likes; S.myLikes = new Set(Array.isArray(f.my_likes) ? f.my_likes.map(String) : []);
        document.querySelectorAll('#rrrMsgs [data-lk]').forEach(paintLike);
      }
      addMessages((f && f.messages) || []);
    } catch (e) {
      if (missing(e)) { const box = $('rrrMsgs'); if (box && !S.seen.size) box.innerHTML = '<p class="rrr-empty">Room chat opens soon.</p>'; clearInterval(S.feedT); }
      const on = $('rrrOnline'); if (on && !S.online) on.textContent = 'Live';
    }
  }
  function addMessages(list) {
    const box = $('rrrMsgs'); if (!box) return;
    const fresh = list.filter((m) => m && m.id && !S.seen.has(m.id));
    const firstLoad = !S.seen.size;
    if (!S.seen.size && !fresh.length) { box.innerHTML = '<p class="rrr-empty">No messages yet. Say hello to the room.</p>'; return; }
    if (!fresh.length) return;
    const nearBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 80;
    const empty = box.querySelector('.rrr-empty'); if (empty) empty.remove();
    fresh.forEach((m) => {
      S.seen.add(m.id);
      if (!S.lastMsgAt || m.created_at > S.lastMsgAt) S.lastMsgAt = m.created_at;
      const name = m.name || 'Member';
      if (m.kind === 'request' || m.kind === 'gift') {
        const ev = document.createElement('div');
        ev.className = 'rrr-ev' + (m.kind === 'gift' ? ' g' : '') + (firstLoad ? '' : ' new');
        const whoB = m.artist_id ? '<button type="button" data-artist="' + esc(m.artist_id) + '">' + esc(m.mine ? 'You' : name) + '</button>' : esc(m.mine ? 'You' : name);
        ev.innerHTML = (m.kind === 'gift' ? '🎁 ' : '🎶 ') + whoB + ' ' + esc(m.body) + (m.kind === 'request' ? ': playing soon' : '');
        box.appendChild(ev);
        return;
      }
      const row = document.createElement('div');
      row.className = 'rrr-m' + (m.mine ? ' mine' : '') + (firstLoad ? '' : ' new');
      row.dataset.name = name;
      const who = m.artist_id ? ' data-artist="' + esc(m.artist_id) + '"' : '';
      const bd = m.badges || {};
      row.innerHTML = '<button type="button" class="rrr-avb' + (bd.frame ? ' fr-' + esc(bd.frame) : '') + '"' + who + ' aria-label="See ' + esc(name) + '\'s profile"><span class="rrr-av">' + esc(name.trim().charAt(0).toUpperCase() || 'M') + '</span></button><div class="rrr-mb"><button type="button" class="rrr-nm' + (bd.color ? ' nc-' + esc(bd.color) : '') + '"' + who + '>' + esc(m.mine ? 'You' : name) +
        (bd.verified ? '<i class="rrr-bd vf" title="Verified">✔</i>' : '') + (bd.premium ? '<i class="rrr-bd pm" title="Premium">👑</i>' : '') + (bd.vip ? '<i class="rrr-bd vp" title="Room VIP">VIP</i>' : '') + '</button><p>' + (m.kind === 'shoutout' ? '📌 ' : '') + esc(m.body).replace(/^(@[^\s].{0,40}?)(\s)/, '<span class="rrr-at">$1</span>$2') + '</p></div>' +
        '<div class="rrr-mfoot">' + (m.mine ? '<span class="rrr-like" data-lk="' + esc(m.id) + '" aria-label="Likes"><i aria-hidden="true">♥</i><span></span></span>'
          : '<button type="button" class="rrr-like" data-like="' + esc(m.id) + '" data-lk="' + esc(m.id) + '" aria-label="Like this message"><i aria-hidden="true">♡</i><span></span></button>') + '</div>';
      const av = row.querySelector('.rrr-av');
      if (m.avatar_url || m.avatar_style) {
        try {
          if (window.DeeMemberCard && window.DeeMemberCard.paintAvatar) window.DeeMemberCard.paintAvatar(av, name, m.avatar_url, m.avatar_style, 30);
          else if (window.DeeAvatars && window.DeeAvatars.paint) window.DeeAvatars.paint(av, { dee_avatar_url: m.avatar_url, dee_avatar_style: m.avatar_style }, name, 30);
        } catch (_) {}
      }
      box.appendChild(row);
      paintLike(row.querySelector('[data-lk]'));
    });
    while (box.children.length > 120) box.removeChild(box.firstChild);
    if (nearBottom || fresh.some((m) => m.mine)) box.scrollTop = box.scrollHeight;
  }
  async function sendMsg(e) {
    e.preventDefault();
    const input = $('rrrIn'), err = $('rrrErr');
    const text = input.value.trim();
    if (!text || S.sending) return;
    err.textContent = '';
    S.sending = true;
    const sent = text; input.value = '';
    try {
      if (!S.lastBeatAt || Date.now() - S.lastBeatAt > 90000) await beat();
      try { await call('dee_room_send', { p_body: text }); }
      catch (x1) {
        if (!/join the room/i.test(String(x1 && x1.message))) throw x1;
        // Not checked in yet (the music only just started): check in, then send again.
        S.lastBeatAt = 0; await beat();
        await call('dee_room_send', { p_body: text });
      }
      await feed();
    } catch (x) {
      if (!input.value) input.value = sent;  // put the message back so it isn't lost
      err.textContent = missing(x) ? 'Room chat opens soon.' : (window.deeSafeMsg ? window.deeSafeMsg(x && x.message) : '') || (x && x.message) || 'Could not send. Try again.';
    } finally { S.sending = false; }
  }

  // Keep the room exactly on the visible part of the screen, also while the keyboard is open.
  function fitViewport() {
    const r = $('rrRoom'); if (!r || r.hidden) return;
    const vv = window.visualViewport;
    // Leave the typing layout as soon as the keyboard is gone (the box may still look selected on iPhone).
    if (r.classList.contains('typing') && Date.now() - (S.focusAt || 0) > 900) {
      const kb = vv ? (window.innerHeight - vv.height) > 120 : document.activeElement === $('rrrIn');
      if (!kb || document.activeElement !== $('rrrIn')) {
        r.classList.remove('typing');
        try { if (document.activeElement === $('rrrIn')) $('rrrIn').blur(); } catch (_) {}
        const box = $('rrrMsgs'); if (box) box.scrollTop = box.scrollHeight;
      }
    }
    if (!vv) { r.style.top = '0px'; r.style.height = '100%'; return; }
    r.style.top = Math.max(0, vv.offsetTop) + 'px';
    r.style.height = vv.height + 'px';
    const box = $('rrrMsgs');
    if (box && document.activeElement === $('rrrIn')) box.scrollTop = box.scrollHeight;
  }
  if (window.visualViewport) { window.visualViewport.addEventListener('resize', fitViewport); window.visualViewport.addEventListener('scroll', fitViewport); }
  addEventListener('resize', fitViewport);

  // Close with the Escape key on a computer
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && S.open) leave(); });
  // Keep the card on the Listen & Earn page (the page redraws itself while songs load)
  let q = false;
  new MutationObserver(() => { if (q) return; q = true; setTimeout(() => { q = false; card(); }, 200); }).observe(document.body, { childList: true, subtree: true });
  setInterval(() => { if (!S.open && $('rrrCard') && document.visibilityState === 'visible') refreshCardCount(); }, 30000);
  card();
  // Coming back after a reload: open the room again. Phones only allow sound after a tap,
  // so the "Tap to start the music" button shows until then.
  (function rejoin(tries) {
    let want = false; try { want = sessionStorage.getItem('rrRoomOpen') === '1'; } catch (_) {}
    if (!want || S.open) return;
    if (!db() || !document.body) { if (tries < 40) setTimeout(() => rejoin(tries + 1), 250); return; }
    db().auth.getSession().then(({ data }) => {
      if (!(data && data.session)) { if (tries < 40) setTimeout(() => rejoin(tries + 1), 500); return; }
      join();
      setTimeout(() => { if (S.open && !playing()) { S.needTap = true; paintPlaying(); } }, 2500);
    }).catch(() => {});
  })(0);
  window.DeeMusicRoom = { join, leave };
})();
