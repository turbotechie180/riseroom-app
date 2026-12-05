(()=>{
'use strict';
// Never show raw database or server text to artists. Technical messages become a plain sentence.
const deeSafeMsg=m=>{const t=String(m||'');if(/column|relation|function|permission denied|violates|duplicate key|syntax|PGRST|schema|constraint|could not find|postgres|sql|jwt|rpc|stack/i.test(t))return 'Something went wrong on our side. Please try again. If it keeps happening, contact Riseroom support.';return t;};
const $=id=>document.getElementById(id);
const status=(id,msg,kind)=>{
  const n=$(id); if(!n)return;
  n.replaceChildren(); n.classList.remove('is-loading','is-success','is-error','is-info');
  if(!msg){n.textContent='';return;}
  const loading=/^(Connecting|Creating|Signing|Preparing|Loading|Sending|Uploading|Saving|Verifying|Checking|Submitting|Redirecting|Files uploaded)/i.test(msg);
  const success=/successfully|account created|profile saved|copied|offer accepted|has been enabled|^checkout ready/i.test(msg);
  const error=/could not|couldn't|failed|error|unable|does not have|temporarily unavailable|already exists|already registered|please (sign|choose|accept|enter|confirm)|^(choose|enter|confirm)|not configured|not available|expired|timed out|too long|interrupted|blocked|invalid|exceeds|unsupported/i.test(msg);
  const k=kind||(loading?'loading':success?'success':error?'error':'info');
  n.classList.add(k==='loading'?'is-loading':k==='success'?'is-success':k==='error'?'is-error':'is-info');
  const loadingKind=k==='loading';
  if(loadingKind){const spinner=document.createElement('span');spinner.className='p-spinner';spinner.setAttribute('aria-hidden','true');n.append(spinner);}
  const text=document.createElement('span');text.textContent=msg;n.append(text);
};
// Lets legacy `out.textContent=...` handlers use the styled/aria-live status renderer.
const statusOut=id=>({set textContent(v){status(id,v);},get textContent(){const n=$(id);return n?n.textContent:'';}});
const reduceMotion=()=>{try{return matchMedia('(prefers-reduced-motion: reduce)').matches;}catch(_){return false;}};
const mk=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
const icon=name=>{const t=document.createElement('template');t.innerHTML='<svg class="ic" aria-hidden="true" focusable="false"><use href="#i-'+name+'"/></svg>';return t.content.firstChild;};
const fmtDT=v=>{if(!v)return '';const d=new Date(v);return isNaN(d)?'':d.toLocaleString('en-NG',{timeZone:'Africa/Lagos',dateStyle:'medium',timeStyle:'short'});};
const prettyStatus=v=>String(v||'submitted').replaceAll('_',' ');
const accountStateMessage=raw=>/banned|suspend|Scan error|unsupported Scan|account.*(closed|removed|disabled)/i.test(String(raw||''))?'This account is suspended. Contact Riseroom support if you think this is a mistake.':null;
const toneOf=v=>{const s=String(v||'').toLowerCase();if(['approved','accepted','completed','published','paid','read','active','verified'].includes(s))return 'ok';if(['rejected','failed','declined','cancelled','canceled','suspended'].includes(s))return 'bad';if(['new','under_review','processing','awaiting_information','changes_requested','payment_pending','awaiting_payment','pending'].includes(s))return 'gold';return 'neutral';};
const mkBadge=v=>{const b=mk('span','p-badge',prettyStatus(v));b.dataset.tone=toneOf(v);return b;};
function skeleton(box,n){if(!box)return;box.replaceChildren();box.setAttribute('aria-busy','true');for(let i=0;i<(n||2);i++){const c=mk('div','ap-skel-card');c.append(mk('span','ap-skel w40'),mk('span','ap-skel w80'),mk('span','ap-skel w60'));box.append(c);}}
function setEmpty(box,title,text,action){if(!box)return;box.removeAttribute('aria-busy');box.replaceChildren();const w=mk('div','ap-empty');w.append(icon(action&&action.icon||'inbox'),mk('strong','',title),mk('p','',text));if(action&&action.tab){const b=mk('button','p-btn',action.label||'Open');b.type='button';b.addEventListener('click',()=>showTab(action.tab,{user:true}));w.append(b);}box.append(w);}
function setFail(box,text,retry){if(!box)return;box.removeAttribute('aria-busy');box.replaceChildren();const w=mk('div','ap-empty is-error');w.setAttribute('role','alert');w.append(mk('strong','','Something went wrong'),mk('p','',text));if(retry){const b=mk('button','p-btn','Try again');b.type='button';b.addEventListener('click',()=>{b.disabled=true;Promise.resolve().then(retry).catch(()=>{});});w.append(b);}box.append(w);}
function countUp(el,to,o){if(!el)return;o=o||{};el.classList.remove('is-loading');const pad=o.pad||0,suffix=o.suffix||'';const fmt=v=>String(Math.round(v)).padStart(pad,'0')+suffix;const from=Number(el.dataset.val||0);el.dataset.val=String(to);if(el._raf)cancelAnimationFrame(el._raf);if(reduceMotion()||from===to||!window.requestAnimationFrame){el.textContent=fmt(to);return;}const start=performance.now(),dur=o.dur||800;const tick=t=>{const k=Math.min(1,(t-start)/dur),e=1-Math.pow(1-k,3);el.textContent=fmt(from+(to-from)*e);if(k<1)el._raf=requestAnimationFrame(tick);else{el._raf=0;el.textContent=fmt(to);}};el._raf=requestAnimationFrame(tick);}
function stopStat(id){const n=$(id);if(n)n.classList.remove('is-loading');}
function setUnread(n){if(window.DeeBadges&&window.DeeBadges.refresh){window.DeeBadges.refresh();return;}n=Math.max(0,Number(n)||0);document.querySelectorAll('[data-unread-badge]').forEach(b=>{b.hidden=n===0;b.textContent=n>9?'9+':String(n);});const bell=$('headerBell');if(bell)bell.setAttribute('aria-label',n?'Open updates, '+n+' unread':'Open updates');}
const initials=name=>{const parts=String(name||'').trim().split(/\s+/).filter(Boolean);if(!parts.length)return 'A';return ((Array.from(parts[0])[0]||'')+(parts.length>1?(Array.from(parts[parts.length-1])[0]||''):'')).toUpperCase()||'A';};
if(!window.supabase||!window.DEE_SUPABASE_URL||!window.DEE_SUPABASE_ANON_KEY){status('authStatus','Riseroom is temporarily unavailable. Please contact Riseroom support.');return;}
const db=window.supabase.createClient(window.DEE_SUPABASE_URL,window.DEE_SUPABASE_ANON_KEY);
let mode='login',currentUser=null,account=null,loginMfaChallenge=null;
window.DeePortalCtx={get db(){return db},get account(){return account},get user(){return currentUser},go:(t)=>showTab(t,{user:true})};
const setMode=m=>{mode=m;const signup=m==='signup';$('authTitle').textContent=signup?'Create your account':'Sign in';$('authIntro').textContent=signup?'Join to put out your music, or to discover new songs and earn as you listen.':'Artists get heard. Music lovers get paid to listen.';$('nameWrap').hidden=!signup;$('phoneWrap').hidden=!signup;$('genreWrap').hidden=!signup;$('referralWrap').hidden=!signup;const promoWrap=$('signupPromoWrap');if(promoWrap)promoWrap.hidden=!signup;$('artistName').required=signup;$('authPassword').autocomplete=signup?'new-password':'current-password';$('authPassword').minLength=signup?8:0;$('showLogin').tabIndex=signup?-1:0;$('showSignup').tabIndex=signup?0:-1;$('authSubmit').textContent=signup?'Create account':'Sign in';const googleLabel=$('googleSignInLabel');if(googleLabel)googleLabel.textContent=signup?'Sign up with Google':'Continue with Google';$('showLogin').setAttribute('aria-selected',String(!signup));$('showSignup').setAttribute('aria-selected',String(signup));const resend=$('resendVerification');if(resend)resend.hidden=true;if(signup){const mfa=$('loginMfaArea');if(mfa)mfa.hidden=true;loginMfaChallenge=null;}status('authStatus','');};
$('showLogin').addEventListener('click',()=>setMode('login'));$('showSignup').addEventListener('click',()=>setMode('signup'));try{window.__rrJoin=new URLSearchParams(location.search).get('join')==='1';if(window.__rrJoin)setMode('signup');}catch(e){}
const googleButton=$('googleSignIn');
if(googleButton){
  googleButton.addEventListener('click',async()=>{
    googleButton.disabled=true;
    status('authStatus','Connecting to Google…');
    try{
      const {error}=await db.auth.signInWithOAuth({
        provider:'google',
        options:{
          redirectTo:location.origin+location.pathname,
          queryParams:{prompt:'select_account'}
        }
      });
      if(error)throw error;
    }catch(err){
      status('authStatus',err.message||'Google sign-in could not be started.');
      googleButton.disabled=false;
    }
  });
}

$('authForm').addEventListener('submit',async e=>{e.preventDefault();const b=$('authSubmit');if(b.disabled)return;b.disabled=true;loginMfaChallenge=null;$('loginMfaArea').hidden=true;status('authStatus',mode==='signup'?'Creating your account…':'Signing in…');try{const email=$('authEmail').value.trim().toLowerCase(),password=$('authPassword').value;if(mode==='signup'){const display_name=$('artistName').value.trim();if(display_name.length<2)throw new Error('Enter your artist or display name.');{let dv=null;try{dv=localStorage.getItem('dee_device_id');if(!dv){dv=(crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random().toString(36).slice(2));localStorage.setItem('dee_device_id',dv);}}catch(_){}let tk=null;if(dv){try{tk=await db.rpc('dee_device_taken',{p_device_id:dv});}catch(_){}}if(tk&&tk.data===true)throw new Error('This phone already has a Riseroom account. Sign in with that account instead. Riseroom allows one account per person.');}const {data,error}=await db.auth.signUp({email,password,options:{emailRedirectTo:location.origin+location.pathname,data:{account_type:'dee_artist',display_name,phone:$('artistPhone').value.trim(),country:'Nigeria',genre:$('artistGenre').value.trim(),referral_code:(()=>{const r=$('artistReferralCode').value.trim().toUpperCase().replace(/^RISE/,'DEE');return r.includes('-')?'':r;})(),promo_code:''}}});if(error)throw error;const existingAccount=Array.isArray(data?.user?.identities)&&data.user.identities.length===0;if(existingAccount){setMode('login');$('artistSessionLoading').hidden=true;$('authArea').hidden=false;$('resendVerification').hidden=false;status('authStatus','An account with this email already exists. Please sign in instead. If you have not verified your email yet, use “Resend verification email” to request a new link.');$('authStatus').setAttribute('tabindex','-1');$('authStatus').focus({preventScroll:true});}else if(data.session){await boot(data.session.user);}else{$('authForm').reset();setMode('login');$('artistSessionLoading').hidden=true;$('authArea').hidden=false;status('authStatus','Account created successfully. We sent a verification link to '+email+'. Open that email, click the verification link, then return here and sign in. If you do not see it, check your spam or junk folder.');$('authStatus').setAttribute('tabindex','-1');$('authStatus').focus({preventScroll:true});window.scrollTo({top:Math.max(0,$('authArea').getBoundingClientRect().top+window.scrollY-18),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});}}else{const gate=await db.rpc('dee_login_gate',{p_email:email});if(!gate.error&&gate.data&&gate.data.locked)throw new Error('Too many wrong passwords. Please wait '+(gate.data.minutes||15)+' minutes, then try again.');const {data,error}=await db.auth.signInWithPassword({email,password});if(error){try{const f=await db.rpc('dee_login_failed',{p_email:email});if(!f.error&&f.data&&f.data.locked)throw new Error('Too many wrong passwords. Please wait 15 minutes, then try again.');}catch(lockErr){if(lockErr&&/Too many/.test(lockErr.message))throw lockErr;}throw error;}try{await db.rpc('dee_login_ok',{p_email:email});}catch(_){}await boot(data.user);}}catch(err){const raw=String(err?.message||'');const friendly=accountStateMessage(raw)||(/MFA verification is disabled for TOTP/i.test(raw)?'Authenticator verification is currently disabled in Riseroom security settings. If this account still has an enrolled authenticator, its old factor must be removed from Supabase before sign-in or password recovery can complete. Please contact Riseroom support if you cannot access the account.':(deeSafeMsg(raw)||'Unable to continue. Please try again.'));status('authStatus',friendly);}finally{b.disabled=false;}});
$('resendVerification')?.addEventListener('click',async()=>{
 const email=$('authEmail').value.trim().toLowerCase(),button=$('resendVerification');
 if(!email){status('authStatus','Enter your email address first, then request a new verification link.');$('authEmail').focus();return;}
 button.disabled=true;status('authStatus','Sending a fresh verification email…');
 try{
  const {error}=await db.auth.resend({type:'signup',email,options:{emailRedirectTo:location.origin+location.pathname}});
  if(error)throw error;
  status('authStatus','If this account is still awaiting verification, a new link has been sent. Use the newest email only; older links may expire or become invalid.');
 }catch(err){status('authStatus',err.message||'We could not resend the verification email. Please try again later.');}
 finally{button.disabled=false;}
});
$('forgotPassword').addEventListener('click',()=>{const email=($('authEmail').value||'').trim().toLowerCase();location.href='artist-reset-password.html'+(email&&/^[^\s@]+@[^\s@]+$/.test(email)?'?email='+encodeURIComponent(email):'');});
let signingOut=false;
function resetPortalState(){
  clearTimeout(signOutCheckTimer);stopActivityLoop();stopSupportPoll();
  currentUser=null;account=null;bootedUserId=null;loginMfaChallenge=null;pendingTotpFactorId=null;activeArtistSupportConversation=null;lastActivityPing=0;
  for(const k of Object.keys(loadedAt))delete loadedAt[k];
  ['releaseForm','profileForm','promoPitchForm','artistPaidPlaylistPitchForm','artistSupportNewForm','artistSupportReplyForm','authForm'].forEach(id=>{const f=$(id);if(f&&f.reset)f.reset();});
  ['artistServicePromoCode','artistServiceNotes','mfaSetupCode','mfaSecret','loginMfaCode'].forEach(id=>{const n=$(id);if(n)n.value='';});
  ['submissionList','notificationList','paymentHistoryList','dealOpportunityList','promoPitchHistory','artistRecentActivity','apLatestSubmission','artistSupportList','artistSupportMessages','artistReferralList'].forEach(id=>{const n=$(id);if(n){n.replaceChildren();n.removeAttribute('aria-busy');}});
  ['artistStatSubmissions','artistStatReview','artistStatCredits','artistStatCompleted'].forEach(id=>{const n=$(id);if(n){n.textContent='—';n.dataset.val='0';n.classList.add('is-loading');}});
  ['artistDashboardStatus','profileStatus','releaseStatus','promoPitchStatus','artistPaidPitchStatus','artistServicePayStatus','artistServicePromoStatus','artistSupportStatus','artistSupportChatStatus','mfaStatus','loginMfaStatus','artistReferralStatus'].forEach(id=>status(id,''));
  $('artistSupportChat').hidden=true;$('artistSupportInbox').hidden=false;$('artistSupportNewForm').hidden=true;$('mfaSetupArea').hidden=true;$('loginMfaArea').hidden=true;
  const art=$('artworkPreview');if(art){if(art.dataset.objectUrl){URL.revokeObjectURL(art.dataset.objectUrl);delete art.dataset.objectUrl;}art.hidden=true;art.style.display='none';art.removeAttribute('src');}
  $('audioFileName').textContent='Choose the original audio file from your device.';$('artFileName').textContent='Choose the release artwork from your device.';
  $('artistOwnReferralCode').textContent='Preparing your code…';$('artistReferralCount').textContent='—';$('artistReferralState').textContent='Checking…';
  setUnread(0);
  try{history.replaceState(history.state,'',location.pathname+location.search.replace(/([?&])(artist_payment_return|tx_ref|transaction_id)=[^&]*/g,'$1').replace(/[?&]$/,''));}catch(_){}
  document.body.classList.remove('artist-tab-home');delete document.body.dataset.artistTab;
}
async function signOutArtist(){
  if(signingOut)return;signingOut=true;clearTimeout(signOutCheckTimer);
  const btn=$('headerSignOut');if(btn)btn.disabled=true;
  try{
    const {error}=await db.auth.signOut();
    if(error){status('artistDashboardStatus','Sign out could not be completed. Please check your connection and try again.');return;}
    try{if(currentUser?.id)sessionStorage.removeItem('dee-artist-login-alert:'+currentUser.id);}catch(_){}
    resetPortalState();
    $('artistSessionLoading').hidden=true;$('dashboard').hidden=true;$('authArea').hidden=false;$('artistSessionHeader').hidden=true;setMode(window.__rrJoin?'signup':'login');
    window.scrollTo(0,0);
  }catch(err){status('artistDashboardStatus','Sign out could not be completed. Please check your connection and try again.');}
  finally{signingOut=false;if(btn)btn.disabled=false;}
}
$('headerSignOut').addEventListener('click',signOutArtist);
$('copyArtistReferral').addEventListener('click',async()=>{
  const code=$('artistOwnReferralCode').textContent.trim();
  if(!code||code==='Preparing your code…'||code.startsWith('Referral setup')){status('artistReferralStatus','Your referral code is not available yet. The referral database migration must be applied first.');return;}
  try{await navigator.clipboard.writeText(code);status('artistReferralStatus','Referral code copied. Share it with an artist you invite.');}
  catch(_){const field=document.createElement('textarea');field.value=code;field.style.position='fixed';field.style.opacity='0';document.body.appendChild(field);field.select();const ok=document.execCommand('copy');field.remove();status('artistReferralStatus',ok?'Referral code copied.':'Copy was blocked by this browser. Please select and copy the code.');}
});

async function notifyArtistLogin(user, artist){
  if(window.DEE_LOGIN_ALERTS_ON!==true)return; // sign-in alert emails are off (daily email limit)
  if(!user?.id||!artist?.id||!user.email)return;
  const marker='dee-artist-login-alert:'+user.id;
  try{if(sessionStorage.getItem(marker))return;}catch(_){return;}
  // Set before invoking the function to prevent duplicate requests during rapid
  // auth-state callbacks or page reloads. A failed email never blocks sign-in.
  try{sessionStorage.setItem(marker,'queued');}catch(_){return;}
  const requestId=crypto.randomUUID();
  const {data,error}=await db.functions.invoke('dee-artist-login-notification',{
    body:{request_id:requestId}
  });
  if(error||!data?.success){
    console.warn('Artist login notification was not queued:',error?.message||data?.error||'Unknown error');
  }
}

async function completeGoogleArtistAccount(user){
  const providers=user?.app_metadata?.providers||[];
  const primaryProvider=user?.app_metadata?.provider||'';
  if(primaryProvider!=='google'&&!providers.includes('google'))return;
  status('authStatus','Preparing your Riseroom account…');
  const {data,error}=await db.rpc('dee_complete_google_artist_signup');
  if(error)throw error;
  if(!data?.success)throw new Error('Google sign-in completed, but your artist account could not be prepared. Please contact Riseroom support.');
}
async function requireLoginMfa(user){
  const {data,error}=await db.auth.mfa.getAuthenticatorAssuranceLevel();if(error)throw error;
  if(data?.nextLevel==='aal2'&&data?.currentLevel!=='aal2'){
    const {data:factors,error:factorError}=await db.auth.mfa.listFactors();if(factorError)throw factorError;
    const factor=(factors?.totp||[]).find(f=>f.status==='verified');if(!factor)throw new Error('Your account has MFA enabled but no verified authenticator is available. Contact Riseroom support.');
    const {data:challenge,error:challengeError}=await db.auth.mfa.challenge({factorId:factor.id});if(challengeError)throw challengeError;
    loginMfaChallenge={factorId:factor.id,challengeId:challenge.id};$('artistSessionLoading').hidden=true;$('authArea').hidden=false;$('loginMfaArea').hidden=false;status('loginMfaStatus','Enter the current code from your authenticator app.','info');$('loginMfaCode').focus();return false;
  }
  $('loginMfaArea').hidden=true;loginMfaChallenge=null;return true;
}
$('loginMfaCode').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();$('verifyLoginMfa').click();}});
$('loginMfaCode').addEventListener('input',e=>{e.target.value=e.target.value.replace(/\D/g,'').slice(0,6);});
$('verifyLoginMfa').addEventListener('click',async()=>{const code=$('loginMfaCode').value.trim(),b=$('verifyLoginMfa');if(b.disabled)return;if(!loginMfaChallenge){status('loginMfaStatus','Please sign in again to request a new verification code.');return;}if(!/^\d{6}$/.test(code)){status('loginMfaStatus','Enter the 6-digit authenticator code.');return;}b.disabled=true;status('loginMfaStatus','Verifying…');try{const {error}=await db.auth.mfa.verify({...loginMfaChallenge,code});if(error)throw error;loginMfaChallenge=null;$('loginMfaArea').hidden=true;const {data,error:userError}=await db.auth.getUser();if(userError)throw userError;await boot(data.user);}catch(err){status('loginMfaStatus',err.message||'Verification failed. Try the current code again.');}finally{b.disabled=false;}});
let bootPromise=null,bootPromiseUserId=null,bootedUserId=null,signOutCheckTimer=null;
// Activity heartbeat for the admin "last active" view. The RPC is added by a backend change that
// still needs approval, so until it exists this fails silently (one debug line, then stops trying).
let lastActivityPing=0,activityPingDisabled=false,activityTimer=null;
async function touchActivity(){
  if(activityPingDisabled||!currentUser||!account?.id||document.visibilityState==='hidden')return;
  const nowMs=Date.now();if(nowMs-lastActivityPing<4.5*60*1000)return;lastActivityPing=nowMs;
  try{
    const {error}=await db.rpc('dee_artist_touch_activity');
    if(error){
      // Stop only when the RPC does not exist yet; transient errors retry on the next tick.
      const missing=/PGRST202|42883|404/.test(String(error.code||''))||/could not find the function|does not exist/i.test(String(error.message||''));
      if(missing)activityPingDisabled=true;
      console.debug('Activity heartbeat unavailable:',error.code||error.message);
    }
  }catch(_){/* network blip: retry on the next tick */}
}
function startActivityLoop(){stopActivityLoop();activityTimer=setInterval(()=>{touchActivity();refreshUnread();},5*60*1000);}
function stopActivityLoop(){if(activityTimer){clearInterval(activityTimer);activityTimer=null;}}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){touchActivity();refreshUnread();}});
window.addEventListener('focus',()=>{touchActivity();});
window.addEventListener('online',()=>{touchActivity();});
const loadedAt={};
async function refreshUnread(){
  if(!currentUser||!account||document.visibilityState==='hidden')return;
  try{const {count,error}=await db.from('dee_artist_notifications').select('id',{count:'exact',head:true}).eq('auth_user_id',currentUser.id).is('read_at',null);if(!error&&typeof count==='number')setUnread(count);}catch(_){}
}

async function boot(user){
  if(!user?.id)return;
  window.__rrBootStage='checking account security';
  if(bootedUserId===user.id && account?.auth_user_id===user.id && !$('dashboard').hidden)return;
  if(bootPromise && bootPromiseUserId===user.id)return bootPromise;
  if(bootPromise && bootPromiseUserId!==user.id){try{await bootPromise;}catch(_){}}
  bootPromiseUserId=user.id;
  bootPromise=(async()=>{
    currentUser=user;
    window.__rrBootStage='checking sign-in security';
    if(!(await requireLoginMfa(user)))return;
    window.__rrBootStage='preparing your artist account';
    await completeGoogleArtistAccount(user);
    status('authStatus','Loading your artist account…');
    window.__rrBootStage='loading your artist profile';
    let data=null,error=null;
    // A newly-created profile or a brief mobile-network/RLS delay must not sign the artist out.
    for(let attempt=0;attempt<6;attempt++){
      const result=await db.from('dee_artist_accounts').select('*').eq('auth_user_id',user.id).maybeSingle();
      data=result.data;error=result.error;
      if(data)break;
      if(error && attempt===5)throw error;
      if(attempt<5)await new Promise(resolve=>setTimeout(resolve,500*(attempt+1)));
    }
    if(!data)throw new Error('Your artist profile is not ready yet. Please try again in a moment or contact Riseroom support.');
    // Register the first browser/device silently; require Turbo Verify before
    // granting access from a different device after one has already been trusted.
    window.__rrBootStage='checking this device';
    let deviceId='';
    try {
      deviceId=localStorage.getItem('dee_device_id')||'';
      if(!deviceId){deviceId=(crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random().toString(36).slice(2));localStorage.setItem('dee_device_id',deviceId);}
    } catch(_) { throw new Error('Riseroom could not identify this device securely. Enable site storage and sign in again.'); }
    const deviceCheck=await db.rpc('dee_turbo_device_check',{p_device_id:deviceId,p_user_agent:(navigator.userAgent||'').slice(0,300)});
    if(deviceCheck.error){
      console.error('Riseroom device check failed:',{code:deviceCheck.error.code,message:deviceCheck.error.message,details:deviceCheck.error.details,hint:deviceCheck.error.hint});
      throw new Error('Riseroom could not verify this browser. Check your connection and site storage, then select Retry. If it continues, contact support and mention device check.');
    }
    if(!deviceCheck.data || typeof deviceCheck.data!=='object') throw new Error('Riseroom received an incomplete device-security response. Select Retry.');
    // Face/camera verification has been removed. Device recognition still runs above.
    window.__rrBootStage='opening your artist dashboard';
    account=data;bootedUserId=user.id;lastActivityPing=0;document.dispatchEvent(new CustomEvent('dee:artist',{detail:{type:'account',account:data}}));touchActivity();startActivityLoop();
    // Send one login alert per authenticated browser-tab session. sessionStorage
    // survives a reload, so session restoration will not generate another email.
    // This runs only after the MFA gate and artist-profile lookup have succeeded.
    notifyArtistLogin(user, data).catch(err=>console.warn('Artist login email notification could not be queued:',err));
    $('artistSessionLoading').hidden=true;$('authArea').hidden=true;$('dashboard').hidden=false;$('artistSessionHeader').hidden=false;
    applyAccount(data,user);

    if(new URLSearchParams(location.search).get('artist_payment_return')==='1'){setTimeout(()=>{showTab('payments',{user:true,quiet:true});handleArtistPaymentReturn()},250)}


    $('artistOwnReferralCode').textContent=data.referral_code?String(data.referral_code).replace(/^DEE/i,'RISE'):'Referral setup pending';
    fillProfile(data);$('promoArtistName').value=data.display_name||'';const paidPitchName=$('artistPaidPitchName');if(paidPitchName)paidPitchName.value=data.display_name||'';
    // Restore the artist's last selected portal section first.
    // A stale ?tab=payments query must never override a newer #tab-* selection.
    const requestedTab=new URLSearchParams(location.search).get('tab');
    const hashTab=location.hash.startsWith('#tab-')?decodeURIComponent(location.hash.slice(5)):'';
    const initialTab=hashTab||requestedTab;
    const validInitialTab=initialTab&&document.getElementById('tab-'+initialTab)?initialTab:'home';
    showTab(validInitialTab,{silent:true});
    // Dashboard becomes usable immediately; independent data panels load without blocking the page.
    const jobs=[['submissions',loadSubmissions,'subs'],['notifications',loadNotifications,'notif'],['payments',loadPaymentHistory,'pay'],['opportunities',loadDealOpportunities,'opp'],['referrals',loadArtistReferralSummary],['promotion',()=>claimFoundingPromotion(user)],['playlist history',loadPromoPitchHistory],['service catalogue',loadArtistServiceCatalog]];
    for(const [label,job,key] of jobs){
      if(key)loadedAt[key]=Date.now();
      Promise.resolve().then(job).catch(err=>{console.warn('Artist portal '+label+' could not load:',err);});
    }
  })();
  const activeBoot=bootPromise;
  try{return await activeBoot;}finally{if(bootPromise===activeBoot){bootPromise=null;bootPromiseUserId=null;}}
}
function renderVerifiedBadge(host,isVerified,tier,joined){
  const T={gold:['Riseroom artist','Artist on Riseroom'],green:['Verified artist','Verified by Riseroom'],blue:['Top regular artist','Regular Riseroom artist']};
  const t=String(tier||'gold').toLowerCase();const k=T[t]?t:'gold';
  const b=document.createElement('span');b.id='artistVerificationBadge';b.className='artist-verified-badge';b.dataset.tier=k;const jd=joined?new Date(joined):null,yrs=jd&&!isNaN(jd)?(Date.now()-jd.getTime())/(365.25*864e5):0;if(yrs>=1){b.dataset.style='diamond';b.title=T[k][1]+' · 1+ year on Riseroom';}else b.title=T[k][1];b.setAttribute('aria-label',T[k][0]);
  b.innerHTML='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 10.3 8.2 13.5 15.2 6.5"/></svg>';b.hidden=!isVerified||t==='none';host.append(' ',b);
}
function setChip(id,text,tone){const c=$(id);if(!c)return;c.hidden=!text;c.textContent=text||'';if(tone)c.dataset.tone=tone;}
const COMPLETE_ITEMS=[['Artist name','display_name','profileName'],['Country','country','profileCountry'],['Phone number','phone','profilePhone'],['Main genre','genre','profileGenre'],['Artist biography','bio','profileBio'],['A music link (Spotify, Apple Music, Audiomack or YouTube)',['spotify_url','apple_music_url','audiomack_url','youtube_url'],'profileSpotify'],['A social link (Instagram, TikTok or website)',['instagram_url','tiktok_url','website_url'],'profileInstagram']];
function renderCompleteness(a){
  const list=$('apChecklist'),ring=$('apRing');if(!list||!ring)return;
  list.replaceChildren();let done=0;
  for(const [label,key,field] of COMPLETE_ITEMS){
    const keys=Array.isArray(key)?key:[key];const ok=keys.some(k=>String(a?.[k]||'').trim().length>0);if(ok)done++;
    const li=mk('li',ok?'is-done':'');const dot=mk('span','ap-check');dot.append(icon('check'));li.append(dot);
    li.append(mk('span','ap-check-label',label));
    if(!ok){const b=mk('button','ap-link-btn','Add');b.type='button';b.setAttribute('aria-label','Add: '+label);b.addEventListener('click',()=>{showTab('profile',{user:true,quiet:true});setTimeout(()=>{const f=$(field);if(f)f.focus();},60);});li.append(b);}
    list.append(li);
  }
  const pct=Math.round(done/COMPLETE_ITEMS.length*100);
  ring.style.setProperty('--pct',String(pct));ring.setAttribute('aria-label','Profile '+pct+' percent complete');
  const t=$('apRingText');if(t)countUp(t,pct,{suffix:'%',dur:900});
  const hint=$('apCompHint');if(hint)hint.textContent=pct===100?'Your profile is complete. Nice work.':(COMPLETE_ITEMS.length-done)+' more '+((COMPLETE_ITEMS.length-done)===1?'step':'steps')+' to finish your profile.';
}
function applyAccount(data,user){
  const name=data.display_name||'Artist';
  $('headerArtistName').textContent=data.display_name||'Artist account';
  $('headerArtistEmail').textContent=data.email||user?.email||'';
  ['headerAvatar','heroAvatar'].forEach(id=>{const n=$(id);if(n)n.textContent=initials(data.display_name);});
  const h=$('artistHomeWelcome');let hour=12;try{hour=Number(new Intl.DateTimeFormat('en-GB',{hour:'numeric',hour12:false,timeZone:'Africa/Lagos'}).format(new Date()));}catch(_){}const part=hour<12?'Good morning':hour<17?'Good afternoon':'Good evening';h.replaceChildren(document.createTextNode(part+', '),mk('span','ap-name',name));
  const blockedAccount=/suspend|block|disabled|banned|reject|closed|delet/.test(String(data.status||data.account_status||'').toLowerCase());
  const isArtistVerified=!blockedAccount||data.is_verified===true||data.verified===true||String(data.verification_status||'').toLowerCase()==='verified'||Boolean(data.verified_at||data.artist_verified_at);
  renderVerifiedBadge(h,isArtistVerified,data.badge_tier,data.created_at);
  const raw=String(data.status||data.account_status||'active').toLowerCase().replaceAll('_',' ');
  const tone=/suspend|block|disabled|banned|reject|closed|delet/.test(raw)?'bad':/pending|review|unverified|new/.test(raw)?'gold':'ok';
  setChip('artistAccountStatus',isArtistVerified?'Verified artist':raw.charAt(0).toUpperCase()+raw.slice(1)+' account',isArtistVerified?'ok':tone);
  const confirmed=Boolean(user?.email_confirmed_at||user?.confirmed_at);
  setChip('artistEmailChip',confirmed?'Email verified':'Email not verified',confirmed?'ok':'gold');
  const since=data.created_at?new Date(data.created_at):null;
  setChip('artistSinceChip',since&&!isNaN(since)?'Member since '+since.toLocaleDateString('en-NG',{month:'short',year:'numeric',timeZone:'Africa/Lagos'}):'','ok');
  renderCompleteness(data);
}
function fillProfile(a){const map={profileName:'display_name',profilePhone:'phone',profileCountry:'country',profileGenre:'genre',profileBio:'bio',profileInstagram:'instagram_url',profileSpotify:'spotify_url',profileApple:'apple_music_url',profileAudiomack:'audiomack_url',profileYoutube:'youtube_url',profileTiktok:'tiktok_url',profileWebsite:'website_url'};Object.entries(map).forEach(([id,key])=>$(id).value=a[key]||'');}
async function loadArtistReferralSummary(){
  const count=$('artistReferralCount'),state=$('artistReferralState'),list=$('artistReferralList');
  if(!count||!state||!list)return;
  count.textContent='—';state.textContent='Checking…';
  const {data,error}=await db.rpc('dee_artist_my_referral_summary');
  if(error||!currentUser){state.textContent='Temporarily unavailable';list.textContent='Referral information is temporarily unavailable. You can still use the rest of Riseroom.';return;}
  const summary=Object.assign({},data||{},{total_referrals:Number((data&&data.signed_up)||0),referral_active:true});count.textContent=String(Number(summary.total_referrals||0));
  state.textContent=summary.referral_active===false?'Inactive':'Active';
  if(summary.referral_code)$('artistOwnReferralCode').textContent=String(summary.referral_code).replace(/^DEE/i,'RISE');
  list.replaceChildren();
  const rows=Array.isArray(summary.referrals)?summary.referrals:[];
  if(!rows.length){const empty=document.createElement('p');empty.className='p-small';empty.textContent=summary.total_referrals?(summary.total_referrals+' artist(s) joined with your code.'):'No successful referrals yet. Share your code with an artist who is creating a new Riseroom account.';list.append(empty);return;}
  rows.slice(0,8).forEach(r=>{const item=document.createElement('div');item.className='artist-referral-row';const name=document.createElement('strong');name.textContent=r.referred_artist_name||r.artist_name||'Artist';const date=document.createElement('span');const joined=r.created_at||r.joined_at;date.textContent=joined?'Joined '+new Date(joined).toLocaleDateString('en-NG',{day:'numeric',month:'short',year:'numeric',timeZone:'Africa/Lagos'}):'Joined';item.append(name,date);list.append(item);});
}
$('profileForm').addEventListener('submit',async e=>{e.preventDefault();const b=$('saveProfile');b.disabled=true;status('profileStatus','Saving profile…');const fields={display_name:$('profileName').value.trim(),phone:$('profilePhone').value.trim()||null,country:$('profileCountry').value.trim(),genre:$('profileGenre').value.trim()||null,bio:$('profileBio').value.trim()||null,instagram_url:$('profileInstagram').value.trim()||null,spotify_url:$('profileSpotify').value.trim()||null,apple_music_url:$('profileApple').value.trim()||null,audiomack_url:$('profileAudiomack').value.trim()||null,youtube_url:$('profileYoutube').value.trim()||null,tiktok_url:$('profileTiktok').value.trim()||null,website_url:$('profileWebsite').value.trim()||null};try{const {data,error}=await db.from('dee_artist_accounts').update(fields).eq('auth_user_id',currentUser.id).select().single();if(error)throw error;account=data;applyAccount(data,currentUser);$('promoArtistName').value=$('promoArtistName').value||data.display_name||'';if(data.referral_code)$('artistOwnReferralCode').textContent=data.referral_code;status('profileStatus','Profile saved.');}catch(err){status('profileStatus',err.message||'Could not save profile.');}finally{b.disabled=false;}});
const cleanName=n=>n.normalize('NFKD').replace(/[^a-zA-Z0-9._-]/g,'-').slice(-100)||'upload';
// Upload with a real progress bar (percent and MB). Falls back to the normal upload if this way isn't possible.
const UPP={size:{},done:{}};
function upPaint(){const tot=Object.values(UPP.size).reduce((a,b)=>a+b,0),dn=Object.values(UPP.done).reduce((a,b)=>a+b,0);if(!tot||!window.DeeUploadOverlay)return;const pct=Math.min(100,Math.round(dn/tot*100));try{window.DeeUploadOverlay.progress(pct);const el=document.getElementById('deeUpS');const mb=x=>(x/1048576).toFixed(1);if(el)el.textContent=pct+'% done · '+mb(dn)+' of '+mb(tot)+' MB. Keep this page open.';}catch(_){}}
async function upWithProgress(path,file,ctype){
 try{
  const {data:s}=await db.auth.getSession();const tk=s&&s.session&&s.session.access_token;
  if(!tk||!window.XMLHttpRequest||!window.DEE_SUPABASE_URL)throw new Error('fallback');
  if(Object.keys(UPP.size).every(k=>UPP.done[k]>=UPP.size[k])){UPP.size={};UPP.done={};}
  UPP.size[path]=file.size;UPP.done[path]=0;upPaint();
  return await new Promise(res=>{
   const x=new XMLHttpRequest();
   x.open('POST',window.DEE_SUPABASE_URL+'/storage/v1/object/dee-artist-portal/'+path.split('/').map(encodeURIComponent).join('/'));
   x.setRequestHeader('Authorization','Bearer '+tk);x.setRequestHeader('apikey',window.DEE_SUPABASE_ANON_KEY);
   x.setRequestHeader('x-upsert','false');x.setRequestHeader('Content-Type',ctype);x.setRequestHeader('cache-control','max-age=3600');
   x.upload.onprogress=e=>{if(e.lengthComputable){UPP.done[path]=e.loaded;upPaint();}};
   x.onload=()=>{if(x.status>=200&&x.status<300){UPP.done[path]=file.size;upPaint();res({error:null});}else{let m='';try{const j=JSON.parse(x.responseText);m=j.message||j.error||'';}catch(_){m=x.statusText||'';}UPP.done[path]=UPP.size[path];res({error:{message:m||('upload failed ('+x.status+')')}});}};
   x.onerror=()=>{UPP.done[path]=UPP.size[path];res({error:{message:'network error'}});};
   x.ontimeout=()=>{UPP.done[path]=UPP.size[path];res({error:{message:'timed out'}});};
   x.send(file);
  });
 }catch(_){return await db.storage.from('dee-artist-portal').upload(path,file,{upsert:false,contentType:ctype});}
}
async function uploadFile(file,kind){if(!file)throw new Error('Choose both the song file and cover artwork.');const isAudio=kind==='audio';if(!isAudio&&window.DeeImageFix)file=await window.DeeImageFix.fix(file,{maxBytes:8*1024*1024});const allowed=isAudio?['audio/mpeg','audio/wav','audio/x-wav','audio/mp4','audio/x-m4a']:['image/jpeg','image/jpg','image/png','image/webp'];const ext=(file.name.split('.').pop()||'').toLowerCase();const allowedExt=isAudio?['mp3','wav','m4a']:['jpg','jpeg','png','webp'];const max=isAudio?50*1024*1024:8*1024*1024;if(file.size>max)throw new Error((isAudio?'Song file':'Artwork')+' exceeds the '+(isAudio?'50 MB':'8 MB')+' limit.');if(file.size<=0)throw new Error('The '+kind+' file is empty.');if(!allowedExt.includes(ext)||(!isAudio&&file.type&&!allowed.includes(file.type)))throw new Error('Unsupported '+kind+' format.');const path=currentUser.id+'/'+crypto.randomUUID()+'-'+cleanName(file.name);let error=null;for(let attempt=1;attempt<=3;attempt++){const ctype=isAudio?({mp3:'audio/mpeg',wav:'audio/wav',m4a:'audio/mp4'}[ext]||file.type||'audio/mpeg'):({jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp'}[ext]||file.type||'image/jpeg');const r=await upWithProgress(path,file,ctype);error=r.error;if(!error)break;if(!/load failed|failed to fetch|network|timed? ?out|aborted/i.test(String(error.message||'')))break;await new Promise(res=>setTimeout(res,800*attempt));}if(error)throw new Error('Could not upload '+kind+': '+error.message+'. Check your connection and try again.');return path;}
const audioInput=$('audioFile'),artInput=$('artFile');
audioInput.addEventListener('change',()=>{$('audioFileName').textContent=audioInput.files?.[0]?audioInput.files[0].name+' · '+(audioInput.files[0].size/1024/1024).toFixed(1)+' MB':'Choose the original audio file from your device.';});
artInput.addEventListener('change',()=>{const file=artInput.files?.[0],preview=$('artworkPreview');$('artFileName').textContent=file?file.name+' · '+(file.size/1024/1024).toFixed(1)+' MB':'Choose the release artwork from your device.';if(preview.dataset.objectUrl)URL.revokeObjectURL(preview.dataset.objectUrl);if(file){const objectUrl=URL.createObjectURL(file);preview.src=objectUrl;preview.dataset.objectUrl=objectUrl;preview.hidden=false;preview.style.display='block';}else{preview.hidden=true;preview.style.display='none';}});
const releaseTypeSel=$('releaseType');
const showEl=(id,on)=>{const el=$(id);if(!el)return;el.hidden=!on;el.style.display=on?'':'none';};
function applyReleaseType(){const album=releaseTypeSel.value==='album';showEl('albumNameField',album);showEl('albumAudioField',album);showEl('singleAudioField',!album);showEl('songTitleField',!album);$('songTitle').required=!album;audioInput.required=!album;$('albumTitle').required=album;$('albumAudioFiles').required=album;$('artistFeeLabel').textContent=album?'Album submission fee (up to 4 songs)':'Artist submission fee';$('artistFeeAmt').textContent=album?'₦5,000':'₦1,500';const tot=album?'₦5,050':'₦1,550';$('artistTotal').textContent=tot;$('artistBtnTotal').textContent=tot;}
releaseTypeSel.addEventListener('change',applyReleaseType);
const albumPicked=[];
const albumNamesText=()=>{const n=albumPicked.length;return n?n+' song'+(n===1?'':'s')+' selected: '+albumPicked.map(f=>f.name).join(', ')+(n<4?'. Tap Add more songs to add up to '+(4-n)+' more.':'. The album is full (4 songs).'):'Track titles start from the file names. Tap a title to change it.';};
function renderAlbumList(){const ol=$('albumList');if(!ol)return;ol.innerHTML='';albumPicked.forEach((f,i)=>{const li=document.createElement('li');li.style.cssText='display:flex;align-items:center;gap:10px;padding:10px 12px;border:1px solid rgba(216,180,90,.3);border-radius:12px;background:rgba(30,44,59,.7)';const num=document.createElement('span');num.textContent=String(i+1);num.style.cssText='width:22px;text-align:center;color:#d9b65d;font-weight:700;flex:0 0 22px';const txt=document.createElement('span');txt.style.cssText='flex:1;min-width:0;display:grid;gap:2px';const title=document.createElement('input');title.type='text';title.maxLength=180;title.value=f.trackTitle||'';title.placeholder='Track '+(i+1);title.setAttribute('aria-label','Title for track '+(i+1));title.style.cssText='width:100%;min-width:0;padding:8px 10px;border-radius:10px;border:1px solid rgba(216,180,90,.35);background:#101820;color:#fff;font:inherit;font-weight:500';title.oninput=()=>{f.trackTitle=title.value;};const file=document.createElement('small');file.style.cssText='opacity:.7;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';file.textContent=f.name;txt.append(title,file);const rm=document.createElement('button');rm.type='button';rm.textContent='✕';rm.setAttribute('aria-label','Remove '+f.name);rm.style.cssText='flex:0 0 auto;width:34px;height:34px;border-radius:50%;border:1px solid rgba(216,180,90,.5);background:transparent;color:#f0d68a;cursor:pointer';rm.onclick=()=>{albumPicked.splice(i,1);setAlbumPicked();};li.append(num,txt,rm);ol.append(li);});}
function setAlbumPicked(){const inp=$('albumAudioFiles');const dt=new DataTransfer();albumPicked.forEach(f=>dt.items.add(f));inp.files=dt.files;$('albumAudioNames').textContent=albumNamesText();renderAlbumList();}
$('releaseForm').addEventListener('reset',()=>{albumPicked.length=0;renderAlbumList();setTimeout(applyReleaseType,0);});
$('albumAudioFiles').addEventListener('change',()=>{const picked=[...$('albumAudioFiles').files];let skipped=0;picked.forEach(f=>{if(albumPicked.length>=4){skipped++;return;}if(!albumPicked.some(x=>x.name===f.name&&x.size===f.size)){f.trackTitle=f.name.replace(/\.[^.]+$/,'').trim();albumPicked.push(f);}});setAlbumPicked();if(skipped)status('releaseStatus','An album holds up to 4 songs. '+skipped+' file'+(skipped===1?' was':'s were')+' not added.');});
$('albumClear').addEventListener('click',()=>{albumPicked.length=0;setAlbumPicked();});
applyReleaseType();
$('releaseForm').addEventListener('submit',async e=>{e.preventDefault();const button=$('submitRelease'),audioFile=audioInput.files?.[0],artFile=artInput.files?.[0];const isAlbumSel=releaseTypeSel.value==='album',albumFiles=[...($('albumAudioFiles').files||[])];if(isAlbumSel?(!albumFiles.length||albumFiles.length>4||!$('albumTitle').value.trim()):!audioFile){status('releaseStatus',isAlbumSel?'Add an album title and 1 to 4 song files.':'Please choose your song file.');return;}if(!artFile){status('releaseStatus','Please choose cover artwork.');return;}if(!$('rightsCheck').checked){status('releaseStatus','Confirm that you own or control the rights to this music before continuing.');return;}if(!$('artistPaymentTerms').checked){status('releaseStatus','Please accept the payment terms before continuing.');return;}if(!currentUser||!account?.id){status('releaseStatus','Your artist session could not be confirmed. Sign in again before paying.');return;}const url=window.DEE_SUPABASE_URL,key=window.DEE_SUPABASE_ANON_KEY;if(!url||!key){status('releaseStatus','Secure payment is not configured. Please contact Riseroom support.');return;}const socialLinks=[['audiomack','socAm'],['youtube','socYt'],['spotify','socSp']].map(([t,id])=>({type:t,url:($(id)?.value||'').trim()})).filter(x=>x.url).slice(0,3);if(socialLinks.some(x=>!/^https:\/\//i.test(x.url))){status('releaseStatus','Your links must start with https://');return;}const subtotal=isAlbumSel?5000:1500,fee=50;const linkOn=false;const promoLinks=linkOn?[...document.querySelectorAll('#linkAddonFields .link-row')].map(r=>({platform:r.querySelector('.linkPlatform').value,url:r.querySelector('.linkUrl').value.trim()})).filter(x=>x.platform&&x.url):[];const addon=0;const total=subtotal+fee+addon;const title=(isAlbumSel?$('albumTitle').value:$('songTitle').value).trim();const tracks=isAlbumSel?albumFiles:[audioFile];const trackTitle=f=>((f.trackTitle!=null?f.trackTitle:f.name.replace(/\.[^.]+$/,'')).replace(/[\r\n]+/g,' ').trim().slice(0,180))||'Track';button.disabled=true;try{status('releaseStatus','Uploading your song and artwork securely…');const [audioPaths,artworkPath]=await Promise.all([Promise.all(tracks.map(f=>uploadFile(f,'audio'))),uploadFile(artFile,'artwork')]);const audioPath=audioPaths[0];const details=[`Artist portal release submission`,`Artist account: ${account.id}`,`Auth user: ${currentUser.id}`,`Artist: ${account.display_name||'Artist'}`,`Song: ${title}`,`Genre: ${$('releaseGenre').value.trim()}`,`Preferred release date: ${$('releaseDate').value||'Not specified'}`,...(isAlbumSel?[`Release type: Album`,`Album: ${title}`]:[`Release type: Single`]),...tracks.flatMap((f,i)=>[`Track title: ${isAlbumSel?trackTitle(f):title}`,`Audio storage path: ${audioPaths[i]}`]),`Artwork storage path: ${artworkPath}`,`Audio filename: ${tracks.map(f=>f.name).join(', ')}`,`Artwork filename: ${artFile.name}`,`Review notes: ${$('releaseNotes').value.trim()||'None'}`,`Artist links: ${socialLinks.map(x=>x.type+' '+x.url).join(', ')||'None'}`].join('\n');status('releaseStatus','Files uploaded. Connecting to secure Flutterwave checkout…');const {data:sessionData,error:sessionError}=await db.auth.getSession();if(sessionError)throw sessionError;const accessToken=sessionData?.session?.access_token;if(!accessToken)throw new Error('Your secure artist session expired. Sign in again before payment.');const controller=new AbortController();const checkoutTimeout=setTimeout(()=>controller.abort(),20000);let response;try{response=await fetch(`${url.replace(/\/$/,'')}/functions/v1/flutterwave-initialize`,{method:'POST',headers:{'Content-Type':'application/json','apikey':key,'Authorization':`Bearer ${accessToken}`},body:JSON.stringify({name:account.display_name||currentUser.user_metadata?.display_name||'DEE RECORDS Artist',email:currentUser.email||account.email,artist_email:currentUser.email||account.email,artist_account_id:account.id,artist_user_id:currentUser.id,source:'artist_portal',country:account.country||'Nigeria',phone:account.phone||'',service:'Artist Submission',service_name:'Artist Submission',service_slug:isAlbumSel?'artist-album-submission':'artist-submission',package:'Music submission',package_name:'Music submission',custom_amount:subtotal,package_amount:subtotal,service_fee:fee,total_amount:total,currency:'NGN',song_title:title,rights_confirmed:$('rightsCheck').checked===true,genre:$('releaseGenre').value.trim(),release_date:$('releaseDate').value||null,private_listening_link:null,notes:$('releaseNotes').value.trim()||null,audio_path:audioPath,artwork_path:artworkPath,audio_filename:tracks[0].name,artwork_filename:artFile.name,details,payment_agreement_accepted:true,promo_links:promoLinks,social_links:socialLinks,payment_agreement_version:'DEE-PAYMENT-TERMS-2026-11-03-v1'}),signal:controller.signal});}finally{clearTimeout(checkoutTimeout)}const raw=await response.text();let data={};try{data=raw?JSON.parse(raw):{}}catch(_){data={error:raw||'Payment server returned an unreadable response.'}}if(!response.ok)throw new Error(data.error||data.message||`Payment server returned HTTP ${response.status}.`);const checkoutUrl=data.checkout_url||data.payment_link||data.link||data.data?.link||data.data?.checkout_url||data.data?.payment_link,reference=data.tx_ref||data.reference||data.data?.tx_ref||data.data?.reference;if(!checkoutUrl||!reference)throw new Error(data.error||data.message||'Payment server did not return a valid Flutterwave checkout link.');const parsedCheckout=new URL(checkoutUrl);if(parsedCheckout.protocol!=='https:'||!/(flutterwave\.com|ravepay\.co)/i.test(parsedCheckout.hostname))throw new Error('Payment server returned an unrecognised checkout address. Please contact Riseroom support.');try{sessionStorage.setItem('dee-last-order',reference);sessionStorage.setItem('dee-artist-release-pending',JSON.stringify({reference,artistAccountId:account.id,songTitle:title,audioPath,artworkPath,createdAt:new Date().toISOString()}));}catch(_){}status('releaseStatus','Your files are uploaded. Opening TURBO Pay for the ₦'+total.toLocaleString('en-NG')+' payment…');if(!(window.TurboPay&&window.TurboPay.open({reference:reference,link:checkoutUrl})))window.location.assign(checkoutUrl);}catch(err){status('releaseStatus',(err?.name==='AbortError'?'Flutterwave checkout took too long to respond. Your files may already be uploaded; check your submission history before retrying.':(/^(load failed|failed to fetch|networkerror)/i.test(err?.message||'')?'We could not reach the secure payment server, so you have not been charged.':(err?.message||'Submission preparation failed.')))+' Your uploaded files may remain saved securely. Check your submission history before retrying to avoid duplicate uploads.');button.disabled=false;}});
async function signed(path){if(!path)return null;const {data,error}=await db.storage.from('dee-artist-portal').createSignedUrl(path,900);return error?null:data?.signedUrl||null;}

// Visual progress for a submission: submitted -> in review -> decision.
function submissionSteps(status){
  const s=String(status||'submitted').toLowerCase();
  const done=['approved','accepted','completed','published','paid'].includes(s),bad=['rejected','failed','declined','cancelled'].includes(s);
  const review=['under_review','processing','awaiting_information','changes_requested','payment_pending','awaiting_payment','pending'].includes(s);
  const idx=done||bad?2:review?1:0;
  const labels=['Received','In review',bad?'Not selected':done?'Decision made':'Decision'];
  const ol=document.createElement('ol');ol.className='ap-steps'+(bad?' is-bad':'');ol.setAttribute('aria-label','Submission progress');
  labels.forEach((t,i)=>{const li=document.createElement('li');li.textContent=t;li.className=i<idx||(i===idx&&(done||bad))?'is-done':i===idx?'is-now':'';if(i===idx)li.setAttribute('aria-current','step');ol.append(li);});
  return ol;
}
async function getAllPitches(){
 const [promo,paid]=await Promise.all([
  db.from('dee_artist_promo_pitch_submissions').select('id,song_title,status,created_at,genre,target_playlist').eq('auth_user_id',currentUser.id).order('created_at',{ascending:false}),
  db.rpc('dee_artist_get_my_paid_pitches')
 ]);
 const paidRows=(paid?.data||[]).map(r=>({id:'paid-'+r.id,song_title:r.song_title,status:r.payment_status==='paid'?(r.status||'new'):'awaiting_payment',created_at:r.created_at,genre:r.genre,target_playlist:r.target_playlist}));
 const rows=[...(promo.data||[]),...paidRows].sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at)));
 return {data:rows,error:promo.error||paid?.error||null};
}
let subsSeq=0;
async function loadSubmissions(){
 const box=$('submissionList');if(!box)return;const seq=++subsSeq;skeleton(box,2);skeleton($('apLatestSubmission'),1);
 const [musicResult,promoResult,paymentResult,notificationResult,likeResult]=await Promise.all([
  db.from('dee_artist_portal_submissions').select('id,song_title,genre,release_date,status,created_at,updated_at,album_title,track_no').eq('auth_user_id',currentUser.id).order('created_at',{ascending:false}),
  getAllPitches(),
  db.rpc('dee_artist_get_my_payment_history'),
  db.from('dee_artist_notifications').select('id,title,message,read_at,created_at,submission_id').eq('auth_user_id',currentUser.id).order('created_at',{ascending:false}).limit(50),
  db.rpc('dee_my_song_like_counts')
 ]);
 const likeMap=Object.fromEntries((Array.isArray(likeResult?.data)?likeResult.data:[]).map(x=>[String(x.song_id),Number(x.likes)||0]));
 if(seq!==subsSeq||!currentUser)return;
 const rows=[],activityRows=[];
 if(!musicResult.error)(musicResult.data||[]).forEach(r=>{const item={kind:'Music release',id:r.id,title:r.song_title||'Untitled release',status:r.status||'submitted',created_at:r.created_at,updated_at:r.updated_at,genre:r.genre,album_title:r.album_title||null,track_no:r.track_no,detail:(r.release_date?'Preferred release date: '+r.release_date:'Submitted for DEE RECORDS review')+' · ♥ '+(likeMap[String(r.id)]||0)+' like'+((likeMap[String(r.id)]||0)===1?'':'s')};rows.push(item);activityRows.push(item);});
 if(!promoResult.error)(promoResult.data||[]).forEach(r=>{const item={kind:String(r.id).startsWith('paid-')?'Paid playlist pitch':'Free playlist pitch',id:r.id,title:r.song_title||'Untitled playlist pitch',status:r.status||'submitted',created_at:r.created_at,updated_at:r.updated_at,genre:r.genre,detail:r.target_playlist?'Preferred playlist: '+r.target_playlist:'Promotional submission'};rows.push(item);activityRows.push(item);});
 const paymentRows=Array.isArray(paymentResult.data)?paymentResult.data:(Array.isArray(paymentResult.data?.orders)?paymentResult.data.orders:[]);
 paymentRows.filter(r=>/playlist\s*pitch/i.test(String(r.service||''))).forEach(r=>{const item={kind:'Paid playlist pitch',id:r.id||r.reference,title:r.song_title||r.service||'Playlist pitch',status:r.payment_status||'payment_pending',created_at:r.created_at||r.paid_at||r.ordered_at,updated_at:r.updated_at,reference:r.reference,amount_kobo:r.amount_kobo,detail:r.reference?'Payment reference: '+r.reference:'Playlist pitching order'};rows.push(item);activityRows.push(item);});
 if(!notificationResult.error)(notificationResult.data||[]).forEach(n=>activityRows.push({kind:'Update',id:n.id,title:n.title||'Submission update',status:n.read_at?'read':'new',created_at:n.created_at,detail:n.message||'There is an update to your artist account.',notification:true}));
 rows.sort((a,b)=>new Date(b.created_at||0)-new Date(a.created_at||0));
 activityRows.sort((a,b)=>new Date(b.created_at||0)-new Date(a.created_at||0));
 const total=rows.length,pending=rows.filter(r=>['submitted','under_review','pending','processing','payment_pending','awaiting_payment'].includes(String(r.status||'').toLowerCase())).length;
 countUp($('artistStatSubmissions'),total,{pad:2});countUp($('artistStatReview'),pending,{pad:2});
 // Home "Next step" card: the one thing this artist should do next.
 try{const ns=document.getElementById('apNextStep');if(ns){const waiting=rows.filter(r=>String(r.status||'').toLowerCase()==='awaiting_payment');const msg=ns.querySelector('[data-next-text]');if(waiting.length){msg.textContent='Complete payment for "'+(waiting[0].song_title||waiting[0].title||'your submission')+'" to start review.';}else if(pending){msg.textContent='You have '+pending+' submission'+(pending===1?'':'s')+' in review. We will update you here.';}else{msg.textContent='Nothing needs your attention right now.';}ns.hidden=false;}}catch(_){}
 const recent=$('artistRecentActivity');if(recent){recent.replaceChildren();if(!activityRows.length){if(musicResult.error&&promoResult.error&&paymentResult.error&&notificationResult.error)setFail(recent,'Your recent activity is temporarily unavailable. Please try again shortly.',loadSubmissions);else setEmpty(recent,'No activity yet','Your submissions and account updates will appear here.',{tab:'submit',label:'Submit your first song',icon:'music'});}else{activityRows.slice(0,4).forEach(r=>{const row=document.createElement('div');row.className='artist-recent-row';const title=document.createElement('strong');title.textContent=r.title;const meta=document.createElement('span');meta.className='artist-recent-meta';const when=fmtDT(r.created_at);meta.textContent=[r.kind,prettyStatus(r.status),when].filter(Boolean).join(' · ');row.dataset.tone=toneOf(r.status);row.append(title,meta);if(r.detail){const detail=document.createElement('span');detail.className='p-small artist-recent-detail';detail.textContent=r.detail;row.append(detail);}recent.append(row);});}}
 if(!rows.length){if(musicResult.error&&promoResult.error&&paymentResult.error){setFail(box,'Your submission history is temporarily unavailable. Please refresh shortly.',loadSubmissions);setFail($('apLatestSubmission'),'Your latest submission is temporarily unavailable.',loadSubmissions);}else{setEmpty(box,'No submissions yet','Upload your first song and artwork for the DEE RECORDS team to review.',{tab:'submit',label:'Submit a release',icon:'music'});setEmpty($('apLatestSubmission'),'Nothing submitted yet','Your newest submission and its progress will show here.',{tab:'submit',label:'Submit a release',icon:'upload'});}countUp($('artistStatSubmissions'),0,{pad:2});countUp($('artistStatReview'),0,{pad:2});}
 else{
  box.replaceChildren();box.removeAttribute('aria-busy');
  document.dispatchEvent(new CustomEvent('dee:artist',{detail:{type:'submissions',total:rows.length,pending}}));
  renderLatest(rows[0]);
  const albumGroups=new Map();
 // Album tracks sit together under one collapsible header; each track keeps its own Edit and Artwork buttons.
 const albumGroup=name=>{
   if(albumGroups.has(name))return albumGroups.get(name);
   const wrap=document.createElement('section');wrap.className='ap-album-group';wrap.style.cssText='display:grid;gap:10px';
   const head=document.createElement('button');head.type='button';head.className='p-card ap-album-head';head.style.cssText='display:grid;gap:8px;text-align:left;width:100%;cursor:pointer;color:inherit;font:inherit';
   const list=document.createElement('div');list.className='ap-album-tracks';list.hidden=true;list.style.cssText='display:grid;gap:10px;padding-left:10px;border-left:2px solid rgba(216,180,90,.35)';
   const g={name,head,list,count:0,statuses:[],refresh(){
     const st=[...new Set(g.statuses)];const done=g.statuses.filter(s=>s==='approved'||s==='published').length;
     const el=(tag,text,cls)=>{const x=document.createElement(tag);x.textContent=text;if(cls)x.className=cls;return x;};
     const top=document.createElement('div');top.style.cssText='display:flex;justify-content:space-between;gap:10px;align-items:center;flex-wrap:wrap';
     const info=document.createElement('div');info.append(el('strong',name),el('p','Album · '+g.count+' song'+(g.count===1?'':'s')+' · '+done+' approved','p-small'));
     top.append(info,mkBadge(st.length===1?st[0]:'under_review'));
     head.replaceChildren(top,el('p',list.hidden?'Tap to show tracks ▾':'Tap to hide tracks ▴','p-small'));
   }};
   head.addEventListener('click',()=>{list.hidden=!list.hidden;g.refresh();});
   wrap.append(head,list);box.append(wrap);albumGroups.set(name,g);return g;
 };
 rows.forEach(r=>{const item=document.createElement('article');item.className='p-record';item.dataset.status=String(r.status||'submitted').toLowerCase();const title=document.createElement('h3');title.textContent=r.title;const type=document.createElement('p');type.className='p-small';type.textContent=r.kind;const meta=document.createElement('p');meta.className='p-small';meta.textContent=[r.genre,r.detail,fmtDT(r.created_at)].filter(Boolean).join(' · ');const badge=mkBadge(r.status);item.append(title,type,meta,badge);item.append(submissionSteps(r.status));if(r.amount_kobo!=null){const amount=document.createElement('p');amount.className='p-small';amount.textContent='Order amount: ₦'+(Number(r.amount_kobo)/100).toLocaleString('en-NG',{minimumFractionDigits:2});item.append(amount);}if(r.kind==='Music release'&&['submitted','awaiting_payment'].includes(item.dataset.status)){item.dataset.id=r.id;const ed=document.createElement('button');ed.type='button';ed.className='p-btn';ed.dataset.editRelease=r.id;ed.textContent='Edit details';item.append(ed);}if(item.dataset.status==='awaiting_payment'){const retry=document.createElement('button');retry.type='button';retry.className='p-btn';retry.textContent='Retry payment';const note=document.createElement('p');note.className='p-small';if(r.reference){item.dataset.reference=r.reference;retry.dataset.retryPayment=r.reference;note.textContent='Your order stays the same. You will get a new secure payment link, and the earlier link will stop working.';}else{retry.disabled=true;note.textContent='Retry is not available for this item yet. Contact Riseroom support if you need help.';}item.append(retry,note);}if(r.album_title){const g=albumGroup(r.album_title);g.list.append(item);g.statuses.push(item.dataset.status);g.count++;}else box.append(item);});albumGroups.forEach(g=>g.refresh());
 }
 if(musicResult.error||promoResult.error||paymentResult.error||notificationResult.error)console.warn('Some Artist Portal activity sources could not be loaded.',{music:musicResult.error?.message,promo:promoResult.error?.message,payments:paymentResult.error?.message,notifications:notificationResult.error?.message});
}

function renderLatest(r){
  const host=$('apLatestSubmission');if(!host||!r)return;host.removeAttribute('aria-busy');host.replaceChildren();
  const top=mk('div','ap-latest-top');const t=mk('div');t.append(mk('strong','ap-latest-title',r.title),mk('p','p-small',[r.kind,fmtDT(r.created_at)].filter(Boolean).join(' · ')));top.append(t,mkBadge(r.status));
  host.append(top,submissionSteps(r.status));
}
async function claimFoundingPromotion(user){
  const code=String(user?.user_metadata?.promo_code||'').trim().toUpperCase();
  if(!['DEERECORDS180','DEERECORDSFREE'].includes(code)) { await refreshPromoCredits(); return; }
  const {data,error}=await db.rpc('dee_claim_artist_signup_promotion',{p_code:code});
  if(error){console.warn('Founding promotion activation pending:',error.message);await refreshPromoCredits();return;}
  if(data?.success){
    const box=$('promotionNotice');
    if(box)box.textContent=(code==='DEERECORDSFREE'?'New Artist promotion active. ':'Founding Artist promotion active. ')+data.credits_remaining+' free Standard Playlist Pitch credit(s) remaining.';
    if(code==='DEERECORDS180'){const {error:mailError}=await db.functions.invoke('send-founding-promo-email',{body:{}});if(mailError)console.warn('Promotion activation email is pending retry:',mailError.message);}
  } else if(data?.reason) { status('promoPitchStatus',data.reason); }
  await refreshPromoCredits();
}
async function refreshPromoCredits(){
  const box=$('promoCreditBalance');if(!box)return;
  const {data,error}=await db.rpc('dee_artist_get_promo_status');
  if(error){stopStat('artistStatCredits');box.textContent='Promotional credits could not be verified right now. Your account remains active. You can use the standard paid playlist-pitching form above; free promotional submissions will reappear when your balance is available.';const promoNotice=$('first30PromoNotice'),paidAccess=$('paidPlaylistPitchAccess'),promoCard=$('promoPitchCard'),intro=$('promoPitchIntro');if(promoNotice)promoNotice.hidden=true;if(paidAccess)paidAccess.hidden=false;if(promoCard)promoCard.hidden=true;if(intro)intro.textContent='Free promotional pitching is available only to eligible accounts with unused credits.';return;}
  const hasCredits=Boolean(data?.active&&Number(data.credits_remaining)>0);
  countUp($('artistStatCredits'),hasCredits?Number(data.credits_remaining)||0:0,{pad:2});
  const promoNotice=$('first30PromoNotice'),paidAccess=$('paidPlaylistPitchAccess'),intro=$('promoPitchIntro'),promoCard=$('promoPitchCard');
  if(promoNotice)promoNotice.hidden=!hasCredits;
  if(paidAccess)paidAccess.hidden=hasCredits;
  if(promoCard)promoCard.hidden=!hasCredits;
  if(intro)intro.textContent=hasCredits?'Submit a song using one of the free credits attached to your account. No checkout or Flutterwave payment is required for these eligible promotional pitches.':'Free promotional pitching is available only to accounts that qualified during registration and still have unused credits.';
  if(!hasCredits){box.textContent='No unused free promotional credits are attached to this account. Your Riseroom account remains active. Use the Standard Playlist Pitching Service form above to place a paid submission without leaving your portal.';return;}
  box.textContent=`Promotion active · ${data.credits_remaining} of ${data.credits_granted} free Standard Playlist Pitch credits remaining.`;
}
let artistPaidPitchBusy=false;
const paidPitchPackagePrices={200:200,500:500,750:750,1000:1000};
$('artistPaidPitchPackage')?.addEventListener('change',()=>{
 const amount=paidPitchPackagePrices[Number($('artistPaidPitchPackage').value)]||0;
 const base=$('artistPaidPitchBase'),total=$('artistPaidPitchTotal');
 if(base)base.textContent=amount?'₦'+amount.toLocaleString('en-NG'):'Choose a package';
 if(total)total.textContent=amount?'₦'+(amount+50).toLocaleString('en-NG'):'Select a package';
});
$('artistPaidPlaylistPitchForm')?.addEventListener('submit',async e=>{
 e.preventDefault();
 const button=$('artistPaidPitchPay'),out=statusOut('artistPaidPitchStatus');
 if(artistPaidPitchBusy)return;
 if(!currentUser||!account?.id){out.textContent='Your Riseroom session is unavailable. Please sign in again before paying.';return;}
 const amount=paidPitchPackagePrices[Number($('artistPaidPitchPackage').value)]||0;
 if(!amount){out.textContent='Choose one of the approved playlist-pitching packages.';return;}
 if(!$('artistPaidPitchAgreement').checked){out.textContent='Please accept the playlist-pitching terms before continuing.';return;}
 const url=window.DEE_SUPABASE_URL,key=window.DEE_SUPABASE_ANON_KEY;
 if(!url||!key){out.textContent='Secure payment is not configured. Please contact Riseroom support.';return;}
 artistPaidPitchBusy=true;button.disabled=true;out.textContent='Preparing secure Flutterwave checkout…';
 try{
  const {data:sessionData,error:sessionError}=await db.auth.getSession();if(sessionError)throw sessionError;
  const accessToken=sessionData?.session?.access_token;if(!accessToken)throw new Error('Your secure session has expired. Sign in again before paying.');
  const artistName=$('artistPaidPitchName').value.trim(),songTitle=$('artistPaidPitchSong').value.trim(),songLink=$('artistPaidPitchLink').value.trim(),genre=$('artistPaidPitchGenre').value,playlistType=$('artistPaidPitchPreference').value,notes=$('artistPaidPitchNotes').value.trim();
  const fee=50,total=amount+fee;
  const details=[`Artist Portal playlist pitching order`,`Artist account ID: ${account.id}`,`Authenticated user ID: ${currentUser.id}`,`Artist: ${artistName}`,`Artist email: ${currentUser.email||account.email}`,`Song title: ${songTitle}`,`Song link: ${songLink}`,`Genre: ${genre}`,`Preferred playlist type: ${playlistType}`,`Placement notes: ${notes||'None'}`,`Package amount: NGN ${amount.toFixed(2)}`,`Service fee: NGN ${fee.toFixed(2)}`,`Total payable: NGN ${total.toFixed(2)}`].join('\n');
  const response=await fetch(`${url.replace(/\/$/,'')}/functions/v1/flutterwave-initialize`,{method:'POST',headers:{'Content-Type':'application/json','apikey':key,'Authorization':`Bearer ${accessToken}`},body:JSON.stringify({name:artistName||account.display_name||'DEE RECORDS Artist',email:currentUser.email||account.email,artist_email:currentUser.email||account.email,artist_account_id:account.id,artist_user_id:currentUser.id,source:'artist_portal',country:account.country||'Nigeria',phone:account.phone||'',service:'Playlist Pitching',service_name:'Playlist Pitching',service_slug:'playlist-pitching',package:amount===200?'₦200 — Basic Pitch':amount===500?'₦500 — 2 submissions':amount===750?'₦750 — 2–3 submissions':'₦1,000 — 3–4 submissions',package_name:amount===200?'₦200 — Basic Pitch':amount===500?'₦500 — 2 submissions':amount===750?'₦750 — 2–3 submissions':'₦1,000 — 3–4 submissions',custom_amount:amount,package_amount:amount,service_fee:fee,total_amount:total,currency:'NGN',song_title:songTitle,genre,playlist_preferences:playlistType,placement_notes:notes,details,payment_agreement_accepted:true,payment_agreement_version:'DEE-PAYMENT-TERMS-2026-11-03-v1'})});
  const raw=await response.text();let data={};try{data=raw?JSON.parse(raw):{}}catch(_){data={error:raw||'Payment server returned an unreadable response.'}}
  if(!response.ok)throw new Error(data.error||data.message||`Payment server returned HTTP ${response.status}.`);
  const checkoutUrl=data.checkout_url||data.payment_link||data.link||data.data?.link||data.data?.checkout_url||data.data?.payment_link,reference=data.tx_ref||data.reference||data.data?.tx_ref||data.data?.reference;
  if(!checkoutUrl||!reference)throw new Error(data.error||data.message||'Payment server did not return a valid Flutterwave checkout link.');
  const parsed=new URL(checkoutUrl);if(parsed.protocol!=='https:'||!/(flutterwave\.com|ravepay\.co)/i.test(parsed.hostname))throw new Error('Payment server returned an unrecognised checkout address.');
  try{sessionStorage.setItem('dee-last-order',reference);sessionStorage.setItem('dee-artist-playlist-pitch-pending',JSON.stringify({reference,artistAccountId:account.id,artistUserId:currentUser.id,songTitle,packageAmount:amount,createdAt:new Date().toISOString()}));}catch(_){}
  out.textContent='Checkout ready. Opening TURBO Pay…';if(!(window.TurboPay&&window.TurboPay.open({reference:reference,link:checkoutUrl})))window.location.assign(checkoutUrl);
 }catch(err){out.textContent=(/^(load failed|failed to fetch|networkerror)/i.test(err?.message||'')?'We could not reach the secure payment server, so you have not been charged.':(err?.message||'Payment setup failed.'))+' If money was deducted, do not pay again; contact Riseroom support with your transaction reference.';artistPaidPitchBusy=false;button.disabled=false;}
});
async function loadPromoPitchHistory(){
 const box=$('promoPitchHistory');if(!box)return;skeleton(box,1);
 const {data,error}=await getAllPitches();
 if(error){stopStat('artistStatCompleted');setFail(box,'Your promotional submissions could not be loaded yet.',loadPromoPitchHistory);return;}const completed=(data||[]).filter(r=>r.status==='completed').length;countUp($('artistStatCompleted'),completed,{pad:2});
 if(!data?.length){setEmpty(box,'No promotional pitches yet','Songs you pitch for playlist promotion will be listed here.',{icon:'playlist'});return;}
 box.replaceChildren();box.removeAttribute('aria-busy');for(const row of data){const card=document.createElement('article');card.className='p-record';const title=document.createElement('h3');title.textContent=row.song_title;const meta=document.createElement('p');meta.className='p-small';meta.textContent=[row.genre,row.target_playlist,fmtDT(row.created_at)].filter(Boolean).join(' · ');const badge=mkBadge(row.status);card.append(title,meta,badge);box.append(card);}
}
$('promoPitchForm').addEventListener('submit',async e=>{
 e.preventDefault();const b=$('submitPromoPitch');b.disabled=true;status('promoPitchStatus','Submitting your song…');
 try{
  const {data,error}=await db.rpc('dee_artist_submit_promo_playlist_pitch',{p_artist_name:$('promoArtistName').value.trim(),p_song_title:$('promoSongTitle').value.trim(),p_song_link:$('promoSongLink').value.trim(),p_genre:$('promoGenre').value.trim()||null,p_target_playlist:$('promoTargetPlaylist').value.trim()||null,p_notes:$('promoPitchNotes').value.trim()||null});
  if(error)throw error;
  if(!data||data.success===false||!data.submission_id)throw new Error((data&&(data.message||data.reason))||'Your song could not be submitted. Please check your free credits and try again.');
  const mailResult = await db.functions.invoke('dee-send-workflow-email',{body:{event:'promo_submitted',submission_id:data.submission_id}});
  if(mailResult.error) console.warn('Admin email notification could not be confirmed:',mailResult.error.message);
  $('promoPitchForm').reset();$('promoArtistName').value=account.display_name||'';
  status('promoPitchStatus','Song submitted successfully. Your submission is awaiting DEE RECORDS review. '+(data.credits_remaining!=null?' Credits remaining: '+data.credits_remaining+'.':'')+(mailResult.error?' The admin email notification is pending; your submission is saved.':''));
  await Promise.all([refreshPromoCredits(),loadPromoPitchHistory()]);
 }catch(err){status('promoPitchStatus',err.message||'Your song could not be submitted. Please try again.');}
 finally{b.disabled=false;}
});
function safePaymentDetails(value){
 if(value==null||value==='')return 'No additional request details were supplied.';
 if(typeof value==='object')return JSON.stringify(value,null,2);
 const raw=String(value);try{return JSON.stringify(JSON.parse(raw),null,2)}catch(_){return raw}
}
function addReceiptField(parent,label,value){if(value===null||value===undefined||value==='')return;const line=document.createElement('p');line.className='p-small';const strong=document.createElement('strong');strong.textContent=label+': ';line.append(strong,document.createTextNode(String(value)));parent.append(line)}
async function loadPaymentHistory(){
 const box=$('paymentHistoryList');if(!box)return;skeleton(box,2);
 const {data,error}=await db.rpc('dee_artist_get_my_payment_history');
 if(error){setFail(box,'Payment history is temporarily unavailable. Please try again or contact support.',loadPaymentHistory);console.error('Artist payment history:',error);return;}
 const rows=Array.isArray(data)?data:(Array.isArray(data?.orders)?data.orders:[]);
 if(!rows.length){setEmpty(box,'No payments yet','Orders and verified receipts linked to your artist account will appear here.',{tab:'services',label:'Explore services',icon:'card'});return;}
 box.replaceChildren();box.removeAttribute('aria-busy');
 for(const row of rows){
  const card=document.createElement('article');card.className='p-record';
  const h=document.createElement('h3');h.textContent=row.service||'DEE RECORDS service';card.append(h);
  card.append(mkBadge(row.payment_status||'pending'));
  {const st=String(row.payment_status||'pending').toLowerCase();const charged=!!(row.flutterwave_transaction_id||row.receipt_transaction_id);
   let note='';
   if(st==='pending'&&charged)note='Your bank has charged this payment, and we are confirming it. This usually takes a few minutes. If it has not updated after an hour, contact the team with the payment reference.';
   else if(st==='pending')note='Payment not completed yet. If you still want this service, place the order again. Orders not paid within 12 hours are cancelled automatically.';
   else if(st==='failed')note='The payment failed, so you were not charged. You can try again.';
   else if(st==='cancelled')note='This order was cancelled. No money was taken for it.';
   if(note){const n=document.createElement('p');n.className='p-muted';n.style.margin='8px 0';n.textContent=note;card.append(n);}}
  addReceiptField(card,'Total', '₦'+(Number(row.amount_kobo||0)/100).toLocaleString('en-NG',{minimumFractionDigits:2}));
  addReceiptField(card,'Base service price', '₦'+(Number(row.base_amount_kobo||0)/100).toLocaleString('en-NG',{minimumFractionDigits:2}));
  addReceiptField(card,'Service fee', '₦'+(Number(row.service_fee_kobo||0)/100).toLocaleString('en-NG',{minimumFractionDigits:2}));
  addReceiptField(card,'Payment reference',row.reference);
  addReceiptField(card,'Receipt number',row.receipt_number||'Receipt is issued after successful verification');
  addReceiptField(card,'Transaction ID',row.flutterwave_transaction_id||row.receipt_transaction_id);
  addReceiptField(card,'Paid at',fmtDT(row.paid_at)||null);
  addReceiptField(card,'Receipt issued',fmtDT(row.receipt_issued_at)||null);
  // Keep internal order metadata out of the artist-facing receipt.
  if(row.payment_status==='paid'&&row.receipt_number){const print=document.createElement('button');print.type='button';print.className='p-btn';print.textContent='Print / save receipt';print.addEventListener('click',()=>{const w=window.open('','_blank');if(!w){status('artistDashboardStatus','Your browser blocked the receipt window. Allow pop-ups for this site and try again.');return;}try{w.opener=null;}catch(_){}const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));w.document.write('<!doctype html><html><head><title>'+esc(row.receipt_number)+'</title><style>body{font:14px Arial;padding:32px;color:#111}h1{color:#183d70}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:13px/1.5 Arial}.line{padding:7px 0;border-bottom:1px solid #ddd}</style></head><body><h1>Riseroom</h1><p>Riseroom by TURBO &middot; Services powered by DEE RECORDS</p><h2>Payment receipt</h2><div class="line"><b>Receipt:</b> '+esc(row.receipt_number)+'</div><div class="line"><b>Artist:</b> '+esc(row.customer_name||account?.display_name||'')+'</div><div class="line"><b>Email:</b> '+esc(row.email||currentUser?.email||'')+'</div><div class="line"><b>Service:</b> '+esc(row.service)+'</div><div class="line"><b>Base price:</b> '+esc('₦'+(Number(row.base_amount_kobo||0)/100).toLocaleString('en-NG',{minimumFractionDigits:2}))+'</div><div class="line"><b>Service fee:</b> '+esc('₦'+(Number(row.service_fee_kobo||0)/100).toLocaleString('en-NG',{minimumFractionDigits:2}))+'</div><div class="line"><b>Total paid:</b> '+esc('₦'+(Number(row.amount_kobo||0)/100).toLocaleString('en-NG',{minimumFractionDigits:2}))+'</div><div class="line"><b>Reference:</b> '+esc(row.reference)+'</div><div class="line"><b>Flutterwave transaction:</b> '+esc(row.flutterwave_transaction_id||row.receipt_transaction_id||'')+'</div><div class="line"><b>Paid at:</b> '+esc(row.paid_at||'')+'</div><p>Payment status: Verified and paid.</p><script>window.onload=()=>window.print()<\/script></body></html>');w.document.close();});card.append(print);}
  box.append(card);
 }
}
async function handleArtistPaymentReturn(){
 const params=new URLSearchParams(location.search);if(params.get('artist_payment_return')!=='1')return;
 const ref=params.get('tx_ref')||params.get('reference')||'';const txid=params.get('transaction_id')||'';const statusText=(params.get('status')||'').toLowerCase();
 const box=$('artistDashboardStatus');if(box){box.textContent='Verifying your Flutterwave payment securely…';box.classList.remove('is-error','is-success');box.classList.add('is-info')}
 let verified=false;
 try{
  const {data:sessionData,error:sessionError}=await db.auth.getSession();if(sessionError)throw sessionError;const token=sessionData?.session?.access_token;if(!token)throw new Error('Your artist session is not available. Sign in to view your payment receipt.');
  if(statusText==='cancelled'||statusText==='canceled'){throw new Error('The checkout was cancelled. No successful payment has been confirmed. You can try again from Explore Services.');}
  if(!ref)throw new Error('We could not find the payment reference. Check Payments & Receipts shortly; do not pay again if money was deducted.');
  const url=window.DEE_SUPABASE_URL,key=window.DEE_SUPABASE_ANON_KEY;if(!url||!key)throw new Error('Secure payment verification is not configured. Contact Riseroom support.');
  let lastError='Flutterwave is still processing the transaction.';
  for(let attempt=0;txid&&attempt<4;attempt++){
   const response=await fetch(`${url.replace(/\/$/,'')}/functions/v1/flutterwave-verify`,{method:'POST',headers:{'Content-Type':'application/json','apikey':key,'Authorization':`Bearer ${token}`},body:JSON.stringify({tx_ref:ref,transaction_id:txid,source:'artist_portal',artist_account_id:account?.id,artist_user_id:currentUser?.id||sessionData?.session?.user?.id,email:(currentUser?.email||sessionData?.session?.user?.email||account?.email||'').trim().toLowerCase()})});
   const payload=await response.json().catch(()=>({}));
   if(response.ok&&payload.verified===true){verified=true;break;}
   lastError=payload.error||`Payment verification is still processing (HTTP ${response.status}).`;
   if([400,401,403,404].includes(response.status))break;
   if(attempt<3)await new Promise(resolve=>setTimeout(resolve,1200*(attempt+1)));
  }
  // Backup check: the payment is confirmed by Flutterwave's own notification, so look for this order in the artist's paid history.
  if(!verified){
   if(box)box.textContent='Confirming your payment…';
   for(let i=0;i<8&&!verified;i++){
    try{const {data:h}=await db.rpc('dee_artist_get_my_payment_history');const rows=Array.isArray(h)?h:(Array.isArray(h?.orders)?h.orders:[]);
     const hit=rows.find(r=>[r.reference,r.payment_reference,r.tx_ref].includes(ref));
     if(hit&&String(hit.payment_status||'').toLowerCase()==='paid'){verified=true;break;}}catch(_){}
    await new Promise(res=>setTimeout(res,2000));
   }
  }
  if(!verified)throw new Error('Your payment is being confirmed by Flutterwave. Your receipt will appear here in a minute or two. Please do not pay again.');
  await loadPaymentHistory();if(box){box.textContent='Payment verified successfully. Your receipt and full service request are available in Payments & Receipts.';box.classList.remove('is-error','is-info');box.classList.add('is-success')}
 }catch(err){if(box){box.textContent=err?.message||'Payment verification is still processing. Open Payments & Receipts and retry shortly.';box.classList.remove('is-success','is-info');box.classList.add('is-error')};await loadPaymentHistory().catch(()=>{});}
  finally{
   // Consume the checkout-return marker after one verification attempt. Leaving it
   // in the URL caused every later reload to force the Payments tab again.
   params.delete('artist_payment_return');params.delete('tx_ref');params.delete('transaction_id');params.delete('status');
   const activeTab=document.body.dataset.artistTab||((location.hash.startsWith('#tab-'))?decodeURIComponent(location.hash.slice(5)):'payments');
   const safeTab=document.getElementById('tab-'+activeTab)?activeTab:'payments';
   const cleanUrl=location.pathname+(params.toString()?'?'+params.toString():'')+'#tab-'+encodeURIComponent(safeTab);
   history.replaceState(history.state,'',cleanUrl);
  }
}

async function loadDealOpportunities(){
 const box=$('dealOpportunityList');if(!box)return;skeleton(box,1);
 let rows=[];
 try{const {data,error}=await db.from('dee_artist_deal_opportunities').select('id,song_title,status,artist_message,created_at,updated_at').eq('auth_user_id',currentUser.id).order('updated_at',{ascending:false});if(!error&&data)rows=data;else if(error)console.warn(error);}catch(e){console.warn(e);}
 box.replaceChildren();box.removeAttribute('aria-busy');
 if(rows.length){const h=document.createElement('h3');h.className='ap-form-h';h.textContent='Your opportunities';box.append(h);
  for(const row of rows){const card=document.createElement('article');card.className='p-record';const t=document.createElement('h3');t.textContent=row.song_title||'Artist opportunity';const badge=mkBadge(row.status||'update');const msg=document.createElement('p');msg.className='p-muted';msg.textContent=row.artist_message||'DEE RECORDS has updated your opportunity status.';card.append(t,badge,msg);box.append(card);}}
 const h2=document.createElement('h3');h2.className='ap-form-h';h2.textContent=rows.length?'More ways to grow':'Ways to grow on Riseroom';box.append(h2);
 const note=document.createElement('p');note.className='p-muted';note.textContent=rows.length?'':'Deal and development updates for your account will appear above once the team has something to share. Meanwhile, these are open to you now.';if(note.textContent)box.append(note);
 const OPP=[['🎵','Submit a song for review','Upload your original song and artwork. Our team reviews every submission.',{tab:'submit'}],['📈','Playlist pitching','Send your released song to playlist curators. Free credits or paid packages.',{tab:'playlist-promo'}],['🌟','Featured artist placement','Get editorial or sponsored placement on the DEE RECORDS site.',{href:'feature-artists.html'}],['🎤','Booking and shows','Tell us about shows or appearances you want to be considered for.',{href:'booking.html'}],['📅','Events','See what DEE RECORDS is organising and how artists can take part.',{href:'events.html'}],['🤝','Invite an artist','Share your referral code and grow the Riseroom family.',{tab:'home'}]];
 const grid=document.createElement('div');grid.className='ap-opp-grid';
 OPP.forEach(([ic,t,d,go])=>{const c=document.createElement(go.href?'a':'button');c.className='ap-opp-card';if(go.href){c.href=go.href;}else{c.type='button';c.addEventListener('click',()=>showTab(go.tab,{user:true}));}
  const i=document.createElement('span');i.className='ic';i.textContent=ic;const w=document.createElement('span');const b1=document.createElement('b');b1.textContent=t;const sm=document.createElement('small');sm.textContent=d;w.append(b1,sm);c.append(i,w);grid.append(c);});
 box.append(grid);
}
let notifSeq=0;
async function loadNotifications(){
  const box=$('notificationList');if(!box||!currentUser)return;const seq=++notifSeq;skeleton(box,2);
  const {data,error}=await db.from('dee_artist_notifications').select('id,title,message,read_at,created_at').eq('auth_user_id',currentUser.id).order('created_at',{ascending:false}).limit(50);
  if(seq!==notifSeq||!currentUser)return;
  if(error){console.warn('Artist notifications could not load:',error.message);setFail(box,'Your notifications could not be loaded right now.',loadNotifications);return;}
  const unread=(data||[]).filter(n=>!n.read_at);
  setUnread(unread.length);
  document.dispatchEvent(new CustomEvent('dee:artist',{detail:{type:'notifications',unread:unread.length}}));
  if(!data?.length){setEmpty(box,'You are all caught up','Status changes and messages from the Riseroom team will appear here.');return;}
  box.replaceChildren();box.removeAttribute('aria-busy');
  if(unread.length>1){
    const bar=mk('div','ap-list-bar');bar.append(mk('span','p-small',unread.length+' unread'));
    const all=mk('button','p-btn ap-ghost','Mark all as read');all.type='button';
    all.addEventListener('click',async()=>{if(all.disabled)return;all.disabled=true;const {error:e}=await db.from('dee_artist_notifications').update({read_at:new Date().toISOString()}).in('id',unread.map(n=>n.id));if(!e)loadNotifications();else{all.disabled=false;status('artistDashboardStatus','Could not mark notifications as read. Please try again.');}});
    bar.append(all);box.append(bar);
  }
  for(const n of data){
    const item=mk('article','p-record ap-note'+(n.read_at?'':' is-unread'));
    const top=mk('div','ap-note-top');top.append(mk('h3','',n.title||'Update'),mkBadge(n.read_at?'read':'new'));
    item.append(top,mk('p','p-muted',n.message||''),mk('p','p-small',fmtDT(n.created_at)));
    if(!n.read_at){const b=mk('button','p-btn','Mark as read');b.type='button';b.addEventListener('click',async()=>{if(b.disabled)return;b.disabled=true;const {error:e}=await db.from('dee_artist_notifications').update({read_at:new Date().toISOString()}).eq('id',n.id);if(!e)loadNotifications();else{b.disabled=false;status('artistDashboardStatus','Could not mark this update as read. Please try again.');}});item.append(b);}
    box.append(item);
  }
}
let pendingTotpFactorId=null;
async function refreshMfaStatus(){
  const box=$('mfaCurrentStatus'),actions=$('mfaActions'),setup=$('mfaSetupArea');
  box.textContent='Checking security settings…';actions.hidden=true;setup.hidden=true;
  try{
    const {data,error}=await db.auth.mfa.listFactors();if(error)throw error;
    const verified=(data?.totp||[]).filter(f=>f.status==='verified');
    if(verified.length){box.textContent='Authenticator protection is enabled for this account.';box.classList.add('is-success');box.classList.remove('is-error');actions.hidden=false;$('startMfaSetup').hidden=true;}
    else{box.textContent='Authenticator protection is currently off. You can enable it whenever you are ready.';box.classList.remove('is-success','is-error');actions.hidden=false;$('startMfaSetup').hidden=false;}
  }catch(err){box.textContent=err.message||'Could not check MFA settings.';box.classList.add('is-error');actions.hidden=true;}
}
$('startMfaSetup').addEventListener('click',async()=>{
  const b=$('startMfaSetup');if(b.disabled)return;b.disabled=true;status('mfaStatus','Preparing authenticator setup…');
  try{
    // An abandoned setup leaves an unverified factor that blocks a new enrolment; clear it first.
    try{const {data:fl}=await db.auth.mfa.listFactors();for(const f of (fl?.all||[]).filter(f=>f.factor_type==='totp'&&f.status==='unverified'))await db.auth.mfa.unenroll({factorId:f.id});}catch(_){}
    const {data,error}=await db.auth.mfa.enroll({factorType:'totp',friendlyName:'Riseroom Authenticator'});if(error)throw error;
    pendingTotpFactorId=data.id;$('mfaQr').src=data.totp.qr_code;$('mfaSecret').value=data.totp.secret;$('mfaSetupCode').value='';$('mfaSetupArea').hidden=false;$('mfaActions').hidden=true;status('mfaStatus','Scan the QR code, then enter the current code from your authenticator app.','info');
  }catch(err){status('mfaStatus',err.message||'Could not start authenticator setup.');}finally{b.disabled=false;}
});
$('cancelMfaSetup').addEventListener('click',async()=>{$('mfaSetupCode').value='';$('mfaSecret').value='';$('mfaQr').removeAttribute('src');if(pendingTotpFactorId){await db.auth.mfa.unenroll({factorId:pendingTotpFactorId}).catch(()=>{});}pendingTotpFactorId=null;$('mfaSetupArea').hidden=true;status('mfaStatus','Authenticator setup cancelled.','info');await refreshMfaStatus();});
$('verifyMfaSetup').addEventListener('click',async()=>{
  const b=$('verifyMfaSetup'),code=$('mfaSetupCode').value.trim();if(b.disabled)return;if(!pendingTotpFactorId){status('mfaStatus','Start authenticator setup first.');return;}if(!/^\d{6}$/.test(code)){status('mfaStatus','Enter the 6-digit code from your authenticator app.');return;}
  b.disabled=true;status('mfaStatus','Verifying authenticator…');
  try{const {data:challenge,error:challengeError}=await db.auth.mfa.challenge({factorId:pendingTotpFactorId});if(challengeError)throw challengeError;const {error}=await db.auth.mfa.verify({factorId:pendingTotpFactorId,challengeId:challenge.id,code});if(error)throw error;pendingTotpFactorId=null;$('mfaSetupArea').hidden=true;status('mfaStatus','Two-factor authentication has been enabled successfully. Future sign-ins may require an authenticator code.');await refreshMfaStatus();}
  catch(err){status('mfaStatus',err.message||'The code could not be verified. Check your authenticator app and try again.');}finally{b.disabled=false;}
});

let activeArtistSupportConversation=null;
const supportEmoji=['❤️','😂','🔥','👍','🙏','⭐','💯'];
function supportTime(value){try{return new Date(value).toLocaleString('en-NG',{hour:'numeric',minute:'2-digit',day:'numeric',month:'short'});}catch(_){return '';}}
function supportNode(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;}
async function loadArtistSupport(){
  const host=$('artistSupportList');if(!host||!currentUser||!account)return;
  const refresh=$('artistSupportRefresh');if(refresh)refresh.disabled=true;
  host.replaceChildren(supportNode('p','dee-support-loading','Loading your conversations…'));
  try{
    const {data,error}=await db.from('dee_support_conversations').select('id,subject,status,last_message_at').eq('artist_auth_user_id',currentUser.id).order('last_message_at',{ascending:false});
    if(error)throw error;host.replaceChildren();
    if(!data?.length){const empty=supportNode('div','dee-support-empty');empty.append(supportNode('div','dee-empty-icon','✉'),supportNode('strong','','No conversations yet'),supportNode('p','','Send a message to start a private conversation with Riseroom Support.'));const start=supportNode('button','dee-new-chat-btn','＋ New message');start.type='button';start.addEventListener('click',()=>{$('artistSupportNewForm').hidden=false;$('artistSupportSubject').focus();});empty.append(start);host.append(empty);return;}
    for(const c of data){
      const card=supportNode('button','dee-inbox-row');card.type='button';card.addEventListener('click',()=>openArtistSupportConversation(c));
      const avatar=supportNode('span','dee-support-avatar','D');
      const body=supportNode('span','dee-inbox-copy');body.append(supportNode('strong','dee-inbox-name','Riseroom Support'),supportNode('span','dee-inbox-subject',c.subject||'Support conversation'));
      const meta=supportNode('span','dee-inbox-meta');meta.append(supportNode('time','',supportTime(c.last_message_at)),supportNode('span','dee-status-pill',String(c.status||'open').replaceAll('_',' ')));
      card.append(avatar,body,meta);host.append(card);
    }
  }catch(err){host.replaceChildren(supportNode('p','dee-support-error','Support could not load: '+(err.message||'Please try again.')));}
  finally{if(refresh)refresh.disabled=false;}
}
async function openArtistSupportConversation(c){
  activeArtistSupportConversation=c;$('artistSupportInbox').hidden=true;$('artistSupportNewForm').hidden=true;$('artistSupportChat').hidden=false;$('artistSupportChatSubject').textContent=c.subject||'Support conversation';status('artistSupportChatStatus','');startSupportPoll();
  await loadArtistSupportMessages();
}
let supportMsgSeq=0,supportPollTimer=null;
async function loadArtistSupportMessages(opts){
  const host=$('artistSupportMessages'),c=activeArtistSupportConversation;if(!host||!c)return;
  const seq=++supportMsgSeq,quiet=Boolean(opts&&opts.quiet);
  if(!quiet)host.replaceChildren(supportNode('p','dee-support-loading','Loading messages…'));
  const {data:msgs,error}=await db.from('dee_support_messages').select('id,sender_auth_user_id,sender_role,sender_name,message,created_at,is_internal_note').eq('conversation_id',c.id).eq('is_internal_note',false).order('created_at',{ascending:true});
  if(seq!==supportMsgSeq||activeArtistSupportConversation!==c)return;
  if(error){if(!quiet)host.replaceChildren(supportNode('p','dee-support-error','Messages could not load: '+error.message));return;}
  // One query for every message's reactions instead of one request per message.
  let reactionRows=[];
  if(msgs?.length){const {data:rx}=await db.from('dee_support_message_reactions').select('message_id,emoji,user_id').in('message_id',msgs.map(m=>m.id));reactionRows=rx||[];if(seq!==supportMsgSeq||activeArtistSupportConversation!==c)return;}
  const nearBottom=host.scrollHeight-host.scrollTop-host.clientHeight<80;
  const frag=document.createDocumentFragment();
  if(!msgs?.length)frag.append(supportNode('p','dee-support-empty-note','This conversation is ready. Send your message below.'));
  for(const m of (msgs||[])){
    const mine=m.sender_role==='artist'&&m.sender_auth_user_id===currentUser.id;
    const wrap=supportNode('article','dee-message-row '+(mine?'is-mine':'is-support'));
    const bubble=supportNode('div','dee-message-bubble');
    if(!mine)bubble.append(supportNode('strong','dee-message-sender','Riseroom Support'));
    bubble.append(supportNode('p','dee-message-text',m.message),supportNode('time','dee-message-time',supportTime(m.created_at)));
    const reactions=supportNode('div','dee-message-reactions');
    const rows=reactionRows.filter(r=>r.message_id===m.id);
    for(const emoji of supportEmoji){const count=rows.filter(r=>r.emoji===emoji).length;if(!count)continue;const chip=supportNode('button','dee-reaction-chip'+(rows.some(r=>r.emoji===emoji&&r.user_id===currentUser.id)?' is-mine':''),emoji+' '+count);chip.type='button';chip.setAttribute('aria-label','Toggle reaction '+emoji+', '+count);chip.addEventListener('click',()=>toggleArtistReaction(m.id,emoji));reactions.append(chip);}
    const react=supportNode('button','dee-react-trigger','☺ React');react.type='button';react.addEventListener('click',()=>showArtistReactionPicker(react,m.id));
    bubble.append(reactions,react);wrap.append(bubble);frag.append(wrap);
  }
  host.replaceChildren(frag);
  if(!quiet||nearBottom)host.scrollTop=host.scrollHeight;
}
function startSupportPoll(){stopSupportPoll();supportPollTimer=setInterval(()=>{if(document.visibilityState!=='visible'||!activeArtistSupportConversation||document.body.dataset.artistTab!=='support'||document.querySelector('.dee-reaction-picker'))return;loadArtistSupportMessages({quiet:true}).catch(()=>{});},25000);}
function stopSupportPoll(){if(supportPollTimer){clearInterval(supportPollTimer);supportPollTimer=null;}}
function showArtistReactionPicker(anchor,messageId){
  document.querySelectorAll('.dee-reaction-picker').forEach(n=>n.remove());
  const picker=supportNode('div','dee-reaction-picker');
  for(const emoji of supportEmoji){const b=supportNode('button','',emoji);b.type='button';b.setAttribute('aria-label','React '+emoji);b.addEventListener('click',async()=>{picker.remove();await toggleArtistReaction(messageId,emoji);});picker.append(b);}
  anchor.parentElement.append(picker);
}
async function toggleArtistReaction(messageId,emoji){
  const {data:found,error}=await db.from('dee_support_message_reactions').select('id').eq('message_id',messageId).eq('user_id',currentUser.id).eq('emoji',emoji).maybeSingle();
  if(error){status('artistSupportChatStatus','Reactions are not available right now.');return;}
  if(found){const {error:delError}=await db.from('dee_support_message_reactions').delete().eq('id',found.id);if(delError){status('artistSupportChatStatus',delError.message);return;}}
  else{const {error:insertError}=await db.from('dee_support_message_reactions').insert({message_id:messageId,user_id:currentUser.id,emoji});if(insertError){status('artistSupportChatStatus',insertError.message);return;}}
  await loadArtistSupportMessages();
}
$('artistSupportNewToggle')?.addEventListener('click',()=>{$('artistSupportNewForm').hidden=false;$('artistSupportSubject').focus();});
$('artistSupportCancelNew')?.addEventListener('click',()=>{$('artistSupportNewForm').hidden=true;pendingSupportConversation=null;});
$('artistSupportRefresh')?.addEventListener('click',loadArtistSupport);
$('artistSupportBack')?.addEventListener('click',()=>{stopSupportPoll();activeArtistSupportConversation=null;$('artistSupportChat').hidden=true;$('artistSupportInbox').hidden=false;loadArtistSupport();});
document.querySelectorAll('[data-support-quick]').forEach(b=>b.addEventListener('click',()=>{$('artistSupportReply').value=b.dataset.supportQuick;$('artistSupportReply').focus();}));
$('artistSupportReplyForm')?.addEventListener('submit',async e=>{e.preventDefault();const btn=$('artistSupportReplySend'),text=$('artistSupportReply').value.trim(),c=activeArtistSupportConversation;if(!c||!text||btn.disabled)return;btn.disabled=true;status('artistSupportChatStatus','');try{const {error}=await db.from('dee_support_messages').insert({conversation_id:c.id,sender_auth_user_id:currentUser.id,sender_role:'artist',sender_name:account.display_name||'Artist',message:text,is_internal_note:false});if(error)throw error;const {error:touchError}=await db.rpc('dee_support_artist_touch_conversation',{p_conversation_id:c.id});if(touchError)console.warn('Support conversation timestamp could not be updated:',touchError.message);$('artistSupportReply').value='';$('artistSupportReply').style.height='';await loadArtistSupportMessages({quiet:true});$('artistSupportMessages').scrollTop=$('artistSupportMessages').scrollHeight;}catch(err){status('artistSupportChatStatus',err.message||'Your message could not be sent.','error');}finally{btn.disabled=false;}});
(()=>{const ta=$('artistSupportReply');if(!ta)return;ta.addEventListener('input',()=>{ta.style.height='auto';ta.style.height=Math.min(ta.scrollHeight,140)+'px';});ta.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&matchMedia('(pointer:fine)').matches){e.preventDefault();$('artistSupportReplyForm').requestSubmit();}});})();
let pendingSupportConversation=null;
const artistSupportForm=$('artistSupportNewForm');if(artistSupportForm)artistSupportForm.addEventListener('submit',async e=>{e.preventDefault();const btn=$('artistSupportSend');if(btn.disabled)return;btn.disabled=true;status('artistSupportStatus','Sending your message…');try{let c=pendingSupportConversation;if(!c){const r=await db.from('dee_support_conversations').insert({artist_account_id:account.id,artist_auth_user_id:currentUser.id,artist_name:account.display_name||'Artist',artist_email:account.email||currentUser.email,subject:$('artistSupportSubject').value.trim(),status:'new'}).select('id,subject,status,last_message_at').single();if(r.error)throw r.error;c=r.data;pendingSupportConversation=c;}const {error:merr}=await db.from('dee_support_messages').insert({conversation_id:c.id,sender_auth_user_id:currentUser.id,sender_role:'artist',sender_name:account.display_name||'Artist',message:$('artistSupportMessage').value.trim(),is_internal_note:false});if(merr)throw merr;pendingSupportConversation=null;artistSupportForm.reset();artistSupportForm.hidden=true;status('artistSupportStatus','');await loadArtistSupport();await openArtistSupportConversation(c);}catch(err){status('artistSupportStatus',err.message||'Message could not be sent.');}finally{btn.disabled=false;}});

function closeSheet(restoreFocus){
  const sheet=$('apMoreSheet'),btn=$('apMoreBtn');if(!sheet||sheet.hidden)return;
  sheet.hidden=true;document.body.classList.remove('ap-sheet-open');if(btn){btn.setAttribute('aria-expanded','false');if(restoreFocus)btn.focus();}
}
function openSheet(){
  const sheet=$('apMoreSheet'),btn=$('apMoreBtn');if(!sheet)return;
  sheet.hidden=false;document.body.classList.add('ap-sheet-open');if(btn)btn.setAttribute('aria-expanded','true');
  const first=sheet.querySelector('.ap-sheet-item');if(first)first.focus();
}
function refreshIfStale(key,fn){
  if(!currentUser||!account)return;const t=Date.now();if(t-(loadedAt[key]||0)<30000)return;loadedAt[key]=t;
  Promise.resolve().then(fn).catch(err=>console.warn('Artist portal refresh failed:',err));
}
function showTab(name,opts){
  const target=document.getElementById('tab-'+name);
  if(!target||!target.matches('section[id^="tab-"]'))return;
  document.querySelectorAll('section[id^="tab-"]').forEach(el=>{el.hidden=el!==target;});
  document.body.classList.toggle('artist-tab-home',name==='home');
  document.body.dataset.artistTab=name;
  document.querySelectorAll('[data-tab]').forEach(b=>{if(b.dataset.tab===name)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
  closeSheet(false);
  // Persist the selected Artist Portal section in the URL so a browser reload
  // restores the same section instead of always returning the artist to Home.
  const nextUrl=location.pathname+location.search+'#tab-'+encodeURIComponent(name);
  if(location.pathname+location.search+location.hash!==nextUrl)history.replaceState(history.state,'',nextUrl);
  if(opts&&opts.user){
    window.scrollTo({top:0,behavior:reduceMotion()?'auto':'smooth'});
    if(!opts.quiet){target.setAttribute('tabindex','-1');try{target.focus({preventScroll:true});}catch(_){}}
    if(name==='home'||name==='releases')refreshIfStale('subs',loadSubmissions);
    if(name==='notifications')refreshIfStale('notif',loadNotifications);
    if(name==='payments')refreshIfStale('pay',loadPaymentHistory);
    if(name==='opportunities')refreshIfStale('opp',loadDealOpportunities);
  }
  if(name==='security')refreshMfaStatus();
  if(name==='support')loadArtistSupport();
  else stopSupportPoll();
  // keep the active item visible in the sidebar on short screens
  const act=document.querySelector('.ap-nav [data-tab="'+name+'"]');if(act&&act.scrollIntoView&&!(opts&&opts.silent))try{act.scrollIntoView({block:'nearest'});}catch(_){}
}
document.querySelectorAll('[data-tab]').forEach(b=>b.addEventListener('click',()=>showTab(b.dataset.tab,{user:true})));
document.querySelectorAll('[data-go-tab]').forEach(b=>b.addEventListener('click',()=>showTab(b.dataset.goTab,{user:true})));
$('apMoreBtn')?.addEventListener('click',()=>{$('apMoreSheet').hidden?openSheet():closeSheet(true);});
document.querySelectorAll('[data-sheet-close]').forEach(b=>b.addEventListener('click',()=>closeSheet(true)));
document.addEventListener('keydown',e=>{
  const sheet=$('apMoreSheet');if(!sheet||sheet.hidden)return;
  if(e.key==='Escape'){e.preventDefault();closeSheet(true);return;}
  if(e.key==='Tab'){const f=[...sheet.querySelectorAll('button')].filter(n=>!n.disabled&&n.offsetParent!==null);if(!f.length)return;const first=f[0],last=f[f.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}
});
window.addEventListener('hashchange',()=>{const name=location.hash.startsWith('#tab-')?decodeURIComponent(location.hash.slice(5)):'';if(name&&document.getElementById('tab-'+name)&&document.body.dataset.artistTab!==name)showTab(name,{user:true,quiet:true});});
// Keep the dashboard mounted during transient auth refresh events. The previous
// handler switched to the login form on every SIGNED_OUT event; Supabase can emit
// this during refresh/storage synchronization, then emit SIGNED_IN again. That
// produced the visible dashboard <-> sign-in flicker in mobile Safari recordings.
const {data:{subscription:authSubscription}}=db.auth.onAuthStateChange((event,session)=>{
  if(event==='SIGNED_OUT'){
    clearTimeout(signOutCheckTimer);
    if(signingOut)return;
    // Explicit sign-out is handled by signOutArtist(). For an unexpected auth event,
    // do not tear down a working dashboard or redirect the user during a transient.
    if(currentUser && !$('dashboard').hidden){
      status('artistDashboardStatus','Your session is reconnecting. Keep this page open; your dashboard will refresh when the secure session is restored.');
      signOutCheckTimer=setTimeout(async()=>{
        try{
          const check=await db.auth.getSession();
          if(check.error){status('artistDashboardStatus','Connection interrupted. Your dashboard is being kept open; reconnect and refresh when your connection is stable.');return;}
          if(check.data?.session?.user?.id){
            if(bootedUserId!==check.data.session.user.id)boot(check.data.session.user).catch(err=>status('artistDashboardStatus',err.message||'Your dashboard could not refresh.'));
            else status('artistDashboardStatus','');
          }else{
            // Keep the current screen stable; do not bounce between login and dashboard.
            status('artistDashboardStatus','Your secure session has expired. Please use Sign out, then sign in again to continue.');
          }
        }catch(_){status('artistDashboardStatus','Connection interrupted. Your dashboard is being kept open; try again when your connection is stable.');}
      },1800);
    }
  }else if((event==='SIGNED_IN'||event==='TOKEN_REFRESHED') && session?.user?.id){
    clearTimeout(signOutCheckTimer);
    if(event==='SIGNED_IN'){try{let dev=localStorage.getItem('dee_device_id');if(!dev){dev=(crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random().toString(36).slice(2));localStorage.setItem('dee_device_id',dev);}db.rpc('dee_record_sign_in',{p_device_id:dev,p_user_agent:(navigator.userAgent||'').slice(0,300)}).then(()=>{},()=>{});}catch(_){}}
    if(bootedUserId===session.user.id && !$('dashboard').hidden){status('artistDashboardStatus','');return;}
    if(!bootPromise&&!signingOut){Promise.resolve().then(()=>boot(session.user)).catch(err=>{$('artistSessionLoading').hidden=false;$('authArea').hidden=true;$('artistRestoreMessage').textContent=deeSafeMsg(err.message)||'Could not restore your artist account.';$('artistRestoreRetry').hidden=false;});}
  }
});
async function restoreArtistSession(){
  const loading=$('artistSessionLoading'),auth=$('authArea'),retry=$('artistRestoreRetry'),message=$('artistRestoreMessage');
  loading.hidden=false;auth.hidden=true;retry.hidden=true;message.textContent='Opening Riseroom…';
  const withTimeout=(promise,ms,label)=>{let t;return Promise.race([promise,new Promise((_,reject)=>{t=setTimeout(()=>reject(new Error(label)),ms);})]).finally(()=>clearTimeout(t));};
  try{
    const params=new URLSearchParams(location.search);
    const invitedBy=(params.get('ref')||'').trim().toUpperCase();
    const startMode=(invitedBy||window.__rrJoin||params.get('join')==='1')?'signup':'login';
    if(invitedBy){$('artistReferralCode').value=invitedBy;setMode('signup');}
    const oauthError=params.get('error_description')||params.get('error');
    const errorCode=params.get('error_code')||'';
    const isExpired=/otp_expired|expired/i.test(errorCode+' '+(oauthError||''));
    const hashParams=new URLSearchParams(location.hash.replace(/^#/,''));
    const verificationCallback=params.has('code')||hashParams.has('type')||hashParams.has('access_token')||params.has('token_hash');
    if(isExpired){
      loading.hidden=true;auth.hidden=false;setMode(window.__rrJoin?'signup':'login');
      $('resendVerification').hidden=false;
      status('authStatus','This verification link has expired or is no longer valid. Enter the same email address and request a fresh verification link. Use only the newest email.');
      history.replaceState({},document.title,location.pathname);
      return;
    }
    if(oauthError){
      loading.hidden=true;auth.hidden=false;setMode(window.__rrJoin?'signup':'login');
      $('resendVerification').hidden=true;
      status('authStatus',accountStateMessage(oauthError)||'Email verification could not be completed: '+decodeURIComponent(oauthError.replace(/\+/g,' ')));
      history.replaceState({},document.title,location.pathname);
      return;
    }
    const result=await withTimeout(db.auth.getSession(),10000,'Secure session check timed out. Check your connection and retry.');
    if(result.error)throw result.error;
    if(result.data?.session?.user){
      const verifiedUser=result.data.session.user;
      await withTimeout(boot(verifiedUser),18000,'Your session is taking longer than expected. Retry to reconnect without losing your account.');
      if(verificationCallback && verifiedUser.email_confirmed_at){
        status('artistDashboardStatus','Email successfully verified. Welcome to Riseroom.');
      }
    }else{
      loading.hidden=true;auth.hidden=false;if(mode!==startMode)setMode(startMode);
      if(verificationCallback){
        $('resendVerification').hidden=false;
        status('authStatus','We could not confirm this email link. It may have expired or already been used. Request a fresh verification email and open the newest link.');
      }else{$('resendVerification').hidden=true;}
    }
  }catch(err){
    loading.hidden=false;auth.hidden=true;message.textContent='We could not finish '+(window.__rrBootStage||'restoring your secure session')+'. '+(err.message||'Please retry.');
    retry.hidden=false;
  }
}
$('artistRestoreRetry')?.addEventListener('click',()=>restoreArtistSession());
restoreArtistSession();

// Artist Portal private service checkout: catalogue is read live; discount redemption is server-validated.
let artistServiceRows=[];
const artistServiceMoney=n=>'₦'+(Number(n||0)/100).toLocaleString('en-NG',{maximumFractionDigits:2});
let artistServiceCheckoutBusy=false;
$('artistServicePay')?.addEventListener('click',async()=>{
 const button=$('artistServicePay'),out=statusOut('artistServicePayStatus'),slug=$('artistServiceChoice')?.value,notes=$('artistServiceNotes')?.value.trim()||'';
 out.textContent='';
 if(artistServiceCheckoutBusy)return;
 if(!currentUser||!account?.id){out.textContent='Please sign in to Riseroom again.';return;}
 const item=artistServiceRows.find(x=>x.slug===slug);
 if(!item){out.textContent='Choose an active service from the catalogue first.';return;}
 if(item.pricing_type==='custom'){out.textContent='This service requires a confirmed custom quote. Please contact Riseroom support before payment.';return;}
 const subtotal=Number(item.base_price_kobo||0)/100,fee=50;
 if(!Number.isFinite(subtotal)||subtotal<=0){out.textContent='A valid catalogue price is not available for this service. Please contact support.';return;}
 const url=window.DEE_SUPABASE_URL,key=window.DEE_SUPABASE_ANON_KEY;
 if(!url||!key){out.textContent='Secure payment is not configured. Please contact Riseroom support.';return;}
 if(artistServiceGroup(item)==='featured'&&typeof window.DeeFeaturedApply==='function'&&window.DeeFeaturedApply(item))return;
 artistServiceCheckoutBusy=true;button.disabled=true;out.textContent='Preparing secure Flutterwave checkout…';
 try{
  const {data:sessionData,error:sessionError}=await db.auth.getSession();if(sessionError)throw sessionError;
  const accessToken=sessionData?.session?.access_token;if(!accessToken)throw new Error('Your secure session has expired. Sign in again before paying.');
  const total=subtotal+fee;
  const details=[`Artist Portal service purchase`,`Artist account ID: ${account.id}`,`Authenticated user ID: ${currentUser.id}`,`Artist: ${account.display_name||currentUser.user_metadata?.display_name||'Artist'}`,`Service: ${item.name}`,`Service slug: ${item.slug}`,`Catalogue price: NGN ${subtotal.toFixed(2)}`,`Service fee: NGN ${fee.toFixed(2)}`,`Request details: ${notes||'None'}`].join('\n');
  const response=await fetch(`${url.replace(/\/$/,'')}/functions/v1/flutterwave-initialize`,{method:'POST',headers:{'Content-Type':'application/json','apikey':key,'Authorization':`Bearer ${accessToken}`},body:JSON.stringify({name:account.display_name||currentUser.user_metadata?.display_name||'DEE RECORDS Artist',email:currentUser.email||account.email,artist_email:currentUser.email||account.email,artist_account_id:account.id,artist_user_id:currentUser.id,source:'artist_portal',country:account.country||'Nigeria',phone:account.phone||'',service:item.name,service_name:item.name,service_slug:item.slug,package:'Artist Portal service',package_name:'Artist Portal service',custom_amount:subtotal,package_amount:subtotal,service_fee:fee,total_amount:total,currency:'NGN',details,payment_agreement_accepted:true,payment_agreement_version:'DEE-PAYMENT-TERMS-2026-11-03-v1'})});
  const raw=await response.text();let data={};try{data=raw?JSON.parse(raw):{}}catch(_){data={error:raw||'Payment server returned an unreadable response.'}}
  if(!response.ok)throw new Error(data.error||data.message||`Payment server returned HTTP ${response.status}.`);
  const checkoutUrl=data.checkout_url||data.payment_link||data.link||data.data?.link||data.data?.checkout_url||data.data?.payment_link,reference=data.tx_ref||data.reference||data.data?.tx_ref||data.data?.reference;
  if(!checkoutUrl||!reference)throw new Error(data.error||data.message||'Payment server did not return a valid Flutterwave checkout link.');
  const parsed=new URL(checkoutUrl);if(parsed.protocol!=='https:'||!/(flutterwave\.com|ravepay\.co)/i.test(parsed.hostname))throw new Error('Payment server returned an unrecognised checkout address.');
  try{sessionStorage.setItem('dee-last-order',reference);sessionStorage.setItem('dee-artist-service-pending',JSON.stringify({reference,artistAccountId:account.id,serviceSlug:item.slug,serviceName:item.name,createdAt:new Date().toISOString()}));}catch(_){}
  out.textContent='Checkout ready. Opening TURBO Pay…';if(!(window.TurboPay&&window.TurboPay.open({reference:reference,link:checkoutUrl})))window.location.assign(checkoutUrl);
 }catch(err){out.textContent=(/^(load failed|failed to fetch|networkerror)/i.test(err?.message||'')?'We could not reach the secure payment server, so you have not been charged.':(err?.message||'Payment setup failed.'))+' If money was deducted, do not pay again; contact support with your transaction reference.';artistServiceCheckoutBusy=false;button.disabled=false;}
});
function artistServiceGroup(item){
 const row=typeof item==='object'&&item?item:{slug:item,name:''};
 const s=String(row.slug||'').toLowerCase(), n=String(row.name||'').toLowerCase();
 if(s==='quick-artist-consultation'||/consult/.test(n))return 'consultation';
 if(s==='music-release-assistance-basic'||/dsp|distribution/.test(n))return 'distribution';
 if(['promotion-basic','promotion-premium'].includes(s)||/promotion/.test(n))return 'promotion';
 if(['artwork-starter','artwork-classic','artwork-premium'].includes(s)||/artwork/.test(n))return 'artwork';
 if(['featured-artist-3-days','featured-artist-7-days','featured-artist-14-days'].includes(s)||/featured/.test(n))return 'featured';
 if(['press-kit-page','press-release-writing','release-planning-session'].includes(s)||/press|planning|epk/.test(n))return 'press';
 return null;
}
async function loadArtistServiceCatalog(){
 const choice=$('artistServiceChoice'),category=$('artistServiceCategory');
 if(!choice||!category)return;
 choice.replaceChildren(new Option('Loading available packages…',''));
 const {data,error}=await db.from('dee_service_catalog').select('id,name,slug,description,base_price_kobo,pricing_type,minimum_price_kobo,maximum_price_kobo,is_active,metadata').eq('is_active',true).order('display_order',{ascending:true}).order('name',{ascending:true});
 if(error){choice.replaceChildren(new Option('Catalogue unavailable',''));$('artistServiceDescription').textContent='The service catalogue is temporarily unavailable. Please try again later.';return;}
 artistServiceRows=(data||[]).filter(x=>x.slug&&x.name&&!['promo-campaign','turbo-pay-link'].includes(x.slug)&&artistServiceGroup(x));
 const update=()=>{
   const item=artistServiceRows.find(x=>x.slug===choice.value);
   const money=item?artistServiceMoney(item.base_price_kobo):'—';
   // Pass holders get their pass discount on services only (not featured placement).
   const off=item&&item.pricing_type==='fixed'&&artistServiceGroup(item)!=='featured'?(Number(window.DeeArtistPassPercent)||0):0;
   const baseKobo=off?Math.round(Number(item.base_price_kobo||0)*(100-off)/100):Number(item?.base_price_kobo||0);
   $('artistServiceDetailName').textContent=item?item.name:'Select a package';
   $('artistServiceDescription').textContent=item?(item.description||'Please contact DEE RECORDS for further service information.'):'The full service description will appear here.';
   $('artistServiceSubtotal').textContent=off?artistServiceMoney(baseKobo)+' · '+off+'% pass discount':money;
   $('artistServiceFee').textContent='₦50';
   $('artistServiceTotal').textContent=item&&item.pricing_type==='fixed'?artistServiceMoney(baseKobo+5000):'—';
 };
 const render=()=>{
   const group=category.value;
   const rows=artistServiceRows.filter(x=>artistServiceGroup(x)===group);
   choice.replaceChildren(new Option('Select a package',''));
   rows.forEach(x=>choice.add(new Option(`${x.name} — ${artistServiceMoney(x.base_price_kobo)}`,x.slug)));
   if(!rows.length)choice.replaceChildren(new Option('No packages currently available',''));
   update();
 };
 category.onchange=render;
 choice.onchange=update;
 window.__deeCatalogRefresh=render;
 render();
}
$('artistRedeemServicePromo')?.addEventListener('click',async()=>{
 const button=$('artistRedeemServicePromo'),code=$('artistServicePromoCode').value.trim().toUpperCase(),slug=$('artistServiceChoice').value,notes=$('artistServiceNotes').value.trim(),out=statusOut('artistServicePromoStatus');
 out.textContent='';
 if(!currentUser||!account?.id){out.textContent='Please sign in to Riseroom again.';return;}
 if(!slug){out.textContent='Choose a service before applying your offer.';return;}
 if(!code){out.textContent='Enter your private promotion code.';return;}
 button.disabled=true;out.textContent='Checking your offer securely…';
 try{
  const {data,error}=await db.rpc('dee_artist_redeem_special_service',{p_service_slug:slug,p_code:code,p_artist_notes:notes||null});
  if(error)throw error;
  if(!data?.success)throw new Error(data?.message||'The promotional request could not be submitted.');
  out.textContent=`Offer accepted. Your ${data.service_name||'service'} request has been submitted for DEE RECORDS review. Amount due: ₦0.00. Reference: ${data.request_id}`;
  $('artistServicePromoCode').value='';
 }catch(err){out.textContent=err?.message||'We could not apply this offer. Please try again or contact support.';}
 finally{button.disabled=false;}
});

// Password visibility toggle (sign-in / sign-up).
$('authPasswordToggle')?.addEventListener('click',()=>{const f=$('authPassword'),t=$('authPasswordToggle'),show=f.type==='password';f.type=show?'text':'password';t.setAttribute('aria-pressed',String(show));t.setAttribute('aria-label',show?'Hide password':'Show password');});
// Returning from Flutterwave/Google with the back button restores this page from the bfcache with
// buttons still disabled; make the forms usable again.
window.addEventListener('pageshow',e=>{
  if(!e.persisted)return;
  ['googleSignIn','submitRelease','artistPaidPitchPay','artistServicePay','artistRedeemServicePromo','authSubmit'].forEach(id=>{const b=$(id);if(b)b.disabled=false;});
  artistPaidPitchBusy=false;artistServiceCheckoutBusy=false;
  ['releaseStatus','artistPaidPitchStatus','artistServicePayStatus','authStatus'].forEach(id=>status(id,''));
});

// Hide the fixed dock while the mobile keyboard is open so it never covers form fields.
(()=>{const dock=document.querySelector('.artist-bottom-dock');if(!dock)return;const vv=window.visualViewport;let baseHeight=vv?.height||window.innerHeight;let baselineTimer;const sync=()=>{const focused=document.activeElement?.matches('input,textarea,select,[contenteditable="true"]');const reduced=vv?((baseHeight-vv.height)>110):false;document.body.classList.toggle('keyboard-open',!!focused&&reduced);};window.addEventListener('orientationchange',()=>{clearTimeout(baselineTimer);baselineTimer=setTimeout(()=>{baseHeight=vv?.height||window.innerHeight;sync();},500);},{passive:true});window.addEventListener('resize',()=>{if(!vv)baseHeight=window.innerHeight;sync();},{passive:true});if(vv){vv.addEventListener('resize',sync,{passive:true});}document.addEventListener('focusin',()=>setTimeout(sync,100));document.addEventListener('focusout',()=>setTimeout(sync,220));})();
})();
;document.addEventListener('change',function(e){
  if(!e.target||e.target.id!=='linkAddonOn')return;
  var on=e.target.checked;
  var f=document.getElementById('linkAddonFields');if(f)f.hidden=!on;
  var r=document.getElementById('linkAddonRow');if(r)r.hidden=!on;
  var label='\u20a6'+(1550+(on?100:0)).toLocaleString('en-NG');
  var a=document.getElementById('artistTotal');if(a)a.textContent=label;
  var b=document.getElementById('artistBtnTotal');if(b)b.textContent=label;
});
