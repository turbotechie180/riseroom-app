window.deeSafeMsg=window.deeSafeMsg||function(m){var t=String(m||'');if(/column|relation|function|permission denied|violates|duplicate key|syntax|PGRST|schema|constraint|could not find|postgres|sql|jwt|rpc|stack/i.test(t))return 'Something went wrong on our side. Please try again. If it keeps happening, contact Riseroom support.';return t;};
/* Artist avatar: tap the avatar circle to choose an animated avatar or upload a photo. */
(()=>{'use strict';
if(!window.supabase||!window.DEE_SUPABASE_URL||!window.DeeAvatars)return;
const A=window.DeeAvatars,db=window.supabase.createClient(window.DEE_SUPABASE_URL,window.DEE_SUPABASE_ANON_KEY);
const BUCKET='dee-artist-avatars';let user=null,meta={};
const ids=['headerAvatar','heroAvatar'];
const seed=()=>(meta.dee_display_name||(user&&user.email)||'dee');
function paintAll(){ids.forEach(id=>{const e=document.getElementById(id);if(e){e.removeAttribute('aria-hidden');A.paint(e,meta,seed(),e.clientWidth||48);}});const pv=document.getElementById('apAvPreview');if(pv)A.paint(pv,meta,seed(),72);}
function watch(){ids.forEach(id=>{const e=document.getElementById(id);if(!e||e.dataset.davw)return;e.dataset.davw='1';e.setAttribute('role','button');e.setAttribute('tabindex','0');e.setAttribute('aria-label','Change your avatar');e.style.cursor='pointer';
 e.addEventListener('click',open);e.addEventListener('keydown',ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();open();}});
 new MutationObserver(()=>{if(!e.querySelector('svg')&&!meta.dee_avatar_url)A.paint(e,meta,seed(),e.clientWidth||48);}).observe(e,{childList:true,characterData:true,subtree:true});});}
function css(){if(document.getElementById('av-sheet-css'))return;const s=document.createElement('style');s.id='av-sheet-css';s.textContent=`
#avSheet{position:fixed;inset:0;z-index:99990;display:grid;align-items:end;justify-items:center;background:rgba(0,0,0,.6);backdrop-filter:blur(4px)}
#avSheet[hidden]{display:none}
.av-panel{width:min(520px,100%);max-height:88vh;overflow:auto;background:#12140f;border:1px solid rgba(217,182,93,.4);border-radius:22px 22px 0 0;padding:20px 18px calc(24px + env(safe-area-inset-bottom));animation:avUp .28s ease}
@keyframes avUp{from{transform:translateY(40px);opacity:0}to{transform:none;opacity:1}}
.av-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:6px}.av-head h3{margin:0;font-size:18px;color:#f1ecdc}
.av-x{background:transparent;border:0;color:#cfd3c8;font-size:26px;line-height:1;cursor:pointer;padding:4px 8px}
.av-now{display:flex;gap:14px;align-items:center;margin:10px 0 14px}.av-now .av-big{width:76px;height:76px;border-radius:50%;overflow:hidden;box-shadow:0 0 0 2px rgba(217,182,93,.55);flex:0 0 76px}
.av-now p{margin:0;color:#b9bdb3;font-size:13px;line-height:1.45}
.av-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}
.av-opt{display:flex;flex-direction:column;align-items:center;gap:6px;padding:8px 4px;border:1px solid #262b21;border-radius:14px;background:#0d0f0b;color:#cfd3c8;font:12px system-ui;cursor:pointer}
.av-opt.on{border-color:#d9b45b;background:rgba(217,182,93,.1)}
.av-opt:focus-visible{outline:2px solid #f0d98a;outline-offset:2px}
.av-row{display:flex;gap:10px;flex-wrap:wrap;margin-top:14px;align-items:center}
.av-row .p-btn{flex:1 1 140px}.av-msg{margin:10px 0 0;color:#cfd3c8;font-size:13px;min-height:18px}
.av-file{font-size:16px;max-width:100%}`;document.head.appendChild(s);}
let sheet=null,pendingFile=null;
function open(){if(!user)return;css();A.inject();
 if(!sheet){sheet=document.createElement('div');sheet.id='avSheet';sheet.hidden=true;sheet.innerHTML='<div class="av-panel" role="dialog" aria-modal="true" aria-label="Choose your avatar"><div class="av-head"><h3>Your avatar</h3><button class="av-x" type="button" aria-label="Close">×</button></div><div class="av-now"><span class="av-big" id="avBig"></span><p>Pick an animated avatar, or upload your own photo or logo.</p></div><div class="av-grid" id="avGrid" role="radiogroup" aria-label="Animated avatars"></div><div class="av-row"><label class="p-btn" style="cursor:pointer;text-align:center">Upload a photo<input type="file" id="avFile" accept="image/*" style="display:none"></label><button class="p-btn" type="button" id="avReset">Use my default</button><button class="p-btn" type="button" id="avProfile">Edit my profile</button></div><p class="av-msg" id="avMsg" role="status" aria-live="polite"></p></div>';document.body.appendChild(sheet);
  sheet.addEventListener('click',e=>{if(e.target===sheet||e.target.closest('.av-x'))close();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!sheet.hidden)close();});
  sheet.querySelector('#avProfile').onclick=()=>{close();const b=document.querySelector('[data-tab="profile"],[data-go-tab="profile"]');if(b)b.click();};
  sheet.querySelector('#avReset').onclick=()=>save({dee_avatar_style:'',dee_avatar_url:''},'Back to your default avatar.');
  sheet.querySelector('#avFile').onchange=async e=>{let f=e.target.files[0];e.target.value='';if(!f)return;const m=sheet.querySelector('#avMsg');
   if(window.DeeImageFix){try{m.textContent='Preparing picture…';f=await window.DeeImageFix.fix(f,{maxSide:1024,maxBytes:3*1048576});}catch(err){m.textContent=window.deeSafeMsg(err.message);return;}}
   if(!/^image\/(jpeg|png|webp)$/.test(f.type)||f.size>3*1048576){m.textContent='Choose a JPG, PNG or WEBP image under 3 MB.';return;}
   m.textContent='Uploading…';try{const ext=f.type==='image/png'?'png':f.type==='image/webp'?'webp':'jpg',path=user.id+'/avatar-'+Date.now()+'.'+ext;const up=await db.storage.from(BUCKET).upload(path,f,{upsert:false,contentType:f.type,cacheControl:'3600'});if(up.error)throw up.error;
    await save({dee_avatar_url:db.storage.from(BUCKET).getPublicUrl(path).data.publicUrl,dee_avatar_style:''},'Photo saved.');}catch{m.textContent='Photo upload is not switched on yet. Pick one of the animated avatars for now.';}};}
 draw();sheet.hidden=false;document.body.style.overflow='hidden';sheet.querySelector('.av-opt.on,.av-opt').focus();}
function close(){if(sheet){sheet.hidden=true;document.body.style.overflow='';}}
function draw(){const cur=meta.dee_avatar_url?'':(meta.dee_avatar_style||A.pick(seed()));
 sheet.querySelector('#avBig').innerHTML='';A.paint(sheet.querySelector('#avBig'),meta,seed(),76);
 const g=sheet.querySelector('#avGrid');g.innerHTML=A.keys.map(k=>`<button type="button" class="av-opt ${k===cur?'on':''}" role="radio" aria-checked="${k===cur}" data-k="${k}">${A.svg(k,52)}<span>${A.label(k)}</span></button>`).join('');
 g.querySelectorAll('.av-opt').forEach(b=>b.onclick=()=>save({dee_avatar_style:b.dataset.k,dee_avatar_url:''},'Avatar updated.'));}
async function save(data,ok){const m=sheet&&sheet.querySelector('#avMsg');try{const r=await db.auth.updateUser({data});if(r.error)throw r.error;meta=Object.assign({},meta,data);if(data.dee_avatar_url==='')delete meta.dee_avatar_url;if(data.dee_avatar_style==='')delete meta.dee_avatar_style;paintAll();if(sheet&&!sheet.hidden)draw();if(m)m.textContent=ok;}catch(e){if(m)m.textContent='Could not save: '+(window.deeSafeMsg(e.message)||e);}}
function profileCard(){const tab=document.getElementById('tab-profile');if(!tab||document.getElementById('apAvCard'))return;const c=document.createElement('section');c.className='ap-card ap-avatar-card';c.id='apAvCard';c.innerHTML='<span class="ap-av-prev" id="apAvPreview" aria-hidden="true"></span><div class="ap-av-copy"><strong>Your avatar</strong><p class="p-small">Choose an animated avatar or upload your own photo.</p><div class="ap-av-row"><button type="button" class="p-btn" id="apAvOpen">Change avatar</button></div></div>';const h=tab.querySelector('.ap-page-head');h?h.after(c):tab.prepend(c);c.querySelector('#apAvOpen').onclick=open;}
function init(u){user=u;meta=Object.assign({},u.user_metadata||{});watch();profileCard();paintAll();setTimeout(paintAll,800);setTimeout(paintAll,2500);}
(async()=>{const {data}=await db.auth.getSession();if(data&&data.session)init(data.session.user);db.auth.onAuthStateChange((ev,s)=>{if(s&&s.user)init(s.user);});})();
})();
