/* DEE RECORDS interactive starfield — responsive, low-cost and motion-sensitive. */
(()=>{'use strict';
 if(window.__deeStarfieldLoaded||document.getElementById('dee-stars'))return;window.__deeStarfieldLoaded=true;
 const canvas=document.createElement('canvas');canvas.id='dee-stars';canvas.setAttribute('aria-hidden','true');Object.assign(canvas.style,{position:'fixed',inset:'0',width:'100%',height:'100%',zIndex:'0',pointerEvents:'none',opacity:'.62',mixBlendMode:'screen'});(document.body||document.documentElement).prepend(canvas);
 const ctx=canvas.getContext('2d',{alpha:true});if(!ctx)return;
 const reduce=!!(matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);let w=0,h=0,dpr=1,stars=[],raf=0,last=0,visible=!document.hidden,pointer={x:.5,y:.5,active:false},touchTimer=0;
 const mobile=()=>matchMedia('(max-width: 760px)').matches;
 function resize(){dpr=Math.min(devicePixelRatio||1,mobile()?1:1.35);w=innerWidth;h=innerHeight;canvas.width=Math.max(1,Math.round(w*dpr));canvas.height=Math.max(1,Math.round(h*dpr));ctx.setTransform(dpr,0,0,dpr,0,0);const n=mobile()?42:Math.min(105,Math.max(54,Math.floor(w*h/12500)));stars=Array.from({length:n},()=>({x:Math.random()*w,y:Math.random()*h,r:.45+Math.random()*1.25,phase:Math.random()*6.28,speed:.00035+Math.random()*.00055,green:Math.random()>.72,drift:(Math.random()-.5)*.12}));draw(performance.now(),true);}
 function draw(t,force){if(!visible||document.hidden)return;if(!force&&t-last<(mobile()?110:48)){raf=requestAnimationFrame(x=>draw(x));return;}last=t;ctx.clearRect(0,0,w,h);for(const s of stars){const twinkle=reduce?.62:(.30+.55*(.5+.5*Math.sin(t*s.speed+s.phase)));const px=pointer.active?(pointer.x-.5)*((s.x/w)-.5)*24:0,py=pointer.active?(pointer.y-.5)*((s.y/h)-.5)*24:0;const x=s.x+px+Math.sin(t*.00012+s.phase)*s.drift*18,y=s.y+py+Math.cos(t*.0001+s.phase)*s.drift*12;ctx.beginPath();ctx.arc(x,y,s.r,0,Math.PI*2);ctx.fillStyle=s.green?`rgba(74,190,119,${twinkle})`:`rgba(245,211,128,${twinkle})`;ctx.shadowBlur= s.r>1?8:3;ctx.shadowColor=s.green?'rgba(74,190,119,.6)':'rgba(245,211,128,.7)';ctx.fill();}ctx.shadowBlur=0;if(!reduce)raf=requestAnimationFrame(x=>draw(x));}
 function interact(x,y){pointer={x:Math.max(0,Math.min(1,x/Math.max(1,w))),y:Math.max(0,Math.min(1,y/Math.max(1,h))),active:true};if(raf)cancelAnimationFrame(raf);raf=requestAnimationFrame(x=>draw(x,true));clearTimeout(touchTimer);touchTimer=setTimeout(()=>{pointer.active=false;},1800);}
 window.addEventListener('pointermove',e=>interact(e.clientX,e.clientY),{passive:true});window.addEventListener('touchstart',e=>{const t=e.touches&&e.touches[0];if(t)interact(t.clientX,t.clientY);},{passive:true});window.addEventListener('pointerleave',()=>{pointer.active=false;},{passive:true});document.addEventListener('visibilitychange',()=>{visible=!document.hidden;if(!visible){cancelAnimationFrame(raf);raf=0;}else draw(performance.now(),true);},{passive:true});window.addEventListener('resize',()=>{cancelAnimationFrame(raf);resize();},{passive:true});resize();if(!reduce)raf=requestAnimationFrame(x=>draw(x,true));
})();

/* 17.117 — depth layer: slow gold stars + a rare shooting star (desktop). Skipped when motion is reduced. */
(()=>{'use strict';
 if(window.__deeStarDepth)return;window.__deeStarDepth=true;
 const reduce=!!(matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);if(reduce)return;
 const mobile=()=>matchMedia('(max-width: 760px)').matches;
 const c=document.createElement('canvas');c.id='dee-stars-depth';c.setAttribute('aria-hidden','true');
 Object.assign(c.style,{position:'fixed',inset:'0',width:'100%',height:'100%',zIndex:'0',pointerEvents:'none',opacity:'.75',
  webkitMaskImage:'linear-gradient(180deg,#000 0%,#000 35%,transparent 85%)',maskImage:'linear-gradient(180deg,#000 0%,#000 35%,transparent 85%)'});
 const ctx=c.getContext('2d');if(!ctx)return;document.body.appendChild(c);
 let w=0,h=0,stars=[],shoot=null,nextShoot=performance.now()+9000,last=0,raf=0;
 const rnd=(a,b)=>a+Math.random()*(b-a);
 const size=()=>{const d=Math.min(devicePixelRatio||1,mobile()?1:1.25);w=innerWidth;h=innerHeight;c.width=w*d;c.height=h*d;ctx.setTransform(d,0,0,d,0,0);
  const n=mobile()?10:26;stars=Array.from({length:n},()=>({x:Math.random()*w,y:Math.random()*h,r:rnd(.9,2.1),sp:rnd(.01,.035),ph:Math.random()*6.28,tw:rnd(.0008,.002)}));};
 size();addEventListener('resize',size,{passive:true});
 const draw=t=>{raf=requestAnimationFrame(draw);if(document.hidden||t-last<(mobile()?90:42))return;last=t;ctx.clearRect(0,0,w,h);
  for(const s of stars){s.y+=s.sp;if(s.y>h+4){s.y=-4;s.x=Math.random()*w;}const a=.25+.6*(.5+.5*Math.sin(t*s.tw+s.ph));
   ctx.globalAlpha=a;ctx.fillStyle='#f0d991';ctx.shadowBlur=8;ctx.shadowColor='#d9b65d';ctx.beginPath();ctx.arc(s.x,s.y,s.r,0,6.283);ctx.fill();}
  ctx.shadowBlur=0;
  if(!mobile()){if(!shoot&&t>nextShoot){shoot={x:rnd(w*.3,w*.95),y:rnd(0,h*.3),vx:-rnd(9,13),vy:rnd(3.5,6),l:1};}
   if(shoot){const g=ctx.createLinearGradient(shoot.x,shoot.y,shoot.x-shoot.vx*7,shoot.y-shoot.vy*7);g.addColorStop(0,'rgba(255,244,209,'+shoot.l+')');g.addColorStop(1,'rgba(255,244,209,0)');ctx.globalAlpha=1;ctx.strokeStyle=g;ctx.lineWidth=1.6;ctx.beginPath();ctx.moveTo(shoot.x,shoot.y);ctx.lineTo(shoot.x-shoot.vx*7,shoot.y-shoot.vy*7);ctx.stroke();
    shoot.x+=shoot.vx;shoot.y+=shoot.vy;shoot.l-=.018;if(shoot.l<=0||shoot.x<-60||shoot.y>h+60){shoot=null;nextShoot=t+rnd(20000,32000);}}}
  ctx.globalAlpha=1;};
 raf=requestAnimationFrame(draw);
})();
