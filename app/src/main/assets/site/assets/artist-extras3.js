window.deeSafeMsg=window.deeSafeMsg||function(m){var t=String(m||'');if(/column|relation|function|permission denied|violates|duplicate key|syntax|PGRST|schema|constraint|could not find|postgres|sql|jwt|rpc|stack/i.test(t))return 'Something went wrong on our side. Please try again. If it keeps happening, contact Riseroom support.';return t;};
/* Artist Portal extras 3: release countdown, release checklist, milestones, email preferences, security panel. Frontend only. */
(()=>{'use strict';
const $=id=>document.getElementById(id);
const mk=(t,c,x)=>{const n=document.createElement(t);if(c)n.className=c;if(x!==undefined)n.textContent=x;return n;};
const ctx=()=>window.DeePortalCtx||{};
const reduce=()=>{try{return matchMedia('(prefers-reduced-motion: reduce)').matches}catch(_){return false}};
let subs=[],done=false,timer=null;
const ok=s=>['approved','published'].includes(String(s||'').toLowerCase());
async function load(){const {db,user}=ctx();if(!db||!user)return false;try{const r=await db.from('dee_artist_portal_submissions').select('id,song_title,status,release_date,created_at').eq('auth_user_id',user.id).order('created_at',{ascending:false});subs=r.data||[];}catch{subs=[];}return true;}
const stor={get(k){try{return localStorage.getItem(k)}catch{return null}},set(k,v){try{localStorage.setItem(k,v)}catch{}}};

function countdown(host){const next=subs.filter(s=>ok(s.status)&&s.release_date&&new Date(s.release_date+'T00:00:00')>new Date()).sort((a,b)=>new Date(a.release_date)-new Date(b.release_date))[0];
 const old=$('axCount');if(old)old.remove();clearInterval(timer);if(!next)return;
 const c=mk('section','ax-card');c.id='axCount';const t=new Date(next.release_date+'T00:00:00');
 c.append(mk('div','ax-eyebrow','Release countdown'),mk('h3','',next.song_title||'Your release'),mk('p','ax-sub','Release date: '+t.toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric'})));
 const row=mk('div','ax-cd');['d','h','m','s'].forEach(k=>{const b=mk('div','ax-cd-b');b.append(mk('b','',''),mk('span','',{d:'days',h:'hours',m:'min',s:'sec'}[k]));b.dataset.k=k;row.append(b);});c.append(row);
 const tick=()=>{let ms=Math.max(0,t-new Date());const d=Math.floor(ms/864e5);ms-=d*864e5;const h=Math.floor(ms/36e5);ms-=h*36e5;const m=Math.floor(ms/6e4);ms-=m*6e4;const s=Math.floor(ms/1e3);
  const v={d,h,m,s};row.querySelectorAll('.ax-cd-b').forEach(b=>b.firstChild.textContent=String(v[b.dataset.k]).padStart(2,'0'));};
 tick();timer=setInterval(tick,reduce()?30000:1000);host.prepend(c);}

function checklist(host){const old=$('axChecklist');if(old)old.remove();const s=subs[0],a=ctx().account||{};if(!s)return;
 const items=[['Song uploaded and paid',true],['Profile has your bio and genre',!!(a.bio&&a.genre)],['Social or streaming link added',!!(a.instagram_url||a.spotify_url||a.audiomack_url||a.youtube_url||a.tiktok_url)],['Release date chosen',!!s.release_date],['Approved by the DEE RECORDS team',ok(s.status)],['Share your release with your fans',String(s.status).toLowerCase()==='published']];
 const n=items.filter(i=>i[1]).length,c=mk('section','ax-card');c.id='axChecklist';
 c.append(mk('div','ax-eyebrow','Release checklist'),mk('h3','','Getting "'+(s.song_title||'your song')+'" ready'));
 const bar=mk('div','ax-bar'),f=mk('i');f.style.width='0%';bar.append(f);c.append(bar);requestAnimationFrame(()=>requestAnimationFrame(()=>f.style.width=Math.round(n/items.length*100)+'%'));
 const ul=mk('ul','ax-steps');items.forEach(([t,d])=>{const li=mk('li',d?'done':'');li.append(mk('span','ck',d?'✓':''),mk('span','t',t));ul.append(li);});c.append(ul);host.append(c);}

function milestones(host){const old=$('axMile');if(old)old.remove();const a=ctx().account||{},u=ctx().user||{};
 const yrs=(Date.now()-new Date(a.created_at||Date.now()))/(365.25*864e5);
 const M=[['joined','Joined Riseroom',true,'🎤'],['first_submission','Submitted your first song',subs.length>0,'🎵'],['first_approval','First song approved',subs.some(s=>ok(s.status)),'🏆'],['one_year','1 year with us: diamond badge style',yrs>=1,'💎']];
 const c=mk('section','ax-card');c.id='axMile';c.append(mk('div','ax-eyebrow','Milestones'),mk('h3','','Your journey on Riseroom'));
 const ul=mk('ul','ax-steps');M.forEach(([k,t,d,e])=>{const li=mk('li',d?'done':'');li.append(mk('span','ck',d?e:'🔒'),mk('span','t',t));ul.append(li);});c.append(ul);host.append(c);
 /* celebrate newly reached milestones (never on the very first visit) */
 const key='dee-mile-v1-'+(u.id||'x'),seen=stor.get(key);const now=M.filter(m=>m[2]).map(m=>m[0]);
 if(seen===null){stor.set(key,JSON.stringify(now));return;}
 const prev=JSON.parse(seen||'[]'),fresh=M.filter(m=>m[2]&&!prev.includes(m[0]));
 if(fresh.length){stor.set(key,JSON.stringify(now));const m=fresh[fresh.length-1];if(window.DeeCelebrate)window.DeeCelebrate.burst();toast('Milestone unlocked',m[1]);}}
function toast(h,t){const b=mk('div','ax-mtoast');b.setAttribute('role','status');b.append(mk('b','',h),mk('span','',t));document.body.append(b);setTimeout(()=>b.remove(),6000);}

function prefs(){const tab=$('tab-profile');if(!tab||$('axPrefs'))return;const c=mk('section','ap-card');c.id='axPrefs';
 c.innerHTML='<h3 style="margin:0 0 4px">Email preferences</h3><p class="p-small">Choose whether you get Riseroom news and opportunities. Important account and payment emails are always sent.</p><div class="ap-av-row" style="margin-top:10px"><button type="button" class="p-btn" id="axNlOn">Keep receiving updates</button><button type="button" class="p-btn" id="axNlOff">Unsubscribe from updates</button></div><p class="p-status" id="axNlMsg" role="status" aria-live="polite"></p>';
 tab.append(c);const set=async v=>{const m=c.querySelector('#axNlMsg');m.textContent='Saving…';try{const r=await ctx().db.rpc('dee_artist_set_newsletter',{p_subscribed:v});if(r.error)throw r.error;m.textContent=v?'You will keep receiving updates.':'You are unsubscribed from updates.';}catch{m.textContent='This is not switched on yet, so nothing was changed.';}};
 c.querySelector('#axNlOn').onclick=()=>set(true);c.querySelector('#axNlOff').onclick=()=>set(false);}

function security(){const tab=$('tab-security');if(!tab||$('axSec'))return;const u=ctx().user||{};const c=mk('div','p-card');c.id='axSec';
 const ua=navigator.userAgent,br=/Edg\//.test(ua)?'Edge':/Chrome\//.test(ua)?'Chrome':/Firefox\//.test(ua)?'Firefox':/Safari\//.test(ua)?'Safari':'Browser',os=/iPhone|iPad/.test(ua)?'iPhone/iPad':/Android/.test(ua)?'Android':/Windows/.test(ua)?'Windows':/Mac/.test(ua)?'Mac':/Linux/.test(ua)?'Linux':'device';
 const last=u.last_sign_in_at?new Date(u.last_sign_in_at).toLocaleString('en-GB',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}):'just now';
 c.innerHTML='<h3>Devices and sessions</h3><p class="p-muted">This device: <b>'+br+' on '+os+'</b>, last sign-in '+last+'.</p><p class="p-small">If you lost a phone or used a shared computer, sign out of every device. You will need to sign in again here.</p><div class="ap-av-row"><button type="button" class="p-btn" id="axOutAll">Sign out of all devices</button></div><p class="p-status" id="axOutMsg" role="status" aria-live="polite"></p>';
 tab.append(c);c.querySelector('#axOutAll').onclick=async()=>{const m=c.querySelector('#axOutMsg');m.textContent='Signing out everywhere…';try{const r=await ctx().db.auth.signOut({scope:'global'});if(r&&r.error)throw r.error;location.reload();}catch(e){m.textContent='Could not sign out everywhere: '+(window.deeSafeMsg(e.message)||e);}};}

async function mount(){const host=$('apExtras');if(!host||!ctx().account||!ctx().db)return false;if(!(await load()))return false;
 countdown(host);checklist(host);milestones(host);prefs();security();return true;}
let tries=0;const t=setInterval(async()=>{tries++;if(!done&&await mount()){done=true;clearInterval(t);let last=0;document.addEventListener('dee:artist',()=>{if(Date.now()-last<4000)return;last=Date.now();mount();});}if(tries>120)clearInterval(t);},700);
})();
