window.deeSafeMsg=window.deeSafeMsg||function(m){var t=String(m||'');if(/column|relation|function|permission denied|violates|duplicate key|syntax|PGRST|schema|constraint|could not find|postgres|sql|jwt|rpc|stack/i.test(t))return 'Something went wrong on our side. Please try again. If it keeps happening, contact Riseroom support.';return t;};
/* Artist portal: after paying for a Featured Artist Placement, the artist fills in their profile here. Admin reviews it. */
(()=>{'use strict';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ctx=()=>window.DeePortalCtx||{};
const BUCKET='dee-artist-avatars';
const shrink=file=>new Promise((res,rej)=>{if(!/^image\//.test(file.type)){rej(new Error('Choose an image.'));return;}const u=URL.createObjectURL(file),i=new Image();i.onload=()=>{URL.revokeObjectURL(u);const r=Math.min(1,1400/Math.max(i.width,i.height)),c=document.createElement('canvas');c.width=Math.round(i.width*r);c.height=Math.round(i.height*r);c.getContext('2d').drawImage(i,0,0,c.width,c.height);c.toBlob(b=>b?res(b):rej(new Error('Could not read the photo.')),'image/jpeg',.86);};i.onerror=()=>{URL.revokeObjectURL(u);rej(new Error('Could not read the photo.'));};i.src=u;});
const LAB={needs_details:['Add your details','Payment received. Tell us about you so we can put you on the site.'],submitted:['Waiting for review','We are reviewing your details. You will get an email.'],changes_requested:['Changes needed','Please update the details and send them again.'],rejected:['Not approved','This placement was not approved.'],approved:['Live on the site','Your profile is showing on the website.'],ended:['Ended','This placement has ended.']};
let rows=[],busy=false;
const need=r=>['needs_details','changes_requested'].includes(r.status);
function badge(){const b=document.getElementById('qaFeatured');if(!b)return;let d=b.querySelector('.qa-badge');const n=rows.filter(need).length;
 if(!n){if(d)d.remove();return;}if(!d){d=document.createElement('span');d.className='qa-badge';d.setAttribute('aria-label','Action needed');d.style.cssText='position:absolute;top:10px;right:10px;min-width:20px;height:20px;padding:0 6px;border-radius:99px;background:#e5c15d;color:#111;font-size:12px;font-weight:800;display:grid;place-items:center';b.appendChild(d);}d.textContent=String(n);}
async function load(){const {db,user}=ctx();if(!db||!user||busy)return;busy=true;
 try{const r=await db.rpc('dee_artist_featured_orders');rows=Array.isArray(r.data)?r.data:[];}catch(_){rows=[];}busy=false;badge();}
function openList(){const o=document.createElement('div');o.style.cssText='position:fixed;inset:0;z-index:2000;background:rgba(0,0,0,.72);overflow:auto;padding:16px';
 const body=rows.length?rows.map((r,i)=>{const l=LAB[r.status]||LAB.needs_details,can=need(r);const ends=r.ends_at?' Ends '+new Date(r.ends_at).toLocaleDateString('en-GB')+'.':'';
  return `<div style="padding:12px 0;${i?'border-top:1px solid rgba(255,255,255,.1)':''}"><b>${esc(r.service||'Featured placement')}</b><div style="margin:4px 0;color:#d8b45a">${esc(l[0])}</div><div style="color:#b9c3b9;font-size:14px;line-height:1.55">${esc(l[1])}${esc(ends)}${r.admin_note?'<br>Note from the team: '+esc(r.admin_note):''}</div>${can?`<button type="button" class="p-btn primary" data-pl="${esc(r.order_id)}" style="margin-top:10px">${r.status==='needs_details'?'Add my details':'Update my details'}</button>`:''}</div>`;}).join('')
  :'<p style="color:#b9c3b9;line-height:1.6">A Featured Artist placement puts your profile on the DEE RECORDS website for a set number of days, then removes it automatically. After you pay, you add your details here and our team reviews them.</p><button type="button" class="p-btn primary" id="plGo" style="margin-top:6px">See placement packages</button>';
 o.innerHTML=`<div style="max-width:520px;margin:0 auto;background:#101711;border:1px solid rgba(216,180,90,.4);border-radius:18px;padding:20px;color:#f4f1e8"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px"><h3 style="margin:0">Featured placement</h3><button type="button" id="plX" aria-label="Close" style="border:0;background:transparent;color:inherit;font-size:26px;cursor:pointer">×</button></div>${body}</div>`;
 document.body.appendChild(o);const close=()=>o.remove();
 o.addEventListener('click',e=>{if(e.target===o)close();});o.querySelector('#plX').onclick=close;
 const go=o.querySelector('#plGo');if(go)go.onclick=()=>{close();try{ctx().go('services');}catch(_){}};
 o.querySelectorAll('[data-pl]').forEach(b=>b.onclick=()=>{close();form(rows.find(x=>String(x.order_id)===b.dataset.pl));});}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('#qaFeatured');if(!b)return;e.preventDefault();load().then(openList);},false);
function form(r){const {db,user}=ctx();try{const dr=JSON.parse(localStorage.getItem('dee-feat-draft:'+String(user.email||'').toLowerCase())||'null');if(dr&&!r.stage_name){r=Object.assign({},r,dr);}}catch(_){}const L=r.links||{};
 const o=document.createElement('div');o.style.cssText='position:fixed;inset:0;z-index:2000;background:rgba(0,0,0,.72);overflow:auto;padding:16px';
 o.innerHTML=`<div style="max-width:520px;margin:0 auto;background:#101711;border:1px solid rgba(216,180,90,.4);border-radius:18px;padding:20px;color:#f4f1e8"><h3 style="margin:0 0 4px">Your featured profile</h3><p style="color:#9fb0a2;font-size:13px;margin:0 0 12px">This is exactly what visitors will see. Plan: ${esc(r.plan_days)} days.</p>
 ${[['stage_name','Stage name',r.stage_name,80],['genre','Genre',r.genre,80],['location','Location',r.location,80],['release_title','Song or release to promote',r.release_title,120]].map(([k,l,v,m])=>`<label style="display:block;font-size:12px;margin-top:10px">${l}<input data-f="${k}" maxlength="${m}" value="${esc(v||'')}" style="width:100%;box-sizing:border-box;padding:11px;border-radius:10px;border:1px solid rgba(216,180,90,.3);background:#0b110d;color:#f4f1e8;margin-top:4px"></label>`).join('')}
 <label style="display:block;font-size:12px;margin-top:10px">About you (20 to 600 characters)<textarea data-f="bio" rows="4" maxlength="600" style="width:100%;box-sizing:border-box;padding:11px;border-radius:10px;border:1px solid rgba(216,180,90,.3);background:#0b110d;color:#f4f1e8;margin-top:4px">${esc(r.bio||'')}</textarea></label>
 <label style="display:block;font-size:12px;margin-top:10px">Photo<input type="file" id="plF" accept="image/*" style="display:block;margin-top:4px"></label><img id="plI" alt="" ${r.photo_url?`src="${esc(r.photo_url)}"`:'style="display:none"'} style="width:90px;height:90px;object-fit:cover;border-radius:12px;margin-top:6px">
 ${[['spotify','Spotify link'],['apple_music','Apple Music link'],['audiomack','Audiomack link'],['instagram','Instagram link'],['tiktok','TikTok link'],['youtube','YouTube link'],['x','X link']].map(([k,l])=>`<label style="display:block;font-size:12px;margin-top:10px">${l} (optional)<input data-l="${k}" type="url" placeholder="https://" value="${esc(L[k]||'')}" style="width:100%;box-sizing:border-box;padding:11px;border-radius:10px;border:1px solid rgba(216,180,90,.3);background:#0b110d;color:#f4f1e8;margin-top:4px"></label>`).join('')}
 <p id="plM" role="status" style="font-size:13px;min-height:18px;margin:10px 0 0"></p><div style="display:flex;gap:8px;margin-top:8px"><button type="button" class="p-btn primary" id="plS">Send for review</button><button type="button" class="p-btn" id="plC">Cancel</button></div></div>`;
 document.body.appendChild(o);const $=x=>o.querySelector(x),m=t=>{$('#plM').textContent=t;};let blob=null,photo=r.photo_url||'';
 $('#plF').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{blob=await shrink(f);$('#plI').src=URL.createObjectURL(blob);$('#plI').style.display='';}catch(x){m(window.deeSafeMsg(x.message));}};
 $('#plC').onclick=()=>o.remove();
 $('#plS').onclick=async()=>{const d={links:{}};o.querySelectorAll('[data-f]').forEach(i=>d[i.dataset.f]=i.value.trim());
  for(const i of o.querySelectorAll('[data-l]')){const v=i.value.trim();if(v&&!/^https:\/\//i.test(v)){m('Links must start with https://');return;}if(v)d.links[i.dataset.l]=v;}
  if(d.stage_name.length<2){m('Enter your stage name.');return;}if(d.bio.length<20){m('Write a little more about you (at least 20 characters).');return;}if(!blob&&!photo){m('Add a photo.');return;}
  $('#plS').disabled=true;m('Sending…');
  try{if(blob){const path=user.id+'/placement-'+Date.now()+'.jpg';const up=await db.storage.from(BUCKET).upload(path,blob,{contentType:'image/jpeg',upsert:false});if(up.error)throw up.error;photo=db.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;}
   d.photo_url=photo;const res=await db.rpc('dee_artist_submit_featured',{p_order_id:String(r.order_id),p_data:d});
   if(res.error)throw res.error;if(!res.data||res.data.success===false)throw new Error((res.data&&res.data.message)||'Not saved.');
   m('Sent for review. Thank you! You will get an email.');setTimeout(()=>{o.remove();load().then(openList);},1400);
  }catch(e){m('Could not send: '+(window.deeSafeMsg(e.message)||e));$('#plS').disabled=false;}};}

window.DeeFeaturedApply=function(item){const {db,user}=ctx();if(!db||!user)return false;
 const days=Number((String(item.slug).match(/(\d+)-days/)||[])[1]||0),price=Number(item.base_price_kobo||0)/100;
 const inp='width:100%;box-sizing:border-box;padding:11px;border-radius:10px;border:1px solid rgba(216,180,90,.3);background:#0b110d;color:#f4f1e8;margin-top:4px';
 const f=(k,l,ph,req)=>`<label style="display:block;font-size:12px;margin-top:10px">${l}${req?'':' (optional)'}<input data-a="${k}" placeholder="${ph||''}" style="${inp}"></label>`;
 const o=document.createElement('div');o.style.cssText='position:fixed;inset:0;z-index:2000;background:rgba(0,0,0,.72);overflow:auto;padding:16px';
 o.innerHTML=`<div style="max-width:520px;margin:0 auto;background:#101711;border:1px solid rgba(216,180,90,.4);border-radius:18px;padding:20px;color:#f4f1e8"><h3 style="margin:0 0 4px">Featured application</h3><p style="color:#9fb0a2;font-size:13px;margin:0 0 6px">${esc(item.name)} (${days} days). DEE RECORDS reviews your photo and details before anything goes live. Next step is secure payment.</p>
 ${f('artist_name','Stage name','',1)}${f('genre','Genre','Afrobeats, Hip-hop…',1)}
 <label style="display:block;font-size:12px;margin-top:10px">About you (20 to 600 characters)<textarea data-a="bio" rows="4" maxlength="600" style="${inp}"></textarea></label>
 ${f('song_title','Song or release to promote','',1)}
 <label style="display:block;font-size:12px;margin-top:10px">Profile photo<input type="file" id="faP" accept="image/jpeg,image/png,image/webp" style="display:block;margin-top:4px"></label>
 ${f('audio_url','Link to your song (https://)','https://')}
 <label style="display:block;font-size:12px;margin-top:10px">Or upload the song (MP3 or WAV, up to 20 MB)<input type="file" id="faA" accept="audio/mpeg,audio/wav,audio/x-wav" style="display:block;margin-top:4px"></label>
 ${[['spotify','Spotify'],['apple_music','Apple Music'],['audiomack','Audiomack'],['instagram','Instagram'],['tiktok','TikTok'],['youtube','YouTube'],['x','X']].map(([k,l])=>`<label style="display:block;font-size:12px;margin-top:10px">${l} link (optional)<input data-l="${k}" placeholder="https://" style="${inp}"></label>`).join('')}
 <p id="faM" role="status" style="font-size:13px;min-height:18px;margin:10px 0 0"></p><div style="display:flex;gap:8px;margin-top:8px"><button type="button" class="p-btn primary" id="faS">Continue to payment</button><button type="button" class="p-btn" id="faC">Cancel</button></div></div>`;
 document.body.appendChild(o);const $=x=>o.querySelector(x),m=t=>{$('#faM').textContent=t;};
 $('#faC').onclick=()=>o.remove();
 const https=v=>{if(!v)return '';try{const u=new URL(v);return u.protocol==='https:'?u.href:'';}catch(_){return '';}};
 $('#faS').onclick=async()=>{const d={};o.querySelectorAll('[data-a]').forEach(i=>d[i.dataset.a]=i.value.trim());
  const links={};for(const i of o.querySelectorAll('[data-l]')){const v=i.value.trim();if(v){if(!https(v)){m('Links must start with https://');return;}links[i.dataset.l]=https(v);}}
  if(d.artist_name.length<2||!d.genre||!d.song_title){m('Fill in stage name, genre and song title.');return;}
  if(d.bio.length<20){m('Write a little more about you (at least 20 characters).');return;}
  const photo=$('#faP').files[0],audio=$('#faA').files[0];
  if(!photo){m('Add your profile photo.');return;}
  if(audio&&!/^audio\/(mpeg|wav|x-wav)$/.test(audio.type)||audio&&audio.size>20*1024*1024){m('Song upload must be MP3 or WAV, up to 20 MB.');return;}
  if(!audio&&!https(d.audio_url)){m('Add a song link starting with https:// or upload the song.');return;}
  $('#faS').disabled=true;m('Uploading…');
  try{const blob=await shrink(photo);const path=user.id+'/placement-'+Date.now()+'.jpg';
   const up=await db.storage.from(BUCKET).upload(path,blob,{contentType:'image/jpeg',upsert:false});if(up.error)throw up.error;
   const photoUrl=db.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
   const app={type:'dee_featured_artist_application',version:1,artist_name:d.artist_name,artist_email:String(user.email||'').toLowerCase(),genre:d.genre,bio:d.bio,song_title:d.song_title,profile_image_url:photoUrl,audio_url:https(d.audio_url),links,package:{slug:item.slug,name:item.name,days,price},submitted_at:new Date().toISOString()};
   if(audio){const ext=audio.type==='audio/mpeg'?'mp3':'wav';const ap='applications/'+crypto.randomUUID()+'/audio.'+ext;const r2=await db.storage.from('featured-artist-applications').upload(ap,audio,{contentType:audio.type,upsert:false});if(r2.error)throw r2.error;app.audio_storage_path=r2.data.path;}
   try{sessionStorage.setItem('dee-featured-artist-application',JSON.stringify(app));localStorage.setItem('dee-feat-draft:'+app.artist_email,JSON.stringify({stage_name:app.artist_name,genre:app.genre,bio:app.bio,release_title:app.song_title,photo_url:photoUrl,links}));}catch(_){}
   const q=new URLSearchParams({service:item.name,service_slug:item.slug,package:item.name,servicePrice:String(price),featured_artist:'1'});
   location.href='checkout.html?'+q.toString();
  }catch(e){m('Could not continue: '+(window.deeSafeMsg(e.message)||e));$('#faS').disabled=false;}};
 return true;};
const start=()=>{let n=0;const iv=setInterval(()=>{n++;if(ctx().db&&ctx().user){clearInterval(iv);load();}if(n>40)clearInterval(iv);},750);document.addEventListener('visibilitychange',()=>{if(!document.hidden)load();});};
start();
})();
