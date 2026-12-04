/* Confetti when something succeeds (submission sent, payment confirmed, newsletter joined...). Skipped when motion is reduced. */
(()=>{'use strict';
if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
const OK=/(success|successful|submitted|thank you|thanks|subscribed|message sent|has been sent|payment (confirmed|received|successful|verified)|account created|saved|received your)/i;
const BAD=/(fail|error|could not|couldn.t|cannot|can.t|not (yet|saved|sent|confirmed|verified)|unable|invalid|please (enter|sign|choose|select|confirm|try)|enter your|missing|required|expired|denied|declined|pending|checking|processing|loading|sending|verifying)/i;
let last=0;
function burst(x,y){const now=Date.now();if(now-last<3500)return;last=now;
 const c=document.createElement('canvas');c.setAttribute('aria-hidden','true');c.style.cssText='position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:2147483000';
 const dpr=Math.min(devicePixelRatio||1,2),w=innerWidth,h=innerHeight;c.width=w*dpr;c.height=h*dpr;document.body.appendChild(c);const g=c.getContext('2d');g.scale(dpr,dpr);
 const cols=['#e5c15d','#f6e3a0','#13b86a','#ffffff','#0b8a4e','#ff7a59','#7cc4ff'],n=innerWidth<600?90:150,ox=x==null?w/2:x,oy=y==null?h*.35:y;
 const P=Array.from({length:n},()=>{const a=-Math.PI/2+(Math.random()-.5)*Math.PI*1.25,v=6+Math.random()*9;return{x:ox,y:oy,vx:Math.cos(a)*v,vy:Math.sin(a)*v,r:Math.random()*6.28,vr:(Math.random()-.5)*.4,w:5+Math.random()*6,h:3+Math.random()*5,c:cols[Math.floor(Math.random()*cols.length)],life:0}});
 const T=2400,t0=performance.now();
 (function f(t){const e=t-t0;g.clearRect(0,0,w,h);P.forEach(p=>{p.vy+=.28;p.vx*=.99;p.x+=p.vx;p.y+=p.vy;p.r+=p.vr;g.save();g.globalAlpha=Math.max(0,1-e/T);g.translate(p.x,p.y);g.rotate(p.r);g.fillStyle=p.c;g.fillRect(-p.w/2,-p.h/2,p.w,p.h);g.restore();});
  if(e<T)requestAnimationFrame(f);else c.remove();})(t0);}
window.DeeConfetti={burst};
const seen=new WeakMap();
const BOOT=Date.now();
const check=el=>{if(!el||el.nodeType!==1)return;if(Date.now()-BOOT<8000)return;if(el.closest&&el.closest('.ap-loader,#artistRestore,[data-no-confetti]'))return;const t=(el.textContent||'').trim();if(t.length<4||t.length>220)return;if(seen.get(el)===t)return;seen.set(el,t);if(OK.test(t)&&!BAD.test(t)){const r=el.getBoundingClientRect();burst(r.width?r.left+r.width/2:null,r.height?Math.max(80,r.top):null);}};
const SEL='[role=status],[aria-live],.p-status,.status,.success,.ok,.toast,.form-status,.notice-ok,[id$=Status],[id$=status],[id*=Message],[data-state=success]';
new MutationObserver(ms=>{ms.forEach(m=>{let n=m.target.nodeType===1?m.target:m.target.parentElement;const el=n&&n.closest&&n.closest(SEL);if(el&&el.offsetParent!==null||(el&&getComputedStyle(el).position==='fixed'))check(el);(m.addedNodes||[]).forEach(a=>{if(a.nodeType===1){if(a.matches&&a.matches(SEL))check(a);a.querySelectorAll&&a.querySelectorAll(SEL).forEach(check);}});});}).observe(document.body,{childList:true,subtree:true,characterData:true});
/* return pages: payment/support confirmed */
if(/payment-return|support-return/i.test(location.pathname)){let tries=0;const iv=setInterval(()=>{tries++;const t=document.body.innerText||'';if(/payment (has been )?(confirmed|successful|received|verified)|successfully|thank you/i.test(t)&&!/could not|not (yet )?(confirmed|verified)|failed|cancel/i.test(t)){burst();clearInterval(iv);}if(tries>20)clearInterval(iv);},700);}
})();
