// Add your Supabase Project URL and anon/public key here after creating a project.
// These are public client settings. NEVER put a service_role key in this file.
window.DEE_SUPABASE_URL = "https://bgjnunzkasuptzdsorbv.supabase.co";
window.DEE_SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJnam51bnprYXN1cHR6ZHNvcmJ2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTMzOTU4MjcsImV4cCI6MjEwODk3MTgyN30.VzHqRQ1V8QzuyLm9_AbpVu6K_FIDQv19hBOQo6KbP4Q";
window.DEE_ADMIN_EMAIL = "deerecords001@gmail.com";


/* DEE RECORDS authentication persistence policy.
   Admin and artist pages keep the sign-in in localStorage, so the CEO does not have to sign in
   again when opening another admin page or tab. Sign out clears it. The admin idle-timeout
   script still signs out after inactivity.
*/
window.DEE_SESSION_ONLY_AUTH = false;
(function(){
  if (!window.supabase || window.supabase.__deeSessionOnlyPatched) return;
  const originalCreateClient = window.supabase.createClient.bind(window.supabase);
  window.supabase.createClient = function(url, key, options){
    const supplied = options || {};
    const suppliedAuth = supplied.auth || {};
    const auth = Object.assign({}, suppliedAuth, {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: suppliedAuth.detectSessionInUrl !== false,
      storage: window.localStorage,
      storageKey: 'dee-records-auth-session'
    });
    return originalCreateClient(url, key, Object.assign({}, supplied, {auth}));
  };
  window.supabase.__deeSessionOnlyPatched = true;
})();

// Sign-in alert emails (admin and artist). Set to true when the email plan allows it.
window.DEE_LOGIN_ALERTS_ON=false;

/* DEE RECORDS media switch: public files from copied buckets load from Cloudflare R2.
   If an R2 file is missing or fails, the original Supabase URL is used instead.
   Set window.DEE_USE_R2 = false before this script to turn it off. */
(function(){
  if (window.DEE_USE_R2 === false) return;
  var R2 = 'https://pub-ccfbe5d5b61e425d8815709d3d588637.r2.dev/';
  var SB = (window.DEE_SUPABASE_URL || '') + '/storage/v1/object/public/';
  var BUCKETS = ['site-assets','release-artwork','dee-brand-assets','artist-profiles','newsletter-assets','dee-public-releases','dee-spotlight-audio','dee-message-media','dee-post-images','dee-artist-avatars'];
  var TAGS = { IMG:1, AUDIO:1, VIDEO:1, SOURCE:1 };
  function toR2(u){
    if (typeof u !== 'string' || u.indexOf(SB) !== 0) return null;
    var rest = u.slice(SB.length).split('?')[0];
    if (BUCKETS.indexOf(rest.split('/')[0]) < 0) return null;
    return R2 + rest;
  }
  function fix(el){
    if (!el || !el.tagName || !TAGS[el.tagName]) return;
    if (el.hasAttribute('data-dee-fallback')) return;
    var s = el.getAttribute('src');
    var r = toR2(s);
    if (r) { el.setAttribute('data-dee-orig', s); el.setAttribute('src', r); }
  }
  function fixTree(node){
    if (!node || node.nodeType !== 1) return;
    fix(node);
    if (node.querySelectorAll) node.querySelectorAll('img,audio,video,source').forEach(fix);
  }
  document.addEventListener('error', function(e){
    var el = e.target;
    if (!el || !el.getAttribute || !el.hasAttribute('data-dee-orig') || el.hasAttribute('data-dee-fallback')) return;
    el.setAttribute('data-dee-fallback', '1');
    el.setAttribute('src', el.getAttribute('data-dee-orig'));
    var media = el.tagName === 'SOURCE' ? el.parentNode : el;
    if (media && (media.tagName === 'AUDIO' || media.tagName === 'VIDEO') && media.load) { try { media.load(); } catch (_) {} }
  }, true);
  var mo = new MutationObserver(function(list){
    list.forEach(function(m){
      if (m.type === 'attributes') fix(m.target);
      else m.addedNodes.forEach(fixTree);
    });
  });
  function start(){
    fixTree(document.documentElement);
    mo.observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['src'] });
  }
  if (document.documentElement) start(); else document.addEventListener('DOMContentLoaded', start);
})();
