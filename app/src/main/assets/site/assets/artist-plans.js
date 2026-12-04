window.deeSafeMsg=window.deeSafeMsg||function(m){var t=String(m||'');if(/column|relation|function|permission denied|violates|duplicate key|syntax|PGRST|schema|constraint|could not find|postgres|sql|jwt|rpc|stack/i.test(t))return 'Something went wrong on our side. Please try again. If it keeps happening, contact Riseroom support.';return t;};
(()=>{
 const dbc=()=>window.DeePortalCtx.db;
 // Artist passes: monthly ₦2,500 and annual ₦20,000 (manual renewal, no auto-renew).
 // The server decides the price from the plan name, never from this page.
 const FEE_NAIRA=50;
 const PLAN_LABELS={monthly:'Monthly artist pass',annual:'Annual artist pass'};
 const status=()=>document.getElementById('artistPlanStatus');
 const say=t=>{const s=status();if(s)s.textContent=t;};
 let busy=false;

 const style=document.createElement('style');
 style.textContent='#artistServiceDescription{white-space:pre-line}.artist-plans-grid{display:grid;gap:14px;grid-template-columns:1fr}@media(min-width:720px){.artist-plans-grid{grid-template-columns:1fr 1fr}}.artist-plan{display:flex;flex-direction:column;gap:8px}.artist-plan h3{margin:0}.artist-plan-price{font-size:15px;margin:0}.artist-plan-price strong{font-size:26px}.artist-plan .p-btn{margin-top:auto}.artist-plan-perks{margin:0;padding-left:18px;font-size:14px;line-height:1.6}';
 document.head.appendChild(style);

 document.addEventListener('click',async e=>{
  const btn=e.target.closest&&e.target.closest('[data-plan]');
  if(!btn)return;
  e.preventDefault();
  const plan=btn.dataset.plan;
  if(!PLAN_LABELS[plan]||busy)return;
  const url=window.DEE_SUPABASE_URL,key=window.DEE_SUPABASE_ANON_KEY;
  if(!url||!key){say('Secure payment is not configured. Please contact Riseroom support. You have not been charged.');return;}
  busy=true;btn.disabled=true;say('Preparing secure Flutterwave checkout…');
  try{
   const {data:sessionData,error:sessionError}=await dbc().auth.getSession();
   if(sessionError)throw sessionError;
   const session=sessionData?.session;
   if(!session?.access_token)throw new Error('Your secure session has expired. Sign in again before paying.');
   const email=session.user?.email||'';
   const response=await fetch(`${url.replace(/\/$/,'')}/functions/v1/flutterwave-initialize`,{
    method:'POST',
    headers:{'Content-Type':'application/json','apikey':key,'Authorization':`Bearer ${session.access_token}`},
    body:JSON.stringify({
     source:'artist_portal',
     service:PLAN_LABELS[plan],service_name:PLAN_LABELS[plan],
     service_slug:plan==='annual'?'artist-pass-annual':'artist-pass-monthly',
     name:(window.DeePortalCtx?.account?.display_name)||'DEE RECORDS Artist',
     email,artist_email:email,
     artist_account_id:window.DeePortalCtx?.account?.id||null,
     artist_user_id:session.user?.id||null,
     country:'Nigeria',
     phone:'',
     details:`Artist Portal ${PLAN_LABELS[plan]} purchase. Renewal is manual.`,
     payment_agreement_accepted:true,
     payment_agreement_version:'DEE-PAYMENT-TERMS-2026-11-03-v1'
    })
   });
   const raw=await response.text();
   let data={};try{data=raw?JSON.parse(raw):{}}catch(_){data={error:raw||'Payment server returned an unreadable response.'}}
   if(!response.ok)throw new Error(data.error||data.message||`Payment server returned HTTP ${response.status}.`);
   const checkoutUrl=data.checkout_url||data.payment_link||data.data?.link;
   const reference=data.tx_ref||data.reference;
   if(!checkoutUrl||!reference)throw new Error(data.error||'Payment server did not return a valid Flutterwave checkout link.');
   const parsed=new URL(checkoutUrl);
   if(parsed.protocol!=='https:'||!/(flutterwave\.com|ravepay\.co)/i.test(parsed.hostname))throw new Error('Payment server returned an unrecognised checkout address.');
   try{sessionStorage.setItem('dee-last-order',reference);sessionStorage.setItem('dee-artist-pass-pending',JSON.stringify({reference,plan,createdAt:new Date().toISOString()}));}catch(_){}
   say('Checkout ready. Opening TURBO Pay…');
   if(!(window.TurboPay&&window.TurboPay.open({reference:reference,link:checkoutUrl})))window.location.assign(checkoutUrl);
  }catch(err){
   const net=/^(load failed|failed to fetch|networkerror)/i.test(err?.message||'');
   say(net?'We could not reach the secure payment server, so you have not been charged.':(window.deeSafeMsg(err?.message)||'Payment setup failed.')+' If money was deducted, do not pay again; contact Riseroom support with your transaction reference.');
   busy=false;btn.disabled=false;
  }
 });
})();
