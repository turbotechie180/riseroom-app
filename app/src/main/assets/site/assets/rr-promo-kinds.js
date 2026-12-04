/* Riseroom: the "Where should it be shared?" tiles, shared by the Promote tab and the public promote page. */
(function () {
  'use strict';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var S = 'fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"';
  var KIND = {
    whatsapp_status: { c: '#3ddc84', hint: 'Up for at least 12 hours', ic: '<circle cx="12" cy="12" r="8.5" stroke-dasharray="3.4 2.4"/><circle cx="12" cy="12" r="3.8"/>' },
    x_post: { c: '#dfe7f3', hint: 'A post with your song link', ic: '<path d="M4.5 19.5h4l10-10-4-4-10 10z"/><path d="M13 7l4 4"/>' },
    instagram_story: { c: '#ff7aa2', hint: 'Story with a link, 24 hours', ic: '<circle cx="12" cy="12" r="8.5"/><path d="M12 8v8M8 12h8"/>' },
    facebook_post: { c: '#5b9bff', hint: 'A public post with your link', ic: '<path d="M7.5 10.5v9h-3v-9z"/><path d="M7.5 10.5l3.8-6.5c1.5 0 2.4 1 2.1 2.5l-.7 3.5h5.1a1.9 1.9 0 0 1 1.9 2.2l-1.1 5.8a1.9 1.9 0 0 1-1.9 1.5H7.5"/>' },
    telegram_share: { c: '#4cc3ff', hint: 'Groups or channels, 50+ members', ic: '<path d="M20.5 4.5l-17 6.6 6 2.2 2.2 6.2 3.1-4.1 4.2 3.1z"/><path d="M9.5 13.3l7.5-5.6"/>' },
    tiktok_video: { c: '#ff5c8a', hint: 'A video using your song', ic: '<path d="M9.5 17.5V6.2l9-2v11"/><circle cx="7" cy="17.5" r="2.5"/><circle cx="16" cy="15.2" r="2.5"/>' }
  };
  var TICK = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M5 12.5l4.2 4L19 7" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  function naira(k) { return '₦' + Math.round(Number(k || 0) / 100).toLocaleString('en-NG'); }
  window.RRPromoKinds = {
    hint: function (kind) { return (KIND[kind] || {}).hint || 'Shared with your song link'; },
    tiles: function (prices, name) {
      return (prices || []).map(function (p, i) {
        var k = KIND[p.kind] || { c: '#9cc8ff', ic: '<path d="M5 12h14M12 5l7 7-7 7"/>' };
        return '<label class="opt" style="--k:' + k.c + '"><input type="radio" name="' + esc(name) + '" value="' + esc(p.kind) + '"' + (i === 0 ? ' checked' : '') + '>' +
          '<span class="ok">' + TICK + '</span>' +
          '<i class="ic" aria-hidden="true"><svg viewBox="0 0 24 24" ' + S + '>' + k.ic + '</svg></i>' +
          '<b>' + esc(p.label) + '</b><span class="pr">' + naira(p.price_kobo) + ' <em>per share</em></span>' +
          '<small>' + esc(window.RRPromoKinds.hint(p.kind)) + '</small></label>';
      }).join('');
    }
  };
})();
