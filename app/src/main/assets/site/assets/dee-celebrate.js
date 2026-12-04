/* DEE RECORDS - payment success celebration. Display only: it watches the status text that the
   existing payment pages already write, and never touches payment requests or verification. */
(()=>{
 const reduce=()=>window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
 let done=false;
 function burst(){
  if(done)return;done=true;
  const card=document.querySelector('main .card,#artistDashboardStatus,.card');
  if(card){card.classList.add('dee-win');}
  if(reduce())return;
  const c=document.createElement('canvas');c.setAttribute('aria-hidden','true');
  c.style.cssText='position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:99999';
  document.body.appendChild(c);
  const ctx=c.getContext('2d');const dpr=Math.min(window.devicePixelRatio||1,2);
  const W=c.width=innerWidth*dpr,H=c.height=innerHeight*dpr;
  const colors=['#d9b45b','#f3d98b','#ffffff','#2fbf71','#4aa3ff','#ff6b8b'];
  const N=innerWidth<600?110:190;const P=[];
  for(let i=0;i<N;i++){
   const left=i%2===0;
   P.push({x:(left?0.12:0.88)*W,y:H*0.72,vx:(left?1:-1)*(2+Math.random()*7)*dpr,vy:-(9+Math.random()*13)*dpr,
    g:(0.28+Math.random()*0.12)*dpr,s:(5+Math.random()*7)*dpr,r:Math.random()*6.28,vr:(Math.random()-.5)*.35,
    col:colors[i%colors.length],shape:Math.random()<.35?'c':'r',life:0,max:150+Math.random()*90,drag:.985});
  }
  let f=0;
  (function tick(){
   f++;ctx.clearRect(0,0,W,H);let alive=0;
   for(const p of P){
    p.life++;if(p.life>p.max)continue;alive++;
    p.vx*=p.drag;p.vy+=p.g;p.x+=p.vx;p.y+=p.vy;p.r+=p.vr;
    ctx.globalAlpha=Math.max(0,1-p.life/p.max);ctx.fillStyle=p.col;
    ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.r);
    if(p.shape==='c'){ctx.beginPath();ctx.arc(0,0,p.s/2,0,6.28);ctx.fill();}
    else ctx.fillRect(-p.s/2,-p.s/4,p.s,p.s/2);
    ctx.restore();
   }
   if(alive&&f<420)requestAnimationFrame(tick);else c.remove();
  })();
 }
 function watch(sel,test){
  const el=document.querySelector(sel);if(!el)return;
  const check=()=>{try{if(test(el))burst();}catch(_){}};
  new MutationObserver(check).observe(el,{childList:true,characterData:true,subtree:true,attributes:true,attributeFilter:['class']});
  check();
 }
 function init(){
  watch('#paymentHeading',e=>/^payment confirmed/i.test(e.textContent.trim()));
  watch('#supportResultTitle',e=>/^thank you for supporting/i.test(e.textContent.trim()));
  watch('#artistDashboardStatus',e=>e.classList.contains('is-success')&&/payment verified/i.test(e.textContent));
  window.DeeCelebrate={burst:()=>{done=false;burst();}};
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
