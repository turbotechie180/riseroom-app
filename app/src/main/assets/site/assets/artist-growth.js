/* Artist Portal growth features (need BACKEND_PROPOSAL_growth_pack.sql; each hides itself if not installed):
   ⭐ Song of the day banner + badge · 🔥 listening streak · 📊 this month's earnings in Wallet · 🎁 first-song offer */
(()=>{'use strict';
const ctx=()=>window.DeePortalCtx;const db=()=>ctx()&&ctx().db;
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const naira=k=>'₦'+(Number(k||0)/100).toLocaleString('en-NG',{maximumFractionDigits:2});
const st=document.createElement('style');
st.textContent=`.dg-card{margin:0 0 14px;padding:14px 16px;border-radius:18px;border:1px solid rgba(214,168,59,.45);background:linear-gradient(135deg,rgba(214,168,59,.14),rgba(214,168,59,.03));display:grid;gap:4px}
.dg-card b{font-size:15px}.dg-card p{margin:0;font-size:13px;opacity:.85;line-height:1.5}.dg-row{display:flex;gap:10px;flex-wrap:wrap}
.dg-chip{display:inline-flex;align-items:center;gap:6px;padding:8px 12px;border-radius:999px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.1);font-size:13px;font-weight:700}
.dg-code{display:inline-block;margin-top:6px;padding:8px 14px;border-radius:12px;border:1px dashed #d6a83b;font-weight:800;letter-spacing:.12em;color:#f3dc9a;cursor:pointer;background:rgba(0,0,0,.25)}
.dg-sum{display:grid;grid-template-columns:repeat(2,1fr);gap:8px;margin-top:8px}.dg-sum div{padding:10px 12px;border-radius:14px;background:rgba(255,255,255,.04)}.dg-sum strong{display:block;font-size:18px}.dg-sum span{font-size:12px;opacity:.7}
.le-new.le-sod{background:linear-gradient(135deg,#ffcf5a,#ff9d2e)!important;color:#1b1206!important}.le-new.le-mile{background:rgba(255,255,255,.1)!important;color:#f3dc9a!important}`;
document.head.appendChild(st);
const host=(id,cls)=>{const sec=document.getElementById(id);if(!sec)return null;let el=sec.querySelector('.'+cls);if(!el){el=document.createElement('div');el.className=cls;const head=sec.querySelector('.ap-page-head');if(head&&head.nextSibling)sec.insertBefore(el,head.nextSibling);else sec.prepend(el);}return el;};

async function sod(){
 const {data,error}=await db().rpc('dee_song_of_the_day');if(error)return;
 const el=host('tab-listen','dg-sod');if(!el)return;
 if(data&&data.song_id){window.__deeSOD=data.song_id;if(window.DeeListenEarnRedraw)window.DeeListenEarnRedraw();
  el.innerHTML=`<div class="dg-card"><b>⭐ Song of the day: ${esc(data.song_title)}</b><p>${esc(data.artist_name||'')} earns extra for every listen by someone else today. Give it a listen!</p></div>`;}
 else{window.__deeSOD=null;el.innerHTML='';}
}
async function streak(){
 const {data,error}=await db().rpc('dee_my_streak');if(error||!data)return;
 const el=host('tab-listen','dg-streak');if(!el)return;
 if(!document.getElementById('dg-stk-css')){const st=document.createElement('style');st.id='dg-stk-css';st.textContent='.stk{margin:0 0 16px;padding:14px 16px;border-radius:18px;background:linear-gradient(135deg,rgba(255,138,60,.14),rgba(217,182,93,.08) 60%,rgba(255,255,255,.03));border:1px solid rgba(255,170,90,.28)}.stk-top{display:flex;align-items:center;gap:10px}.stk-fire{font-size:26px;line-height:1}.stk-n{font-weight:800;font-size:17px}.stk-sub{font-size:13px;opacity:.75;margin-top:2px}.stk-bar{position:relative;height:8px;margin:14px 0 8px;border-radius:99px;background:rgba(255,255,255,.08);overflow:hidden}.stk-bar i{position:absolute;left:0;top:0;bottom:0;border-radius:99px;background:linear-gradient(90deg,#ff8a3c,#f2c46d)}.stk-steps{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}.stk-step{padding:8px 4px;border-radius:12px;text-align:center;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.07)}.stk-step b{display:block;font-size:14px}.stk-step span{display:block;font-size:11px;opacity:.7;margin-top:1px}.stk-step.done{background:rgba(242,196,109,.16);border-color:rgba(242,196,109,.45)}.stk-step.done b{color:#f2c46d}.stk-step.next{border-color:#ff8a3c;box-shadow:0 0 0 1px #ff8a3c inset}.stk-note{font-size:12.5px;opacity:.7;margin:10px 0 0}';document.head.appendChild(st);}
 const n=Number(data.streak)||0,pos=Number(data.cycle_day)||0,nextDay=Number(data.next_day)||3,left=Number(data.days_left)||nextDay,nextK=Number(data.next_kobo)||0;
 const tiers=Array.isArray(data.tiers)&&data.tiers.length?data.tiers:[{days:3,kobo:1000},{days:7,kobo:5000},{days:14,kobo:15000},{days:30,kobo:50000}];
 const prev=tiers.filter(t=>t.days<=pos).map(t=>t.days).pop()||0;
 const pct=Math.max(4,Math.min(100,Math.round((pos-prev)/Math.max(1,nextDay-prev)*100)));
 const head=n===0?'Start your streak today':`${n}-day streak`;
 const sub=nextK?`${left} more day${left===1?'':'s'} to a ${naira(nextK)} bonus`:'';
 const msg=n===0?'Listen to a song for 60 seconds every day. Miss a day and the streak starts again from day 1.':data.listened_today?'Done for today. Come back tomorrow to keep it going.':'Listen today to keep your streak alive. Miss a day and it starts again.';
 el.innerHTML=`<div class="stk"><div class="stk-top"><span class="stk-fire" aria-hidden="true">🔥</span><div><div class="stk-n">${esc(head)}</div>${sub?`<div class="stk-sub">${esc(sub)}</div>`:''}</div></div>`+
  `<div class="stk-bar" aria-hidden="true"><i style="width:${pct}%"></i></div>`+
  `<div class="stk-steps">${tiers.map(t=>`<div class="stk-step${pos>=t.days?' done':''}${t.days===nextDay?' next':''}"><b>${naira(t.kobo)}</b><span>${t.days} days</span></div>`).join('')}</div>`+
  `<p class="stk-note">${esc(msg)}</p></div>`;
}
async function month(){
 const {data,error}=await db().rpc('dee_my_month_summary');if(error||!data||!data.month)return;
 const sec=document.getElementById('tab-wallet');if(!sec)return;
 let el=sec.querySelector('.dg-month');if(!el){el=document.createElement('div');el.className='p-card dg-month';const cards=sec.querySelectorAll('.p-card');const after=cards[0];if(after&&after.parentNode)after.parentNode.insertBefore(el,after.nextSibling);else sec.appendChild(el);}
 const top=data.top_song&&data.top_song.song_title?`<p class="p-small" style="margin:10px 0 0">🏆 Your top song this month: <b>${esc(data.top_song.song_title)}</b> (${Number(data.top_song.plays)} play${Number(data.top_song.plays)===1?'':'s'})</p>`:'';
 el.innerHTML=`<h3 style="margin:0">📊 ${esc(data.month)}</h3><p class="p-small" style="margin:4px 0 0">You earned <b>${naira(data.total_kobo)}</b> this month.</p>
 <div class="dg-sum"><div><strong>${naira(data.listening_kobo)}</strong><span>From listening (${Number(data.my_listens)||0})</span></div><div><strong>${naira(data.songs_kobo)}</strong><span>From your songs (${Number(data.song_plays)||0} plays)</span></div><div><strong>${naira(data.bonus_kobo)}</strong><span>Bonuses &amp; referrals</span></div><div><strong>${naira(data.total_kobo)}</strong><span>Total</span></div></div>${top}`;
}
async function welcome(){
 const {data,error}=await db().rpc('dee_welcome_offer');if(error||!data||!data.code)return;
 ['tab-submit','tab-home'].forEach(id=>{const el=host(id,'dg-welcome');if(!el)return;
  el.innerHTML=`<div class="dg-card"><b>🎁 First song offer</b><p>${esc(data.text)}</p><span class="dg-code" role="button" tabindex="0" title="Tap to copy">${esc(data.code)}</span></div>`;
  const c=el.querySelector('.dg-code');c.onclick=()=>{try{navigator.clipboard.writeText(data.code);c.textContent='Copied ✓';setTimeout(()=>c.textContent=data.code,1500);}catch(_){}};});
}
let started=false;
function run(){if(!db()||!ctx().user)return false;
 sod().catch(()=>{});streak().catch(()=>{});month().catch(()=>{});welcome().catch(()=>{});return true;}
const w=setInterval(()=>{if(run()){clearInterval(w);started=true;}},800);
document.addEventListener('dee:earned',()=>{setTimeout(()=>{streak().catch(()=>{});month().catch(()=>{});},1500);});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&started){sod().catch(()=>{});streak().catch(()=>{});}});
})();
