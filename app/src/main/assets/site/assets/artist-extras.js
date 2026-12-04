/* DEE RECORDS · Artist Portal extras (additive layer; reads through DeePortalCtx, never touches payment code). */
(()=>{
'use strict';
const $=id=>document.getElementById(id);
const mk=(t,c,x)=>{const n=document.createElement(t);if(c)n.className=c;if(x!==undefined)n.textContent=x;return n;};
const reduce=()=>{try{return matchMedia('(prefers-reduced-motion: reduce)').matches}catch(_){return false}};
const ctx=()=>window.DeePortalCtx||{};
const go=t=>ctx().go&&ctx().go(t);
const safe=async p=>{try{return await p}catch(e){return {data:null,error:e}}};
const dateShort=d=>{const x=new Date(d);return isNaN(x)?null:x};
let data={subs:[],pitches:[],loaded:false},mounted=false;

/* ---------- skeleton helper ---------- */
function skel(host,n=2){host.replaceChildren();for(let i=0;i<n;i++){const w=mk('div');w.append(mk('div','ax-skel l1'),mk('div','ax-skel l2'),mk('div','ax-skel l3'));w.style.marginBottom='12px';host.append(w);}}

/* ---------- data ---------- */
async function load(){
  const {db,user}=ctx();if(!db||!user)return;
  const [a,b]=await Promise.all([
    safe(db.from('dee_artist_portal_submissions').select('id,song_title,artist_name,status,release_date,created_at,updated_at,artwork_path,artwork_bucket').eq('auth_user_id',user.id).order('created_at',{ascending:false})),
    safe(db.from('dee_artist_promo_pitch_submissions').select('id,song_title,status,created_at,target_playlist').eq('auth_user_id',user.id).order('created_at',{ascending:false}))
  ]);
  data.subs=a.data||[];data.pitches=b.data||[];data.loaded=true;
  try{const f=await db.auth.mfa.listFactors();window.__deeMfaOn=!!(f.data&&((f.data.totp||[]).some(x=>x.status==='verified')));}catch(_){}
}

/* ---------- Home modules ---------- */
const STEPS=['Received','In review','Approved'];
function stepIndex(r){const s=String(r.status||'submitted').toLowerCase();
  if(s==='published'||s==='approved')return {i:2,bad:false};
  if(s==='rejected')return {i:2,bad:true};
  if(s==='under_review'||s==='changes_requested')return {i:1,bad:false};
  return {i:0,bad:false};}
function journeyCard(){
  const c=mk('section','ax-card');c.append(mk('div','ax-eyebrow','Release journey'),mk('h3','','Where your music is right now'),mk('p','ax-sub','Follow each submission from upload to approval.'));
  const box=mk('div','ax-journey');c.append(box);
  if(!data.subs.length){box.append(mk('div','ax-empty','No submissions yet. Upload your first song to start the journey.'));const b=mk('button','ax-btn primary','Submit new music');b.onclick=()=>go('submit');box.append(b);return c;}
  data.subs.slice(0,3).forEach(r=>{const row=mk('div','ax-j-row'),top=mk('div','ax-j-top');
    top.append(mk('strong','',r.song_title||'Untitled'),mk('span','',({published:'approved',rejected:'not selected',under_review:'in review',changes_requested:'changes requested',submitted:'received'})[String(r.status||'submitted').toLowerCase()]||String(r.status||'submitted').replaceAll('_',' ')));
    const ol=mk('ol','ax-track'),st=stepIndex(r);
    STEPS.forEach((t,i)=>{const li=mk('li',i<st.i?'done':i===st.i?(st.bad?'bad now':'now'):'',i===2&&st.bad?'Not selected':t);ol.append(li);});
    if(String(r.status).toLowerCase()==='changes_requested')row.append(top,ol,mk('p','ax-sub','The team asked for changes. Check Updates for details.'));else row.append(top,ol);
    box.append(row);});
  return c;}
function profileDone(a){return ['display_name','bio','genre','instagram_url','country','phone'].filter(k=>a&&a[k]&&String(a[k]).trim()).length;}
function nextStepsCard(){
  const a=ctx().account||{},u=ctx().user||{};
  const items=[
    {t:'Confirm your email',done:!!(u.email_confirmed_at||u.confirmed_at),tab:'security'},
    {t:'Complete your artist profile',done:profileDone(a)>=6,tab:'profile'},
    {t:'Add your Instagram or Spotify link',done:!!(a.instagram_url||a.spotify_url),tab:'profile'},
    {t:'Submit your first song',done:data.subs.length>0,tab:'submit'},
    {t:'Pitch a song to playlists',done:data.pitches.length>0,tab:'playlist-promo'},
    {t:'Turn on two-step login',done:!!window.__deeMfaOn,tab:'security'}];
  const n=items.filter(i=>i.done).length,pct=Math.round(n/items.length*100);
  const c=mk('section','ax-card');c.append(mk('div','ax-eyebrow','Next steps'),mk('h3','',pct===100?'You are all set':'Get the most from Riseroom'));
  const bar=mk('div','ax-bar'),fill=mk('i');fill.style.width='0%';bar.append(fill);c.append(bar);requestAnimationFrame(()=>requestAnimationFrame(()=>fill.style.width=pct+'%'));
  const ul=mk('ul','ax-steps');
  items.forEach(i=>{const li=mk('li',i.done?'done':'');li.append(mk('span','ck',i.done?'✓':''),mk('span','t',i.t));if(!i.done){const b=mk('button','','Do it');b.type='button';b.onclick=()=>go(i.tab);li.append(b);}ul.append(li);});
  c.append(ul);const t=mk('button','ax-btn','Replay the quick tour');t.type='button';t.style.marginTop='12px';t.onclick=()=>tour(true);c.append(t);return c;}
function badgesCard(){
  const a=ctx().account||{},u=ctx().user||{};
  const list=[['🎤','First upload',data.subs.length>0],['⭐','Profile complete',profileDone(a)>=6],['✉️','Email verified',!!(u.email_confirmed_at||u.confirmed_at)],['📈','First pitch',data.pitches.length>0],['🔥','3 submissions',data.subs.length>=3],['✅','Approved',data.subs.some(r=>['approved','published'].includes(String(r.status)))],['🚀','Released',data.subs.some(r=>r.status==='published')],['🤝','Founding artist',!!(a.founding_artist||a.first30_claimed||a.promo_claimed)]];
  const c=mk('section','ax-card');c.append(mk('div','ax-eyebrow','Milestones'),mk('h3','',list.filter(x=>x[2]).length+' of '+list.length+' badges earned'),mk('p','ax-sub','Badges unlock automatically as you grow on Riseroom.'));
  const g=mk('div','ax-badges');list.forEach(([e,t,on])=>{const b=mk('div','ax-badge'+(on?' on':''));b.append(mk('b','',e),document.createTextNode(t));g.append(b);});c.append(g);return c;}
function calendarCard(){
  const ev=[];data.subs.forEach(r=>{if(r.release_date){const d=dateShort(r.release_date);if(d)ev.push({d,t:r.song_title||'Untitled',s:'Preferred release date'});}});
  data.pitches.forEach(r=>ev.push({d:new Date(r.created_at),t:r.song_title||'Playlist pitch',s:'Pitch '+String(r.status||'submitted').replaceAll('_',' ')+(r.target_playlist?' · '+r.target_playlist:'')}));
  ev.sort((a,b)=>b.d-a.d);
  const c=mk('section','ax-card');c.append(mk('div','ax-eyebrow','Promo calendar'),mk('h3','','Release and pitch dates'),mk('p','ax-sub','Your planned releases and pitch activity in one timeline.'));
  const box=mk('div','ax-cal');if(!ev.length)box.append(mk('div','ax-empty','Dates appear here once you add a release date or pitch a song.'));
  ev.slice(0,5).forEach(e=>{const r=mk('div','ax-cal-row'),d=mk('div','ax-date');d.append(mk('b','',String(e.d.getDate())),mk('small','',e.d.toLocaleString('en-NG',{month:'short'})));const t=mk('div');t.append(mk('p','',e.t),mk('span','',e.s));r.append(d,t);box.append(r);});
  c.append(box);return c;}
async function messagesCard(){
  const c=mk('section','ax-card');c.append(mk('div','ax-eyebrow','Messages'),mk('h3','','Latest from the label team'));const box=mk('div');skel(box,1);c.append(box);
  const {db,user}=ctx();const r=await safe(db.from('dee_artist_notifications').select('id,title,message,created_at,read_at').eq('auth_user_id',user.id).order('created_at',{ascending:false}).limit(3));
  box.replaceChildren();const rows=r.data||[];
  if(!rows.length)box.append(mk('div','ax-empty','No messages yet. Questions? Open Support to chat with the team.'));
  rows.forEach(n=>{const m=mk('div','ax-msg');m.append(mk('i','','DR'));const t=mk('div');t.append(mk('p','',n.title||'Update'),mk('small','',(n.message||'').slice(0,90)));m.append(t);box.append(m);});
  const row=mk('div');row.style.cssText='display:flex;gap:8px;flex-wrap:wrap;margin-top:12px';const a=mk('button','ax-btn primary','Message the team');a.onclick=()=>go('support');const b=mk('button','ax-btn','All updates');b.onclick=()=>go('notifications');row.append(a,b);c.append(row);return c;}
async function docsCard(){
  const c=mk('section','ax-card');c.append(mk('div','ax-eyebrow','Document vault'),mk('h3','','Contracts, invoices and release paperwork'));const box=mk('div');skel(box,1);c.append(box);
  const {db,user}=ctx();const r=await safe(db.from('dee_artist_documents').select('id,title,kind,created_at,file_path').eq('auth_user_id',user.id).order('created_at',{ascending:false}).limit(6));
  box.replaceChildren();const rows=(!r.error&&r.data)||[];
  if(!rows.length){box.append(mk('div','ax-empty','Documents the label shares with you will appear here, including agreements and receipts.'));}
  rows.forEach(d=>{const m=mk('div','ax-cal-row');const t=mk('div');t.append(mk('p','',d.title||'Document'),mk('span','',(d.kind||'File')+' · '+new Date(d.created_at).toLocaleDateString('en-NG')));m.append(t);box.append(m);});
  return c;}
/* share card */
function shareCard(){
  const c=mk('section','ax-card ax-share');c.append(mk('div','ax-eyebrow','Share card'),mk('h3','','Make an “Out now” graphic'),mk('p','ax-sub','Create a ready-to-post image of your approved song for Instagram, WhatsApp status or X.'));
  const songs=data.subs.filter(r=>['approved','published'].includes(String(r.status||'').toLowerCase())&&r.song_title);
  if(!songs.length){c.append(mk('div','ax-empty','Once one of your songs is approved, you can make an “Out now” graphic for it here.'));return c;}
  const sel=mk('select');songs.forEach((r,i)=>{const o=mk('option','',r.song_title);o.value=String(i);sel.append(o);});
  const style=mk('select');[['gold','Gold'],['night','Midnight'],['ember','Ember']].forEach(([v,t])=>{const o=mk('option','',t);o.value=v;style.append(o);});
  const cv=mk('canvas');cv.width=1080;cv.height=1350;
  const arts={};let token=0;
  async function artFor(r){
    if(arts[r.id]!==undefined)return arts[r.id];
    arts[r.id]=null;if(!r.artwork_path)return null;
    let url='';
    try{const {db}=ctx();const b=['dee-artist-portal','release-submissions'].includes(r.artwork_bucket)?r.artwork_bucket:'dee-artist-portal';
      const {data:d}=await db.storage.from(b).createSignedUrl(r.artwork_path,3600);url=d&&d.signedUrl||'';}catch(_){}
    if(!url){try{const {db}=ctx();const {data:ss}=await db.auth.getSession();const t=ss&&ss.session&&ss.session.access_token;
      const res=await fetch(window.DEE_SUPABASE_URL+'/functions/v1/song-preview?arts='+encodeURIComponent(r.id),{headers:{Authorization:'Bearer '+t,apikey:window.DEE_SUPABASE_ANON_KEY}});
      const out=await res.json().catch(()=>({}));url=(out.arts||{})[r.id]||'';}catch(_){}}
    if(!url)return null;
    const img=await new Promise(res=>{const im=new Image();im.crossOrigin='anonymous';im.onload=()=>res(im);im.onerror=()=>res(null);im.src=url;});
    arts[r.id]=img;return img;}
  function rr(g,x,y,w,h,rad){g.beginPath();g.moveTo(x+rad,y);g.arcTo(x+w,y,x+w,y+h,rad);g.arcTo(x+w,y+h,x,y+h,rad);g.arcTo(x,y+h,x,y,rad);g.arcTo(x,y,x+w,y,rad);g.closePath();}
  function vinyl(g,cx,cy,R,col){g.fillStyle='#0b0b0b';g.beginPath();g.arc(cx,cy,R,0,7);g.fill();g.strokeStyle='rgba(255,255,255,.07)';g.lineWidth=2;for(let r=R*.32;r<R*.96;r+=R*.07){g.beginPath();g.arc(cx,cy,r,0,7);g.stroke();}g.fillStyle=col;g.beginPath();g.arc(cx,cy,R*.22,0,7);g.fill();g.fillStyle='#120e06';g.beginPath();g.arc(cx,cy,R*.05,0,7);g.fill();}
  function wrap(g,t,x,y,mw,lh,max){const w=String(t).split(' ');const lines=[];let l='';for(const k of w){const test=l?l+' '+k:k;if(g.measureText(test).width>mw&&l){lines.push(l);l=k;}else l=test;}lines.push(l);const out=lines.slice(0,max||2);out.forEach((ln,i)=>g.fillText(ln,x,y+i*lh));return out.length;}
  const draw=async()=>{const my=++token;const r=songs[Number(sel.value)||0]||songs[0];const art=await artFor(r);if(my!==token)return;
    const g=cv.getContext('2d'),W=1080,H=1350,a=ctx().account||{};
    const pal={gold:['#1a1408','#070605','#d9b65d'],night:['#101a3a','#05070f','#9db8ff'],ember:['#3a1408','#0b0503','#ff8a1f']}[style.value];
    const bg=g.createLinearGradient(0,0,W,H);bg.addColorStop(0,pal[0]);bg.addColorStop(1,pal[1]);g.fillStyle=bg;g.fillRect(0,0,W,H);
    g.strokeStyle=pal[2];g.globalAlpha=.1;g.lineWidth=2;for(let rad=140;rad<1100;rad+=60){g.beginPath();g.arc(W*.85,H*.2,rad,0,7);g.stroke();}g.globalAlpha=1;
    g.textAlign='center';g.fillStyle=pal[2];g.font='800 46px system-ui,-apple-system,sans-serif';g.fillText('OUT NOW',W/2,150);
    const S=660,X=(W-S)/2,Y=200;
    g.save();g.shadowColor='rgba(0,0,0,.55)';g.shadowBlur=60;g.shadowOffsetY=24;rr(g,X,Y,S,S,36);g.fillStyle='#000';g.fill();g.restore();
    g.save();rr(g,X,Y,S,S,36);g.clip();
    if(art){const iw=art.naturalWidth,ih=art.naturalHeight,sc=Math.max(S/iw,S/ih);g.drawImage(art,X+(S-iw*sc)/2,Y+(S-ih*sc)/2,iw*sc,ih*sc);}
    else{const gg=g.createLinearGradient(X,Y,X+S,Y+S);gg.addColorStop(0,pal[0]);gg.addColorStop(1,'#000');g.fillStyle=gg;g.fillRect(X,Y,S,S);vinyl(g,W/2,Y+S/2,S*.4,pal[2]);}
    g.restore();
    g.fillStyle='#fff';g.font='700 84px Georgia,serif';const n=wrap(g,r.song_title||'Your song',W/2,Y+S+120,900,92,2);
    g.fillStyle='#d6d6d6';g.font='500 46px system-ui,-apple-system,sans-serif';g.fillText(r.artist_name||a.display_name||'Artist',W/2,Y+S+120+n*92+20);
    g.fillStyle=pal[2];g.font='600 34px system-ui,-apple-system,sans-serif';g.fillText('riseroom.com.ng',W/2,H-60);};
  sel.onchange=draw;style.onchange=draw;draw();
  const dl=mk('button','ax-btn primary','Download PNG');dl.onclick=()=>{try{cv.toBlob(b=>{if(!b){alert('Could not save the image. Try again.');return;}const u=URL.createObjectURL(b),a=document.createElement('a');const t=(songs[Number(sel.value)||0]||{}).song_title||'song';a.href=u;a.download=('out-now-'+t).toLowerCase().replace(/[^a-z0-9]+/g,'-').slice(0,60)+'.png';a.click();setTimeout(()=>URL.revokeObjectURL(u),2000);},'image/png');}catch(_){alert('Could not save the image. Try again.');}};
  c.append(sel,style,cv,dl);return c;}

async function mountHome(){
  const home=$('tab-home');if(!home)return;let host=$('apExtras');
  if(!host){host=mk('div','ax');host.id='apExtras';home.append(host);}
  if(!host.children.length)skel(host,2);
  await load();host.replaceChildren();
  const g1=mk('div','ax-grid');g1.append(journeyCard(),nextStepsCard());
  const g2=mk('div','ax-grid');g2.append(badgesCard(),calendarCard());
  const g3=mk('div','ax-grid');g3.append(shareCard());
  host.append(g1,g2,g3);
  const g4=mk('div','ax-grid');host.append(g4);
  g4.append(await messagesCard(),await docsCard());
  pitchResults();
}
/* ---------- Playlist pitch results ---------- */
function pitchResults(){
  const tab=$('tab-playlist-promo'),hist=$('promoPitchHistory');if(!tab||!hist)return;
  let c=$('axPitchStats');if(!c){c=mk('section','ax-card');c.id='axPitchStats';hist.parentNode.insertBefore(c,hist);}
  c.replaceChildren(mk('div','ax-eyebrow','Pitch results'),mk('h3','','How your pitches are doing'));
  const by=s=>data.pitches.filter(r=>s.includes(String(r.status))).length,g=mk('div','ax-stats');
  [['Sent',data.pitches.length],['In review',by(['submitted','under_review','awaiting_information'])],['Accepted',by(['accepted'])],['Completed',by(['completed'])],['Not selected',by(['rejected'])]].forEach(([l,n])=>{const s=mk('div','ax-stat');s.append(mk('b','',String(n).padStart(2,'0')),mk('span','',l));g.append(s);});
  c.append(g);}
/* ---------- Profile preview ---------- */
function profilePreview(){
  const tab=$('tab-profile');if(!tab||$('axProfPrev'))return;
  const c=mk('section','ax-card');c.id='axProfPrev';c.style.marginBottom='16px';c.append(mk('div','ax-eyebrow','Profile preview'),mk('h3','','How your profile looks to the team'));
  const p=mk('div','ax-prev'),av=mk('div','av','D'),t=mk('div'),h=mk('h4','','Artist'),g=mk('p'),b=mk('p'),ch=mk('div','ax-chips');t.append(h,g,b,ch);p.append(av,t);c.append(p);
  const head=tab.querySelector('.ap-page-head');head?head.after(c):tab.prepend(c);
  const upd=()=>{const v=id=>($(id)&&$(id).value||'').trim();const name=v('profileName')||'Artist';h.textContent=name;av.textContent=name.split(/\s+/).map(x=>x[0]).join('').slice(0,2).toUpperCase()||'D';g.textContent=[v('profileGenre'),v('profileCountry')].filter(Boolean).join(' · ')||'Add your genre and country';b.textContent=v('profileBio').slice(0,140)||'Add a short biography so the team can pitch you well.';ch.replaceChildren();[['profileInstagram','Instagram'],['profileSpotify','Spotify'],['profileApple','Apple Music'],['profileAudiomack','Audiomack']].forEach(([id,l])=>{if(v(id))ch.append(mk('span','',l));});};
  ['profileName','profileGenre','profileCountry','profileBio','profileInstagram','profileSpotify','profileApple','profileAudiomack'].forEach(id=>{const e=$(id);if(e)e.addEventListener('input',upd);});
  new MutationObserver(upd).observe($('profileForm')||tab,{subtree:true,attributes:true,attributeFilter:['value']});setInterval(upd,1500);upd();}
/* ---------- Referral sharing + notification filter + payments summary ---------- */
function referralShare(){
  const code=$('artistOwnReferralCode');if(!code||$('axRefShare'))return;
  const row=mk('div');row.id='axRefShare';row.style.cssText='display:flex;gap:8px;flex-wrap:wrap;margin-top:10px';
  const wa=mk('a','ax-btn','Share on WhatsApp');wa.target='_blank';wa.rel='noopener';
  const cp=mk('button','ax-btn','Copy invite message');cp.type='button';
  const msg=()=>{const c=(code.textContent||'').trim();return 'Join me on Riseroom. Use my referral code '+c+' when you sign up: https://riseroom.com.ng/artist-portal.html?'+(c&&!/[^A-Za-z0-9]/.test(c)?'ref='+encodeURIComponent(c):'join=1');};
  wa.href='#';wa.onclick=e=>{e.preventDefault();window.open('https://wa.me/?text='+encodeURIComponent(msg()),'_blank','noopener');};
  cp.onclick=async()=>{try{await navigator.clipboard.writeText(msg());cp.textContent='Copied ✓';setTimeout(()=>cp.textContent='Copy invite message',1800);}catch(_){}};
  row.append(wa,cp);code.closest('.artist-referral-code-row')?.after(row);}
function notifFilter(){
  const box=$('notificationList');if(!box||$('axNotifBar'))return;
  const bar=mk('div');bar.id='axNotifBar';bar.style.cssText='display:flex;gap:8px;margin:0 0 12px';
  const mode={v:'all'};[['all','All'],['unread','Unread']].forEach(([v,l])=>{const b=mk('button','ax-btn',l);b.type='button';b.onclick=()=>{mode.v=v;apply();};bar.append(b);});
  const apply=()=>{box.querySelectorAll('.ap-note').forEach(n=>{n.hidden=mode.v==='unread'&&!n.classList.contains('is-unread');});[...bar.children].forEach((b,i)=>b.classList.toggle('primary',(i===0)===(mode.v==='all')));};
  box.before(bar);new MutationObserver(apply).observe(box,{childList:true});apply();}
function paymentsSummary(){
  const box=$('paymentHistoryList');if(!box||$('axPaySum'))return;
  const s=mk('div','ax-stats');s.id='axPaySum';s.style.marginBottom='14px';box.before(s);
  const upd=()=>{const cards=[...box.querySelectorAll('.p-record')];let total=0,paid=0;cards.forEach(c=>{const ok=/paid/i.test(c.querySelector('.p-badge')?.textContent||'');if(ok){paid++;const m=[...c.querySelectorAll('*')].find(e=>/^Total:?$/i.test(e.textContent.trim())&&e.nextElementSibling);const t=m&&m.nextElementSibling?m.nextElementSibling.textContent:(c.textContent.match(/Total:?\s*₦\s*([\d,]+(?:\.\d+)?)/)||[])[1];const n=Number(String(t||'').replace(/[^\d.]/g,''));if(n)total+=n;}});
    s.replaceChildren();[['Orders',cards.length],['Paid',paid],['Total paid','₦'+total.toLocaleString('en-NG')]].forEach(([l,n])=>{const x=mk('div','ax-stat');x.append(mk('b','',typeof n==='number'?String(n).padStart(2,'0'):n),mk('span','',l));s.append(x);});s.hidden=!cards.length;};
  new MutationObserver(upd).observe(box,{childList:true,subtree:true});upd();}
/* ---------- Payment celebration (observes the existing success message; payment logic untouched) ---------- */
function watchPayment(){
  const box=$('artistDashboardStatus');if(!box)return;let shown=false;
  const check=()=>{if(shown||!box.classList.contains('is-success'))return;if(!/payment verified/i.test(box.textContent))return;shown=true;celebrate();};
  new MutationObserver(check).observe(box,{attributes:true,childList:true,characterData:true,subtree:true});check();}
function celebrate(){
  if($('axCele'))return;const o=mk('div','ax-cele');o.id='axCele';const cv=mk('canvas');o.append(cv);
  const card=mk('div','ax-cele-card');card.append(mk('div','ring','✓'),mk('h3','','Payment confirmed'),mk('p','','Thank you. Your receipt and request are in Payments & Receipts. The team will take it from here.'));
  const b=mk('button','ax-btn primary','View my receipt');b.onclick=()=>{o.remove();go('payments');};const x=mk('button','ax-btn','Close');x.style.marginLeft='8px';x.onclick=()=>o.remove();card.append(b,x);o.append(card);document.body.append(o);
  if(reduce())return;const g=cv.getContext('2d');const W=cv.width=innerWidth,H=cv.height=innerHeight;const cols=['#f0d991','#d9b65d','#ffffff','#74d6a0','#ff8a1f'];
  const ps=Array.from({length:150},()=>({x:W/2,y:H/2,vx:(Math.random()-.5)*14,vy:-Math.random()*14-3,r:Math.random()*5+3,c:cols[Math.floor(Math.random()*cols.length)],a:Math.random()*6,l:1}));
  (function f(){if(!o.isConnected)return;g.clearRect(0,0,W,H);let alive=0;ps.forEach(p=>{p.vy+=.28;p.x+=p.vx;p.y+=p.vy;p.a+=.2;p.l-=.0045;if(p.l>0&&p.y<H+20){alive++;g.save();g.globalAlpha=Math.max(p.l,0);g.translate(p.x,p.y);g.rotate(p.a);g.fillStyle=p.c;g.fillRect(-p.r,-p.r/2,p.r*2,p.r);g.restore();}});if(alive)requestAnimationFrame(f);})();}
window.DeeCelebrate=celebrate;
/* ---------- Tour ---------- */
const TOUR=[['Welcome to Riseroom','This is home base for your music, submissions and promotion. Here is a 30-second look around.',null],['Submit new music','Tap the gold Submit button any time to upload a song and cover art for review.','[data-tab="submit"]'],['Updates','Status changes and messages from the team land here. Never miss a decision.','[data-tab="notifications"]'],['Your profile','A complete profile helps us pitch you properly. Check the preview as you type.','[data-tab="profile"]'],['You are ready','Questions? Open Support any time to message the team directly.',null]];
function tour(force){
  try{if(!force&&localStorage.getItem('dee-tour-v1'))return;}catch(_){}
  if($('axTour'))return;let i=0,spot=null;const o=mk('div','ax-tour');o.id='axTour';const card=mk('div','ax-tour-card');o.append(card);
  const clear=()=>{spot&&spot.classList.remove('ax-spot');spot=null;};
  const done=()=>{clear();o.remove();try{localStorage.setItem('dee-tour-v1','1');}catch(_){}};
  const render=()=>{clear();const [t,p,sel]=TOUR[i];card.replaceChildren(mk('div','ax-eyebrow','Step '+(i+1)+' of '+TOUR.length),mk('h3','',t),mk('p','',p));
    if(sel){const vis=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null);if(vis){spot=vis;vis.classList.add('ax-spot');}}
    const foot=mk('div','ax-tour-foot'),dots=mk('div','ax-dots');TOUR.forEach((_,k)=>dots.append(mk('i',k===i?'on':'')));
    const skip=mk('button','ax-btn','Skip');skip.onclick=done;const next=mk('button','ax-btn primary',i===TOUR.length-1?'Finish':'Next');next.onclick=()=>{if(i===TOUR.length-1)done();else{i++;render();}};
    const r=mk('div');r.style.cssText='display:flex;gap:8px';r.append(skip,next);foot.append(dots,r);card.append(foot);};
  document.body.append(o);render();}
/* ---------- boot ---------- */
function ready(){return ctx().user&&ctx().account;}
let tries=0;const t=setInterval(()=>{tries++;if(ready()&&!mounted){mounted=true;clearInterval(t);mountHome().then(()=>setTimeout(()=>tour(false),1200));profilePreview();referralShare();notifFilter();paymentsSummary();watchPayment();
    let last=0;document.addEventListener('dee:artist',()=>{if(Date.now()-last<4000)return;last=Date.now();mountHome();});}
  if(tries>240)clearInterval(t);},500);

/* ---------- Install prompt + offline notice (Artist Portal only) ---------- */
(()=>{try{
  if(!document.querySelector('link[rel="manifest"]')){const l=document.createElement('link');l.rel='manifest';l.href='manifest.webmanifest';document.head.appendChild(l);}
  if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
  let off=null;const sh=()=>{if(off)return;off=mk('div','ax-offline','You are offline. Reconnecting…');off.setAttribute('role','status');document.body.append(off);},hd=()=>{off&&off.remove();off=null;};
  addEventListener('offline',sh);addEventListener('online',hd);if(!navigator.onLine)sh();
  const standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone;let deferred=null;
  const ios=/iphone|ipad|ipod/i.test(navigator.userAgent)&&!window.MSStream;
  const dismissed=()=>{try{return localStorage.getItem('dee-install-dismissed')}catch(_){return null}};
  const banner=()=>{if(standalone||dismissed()||$('axInstall')||!(deferred||ios))return;
    const c=mk('div','ax-card');c.id='axInstall';c.style.cssText='position:fixed;left:12px;right:12px;bottom:calc(var(--dockh,78px) + 14px);z-index:120;max-width:460px;margin:0 auto;padding:14px 16px';
    c.append(mk('div','ax-eyebrow','Install'),mk('p','ax-sub',ios?'Add Riseroom to your home screen: tap Share, then “Add to Home Screen”.':'Install Riseroom as an app for one-tap access.'));
    const r=mk('div');r.style.cssText='display:flex;gap:8px';
    if(deferred){const b=mk('button','ax-btn primary','Install app');b.onclick=async()=>{deferred.prompt();try{await deferred.userChoice}catch(_){}deferred=null;c.remove();};r.append(b);}
    const x=mk('button','ax-btn','Not now');x.onclick=()=>{try{localStorage.setItem('dee-install-dismissed','1')}catch(_){}c.remove();};r.append(x);c.append(r);document.body.append(c);};
  addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferred=e;setTimeout(banner,8000);});
  if(ios)setTimeout(banner,12000);
}catch(_){}})();
})();
