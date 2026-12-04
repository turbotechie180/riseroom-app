window.deeSafeMsg=window.deeSafeMsg||function(m){var t=String(m||'');if(/column|relation|function|permission denied|violates|duplicate key|syntax|PGRST|schema|constraint|could not find|postgres|sql|jwt|rpc|stack/i.test(t))return 'Something went wrong on our side. Please try again. If it keeps happening, contact Riseroom support.';return t;};
(()=>{
 // DEE RECORDS wallet: balance card, saved payout account, one-tap withdrawal (approved by DEE RECORDS), activity.
 const dbc=()=>window.DeePortalCtx&&window.DeePortalCtx.db;
 const $=id=>document.getElementById(id);
 const naira=k=>'₦'+(Number(k||0)/100).toLocaleString('en-NG',{minimumFractionDigits:0,maximumFractionDigits:2});
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const fmt=v=>v?new Date(v).toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'Africa/Lagos'}):'';
 const fmtT=v=>v?new Date(v).toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',timeZone:'Africa/Lagos'}):'';
 // Time left on a withdrawal's 24-hour hold, shown while it waits for approval
 const holdTxt=r=>{if(r.status!=='pending'||!r.release_at)return'';const ms=new Date(r.release_at)-Date.now();if(ms<=0)return' · Ready for review';const h=Math.floor(ms/3600000),m=Math.floor(ms%3600000/60000);return` · Ready to send in ${h}h ${m}m`;};
 const FEE=5000; // ₦50 withdrawal fee
 let MIN_WD=100000; // Backend requires at least ₦1,000; never display a lower minimum.
 const KIND={listener:['🎧','Listen earnings'],owner:['🎵','Song earnings'],referral:['🤝','Referral'],migrated:['↺','Opening balance'],admin_credit:['🎁','Credit from Riseroom'],task_reward:['🎯','Task reward'],gift:['🎁','Gift from a fan']};
const ACT_STATUS={pending:'Being checked',available:'Available',requested:'Withdrawing',paid:'Paid out',reversed:'Cancelled',spent:'Spent'};
const ACT_NOTE={pending:'Being checked. It moves to your balance once your proof is confirmed.',available:'In your balance. You can withdraw it from your balance.',requested:'Your withdrawal is being processed.',paid:'Paid out to your bank account.',reversed:'Cancelled. The proof was not approved, so this amount was removed.',spent:'You used this from your balance (airtime, data, a gift or the music room). See Spent under Spend your balance.'};
 const STATUS={pending:'Being checked',available:'Available',requested:'Withdrawing',paid:'Paid out',reversed:'Reversed',spent:'Spent'};
 const WSTATUS={pending:['⏳','Waiting for approval','wa'],paid:['✅','Sent to your bank','ok'],rejected:['↩️','Returned to balance','bad']};
 const HIDE_KEY='dee_wallet_hide';
 let E=null,S=null,ACC=null,BANKS=null,busy=false,hidden=false,tabSel='activity';
 try{hidden=localStorage.getItem(HIDE_KEY)==='1';}catch(_){}

 const css=document.createElement('style');
 css.textContent=`
 #tab-wallet .dw-hero{position:relative;overflow:hidden;padding:20px;border-radius:24px;border:1px solid rgba(217,182,93,.35);
  background:radial-gradient(120% 140% at 100% 0%,rgba(217,182,93,.28),transparent 55%),linear-gradient(160deg,#1b2433,#0f141c);box-shadow:0 18px 40px -18px rgba(0,0,0,.8)}
 #tab-wallet .dw-hero:after{content:"";position:absolute;right:-60px;bottom:-80px;width:220px;height:220px;border-radius:50%;background:repeating-radial-gradient(circle,rgba(255,255,255,.05) 0 1px,transparent 1px 6px);pointer-events:none}
 .dw-top{display:flex;justify-content:space-between;align-items:center;gap:10px}
 .dw-lbl{display:flex;align-items:center;gap:8px;font-size:13px;opacity:.85}
 .dw-eye{background:none;border:0;color:inherit;font-size:16px;cursor:pointer;padding:2px;opacity:.85}
 .dw-hist{background:none;border:0;color:#f0d991;font:600 13px inherit;cursor:pointer;padding:0}
 .dw-amt{font-size:38px;font-weight:900;letter-spacing:-.02em;margin:8px 0 2px;color:#fff;font-variant-numeric:tabular-nums}
 .dw-sub{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
 .dw-sub span{font-size:12px;padding:5px 10px;border-radius:999px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.08)}
 .dw-actions{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:16px;position:relative;z-index:1}
 .dw-btn{display:flex;align-items:center;justify-content:center;gap:8px;min-height:50px;border-radius:16px;border:0;font:800 15px inherit;cursor:pointer;font-family:inherit}
 .dw-btn.gold{background:linear-gradient(180deg,#ebc865,#c99a30);color:#15110a;box-shadow:0 10px 24px -10px rgba(217,182,93,.7)}
 .dw-btn.dark{background:rgba(255,255,255,.08);color:#f6f5f1;border:1px solid rgba(255,255,255,.12)}
 .dw-split{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px;position:relative;z-index:1}
 .dw-split div{border-radius:14px;background:rgba(0,0,0,.28);border:1px solid rgba(255,255,255,.07);padding:10px 12px;min-width:0}
 .dw-split span{display:block;font-size:12px;opacity:.75}.dw-split b{display:block;font-size:18px;margin-top:2px;font-variant-numeric:tabular-nums}.dw-split small{display:block;font-size:11px;opacity:.6;margin-top:2px}
 .dw-split .add b{color:#f0d991}
 .dw-amt.neg{color:#ff9d8a}
 .dw-test-credit{border:1px dashed rgba(217,182,93,.55);background:rgba(217,182,93,.07)}.dw-test-credit .amt{font-size:26px;font-weight:900;color:#f0d991;margin:6px 0}.dw-test-credit .tag{display:inline-block;font-size:10px;font-weight:900;letter-spacing:.08em;padding:4px 8px;border-radius:999px;background:rgba(217,182,93,.16);color:#f0d991}
 .dw-owed{position:relative;z-index:1;margin-top:10px;border-radius:14px;padding:10px 12px;background:rgba(255,120,100,.1);border:1px solid rgba(255,140,120,.35);font-size:12.5px;line-height:1.45;color:#ffd5cc}
 .dw-owed b{color:#fff}
 .dw-days{display:inline-flex;align-items:center;gap:6px;margin-top:10px;font-size:12px;padding:6px 10px;border-radius:999px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.1);position:relative;z-index:1}
 .dw-btn:disabled{opacity:.45;cursor:not-allowed;box-shadow:none}
 .dw-note{font-size:12.5px;margin:10px 0 0;opacity:.8;position:relative;z-index:1}
 .dw-prog{height:6px;border-radius:99px;background:rgba(255,255,255,.1);overflow:hidden;margin-top:8px}.dw-prog i{display:block;height:100%;background:linear-gradient(90deg,#c99a30,#f0d991)}
 .dw-sec{display:flex;justify-content:space-between;align-items:center;margin:0 0 10px}.dw-sec h3{margin:0;font-size:16px}
 .dw-link{background:none;border:0;color:#d9b65d;font:700 13px inherit;cursor:pointer;padding:0;font-family:inherit}
 .dw-acc{display:flex;align-items:center;gap:12px;padding:12px;border-radius:16px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08)}
 .dw-av{flex:none;display:grid;place-items:center;width:44px;height:44px;border-radius:14px;background:linear-gradient(160deg,#d9b65d,#8f6c22);color:#15110a;font-weight:900;font-size:17px}
 .dw-acc b{display:block;font-size:15px}.dw-acc small{display:block;font-size:12.5px;opacity:.75;margin-top:2px}
 .dw-ver{font-size:11px;font-weight:800;color:#7fd39e;margin-left:6px}
 .dw-add{width:100%;display:flex;align-items:center;gap:12px;padding:14px;border-radius:16px;border:1.5px dashed rgba(217,182,93,.45);background:rgba(217,182,93,.05);color:inherit;font:inherit;cursor:pointer;text-align:left}
 .dw-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
 .dw-stats div{padding:12px;border-radius:14px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.07)}
 .dw-stats strong{display:block;font-size:16px}.dw-stats span{font-size:11.5px;opacity:.7}
 .dw-tabs{display:flex;gap:6px;padding:4px;border-radius:14px;background:rgba(255,255,255,.05);margin-bottom:10px}
 .dw-tabs button{flex:1;min-height:38px;border:0;border-radius:10px;background:none;color:inherit;font:700 13px inherit;cursor:pointer;font-family:inherit;opacity:.7}
 .dw-tabs button.on{background:rgba(217,182,93,.18);color:#f0d991;opacity:1}
 .dw-item{display:flex;align-items:center;gap:12px;padding:11px 2px;border-bottom:1px solid rgba(255,255,255,.06)}
 .dw-item:last-child{border-bottom:0}
 .dw-ic{flex:none;display:grid;place-items:center;width:38px;height:38px;border-radius:12px;background:rgba(255,255,255,.06);font-size:17px}
 .dw-item .t{flex:1;min-width:0}.dw-item .t b{display:block;font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.dw-item .t small{font-size:12px;opacity:.65}
 .dw-item .a{font-weight:800;font-size:14px;white-space:nowrap;text-align:right}.dw-item .a small{display:block;font-size:11px;font-weight:600;opacity:.7}
 .dw-plus{color:#7fd39e}.dw-minus{color:#f6f5f1}.st-ok{color:#7fd39e}.st-wa{color:#f0d991}.st-bad{color:#ff9b82}
 .dw-empty{padding:16px 4px;font-size:13.5px;opacity:.7;text-align:center}
 .dw-sheet{position:fixed;inset:0;z-index:2147483000;display:none;color:#f6f5f1;font-family:inherit}
 .dw-sheet.on{display:block}
 .dw-sheet .bg{position:absolute;inset:0;background:rgba(3,4,6,.66);backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px)}
 .dw-sheet .pn{position:absolute;left:0;right:0;bottom:0;max-width:560px;margin:0 auto;max-height:88dvh;overflow:auto;padding:10px 18px calc(22px + env(safe-area-inset-bottom,0px));
  border-radius:26px 26px 0 0;background:#151c27;border:1px solid rgba(255,255,255,.08);border-bottom:0;animation:dwUp .32s cubic-bezier(.2,.8,.2,1)}
 @keyframes dwUp{from{transform:translateY(40px);opacity:0}to{transform:none;opacity:1}}
 .dw-grip{width:44px;height:4px;border-radius:4px;background:rgba(255,255,255,.18);margin:2px auto 12px}
 .dw-sh{display:flex;justify-content:space-between;align-items:center;margin-bottom:14px}.dw-sh h3{margin:0;font-size:19px}
 .dw-x{background:rgba(255,255,255,.08);border:0;color:inherit;width:34px;height:34px;border-radius:50%;font-size:18px;cursor:pointer}
 .dw-big{text-align:center;padding:10px 0 16px}.dw-big small{opacity:.7;font-size:13px}.dw-big div{font-size:40px;font-weight:900;letter-spacing:-.02em;margin-top:4px}
 .dw-f{display:grid;gap:12px}.dw-f label{display:grid;gap:6px;font-size:13.5px;opacity:.95}
 .dw-f select{-webkit-appearance:none;appearance:none;padding-right:40px!important;background:#0d131b url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8'%3E%3Cpath d='M1 1l5 5 5-5' stroke='%23d9b65d' stroke-width='2' fill='none'/%3E%3C/svg%3E") no-repeat right 16px center!important}
 .dw-f input,.dw-f select{width:100%;box-sizing:border-box;min-height:50px;padding:12px 14px;border-radius:14px;border:1px solid rgba(255,255,255,.14);background:#0d131b;color:#f6f5f1;font-size:16px;font-family:inherit}
 .dw-f input:focus,.dw-f select:focus{outline:2px solid rgba(217,182,93,.55);border-color:transparent}
 .dw-found{padding:12px 14px;border-radius:14px;background:rgba(127,211,158,.08);border:1px solid rgba(127,211,158,.35);font-size:14px}
 .dw-msg{font-size:13.5px;margin:0;min-height:18px}.dw-msg.bad{color:#ff9b82}
 .dw-banks{max-height:260px;overflow:auto;border-radius:14px;border:1px solid rgba(255,255,255,.1);background:#0d131b}
 .dw-banks button{display:flex;align-items:center;gap:10px;width:100%;padding:11px 12px;border:0;border-bottom:1px solid rgba(255,255,255,.05);background:none;color:inherit;font:inherit;font-size:14.5px;text-align:left;cursor:pointer}
 .dw-banks button i{flex:none;display:grid;place-items:center;width:30px;height:30px;border-radius:10px;background:rgba(217,182,93,.16);color:#f0d991;font-style:normal;font-weight:800;font-size:13px}
 .dw-done{text-align:center;padding:14px 0 6px}.dw-done .ck{width:72px;height:72px;margin:0 auto 12px;border-radius:50%;display:grid;place-items:center;font-size:34px;background:rgba(127,211,158,.14);border:2px solid #7fd39e;animation:dwPop .4s ease}
 @keyframes dwPop{0%{transform:scale(.6);opacity:0}70%{transform:scale(1.08)}100%{transform:scale(1);opacity:1}}
 .dw-done h3{margin:0 0 6px}.dw-done p{margin:0 0 16px;opacity:.8;font-size:14px}
 .dw-row{display:flex;justify-content:space-between;gap:10px;padding:9px 0;border-bottom:1px solid rgba(255,255,255,.06);font-size:14px}.dw-row:last-child{border-bottom:0}
 .dw-row span{opacity:.7}
 `;
 document.head.appendChild(css);

 // ---------- layout ----------
 function build(){
  const sec=$('tab-wallet');if(!sec||sec.dataset.dw)return;sec.dataset.dw='1';
  [...sec.children].forEach(c=>{if(!c.matches('header')&&c.id!=='walletAdsBlock')c.remove();});
  sec.insertAdjacentHTML('beforeend',`
  <div class="p-card dw-hero" id="dwHero">
   <div class="dw-top"><span class="dw-lbl">Your balance <button type="button" class="dw-eye" id="dwEye" aria-label="Show or hide balance">👁</button></span><button type="button" class="dw-hist" id="dwHistBtn">History ›</button></div>
   <div class="dw-amt" id="walletBalance">—</div>
   <div class="dw-sub" id="dwSub"></div>
   <div class="dw-split" id="dwSplit" hidden><div><span>Earnings</span><b id="dwEarnK">—</b><small>You can withdraw this</small></div><div class="add"><span>Added money</span><b id="dwAddK">—</b><small>For use in ${'Riseroom'}</small></div></div>
   <div class="dw-owed" id="dwOwed" hidden></div>
   <div class="dw-actions"><button type="button" class="dw-btn gold" id="dwAddBtn">＋ Add money</button><button type="button" class="dw-btn dark" id="walletWithdrawBtn" disabled>↗ Withdraw</button></div>
   <span class="dw-days" id="dwDays" hidden></span>
   <p class="dw-note" id="walletMinNote"></p>
   <p class="p-status" id="walletFrozen" hidden>Withdrawals are paused right now. Check back soon.</p>
  </div>
  <div class="p-card dw-test-credit" id="dwTestCredit" hidden><span class="tag">TEST CREDIT · NOT WITHDRAWABLE</span><h3 style="margin:10px 0 2px">TURBO test balance</h3><div class="amt" id="dwTestCreditAmount">₦0</div><p class="dw-note" id="dwTestCreditNote">This is a separate test-only credit. It is not included in your real wallet balance and cannot be withdrawn or spent.</p></div>
  <div class="p-card"><div class="dw-sec"><h3>Payout account</h3><button type="button" class="dw-link" id="dwAccEdit" hidden>Change</button></div><div id="dwAcc"><p class="dw-empty">Loading…</p></div></div>
  <div class="p-card"><div class="dw-stats"><div><strong id="walletPending">—</strong><span>Being checked</span></div><div><strong id="walletRequested">—</strong><span>Withdrawing</span></div><div><strong id="walletPaid">—</strong><span>Paid out</span></div></div></div>
  <div class="p-card" id="dwHist"><div class="dw-tabs"><button type="button" data-dwt="activity" class="on">Activity</button><button type="button" data-dwt="withdrawals">Withdrawals</button></div><div id="dwList"><p class="dw-empty">Loading…</p></div>
   <p class="p-small" style="margin:12px 0 0;opacity:.7">Listen &amp; Earn: ₦10 for each song you listen to for 60 seconds (up to <span id="dwCap">3</span> songs a day). Artists do not earn from listens to their own songs. Referrals: ₦100 when an artist you invite makes their first paid order. <a href="artist-rules.html">Read the rules</a>.</p></div>
  <div class="dw-sheet" id="dwSheet" role="dialog" aria-modal="true"><div class="bg" data-dwclose></div><div class="pn"><div class="dw-grip"></div><div id="dwSheetBody"></div></div></div>`);
  // the sheet must live on <body>: the portal's tab sections use transforms, which would trap a fixed panel off-screen
  const sh=$('dwSheet');if(sh&&sh.parentElement!==document.body){const old=document.querySelectorAll('body > #dwSheet');old.forEach(x=>x!==sh&&x.remove());document.body.appendChild(sh);}
  $('dwEye').onclick=()=>{hidden=!hidden;try{localStorage.setItem(HIDE_KEY,hidden?'1':'0');}catch(_){}paint();};
  $('dwHistBtn').onclick=()=>$('dwHist').scrollIntoView({behavior:'smooth',block:'start'});
  $('dwAddBtn').onclick=()=>{if(window.RRSpend&&window.RRSpend.addMoney)window.RRSpend.addMoney();else{try{window.DeePortalCtx.go('listen');}catch(_){}}};
  $('walletWithdrawBtn').onclick=async()=>{
   const b=$('walletWithdrawBtn');
   if(b.dataset.pass==='1'&&ACC){
    if(!confirm('Withdrawals are free on '+((S&&S.withdraw_days)||'payout days')+'. Pay ₦100 from your wallet to withdraw today?'))return;
    b.disabled=true;
    try{await window.RRShop.buyPass();await load();}catch(e){b.disabled=false;const m=$('walletMinNote');if(m)m.textContent=window.deeSafeMsg(e.message)||'Could not get the pass. Try again.';return;}
   }
   ACC?sheetWithdraw():sheetAccount(true);};
  $('dwAccEdit').onclick=()=>sheetAccount(false);
  sec.querySelectorAll('[data-dwt]').forEach(b=>b.onclick=()=>{tabSel=b.dataset.dwt;sec.querySelectorAll('[data-dwt]').forEach(x=>x.classList.toggle('on',x===b));paintList();});
  $('dwSheet').addEventListener('click',e=>{if(e.target.closest('[data-dwclose]'))closeSheet();});
 }
 const can=()=>Number(E&&(E.withdrawable_kobo??E.available_kobo)||0);
 const mask=n=>'•••• '+String(n||'').slice(-4);
 const initials=t=>String(t||'?').replace(/[^A-Za-z ]/g,'').split(' ').filter(Boolean).slice(0,2).map(w=>w[0]).join('').toUpperCase()||'🏦';

 function paint(){
  if(!E)return;
  const k=can();
  const tot=S&&S.balance_kobo!=null?Number(S.balance_kobo):Number(E.available_kobo||0);
  $('walletBalance').textContent=hidden?'₦ ••••':(tot<0?'−'+naira(-tot):naira(tot));
  $('walletBalance').classList.toggle('neg',tot<0&&!hidden);
  $('dwSplit').hidden=!S;
  if(S){$('dwEarnK').textContent=hidden?'••':naira(S.earn_kobo);$('dwAddK').textContent=hidden?'••':naira(S.added_kobo);}
  const owed=Number(S&&S.owed_kobo||0);
  $('dwOwed').hidden=!(owed>0);
  if(owed>0)$('dwOwed').innerHTML=`<b>−${naira(owed)}</b> in Listen &amp; Earn promotion fees. Each of your songs in Listen &amp; Earn costs ${naira(S.song_fee_kobo||2000)} every ${Number(S.song_fee_days||2)} days. Your next money pays this off first.`;
  const days=S&&S.withdraw_days&&S.withdraw_days!=='any day'?S.withdraw_days:'',wdToday=!days||S.withdraw_next==='today';
  $('dwDays').hidden=!days;
  if(days)$('dwDays').textContent=(wdToday?`📅 Withdrawals are open today`:`📅 Withdrawals open on ${days}. Next: ${S.withdraw_next}`)+` · up to ${naira(Math.min(100000,Number(S&&S.withdraw_max_kobo||100000)))}`;
  $('dwEye').textContent=hidden?'🙈':'👁';
  const sub=[];
  if(Number(E.pending_kobo)>0)sub.push(`⏳ ${hidden?'••':naira(E.pending_kobo)} being checked`);
  if(Number(E.requested_kobo)>0)sub.push(`↗ ${hidden?'••':naira(E.requested_kobo)} withdrawing`);
  $('dwSub').innerHTML=sub.map(s=>`<span>${esc(s)}</span>`).join('');
  $('walletPending').textContent=naira(E.pending_kobo);$('walletRequested').textContent=naira(E.requested_kobo);$('walletPaid').textContent=naira(E.paid_kobo);
  const off=E.withdrawals_on===false;$('walletFrozen').hidden=!off;
  const pass=!wdToday&&!!window.RRShop&&!off&&k>=MIN_WD&&owed<=0;   // pay ₦100 to withdraw on another day
  const btn=$('walletWithdrawBtn');btn.disabled=off||k<MIN_WD||owed>0||(!wdToday&&!pass);
  btn.textContent=pass?'↗ Withdraw today · ₦100':'↗ Withdraw';btn.dataset.pass=pass?'1':'';
  const note=$('walletMinNote');
  if(off)note.innerHTML='';
  else if(k<MIN_WD){const pct=Math.max(4,Math.min(100,Math.round(k/MIN_WD*100)));note.innerHTML=`You can withdraw from ₦${MIN_WD/100}. ${naira(MIN_WD-k)} to go.<div class="dw-prog"><i style="width:${pct}%"></i></div>`;}
  else if(owed>0)note.textContent='You can withdraw once the promotion fees are paid off.';
  else if(!wdToday)note.textContent=`You have ${naira(k)} ready. Withdraw free ${S.withdraw_next==='tomorrow'?'tomorrow':'on '+S.withdraw_next}${pass?', or today for ₦100':''}.`;
  else note.textContent=ACC?`Tap Withdraw to get ${naira(k-FEE)} in your ${ACC.bank_name} account (₦50 fee).`:'Add your bank account to withdraw.';
  paintAcc();paintList();
 }
 function paintAcc(){
  const el=$('dwAcc');if(!el)return;
  $('dwAccEdit').hidden=!ACC;
  if(ACC){el.innerHTML=`<div class="dw-acc"><span class="dw-av">${esc(initials(ACC.bank_name))}</span><div style="min-width:0"><b>${esc(ACC.account_name)}${ACC.verified?'<span class="dw-ver">✓ Verified</span>':''}</b><small>${esc(ACC.bank_name)} · ${esc(mask(ACC.account_number))}</small></div></div>`;return;}
  el.innerHTML=`<button type="button" class="dw-add" id="dwAddAcc"><span class="dw-av">＋</span><span><b>Add your bank account</b><small style="display:block;opacity:.75;font-size:12.5px">Save it once, withdraw in one tap</small></span></button>`;
  $('dwAddAcc').onclick=()=>sheetAccount(false);
 }
 function paintList(){
  const el=$('dwList');if(!el||!E)return;
  if(tabSel==='activity'){
   const rows=E.recent||[];
   el.innerHTML=rows.length?rows.map(r=>{const k=KIND[r.kind]||['•',r.kind];const neg=Number(r.amount_kobo)<0;
    return `<div class="dw-item dw-tap" data-ai="${rows.indexOf(r)}" role="button" tabindex="0" style="cursor:pointer"><span class="dw-ic">${k[0]}</span><div class="t"><b>${esc(k[1])}</b><small>${esc(fmtT(r.created_at))} · ${esc(STATUS[r.status]||r.status)}</small></div><div class="a ${neg?'dw-minus':'dw-plus'}">${neg?'':'+'}${naira(r.amount_kobo)}</div></div>`;}).join('')
    :'<p class="dw-empty">No earnings yet. Listen &amp; Earn to get started 🎧</p>';
    el.querySelectorAll('[data-ai]').forEach(x=>{const open=()=>showActDetails(rows[+x.dataset.ai]);x.onclick=open;x.onkeydown=e=>{if(e.key==="Enter")open();};});
  }else{
   const rows=E.withdrawals||[];
   WD_ROWS=rows;
   el.innerHTML=rows.length?rows.map((r,i)=>{const w=WSTATUS[r.status]||['•',r.status,''];
    return `<div class="dw-item dw-tap" data-wdi="${i}" role="button" tabindex="0" style="cursor:pointer"><span class="dw-ic">${w[0]}</span><div class="t"><b>Withdrawal${r.account_last4?' to •••• '+esc(r.account_last4):''}</b><small>${esc(fmtT(r.created_at))}${esc(holdTxt(r))}${wdRef(r)?' · '+esc(wdRef(r)):''}${payRef(r.payment_reference)?' · Ref '+esc(payRef(r.payment_reference)):''}${r.admin_note&&r.status==='rejected'?' · '+esc(r.admin_note):''}</small></div><div class="a">−${naira(r.amount_kobo)}<small class="st-${w[2]}">${esc(w[1])}</small></div></div>`;}).join('')
    :'<p class="dw-empty">No withdrawals yet.</p>';
   el.querySelectorAll('[data-wdi]').forEach(x=>{const open=()=>showWdDetails(WD_ROWS[+x.dataset.wdi]);x.onclick=open;x.onkeydown=e=>{if(e.key==='Enter')open();};});
  }
 }
 var WD_ROWS=[];
 async function showActDetails(r){
  if(!r)return;
  const k=KIND[r.kind]||['•',r.kind];
  const st=ACT_STATUS[r.status]||r.status;
  let task=null;
  if(r.kind==='task_reward'){
    try{const q=await dbc().rpc('dee_my_task_rewards');
      if(!q.error&&Array.isArray(q.data))task=q.data.find(x=>x.created_at===r.created_at)||null;}catch(_){}
  }
  const line=(a,b)=>b?`<div class="dw-kv"><span>${esc(a)}</span><b>${esc(b)}</b></div>`:'';
  openSheet(head('Earning details')+`<div class="dw-det">
    <div class="dw-kv"><span>Type</span><b>${esc(k[1])}</b></div>
    <div class="dw-kv"><span>Amount</span><b>${naira(r.amount_kobo)}</b></div>
    <div class="dw-kv"><span>Status</span><b>${esc(st)}</b></div>
    ${line('Task',task&&task.title)}
    ${line('Proof sent',task&&task.proof_sent_at?fmtT(task.proof_sent_at):'')}
    ${line('Confirmed',task&&task.reviewed_at?fmtT(task.reviewed_at):'')}
    ${line('Date',fmtT(r.created_at))}
    <p class="dw-note">${esc(ACT_NOTE[r.status]||'')}</p>
  </div>`);
 }
 // The bank's transfer reference, without the "Manual transfer:" label or the old "Manual 22 Nov ···1234" placeholder
 const payRef=v=>{const t=String(v||'').replace(/^manual transfer:\s*/i,'').trim();return /^manual\s+\d{1,2}\s+[a-z]{3}/i.test(t)||t.length<4?'':t;};
 const wdRef=r=>r.reference||(r.id?'WD-'+String(r.id).replace(/-/g,'').slice(0,8).toUpperCase():'');
 function showWdDetails(r){
  if(!r)return;
  if(!document.getElementById('wdDetCss')){const s=document.createElement('style');s.id='wdDetCss';s.textContent='.dw-kv{display:flex;justify-content:space-between;gap:12px;padding:10px 0;border-bottom:1px solid rgba(255,255,255,.08);font-size:14px}.dw-kv span{opacity:.7}.dw-kv b{text-align:right;word-break:break-all}.dw-det{padding:4px 2px 18px}.dw-note{font-size:12px;opacity:.7;margin-top:12px}.dw-tap:focus{outline:2px solid #d9b65d}';document.head.appendChild(s);}
  const w=WSTATUS[r.status]||['•',r.status,''];
  const line=(k,v)=>v?`<div class="dw-kv"><span>${esc(k)}</span><b>${esc(v)}</b></div>`:'';
  openSheet(head('Withdrawal details')+`<div class="dw-det">
    <div class="dw-kv"><span>Amount</span><b>${naira(r.amount_kobo)}</b></div>
    <div class="dw-kv"><span>Status</span><b>${esc(w[1])}</b></div>
    ${line('Reference',wdRef(r))}
    ${line('Bank transfer reference',payRef(r.payment_reference))}
    ${line('Bank',r.bank_name)}
    ${line('Account name',r.account_name)}
    ${line('Account ending',r.account_last4?'•••• '+r.account_last4:'')}
    ${line('Requested',fmtT(r.created_at))}
    ${line('Reviewed',r.reviewed_at?fmtT(r.reviewed_at):'')}
    ${line('Note',r.admin_note)}
    <p class="dw-note">Quote the reference above when you contact Riseroom support.</p>
  </div>`);
 }

 // ---------- bottom sheet ----------
 function openSheet(html){$('dwSheetBody').innerHTML=html;$('dwSheet').classList.add('on');document.body.style.overflow='hidden';
  $('dwSheetBody').querySelectorAll('[data-dwclose]').forEach(b=>b.onclick=closeSheet);}
 function closeSheet(){$('dwSheet').classList.remove('on');document.body.style.overflow='';}
 const head=t=>`<div class="dw-sh"><h3>${t}</h3><button type="button" class="dw-x" data-dwclose aria-label="Close">×</button></div>`;

 async function payout(body){try{const {data,error}=await dbc().functions.invoke('dee-payout',{body});if(error){let m='';try{const j=await error.context.json();m=j.error||j.message||'';}catch(_){}return {ok:false,error:m||error.message||'Request failed'};}return data;}catch(e){return {ok:false,error:e.message||'Request failed'};}}
 async function banks(){if(BANKS)return BANKS;const r=await payout({action:'banks'});BANKS=r&&r.ok?r.banks:[];return BANKS;}

 const FALLBACK_BANKS=['Access Bank','Citibank','Ecobank','Fidelity Bank','First Bank of Nigeria','First City Monument Bank (FCMB)','Globus Bank','Guaranty Trust Bank (GTBank)','Heritage Bank','Jaiz Bank','Keystone Bank','Kuda Bank','Moniepoint MFB','OPay','PalmPay','Parallex Bank','Polaris Bank','Providus Bank','Stanbic IBTC Bank','Standard Chartered Bank','Sterling Bank','SunTrust Bank','Titan Trust Bank','Union Bank','United Bank for Africa (UBA)','Unity Bank','VFD Microfinance Bank','Wema Bank (ALAT)','Zenith Bank'];
 async function sheetAccount(thenWithdraw){
  openSheet(head(ACC?'Change payout account':'Add payout account')+`<form class="dw-f" id="dwAccForm" novalidate>
   <label>Search bank<input id="dwBankSearch" type="search" placeholder="Type a bank name, e.g. OPay" autocomplete="off"></label>
   <label>Bank<select id="dwBank" size="6" style="max-height:200px"><option value="">Loading banks…</option></select></label>
   <label>Account number<input id="dwNum" inputmode="numeric" maxlength="10" placeholder="10-digit account number" value="${esc(ACC?ACC.account_number:'')}"></label>
   <div id="dwNameBox"></div>
   <p class="dw-msg" id="dwAccMsg"></p>
   <button type="submit" class="dw-btn gold" id="dwAccSave">Save account</button>
  </form>`);
  let resolved=ACC&&ACC.verified?ACC.account_name:'',seq=0;
  const sel=$('dwBank'),num=$('dwNum'),box=$('dwNameBox'),msg=(t,b)=>{const m=$('dwAccMsg');m.textContent=t;m.className='dw-msg'+(b?' bad':'');};
  const all=await banks();const live=all.length>0;
  const list=live?all:FALLBACK_BANKS.map(n=>({code:'',name:n}));
  const cur=ACC?(list.find(b=>(ACC.bank_code&&b.code===ACC.bank_code)||b.name.toLowerCase()===String(ACC.bank_name).toLowerCase())):null;
  sel.innerHTML='<option value="">Select your bank</option>'+list.map((b,i)=>`<option value="${i}"${cur===b?' selected':''}>${esc(b.name)}</option>`).join('');
  const srch=$('dwBankSearch');
  if(srch)srch.oninput=()=>{const q=srch.value.trim().toLowerCase();const keep=sel.value!==''?list[Number(sel.value)]:null;
   const hits=list.map((b,i)=>({b,i})).filter(x=>!q||x.b.name.toLowerCase().includes(q));
   sel.innerHTML='<option value="">Select your bank</option>'+(hits.map(x=>`<option value="${x.i}"${keep===x.b?' selected':''}>${esc(x.b.name)}</option>`).join('')||'<option value="" disabled>No bank matches that search</option>');};
  const bank=()=>sel.value===''?null:list[Number(sel.value)];
  const manualName=v=>{box.innerHTML=`<label>Account name (exactly as on the bank account)<input id="dwName" maxlength="120" value="${esc(v||'')}"></label>`;};
  if(resolved)box.innerHTML=`<div class="dw-found">✅ <b>${esc(resolved)}</b></div>`;else if(ACC&&ACC.account_name)manualName(ACC.account_name);
  const resolve=async()=>{const b=bank(),n=num.value.replace(/\D/g,'');if(!b||n.length!==10)return;
   const my=++seq;box.innerHTML='<p class="dw-msg">Checking account…</p>';msg('');
   const r=await payout({action:'resolve',bank_code:b.code||'',bank_name:b.name,account_number:n});if(my!==seq)return;
   if(r&&r.ok&&r.account_name){resolved=r.account_name;box.innerHTML=`<div class="dw-found">✅ <b>${esc(resolved)}</b></div>`;}
   else{resolved='';manualName('');msg((r&&r.error)||'We could not find that account. Check the bank and number.',1);}};
  sel.onchange=()=>{resolved='';box.innerHTML='';resolve();};
  num.oninput=()=>{num.value=num.value.replace(/\D/g,'').slice(0,10);resolved='';box.innerHTML='';if(num.value.length===10)resolve();};
  $('dwAccForm').onsubmit=async e=>{e.preventDefault();
   const b=bank(),n=num.value.replace(/\D/g,'');
   if(!b){msg('Select your bank.',1);return;}
   if(n.length!==10){msg('Enter your 10-digit account number.',1);return;}
   let name=resolved||(($('dwName')&&$('dwName').value.trim())||'');
   if(name.length<3){msg('Add the account name.',1);return;}
   const btn=$('dwAccSave');btn.disabled=true;msg('Saving…');
   const {data,error}=await dbc().rpc('dee_save_payout_account',{p_bank_name:b.name,p_bank_code:b.code||null,p_account_name:name,p_account_number:n,p_verified:!!resolved});
   btn.disabled=false;
   if(error){msg(/function|schema cache/i.test(error.message||'')?'Saving accounts is not switched on yet. Please try again later.':String(window.deeSafeMsg(error.message)).replace(/^.*?: /,''),1);return;}
   ACC=data;paint();
   if(thenWithdraw&&can()>=MIN_WD)sheetWithdraw();else closeSheet();
  };
 }


 function sheetWithdraw(){
  const WD_MAX=Math.min(100000,Number(S&&S.withdraw_max_kobo||100000)); // Match the current ₦1,000 daily trigger limit.
  const k=Math.min(can(),WD_MAX);if(!ACC||k<MIN_WD)return;
  openSheet(head('Withdraw')+`<div class="dw-big"><small>You are withdrawing (up to ${esc(naira(k))})</small><div><input id="dwAmt" type="number" inputmode="numeric" min="${MIN_WD/100}" max="${k/100}" step="1" value="${k/100}" style="width:100%;text-align:center;font:inherit;font-size:28px;font-weight:800;background:transparent;border:0;color:inherit"></div></div>
   <div class="dw-acc" style="margin-bottom:12px"><span class="dw-av">${esc(initials(ACC.bank_name))}</span><div style="min-width:0;flex:1"><b>${esc(ACC.account_name)}</b><small>${esc(ACC.bank_name)} · ${esc(mask(ACC.account_number))}</small></div><button type="button" class="dw-link" id="dwChg">Change</button></div>
   <div style="padding:4px 2px 12px"><div class="dw-row"><span>Amount</span><b id="dwAmtRow">${naira(k)}</b></div><div class="dw-row"><span>Withdrawal fee</span><b>−${naira(FEE)}</b></div><div class="dw-row"><span>You receive</span><b id="dwRecv" style="color:#7fd39e">${naira(Math.max(k-FEE,0))}</b></div><div class="dw-row"><span>How it works</span><b style="text-align:right">We approve it, then send it</b></div></div>
   <p class="dw-msg" id="dwWdMsg"></p>
   <button type="button" class="dw-btn gold" id="dwGo" style="width:100%">Confirm withdrawal</button>`);
  $('dwChg').onclick=()=>sheetAccount(true);
  const amtIn=$('dwAmt');
  const wanted=()=>Math.floor(Number(amtIn.value)*100);
  amtIn.addEventListener('input',()=>{const v=wanted();$('dwAmtRow').textContent=naira(v>0?v:0);$('dwRecv').textContent=naira(Math.max(v-FEE,0));});
  $('dwGo').onclick=async()=>{if(busy)return;const want=wanted();
   if(!(want>=MIN_WD&&want<=k)){const m0=$('dwWdMsg');m0.className='dw-msg bad';m0.textContent=k<=WD_MAX&&can()>WD_MAX?`You can withdraw up to ${naira(WD_MAX)} each Tuesday and Friday.`:`Enter an amount from ₦${MIN_WD/100} up to ${naira(k)}.`;return;}
   busy=true;const b=$('dwGo'),m=$('dwWdMsg');b.disabled=true;m.className='dw-msg';m.textContent='Checking security requirements…';
   // Facial verification and withdrawal PIN prompts removed from the frontend.
   // Uses the legacy four-argument withdrawal RPC; backend compatibility must be confirmed before deployment.
   m.textContent='Sending your request…';
   const {data,error}=await dbc().rpc('dee_request_withdrawal',{p_bank_name:ACC.bank_name,p_account_name:ACC.account_name,p_account_number:ACC.account_number,p_amount_kobo:want});
   busy=false;
   if(error||(data&&data.success===false)){
    if(data&&data.verification_required){sheetWithdraw();return;}
    sheetWithdraw();return;
   }
   $('dwSheetBody').innerHTML=`<div class="dw-done"><div class="ck">✓</div><h3>Request sent</h3><p>${esc((data&&window.deeSafeMsg(data.message))||'')||`${naira(k-FEE)} to your ${esc(ACC.bank_name)} account (after the ₦50 fee). We'll email you as soon as we approve and send it.`}</p><button type="button" class="dw-btn gold" style="width:100%" data-dwclose>Done</button></div>`;
   $('dwSheetBody').querySelector('[data-dwclose]').onclick=closeSheet;
   tabSel='withdrawals';document.querySelectorAll('#tab-wallet [data-dwt]').forEach(x=>x.classList.toggle('on',x.dataset.dwt==='withdrawals'));
   load();};
 }

 // Test-only credit is shown separately for the designated TURBO test account.
 async function loadTestCredit(){
  const card=$("dwTestCredit"), amount=$("dwTestCreditAmount");
  const user=window.DeePortalCtx&&window.DeePortalCtx.user;
  if(!card||!user||String(user.email||"").toLowerCase()!=="smartdee346@outlook.com") { if(card)card.hidden=true; return; }
  card.hidden=false; amount.textContent="Loading…";
  try{
   const {data,error}=await dbc().from("dee_test_wallet_credits").select("amount_kobo,note,created_at").eq("auth_user_id",user.id);
   if(error)throw error;
   const total=(data||[]).reduce((n,r)=>n+Number(r.amount_kobo||0),0);
   amount.textContent=naira(total);
   const notes=[...new Set((data||[]).map(r=>r.note).filter(Boolean))];
   $("dwTestCreditNote").textContent=total>0?(notes[0]||"Separate test-only credit. Not withdrawable and not included in your real wallet balance."):"No test credit has been added yet. This balance is separate from your real wallet and cannot be withdrawn.";
  }catch(err){ amount.textContent="Unavailable"; $("dwTestCreditNote").textContent="Test credit display is not configured yet. Your real wallet and withdrawal balance are unaffected."; }
 }
 // ---------- data ----------
 async function load(){
  try{const cap=await dbc().rpc('dee_listen_song_cap');if(!cap.error&&cap.data&&$('dwCap'))$('dwCap').textContent=cap.data;}catch(_){}
  build();if(!dbc())return;
  await loadTestCredit();
  try{
   const [r,a,sm]=await Promise.all([dbc().rpc('dee_my_earnings'),dbc().rpc('dee_my_payout_account').then(x=>x,()=>({data:null})),dbc().rpc('dee_balance_summary').then(x=>x,()=>({data:null}))]);
   if(r.error)throw r.error;
   S=sm&&!sm.error&&sm.data&&sm.data.balance_kobo!=null?sm.data:null;
   E=r.data||{};if(Number(E.min_withdraw_kobo)>0)MIN_WD=Math.max(100000,Number(E.min_withdraw_kobo));ACC=a&&!a.error&&a.data&&a.data.account_number?a.data:ACC;
   paint();
  }catch(err){
   $('walletBalance').textContent='—';
   $('dwList').innerHTML=`<p class="dw-empty">${/relation|does not exist|schema cache/i.test(err?.message||'')?'Earnings are not switched on yet. Please check back soon.':'Could not load your wallet. Pull down to refresh.'}</p>`;
  }
 }

 document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-go-tab="wallet"],[data-tab="wallet"]');if(b)setTimeout(load,50);});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('dwSheet')&&$('dwSheet').classList.contains('on'))closeSheet();});
 const tab=$('tab-wallet');
 let wasHidden=true,loadedOnce=false;
 const check=()=>{
  if(!tab)return;
  const visible=!tab.hidden&&getComputedStyle(tab).display!=='none';
  const ready=!!(window.DeePortalCtx&&window.DeePortalCtx.account);
  if(visible&&ready&&(!loadedOnce||wasHidden)){loadedOnce=true;load();}
  wasHidden=!visible;
 };
 if(tab&&window.MutationObserver)new MutationObserver(check).observe(tab,{attributes:true,attributeFilter:['hidden','class','style']});
 let polls=0;const poll=setInterval(()=>{polls++;check();if(loadedOnce||polls>60)clearInterval(poll);},1000);
 window.DeeArtistWalletLoad=load;
 document.addEventListener('rr:spent',()=>{if(loadedOnce&&document.body.dataset.artistTab==='wallet')load();});
})();
