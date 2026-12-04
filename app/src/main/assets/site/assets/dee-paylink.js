/* DEE RECORDS pay link page (pay.html), paid through TURBO Pay.
   Same script on riseroom.com.ng/pay (Riseroom look). Money goes to DEE RECORDS either way.
   Links look like: https://deerecords.com.ng/pay?amount=1550&for=Song%20submission&name=Ada
   - amount: what the person pays in total, in naira (includes the service fee). Leave it out to let them type it.
   - for: what the payment is for. Leave it out to let them type it.
   - name: optional, fills in their name.
   The order is created by flutterwave-initialize (catalogue item "turbo-pay-link"), paid in TURBO Pay
   (bank transfer or card), confirmed by flutterwave-verify, and shows in Admin > Orders & payments. */
(function () {
  'use strict';
  var SLUG = 'turbo-pay-link';
  var SERVICE = 'DEE RECORDS payment';
  var TERMS = 'DEE-PAYMENT-TERMS-2026-11-03-v1';
  var MAX = 2000000;
  var fee = 50;
  var BRAND = document.documentElement.getAttribute('data-brand') === 'riseroom' || /riseroom/i.test(location.hostname) ? 'Riseroom' : 'DEE RECORDS';

  var $ = function (id) { return document.getElementById(id); };
  var q = new URLSearchParams(location.search);
  var form = $('plForm'), msg = $('plMsg'), go = $('plGo');
  if (!form) return;

  function naira(n) { return '₦' + Number(n || 0).toLocaleString('en-NG'); }
  function clean(s, max) { return String(s || '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max); }
  function wholeNaira(v) {
    var t = String(v == null ? '' : v).replace(/[₦,\s]/g, '');
    if (!/^\d+(\.0+)?$/.test(t)) return null;
    var n = Math.round(Number(t));
    return Number.isSafeInteger(n) ? n : null;
  }
  function min() { return fee + 100; }
  function say(text, bad) { msg.className = 'pl-msg' + (bad ? ' bad' : ''); msg.textContent = text || ''; }

  var fixedAmount = wholeNaira(q.get('amount') || q.get('a'));
  var fixedFor = clean(q.get('for') || q.get('f'), 120);

  function amount() { return fixedAmount != null ? fixedAmount : wholeNaira($('plAmount').value); }
  function purpose() { return fixedFor || clean($('plPurpose').value, 120); }

  function render() {
    var a = amount();
    if (fixedAmount != null || fixedFor) {
      $('plBill').hidden = false;
      $('plAmt').textContent = fixedAmount != null ? naira(fixedAmount) : 'Any amount';
      $('plFor').textContent = fixedFor ? 'for ' + fixedFor : '';
      $('plFor').hidden = !fixedFor;
      $('plFee').textContent = fixedAmount != null ? 'Includes the ' + naira(fee) + ' service fee.' : '';
      $('plIntro').textContent = 'You were sent this payment link by ' + BRAND + '. Pay by bank transfer or card; your receipt comes by email.';
    }
    $('plAmountRow').hidden = fixedAmount != null;
    $('plPurposeRow').hidden = !!fixedFor;
    $('plAmountHelp').textContent = 'Includes the ' + naira(fee) + ' service fee. Minimum ' + naira(min()) + '.';
    $('plAmount').min = String(min());
    go.textContent = a && a >= min() ? 'Pay ' + naira(a) : 'Pay';
  }

  // Back from paying (Riseroom sends payers back here): confirm the payment and show the result.
  var backRef = q.get('tx_ref');
  if (backRef && (q.get('status') || q.get('transaction_id'))) {
    form.hidden = true; $('plBill').hidden = true;
    var head = document.querySelector('.pl-head h1');
    var done = function (title, text) { head.textContent = title; $('plIntro').textContent = text; };
    var st = String(q.get('status') || '').toLowerCase();
    if (st && !/^(successful|completed|success)$/.test(st)) { done('Payment not finished', 'Nothing was confirmed for reference ' + backRef + '. If money left your account, don\'t pay again: message ' + BRAND + ' with this reference.'); return; }
    done('Checking your payment…', 'One moment. Keep this page open.');
    var vurl = window.DEE_SUPABASE_URL, vkey = window.DEE_SUPABASE_ANON_KEY;
    fetch(String(vurl).replace(/\/$/, '') + '/functions/v1/flutterwave-verify', {
      method: 'POST', headers: { 'Content-Type': 'application/json', apikey: vkey, Authorization: 'Bearer ' + vkey },
      body: JSON.stringify({ tx_ref: backRef, transaction_id: q.get('transaction_id') || undefined })
    }).then(function (r) { return r.json().catch(function () { return {}; }); }).then(function (d) {
      try { sessionStorage.removeItem('dee-paylink-last'); } catch (_) {}
      if (d && d.verified) done('Payment received ✓', 'Thank you. Your receipt has been sent to your email. Reference: ' + backRef + '.');
      else done('Payment not confirmed yet', 'If money left your account, don\'t pay again. Message ' + BRAND + ' with reference ' + backRef + '.');
    }).catch(function () { done('Couldn\'t check the payment', 'Check your connection and reload this page. Don\'t pay again. Reference: ' + backRef + '.'); });
    return;
  }

  // Remember the payer on this phone so the next link is quicker.
  try {
    var me = JSON.parse(localStorage.getItem('dee-paylink-me') || 'null');
    if (me) { $('plName').value = me.name || ''; $('plEmail').value = me.email || ''; $('plPhone').value = me.phone || ''; }
  } catch (_) {}
  if (q.get('name')) $('plName').value = clean(q.get('name'), 120);
  $('plAmount').addEventListener('input', render);
  render();

  // Use the live service fee if the site can read it.
  (function () {
    var url = window.DEE_SUPABASE_URL, key = window.DEE_SUPABASE_ANON_KEY;
    if (!url || !key) return;
    fetch(url.replace(/\/$/, '') + '/rest/v1/dee_pricing_settings?id=eq.1&select=service_fee_kobo', { headers: { apikey: key, Authorization: 'Bearer ' + key } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (rows) {
        var k = rows && rows[0] && Number(rows[0].service_fee_kobo);
        if (Number.isSafeInteger(k) && k >= 0) { fee = Math.round(k / 100); render(); }
      }).catch(function () {});
  })();

  if (fixedAmount != null && (fixedAmount < min() || fixedAmount > MAX)) {
    say('This payment link has an amount that can\'t be paid here. Ask DEE RECORDS for a new link.', true);
    go.disabled = true;
  }

  var busy = false;
  form.addEventListener('submit', async function (e) {
    e.preventDefault();
    if (busy) return;
    var a = amount(), p = purpose();
    var name = clean($('plName').value, 120), email = clean($('plEmail').value, 200).toLowerCase(), phone = clean($('plPhone').value, 30);
    if (!a || a < min() || a > MAX) { say('Enter an amount from ' + naira(min()) + ' to ' + naira(MAX) + ', in whole naira.', true); ($('plAmountRow').hidden ? go : $('plAmount')).focus(); return; }
    if (!p) { say('Say what this payment is for.', true); $('plPurpose').focus(); return; }
    if (!name) { say('Enter your name.', true); $('plName').focus(); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { say('Enter a valid email, so your receipt reaches you.', true); $('plEmail').focus(); return; }
    if (!$('plAgree').checked) { say('Tick the box to agree to the terms.', true); $('plAgree').focus(); return; }
    var url = window.DEE_SUPABASE_URL, key = window.DEE_SUPABASE_ANON_KEY;
    if (!url || !key) { say('Payments are not available right now. Please try again later.', true); return; }
    try { localStorage.setItem('dee-paylink-me', JSON.stringify({ name: name, email: email, phone: phone })); } catch (_) {}

    // Same payment as a moment ago (closed TURBO Pay, then tapped Pay again): reopen that order.
    var sameKey = [a, p, email].join('|');
    var last = null;
    try { last = JSON.parse(sessionStorage.getItem('dee-paylink-last') || 'null'); } catch (_) {}
    var tp;
    if (last && last.key === sameKey && last.reference && last.link) {
      tp = { reference: last.reference, link: last.link, label: p };
    } else {
      busy = true; go.disabled = true; say('Getting your payment ready…');
      try {
        var r = await fetch(url.replace(/\/$/, '') + '/functions/v1/flutterwave-initialize', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', apikey: key, Authorization: 'Bearer ' + key },
          body: JSON.stringify({
            name: name, email: email, country: 'Nigeria', phone: phone, source: 'pay_link',
            service: SERVICE, service_name: SERVICE, service_slug: SLUG, package: SERVICE, package_name: SERVICE,
            custom_amount: a - fee, package_amount: a - fee, service_fee: fee, total_amount: a, currency: 'NGN',
            details: 'Payment for: ' + p + '\nWhatsApp: ' + (phone || 'Not given') + '\nPaid through a ' + (BRAND === 'Riseroom' ? 'Riseroom ' : '') + 'TURBO Pay link',
            payment_agreement_accepted: true, payment_agreement_version: TERMS
          })
        });
        var raw = await r.text(), d = {};
        try { d = raw ? JSON.parse(raw) : {}; } catch (_) { d = { error: 'The payment server sent an unreadable answer.' }; }
        if (!r.ok) throw new Error(d.error || d.message || ('The payment server answered ' + r.status + '.'));
        var link = d.checkout_url || d.payment_link || d.link || (d.data && (d.data.link || d.data.checkout_url));
        var ref = d.tx_ref || d.reference || (d.data && (d.data.tx_ref || d.data.reference));
        if (!link || !ref) throw new Error(d.error || 'The payment server did not return a payment.');
        var host = new URL(link);
        if (host.protocol !== 'https:' || !/(flutterwave\.com|ravepay\.co)$/i.test(host.hostname)) throw new Error('The payment server returned an unknown payment address.');
        try { sessionStorage.setItem('dee-paylink-last', JSON.stringify({ key: sameKey, reference: ref, link: link })); sessionStorage.setItem('dee-last-order', ref); } catch (_) {}
        tp = { reference: ref, link: link, label: p };
      } catch (err) {
        busy = false; go.disabled = false;
        var m = String((err && err.message) || '');
        say((/^(load failed|failed to fetch|networkerror)/i.test(m) ? 'We couldn\'t reach the payment server. Check your connection and try again.' : m || 'Payment could not start.') + ' You have not been charged.', true);
        return;
      }
    }
    busy = false; go.disabled = false;
    say('Opening TURBO Pay…');
    tp.onClose = function () { msg.className = 'pl-msg'; window.TurboPay.again(msg, tp, 'Payment not finished.'); };
    if (!(window.TurboPay && window.TurboPay.open(tp))) location.assign(tp.link);
  });
})();
