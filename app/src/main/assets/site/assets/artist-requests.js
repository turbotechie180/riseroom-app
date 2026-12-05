/* DEE RECORDS artist portal: "Request a service" form, inside the Tasks tab.
   DEE delivers these services itself (X post, Telegram post, WhatsApp group post, release announcement).
   Prices come from dee_service_prices, and the server checks the request again on submit.
   Payment is manual: after the request is saved, the user is sent to WhatsApp with the details filled in.
   Needs SQL_service_requests.sql. */
(function () {
  'use strict';

  // Set this to the DEE RECORDS WhatsApp number in international format, digits only (for example 2348012345678).
  var DEE_WHATSAPP = '2347240517341';

  var STYLE_ID = 'dee-requests-style';
  var SERVICE_LABELS = {
    x_post: 'Post on DEE X account',
    telegram_post: 'Post in DEE Telegram',
    whatsapp_post: 'Post in DEE WhatsApp group',
    release_announcement: 'Release announcement post'
  };
  var STATUS_LABELS = {
    received: 'Received',
    awaiting_payment: 'Awaiting payment',
    paid: 'Paid, scheduled',
    posted: 'Posted',
    declined: 'Declined'
  };
  var BANNED = /\b(stream|streams|streaming|plays|views|follow|followers|repost|chart|charts)\b/i;

  var prices = [];

  function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    var s = document.createElement('style');
    s.id = STYLE_ID;
    s.textContent =
      '@keyframes deeReqRise{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}' +
      '.dee-req{display:grid;gap:14px;padding:18px;border-radius:20px;margin-top:4px;animation:deeReqRise .5s cubic-bezier(.2,.7,.2,1) backwards;' +
        'background:linear-gradient(160deg,rgba(217,182,93,.08),rgba(255,255,255,.015)),var(--panel,#15171c);border:1px solid rgba(217,182,93,.25);box-shadow:0 10px 30px rgba(0,0,0,.18)}' +
      '.dee-req-head{display:flex;gap:12px;align-items:center}' +
      '.dee-req-ico{flex:0 0 46px;width:46px;height:46px;border-radius:14px;display:grid;place-items:center;background:linear-gradient(145deg,#f3dc9a,#b8902e);color:#1b1206;box-shadow:0 6px 16px rgba(217,182,93,.25)}' +
      '.dee-req-ico svg{width:22px;height:22px}' +
      '.dee-req h3{margin:0;font-size:17px;font-weight:700;color:var(--text,#f4f1e8)}' +
      '.dee-req label{display:grid;gap:6px;font-size:13px;font-weight:600;color:var(--text,#f4f1e8)}' +
      '.dee-req input,.dee-req select,.dee-req textarea{width:100%;box-sizing:border-box;padding:12px 13px;border-radius:12px;border:1px solid rgba(255,255,255,.12);background:rgba(0,0,0,.25);color:inherit;font:inherit;font-weight:400;transition:border-color .2s,box-shadow .2s;outline:none}' +
      '.dee-req input:focus,.dee-req select:focus,.dee-req textarea:focus{border-color:rgba(217,182,93,.7);box-shadow:0 0 0 3px rgba(217,182,93,.15)}' +
      '.dee-req .dee-req-hint{font-size:12.5px;line-height:1.5;color:var(--muted,#c9c5b8);font-weight:400}' +
      '.dee-req-price{font-weight:800;color:#d9b65d;font-size:18px}' +
      '.dee-req-check{display:flex;gap:10px;align-items:flex-start;font-size:12.5px;line-height:1.5;font-weight:400;color:var(--muted,#c9c5b8)}' +
      '.dee-req-check input{width:18px;height:18px;margin-top:1px;accent-color:#d9b65d;flex:0 0 18px}' +
      '.dee-req-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;width:100%;padding:14px;border-radius:14px;border:0;font-size:15px;font-weight:800;color:#1b1206;cursor:pointer;' +
        'background:linear-gradient(135deg,#f3dc9a,#d9b65d 55%,#b8902e);box-shadow:0 8px 20px rgba(217,182,93,.22);transition:transform .15s,filter .2s}' +
      '.dee-req-btn:hover{filter:brightness(1.05);transform:translateY(-1px)}' +
      '.dee-req-btn:disabled{opacity:.55;cursor:default;transform:none}' +
      '.dee-req-list{display:grid;gap:8px;margin-top:6px}' +
      '.dee-req-row{padding:12px;border-radius:14px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.06);display:flex;justify-content:space-between;align-items:center;gap:10px;font-size:13px;color:var(--text,#f4f1e8)}' +
      '.dee-req-tag{font-size:11.5px;font-weight:600;padding:4px 10px;border-radius:999px;background:rgba(217,182,93,.14);color:#f3dc9a;white-space:nowrap}' +
      '@media (prefers-reduced-motion:reduce){.dee-req{animation:none}.dee-req-btn{transition:none}}';
    document.head.appendChild(s);
  }

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function naira(kobo) {
    return '₦' + (Number(kobo || 0) / 100).toLocaleString('en-NG', { maximumFractionDigits: 0 });
  }

  function db() {
    return window.DeePortalCtx && window.DeePortalCtx.db;
  }

  function host() {
    return document.getElementById('requestBody');
  }

  function formHtml() {
    var options = prices.map(function (p) {
      return '<option value="' + esc(p.service) + '">' + esc(SERVICE_LABELS[p.service] || p.label) + ' (' + naira(p.price_kobo) + ')</option>';
    }).join('');
    return '<div class="dee-req">' +
      '<p class="dee-req-hint">We post this for you. No listener is paid for it. Payment is confirmed on WhatsApp before anything goes live.</p>' +
      '<label>Service<select id="rqService">' + options + '</select></label>' +
      '<div>Price: <span class="dee-req-price" id="rqPrice"></span></div>' +
      '<label>Link to your release<input id="rqLink" type="url" placeholder="https://" inputmode="url"></label>' +
      '<label>Caption DEE will post (10 to 280 characters)<textarea id="rqCaption" rows="3" maxlength="280"></textarea></label>' +
      '<div class="dee-req-hint">Captions cannot ask for streams, plays, follows, reposts or chart claims.</div>' +
      '<label>WhatsApp number<input id="rqWhatsapp" type="tel" placeholder="+234..." inputmode="tel"></label>' +
      '<label class="dee-req-check"><input type="checkbox" id="rqConsent"><span>I understand this is a paid promotion by DEE RECORDS. No listener is paid for it, and payment is confirmed on WhatsApp first.</span></label>' +
      '<button type="button" class="dee-req-btn" id="rqSend">Send request on WhatsApp</button>' +
      '<p class="dee-req-hint" id="rqMsg" role="status"></p>' +
      '<div><strong style="font-size:13px">Your requests</strong><div class="dee-req-list" id="rqList"><p class="dee-req-hint">Loading…</p></div></div>' +
      '</div>';
  }

  function setMsg(t) {
    var el = document.getElementById('rqMsg');
    if (el) el.textContent = t || '';
  }

  function updatePrice() {
    var sel = document.getElementById('rqService');
    var p = prices.find(function (x) { return x.service === sel.value; });
    document.getElementById('rqPrice').textContent = p ? naira(p.price_kobo) : '';
  }

  function validate(d) {
    if (!d.service) return 'Choose a service.';
    if (!/^https?:\/\//i.test(d.link)) return 'The link must start with http:// or https://';
    if (d.caption.length < 10 || d.caption.length > 280) return 'The caption must be between 10 and 280 characters.';
    if (BANNED.test(d.caption)) return 'Captions cannot ask for streams, plays, follows, reposts or chart claims.';
    if (d.whatsapp.replace(/\D/g, '').length < 10) return 'Enter a valid WhatsApp number.';
    if (!d.consent) return 'Please tick the consent box.';
    if (!DEE_WHATSAPP || DEE_WHATSAPP.indexOf('REPLACE') === 0) return 'The WhatsApp number is not set yet.';
    return null;
  }

  function whatsappUrl(d, requestId, priceKobo) {
    var text = [
      'DEE RECORDS service request',
      'Request: ' + requestId,
      'Service: ' + (SERVICE_LABELS[d.service] || d.service),
      'Price: ' + naira(priceKobo),
      'Link: ' + d.link,
      'Caption: ' + d.caption,
      'WhatsApp: ' + d.whatsapp
    ].join('\n');
    return 'https://wa.me/' + DEE_WHATSAPP + '?text=' + encodeURIComponent(text);
  }

  async function send() {
    var c = db();
    var btn = document.getElementById('rqSend');
    var d = {
      service: document.getElementById('rqService').value,
      link: (document.getElementById('rqLink').value || '').trim(),
      caption: (document.getElementById('rqCaption').value || '').trim(),
      whatsapp: (document.getElementById('rqWhatsapp').value || '').trim(),
      consent: document.getElementById('rqConsent').checked
    };
    var problem = validate(d);
    if (problem) { setMsg(problem); return; }

    btn.disabled = true;
    setMsg('Saving…');
    try {
      var r = await c.rpc('dee_service_request_submit', {
        p_service: d.service,
        p_link: d.link,
        p_caption: d.caption,
        p_whatsapp: d.whatsapp,
        p_consent: d.consent
      });
      if (r.error) throw r.error;
      var priceRow = prices.find(function (x) { return x.service === d.service; });
      var url = whatsappUrl(d, r.data, priceRow ? priceRow.price_kobo : 0);
      setMsg('Request saved. Opening WhatsApp to confirm payment.');
      window.open(url, '_blank', 'noopener');
      document.getElementById('rqLink').value = '';
      document.getElementById('rqCaption').value = '';
      document.getElementById('rqConsent').checked = false;
      await loadMine();
    } catch (e) {
      setMsg('Could not send: ' + (e.message || e));
    } finally {
      btn.disabled = false;
    }
  }

  async function loadPrices() {
    var c = db();
    var r = await c.from('dee_service_prices').select('service,label,price_kobo').eq('is_active', true);
    if (r.error) throw r.error;
    prices = (r.data || []).sort(function (a, b) {
      return Object.keys(SERVICE_LABELS).indexOf(a.service) - Object.keys(SERVICE_LABELS).indexOf(b.service);
    });
  }

  async function loadMine() {
    var c = db();
    var list = document.getElementById('rqList');
    if (!list) return;
    var r = await c.rpc('dee_my_service_requests');
    if (r.error) { list.innerHTML = '<p class="dee-req-hint">Could not load your requests.</p>'; return; }
    var rows = Array.isArray(r.data) ? r.data : [];
    list.innerHTML = rows.length
      ? rows.map(function (q) {
          return '<div class="dee-req-row"><span>' + esc(SERVICE_LABELS[q.service] || q.service) + ' · ' + naira(q.price_kobo) + '</span>' +
            '<span class="dee-req-tag">' + esc(STATUS_LABELS[q.status] || q.status) + '</span></div>';
        }).join('')
      : '<p class="dee-req-hint">No requests yet.</p>';
  }

  var SHEET_STYLE_ID = 'dee-req-sheet-style';
  function sheetStyle() {
    if (document.getElementById(SHEET_STYLE_ID)) return;
    var st = document.createElement('style');
    st.id = SHEET_STYLE_ID;
    st.textContent =
      '.dee-req-open{display:inline-flex;align-items:center;gap:12px;padding:12px 16px 12px 12px;border-radius:16px;cursor:pointer;text-align:left;' +
        'background:linear-gradient(160deg,rgba(217,182,93,.14),rgba(255,255,255,.02));border:1px solid rgba(217,182,93,.35);color:var(--text,#f4f1e8);font:inherit;transition:transform .15s,border-color .2s}' +
      '.dee-req-open:hover{transform:translateY(-1px);border-color:rgba(217,182,93,.7)}' +
      '.dee-req-open-ico{width:36px;height:36px;border-radius:12px;display:grid;place-items:center;font-size:22px;font-weight:700;background:linear-gradient(145deg,#f3dc9a,#b8902e);color:#1b1206}' +
      '.dee-req-open-txt{display:grid;gap:2px;font-size:15px;font-weight:700}' +
      '.dee-req-open-txt small{font-size:12px;font-weight:400;color:var(--muted,#c9c5b8)}' +
      '.dee-req-sheet{position:fixed;inset:0;z-index:9000}' +
      '.dee-req-sheet[hidden]{display:none}' +
      '.dee-req-sheet-back{position:absolute;inset:0;background:rgba(5,6,8,.7);backdrop-filter:blur(3px)}' +
      '.dee-req-sheet-panel{position:absolute;left:0;right:0;bottom:0;max-height:92vh;overflow:auto;-webkit-overflow-scrolling:touch;border-radius:24px 24px 0 0;' +
        'background:var(--bg,#0d0f13);border-top:1px solid rgba(217,182,93,.35);padding:14px 16px 28px;animation:deeSheetUp .3s cubic-bezier(.2,.7,.2,1)}' +
      '@keyframes deeSheetUp{from{transform:translateY(40px);opacity:0}to{transform:none;opacity:1}}' +
      '.dee-req-sheet-head{display:flex;justify-content:space-between;align-items:center;margin-bottom:6px}' +
      '.dee-req-sheet-head h3{margin:0;font-size:18px;color:var(--text,#f4f1e8)}' +
      '.dee-req-x{width:36px;height:36px;border-radius:50%;border:1px solid rgba(255,255,255,.15);background:transparent;color:inherit;font-size:22px;cursor:pointer;line-height:1}' +
      '@media (prefers-reduced-motion:reduce){.dee-req-sheet-panel{animation:none}}';
    document.head.appendChild(st);
  }

  function mountSheet() {
    if (document.getElementById('rqSheet')) return;
    sheetStyle();
    var sheet = document.createElement('div');
    sheet.id = 'rqSheet';
    sheet.className = 'dee-req-sheet';
    sheet.hidden = true;
    sheet.innerHTML =
      '<div class="dee-req-sheet-back" data-close></div>' +
      '<div class="dee-req-sheet-panel" role="dialog" aria-modal="true" aria-labelledby="rqSheetTitle">' +
        '<div class="dee-req-sheet-head"><h3 id="rqSheetTitle">Request a service</h3>' +
        '<button type="button" class="dee-req-x" data-close aria-label="Close">&times;</button></div>' +
        '<div id="rqSheetBody"><p class="dee-req-hint">Loading…</p></div>' +
      '</div>';
    document.body.appendChild(sheet);
    sheet.querySelectorAll('[data-close]').forEach(function (b) { b.addEventListener('click', closeSheet); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeSheet(); });
  }

  function openSheet() {
    var sheet = document.getElementById('rqSheet');
    if (!sheet) return;
    sheet.hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function closeSheet() {
    var sheet = document.getElementById('rqSheet');
    if (!sheet || sheet.hidden) return;
    sheet.hidden = true;
    document.body.style.overflow = '';
  }

  async function start() {
    var c = db();
    var el = host();
    if (!c || !el) {
      if (start.tries === undefined) start.tries = 0;
      if (start.tries++ < 30) setTimeout(start, 300);
      return;
    }
    injectStyle();
    try {
      el.innerHTML = '<button type="button" class="dee-req-open" id="rqOpen">' +
        '<span class="dee-req-open-ico">+</span><span class="dee-req-open-txt">Request a service<small>Paid DEE posts on X, Telegram, WhatsApp</small></span></button>';
      mountSheet();
      document.getElementById('rqOpen').onclick = openSheet;
      await loadPrices();
      document.getElementById('rqSheetBody').innerHTML = formHtml();
      document.getElementById('rqService').onchange = updatePrice;
      document.getElementById('rqSend').onclick = send;
      updatePrice();
      await loadMine();
    } catch (e) {
      el.innerHTML = '<p class="dee-req-hint">Requests are not switched on yet. Run SQL_service_requests.sql first.</p>';
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
