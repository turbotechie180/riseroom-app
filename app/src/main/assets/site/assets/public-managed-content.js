(()=>{'use strict';
const cfg=window.DEE_SUPABASE_URL&&window.DEE_SUPABASE_ANON_KEY&&window.supabase;
if(!cfg)return;
const db=window.supabase.createClient(window.DEE_SUPABASE_URL,window.DEE_SUPABASE_ANON_KEY);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const page=location.pathname.split('/').pop()||'index.html';
const audience=(page==='index.html'||page==='')?'home':page.includes('artist')?'artists':page.includes('service')?'services':page.includes('release')?'releases':'all';
const now=Date.now();
function inWindow(n){
 const start=n.starts_at?Date.parse(n.starts_at):NaN, end=n.ends_at?Date.parse(n.ends_at):NaN;
 return (!Number.isFinite(start)||start<=now)&&(!Number.isFinite(end)||end>=now);
}
function noticeHtml(n){return `<aside class="dee-public-notice" role="region" aria-label="Riseroom notice"><button type="button" class="dee-notice-close" aria-label="Dismiss notice">×</button><span class="dee-notice-kicker">RISEROOM NOTICE</span><h2>${esc(n.title)}</h2><p>${esc(n.message)}</p>${n.button_label&&n.destination_url?`<a href="${esc(n.destination_url)}">${esc(n.button_label)} ↗</a>`:''}</aside>`;}
async function notices(){
 try{
  const {data,error}=await db.from('dee_public_notices').select('id,notice_key,title,message,button_label,destination_url,audience,is_active,starts_at,ends_at,updated_at').eq('is_active',true).order('updated_at',{ascending:false});
  if(error){console.warn('[DEE notices] Could not load public notices:',error.message);return;}
  const eligible=(data||[]).filter(n=>(n.audience==='all'||n.audience===audience)&&inWindow(n));
  if(!eligible.length)return;
  // Show the newest eligible notice; never display paused or out-of-window notices.
  const n=eligible[0];
  if(sessionStorage.getItem('dee-notice-dismissed-'+n.id)==='1')return;
  if(!document.getElementById('deeNoticeFix')){const st=document.createElement('style');st.id='deeNoticeFix';st.textContent='#deeNoticeFix{}.dee-public-notice{position:fixed!important;z-index:999!important;left:auto!important;right:16px!important;bottom:16px!important;top:auto!important;margin:0!important;transform:none!important;box-sizing:border-box!important;width:min(400px,calc(100vw - 32px))!important;max-width:calc(100vw - 32px)!important;max-height:70vh!important;overflow:auto!important;padding:20px 20px 18px!important;border:1px solid rgba(216,180,90,.5)!important;border-radius:20px!important;background:linear-gradient(145deg,#122219,#0a100c)!important;color:#f4f1e8!important;box-shadow:0 18px 70px rgba(0,0,0,.6)!important;text-align:left!important}.dee-public-notice h2{font-size:21px!important;line-height:1.25!important;margin:8px 40px 8px 0!important;color:#fff!important;letter-spacing:0!important}.dee-public-notice p{font-size:14px!important;line-height:1.6!important;color:#c9d2ca!important;margin:0 0 12px!important}.dee-public-notice .dee-notice-kicker{display:block!important;font-size:10px!important;letter-spacing:.18em!important;color:#d8b45a!important;font-weight:800!important}.dee-public-notice>a{display:inline-flex!important;align-items:center!important;gap:6px!important;min-height:44px!important;padding:11px 18px!important;border-radius:999px!important;background:#d8b45a!important;color:#171207!important;-webkit-text-fill-color:#171207!important;text-decoration:none!important;font-weight:800!important;font-size:14px!important;opacity:1!important}.dee-public-notice .dee-notice-close{position:absolute!important;top:12px!important;right:12px!important;width:36px!important;height:36px!important;border-radius:50%!important;border:0!important;background:#d8b45a!important;color:#171207!important;font-size:20px!important;line-height:1!important;cursor:pointer!important;display:grid!important;place-items:center!important;padding:0!important}@media(max-width:650px){.dee-public-notice{right:12px!important;bottom:12px!important;width:calc(100vw - 24px)!important;max-width:calc(100vw - 24px)!important}}';document.head.appendChild(st);}
  const host=document.createElement('div');host.innerHTML=noticeHtml(n);const el=host.firstElementChild;
  document.body.appendChild(el);
  el.querySelector('.dee-notice-close').addEventListener('click',()=>{el.remove();try{sessionStorage.setItem('dee-notice-dismissed-'+n.id,'1');}catch(_){}});
 }catch(e){console.warn('[DEE notices] Display failed:',e);}
}
async function releases(){
 const host=document.querySelector('#dynamicReleases,[data-dee-release-list]');if(!host)return;
 const {data,error}=await db.from('dee_public_releases').select('*').eq('is_published',true).order('sort_order').order('created_at',{ascending:false});
 if(error)return;
 host.innerHTML=(data||[]).map(r=>`<article class="dee-release-card"><img src="${esc(r.artwork_url||'assets/riseroom-logo.png')}" alt="${esc(r.title)} cover artwork"><div><span>${esc(r.release_type)} · ${esc(r.release_year||'')}</span><h2>${esc(r.title)} — ${esc(r.artist)}</h2><p>${esc(r.description||r.genre||'Official DEE RECORDS release')}</p><div class="dee-release-actions">${r.streaming_url?`<a href="${esc(r.streaming_url)}" target="_blank" rel="noopener">Listen now ↗</a>`:''}${r.audio_url?`<audio controls preload="none" src="${esc(r.audio_url)}"></audio>`:''}</div></div></article>`).join('')||'<p class="muted">New releases will appear here when published by DEE RECORDS.</p>';
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>{notices();releases();},{once:true});else{notices();releases();}
})();