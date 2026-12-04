window.deeSafeMsg=window.deeSafeMsg||function(m){var t=String(m||'');if(/column|relation|function|permission denied|violates|duplicate key|syntax|PGRST|schema|constraint|could not find|postgres|sql|jwt|rpc|stack/i.test(t))return 'Something went wrong on our side. Please try again. If it keeps happening, contact Riseroom support.';return t;};
/* DEE RECORDS artist notifications: asks the artist to allow alerts and saves this device. */
(()=>{
  const VAPID_KEY='BPzXvxKTjA_42EW4G9fp8jyUCqCT6dWHHcC45rZVDWlNFnu3AoDqjT0aCYmM5k_qbX3hpMCtgqkr4XMkNU4S2cE';
  const cfg={
    apiKey: "AIzaSyAazku6leGpSIL5FHbhnYkMLwusSFlm7ec",
    authDomain: "dee-artists.firebaseapp.com",
    projectId: "dee-artists",
    storageBucket: "dee-artists.firebasestorage.app",
    messagingSenderId: "945368219353",
    appId: "1:945368219353:web:2a1e8b92b88e45e6b788c8"
  };
  const OFF_KEY='dee-push-off';   // set when the member turns notifications off in Settings
  const isOff=()=>{try{return localStorage.getItem(OFF_KEY)==='1';}catch(_){return false;}};
  const SUPPORTED=('Notification' in window)&&('serviceWorker' in navigator)&&!!window.firebase&&!!window.supabase&&!!VAPID_KEY&&!VAPID_KEY.startsWith('PASTE');
  const IOS=/iPhone|iPad|iPod/i.test(navigator.userAgent||'')||(/Macintosh/i.test(navigator.userAgent||'')&&navigator.maxTouchPoints>1);
  const STANDALONE=(window.matchMedia&&matchMedia('(display-mode: standalone)').matches)||navigator.standalone===true;
  // ---------- Settings: "Phone notifications" on/off ----------
  const setCss=document.createElement('style');
  setCss.textContent='#pushSet h3{margin:0 0 4px}#pushSet .ps-row{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:10px}#pushSet .ps-st{font-size:14px;font-weight:700}#pushSet .ps-st i{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:7px;background:#8a93a8;vertical-align:1px}#pushSet .ps-st.on i{background:#3ddc84}#pushSet button{flex:none;min-height:42px;padding:0 18px;border-radius:999px;border:0;font-family:inherit;font-size:14px;font-weight:800;cursor:pointer}#pushSet .ps-on{background:linear-gradient(180deg,#ebc865,#c99a30);color:#15110a}#pushSet .ps-off{background:rgba(255,255,255,.08);color:inherit;border:1px solid rgba(255,255,255,.14)}#pushSet .ps-n{font-size:12.5px;opacity:.75;margin:10px 0 0;line-height:1.5}';
  document.head.appendChild(setCss);
  let setBusy=false;
  function paintSettings(note){
    const tab=document.getElementById('tab-settings');if(!tab)return;
    let card=document.getElementById('pushSet');
    if(!card){card=document.createElement('div');card.className='p-card';card.id='pushSet';const head=tab.querySelector('header');if(head)head.insertAdjacentElement('afterend',card);else tab.prepend(card);}
    let state,btn='',help='';
    if(!SUPPORTED){
      state='Not available here';
      help=IOS&&!STANDALONE?'On iPhone: open Riseroom in Safari, tap the Share button, then <b>Add to Home Screen</b>. Open it from your Home Screen and come back here to turn notifications on.':'This browser can\'t show notifications. Try Chrome on Android, or add Riseroom to your Home Screen on iPhone.';
    }else if(Notification.permission==='denied'){
      state='Blocked';
      help='Notifications are blocked for Riseroom on this phone. Allow them in your phone or browser settings, then come back here.';
    }else if(Notification.permission==='granted'&&!isOff()){
      state='On';btn='<button type="button" class="ps-off" data-ps="off">Turn off</button>';
      help='You get alerts for new songs, new tasks, your daily report and withdrawals.';
    }else{
      state='Off';btn='<button type="button" class="ps-on" data-ps="on">Turn on</button>';
      help='Turn on to hear about new songs, new tasks, your daily report and withdrawals.';
    }
    card.innerHTML='<h3>Phone notifications</h3><p class="p-muted" style="margin:0">For this phone only.</p><div class="ps-row"><span class="ps-st'+(state==='On'?' on':'')+'"><i></i>'+state+'</span>'+btn+'</div><p class="ps-n">'+(note?note+' ':'')+help+'</p>';
  }
  document.addEventListener('click',async e=>{
    const b=e.target.closest&&e.target.closest('#pushSet [data-ps]');if(!b||setBusy)return;
    setBusy=true;b.disabled=true;
    try{
      if(b.dataset.ps==='on'){try{localStorage.removeItem(OFF_KEY);}catch(_){}await turnOn();paintSettings(Notification.permission==='granted'?'Notifications are on.':'');}
      else{await turnOff();paintSettings('Notifications are off.');}
    }catch(err){paintSettings('Something went wrong. Try again.');}
    setBusy=false;
  });
  new MutationObserver(()=>{if(document.body.dataset.artistTab==='settings'&&!document.getElementById('pushSet'))paintSettings();}).observe(document.body,{attributes:true,attributeFilter:['data-artist-tab']});
  setTimeout(()=>paintSettings(),1500);
  if(!SUPPORTED)return;
  if(!firebase.apps.length)firebase.initializeApp(cfg);
  const db=(window.DeePortalCtx&&window.DeePortalCtx.db)||window.supabase.createClient(window.DEE_SUPABASE_URL,window.DEE_SUPABASE_ANON_KEY);
  async function turnOff(){
    try{localStorage.setItem(OFF_KEY,'1');}catch(_){}
    document.getElementById('pushBar')?.remove();
    try{
      const reg=await navigator.serviceWorker.ready;
      const token=await firebase.messaging().getToken({vapidKey:VAPID_KEY,serviceWorkerRegistration:reg}).catch(()=>null);
      const {data:{session}}=await db.auth.getSession();
      if(token)await db.from('dee_push_tokens').delete().eq('token',token);
      if(session&&PLATFORM)await db.from('dee_push_tokens').delete().eq('user_id',session.user.id).eq('platform',PLATFORM);
      await firebase.messaging().deleteToken().catch(()=>{});
    }catch(_){}
  }
  const say=(t)=>{const m=document.getElementById('pushMsg');if(m)m.textContent=t;};
  // What kind of device this is, so the admin page can show iPhone, Android or computer
  const PLATFORM=(()=>{const u=navigator.userAgent||'';if(/iPhone|iPad|iPod/i.test(u)||(/Macintosh/i.test(u)&&navigator.maxTouchPoints>1))return 'iphone';if(/Android/i.test(u))return /; wv\)/i.test(u)?'android_app':'android';return 'computer';})();
  async function saveToken(){
    const reg=await navigator.serviceWorker.ready;
    const token=await firebase.messaging().getToken({vapidKey:VAPID_KEY,serviceWorkerRegistration:reg});
    const {data:{session}}=await db.auth.getSession();
    if(!token||!session)return;
    const {error}=await db.from('dee_push_tokens').upsert({token,user_id:session.user.id,platform:PLATFORM,updated_at:new Date().toISOString()},{onConflict:'token'});
    if(error)throw error;
    // One phone = one token. Remove this account's older tokens so a single phone never gets the same alert twice.
    await db.from('dee_push_tokens').delete().eq('user_id',session.user.id).neq('token',token);
  }
  async function turnOn(){
    try{
      const perm=await Notification.requestPermission();
      if(perm!=='granted'){say('Notifications were not allowed. You can turn them on in your phone settings.');return;}
      await saveToken();
      say('Notifications are on for this device.');
      document.getElementById('pushBar')?.remove();
      paintSettings();
    }catch(e){say('Could not turn on notifications: '+(window.deeSafeMsg(e.message)||e));}
  }
  async function showBanner(){
    if(isOff())return;   // turned off in Settings: don't save this phone again or ask
    if(Notification.permission==='granted'){await saveToken().catch(()=>{});return;}
    if(Notification.permission!=='default')return;
    const hiddenUntil=Number(localStorage.getItem('dee-push-hidden-until')||0);
    if(Date.now()<hiddenUntil)return;
    const {data:{session}}=await db.auth.getSession();
    const dash=document.getElementById('dashboard');
    if(!session||!dash||document.getElementById('pushBar'))return;
    const bar=document.createElement('div');
    bar.id='pushBar';
    bar.style.cssText='margin:10px 12px 0;padding:8px 10px 8px 12px;border-radius:12px;background:rgba(255,205,70,.14);border:1px solid rgba(255,205,70,.4);color:#fff;font-size:13px;display:flex;align-items:center;gap:8px;';
    bar.innerHTML='<span style="flex:1">Turn on alerts for releases and payouts.</span><button id="pushOn" type="button" style="padding:7px 12px;border-radius:9px;border:0;background:#f5c542;color:#111;font-weight:700;font-size:13px">Turn on</button><button id="pushHide" type="button" aria-label="Hide" style="padding:4px 8px;border:0;background:transparent;color:#fff;font-size:18px;opacity:.8">&times;</button>';
    dash.prepend(bar);
    document.getElementById('pushOn').addEventListener('click',turnOn);
    document.getElementById('pushHide').addEventListener('click',()=>{
      localStorage.setItem('dee-push-hidden-until',String(Date.now()+3*24*60*60*1000));
      bar.remove();
    });
  }
  // Runs after sign-in and again on the next load; the bar hides itself once notifications are on.
  db.auth.onAuthStateChange((event)=>{ if(event==='SIGNED_IN') setTimeout(showBanner,2000); });
  setTimeout(showBanner,2500);
})();
