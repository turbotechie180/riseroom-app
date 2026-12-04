/* Public site blocks: sponsor slot and testimonials (edited in admin), plus a Donate link inside the artist portal. */
(()=>{'use strict';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const page=(location.pathname.split('/').pop()||'index.html').toLowerCase();
const safe=u=>{try{const x=new URL(u,location.href);return (x.protocol==='https:'||x.origin===location.origin)?x.href:'';}catch(_){return '';}};
if(page==='artist-portal.html'){
 const add=()=>{const nav=document.querySelector('.ap-nav');if(!nav||nav.querySelector('.ap-donate'))return;const a=document.createElement('a');a.className='ap-donate';a.href='donations.html';a.innerHTML='<span aria-hidden="true">♥</span><span>Donate</span>';a.title='Support DEE RECORDS';nav.appendChild(a);};
 add();new MutationObserver(add).observe(document.body,{childList:true,subtree:true});return;}
if(!/^(index|releases|artists|services|about)\.html$/.test(page)&&page!=='')return;
const DEF={sponsor:{enabled:true,label:'Sponsored',title:'Your brand here',text:'Reach independent music fans and rising artists on Riseroom. Ask about the sponsor slot.',button:'Ask about sponsoring',url:'contact.html'}};
const draw=(rows)=>{const by={};(rows||[]).forEach(r=>{if(r.is_active!==false)by[r.key]=r.data||{};});
 const sp=Object.assign({},DEF.sponsor,by.sponsor||{});if(by.sponsor===undefined&&rows&&rows.some(r=>r.key==='sponsor'&&r.is_active===false))sp.enabled=false;
 const main=document.querySelector('main');if(!main)return;
 if(sp.enabled!==false&&sp.title&&!document.getElementById('deeSponsor')){const href=safe(sp.url)||'contact.html',s=document.createElement('section');s.id='deeSponsor';s.className='dee-sponsor';
  s.innerHTML=`<div class="wrap"><a class="dee-sponsor-card" href="${esc(href)}"${/^https?:/.test(href)&&href.indexOf(location.origin)!==0?' target="_blank" rel="sponsored noopener noreferrer"':''}>${sp.image_url&&safe(sp.image_url)?`<img src="${esc(safe(sp.image_url))}" alt="" loading="lazy">`:''}<span class="dee-sp-tag">${esc(sp.label||'Sponsored')}</span><span class="dee-sp-body"><strong>${esc(sp.title)}</strong><span>${esc(sp.text||'')}</span></span><span class="dee-sp-btn">${esc(sp.button||'Learn more')} ↗</span></a></div>`;
  const hero=main.querySelector('.hero'),after=hero&&hero.nextElementSibling;if(page==='index.html'&&after)after.insertAdjacentElement('afterend',s);else main.appendChild(s);}
 const t=(by.testimonials&&Array.isArray(by.testimonials.items)?by.testimonials.items:[]).filter(x=>x&&x.quote&&x.name&&x.ok!==false);
 if(t.length&&!document.getElementById('deeTestimonials')&&(page==='index.html'||page==='')){const s=document.createElement('section');s.id='deeTestimonials';s.className='dee-testi';
  s.innerHTML=`<div class="wrap"><p class="eyebrow">What artists say</p><h2>Words from artists we work with</h2><div class="dee-testi-grid">${t.slice(0,6).map(x=>`<figure class="card dee-testi-card"><blockquote>“${esc(x.quote)}”</blockquote><figcaption><strong>${esc(x.name)}</strong>${x.role?`<span>${esc(x.role)}</span>`:''}</figcaption></figure>`).join('')}</div></div>`;
  const sp2=document.getElementById('deeSponsor');(sp2||main.lastElementChild).insertAdjacentElement(sp2?'afterend':'afterend',s);}
};
const run=()=>{const U=window.DEE_SUPABASE_URL,K=window.DEE_SUPABASE_ANON_KEY;if(!U||!K){draw([]);return;}
 fetch(U+'/rest/v1/dee_site_blocks?select=key,data,is_active',{headers:{apikey:K,Authorization:'Bearer '+K}}).then(r=>r.ok?r.json():[]).catch(()=>[]).then(draw);};
if(window.DEE_SUPABASE_URL)run();else{const s=document.createElement('script');s.src='assets/supabase-config.js';s.onload=run;s.onerror=()=>draw([]);document.head.append(s);}
})();
