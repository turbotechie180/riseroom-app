(()=>{
 // Artist pass: badge in the header, a "Your pass" panel with expiry and renew, and a sign-in update.
 const dbc=()=>window.DeePortalCtx&&window.DeePortalCtx.db;
 const $=id=>document.getElementById(id);
 const fmt=v=>v?new Date(v).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'Africa/Lagos'}):'';
 const style=document.createElement('style');
 style.textContent='#artistPassChip{box-shadow:0 0 0 1px rgba(53,184,121,.6),0 0 16px rgba(53,184,121,.55);animation:apPassGlow 2.4s ease-in-out infinite}@keyframes apPassGlow{0%,100%{box-shadow:0 0 0 1px rgba(53,184,121,.5),0 0 10px rgba(53,184,121,.35)}50%{box-shadow:0 0 0 1px rgba(53,184,121,.9),0 0 22px rgba(53,184,121,.75)}}.ap-pass-panel{border:1px solid rgba(216,180,90,.35);border-radius:16px;padding:16px;margin:0 0 16px;background:rgba(216,180,90,.06)}.ap-pass-panel h3{margin:0 0 6px}.ap-pass-panel p{margin:4px 0}.ap-pass-soon{color:#e5c15d;font-weight:700}';
 document.head.appendChild(style);

 let pass=null,failed=false,retries=0;
 // Remember the last known pass for this account, so the badge shows at once after a reload.
 const cacheKey=()=>{const a=window.DeePortalCtx&&window.DeePortalCtx.account;return a&&a.id?'dee-pass-cache:'+a.id:null;};
 const planName=p=>p==='annual'?'Annual artist pass':'Monthly artist pass';
 const grid=()=>document.querySelector('#tab-plans .artist-plans-grid');

 const render=()=>{
  const chip=$('artistPassChip');
  if(chip){
   if(pass){chip.hidden=false;chip.dataset.tone='ok';chip.textContent=(pass.plan==='annual'?'Annual':'Monthly')+' pass · '+pass.days_left+' days left';}
   else{chip.hidden=true;}
  }
  const tab=$('tab-plans');
  if(!tab)return;
  let panel=$('artistPassPanel');
  if(!panel){
   panel=document.createElement('div');
   panel.id='artistPassPanel';
   panel.className='ap-pass-panel';
   const g=grid();
   if(g&&g.parentElement)g.parentElement.insertBefore(panel,g);else tab.prepend(panel);
  }
  if(failed){
   panel.innerHTML='<h3>Your pass</h3><p>Pass status is not available right now. Refresh the page, or check Updates for your payment confirmation.</p>';
   return;
  }
  if(pass){
   const soon=pass.days_left<=7?'<p class="ap-pass-soon">Renew soon to keep your discount.</p>':'';
   panel.innerHTML=`<h3>Your pass is active</h3>
    <p><strong>${planName(pass.plan)}</strong></p>
    <p>Runs until <strong>${fmt(pass.ends_at)}</strong> · ${pass.days_left} days left</p>
    ${soon}
    <p class="p-small">Renewing adds time after your current end date, so you do not lose any days. Choose a pass below to renew.</p>
    <p class="p-small">The discount applies to services. It does not apply to playlist pitching or featured placement. You can still use a promo code instead.</p>
    <button type="button" class="p-btn primary" id="artistPassRenew">Renew pass</button>`;
   const btn=$('artistPassRenew');
   if(btn)btn.addEventListener('click',()=>{const g=grid();if(g)g.scrollIntoView({behavior:'smooth',block:'start'});});
  }else{
   panel.innerHTML='<h3>No active pass</h3><p>Choose a monthly pass for 10% off or an annual pass for 30% off every DEE RECORDS service.</p>';
  }
 };

 const load=async()=>{
  try{
   const {data,error}=await dbc().rpc('dee_artist_my_pass');
   if(error)throw error;
   pass=data||null;failed=false;
   try{const k=cacheKey();if(k){if(pass)localStorage.setItem(k,JSON.stringify(pass));else localStorage.removeItem(k);}}catch(_){}
  }catch(_){failed=true;pass=null;}
  window.DeeArtistPassPercent=pass?(pass.plan==='annual'?30:10):0;
  if(typeof window.__deeCatalogRefresh==='function')window.__deeCatalogRefresh();
  render();
  // The session can take a moment to be ready after sign-in, so retry if no pass came back yet.
  if(!pass&&!failed&&retries<4){retries++;setTimeout(load,1500);}
 };

 const logSignIn=async()=>{
  try{
   if(sessionStorage.getItem('dee-signin-logged'))return;
   sessionStorage.setItem('dee-signin-logged','1');
   await dbc().rpc('dee_log_artist_sign_in');
  }catch(_){}
 };

 document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-go-tab="plans"]');if(b)setTimeout(load,50);});

 let tries=0;
 const boot=setInterval(()=>{
  tries++;
  const ready=window.DeePortalCtx&&window.DeePortalCtx.account&&window.DeePortalCtx.account.id;
  if(!ready&&tries<90)return;
  clearInterval(boot);
  if(ready){
   try{
    const k=cacheKey();const c=k?JSON.parse(localStorage.getItem(k)||'null'):null;
    if(c&&new Date(c.ends_at)>new Date()){c.days_left=Math.max(0,Math.ceil((new Date(c.ends_at)-Date.now())/86400000));pass=c;render();}
   }catch(_){}
   load();logSignIn();
  }
 },300);
})();
