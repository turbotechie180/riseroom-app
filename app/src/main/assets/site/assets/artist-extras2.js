/* Artist Portal extras 2: first-30-days guide, song readiness check, report-a-problem button. Frontend only. */
(()=>{'use strict';
const $=id=>document.getElementById(id);
const mk=(t,c,x)=>{const n=document.createElement(t);if(c)n.className=c;if(x!==undefined)n.textContent=x;return n;};
const ctx=()=>window.DeePortalCtx||{};
/* ---- first 30 days ---- */
function guide(){
  const host=$('apExtras');if(!host||$('axGuide'))return false;const a=ctx().account;if(!a)return false;
  const age=Math.max(0,Math.floor((Date.now()-new Date(a.created_at||Date.now()))/864e5));
  if(age>45)return true;
  const plan=[[0,'Day 1','Finish your profile and add your photo, bio and links.','profile'],[1,'Day 2','Check your email is confirmed and turn on two-step login.','security'],[3,'Day 3','Submit your first song and cover art for review.','submit'],[7,'Day 7','Pitch a released song to playlists.','playlist-promo'],[14,'Day 14','Invite one artist friend with your referral code.','more'],[30,'Day 30','Review your results and plan your next release.','releases']];
  const c=mk('section','ax-card');c.id='axGuide';c.append(mk('div','ax-eyebrow','First 30 days'),mk('h3','','Your launch plan, day by day'),mk('p','ax-sub','You are on day '+(age+1)+'. Steps unlock as you go.'));
  const ul=mk('ul','ax-steps');plan.forEach(([d,t,x,tab])=>{const open=age>=d,li=mk('li',open?'':'done');li.style.opacity=open?'1':'.5';li.append(mk('span','ck',open?'●':'🔒'),(()=>{const s=mk('span','t');s.append(mk('b','',t+' · '),document.createTextNode(x));return s;})());if(open&&tab!=='more'){const b=mk('button','','Open');b.type='button';b.onclick=()=>ctx().go&&ctx().go(tab);li.append(b);}ul.append(li);});
  c.append(ul);const g=host.querySelector('.ax-grid');g?g.after(c):host.prepend(c);return true;}
/* ---- song readiness check ---- */
function readiness(){
  const au=$('audioFile'),ar=$('artFile');if(!au||!ar||$('axReady'))return;
  const box=mk('div','ax-card');box.id='axReady';box.style.cssText='margin:12px 0;padding:14px 16px';box.append(mk('div','ax-eyebrow','Readiness check'),mk('p','ax-sub','Choose your files to see quick tips before you pay. These are guidance only.'));
  const list=mk('ul','ax-steps');box.append(list);(ar.closest('.p-field')||ar).after(box);
  const row=(ok,t)=>{const li=mk('li',ok?'done':'');li.append(mk('span','ck',ok?'✓':'!'),mk('span','t',t));list.append(li);};
  const run=async()=>{list.replaceChildren();const f=au.files&&au.files[0],i=ar.files&&ar.files[0];
   if(f){const ext=(f.name.split('.').pop()||'').toLowerCase(),mb=f.size/1048576;row(['mp3','wav','m4a'].includes(ext),'Audio format: '+ext.toUpperCase()+(['mp3','wav','m4a'].includes(ext)?'':' (use MP3, WAV or M4A)'));row(mb<=30,'Audio size: '+mb.toFixed(1)+' MB'+(mb<=30?'':' (limit is 50 MB)'));row(mb>=1.5,mb>=1.5?'File looks like a full-length track':'Very small file, check it is the full song');}
   if(i){const ext=(i.name.split('.').pop()||'').toLowerCase(),mb=i.size/1048576;row(true,'Artwork: '+(ext?ext.toUpperCase():'picture')+(['jpg','jpeg','png','webp'].includes(ext)?'':' (we\u2019ll convert it to JPG for you)'));row(true,'Artwork size: '+mb.toFixed(1)+' MB'+(mb<=8?'':' (we\u2019ll shrink it for you)'));
    try{const u=URL.createObjectURL(i),im=new Image();await new Promise((r,j)=>{im.onload=r;im.onerror=j;im.src=u;});row(im.width===im.height,'Shape: '+im.width+'×'+im.height+(im.width===im.height?' (square)':' (square artwork works best)'));row(im.width>=1400,im.width>=1400?'Resolution is good for streaming':'Higher resolution (1400px or more) is recommended');URL.revokeObjectURL(u);}catch(_){}}
   if(!f&&!i)list.append(mk('li','','Waiting for your files…'));};
  au.addEventListener('change',run);ar.addEventListener('change',run);}
/* ---- report a problem ---- */
function report(){
  if($('axReport'))return;const b=mk('button','ax-btn','Report a problem');b.id='axReport';b.type='button';
  b.style.cssText='position:fixed;right:12px;bottom:calc(var(--dockh,78px) + 12px);z-index:90;padding:8px 12px;font-size:12px;opacity:.9';
  b.onclick=()=>ctx().go&&ctx().go('support');document.body.append(b);
  const sync=()=>{b.hidden=document.body.dataset.artistTab==='support'||!ctx().user;};setInterval(sync,800);sync();}
let tries=0;const t=setInterval(()=>{tries++;if(ctx().user&&ctx().account){readiness();if(guide())clearInterval(t);}if(tries>120)clearInterval(t);},700);
})();

/* 17.117 — time-of-day greeting + Approved stamp */
(()=>{try{
 const g=()=>{const h=new Date().getHours();return h<12?'Good morning':h<17?'Good afternoon':'Good evening';};
 const fix=()=>{document.querySelectorAll('h1,h2,.ap-welcome,#welcomeText').forEach(el=>{if(el.children.length===0&&/^Welcome back, /.test(el.textContent)&&!el.dataset.fxg){el.dataset.fxg='1';el.textContent=el.textContent.replace(/^Welcome back/,g());}});
  document.querySelectorAll('.ax-badge,.ax-journey .done:last-child').forEach(()=>{});};
 fix();new MutationObserver(fix).observe(document.body,{childList:true,subtree:true,characterData:true});
}catch(_){}})();

/* 17.117 — genre dropdowns (same ids/values; existing saved genre is kept as an option) */
(()=>{try{
 const G=['Afrobeats','Afropop','Amapiano','Afro-fusion','Highlife','Gospel','Hip-hop / Rap','R&B / Soul','Pop','Dancehall','Reggae','Alternative','Electronic / Dance','Jazz','Classical','Other / Not listed'];
 const conv=id=>{const i=document.getElementById(id);if(!i||i.tagName!=='INPUT')return;
  const s=document.createElement('select');s.id=id;s.className=i.className;s.required=i.required;if(i.name)s.name=i.name;
  s.innerHTML='<option value="">Select a genre</option>'+G.map(g=>'<option>'+g.replace(/&/g,'&amp;')+'</option>').join('');
  const desc=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value');
  Object.defineProperty(s,'value',{get(){return desc.get.call(this)},set(v){v=String(v==null?'':v);if(v&&![...this.options].some(o=>o.value===v)){const o=document.createElement('option');o.textContent=v;this.insertBefore(o,this.options[1]||null);}desc.set.call(this,v);},configurable:true});
  if(i.value)s.value=i.value;i.replaceWith(s);};
 ['releaseGenre','profileGenre','artistGenre','promoGenre'].forEach(conv);
}catch(_){}})();

/* 17.124 — mirror admin restrictions in the portal UI (real enforcement is server-side, backend phase) */
(()=>{try{const c=()=>window.DeePortalCtx||{};const LAB={no_submit:'submitting new music',no_pay:'payments and services',no_pitch:'playlist pitches',no_support:'sending support messages',read_only:'making changes'};
 const lock=ids=>ids.forEach(id=>{const e=document.getElementById(id);if(e&&!e.dataset.rl){e.dataset.rl='1';e.disabled=true;e.title='Restricted by Riseroom';}});
 const run=()=>{const a=c().account;if(!a||!a.restrictions||typeof a.restrictions!=='object')return;const r=a.restrictions,on=Object.keys(LAB).filter(k=>r[k]);if(!on.length)return;
  if(!document.getElementById('axRestrict')){const d=document.createElement('div');d.id='axRestrict';d.className='ax-card';d.style.cssText='margin:10px 14px;padding:12px 14px;border:1px solid rgba(217,182,93,.45);border-radius:14px;background:rgba(217,182,93,.08);font-size:14px';
   d.innerHTML='<b>Some features are paused on your account</b><br>'+on.map(k=>LAB[k]).join(', ')+'. '+(a.admin_notice?String(a.admin_notice).replace(/[<>&]/g,''):'Please contact Riseroom support if you have questions.');const m=document.querySelector('#dashboard')||document.body;m.prepend(d);}
  if(r.no_submit||r.read_only)lock(['submitRelease']);if(r.no_pay||r.read_only||r.payment_hold)lock(['submitRelease','artistPaidPitchPay']);if(r.no_pitch||r.read_only)lock(['submitPromoPitch','artistPaidPitchPay']);};
 setInterval(run,1500);}catch(_){}})();

/* quick action cards that jump to a section inside the target tab (e.g. FAQ) */
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-scroll]');if(!b)return;const id=b.dataset.scroll;setTimeout(()=>{const t=document.getElementById(id);if(t){t.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});const d=t.querySelector('details');if(d)d.open=true;}},180);});
