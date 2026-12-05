/* Artist Hub: "My referrals" card with your code, sign-ups (of 100) and money earned. Needs SQL_referral_program.sql; hides itself if not installed. */
(()=>{'use strict';
const ctx=()=>window.DeePortalCtx;
const db=()=>ctx()&&ctx().db;
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const naira=k=>'₦'+(Number(k||0)/100).toLocaleString('en-NG',{maximumFractionDigits:0});

const st=document.createElement('style');
st.textContent=`.rf-card{margin:0 0 14px;padding:14px 16px;border-radius:18px;border:1px solid rgba(214,168,59,.45);background:linear-gradient(135deg,rgba(214,168,59,.14),rgba(214,168,59,.03));display:grid;gap:6px}
.rf-card b{font-size:15px}.rf-card p{margin:0;font-size:13px;opacity:.85;line-height:1.5}
.rf-code{display:inline-block;justify-self:start;padding:8px 14px;border-radius:12px;border:1px dashed #d6a83b;font-weight:800;letter-spacing:.12em;color:#f3dc9a;cursor:pointer;background:rgba(0,0,0,.25)}
.rf-sum{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:6px}.rf-sum div{padding:10px 12px;border-radius:14px;background:rgba(255,255,255,.04)}.rf-sum strong{display:block;font-size:18px}.rf-sum span{font-size:12px;opacity:.7}`;
document.head.appendChild(st);

function mount(){
 const sec=document.getElementById('tab-hub');
 if(!sec)return null;
 let el=sec.querySelector('.rf-card');
 if(el)return el;
 el=document.createElement('div');
 el.className='rf-card';
 el.hidden=true;
 const body=document.getElementById('hubBody');
 const head=sec.querySelector('.ap-page-head');
 if(body)sec.insertBefore(el,body);
 else if(head)head.after(el);
 else sec.prepend(el);
 return el;
}

async function load(){
 const el=mount();
 if(!el||!db())return;
 const {data,error}=await db().rpc('dee_artist_my_referral_summary');
 if(error||!data){el.hidden=true;return;}
 const limit=Number(data.limit)||100;
 el.hidden=false;
 el.innerHTML=`<b>🤝 My referrals</b>
  <p>Share your code. ₦50 when someone signs up with it, ₦20 when they listen for the first time, and ₦50 when they submit their first song. Money goes into your wallet straight away.</p>
  <span class="rf-code" role="button" tabindex="0" title="Tap to copy">${esc(String(data.referral_code||'—').replace(/^DEE/i,'RISE'))}</span>
  <div class="rf-sum">
   <div><strong>${Number(data.signed_up)||0}</strong><span>Signed up</span></div>
   <div><strong>${Number(data.rewarded_signups)||0}/${limit}</strong><span>Rewarded</span></div>
   <div><strong>${naira(data.earned_kobo)}</strong><span>Earned</span></div>
  </div>`;
 const c=el.querySelector('.rf-code');
 const copy=()=>{try{navigator.clipboard.writeText(String(data.referral_code||'').replace(/^DEE/i,'RISE'));c.textContent='Copied ✓';setTimeout(()=>c.textContent=String(data.referral_code||'—').replace(/^DEE/i,'RISE'),1500);}catch(_){}};
 c.onclick=copy;
 c.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();copy();}};
}

let started=false;
const w=setInterval(()=>{
 if(db()&&ctx().user){
  clearInterval(w);started=true;
  load().catch(()=>{});
 }
},800);
document.addEventListener('dee:earned',()=>{setTimeout(()=>{load().catch(()=>{});},1500);});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&started)load().catch(()=>{});});
})();
