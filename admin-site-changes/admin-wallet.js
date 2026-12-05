/* DEE RECORDS Admin wallet: company balance, PIN, credits, withdrawal approvals. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var db = window.supabase.createClient(window.DEE_SUPABASE_URL, window.DEE_SUPABASE_ANON_KEY);
  var banks = null;

  function naira(kobo) {
    return '₦' + (Number(kobo || 0) / 100).toLocaleString('en-NG', { maximumFractionDigits: 0 });
  }
  // 24-hour hold: a withdrawal can be sent only after release_at (or 24 hours after it was requested)
  function holdEnd(w) {
    return new Date(w.release_at || new Date(w.created_at).getTime() + 864e5);
  }
  function isOnHold(w) {
    return Date.now() < holdEnd(w).getTime();
  }
  function holdTime(w) {
    return holdEnd(w).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Lagos' });
  }
  function holdNote(w) {
    return isOnHold(w) ? '24-hour hold: this can be sent after ' + holdTime(w) + ' (Lagos time).' : '';
  }
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function say(el, text, kind) {
    el.textContent = text || '';
    el.className = 'aw-msg' + (kind ? ' ' + kind : '');
  }
  function fourDigits(v) { return /^\d{4}$/.test(String(v || '').trim()); }

  async function requireAdmin() {
    var s = await db.auth.getSession();
    if (!s.data || !s.data.session) {
      document.querySelector('.aw-wrap').innerHTML =
        '<section class="aw-card"><h2>Sign in to the admin portal first</h2><p class="aw-muted">This page uses your admin login.</p><a class="aw-btn" href="admin-login.html" style="display:block;text-align:center;text-decoration:none">Go to admin sign in</a></section>';
      $('awLive').textContent = 'Signed out';
      return false;
    }
    return true;
  }

  async function loadBalance() {
    var r = await db.rpc('dee_admin_company_balance');
    if (r.error) { $('awFreeSub').textContent = r.error.message; return; }
    var d = r.data || {};
    $('awFree').textContent = naira(d.free_balance_kobo);
    $('awFreeSub').textContent = 'This month: ' + naira(d.free_balance_month_kobo) + ' added from sales';
    $('awSalesAll').textContent = naira(d.sales_all_kobo);
    $('awSalesMonth').textContent = naira(d.sales_month_kobo);
    $('awEarned').textContent = naira(d.earned_by_artists_all_kobo);
  }

  async function loadPin() {
    var r = await db.rpc('dee_admin_pin_is_set');
    var set = !r.error && r.data === true;
    $('awPinText').textContent = set
      ? 'Your 4-digit PIN is set. You need it to approve every withdrawal.'
      : 'Set a 4-digit PIN. You need it to approve every withdrawal.';
    $('awPinForm').hidden = set;
    $('awPinChange').hidden = !set;
    $('awPinCurrent').hidden = !set;
    $('awPinSave').textContent = set ? 'Change PIN' : 'Save PIN';
    if (set) $('awPinCurrent').hidden = true; // shown only after "Change PIN" is tapped
    window.awPinIsSet = set;
  }

  async function savePin() {
    var msg = $('awPinMsg');
    var neu = $('awPinNew').value.trim();
    var conf = $('awPinConfirm').value.trim();
    var cur = $('awPinCurrent').value.trim();
    if (!fourDigits(neu)) return say(msg, 'Enter a 4-digit PIN.', 'err');
    if (neu !== conf) return say(msg, 'The two PINs don’t match.', 'err');
    $('awPinSave').disabled = true;
    var r = await db.functions.invoke('dee-payout', { body: { action: 'set_pin', new_pin: neu, current_pin: cur } });
    $('awPinSave').disabled = false;
    var d = r.data || {};
    if (r.error && !d.error && r.error.context && typeof r.error.context.json === 'function') {
      // Non-2xx responses hide the real message in the body; read it so the admin can see the cause.
      d = await r.error.context.json().catch(function () { return {}; });
    }
    if (r.error || !d.ok) return say(msg, d.error || (r.error && r.error.message) || 'Could not save the PIN.', 'err');
    $('awPinNew').value = ''; $('awPinConfirm').value = ''; $('awPinCurrent').value = '';
    say(msg, 'PIN saved.', 'ok');
    loadPin();
  }

  // Artist card under the credit form: name, balance and paid-out total for the email typed.
  function artistBox() {
    var box = $('awArtistCard');
    if (!box) {
      box = document.createElement('div');
      box.id = 'awArtistCard';
      box.style.cssText = 'margin:10px 0;padding:12px;border-radius:12px;border:1px solid rgba(212,175,55,.35);background:rgba(255,255,255,.03);font-size:14px;line-height:1.6';
      $('awCreditMsg').parentNode.insertBefore(box, $('awCreditMsg'));
    }
    return box;
  }
  async function showArtist() {
    var email = $('awEmail').value.trim().toLowerCase();
    var box = artistBox();
    if (!email) { box.innerHTML = ''; return; }
    box.textContent = 'Looking up artist…';
    var a = await db.from('dee_artist_accounts').select('auth_user_id,display_name,email').eq('email', email).maybeSingle();
    if (a.error || !a.data) { box.textContent = 'No artist account with that email.'; return; }
    var b = await db.rpc('dee_admin_artist_balance', { p_auth_user_id: a.data.auth_user_id });
    if (b.error) { box.textContent = b.error.message; return; }
    var d = b.data || {};
    box.innerHTML = '<strong>' + esc(a.data.display_name || 'Artist') + '</strong><br>' +
      esc(a.data.email) + '<br>Balance: <strong>' + naira(d.available_kobo || 0) + '</strong><br>' +
      'Paid out so far: ' + naira(d.paid_kobo || 0);
  }

  async function credit() {
    var msg = $('awCreditMsg');
    var email = $('awEmail').value.trim().toLowerCase();
    var amt = Number($('awAmt').value);
    var note = $('awNote').value.trim() || 'A gift from DEE RECORDS 🎁';
    if (!email) return say(msg, 'Enter the artist’s email.', 'err');
    if (!(amt > 0)) return say(msg, 'Enter an amount above zero.', 'err');
    $('awCreditBtn').disabled = true;
    say(msg, 'Crediting…');
    var a = await db.from('dee_artist_accounts').select('id,auth_user_id,display_name').eq('email', email).maybeSingle();
    if (a.error || !a.data) { $('awCreditBtn').disabled = false; return say(msg, 'No artist account with that email.', 'err'); }
    var r = await db.rpc('dee_admin_wallet_credit', {
      p_artist: a.data.auth_user_id || a.data.id, p_amount_naira: amt, p_note: note,
    });
    $('awCreditBtn').disabled = false;
    if (r.error) return say(msg, r.error.message, 'err');
    say(msg, 'Credited ' + naira(amt * 100) + ' to ' + (a.data.display_name || email) + '.', 'ok');
    $('awAmt').value = '';
    showArtist();
    loadBalance();
  }

  function namesMatch(accountName, artistName) {
    var toks = function (x) { return String(x || '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(function (t) { return t.length >= 3; }); };
    var a = toks(accountName), b = toks(artistName);
    if (!a.length || !b.length) return false;
    return a.some(function (t) { return b.indexOf(t) !== -1; });
  }
  function holderKey(name) {
    return String(name || '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(function (t) { return t.length >= 2; }).sort().join(' ');
  }
  function sameHolder(a, b) {
    if (a.account_number && b.account_number && String(a.account_number) === String(b.account_number)) return true;
    var ka = holderKey(a.account_name), kb = holderKey(b.account_name);
    return ka.split(' ').length >= 2 && ka === kb;
  }
  function normBank(x) {
    return String(x || '').toLowerCase()
      .replace(/\(.*?\)/g, ' ')
      .replace(/\b(bank|plc|ltd|limited|mfb|microfinance|nigeria|of|the|digital|services|company|co)\b/g, ' ')
      .replace(/[^a-z0-9]/g, '');
  }

  async function loadBanks() {
    if (banks) return banks;
    var r = await db.functions.invoke('dee-payout', { body: { action: 'banks' } });
    var d = r.data || {};
    banks = d.banks || d.list || [];
    return banks;
  }

  // CSV download for withdrawals (pending, paid and rejected) for your records.
  function csvCell(v){ return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; }
  async function exportWithdrawals() {
    var btn = document.getElementById('awExport');
    if (btn) { btn.disabled = true; btn.textContent = 'Preparing…'; }
    try {
      var all = [];
      var statuses = ['pending', 'paid', 'rejected'];
      for (var i = 0; i < statuses.length; i++) {
        var r = await db.rpc('dee_admin_withdrawals', { p_status: statuses[i] });
        if (r.error) throw r.error;
        (Array.isArray(r.data) ? r.data : []).forEach(function (w) { all.push(Object.assign({ _status: statuses[i] }, w)); });
      }
      var head = ['Reference', 'Status', 'Artist', 'Email', 'Amount (NGN)', 'Fee (NGN)', 'Sends (NGN)', 'Bank', 'Account name', 'Account number', 'Payment reference', 'Requested', 'Reviewed', 'Admin note'];
      var lines = [head.map(csvCell).join(',')];
      all.forEach(function (w) {
        var amt = Number(w.amount_kobo || 0) / 100;
        lines.push([w.reference || '', w._status, w.display_name || '', w.email || '', amt, 50, Math.max(amt - 50, 0),
          w.bank_name || '', w.account_name || '', w.account_number || '', w.payment_reference || '',
          w.created_at ? new Date(w.created_at).toLocaleString('en-NG', { timeZone: 'Africa/Lagos' }) : '',
          w.reviewed_at ? new Date(w.reviewed_at).toLocaleString('en-NG', { timeZone: 'Africa/Lagos' }) : '',
          w.admin_note || ''].map(csvCell).join(','));
      });
      var blob = new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'withdrawals-' + new Date().toISOString().slice(0, 10) + '.csv';
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
    } catch (e) {
      alert('Could not export: ' + (e && e.message ? e.message : e));
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = 'Download CSV'; }
    }
  }
  function ensureExportButton() {
    var head = document.querySelector('#requests .kd-head');
    if (!head || document.getElementById('awExport')) return;
    var b = document.createElement('button');
    b.id = 'awExport';
    b.type = 'button';
    b.className = 'aw-btn ghost';
    b.textContent = 'Download CSV';
    b.style.marginLeft = 'auto';
    b.onclick = exportWithdrawals;
    head.appendChild(b);
  }

  async function loadWithdrawals() {
    ensureExportButton();
    var box = $('awList');
    var r = await db.rpc('dee_admin_withdrawals', { p_status: 'pending' });
    if (r.error) { box.innerHTML = '<p class="aw-muted">' + esc(r.error.message) + '</p>'; return; }
    var all = Array.isArray(r.data) ? r.data : [];
    // Requests still in their 24-hour hold stay hidden here until they are ready to send.
    // Requests made before the hold rule went live (cutoff below) show here, up to 15, with the button locked until ready.
    var CUTOFF = new Date('2026-11-23T23:45:00+01:00').getTime();
    var legacy = all.filter(function (w) { return isOnHold(w) && new Date(w.created_at).getTime() < CUTOFF; }).slice(0, 15);
    var rows = all.filter(function (w) { return !isOnHold(w); }).concat(legacy);
    var held = all.length - rows.length;
    var heldNote = held ? '<p class="aw-muted">' + held + ' request(s) in the 24-hour hold. They appear here when ready to send. You get an email for each new request.</p>' : '';
    if (!rows.length) { box.innerHTML = heldNote || '<p class="aw-muted">No withdrawal requests waiting.</p>'; return; }
    box.innerHTML = rows.map(function (w) {
      var bank = w.bank_details || [w.bank_name, w.account_name, w.account_number].filter(Boolean).join(' · ');
      var refLine = w.reference ? '<p class="aw-muted" style="margin:0 0 4px">Reference: <b>' + esc(w.reference) + '</b></p>' : '';
      var net = Math.max(Number(w.amount_kobo || 0) - 5000, 0);
      var nameNote = !namesMatch(w.account_name, w.display_name);
      var twins = rows.filter(function (o) { return o.id !== w.id && sameHolder(w, o); });
      var twinNote = twins.length ? '<p class="aw-note" style="color:#ff8a8a">Possible same person: this bank account matches ' + twins.length + ' other waiting request(s) (' + twins.map(function (t) { return esc(t.display_name || 'Artist') + ' ' + esc(t.email || ''); }).join(', ') + '). Check before paying.</p>' : '';
      return '<div class="aw-req">' + refLine + twinNote + (nameNote ? '<p class="aw-note">Account name: ' + esc(w.account_name || '') + '. Artist name: ' + esc(w.display_name || '') + '. Stage names often differ, so this is only a note.</p>' : '') +
        '<div style="background:#1d3a1f;border:1px solid #3fa34d;border-radius:12px;padding:12px;margin:6px 0">' +'<p style="margin:0;font-size:13px;color:#9be3a6">SEND EXACTLY</p>' +'<p style="margin:2px 0 0;font-size:28px;font-weight:800;color:#c8f7d0">' + naira(net) + '</p>' +'<p style="margin:4px 0 0;font-size:12px;color:#9be3a6">Requested ' + naira(w.amount_kobo) + ' minus the ₦50 fee. Do not send the requested amount.</p></div>' +'<strong>' + esc(w.display_name || 'Artist') + '</strong>' +
        (w.admin_note ? '<p class="aw-note" style="color:#ffc27a">Why it\'s waiting: ' + esc(String(w.admin_note).replace(/^Auto payout: /, '')) + '</p>' : '') +
        '<p class="aw-muted">' + esc(w.email || '') + '</p>' +
        '<p class="aw-muted">' + esc(bank) + '</p>' +
        
        (holdNote(w) ? '<p class="aw-note">' + holdNote(w) + '</p>' : '') +
        (isOnHold(w)
          ? '<button class="aw-btn" type="button" disabled>On hold until ' + esc(holdTime(w)) + '</button>'
          : '<button class="aw-btn" type="button" data-approve="' + esc(w.id) + '" data-net="' + net + '" data-bank="' + esc(bank) + '" data-twins="' + twins.length + '">Mark as paid</button>') +
        '<button class="aw-btn" type="button" data-retry="' + esc(w.id) + '" style="background:#2b5fd0">⚡ Retry instant payout</button>' +
        '<button class="aw-btn ghost" type="button" data-cancel="' + esc(w.id) + '">Cancel request</button>' +
        '</div>';
    }).join('') + heldNote;
    box.querySelectorAll('[data-retry]').forEach(function (b) {
      b.onclick = async function () {
        if (!confirm('Send this withdrawal now through Flutterwave? Only do this after you have reviewed it (and topped up Flutterwave if the balance was low).')) return;
        b.disabled = true; b.textContent = 'Sending…';
        var r = await db.rpc('dee_admin_payout_retry', { p_id: b.dataset.retry });
        if (r.error) { b.disabled = false; b.textContent = '⚡ Retry instant payout'; alert(r.error.message); return; }
        b.textContent = (r.data && r.data.message) || 'Sending now…';
        setTimeout(loadWithdrawals, 6000);
      };
    });
    box.querySelectorAll('[data-approve]').forEach(function (b) {
      b.onclick = function () { if (Number(b.dataset.twins) && !confirm('This bank account matches another waiting request from what looks like the same person. Have you checked it? Continue only if it is genuinely a different person.')) return; openSheet(b.dataset.approve, Number(b.dataset.net), b.dataset.bank, rows); };
    });
    box.querySelectorAll('[data-cancel]').forEach(function (b) {
      b.onclick = async function () {
        if (!confirm('Cancel this withdrawal? The money goes back to the artist balance and the artist is emailed.')) return;
        b.disabled = true;
        var r = await db.rpc('dee_admin_cancel_withdrawal', { p_id: b.dataset.cancel, p_note: 'Cancelled by DEE RECORDS' });
        if (r.error) { b.disabled = false; alert(r.error.message); return; }
        loadWithdrawals(); loadBalance();
      };
    });
  }

  var pending = null;
  function openSheet(id, net, bank, rows) {
    pending = { id: id, bank: bank, row: rows.find(function (x) { return x.id === id; }) };
    $('awSheetText').textContent = 'Send ' + naira(net) + ' to ' + bank + ' first (Moniepoint or Flutterwave dashboard). Only confirm after the money has gone out. The artist is emailed.';

    $('awSheetPin').value = '';
    if ($('awSheetRef')) $('awSheetRef').value = '';
    say($('awSheetMsg'), '');
    $('awSheet').hidden = false;
    setTimeout(function () { $('awSheetPin').focus(); }, 50);
  }

  async function approve() {
    var msg = $('awSheetMsg');
    var pin = $('awSheetPin').value.trim();
    if (!fourDigits(pin)) return say(msg, 'Enter your 4-digit PIN.', 'err');
    if (!pending || !pending.row) return say(msg, 'This request is no longer available. Refresh the page.', 'err');
    // The real reference from the bank's transfer receipt, so the artist can trace the money.
    var refBox = $('awSheetRef');
    var note = refBox ? refBox.value.trim() : '';
    if (!refBox) {
      note = (prompt('Paste the bank transfer reference or session ID. Only continue after the money has gone out.', '') || '').trim();
    }
    if (note.length < 6 || /^manual\b/i.test(note)) {
      if (refBox) refBox.focus();
      return say(msg, 'Paste the transfer reference or session ID from your bank receipt first.', 'err');
    }

    $('awSheetSend').disabled = true;
    say(msg, 'Recording…');
    var r = await db.functions.invoke('dee-payout', {
      body: { action: 'manual_paid', withdrawal_id: pending.id, pin: pin, note: note },
    });
    $('awSheetSend').disabled = false;
    var d = r.data || {};
    if (r.error && !d.error && r.error.context && typeof r.error.context.json === 'function') {
      // Non-2xx responses hide the real reason (wrong PIN, missing step) in the body; show it.
      d = await r.error.context.json().catch(function () { return {}; });
    }
    if (r.error || !d.ok) return say(msg, d.error || (r.error && r.error.message) || 'Could not record it.', 'err');
    if (d.warning) return say(msg, d.warning, 'err');
    say(msg, 'Recorded. The artist will get an email and a notice.', 'ok');
    setTimeout(function () { $('awSheet').hidden = true; loadWithdrawals(); loadBalance(); }, 900);
  }

  function wire() {
    $('awPinChange').onclick = function () { $('awPinForm').hidden = false; $('awPinCurrent').hidden = false; $('awPinChange').hidden = true; };
    $('awPinSave').onclick = savePin;
    $('awEmail').addEventListener('change', showArtist);
    $('awEmail').addEventListener('blur', showArtist);
    $('awCreditBtn').onclick = credit;
    $('awRefresh').onclick = function () { loadWithdrawals(); loadBalance(); };
    $('awSheetCancel').onclick = function () { $('awSheet').hidden = true; };
    $('awSheetSend').onclick = approve;
    $('awSheetPin').addEventListener('keydown', function (e) { if (e.key === 'Enter') approve(); });
  }

  async function init() {
    wire();
    if (!(await requireAdmin())) return;
    $('awLive').textContent = 'Live';
    await Promise.all([loadBalance(), loadPin(), loadWithdrawals()]);
  }
  init();
})();
