(()=>{
 // One code box on sign-up. Invite codes contain a dash (DEE-XXXXXXXX) and give the green badge and 10% off.
 // Referral codes (no dash, e.g. DEE3B9C6195) are sent as referral credit as before.
 const dbc=()=>window.DeePortalCtx&&window.DeePortalCtx.db;
 const $=id=>document.getElementById(id);
 const style=document.createElement('style');
 style.textContent='.invite-ok{color:#35b879!important;font-weight:700}.invite-bad{color:#e07a5f!important}';
 document.head.appendChild(style);
 let timer=null;
 const isInvite=c=>/^DEE-[A-Z0-9-]{4,}$/.test(c);
 const field=()=>$('artistReferralCode');
 const badge=(ok,text)=>{const b=$('inviteBadge');if(!b)return;b.textContent=text;b.className=ok?'p-small invite-ok':'p-small invite-bad';};
 const check=async()=>{
  const code=((field()?.value)||'').trim().toUpperCase();
  if(!code||!code.includes('-')){badge(false,'');return;}
  if(!isInvite(code)){badge(false,'That invite code is not valid.');return;}
  const email=($('authEmail')?.value||'').trim().toLowerCase();
  try{
   const {data,error}=await dbc().rpc('dee_invite_check',{p_code:code,p_email:email});
   if(error)throw error;
   const row=Array.isArray(data)?data[0]:data;
   badge(!!row?.valid,row?.reason||'That invite code is not valid.');
  }catch(_){badge(false,'Could not check the invite code. Please try again.');}
 };
 const input=field();
 if(input){
  input.addEventListener('input',()=>{clearTimeout(timer);timer=setTimeout(check,400);});
  input.addEventListener('blur',check);
  try{
   const q=new URLSearchParams(location.search).get('invite');
   if(q){input.value=q.toUpperCase();const s=$('showSignup');if(s)s.click();setTimeout(check,50);}
  }catch(_){}
 }

 // Remember an invite code when an account is being created, then redeem it once the account exists.
 const form=$('authForm');
 if(form)form.addEventListener('submit',()=>{
  const code=((field()?.value)||'').trim().toUpperCase();
  const isSignup=$('showSignup')?.getAttribute('aria-selected')==='true';
  try{if(code&&isInvite(code)&&isSignup)sessionStorage.setItem('dee-pending-invite',code);}catch(_){}
 });
 let tries=0;
 const redeem=setInterval(async()=>{
  tries++;
  let code=null;try{code=sessionStorage.getItem('dee-pending-invite');}catch(_){}
  const ready=window.DeePortalCtx&&window.DeePortalCtx.account&&window.DeePortalCtx.account.id;
  if(!code||tries>90){clearInterval(redeem);return;}
  if(!ready)return;
  clearInterval(redeem);
  try{
   const {error}=await dbc().rpc('dee_invite_redeem',{p_code:code});
   if(!error)sessionStorage.removeItem('dee-pending-invite');
  }catch(_){}
 },2000);
})();
