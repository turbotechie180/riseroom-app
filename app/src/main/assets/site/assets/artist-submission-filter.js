/* My submissions filter: All / In review / Pending payment.
   Frontend only. Works with the list drawn by artist-portal.js (#submissionList). */
(function () {
  'use strict';

  var GROUPS = {
    all: null,
    review: ['submitted', 'under_review', 'processing', 'awaiting_information', 'changes_requested', 'pending'],
    awaiting_payment: ['awaiting_payment', 'payment_pending']
  };
  var current = 'all';

  function statusOf(el) {
    return String(el.dataset.status || '').toLowerCase();
  }

  // Each top-level item is either one submission or an album group that holds tracks.
  function matches(item, filter) {
    var allowed = GROUPS[filter];
    if (!allowed) return true;
    var rows = item.matches('[data-status]') ? [item] : Array.prototype.slice.call(item.querySelectorAll('[data-status]'));
    return rows.some(function (r) { return allowed.indexOf(statusOf(r)) !== -1; });
  }

  function apply() {
    var list = document.getElementById('submissionList');
    if (!list) return;
    var items = Array.prototype.slice.call(list.children).filter(function (c) {
      return c.id !== 'artistFilterEmpty';
    });
    var shown = 0;
    items.forEach(function (item) {
      var ok = matches(item, current);
      item.hidden = !ok;
      if (ok) shown++;
    });
    var empty = document.getElementById('artistFilterEmpty');
    if (!items.length) { if (empty) empty.remove(); return; }
    if (!shown) {
      if (!empty) {
        empty = document.createElement('p');
        empty.id = 'artistFilterEmpty';
        empty.className = 'p-muted';
        empty.style.cssText = 'margin:12px 0';
        list.appendChild(empty);
      }
      empty.textContent = current === 'awaiting_payment'
        ? 'No submissions are waiting for payment.'
        : 'No submissions in this group right now.';
    } else if (empty) {
      empty.remove();
    }
  }

  function setFilter(name) {
    current = GROUPS.hasOwnProperty(name) ? name : 'all';
    document.querySelectorAll('.ap-filter').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.filter === current));
    });
    apply();
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.ap-filter[data-filter]');
    if (!b) return;
    e.preventDefault();
    setFilter(b.dataset.filter);
  });

  // Re-apply the chosen filter whenever the portal redraws the list.
  var started = false;
  function watch() {
    if (started) return;
    var list = document.getElementById('submissionList');
    if (!list) return;
    started = true;
    new MutationObserver(function () { apply(); }).observe(list, { childList: true });
  }
  document.addEventListener('DOMContentLoaded', watch);
  setInterval(watch, 1000);
})();
