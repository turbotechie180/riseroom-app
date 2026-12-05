(()=>{
 // Links an artist to the referral code they typed on sign-up (no dash, e.g. DEE12EE6CCF).
 // The sign-up form saves the code in the user's metadata. Once the artist account exists,
 // this asks the database to link it to the referrer, so the sign-up counts on the referrer's profile.
 // Needs SQL_referral_claim_fix.sql. Safe to run more than once: the database links each artist only once.
 const dbc=()=>window.DeePortalCtx&&window.DeePortalCtx.db;
 let tries=0;
 const timer=setInterval(async()=>{
  tries++;
  if(tries>90){clearInterval(timer);return;}
  const ctx=window.DeePortalCtx;
  if(!ctx||!ctx.account||!ctx.account.id||!dbc())return;
  clearInterval(timer);
  try{
   const {data}=await dbc().auth.getUser();
   const raw=(data&&data.user&&data.user.user_metadata&&data.user.user_metadata.referral_code)||'';
   const code=String(raw).trim().toUpperCase().replace(/^RISE/,'DEE');
   if(!code||code.includes('-'))return; // invite codes (with a dash) are handled by artist-invite.js
   const done='dee-ref-claimed-'+code;
   if(localStorage.getItem(done))return;
   const {data:res,error}=await dbc().rpc('dee_claim_referral_code',{p_code:code});
   if(!error&&res&&res.ok)localStorage.setItem(done,'1');
  }catch(_){}
 },2000);
})();
