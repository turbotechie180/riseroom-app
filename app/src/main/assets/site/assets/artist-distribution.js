window.deeSafeMsg=window.deeSafeMsg||function(m){var t=String(m||'');if(/column|relation|function|permission denied|violates|duplicate key|syntax|PGRST|schema|constraint|could not find|postgres|sql|jwt|rpc|stack/i.test(t))return 'Something went wrong on our side. Please try again. If it keeps happening, contact Riseroom support.';return t;};
/* Artist Portal → Distribute page: 🚀 distribution orders with song/artwork upload and payment.
   Needs BACKEND_PROPOSAL_distribution_requests.sql; hides itself until it is installed. */
(()=>{'use strict';
const ctx=()=>window.DeePortalCtx;const db=()=>ctx()&&ctx().db;
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const STEPS=[['requested','Requested'],['contacted','Contacted'],['approved','Approved'],['in_progress','Preparing'],['live','Live']];
const PLAT=['Spotify','Apple Music','Boomplay','Audiomack','YouTube Music','Deezer','TikTok','Amazon Music'];
const st=document.createElement('style');
st.textContent=`.dd-card{margin-top:16px;min-width:0;max-width:100%;overflow:hidden}.dd-card form>*,.dd-card .dd-f>*{min-width:0;max-width:100%}.dd-card input:not([type=checkbox]):not([type=file]),.dd-card textarea{min-height:46px;padding:10px 12px;border-radius:12px;background:#0d131b;color:#f6f5f1;border:1px solid rgba(255,255,255,.14);font-size:16px;font-family:inherit}.dd-card input:focus,.dd-card select:focus,.dd-card textarea:focus{outline:2px solid rgba(217,182,93,.55);border-color:transparent}.dd-card select{-webkit-appearance:none;appearance:none;min-height:46px;padding:10px 38px 10px 12px;border-radius:12px;background:#0d131b url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8'%3E%3Cpath d='M1 1l5 5 5-5' stroke='%23d9b65d' stroke-width='2' fill='none'/%3E%3C/svg%3E") no-repeat right 14px center;color:#f6f5f1;border:1px solid rgba(255,255,255,.14);font-size:16px}.dd-card .dd-f{display:grid;gap:12px;margin-top:12px}.dd-card [hidden]{display:none!important}.dd-card label{display:grid;gap:6px;font-size:14px;min-width:0}
.dd-card input,.dd-card select,.dd-card textarea{box-sizing:border-box;width:100%;max-width:100%}.dd-card input[type=date]{-webkit-appearance:none;appearance:none;display:block;min-width:0;min-height:46px;text-align:left}.dd-card input[type=file]{font-size:14px}.dd-two{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.dd-plats{display:flex;flex-wrap:wrap;gap:8px}.dd-plats label{display:inline-flex;align-items:center;gap:6px;padding:8px 12px;border-radius:999px;border:1px solid rgba(255,255,255,.14);font-size:13px;cursor:pointer}
.dd-plats input{width:auto}.dd-check{display:flex!important;align-items:center;gap:8px}.dd-check input{width:auto}
.dd-req{padding:12px 14px;border-radius:14px;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.03);display:grid;gap:8px}
.dd-steps{display:flex;gap:6px;flex-wrap:wrap}.dd-steps span{font-size:11px;font-weight:700;padding:4px 9px;border-radius:999px;background:rgba(255,255,255,.06);opacity:.6}
.dd-steps span.on{background:rgba(214,168,59,.2);color:#f3dc9a;opacity:1}.dd-steps span.bad{background:rgba(224,122,95,.18);color:#ff9b82;opacity:1}`;
st.textContent+=`.dd-pills{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}.dd-pills span{font-size:12.5px;padding:6px 10px;border-radius:999px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.03);opacity:.9}.dd-pills b{color:#f3dc9a}
.dd-lbl{font-size:11.5px;letter-spacing:.16em;text-transform:uppercase;color:#d6a83b;font-weight:800;margin-top:6px}
.dd-pk{display:grid;gap:10px}.dd-pc{position:relative;padding:12px 14px;border-radius:16px;border:1px solid rgba(255,255,255,.12);background:rgba(0,0,0,.18);cursor:pointer}
.dd-pc.on{border-color:#d6a83b;box-shadow:0 0 0 1px #d6a83b,0 10px 26px rgba(214,168,59,.12)}
.dd-tag{position:absolute;top:-9px;right:12px;padding:3px 9px;border-radius:999px;background:#d6a83b;color:#141007;font-size:10.5px;font-weight:800}
.dd-pr{display:flex;align-items:center;justify-content:space-between;gap:10px}.dd-nm{display:flex;align-items:center;gap:10px}.dd-nm i{width:18px;height:18px;border-radius:50%;border:2px solid rgba(255,255,255,.3);flex:none}
.dd-pc.on .dd-nm i{border-color:#d6a83b;background:radial-gradient(circle,#d6a83b 0 45%,transparent 50%)}.dd-nm b{display:block;font-size:16px}.dd-nm small{font-size:12px;opacity:.7}
.dd-amt{font-size:19px;font-weight:900;color:#f3dc9a;white-space:nowrap}
.dd-pc details{margin-top:6px}.dd-pc summary,.dd-more summary{cursor:pointer;font-size:13px;font-weight:700;color:#f3dc9a}.dd-pc ul{margin:6px 0 0;padding-left:18px;font-size:13px;opacity:.85}
.dd-more{padding:12px 14px;border-radius:14px;border:1px solid rgba(255,255,255,.1);background:rgba(0,0,0,.15)}
.dd-drop{position:relative;display:flex!important;align-items:center;gap:12px;padding:12px;border-radius:14px;border:1.5px dashed rgba(214,168,59,.45);background:rgba(214,168,59,.05);cursor:pointer}
.dd-drop input{position:absolute;inset:0;opacity:0;cursor:pointer}.dd-drop b{display:block;font-size:14.5px}.dd-drop small{font-size:12px;opacity:.7}
.dd-ic{flex:none;display:grid;place-items:center;width:40px;height:40px;border-radius:12px;background:rgba(214,168,59,.15);font-size:19px}.dd-prev{width:56px;height:56px;border-radius:10px;object-fit:cover;flex:none}
.dd-drop.ok{border-style:solid;border-color:rgba(87,211,140,.6);background:rgba(87,211,140,.06)}
.dd-files{display:grid;gap:6px}.dd-files div{display:flex;justify-content:space-between;gap:8px;font-size:13px;padding:7px 10px;border-radius:10px;background:rgba(255,255,255,.05)}.dd-files span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}.dd-files button{flex:none}.dd-files{min-width:0;grid-template-columns:minmax(0,1fr)}.dd-files div{min-width:0}.dd-card .dd-f{grid-template-columns:minmax(0,1fr)}.dd-files button{background:none;border:0;color:#ff9b82;font:inherit;cursor:pointer;padding:0}
.dd-sum{padding:12px 14px;border-radius:14px;border:1px solid rgba(214,168,59,.35);background:rgba(214,168,59,.06);display:grid;gap:4px;font-size:14px}.dd-sum div{display:flex;justify-content:space-between}.dd-sum .tot{border-top:1px solid rgba(255,255,255,.1);margin-top:4px;padding-top:8px;font-weight:900;font-size:16px}
.dd-bar{height:6px;border-radius:99px;background:rgba(255,255,255,.08);overflow:hidden}.dd-bar i{display:block;height:100%;width:0;background:#d6a83b;transition:width .2s}
`;
document.head.appendChild(st);
let box=null,mine=[],pk={};
const SLUG={single:'distribution-single',ep:'distribution-ep',album:'distribution-album'};
const naira=k=>'₦'+(Number(k||0)/100).toLocaleString('en-NG');
const priceOf=t=>pk[SLUG[t]]?naira(pk[SLUG[t]].base_price_kobo):'';
const relDates=()=>{const out=[],d=new Date();d.setHours(12,0,0,0);d.setDate(d.getDate()+28);while(d.getDay()!==5)d.setDate(d.getDate()+1);
 for(let i=0;i<26;i++){const v=new Date(d.getTime()+i*7*864e5);const iso=v.getFullYear()+'-'+String(v.getMonth()+1).padStart(2,'0')+'-'+String(v.getDate()).padStart(2,'0');
  out.push(`<option value="${iso}">${v.toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'long',year:'numeric'})}</option>`);}
 return out.join('');};
const minDate=()=>{const d=new Date(Date.now()+28*864e5);return d.toISOString().slice(0,10);};
const DEF={single:500000,ep:1200000,album:2000000};
const kob=t=>pk[SLUG[t]]?Number(pk[SLUG[t]].base_price_kobo):DEF[t];
const MAXT={single:1,ep:6,album:15},NAME={single:'Single',ep:'EP',album:'Album'};
const INC={single:['1 song','All major stores','Free release link page'],ep:['Up to 6 songs','All major stores','Free release link page'],album:['Up to 15 songs','All major stores','Free release link page','1 week on the DEE RECORDS homepage']};
const uuid=()=>crypto.randomUUID?crypto.randomUUID():'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const r=Math.random()*16|0;return(c==='x'?r:(r&3|8)).toString(16);});
const mb=n=>(n/1048576).toFixed(1)+' MB';
function paint(){
 let type='single',auds=[],art=null;
 box.innerHTML=`<h3 style="margin:0 0 6px">🚀 Release your music worldwide</h3>
 <p class="p-muted" style="margin:0">Pick a package, upload your song and pay. We put it on Spotify, Apple Music, TikTok and other major stores.</p>
 <div class="dd-pills"><span><b>90%</b> royalties to you</span><span><b>1–2 wks</b> to go live</span><span><b>100%</b> yours to own</span></div>
 <button type="button" class="p-btn" id="ddOpen" style="margin-top:12px">🚀 Distribute a release</button>
 <form class="dd-f" id="ddForm" hidden novalidate>
  <div class="dd-lbl">Choose your package</div>
  <div class="dd-pk">${['single','ep','album'].map(t=>`<div class="dd-pc" data-t="${t}" role="button" tabindex="0">${t==='ep'?'<span class="dd-tag">POPULAR</span>':''}<div class="dd-pr"><div class="dd-nm"><i></i><div><b>${NAME[t]}</b><small>${INC[t][0]}</small></div></div><div class="dd-amt">${naira(kob(t))}</div></div><details><summary>What's included</summary><ul>${INC[t].slice(1).map(x=>`<li>${x}</li>`).join('')}</ul></details></div>`).join('')}</div>
  <div class="dd-lbl">Your release</div>
  <label>Release title<input id="ddTitle" maxlength="120" placeholder="Song or project name"></label>
  <label>Release date<select id="ddDate">${relDates()}</select><small style="opacity:.7;font-size:12px">Fridays only, at least 4 weeks away (new music comes out on Fridays)</small></label>
  <div class="dd-lbl">Your files</div>
  <label class="dd-drop" id="ddAudDrop"><span class="dd-ic">🎵</span><span><b id="ddAudT">Upload your song</b><small id="ddAudS">WAV or MP3 · up to 50 MB</small></span><input id="ddAudio" type="file" accept="audio/*,.mp3,.wav,.m4a" multiple></label>
  <div class="dd-files" id="ddAudList"></div>
  <label class="dd-drop" id="ddArtDrop"><span class="dd-ic" id="ddArtIc">🖼️</span><span><b id="ddArtT">Upload your cover art</b><small id="ddArtS">Square JPG or PNG · 3000×3000 is best</small></span><input id="ddArt" type="file" accept="image/jpeg,image/png,image/webp"></label>
  <p class="p-small" style="margin:0;opacity:.75">Files too big? Leave them empty and send them to us on WhatsApp after paying.</p>
  <details class="dd-more"><summary>More details (optional)</summary><div class="dd-f" style="margin-top:10px">
   <label>Featured artists<input id="ddFeat" maxlength="160" placeholder="e.g. Kod3man, BJ Klassic"></label>
   <div class="dd-two"><label>Genre<input id="ddGenre" maxlength="60" placeholder="Afrobeats"></label><label>Language<input id="ddLang" maxlength="60" placeholder="English, Yoruba…"></label></div>
   <label>WhatsApp number<input id="ddWa" type="tel" maxlength="40" placeholder="0803 000 0000"></label>
   <div><span style="font-size:14px">Stores</span><div class="dd-plats" style="margin-top:6px">${PLAT.map(p=>`<label><input type="checkbox" value="${esc(p)}" checked> ${esc(p)}</label>`).join('')}</div></div>
   <label>Anything else?<textarea id="ddNotes" rows="3" maxlength="800" placeholder="Producer, songwriter, special requests…"></textarea></label>
   <label class="dd-check"><input id="ddExplicit" type="checkbox"> Contains explicit lyrics</label>
  </div></details>
  <label class="dd-check"><input id="ddRights" type="checkbox"> I own or have permission for this music and its artwork</label>
  <label class="dd-check"><input id="ddRoy" type="checkbox"> I understand royalties are not paid upfront and are not guaranteed</label>
  <label class="dd-check"><input id="ddTerms" type="checkbox"> <span>I agree to the <a href="terms.html" target="_blank" rel="noopener" style="color:#f0d991">Terms of Service</a> and payment terms</span></label>
  <div class="dd-sum"><div><span id="ddSumN">Single distribution</span><span id="ddSumP"></span></div><div><span>Service fee</span><span>₦50</span></div><div class="tot"><span>Total</span><span id="ddSumT"></span></div></div>
  <div class="dd-bar" id="ddBar" hidden><i></i></div>
  <div style="display:flex;gap:8px;flex-wrap:wrap"><button type="submit" class="p-btn" id="ddSend">Continue to payment</button><button type="button" class="p-btn ghost" id="ddCancel">Cancel</button></div>
  <p class="p-small" id="ddMsg" role="status" style="margin:0"></p>
 </form>
 <div id="ddMine" style="display:grid;gap:10px;margin-top:14px"></div>`;
 const $=q=>box.querySelector(q);
 const msg=(t,bad)=>{const m=$('#ddMsg');m.textContent=t;m.style.color=bad?'#e07a5f':'';};
 function drawAud(){
  const mx=MAXT[type];auds=auds.slice(0,mx);
  $('#ddAudList').innerHTML=auds.map((f,i)=>`<div><span>🎵 ${esc(f.name)} · ${mb(f.size)}</span><button type="button" data-i="${i}">Remove</button></div>`).join('');
  $('#ddAudList').querySelectorAll('button').forEach(b=>b.onclick=()=>{auds.splice(+b.dataset.i,1);drawAud();});
  $('#ddAudDrop').classList.toggle('ok',auds.length>0);
  $('#ddAudT').textContent=auds.length?(mx>1&&auds.length<mx?'Add another song':'Song added ✓'):(mx>1?'Upload your songs':'Upload your song');
  $('#ddAudS').textContent=mx>1?`${auds.length} of up to ${mx} songs · WAV or MP3, 50 MB each`:'WAV or MP3 · up to 50 MB';
  $('#ddAudio').disabled=auds.length>=mx;
 }
 function sync(){
  box.querySelectorAll('.dd-pc').forEach(c=>c.classList.toggle('on',c.dataset.t===type));
  const k=kob(type);$('#ddSumN').textContent=NAME[type]+' distribution';$('#ddSumP').textContent=naira(k);$('#ddSumT').textContent=naira(k+5000);
  $('#ddSend').textContent=`Pay ${naira(k+5000)} with Flutterwave`;drawAud();
 }
 box.querySelectorAll('.dd-pc').forEach(c=>{c.onclick=e=>{if(e.target.closest('details'))return;type=c.dataset.t;sync();};c.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();type=c.dataset.t;sync();}};});
 $('#ddAudio').onchange=e=>{msg('');for(const f of [...e.target.files]){
   if(!/^audio\//.test(f.type)&&!/\.(mp3|wav|m4a)$/i.test(f.name)){msg('That file is not a song. Use WAV or MP3.',1);continue;}
   if(f.size>52428800){msg(`${f.name} is bigger than 50 MB. Use an MP3 or send it on WhatsApp.`,1);continue;}
   if(auds.length<MAXT[type])auds.push(f);}
  e.target.value='';drawAud();};
 $('#ddArt').onchange=e=>{const f=e.target.files[0];e.target.value='';msg('');if(!f)return;
  if(!/^image\/(jpeg|png|webp)$/.test(f.type)){msg('Cover art must be JPG or PNG.',1);return;}
  if(f.size>20971520){msg('Cover art must be under 20 MB.',1);return;}
  const url=URL.createObjectURL(f),im=new Image();
  im.onload=()=>{art=f;$('#ddArtIc').outerHTML=`<img class="dd-prev" id="ddArtIc" src="${url}" alt="">`;$('#ddArtDrop').classList.add('ok');$('#ddArtT').textContent='Cover art added ✓';
   const sq=im.naturalWidth===im.naturalHeight;$('#ddArtS').textContent=`${im.naturalWidth}×${im.naturalHeight}`+(!sq?' · not square, stores may reject it':im.naturalWidth<3000?' · 3000×3000 is best':' · perfect');};
  im.onerror=()=>msg('Could not read that image. Try a JPG.',1);im.src=url;};
 $('#ddOpen').onclick=()=>{$('#ddForm').hidden=false;$('#ddOpen').hidden=true;};
 $('#ddCancel').onclick=()=>{$('#ddForm').hidden=true;$('#ddOpen').hidden=false;};
 sync();
 $('#ddForm').onsubmit=async e=>{e.preventDefault();
  if(!$('#ddTitle').value.trim()){msg('Add the release title.',1);$('#ddTitle').focus();return;}
  const dv=$('#ddDate').value;if(dv&&dv<minDate()){msg('Choose a release date at least 4 weeks from today.',1);return;}
  if(!$('#ddRights').checked){msg('Please confirm you own or have permission for this music.',1);return;}
  if(!$('#ddRoy').checked){msg('Please tick that you understand royalties are not upfront or guaranteed.',1);return;}
  if(!$('#ddTerms').checked){msg('Please accept the Terms of Service and payment terms.',1);return;}
  const b=$('#ddSend');b.disabled=true;
  const list=[...auds,...(art?[art]:[])],total=list.reduce((a,f)=>a+f.size,0)||1;let done=0;const bar=$('#ddBar');
  const up=async f=>{const ext=(f.name.match(/\.([a-z0-9]{2,4})$/i)||[,'bin'])[1].toLowerCase();const base=f.name.replace(/\.[^.]+$/,'').replace(/[^A-Za-z0-9_-]+/g,'-').replace(/^-+|-+$/g,'').slice(0,60)||'file';
   const path=`incoming/${uuid()}/${base}.${ext}`;const {error}=await db().storage.from('distribution-uploads').upload(path,f,{contentType:f.type||undefined,upsert:false});
   if(error)throw new Error(`Could not upload ${f.name}. Check your connection and try again.`);done+=f.size;bar.firstElementChild.style.width=Math.round(done/total*100)+'%';return path;};
  let audio_paths=[],art_path=null;
  try{if(list.length){bar.hidden=false;}
   for(let i=0;i<auds.length;i++){msg(`Uploading song ${i+1} of ${auds.length}… keep this page open`);audio_paths.push(await up(auds[i]));}
   if(art){msg('Uploading cover art…');art_path=await up(art);}}
  catch(err){b.disabled=false;bar.hidden=true;msg(window.deeSafeMsg(err.message),1);return;}
  msg('Saving your release…');
  const p={release_type:type,track_count:Math.max(auds.length,1),release_title:$('#ddTitle').value,featured:$('#ddFeat').value,
   genre:$('#ddGenre').value,language:$('#ddLang').value,release_date:dv||null,explicit:$('#ddExplicit').checked,files_ready:audio_paths.length>0,audio_paths,art_path,
   platforms:[...box.querySelectorAll('.dd-plats input:checked')].map(x=>x.value),whatsapp:$('#ddWa').value,notes:$('#ddNotes').value};
  const {data:id,error}=await db().rpc('dee_distribution_request',{p});b.disabled=false;bar.hidden=true;
  if(error){msg(String(window.deeSafeMsg(error.message)||'Could not send. Try again.').replace(/^.*?: /,''),1);return;}
  const slug=SLUG[type];
  if(id){try{await db().rpc('dee_distribution_set_package',{p_id:id,p_slug:slug});}catch(_){}}
  msg('Opening secure Flutterwave payment…');b.disabled=true;
  const ok=await flwPay(slug,p.release_title,t=>msg(t,1));
  if(!ok){b.disabled=false;await load();paint();const first=box.querySelector('#ddMine');if(first)first.insertAdjacentHTML('afterbegin','<p class="p-small" style="color:#f0d991;margin:0">Your release is saved. Tap Pay below to try the payment again.</p>');}
 };
 paintMine();
}
function paintMine(){
 const el=box&&box.querySelector('#ddMine');if(!el)return;
 if(!mine.length){el.innerHTML='';return;}
 el.innerHTML='<p class="p-small" style="margin:6px 0 0;opacity:.7">Your distribution requests</p>'+mine.map(r=>{
  const i=STEPS.findIndex(s=>s[0]===r.status);
  const steps=r.status==='declined'?'<span class="bad">Not taken</span>':STEPS.map((s,k)=>`<span class="${k<=i?'on':''}">${s[1]}</span>`).join('');
  return `<div class="dd-req"><div style="display:flex;justify-content:space-between;gap:8px"><b>${esc(r.release_title)}</b><span class="p-small" style="opacity:.7">${esc(String(r.release_type||'').toUpperCase())}</span></div><div class="dd-steps">${steps}</div>${r.admin_note?`<p class="p-small" style="margin:0">💬 ${esc(r.admin_note)}</p>`:''}${r.store_link?`<a class="p-small" href="${esc(r.store_link)}" target="_blank" rel="noopener" style="color:#f3dc9a">Listen on the stores →</a>`:''}${r.paid?'<p class="p-small" style="margin:0;color:#7fd39e">✅ Paid</p>':(['declined','live'].includes(r.status)?'':(()=>{const sl=r.package_slug||SLUG[r.release_type];const pr=pk[sl]?Number(pk[sl].base_price_kobo):DEF[r.release_type]||0;return pr?`<div><button type="button" class="p-btn" data-ddpay="${esc(sl)}" data-ddt="${esc(r.release_title)}">Pay ${naira(pr+5000)} with Flutterwave</button><p class="p-small dd-pmsg" style="margin:6px 0 0"></p></div>`:'';})())}</div>`;}).join('');
 el.querySelectorAll('[data-ddpay]').forEach(b=>b.onclick=async()=>{const m=b.parentElement.querySelector('.dd-pmsg');b.disabled=true;if(m){m.style.color='';m.textContent='Opening secure Flutterwave payment…';}
  const ok=await flwPay(b.dataset.ddpay,b.dataset.ddt,t=>{if(m){m.style.color='#e07a5f';m.textContent=t;}});if(!ok)b.disabled=false;});
}
async function flwPay(slug,title,onErr){
 try{
  const url=window.DEE_SUPABASE_URL,key=window.DEE_SUPABASE_ANON_KEY;if(!url||!key)throw new Error('Secure payment is not configured. Please contact Riseroom support.');
  const {data:sd}=await db().auth.getSession();const token=sd&&sd.session&&sd.session.access_token;if(!token)throw new Error('Your session has expired. Sign in again before paying.');
  const acc=ctx().account||{},user=ctx().user||{};const email=user.email||acc.email;
  const t=Object.keys(SLUG).find(k=>SLUG[k]===slug)||'single';const kobo=pk[slug]?Number(pk[slug].base_price_kobo):DEF[t];const amount=kobo/100,fee=50;
  const name=(pk[slug]&&pk[slug].name)||('Distribution – '+NAME[t]);
  const details=['Distribution order from the Artist Portal',`Release: ${title||''}`,`Package: ${NAME[t]}`,`Artist: ${acc.display_name||''}`,`Artist email: ${email}`].join('\n');
  const r=await fetch(`${url.replace(/\/$/,'')}/functions/v1/flutterwave-initialize`,{method:'POST',headers:{'Content-Type':'application/json',apikey:key,Authorization:`Bearer ${token}`},
   body:JSON.stringify({name:acc.display_name||'DEE RECORDS Artist',email,artist_email:email,artist_account_id:acc.id,artist_user_id:user.id,source:'artist_portal',country:acc.country||'Nigeria',phone:acc.phone||'',
    service:name,service_name:name,service_slug:slug,package:name,package_name:name,custom_amount:amount,package_amount:amount,service_fee:fee,total_amount:amount+fee,currency:'NGN',
    details,song_title:title||'',payment_agreement_accepted:true,payment_agreement_version:'DEE-PAYMENT-TERMS-2026-11-03-v1'})});
  const raw=await r.text();let d={};try{d=raw?JSON.parse(raw):{};}catch(_){d={error:raw};}
  if(!r.ok)throw new Error(d.error||d.message||`Payment server returned HTTP ${r.status}.`);
  const link=d.checkout_url||d.payment_link||d.link||(d.data&&(d.data.link||d.data.checkout_url));
  if(!link)throw new Error(d.error||'Payment server did not return a Flutterwave link.');
  const u=new URL(link);if(u.protocol!=='https:'||!/(flutterwave\.com|ravepay\.co)/i.test(u.hostname))throw new Error('Payment server returned an unrecognised checkout address.');
  try{sessionStorage.setItem('dee-last-order',d.tx_ref||d.reference||'');}catch(_){}
  if(!(window.TurboPay&&window.TurboPay.open({reference:d.tx_ref||d.reference,link:link})))location.assign(link);return true;
 }catch(err){onErr&&onErr((/load failed|failed to fetch|networkerror/i.test(err.message||'')?'We could not reach the payment server, so you have not been charged.':window.deeSafeMsg(err.message))+' If money was deducted, do not pay again. Contact DEE RECORDS.');return false;}
}
function goPay(slug){
 try{ctx().go('services');}catch(_){}
 let tries=0;const t=setInterval(()=>{
  const cat=document.getElementById('artistServiceCategory'),ch=document.getElementById('artistServiceChoice'),pay=document.getElementById('artistServicePay');
  tries++;if(tries>40){clearInterval(t);return;}
  if(!cat||!ch||!pay)return;
  if(cat.value!=='distribution'){cat.value='distribution';cat.dispatchEvent(new Event('change',{bubbles:true}));return;}
  if(![...ch.options].some(o=>o.value===slug))return;
  clearInterval(t);ch.value=slug;ch.dispatchEvent(new Event('change',{bubbles:true}));
  pay.scrollIntoView({behavior:'smooth',block:'center'});
  const out=document.getElementById('artistServicePayStatus');if(out)out.textContent='Your distribution package is selected. Check the total, then tap Pay to finish.';
 },250);
}
function openForm(){setTimeout(()=>{const f=document.getElementById('ddForm'),b=document.getElementById('ddOpen');if(f&&b&&f.hidden)b.click();},50);}
async function load(){const {data,error}=await db().rpc('dee_my_distribution_requests');if(error)return false;mine=data||[];paintMine();return true;}
async function start(){
 const sec=document.getElementById('tab-submit');if(!sec)return;
 try{const {data}=await db().from('dee_service_catalog').select('slug,name,base_price_kobo').in('slug',Object.values(SLUG)).eq('is_active',true);(data||[]).forEach(r=>{if(Number(r.base_price_kobo)>0)pk[r.slug]=r;});}catch(_){}
 const {data,error}=await db().rpc('dee_my_distribution_requests');
 if(error)return; // SQL not installed yet: stay hidden
 mine=data||[];
 let page=document.getElementById('tab-distribute');
 if(!page){page=document.createElement('section');page.className='p-panel';page.id='tab-distribute';page.hidden=true;
  page.innerHTML='<header class="ap-page-head"><span class="p-eyebrow">DISTRIBUTION</span><h2 class="ap-page-title">Distribute your music</h2></header>';
  sec.insertAdjacentElement('afterend',page);}
 box=document.createElement('div');box.className='p-card dd-card';page.appendChild(box);paint();
 // small pointer from the Submit tab
 const tip=document.createElement('div');tip.className='p-card';tip.innerHTML='<h3 style="margin:0 0 6px">Want your song on Spotify, Apple Music &amp; TikTok?</h3><p class="p-muted" style="margin:0 0 10px">Distribution is separate from review. Pay once and we release it to the stores for you.</p><button type="button" class="p-btn" id="ddGoTab">🚀 Distribute a release</button>';
 sec.appendChild(tip);tip.querySelector('#ddGoTab').onclick=()=>{ctx().go&&ctx().go('distribute');openForm();};
 window.DeeDistribute={open:()=>{ctx().go&&ctx().go('distribute');openForm();}};
 // Opened from the riseroom.com.ng/distribute link: go straight to the form.
 if(new URLSearchParams(location.search).get('tab')==='distribute'&&ctx().go){ctx().go('distribute');openForm();try{history.replaceState(history.state,'',location.pathname+'#tab-distribute');}catch(_){}}
 else if(location.hash==='#tab-distribute'&&ctx().go)ctx().go('distribute');
}
const w=setInterval(()=>{if(db()&&ctx().user){clearInterval(w);start().catch(()=>{});}},800);
})();
