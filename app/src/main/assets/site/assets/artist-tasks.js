/* DEE RECORDS artist portal: Tasks tab (styled to the artist portal theme).
   Lists the tasks open to this account (dee_tasks_for_me), lets the user send a screenshot as proof
   (task-proofs bucket, then dee_task_submit_proof), and shows each task's status.
   Needs SQL_tasks_system.sql, SQL_tasks_v2_fixed_reward.sql, SQL_tasks_daily*.sql and the official task files. */
(function () {
  'use strict';

  var STYLE_ID = 'dee-tasks-style';
  var BUCKET = 'task-proofs';
  var GOLD = '#d9b65d';
  // Message copied for the sign-up share task. The disclosure line is required.
  var SHARE_TEXT = 'Join Riseroom: discover new Nigerian music and earn by listening. Sign up here:';
  var SHARE_DISCLOSURE = 'Shared for a reward from Riseroom';

  // Icons: brand marks as filled paths, everything else as strokes. All sit on a 24px grid.
  var ICONS = {
    x: '<path fill="currentColor" d="M18.9 1.15h3.68l-8.04 9.19L24 22.85h-7.41l-5.8-7.58-6.64 7.58H.47l8.6-9.83L0 1.15h7.59l5.24 6.93zm-1.29 19.5h2.04L6.49 3.24H4.3z"/>',
    telegram: '<path fill="currentColor" d="M21.6 3.2 2.9 10.4c-1 .4-1 1 0 1.3l4.8 1.5 1.8 5.6c.2.6.4.8.9.8.4 0 .6-.2.8-.4l2.6-2.5 5 3.7c.9.5 1.6.2 1.8-.9l3.3-15.5c.3-1.3-.5-1.9-1.3-1.4zM9.5 14.1l8.9-5.6c.4-.3.8-.1.5.2l-7.3 6.6-.3 3.3-1.8-4.5z"/>',
    whatsapp: '<path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2c-1.5 0-3-.4-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1-.2-.1-1-.4-1.9-1.2-.7-.6-1.2-1.4-1.3-1.6-.1-.2 0-.4.1-.5l.4-.4.3-.4c.1-.2 0-.3 0-.5l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.5.1-.7.3-.3.3-1 1-1 2.4s1 2.8 1.2 3c.1.2 2 3.1 5 4.3 2.5 1 3 .8 3.5.7.6-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2-.1-.1-.3-.2-.5-.3z"/>',
    survey: '<rect x="5" y="4" width="14" height="17" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M9 4.5V3.5h6v1" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M8.5 11l1.4 1.4 2.6-2.8M8.5 16h7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
    share: '<circle cx="18" cy="5.5" r="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="6" cy="12" r="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="18" cy="18.5" r="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8.2 10.8l7.6-4.1M8.2 13.2l7.6 4.1" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    spark: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
    check: '<path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
    arrow: '<path d="M7 17L17 7M9 7h8v8" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>',
    copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="2.2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M15.5 8.5V6.2a2 2 0 0 0-2-2H6.2a2 2 0 0 0-2 2v7.3a2 2 0 0 0 2 2h2.3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    upload: '<path d="M12 16V5m0 0l-4 4m4-4l4 4M5 16v2.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>'
  };

  function iconFor(title) {
    var t = String(title || '');
    if (/whatsapp/i.test(t)) return ICONS.whatsapp;
    if (/telegram/i.test(t)) return ICONS.telegram;
    if (/\bx\b|twitter/i.test(t)) return ICONS.x;
    if (/survey/i.test(t)) return ICONS.survey;
    if (/share|sign-up|signup/i.test(t)) return ICONS.share;
    return ICONS.spark;
  }

  function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    var s = document.createElement('style');
    s.id = STYLE_ID;
    s.textContent =
      '.dee-tabs-block{display:grid;gap:12px;margin-top:20px}' +
      '.dee-tabs-label{font-size:11.5px;letter-spacing:.2em;text-transform:uppercase;font-weight:700;color:' + GOLD + '}' +
      '@keyframes deeSpin{to{transform:rotate(360deg)}}' +
      '.dee-busy{position:fixed;inset:0;z-index:9999;display:grid;place-items:center;background:rgba(5,6,8,.72);backdrop-filter:blur(3px)}' +
      '.dee-busy[hidden]{display:none}' +
      '.dee-busy-card{display:grid;justify-items:center;gap:14px;padding:26px 28px;border-radius:20px;background:var(--panel,#15171c);border:1px solid rgba(217,182,93,.35);box-shadow:0 20px 50px rgba(0,0,0,.5);min-width:220px}' +
      '.dee-busy-spin{width:42px;height:42px;border-radius:50%;border:4px solid rgba(217,182,93,.2);border-top-color:' + GOLD + ';animation:deeSpin .8s linear infinite}' +
      '.dee-busy-text{font-size:14px;font-weight:600;color:var(--text,#f4f1e8);text-align:center}' +
      '.dee-toast{position:fixed;left:16px;right:16px;bottom:104px;z-index:9998;max-width:480px;margin:0 auto;padding:14px 16px;border-radius:14px;font-size:14px;font-weight:600;line-height:1.4;opacity:0;transform:translateY(12px);pointer-events:none;transition:opacity .25s,transform .25s;box-shadow:0 12px 30px rgba(0,0,0,.4)}' +
      '.dee-toast--show{opacity:1;transform:none}' +
      '.dee-toast--ok{background:#1f3b2a;color:#c9f2d3;border:1px solid rgba(70,160,90,.5)}' +
      '.dee-toast--err{background:#3b1f1f;color:#ffd3cd;border:1px solid rgba(192,88,79,.55)}' +
      '.dee-send-busy{display:inline-flex;align-items:center;gap:10px}' +
      '.dee-send-busy::before{content:"";width:16px;height:16px;border-radius:50%;border:2px solid rgba(27,18,6,.25);border-top-color:#1b1206;animation:deeSpin .7s linear infinite}' +
      '@keyframes deeTaskRise{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}' +
      '@keyframes deeTaskPulse{0%,100%{box-shadow:0 0 0 0 rgba(217,182,93,.55)}70%{box-shadow:0 0 0 8px rgba(217,182,93,0)}}' +
      '@keyframes deeTaskShine{from{transform:translateX(-120%)}to{transform:translateX(220%)}}' +
      '#tasksBody{gap:14px!important;grid-template-columns:minmax(0,1fr)}' +
      '.dee-tabs-block{grid-template-columns:minmax(0,1fr)}' +
      '.dee-task{position:relative;overflow:hidden;display:grid;grid-template-columns:minmax(0,1fr);gap:14px;padding:18px;border-radius:20px;min-width:0;' +
        'background:linear-gradient(160deg,rgba(255,255,255,.06),rgba(255,255,255,.015)),var(--panel,#15171c);' +
        'border:1px solid rgba(217,182,93,.22);box-shadow:0 10px 30px rgba(0,0,0,.18);' +
        'animation:deeTaskRise .5s cubic-bezier(.2,.7,.2,1) backwards;transition:transform .2s ease,border-color .2s ease}' +
      '.dee-task:nth-child(2){animation-delay:.06s}.dee-task:nth-child(3){animation-delay:.12s}.dee-task:nth-child(4){animation-delay:.18s}' +
      '.dee-task:hover{transform:translateY(-2px);border-color:rgba(217,182,93,.45)}' +
      '.dee-task>*{min-width:0}' +
      '.dee-task-top{display:flex;gap:12px;align-items:flex-start}' +
      '.dee-task-ico{flex:0 0 44px;width:44px;height:44px;border-radius:13px;display:grid;place-items:center;' +
        'background:linear-gradient(145deg,#f3dc9a,#b8902e);color:#1b1206;box-shadow:0 6px 16px rgba(217,182,93,.25)}' +
      '.dee-task-ico svg{width:22px;height:22px}' +
      '.dee-task-head{flex:1;min-width:0;padding-top:2px}' +
      '.dee-task-title{font-weight:700;font-size:16px;line-height:1.35;color:var(--text,#f4f1e8);overflow-wrap:anywhere}' +
      '.dee-task-reward{flex:0 0 auto;font-weight:800;font-size:15px;color:#f3dc9a;padding:6px 11px;border-radius:999px;' +
        'background:rgba(217,182,93,.14);border:1px solid rgba(217,182,93,.3);white-space:nowrap}' +
      '.dee-task-desc{font-size:14px;line-height:1.55;color:var(--muted,#c9c5b8);overflow-wrap:anywhere}' +
      '.dee-task-desc a,.dee-task-box a{color:#f3dc9a;text-decoration:underline;text-underline-offset:2px;word-break:break-all}' +
      '.dee-task-box{display:grid;gap:6px;padding:12px 14px;border-radius:14px;background:rgba(0,0,0,.2);border:1px solid rgba(255,255,255,.07)}' +
      '.dee-task-box-h{display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:12px;font-weight:700;color:#f3dc9a}' +
      '.dee-task-box-b{font-size:14px;line-height:1.5;color:var(--text,#f4f1e8);overflow-wrap:anywhere}' +
      '.dee-task-mini{display:inline-flex;align-items:center;gap:5px;min-height:32px;padding:0 10px;border-radius:999px;border:1px solid rgba(217,182,93,.35);' +
        'background:transparent;color:#f3dc9a;font:inherit;font-size:12px;font-weight:700;cursor:pointer}' +
      '.dee-task-mini svg{width:14px;height:14px}' +
      '.dee-task-foot{font-size:12.5px;color:var(--muted,#c9c5b8);opacity:.85}' +
      '.dee-task-tags{display:flex;gap:6px;flex-wrap:wrap;align-items:center}' +
      '.dee-task-tag{display:inline-flex;align-items:center;gap:6px;font-size:11.5px;font-weight:600;padding:4px 10px;border-radius:999px;' +
        'background:rgba(255,255,255,.07);color:var(--muted,#c9c5b8)}' +
      '.dee-task-tag--daily{background:rgba(217,182,93,.14);color:#f3dc9a}' +
      '.dee-task-tag--daily::before{content:"";width:6px;height:6px;border-radius:50%;background:' + GOLD + ';animation:deeTaskPulse 2s infinite}' +
      '.dee-task-tag--open{background:rgba(217,182,93,.18);color:#f3dc9a}' +
      '.dee-task-tag--pending{background:rgba(214,168,59,.12);color:#f3dc9a}' +
      '.dee-task-tag--paid{background:rgba(70,160,90,.18);color:#a8e0b0}' +
      '.dee-task-tag--paid svg{width:12px;height:12px}' +
      '.dee-task-tag--rejected{background:rgba(192,88,79,.18);color:#f1a79f}' +
      '.dee-task-actions{display:flex;gap:8px;flex-wrap:wrap;align-items:center}' +
      '.dee-task-link{display:inline-flex;align-items:center;gap:6px;padding:10px 14px;border-radius:12px;font-size:14px;font-weight:600;' +
        'text-decoration:none;color:' + GOLD + ';border:1px solid rgba(217,182,93,.35);transition:background .2s}' +
      '.dee-task-link svg{width:16px;height:16px}' +
      '.dee-task-link:hover{background:rgba(217,182,93,.1)}' +
      '.dee-task-drop{display:flex;align-items:center;gap:10px;padding:12px;border-radius:14px;border:1px dashed rgba(217,182,93,.35);' +
        'background:rgba(0,0,0,.18);cursor:pointer;font-size:13px;color:var(--muted,#c9c5b8)}' +
      '.dee-task-drop input{position:absolute;opacity:0;width:1px;height:1px;pointer-events:none}' +
      '.dee-task-drop svg{width:20px;height:20px;color:' + GOLD + ';flex:0 0 20px}' +
      '.dee-task-drop-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}' +
      '.dee-task-send{display:inline-flex;align-items:center;justify-content:center;gap:8px;width:100%;padding:13px;border-radius:14px;border:0;' +
        'font-size:15px;font-weight:800;color:#1b1206;cursor:pointer;background:linear-gradient(135deg,#f3dc9a,#d9b65d 55%,#b8902e);' +
        'box-shadow:0 8px 20px rgba(217,182,93,.22);transition:transform .15s,filter .2s}' +
      '.dee-task-send svg{width:18px;height:18px}' +
      '.dee-task-send:hover{filter:brightness(1.05);transform:translateY(-1px)}' +
      '.dee-task-send:disabled{opacity:.55;cursor:default;transform:none}' +
      '.dee-task-done{display:flex;align-items:center;gap:8px;font-size:13px;color:#a8e0b0}' +
      '.dee-task-done svg{width:18px;height:18px}' +
      '.dee-task-empty{font-size:14px;color:var(--muted,#c9c5b8);padding:18px;text-align:center;border-radius:16px;border:1px dashed rgba(217,182,93,.25)}' +
      '@media (prefers-reduced-motion:reduce){.dee-busy-spin,.dee-send-busy::before{animation-duration:2.4s!important}.dee-task,.dee-task--open::after,.dee-task-tag--daily::before{animation:none!important}.dee-task{transition:none}}';
    document.head.appendChild(s);
  }

  // Task descriptions are often pasted with **bold** and \. escapes. Show them as clean text.
  function fmtDesc(v) {
    var t = String(v == null ? '' : v).replace(/\\([_*\[\]()~`>#+\-=|{}.!\\])/g, '$1');
    t = esc(t)
      .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
      .replace(/(^|\s)(\d{1,2})\.\s/g, function (m, sp, n) { return (sp ? '<br>' : '') + n + '. '; })
      .replace(/\s(<b>[^<]{1,40}:<\/b>)/g, '<br><br>$1')
      .replace(/(https?:\/\/[^\s<]+)/g, function (u) { return '<a href="' + u + '" target="_blank" rel="noopener">' + shortUrl(u) + '</a>'; })
      .replace(/\n/g, '<br>');
    return t.replace(/^(<br>)+/, '');
  }
  // Long links read as "open.spotify.com/track/56ez…" so they never push the card wider than the screen.
  function shortUrl(u) {
    var t = u.replace(/&amp;/g, '&').replace(/^https?:\/\/(www\.)?/i, '').split(/[?#]/)[0].replace(/\/$/, '');
    return esc(t.length > 34 ? t.slice(0, 33) + '…' : t);
  }

  // Promotion tasks carry "Caption to use", "Artist's instructions" and a footnote. Show them as tidy blocks.
  function descHtml(v) {
    var main = [], cap = null, how = null, foot = null, cur = main;
    String(v == null ? '' : v).replace(/\r/g, '').split('\n').forEach(function (line) {
      var m;
      if ((m = line.match(/^\s*\*\*Caption to use:\*\*\s*(.*)$/i))) { cap = [m[1]]; cur = cap; return; }
      if ((m = line.match(/^\s*\*\*Artist(?:'|\u2019)s instructions:\*\*\s*(.*)$/i))) { how = [m[1]]; cur = how; return; }
      if (/^\s*Promoted by the artist\./i.test(line)) { foot = line.trim(); cur = main; return; }
      cur.push(line);
    });
    var h = '', body = main.join('\n').trim();
    if (body) h += '<div class="dee-task-desc">' + fmtDesc(body) + '</div>';
    if (cap && cap.join('').trim()) {
      var capText = cap.join('\n').trim();
      h += '<div class="dee-task-box"><div class="dee-task-box-h"><span>Caption to use</span>' +
        '<button type="button" class="dee-task-mini" data-copy="' + esc(capText) + '">' + svg(ICONS.copy) + 'Copy</button></div>' +
        '<div class="dee-task-box-b">' + fmtDesc(capText) + '</div></div>';
    }
    if (how && how.join('').trim()) {
      h += '<div class="dee-task-box"><div class="dee-task-box-h"><span>Artist\u2019s instructions</span></div>' +
        '<div class="dee-task-box-b">' + fmtDesc(how.join('\n').trim()) + '</div></div>';
    }
    if (foot) h += '<div class="dee-task-foot">' + esc(foot) + '</div>';
    return h;
  }

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function naira(kobo) {
    return '₦' + (Number(kobo || 0) / 100).toLocaleString('en-NG', { maximumFractionDigits: 0 });
  }

  function safeUrl(u) {
    return u && /^https?:\/\//i.test(u) ? u : null;
  }

  function svg(inner, cls) {
    return '<svg viewBox="0 0 24 24" class="' + (cls || '') + '" aria-hidden="true" focusable="false">' + inner + '</svg>';
  }

  function db() {
    return window.DeePortalCtx && window.DeePortalCtx.db;
  }

  // Status on the card. my_status is today's entry for daily tasks, or the one entry otherwise.
  function statusOf(t) {
    if (t.my_status === 'approved' && !t.my_reviewed) return { key: 'pending', label: 'Pending confirmation' };
    if (t.my_status === 'approved' && t.my_reviewed) return { key: 'paid', label: 'Paid' };
    if (t.my_status === 'rejected') return { key: 'rejected', label: 'Not approved, send a new screenshot' };
    return { key: 'open', label: 'Open' };
  }

  function cardHtml(t) {
    var st = statusOf(t);
    var links = Array.isArray(t.links) ? t.links : [];
    var isShare = /share/i.test(String(t.title || ''));
    var linkBtns = links
      .map(function (l) {
        var u = safeUrl(l && l.url);
        if (!u) return '';
        if (isShare) {
          var msg = SHARE_TEXT + '\n' + u + '\n\n' + SHARE_DISCLOSURE;
          return '<button type="button" class="dee-task-link" data-copy="' + esc(msg) + '">' +
            svg(ICONS.copy) + 'Copy link</button>';
        }
        return '<a class="dee-task-link" href="' + esc(u) + '" target="_blank" rel="noopener">' +
          esc((l && l.label) || 'Open link') + svg(ICONS.arrow) + '</a>';
      })
      .join('');
    var canSend = st.key === 'open' || st.key === 'rejected';

    var proof = '';
    if (canSend) {
      proof =
        '<label class="dee-task-drop" data-drop="' + esc(t.id) + '">' + svg(ICONS.upload) +
        '<span class="dee-task-drop-name" data-name="' + esc(t.id) + '">Choose a screenshot</span>' +
        '<input type="file" accept="image/*" data-file="' + esc(t.id) + '"></label>' +
        '<button type="button" class="dee-task-send" data-send="' + esc(t.id) + '">' + svg(ICONS.check) + 'Send proof</button>';
    } else if (st.key === 'pending') {
      proof = '<div class="dee-task-done" style="color:#f3dc9a">' + svg(ICONS.check) +
        'Proof sent. Your reward shows as pending until we confirm it.</div>';
    } else if (st.key === 'paid') {
      proof = '<div class="dee-task-done">' + svg(ICONS.check) + 'Reward added to your wallet.</div>';
    }

    return '<article class="dee-task ' + (st.key === 'open' ? 'dee-task--open' : '') + '">' +
      '<div class="dee-task-top">' +
        '<div class="dee-task-ico">' + svg(iconFor(t.title)) + '</div>' +
        '<div class="dee-task-head"><div class="dee-task-title">' + esc(t.title) + '</div></div>' +
        '<div class="dee-task-reward">' + naira(t.reward_kobo) + '</div>' +
      '</div>' +
      (t.description ? descHtml(t.description) : '') +
      '<div class="dee-task-tags">' +
        '<span class="dee-task-tag ' + (t.is_daily ? 'dee-task-tag--daily' : '') + '">' + (t.is_daily ? 'Daily' : 'Once per user') + '</span>' +
        '<span class="dee-task-tag dee-task-tag--' + st.key + '">' + esc(st.label) + '</span>' +
      '</div>' +
      (linkBtns ? '<div class="dee-task-actions">' + linkBtns + '</div>' : '') +
      proof +
    '</article>';
  }

  function setMsg(t) {
    var el = document.getElementById('tasksMsg');
    if (el) el.textContent = t || '';
  }

  async function uploadProof(file, uid) {
    var ext = ((file.name.split('.').pop() || 'jpg').toLowerCase()).replace(/[^a-z0-9]/g, '') || 'jpg';
    var path = uid + '/' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '.' + ext;
    var up = await db().storage.from(BUCKET).upload(path, file, { upsert: false, contentType: file.type });
    if (up.error) throw up.error;
    return path;
  }

  // Full-screen busy overlay and a toast, so the user sees what is happening while proof sends.
  function busy(on, text) {
    var el = document.getElementById('deeBusy');
    if (!on) { if (el) el.hidden = true; return; }
    if (!el) {
      el = document.createElement('div');
      el.id = 'deeBusy';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      el.className = 'dee-busy';
      el.innerHTML = '<div class="dee-busy-card"><div class="dee-busy-spin"></div><div class="dee-busy-text"></div></div>';
      document.body.appendChild(el);
    }
    el.querySelector('.dee-busy-text').textContent = text || 'Working…';
    el.hidden = false;
  }

  function toast(text, kind) {
    var el = document.getElementById('deeToast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'deeToast';
      el.setAttribute('role', 'status');
      el.className = 'dee-toast';
      document.body.appendChild(el);
    }
    el.className = 'dee-toast dee-toast--' + (kind || 'ok') + ' dee-toast--show';
    el.textContent = text;
    clearTimeout(toast.t);
    toast.t = setTimeout(function () { el.classList.remove('dee-toast--show'); }, 4500);
  }

  async function sendProof(taskId, file, btn) {
    var c = db();
    if (!file) { toast('Choose a screenshot first.', 'err'); return; }
    if (file.size > 8 * 1024 * 1024) { toast('That screenshot is over 8 MB. Use a smaller one.', 'err'); return; }
    btn.disabled = true;
    busy(true, 'Uploading your screenshot…');
    try {
      var u = await c.auth.getUser();
      var uid = u && u.data && u.data.user && u.data.user.id;
      if (!uid) throw new Error('Sign in again to send proof.');
      // Daily task limit: say so before the screenshot is uploaded (the database checks it again).
      try {
        var lim = await c.rpc('dee_my_limits');
        var L = lim && lim.data;
        if (L && Number(L.tasks_max_kobo) > 0 && Number(L.tasks_earned_kobo) >= Number(L.tasks_max_kobo)) {
          throw new Error('You\'ve reached today\'s ₦' + Math.round(Number(L.tasks_max_kobo) / 100) + ' task limit. New tasks open again tomorrow.');
        }
      } catch (limErr) { if (/task limit/.test(String(limErr && limErr.message))) throw limErr; }
      // Block a screenshot that was already sent (by anyone) before uploading it again.
      var preBuf = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
      var preHex = Array.prototype.map.call(new Uint8Array(preBuf), function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
      // If the check is not available, sending still works: the database blocks exact copies too.
      var seen = {};
      try { seen = await c.rpc('dee_task_proof_seen', { p_hash: preHex }); } catch (seenErr) { seen = {}; }
      if (seen && seen.data === true) throw new Error('This screenshot was already sent before. Send a new screenshot of your own.');
      var path = await uploadProof(file, uid);
      busy(true, 'Sending your proof…');
      var r = await c.rpc('dee_task_submit_proof', { p_task: taskId, p_proof_path: path });
      if (r.error) throw r.error;
      // Fingerprint the screenshot so the admin can spot duplicates. Never blocks the send.
      try {
        var hashBuf = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
        var hex = Array.prototype.map.call(new Uint8Array(hashBuf), function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
        await c.rpc('dee_task_record_proof_hash', { p_proof_path: path, p_hash: hex });
      } catch (hashErr) { /* fingerprint is optional */ }
      busy(false);
      var status = r.data && r.data.status;
      toast(status === 'paid' ? 'This task is already paid.' :
            'Proof sent. Your reward shows as pending until we confirm it.', 'ok');
      await load();
    } catch (e) {
      busy(false);
      toast('Could not send: ' + (e.message || e), 'err');
      btn.disabled = false;
    }
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      document.body.removeChild(ta);
      ok ? resolve() : reject(new Error('copy blocked'));
    });
  }

  async function load() {
    var c = db();
    var body = document.getElementById('tasksBody');
    if (!c || !body) return;
    try {
      var r = await c.rpc('dee_tasks_for_me');
      if (r.error) {
        var missing = /function|schema cache|does not exist/i.test(r.error.message || '');
        body.innerHTML = '<div class="dee-task-empty">' + (missing ? 'Tasks are not switched on yet.' : esc(r.error.message || 'Could not load tasks.')) + '</div>';
        return;
      }
      var list = Array.isArray(r.data) ? r.data : [];
      var openCount = list.filter(function (t) { var k = statusOf(t).key; return k === 'open' || k === 'rejected'; }).length;
      window.__deeTaskOpen = openCount;
      document.dispatchEvent(new CustomEvent('dee:tasks-count', { detail: openCount }));
      body.innerHTML = list.length
        ? list.map(cardHtml).join('')
        : '<div class="dee-task-empty">No tasks right now. New ones appear here.</div>';
      body.querySelectorAll('[data-file]').forEach(function (input) {
        input.addEventListener('change', function () {
          var f = input.files && input.files[0];
          var name = body.querySelector('[data-name="' + input.dataset.file + '"]');
          if (name) name.textContent = f ? f.name : 'Choose a screenshot';
        });
      });
      body.querySelectorAll('[data-copy]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          copyText(btn.dataset.copy).then(function () {
            toast(btn.classList.contains('dee-task-mini') ? 'Caption copied.' : 'Message copied. Paste it in your WhatsApp status or post.', 'ok');
          }, function () {
            toast('Could not copy. Long-press the link to copy it.', 'err');
          });
        });
      });
      body.querySelectorAll('[data-send]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var input = body.querySelector('[data-file="' + btn.dataset.send + '"]');
          sendProof(btn.dataset.send, input && input.files && input.files[0], btn);
        });
      });
    } catch (e) {
      body.innerHTML = '<div class="dee-task-empty">' + esc(e.message || 'Could not load tasks.') + '</div>';
    }
  }

  function start() {
    var c = db();
    if (!c) {
      if (start.tries === undefined) start.tries = 0;
      if (start.tries++ < 100) setTimeout(start, 300);
      return;
    }
    injectStyle();
    load();
    // reload whenever the Tasks tab is opened
    document.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-tab="tasks"],[data-go-tab="tasks"]');
      if (b) setTimeout(load, 60);
    }, true);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }

  window.DeeTasks = { reload: load };
})();
