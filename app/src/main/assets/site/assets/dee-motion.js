/* Public-site motion: sound-wave in hero, button ripple. Presentation only; skipped when motion is reduced. */
(()=>{'use strict';
if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
const hero=document.querySelector('.hero');
if(hero&&!hero.querySelector('.dee-wave')){const w=document.createElement('div');w.className='dee-wave';w.setAttribute('aria-hidden','true');const n=innerWidth<600?22:44;for(let i=0;i<n;i++){const b=document.createElement('i');b.style.animationDelay=(-Math.random()*1.3).toFixed(2)+'s';b.style.animationDuration=(0.8+Math.random()*1.1).toFixed(2)+'s';w.appendChild(b);}hero.appendChild(w);}
document.addEventListener('pointerdown',e=>{const b=e.target.closest&&e.target.closest('.btn');if(!b)return;const r=b.getBoundingClientRect(),d=Math.max(r.width,r.height),s=document.createElement('span');s.className='dee-ripple';s.style.cssText='width:'+d+'px;height:'+d+'px;left:'+(e.clientX-r.left-d/2)+'px;top:'+(e.clientY-r.top-d/2)+'px';b.appendChild(s);setTimeout(()=>s.remove(),650);},{passive:true});

if('IntersectionObserver' in window){
 const items=document.querySelectorAll('main section:not(.hero),.section-head,.service-card,.release-tile');
 const io=new IntersectionObserver(entries=>{entries.forEach(en=>{if(en.isIntersecting){en.target.classList.add('dee-in');io.unobserve(en.target);}});},{threshold:.12});
 items.forEach(el=>{el.classList.add('dee-up');io.observe(el);});
}
})();
