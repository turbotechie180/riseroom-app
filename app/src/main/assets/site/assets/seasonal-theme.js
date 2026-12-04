/* DEE RECORDS Build 17 — bright seasonal themes over the permanent DEE RECORDS bright identity */
(()=> {
  if (window.__deeSeasonalRuntimeLoaded) return;
  window.__deeSeasonalRuntimeLoaded = true;
  const reduced = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const isAdminPage = /(^|\/)admin(?:[-/]|\.html|$)/i.test(location.pathname);
  if (!window.DEE_SUPABASE_URL || !window.DEE_SUPABASE_ANON_KEY || !window.supabase) return;
  const db = window.supabase.createClient(window.DEE_SUPABASE_URL, window.DEE_SUPABASE_ANON_KEY);
  const root=document.documentElement;
  const palettes = {
    signature:{bg:'#f5f7f2',panel:'#ffffff',panel2:'#edf2eb',accent:'#98701e',accent2:'#b58a35',green:'#286b43',text:'#17251b',muted:'#56665a',line:'rgba(39,83,51,.20)',glow:'rgba(48,120,72,.09)'},
    christmas:{bg:'#f0f7f1',panel:'#ffffff',panel2:'#e5f0e7',accent:'#9b303c',accent2:'#d7a1a6',green:'#176b43',text:'#17251b',muted:'#56665a',line:'rgba(23,107,67,.20)',glow:'rgba(23,107,67,.10)'},
    newyear:{bg:'#f3f6fb',panel:'#ffffff',panel2:'#e9eef8',accent:'#98701e',accent2:'#d9bd73',green:'#286b68',text:'#17251b',muted:'#59677a',line:'rgba(77,105,174,.18)',glow:'rgba(77,105,174,.08)'},
    easter:{bg:'#f7f3fa',panel:'#ffffff',panel2:'#f0eaf6',accent:'#79529b',accent2:'#c6a6df',green:'#52836a',text:'#24202b',muted:'#665d70',line:'rgba(121,82,155,.18)',glow:'rgba(123,175,139,.08)'},
    valentines:{bg:'#fbf3f5',panel:'#ffffff',panel2:'#f7e8ed',accent:'#a74461',accent2:'#e5a0b0',green:'#9a4961',text:'#2b1820',muted:'#765c65',line:'rgba(167,68,97,.18)',glow:'rgba(154,73,97,.08)'},
    independence:{bg:'#f3f8f4',panel:'#ffffff',panel2:'#e8f2ea',accent:'#286b43',accent2:'#ffffff',green:'#13834d',text:'#17251b',muted:'#56665a',line:'rgba(19,131,77,.20)',glow:'rgba(19,131,77,.08)'},
    blackfriday:{bg:'#0b0b0c',panel:'#151517',panel2:'#1d1d21',accent:'#ff3b3b',accent2:'#ff7a7a',green:'#1f9d55',text:'#f8f5ee',muted:'#a8a4a0',line:'rgba(255,59,59,.25)',glow:'rgba(255,59,59,.12)'},
    eid:{bg:'#f4faf6',panel:'#ffffff',panel2:'#e6f3eb',accent:'#b8860b',accent2:'#e8c76a',green:'#1f6f4a',text:'#14271b',muted:'#56685c',line:'rgba(31,111,74,.2)',glow:'rgba(31,111,74,.1)'},
    detty:{bg:'#0a0608',panel:'#16090d',panel2:'#220f15',accent:'#e8b84a',accent2:'#ff5a6e',green:'#2fbf71',text:'#fff3e6',muted:'#c2a9ad',line:'rgba(232,184,74,.25)',glow:'rgba(255,90,110,.12)'},
    halloween:{bg:'#0c0714',panel:'#161024',panel2:'#1d1530',accent:'#ff8a1f',accent2:'#ffb766',green:'#7b3fe4',text:'#fff1e0',muted:'#b9a9c9',line:'rgba(255,138,31,.25)',glow:'rgba(255,138,31,.14)'},
    custom:{bg:'#f5f7f2',panel:'#ffffff',panel2:'#edf2eb',accent:'#98701e',accent2:'#b58a35',green:'#286b43',text:'#17251b',muted:'#56665a',line:'rgba(39,83,51,.20)',glow:'rgba(48,120,72,.09)'}
  };
  let animationFrame=0,resizeHandler=null,lastSignature='',active='signature',visibilityHandler=null;
  const safe=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const set=(k,v)=>root.style.setProperty(k,v,'important');
  const isActive=row=>{if(!row?.enabled)return false;const now=Date.now(),start=row.starts_at?Date.parse(row.starts_at):0,end=row.ends_at?Date.parse(row.ends_at):Infinity;return(!start||now>=start)&&(!end||now<end);};
  const keys=['--bg','--panel','--panel2','--gold','--gold2','--green','--cream','--text','--fg','--muted','--line','--surface','--dee-season-glow'];
  function cleanup(){
    if(animationFrame)cancelAnimationFrame(animationFrame);animationFrame=0;
    if(resizeHandler)window.removeEventListener('resize',resizeHandler);resizeHandler=null;if(visibilityHandler)document.removeEventListener('visibilitychange',visibilityHandler);visibilityHandler=null;
    document.getElementById('dee-seasonal-layer')?.remove();document.getElementById('dee-seasonal-greeting')?.remove();
    root.removeAttribute('data-dee-season');root.setAttribute('data-theme','light');root.setAttribute('data-mode','light');root.style.colorScheme='light';active='signature';
  }
  function effects(theme,p){
    if(reduced||theme==='signature')return;
    const canvas=document.createElement('canvas');canvas.id='dee-seasonal-layer';canvas.setAttribute('aria-hidden','true');
    canvas.style.cssText='position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:4;opacity:.5';
    document.body.appendChild(canvas);const ctx=canvas.getContext('2d',{alpha:true});if(!ctx){canvas.remove();return;}
    let w=0,h=0,dpr=1,particles=[],lastDraw=0,rockets=[],sparks=[],nextLaunch=0,confetti=[],twinkles=[];const mobile=matchMedia('(max-width: 768px)').matches||('deviceMemory'in navigator&&navigator.deviceMemory<=4);
    const rand=(a,b)=>a+Math.random()*(b-a);
    const resize=()=>{dpr=Math.min(devicePixelRatio||1,1.5);w=innerWidth;h=innerHeight;canvas.width=Math.max(1,w*dpr);canvas.height=Math.max(1,h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);
      const count=mobile?4:7;
      particles=Array.from({length:count},()=>({k:Math.floor(Math.random()*3),x:Math.random()*w,y:Math.random()*h,r:.7+Math.random()*2,s:.25+Math.random()*.7,t:Math.random(),a:Math.random()*6.28,phase:Math.random()*6.28}));
    };
    const launch=()=>{
      const x=rand(w*.12,w*.88),targetY=rand(h*.12,h*.48),startY=h+rand(8,45);
      const colors=theme==='independence'?['#13b86a','#ffffff','#0f9d5c','#f6d77a','#e8fff2']:['#f6d77a','#fff4d1','#e9a84b','#a8d9ff','#f3a7c8','#c5a5ff'];
      rockets.push({x,y:startY,tx:x,ty:targetY,vx:rand(-.8,.8),vy:rand(-8.8,-6.5),color:colors[Math.floor(Math.random()*colors.length)],trail:[]});
    };
    resize();resizeHandler=resize;addEventListener('resize',resize,{passive:true});
    const draw=(now=0)=>{
      if(!canvas.isConnected)return;
      if(document.hidden)return;
      const frameGap=mobile?170:120;if(now-lastDraw<frameGap){animationFrame=requestAnimationFrame(draw);return;}lastDraw=now;
      ctx.clearRect(0,0,w,h);
      // animated decorations: blinking string lights, wavy flag ribbon, cobwebs
      if(theme==='christmas'||theme==='halloween'){
        const cols=theme==='christmas'?['#ff4d5e','#ffd36a','#4ad48a','#6ec1ff']:['#ff8a1f','#9b5cff','#ffb766','#7bff9b'],n=Math.ceil(w/46);
        ctx.strokeStyle='rgba(255,255,255,.18)';ctx.lineWidth=1.2;ctx.beginPath();
        for(let i=0;i<=n;i++){const x=i*46,y=10+Math.sin(i*1.1)*7;i?ctx.lineTo(x,y):ctx.moveTo(x,y);}ctx.stroke();
        for(let i=0;i<=n;i++){const x=i*46,y=10+Math.sin(i*1.1)*7,on=.45+.55*Math.abs(Math.sin(now*.0016+i*.9));const c=cols[i%cols.length];
          ctx.globalAlpha=on;ctx.fillStyle=c;ctx.shadowBlur=14;ctx.shadowColor=c;ctx.beginPath();ctx.ellipse(x,y+8,4,6,0,0,Math.PI*2);ctx.fill();}
        ctx.shadowBlur=0;ctx.globalAlpha=1;
      }
      if(theme==='independence'){
        for(let k=0;k<3;k++){ctx.globalAlpha=.95;ctx.fillStyle=k===1?'#ffffff':'#0b8a4e';ctx.beginPath();ctx.moveTo(0,k*6);
          for(let x=0;x<=w;x+=10)ctx.lineTo(x,k*6+4*Math.sin(x*.02+now*.004));
          for(let x=w;x>=0;x-=10)ctx.lineTo(x,k*6+6+4*Math.sin(x*.02+now*.004));ctx.closePath();ctx.fill();}
        ctx.globalAlpha=1;
      }
      if(theme==='halloween'){
        ctx.globalAlpha=.5;ctx.strokeStyle='#d9cfe8';ctx.lineWidth=1;
        for(const sx of [0,w]){const d=sx?-1:1;for(let i=1;i<=5;i++){ctx.beginPath();ctx.arc(sx,0,i*22,d>0?0:Math.PI/2,d>0?Math.PI/2:Math.PI);ctx.stroke();}
          for(let a=0;a<=4;a++){const ang=(Math.PI/2)*a/4;ctx.beginPath();ctx.moveTo(sx,0);ctx.lineTo(sx+d*Math.cos(ang)*110,Math.sin(ang)*110);ctx.stroke();}}
        ctx.globalAlpha=1;
      }
      if(theme==='newyear'||theme==='independence'){
        if(false&&now>nextLaunch&&rockets.length<(mobile?1:2)){launch();nextLaunch=now+rand(mobile?1500:900,mobile?2300:1500);}
        rockets=rockets.filter(r=>{
          r.trail.push({x:r.x,y:r.y});if(r.trail.length>7)r.trail.shift();
          ctx.beginPath();r.trail.forEach((pt,i)=>{if(i===0)ctx.moveTo(pt.x,pt.y);else ctx.lineTo(pt.x,pt.y);});
          ctx.strokeStyle=r.color;ctx.globalAlpha=.55;ctx.lineWidth=2;ctx.stroke();
          r.x+=r.vx;r.y+=r.vy;r.vy+=.12;
          ctx.globalAlpha=.95;ctx.fillStyle='#fff8df';ctx.beginPath();ctx.arc(r.x,r.y,2.2,0,Math.PI*2);ctx.fill();
          if(r.y<=r.ty||r.vy>=-1){
            const total=Math.floor(rand(mobile?22:42,mobile?34:66));
            for(let i=0;i<total;i++){const a=Math.PI*2*i/total+rand(-.04,.04),speed=rand(1.1,4.1);
              if(sparks.length<(mobile?90:180))sparks.push({x:r.x,y:r.y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,life:rand(38,62),max:62,size:rand(1,2.6),color:r.color,twinkle:Math.random()});
            }
            return false;
          }return true;
        });
        sparks=sparks.filter(s=>{
          s.x+=s.vx;s.y+=s.vy;s.vy+=.045;s.vx*=.992;s.life--;
          const alpha=Math.max(0,s.life/s.max);
          ctx.globalAlpha=alpha;ctx.fillStyle=s.color;ctx.shadowBlur=7;ctx.shadowColor=s.color;
          ctx.beginPath();ctx.arc(s.x,s.y,s.size*(.6+alpha*.5),0,Math.PI*2);ctx.fill();
          if(s.twinkle>.7&&s.life%7===0){ctx.globalAlpha=alpha*.7;ctx.fillRect(s.x-3,s.y,6,1);ctx.fillRect(s.x,s.y-3,1,6);}
          return s.life>0;
        });ctx.shadowBlur=0;
        for(const q of particles){const flag=theme==='independence'&&q.k===0;q.y+=q.s*(flag?.55:.8);q.x+=Math.sin(q.y*.02+q.phase)*(flag?.9:.6);if(q.y>h+20){q.y=-20;q.x=Math.random()*w;}
          if(theme==='independence'&&q.k===0){const fw=22,fh=14,wv=Math.sin(now*.006+q.phase);ctx.save();ctx.translate(q.x,q.y);ctx.rotate(Math.sin(now*.002+q.phase)*.25);ctx.globalAlpha=.92;for(let i=0;i<3;i++){ctx.fillStyle=i===1?'#ffffff':'#0b8a4e';ctx.beginPath();const x0=i*fw/3,x1=(i+1)*fw/3;ctx.moveTo(x0,Math.sin(x0*.45+now*.006+q.phase)*2);ctx.lineTo(x1,Math.sin(x1*.45+now*.006+q.phase)*2);ctx.lineTo(x1,fh+Math.sin(x1*.45+now*.006+q.phase)*2);ctx.lineTo(x0,fh+Math.sin(x0*.45+now*.006+q.phase)*2);ctx.closePath();ctx.fill();}ctx.strokeStyle='rgba(255,255,255,.7)';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(0,-2);ctx.lineTo(0,fh+8);ctx.stroke();ctx.restore();}else{ctx.save();ctx.translate(q.x,q.y);ctx.rotate(now*.003+q.phase);ctx.globalAlpha=.7;ctx.fillStyle=(theme==='independence'?['#0b8a4e','#ffffff','#13b86a','#f6d77a']:['#f6d77a','#a8d9ff','#f3a7c8','#fff4d1'])[q.k%4];ctx.fillRect(-2,-4,4,8);ctx.restore();}}
      }else{
        for(const q of particles){
          if(theme==='christmas'){
            q.y+=q.s*1.05;q.x+=Math.sin(q.y*.009+q.a)*.34;if(q.y>h+24){q.y=-24;q.x=Math.random()*w;}
            ctx.save();ctx.translate(q.x,q.y);ctx.rotate(Math.sin(q.a+q.y*.004)*.35);ctx.globalAlpha=.42+Math.min(.42,q.r*.12);ctx.fillStyle=q.r>1.8?'#fffdf6':'#dcebe5';ctx.font=(7+q.r*5)+'px serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('❄',0,0);ctx.restore();
          }else if(theme==='halloween'){
            ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';
            if(q.k===0){q.x+=q.s*2.4;q.y+=Math.sin(now*.004+q.phase)*1.2;if(q.x>w+30){q.x=-30;q.y=Math.random()*h*.7;}
              ctx.translate(q.x,q.y);ctx.scale(1,.75+.25*Math.sin(now*.02+q.phase));ctx.globalAlpha=.75;ctx.font=(16+q.r*5)+'px serif';ctx.fillText('🦇',0,0);}
            else if(q.k===1){q.y-=q.s*.3;q.x+=Math.sin(now*.0012+q.phase)*.6;if(q.y<-30){q.y=h+30;q.x=Math.random()*w;}
              ctx.translate(q.x,q.y);ctx.rotate(Math.sin(now*.0015+q.phase)*.25);ctx.globalAlpha=.7;ctx.shadowBlur=18;ctx.shadowColor='#ff8a1f';ctx.font=(18+q.r*6)+'px serif';ctx.fillText('🎃',0,0);}
            else{q.y-=q.s*.45;q.x+=Math.sin(now*.001+q.phase)*.8;if(q.y<-30){q.y=h+30;q.x=Math.random()*w;}
              ctx.translate(q.x,q.y);ctx.globalAlpha=.35+.35*Math.abs(Math.sin(now*.0012+q.phase));ctx.shadowBlur=16;ctx.shadowColor='#ffffff';ctx.font=(18+q.r*6)+'px serif';ctx.fillText('👻',0,0);}
            ctx.restore();
          }else if(theme==='valentines'){
            q.y-=q.s*.42;q.x+=Math.sin(q.y*.018+q.a)*.3;if(q.y<-12){q.y=h+12;q.x=Math.random()*w;}
            ctx.globalAlpha=.3+(.2*Math.sin(now*.002+q.phase));ctx.fillStyle=q.a>3?'#ffd4df':'#e5a0b0';ctx.font=(9+q.r*4)*(1+.18*Math.sin(now*.005+q.phase))+'px serif';ctx.fillText('♥',q.x,q.y);
          }else if(theme==='easter'){
            q.y+=q.s*.32;q.x+=Math.sin(now*.0005+q.phase)*.35;if(q.y>h+15){q.y=-15;q.x=Math.random()*w;}
            ctx.save();ctx.translate(q.x,q.y);ctx.rotate(Math.sin(now*.001+q.phase)*.5);ctx.globalAlpha=.48;ctx.fillStyle=q.a>3?'#d7b8ef':'#a8d8a0';ctx.beginPath();ctx.ellipse(0,0,3+q.r,6+q.r*1.4,0,0,Math.PI*2);ctx.fill();ctx.globalAlpha=.7;ctx.fillStyle='#fff';ctx.fillRect(-3-q.r,-1,6+q.r*2,1.6);ctx.restore();
          }else if(theme==='independence'){
            q.y+=q.s*.9;q.x+=Math.sin(q.y*.015+q.phase)*.5;if(q.y>h+12){q.y=-12;q.x=Math.random()*w;}
            ctx.save();ctx.translate(q.x,q.y);ctx.rotate(q.y*.025+q.phase);ctx.globalAlpha=.55;ctx.fillStyle=q.a>3?'#f4f2e8':'#13834d';ctx.fillRect(-2,-5,4,10);ctx.restore();
          }else if(theme==='blackfriday'){
            q.y+=q.s*1.1;q.x+=Math.sin(q.y*.012+q.a)*.4;if(q.y>h+20){q.y=-20;q.x=Math.random()*w;}
            ctx.save();ctx.translate(q.x,q.y);ctx.rotate(Math.sin(now*.002+q.phase)*.5);ctx.globalAlpha=.55;ctx.font=(14+q.r*4)+'px serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(q.k===0?'🏷️':'%',0,0);ctx.restore();
          }else if(theme==='eid'){
            q.y-=q.s*.35;q.x+=Math.sin(now*.0009+q.phase)*.5;if(q.y<-30){q.y=h+30;q.x=Math.random()*w;}
            ctx.save();ctx.translate(q.x,q.y);ctx.globalAlpha=.4+.3*Math.abs(Math.sin(now*.0015+q.phase));ctx.shadowBlur=12;ctx.shadowColor='#e8c76a';ctx.fillStyle='#e8c76a';ctx.font=(10+q.r*5)+'px serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(q.k===0?'🌙':'✦',0,0);ctx.restore();
          }else if(theme==='detty'){
            q.y+=q.s*.9;q.x+=Math.sin(q.y*.015+q.phase)*.6;if(q.y>h+12){q.y=-12;q.x=Math.random()*w;}
            ctx.save();ctx.translate(q.x,q.y);ctx.rotate(q.y*.03+q.phase);ctx.globalAlpha=.6;ctx.fillStyle=q.k===0?'#e8b84a':(q.k===1?'#ff5a6e':'#2fbf71');ctx.fillRect(-2,-4,4,8);ctx.restore();
          }else{
            q.y+=q.s*.35;q.x+=Math.sin(q.y*.01+q.a)*.2;if(q.y>h+5){q.y=-5;q.x=Math.random()*w;}
            ctx.globalAlpha=.28;ctx.fillStyle=p.accent;ctx.beginPath();ctx.arc(q.x,q.y,q.r,0,Math.PI*2);ctx.fill();
          }
        }
      }
      /* extra motion for Christmas and New Year: shimmer sweep, twinkling stars, and (New Year) falling gold confetti */
      if(theme==='christmas'||theme==='newyear'||theme==='detty'){
        const t=now*.001,ph=(t%8)/8;
        if(ph<.22){const x=(-.4+ph/.22*1.8)*w;const g=ctx.createLinearGradient(x-220,0,x+220,h);g.addColorStop(0,'rgba(255,255,255,0)');g.addColorStop(.5,theme==='newyear'?'rgba(255,215,120,.06)':'rgba(255,255,255,.05)');g.addColorStop(1,'rgba(255,255,255,0)');ctx.fillStyle=g;ctx.fillRect(0,0,w,h);}
        const maxTw=mobile?10:20;
        if(twinkles.length<maxTw&&Math.random()<.004)twinkles.push({x:rand(20,w-20),y:rand(20,h*.75),life:0,max:rand(60,110),size:rand(5,11),c:theme==='newyear'?'#ffd98a':(Math.random()<.5?'#ffffff':'#ff7d8c')});
        twinkles=twinkles.filter(tw=>{tw.life++;const k=Math.sin(Math.PI*tw.life/tw.max);if(k<=0)return false;
          ctx.save();ctx.globalAlpha=k*.5;ctx.fillStyle=tw.c;ctx.shadowBlur=14;ctx.shadowColor=tw.c;ctx.font=(tw.size*2)+'px serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('✦',tw.x,tw.y);ctx.restore();return true;});
      }
      if(theme==='newyear'){
        if(confetti.length<(mobile?6:12)&&Math.random()<.01)confetti.push({x:rand(0,w),y:-12,vx:rand(-.4,.4),vy:rand(.9,2.1),rot:rand(0,6.28),vr:rand(-.08,.08),w:rand(5,9),h:rand(9,14),c:['#ffd36a','#f6e6b4','#e9a84b','#fff4d1','#c5a5ff'][Math.floor(Math.random()*5)]});
        confetti=confetti.filter(c=>{c.x+=c.vx+Math.sin(c.y*.02)*.5;c.y+=c.vy;c.rot+=c.vr;if(c.y>h+20)return false;
          ctx.save();ctx.globalAlpha=.5;ctx.translate(c.x,c.y);ctx.rotate(c.rot);ctx.scale(1,Math.cos(c.rot*1.7));ctx.fillStyle=c.c;ctx.fillRect(-c.w/2,-c.h/2,c.w,c.h);ctx.restore();return true;});
      }
      ctx.globalAlpha=1;if(!document.hidden)animationFrame=requestAnimationFrame(draw);
    };
    if(!document.hidden)animationFrame=requestAnimationFrame(draw);
    visibilityHandler=()=>{if(document.hidden){if(animationFrame)cancelAnimationFrame(animationFrame);animationFrame=0;}else if(!animationFrame)animationFrame=requestAnimationFrame(draw);};document.addEventListener('visibilitychange',visibilityHandler,{passive:true});
  }
  // Each celebration adds a small decoration to the logo (no colour change). It is removed when the season ends.
  const LOGO_TARGETS='img[alt^="DEE RECORDS"],img.brand-mark,img[alt*="crowned D logo" i],header img[alt*="DEE RECORDS" i],.brand img,.site-header img,[data-dee-brand-logo],#logoManagerPreview,#brandLogoPreview';
  const SEASON_LOGO={
    christmas:{hat:true},
    newyear:{emoji:'\ud83c\udf86'},
    easter:{emoji:'\ud83d\udc23'},
    valentines:{emoji:'\u2764\ufe0f'},
    halloween:{emoji:'\ud83c\udf83'},
    independence:{emoji:'\ud83c\uddf3\ud83c\uddec'},
    blackfriday:{emoji:'\ud83d\udecd\ufe0f'},
    eid:{emoji:'\ud83c\udf19'},
    detty:{emoji:'\ud83c\udf89'}
  };
  const SANTA_HAT='<svg viewBox="0 0 100 60" width="100%" height="100%" aria-hidden="true"><path d="M10 52 Q50 -10 92 50 Z" fill="#c62835"/><rect x="6" y="46" width="88" height="14" rx="7" fill="#ffffff"/><circle cx="92" cy="48" r="8" fill="#ffffff"/></svg>';
  function clearSeasonLogo(){
    document.querySelectorAll('.dee-season-wrap').forEach(w=>{const img=w.querySelector('img');if(img)w.replaceWith(img);else w.remove();});
  }
  // The decoration is drawn into the logo image itself, so no page layout or CSS can crop it.
  function applySeasonLogo(themeKey){
    const deco=themeKey&&SEASON_LOGO[themeKey];
    document.querySelectorAll(LOGO_TARGETS).forEach(img=>{
      if(img.tagName!=='IMG')return;
      const isOut=img.src.indexOf('data:')===0&&img.dataset.decoBase;
      const base=isOut?img.dataset.decoBase:img.src;
      if(!deco){if(isOut){img.src=base;delete img.dataset.decoBase;delete img.dataset.decoKey;}return;}
      if(isOut&&img.dataset.decoKey===themeKey)return;
      composeDecoLogo(img,base,deco,themeKey);
    });
  }
  function composeDecoLogo(img,base,deco,key){
    const src=new Image();
    src.crossOrigin='anonymous';
    src.onload=()=>{
      try{
        const w=src.naturalWidth,h=src.naturalHeight;if(!w||!h)return;
        const pad=Math.round(h*0.22);
        const c=document.createElement('canvas');c.width=w;c.height=h+pad;
        const x=c.getContext('2d');x.drawImage(src,0,pad,w,h);
        const finish=()=>{try{img.dataset.decoBase=base;img.dataset.decoKey=key;img.src=c.toDataURL('image/png');}catch(e){}};
        if(deco.emoji){
          x.font=Math.round(w*0.3)+'px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
          x.textAlign='center';x.textBaseline='bottom';
          x.fillText(deco.emoji,w/2,pad+Math.round(h*0.04));
          finish();return;
        }
        if(deco.hat){
          const hh=Math.round(w*0.3);
          const hs=new Image();
          hs.onload=()=>{x.drawImage(hs,w*0.25,pad-hh*0.6,w*0.5,hh);finish();};
          hs.onerror=finish;
          hs.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(SANTA_HAT.replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" ').replace('width="100%" height="100%"','width="200" height="120"'));
          return;
        }
        finish();
      }catch(e){}
    };
    src.onerror=()=>{};
    src.src=base;
  }
  // Logo decorations are chosen in Brand Studio (Logo colour finish). They do not change with the season.
  let currentDeco=null,logoTimer=null;
  window.DEESetLogoDecoration=function(key){currentDeco=key&&SEASON_LOGO[key]?key:null;applySeasonLogo(currentDeco);};
  // Logos that render after this script runs (portal headers built by JS) get the decoration too.
  const logoMissing=()=>!!currentDeco&&[...document.querySelectorAll(LOGO_TARGETS)].some(img=>img.tagName==='IMG'&&!(img.src.indexOf('data:')===0&&img.dataset.decoKey===currentDeco));
  new MutationObserver(()=>{if(logoTimer)return;logoTimer=setTimeout(()=>{logoTimer=null;if(logoMissing())applySeasonLogo(currentDeco);},150);}).observe(document.documentElement,{childList:true,subtree:true});
  if(window.DEE_PENDING_LOGO_DECO!==undefined)window.DEESetLogoDecoration(window.DEE_PENDING_LOGO_DECO);
  function apply(row){
    cleanup();const on=isActive(row);if(!on)return;
    const theme=palettes[row.theme_key]?row.theme_key:'custom',p=palettes[theme];active=theme;root.dataset.deeSeason=theme;
    root.setAttribute('data-theme','light');root.setAttribute('data-mode','light');root.style.colorScheme='light';
    // Preserve the saved Brand Studio palette. Seasonal themes add atmosphere and motion only.
    set('--dee-season-glow',p.glow);
    effects(theme,p);
    if(!isAdminPage&&(row.headline||row.message)){const key='dee-season-msg-'+theme+'-'+(row.updated_at||row.headline||'');let gone=false;try{gone=sessionStorage.getItem(key)==='1';}catch(_){}
      if(!gone){const el=document.createElement('aside');el.id='dee-seasonal-greeting';el.setAttribute('role','status');el.dataset.season=theme;
        el.innerHTML='<button type="button" class="dsg-x" aria-label="Close message">×</button>'+(row.headline?'<strong>'+safe(row.headline)+'</strong>':'')+(row.message?'<div>'+safe(row.message)+'</div>':'');
        document.body.appendChild(el);setTimeout(()=>{if(el.isConnected){el.classList.add('out');setTimeout(()=>el.remove(),380);}},16000);
        el.querySelector('.dsg-x').addEventListener('click',()=>{el.classList.add('out');try{sessionStorage.setItem(key,'1');}catch(_){}setTimeout(()=>el.remove(),380);});
      }
    }
  }
  async function currentRow(){const nowIso=new Date().toISOString();
    try{const s=await db.from('dee_seasonal_schedule').select('id,theme_key,starts_at,ends_at,headline,message').eq('enabled',true).lte('starts_at',nowIso).gt('ends_at',nowIso).order('starts_at',{ascending:false}).limit(1);
      if(!s.error&&s.data&&s.data[0]){const x=s.data[0];return {theme_key:x.theme_key,enabled:true,starts_at:x.starts_at,ends_at:x.ends_at,headline:x.headline,message:x.message,updated_at:'sch-'+x.id};}}catch(_){}
    const {data,error}=await db.from('dee_seasonal_theme').select('theme_key,enabled,starts_at,ends_at,headline,message,updated_at').eq('id',true).maybeSingle();if(error)return undefined;return data;}
  async function load(){try{const data=await currentRow();if(data===undefined)return;
    const sig=JSON.stringify(data||null),effective=isActive(data)?(data.theme_key||'signature'):'signature',stamp=sig+'|'+effective;if(stamp!==lastSignature){lastSignature=stamp;apply(data);}
  }catch(e){}}
  function start(){load();window.setInterval(load,120000);}
  // Read the saved logo finish directly, so the decoration shows on every page (including the artist portal), not only where the theme script runs.
  async function syncLogoDeco(){try{const u=window.DEE_SUPABASE_URL,k=window.DEE_SUPABASE_ANON_KEY;if(!u||!k)return;
    const r=await fetch(u.replace(/\/$/,'')+'/rest/v1/site_settings?id=eq.true&select=theme_config',{headers:{apikey:k,Authorization:'Bearer '+k,Accept:'application/json'},cache:'no-store'});
    if(!r.ok)return;const rows=await r.json();const tint=rows&&rows[0]&&rows[0].theme_config&&rows[0].theme_config.logoTint;
    const key=typeof tint==='string'&&tint.indexOf('deco-')===0?tint.slice(5):null;
    window.DEESetLogoDecoration(key&&SEASON_LOGO[key]?key:null);}catch(e){}}
  if(!isAdminPage)syncLogoDeco();
  window.DEESeasonal={preview(theme){const p=palettes[theme]||palettes.signature;const mock={enabled:true,theme_key:theme,headline:'Seasonal design preview',message:'This is how the selected DEE RECORDS celebration will look.'};apply(mock);return p;},restore(){cleanup();},palettes};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();