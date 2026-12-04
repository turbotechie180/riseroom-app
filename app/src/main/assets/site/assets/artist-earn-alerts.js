(()=>{'use strict';
// Wallet updates: tells the artist every time money lands in their wallet.
// Reads dee_my_earnings (the same data the Wallet uses) and compares it with what this device saw last time.
// Covers: listening earnings, earnings from their approved songs, referrals, credits from DEE RECORDS,
// earnings that finish the 3-day wait, and withdrawals marked paid. No backend changes.
const $=id=>document.getElementById(id);
const ctx=()=>window.DeePortalCtx;
const db=()=>ctx()&&ctx().db;
const uid=()=>{const u=ctx()&&ctx().user;return u&&u.id||'';};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const naira=k=>'₦'+(Number(k||0)/100).toLocaleString('en-NG',{maximumFractionDigits:2});
const when=v=>{try{return new Date(v).toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',timeZone:'Africa/Lagos'});}catch(_){return '';}};
const POLL_MS=45000,FEED_MAX=25;

const st=document.createElement('style');
st.textContent=`
#deeEarnToast{position:fixed;left:12px;right:12px;top:calc(env(safe-area-inset-top,0px) + 10px);z-index:9600;max-width:520px;margin:0 auto;display:flex;gap:12px;align-items:center;padding:12px 14px;border-radius:16px;background:linear-gradient(135deg,#f3dc9a,#b8902f);color:#15110a;box-shadow:0 14px 34px rgba(0,0,0,.45);cursor:pointer;transform:translateY(-140%);transition:transform .45s cubic-bezier(.2,.9,.3,1.2)}
#deeEarnToast.show{transform:none}
#deeEarnToast .et-ic{flex:none;width:38px;height:38px;border-radius:50%;background:#15110a;color:#f3dc9a;display:grid;place-items:center;font-weight:900;font-size:18px}
#deeEarnToast b{display:block;font-size:15px}
#deeEarnToast span{font-size:12.5px;opacity:.85}
#headerBell.dee-earn-dot{position:relative}
#headerBell.dee-earn-dot::after{content:"";position:absolute;top:-2px;left:-2px;pointer-events:none;width:10px;height:10px;border-radius:50%;background:#f3dc9a;box-shadow:0 0 0 2px #0e131b,0 0 10px #f3dc9a}
.ap-wallet-link{background:none;border:0;padding:0;color:#d9b65d;font:inherit;text-decoration:underline;cursor:pointer}
.dee-wu{margin-bottom:14px}
.dee-wu h3{margin:0 0 8px;display:flex;justify-content:space-between;align-items:center;gap:8px}
.dee-wu-row{display:flex;justify-content:space-between;gap:10px;padding:10px 0;border-bottom:1px solid rgba(216,180,90,.15);font-size:14px}
.dee-wu-row:last-child{border:0}
.dee-wu-row.new b::before{content:"";display:inline-block;width:8px;height:8px;border-radius:50%;background:#f3dc9a;margin-right:7px;vertical-align:middle;box-shadow:0 0 8px #f3dc9a}
.dee-wu-row small{opacity:.65}
.dee-wu-row strong{color:#7fd99a;white-space:nowrap}
@media (prefers-reduced-motion:reduce){#deeEarnToast{transition:none}}`;
document.head.appendChild(st);

// ---- storage (per artist, per device) ----
const K=n=>'dee-earn-'+n+'-'+uid();
const read=(n,d)=>{try{const v=localStorage.getItem(K(n));return v?JSON.parse(v):d;}catch(_){return d;}};
const write=(n,v)=>{try{localStorage.setItem(K(n),JSON.stringify(v));}catch(_){}};

const keyOf=r=>r.id||[r.kind,r.created_at,r.amount_kobo].join('|');
function message(kind,amount){
 const a=naira(amount);
 if(kind==='listener')return ['You earned '+a,'For listening to a song in Listen & Earn'];
 if(kind==='owner')return ['You earned '+a,'Someone listened to your approved song'];
 if(kind==='referral')return ['Referral reward: '+a,'An artist you invited made their first paid order'];
 if(kind==='admin_credit')return [a+' added to your wallet','Credit from Riseroom'];
 if(kind==='migrated')return [a+' added to your wallet','Opening balance'];
 return [a+' added to your wallet','New earning'];
}

let toastEl=null,toastTimer=null;
function toast(title,sub){
 if(!toastEl){
  toastEl=document.createElement('div');toastEl.id='deeEarnToast';toastEl.setAttribute('role','status');toastEl.setAttribute('aria-live','polite');
  toastEl.innerHTML='<div class="et-ic">₦</div><div><b></b><span></span></div>';
  // Swipe the alert away (left, right or up). A plain tap still opens Wallet.
  toastEl.style.touchAction='none';
  let dragStart=null,dragMoved=false;
  const resetToast=()=>{toastEl.classList.remove('show');toastEl.style.transition='';toastEl.style.transform='';toastEl.style.opacity='';clearTimeout(toastTimer);};
  toastEl.addEventListener('pointerdown',e=>{dragStart={x:e.clientX,y:e.clientY};dragMoved=false;toastEl.style.transition='none';});
  toastEl.addEventListener('pointermove',e=>{
   if(!dragStart)return;
   const dx=e.clientX-dragStart.x,dy=Math.min(0,e.clientY-dragStart.y);
   if(!dragMoved&&(Math.abs(dx)>8||dy<-8))dragMoved=true;
   if(!dragMoved)return;
   toastEl.style.transform='translate('+dx+'px,'+dy+'px)';
   toastEl.style.opacity=String(Math.max(0.2,1-Math.abs(dx)/200));
  });
  const endDrag=e=>{
   if(!dragStart)return;
   const dx=e.clientX-dragStart.x,dy=Math.min(0,e.clientY-dragStart.y);
   dragStart=null;
   if(!dragMoved){toastEl.style.transition='';return;}
   toastEl.style.transition='transform .2s ease, opacity .2s ease';
   if(Math.abs(dx)>70){
    toastEl.style.transform='translate('+(dx<0?-window.innerWidth:window.innerWidth)+'px,'+dy+'px)';
    toastEl.style.opacity='0';
    setTimeout(resetToast,200);
   }else if(dy<-50){
    toastEl.style.transform='translate(0px,-200px)';
    toastEl.style.opacity='0';
    setTimeout(resetToast,200);
   }else{
    toastEl.style.transform='';toastEl.style.opacity='';
   }
  };
  toastEl.addEventListener('pointerup',endDrag);
  toastEl.addEventListener('pointercancel',endDrag);
  toastEl.addEventListener('click',()=>{
   if(dragMoved)return; // it was a swipe, not a tap
   resetToast();ctx()&&ctx().go&&ctx().go('wallet');
  });
  document.body.appendChild(toastEl);
 }
 toastEl.querySelector('b').textContent=title;
 toastEl.querySelector('span').textContent=sub+' · Tap to open Wallet';
 toastEl.classList.remove('show');void toastEl.offsetWidth;toastEl.classList.add('show');
 clearTimeout(toastTimer);toastTimer=setTimeout(()=>toastEl.classList.remove('show'),5500);
 try{window.DeeConfetti&&window.DeeConfetti.burst&&window.DeeConfetti.burst();}catch(_){}
 try{navigator.vibrate&&navigator.vibrate(60);}catch(_){}
}

function setDot(){const b=$('headerBell');if(b)b.classList.remove('dee-earn-dot');} // the bell shows only the number now

function addFeed(items){
 if(!items.length)return;
 const feed=read('feed',[]);
 items.forEach(i=>feed.unshift(Object.assign({at:new Date().toISOString(),unread:true},i)));
 write('feed',feed.slice(0,FEED_MAX));
 setDot(true);paintFeed();
 window.dispatchEvent(new Event('dee:feed'));
}
// Listen & Earn alerts (listener earnings and paid listens). They go to their own list so the artist's
// Updates list is unchanged. The listener's Updates screen reads both lists through window.DeeEarnFeed.
function addListenFeed(items){
 if(!items.length)return;
 const feed=read('lfeed',[]);
 items.forEach(i=>feed.unshift(Object.assign({at:new Date().toISOString(),unread:true},i)));
 write('lfeed',feed.slice(0,FEED_MAX));
 window.dispatchEvent(new Event('dee:feed'));
}
window.DeeEarnFeed={
 all:()=>read('lfeed',[]).concat(read('feed',[])).sort((a,b)=>(new Date(b.at)-new Date(a.at))||0),
 markRead:()=>{write('lfeed',read('lfeed',[]).map(x=>Object.assign(x,{unread:false})));write('feed',read('feed',[]).map(x=>Object.assign(x,{unread:false})));setDot(false);window.dispatchEvent(new Event('dee:feed'));},
 clear:()=>{write('lfeed',[]);write('feed',[]);setDot(false);paintFeed();window.dispatchEvent(new Event('dee:feed'));}
};

// Wallet events live inside the normal Updates list, styled like every other update,
// and follow its Read all / Clear buttons.
let painting=false;
function paintFeed(){
 const list=$('notificationList');if(!list)return;
 painting=true;
 list.querySelectorAll('[data-wallet-note]').forEach(n=>n.remove());
 const feed=read('feed',[]);
 if(feed.length){
  const empty=[...list.children].find(c=>/No updates right now|all caught up/i.test(c.textContent||''));
  if(empty&&!list.querySelector('.ap-note'))empty.remove();
  const frag=document.createDocumentFragment();
  feed.slice(0,10).forEach(f=>{
   const a=document.createElement('article');a.className='p-record ap-note'+(f.unread?' is-unread':'');a.setAttribute('data-wallet-note','');
   a.innerHTML=`<div class="ap-note-top"><h3>${esc(f.title)}</h3><span class="p-badge" data-tone="${f.unread?'gold':'ok'}">${f.unread?'New':'Read'}</span></div><p class="p-muted">${esc(f.sub)}</p><p class="p-small">${esc(when(f.at))} · <button type="button" class="ap-wallet-link" data-wallet-open>Open Wallet</button></p>`;
   frag.appendChild(a);
  });
  list.insertBefore(frag,list.firstChild);
  list.querySelectorAll('[data-wallet-open]').forEach(b=>b.onclick=()=>ctx()&&ctx().go&&ctx().go('wallet'));
 }
 setTimeout(()=>{painting=false;},0);
}
const old=$('deeWalletUpdates');if(old)old.remove();
document.addEventListener('click',e=>{
 const b=e.target.closest&&e.target.closest('[data-upd]');if(!b)return;
 if(b.dataset.upd==='clear'){write('feed',[]);setDot(false);setTimeout(paintFeed,50);}
 else if(b.dataset.upd==='readall'){write('feed',read('feed',[]).map(x=>Object.assign(x,{unread:false})));setDot(false);setTimeout(paintFeed,50);}
});
function watchList(){const list=$('notificationList');if(!list||list.__deeWatch)return;list.__deeWatch=true;new MutationObserver(()=>{if(!painting)paintFeed();}).observe(list,{childList:true});}

// Opening Updates marks wallet updates as read.
function watchUpdatesTab(){
 const tab=$('tab-notifications');if(!tab)return;
 const seen=()=>{if(tab.hidden)return;paintFeed();setTimeout(()=>{const f=read('feed',[]);if(f.some(x=>x.unread)){write('feed',f.map(x=>Object.assign(x,{unread:false})));}setDot(false);},2500);};
 new MutationObserver(seen).observe(tab,{attributes:true,attributeFilter:['hidden']});
}

let busy=false;
async function check(){
 if(busy||!db()||!uid()||document.hidden)return;
 busy=true;
 try{
  const {data:e,error}=await db().rpc('dee_my_earnings');
  if(error||!e)return;
  const rows=e.recent||[],wds=e.withdrawals||[];
  const prev=read('seen',null),prevW=read('seenw',null);
  const now={},nowW={};
  rows.forEach(r=>{now[keyOf(r)]=r.status;});
  wds.forEach(w=>{nowW[keyOf(w)]=w.status;});
  if(prev===null){write('seen',now);write('seenw',nowW);return;} // first visit on this device: no flood of old alerts
  const fresh=[],ready=[],paid=[];
  rows.forEach(r=>{
   const k=keyOf(r);
   if(!(k in prev)){if(r.kind!=='reversal'&&Number(r.amount_kobo)>0)fresh.push(r);}
   else if(prev[k]==='pending'&&r.status==='available')ready.push(r);
  });
  wds.forEach(w=>{const k=keyOf(w);if(prevW&&prevW[k]&&prevW[k]!=='paid'&&w.status==='paid')paid.push(w);});
  const items=[];
  fresh.forEach(r=>{const [t,s]=message(r.kind,r.amount_kobo);items.push({title:t,sub:s,amount:r.amount_kobo,kind:r.kind});});
  if(ready.length){const sum=ready.reduce((a,r)=>a+Number(r.amount_kobo||0),0);items.push({title:naira(sum)+' is ready to withdraw',sub:'Your earnings finished the 3-day wait',amount:0});}
  paid.forEach(w=>items.push({title:'Withdrawal paid: '+naira(w.amount_kobo),sub:'Sent to your bank account'+(w.payment_reference?' · Ref '+w.payment_reference:''),amount:0}));
  write('seen',Object.assign({},prev,now));write('seenw',Object.assign({},prevW||{},nowW));
  if(!items.length)return;
  // Listen earnings already come in as normal Updates from the server, so only the other wallet events are added there.
  addFeed(items.filter(i=>i.kind!=='listener'&&i.kind!=='owner').reverse());setDot(true);
  addListenFeed(items.filter(i=>i.kind==='listener'||i.kind==='owner').reverse());
  if(fresh.length>1){
   const sum=fresh.reduce((a,r)=>a+Number(r.amount_kobo||0),0);
   toast('You earned '+naira(sum),fresh.length+' new earnings in your wallet');
  }else{toast(items[0].title,items[0].sub);}
  // keep the Wallet screen in step if it is open
  const w=$('tab-wallet');if(w&&!w.hidden)document.querySelector('[data-go-tab="wallet"]')?.click();
 }catch(_){}finally{busy=false;}
}

// Check straight after a counted listen too.
document.addEventListener('dee:earned',()=>setTimeout(check,1500));
document.addEventListener('visibilitychange',()=>{if(!document.hidden)check();});

function start(){
 let tries=0;
 const w=setInterval(()=>{
  tries++;
  if(db()&&uid()){clearInterval(w);watchList();paintFeed();setDot(read('feed',[]).some(x=>x.unread));watchUpdatesTab();check();setInterval(check,POLL_MS);}
  else if(tries>100)clearInterval(w);
 },300);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
