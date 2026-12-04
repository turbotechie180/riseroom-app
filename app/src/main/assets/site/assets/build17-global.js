/* DEE RECORDS Build 17.22 — reliable mobile navigation */
(()=> {
 'use strict';
 const d=document;
 const MENU='button.b17-menu,button.menu';
 const getNav=btn=>{
   const header=btn.closest('header,.top');
   return header ? header.querySelector('nav.site-nav,nav[aria-label="Main navigation"],nav') : null;
 };
 const close=(btn)=>{
   const nav=getNav(btn);
   btn.classList.remove('is-open');
   btn.setAttribute('aria-expanded','false');
   btn.setAttribute('aria-label','Open navigation');
   if(nav){
     nav.classList.remove('open','b17-open');
     nav.removeAttribute('data-menu-open');
   }
   d.body.classList.remove('b17-menu-active');
 };
 const open=(btn)=>{
   const nav=getNav(btn);
   if(!nav)return;
   // Close any other header menu before opening this one.
   d.querySelectorAll(MENU).forEach(other=>{if(other!==btn)close(other);});
   btn.classList.add('is-open');
   btn.setAttribute('aria-expanded','true');
   btn.setAttribute('aria-label','Close navigation');
   nav.classList.add('open','b17-open');
   nav.setAttribute('data-menu-open','true');
   d.body.classList.add('b17-menu-active');
 };
 function init(){
   d.querySelectorAll('header,.top').forEach(header=>{
     const nav=header.querySelector('nav');
     if(!nav)return;
     let btn=header.querySelector(MENU);
     if(!btn){btn=d.createElement('button');btn.type='button';btn.className='b17-menu';header.appendChild(btn);}
     btn.type='button';
     if(!nav.id)nav.id='site-navigation-'+Math.random().toString(36).slice(2,8);
     btn.setAttribute('aria-controls',nav.id);
     btn.setAttribute('aria-expanded','false');
     btn.setAttribute('aria-label','Open navigation');
     btn.innerHTML='<span class="b17-menu-lines" aria-hidden="true"><i></i><i></i><i></i></span>';
     nav.classList.remove('open','b17-open');
     nav.removeAttribute('data-menu-open');
     btn.classList.remove('is-open');
     // Avoid duplicate handlers if init is called more than once.
     if(btn.dataset.b17Bound==='1')return;
     btn.dataset.b17Bound='1';
     btn.addEventListener('click',ev=>{
       ev.preventDefault();ev.stopPropagation();
       if(btn.getAttribute('aria-expanded')==='true')close(btn);else open(btn);
     },{passive:false});
   });
 }
 // Click outside closes the menu without putting a dark/blurred layer over it.
 d.addEventListener('click',ev=>{
   if(ev.target.closest(MENU))return;
   if(ev.target.closest('header nav a,.top nav a,.site-nav a')){
     d.querySelectorAll(MENU).forEach(close);return;
   }
   if(!ev.target.closest('header nav,.top nav,.site-nav'))d.querySelectorAll(MENU).forEach(btn=>{
     if(btn.getAttribute('aria-expanded')==='true')close(btn);
   });
 });
 d.addEventListener('keydown',ev=>{if(ev.key==='Escape')d.querySelectorAll(MENU).forEach(close);});
 if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();

/* 17.115 — offline notice (shows only when the connection drops; no effect on markup, SEO or payments) */
(()=>{try{let bar=null;const show=()=>{if(bar||!document.body)return;bar=document.createElement('div');bar.className='ax-offline';bar.setAttribute('role','status');bar.textContent='You are offline. Reconnecting…';document.body.appendChild(bar);};const hide=()=>{if(bar){bar.remove();bar=null;}};addEventListener('offline',show);addEventListener('online',hide);if(!navigator.onLine)document.addEventListener('DOMContentLoaded',show);}catch(_){}})();

/* 17.117 — visual layer: scroll line, heading glint, count-up, marquee on new label pages. No content, markup or SEO changes. */
(()=>{try{
 const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
 /* scroll progress line */
 const bar=document.createElement('div');bar.id='fx-progress';bar.setAttribute('aria-hidden','true');document.body.appendChild(bar);
 let tick=false;const upd=()=>{tick=false;const h=document.documentElement.scrollHeight-innerHeight;bar.style.transform='scaleX('+(h>0?Math.min(1,scrollY/h):0)+')';};
 addEventListener('scroll',()=>{if(!tick){tick=true;requestAnimationFrame(upd);}},{passive:true});upd();
 if(!reduce&&'IntersectionObserver' in window){
  const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('fx-glint');io.unobserve(e.target);}}),{threshold:.6});
  document.querySelectorAll('main h1, main h2').forEach(h=>io.observe(h));
  const co=new IntersectionObserver(es=>es.forEach(e=>{if(!e.isIntersecting)return;co.unobserve(e.target);const el=e.target,to=parseInt(el.textContent.replace(/\D/g,''),10);if(!to||to>99999)return;const t0=performance.now();const f=t=>{const p=Math.min(1,(t-t0)/900);el.textContent=Math.round(to*(1-Math.pow(1-p,3))).toLocaleString('en-NG');if(p<1)requestAnimationFrame(f);};requestAnimationFrame(f);}),{threshold:.6});
  const watch=()=>document.querySelectorAll('.ax-stat-pill b').forEach(b=>{if(!b.dataset.fx){b.dataset.fx='1';co.observe(b);}});watch();new MutationObserver(watch).observe(document.body,{childList:true,subtree:true});
 }
 /* marquee strip on the new label pages only */
 const hero=document.querySelector('main > section.hero');
 if(hero&&document.querySelector('.ax-faq,.ax-flow,.ax-event-empty,.ax-form,.ax-sp,.ax-price')){
  const m=document.createElement('div');m.className='fx-marquee';m.setAttribute('aria-hidden','true');
  const t='INDEPENDENT  ·  LAGOS  ·  AFRO-FUSION  ·  AFROBEATS  ·  EST. 2020  ·  ';m.innerHTML='<div><span>'+t.repeat(6)+'</span><span>'+t.repeat(6)+'</span></div>';hero.after(m);}
}catch(_){}})();

/* 17.119 — scroll reveal (class added by JS only; elements already on screen show immediately) */
(()=>{try{if(matchMedia('(prefers-reduced-motion: reduce)').matches||!('IntersectionObserver' in window))return;
 const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('fx-in');io.unobserve(e.target);}}),{threshold:.12,rootMargin:'0px 0px -6% 0px'});
 const go=()=>{document.querySelectorAll('main :is(article,.card,figure,details,.ax-card,li.card,.grid>*)').forEach((el,i)=>{if(el.dataset.fxr||el.closest('.fx-marquee,form,[hidden]')||el.classList.contains('field'))return;el.dataset.fxr='1';el.style.setProperty('--d',(i%4)*70+'ms');el.classList.add('fx-rv');io.observe(el);});};
 go();setTimeout(go,1200);
}catch(_){}})();

/* 17.121 — floating music notes in hero */
(()=>{try{if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;const hero=document.querySelector('main > section.hero');if(!hero||document.querySelector('.fx-notes'))return;
 if(/payment|donat|pitch/i.test(location.pathname))return;
 const w=document.createElement('div');w.className='fx-notes';w.setAttribute('aria-hidden','true');const n=matchMedia('(max-width: 760px)').matches?5:9,ch=['♪','♫','♩','♬'];
 for(let i=0;i<n;i++){const s=document.createElement('i');s.textContent=ch[i%4];s.style.left=(6+Math.random()*88)+'%';s.style.setProperty('--dx',(Math.random()*60-30)+'px');s.style.setProperty('--t',(7+Math.random()*6)+'s');s.style.setProperty('--w',(Math.random()*8)+'s');s.style.fontSize=(14+Math.random()*14)+'px';w.appendChild(s);}
 hero.insertBefore(w,hero.firstChild);}catch(_){}})();

/* 17.126 — show chosen song file name on the public submission form */
(()=>{try{const f=document.getElementById('deeSongFile'),n=document.getElementById('deeSongFileName');if(f&&n)f.addEventListener('change',()=>{const x=f.files[0];n.textContent=x?(x.name+' · '+(x.size/1048576).toFixed(1)+' MB'):'Choose the original song file from your phone or computer.';});}catch(_){}})();

/* 17.128 FAQ search + categories, share button, loading placeholders */
(()=>{try{
 const q=(s,r)=>(r||document).querySelector(s),qa=(s,r)=>[...(r||document).querySelectorAll(s)];
 /* FAQ */
 const box=q('.dee-faq');if(box){
  const input=q('#faqSearch'),count=q('#faqCount'),none=q('#faqNone'),groups=qa('.dee-faq-group',box),chips=qa('.dee-faq-chips button',box);let cat='all';
  const run=()=>{const t=(input.value||'').trim().toLowerCase();let shown=0;
   groups.forEach(g=>{const okc=cat==='all'||g.dataset.c===cat;let any=0;qa('details',g).forEach(d=>{const m=!t||d.textContent.toLowerCase().includes(t);d.hidden=!m;if(m&&okc)any++;});g.hidden=!okc||!any;shown+=okc?any:0;});
   none.hidden=shown>0;count.textContent=t?(shown+' result'+(shown===1?'':'s')):'';};
  const sty=()=>chips.forEach(x=>{const on=x.classList.contains('on'),st=x.style;st.setProperty('background',on?'rgba(217,180,91,.16)':'transparent','important');st.setProperty('color',on?'#f0d98a':'#e9e5d6','important');st.setProperty('border','1px solid '+(on?'#d9b45b':'rgba(255,255,255,.2)'),'important');st.setProperty('box-shadow','none','important');st.setProperty('font-weight','600','important');});sty();
  input.addEventListener('input',run);chips.forEach(b=>b.addEventListener('click',()=>{cat=b.dataset.c;chips.forEach(x=>x.classList.toggle('on',x===b));sty();run();}));
  if(location.hash.startsWith('#faq-')){const g=q(location.hash);if(g){const c=g.dataset.c;const b=chips.find(x=>x.dataset.c===c);if(b)b.click();setTimeout(()=>g.scrollIntoView(),150);}}
 }
 /* Share */
 if(/\/(article|releases|artists|spotlight|events|blog|faq|how-it-works|pricing)(\.html)?$/.test(location.pathname)){
  const secs=qa('main > section'),host=(secs.length&&secs[secs.length-1].querySelector('.wrap'))||q('main');if(host&&!q('.dee-share')){
   const b=document.createElement('button');b.type='button';b.className='dee-share';b.textContent='Share this page';b.style.setProperty('background','rgba(217,180,91,.1)','important');b.style.setProperty('color','#f0d98a','important');b.style.setProperty('border','1px solid rgba(217,180,91,.5)','important');b.style.setProperty('box-shadow','none','important');
   b.onclick=async()=>{const data={title:document.title,url:location.href};try{if(navigator.share){await navigator.share(data);return;}}catch(e){if(e&&e.name==='AbortError')return;}
    try{await navigator.clipboard.writeText(location.href);b.textContent='Link copied ✓';}catch{b.textContent='Copy the address from your browser';}setTimeout(()=>b.textContent='Share this page',2500);};
   host.appendChild(b);}}
 /* Loading placeholders for lists that fill in after load */
 [['#blogList',3],['#spGrid',3]].forEach(([sel,n])=>{const el=q(sel);if(!el)return;const t=(el.textContent||'').trim();if(t&&!/^loading/i.test(t))return;
  const w=document.createElement('div');w.className='dee-skel-wrap';w.setAttribute('aria-hidden','true');w.innerHTML='<div class="dee-skel"></div>'.repeat(n);el.textContent='';el.appendChild(w);
  const mo=new MutationObserver(()=>{if(el.children.length&&!el.querySelector('.dee-skel-wrap'))mo.disconnect();else if(el.children.length>1){w.remove();mo.disconnect();}});mo.observe(el,{childList:true});
  setTimeout(()=>{if(el.querySelector('.dee-skel-wrap')&&el.children.length===1&&!el.textContent.trim())el.innerHTML='<p class="muted">Nothing to show right now.</p>';},9000);});
}catch(e){}})();

/* 17.130 header shadow after scrolling (class only, no layout change) */
(()=>{try{let t=false;const f=()=>{t=false;document.body&&document.body.classList.toggle('dee-scrolled',scrollY>12);};addEventListener('scroll',()=>{if(!t){t=true;requestAnimationFrame(f);}},{passive:true});f();}catch(_){}})();
