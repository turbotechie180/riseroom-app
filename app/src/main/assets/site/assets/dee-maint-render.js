/* Maintenance screens. Used by the public site overlay and the admin preview. */
(()=>{'use strict';
const STYLES={classic:'Classic (simple)',studio:'On-air studio',vinyl:'Spinning vinyl',flag:'Nigeria flag',neon:'Neon sign',countdown:'Countdown'};
const CSS=`
.dm{position:relative;min-height:100vh;min-height:100dvh;width:100%;display:flex;align-items:center;justify-content:center;padding:28px;box-sizing:border-box;overflow:hidden;color:#f2efe6;font-family:'DM Sans',Arial,sans-serif;text-align:center}
.dm *{box-sizing:border-box}
.dm-in{position:relative;z-index:2;max-width:520px;width:100%}
.dm h1{margin:0 0 14px;font-size:clamp(26px,6vw,40px);line-height:1.15;letter-spacing:-.02em}
.dm p{margin:0 0 10px;line-height:1.65;font-size:16px}
.dm .eta{opacity:.8;font-size:14px;margin-top:14px}
.dm-brand{font-size:11px;letter-spacing:.3em;text-transform:uppercase;opacity:.75;margin-bottom:22px}
.dm.classic{background:#0b0c0a}.dm.classic h1{color:#e5c15d}
.dm.studio{background:radial-gradient(ellipse at 50% 0%,#2a0d10,#0b0708 60%)}
.dm.studio .onair{display:inline-flex;align-items:center;gap:10px;padding:8px 18px;border:2px solid #ff3b3b;border-radius:10px;color:#ff5a5a;font-weight:800;letter-spacing:.25em;font-size:13px;margin-bottom:22px;box-shadow:0 0 22px rgba(255,59,59,.4),inset 0 0 14px rgba(255,59,59,.2)}
.dm.studio .onair i{width:10px;height:10px;border-radius:50%;background:#ff3b3b;box-shadow:0 0 12px #ff3b3b;animation:dmBlink 1.2s ease-in-out infinite}
.dm.studio h1{color:#fff}
.dm-eq{display:flex;gap:5px;align-items:flex-end;justify-content:center;height:54px;margin:22px 0 4px}
.dm-eq i{width:6px;height:100%;border-radius:3px;background:linear-gradient(180deg,#ff7a5a,#ffcf6a);transform-origin:bottom;animation:dmEq 1s ease-in-out infinite alternate}
.dm.vinyl{background:radial-gradient(circle at 25% 30%,#17261b,#070a08 70%)}
.dm-rec{width:min(210px,52vw);aspect-ratio:1;border-radius:50%;margin:0 auto 26px;background:repeating-radial-gradient(circle,#111 0 3px,#1b1b1b 3px 5px);box-shadow:0 18px 50px rgba(0,0,0,.6),0 0 0 2px #222;position:relative;animation:dmSpin 4.5s linear infinite}
.dm-rec::before{content:"";position:absolute;inset:34%;border-radius:50%;background:radial-gradient(circle,#0b0b0b 0 7%,#e5c15d 8% 100%);box-shadow:0 0 0 3px #b08a2b}
.dm-rec::after{content:"";position:absolute;inset:0;border-radius:50%;background:conic-gradient(from 0deg,transparent,rgba(255,255,255,.12) 12%,transparent 25%,transparent 50%,rgba(255,255,255,.1) 62%,transparent 75%)}
.dm.vinyl h1{color:#e5c15d}
.dm.flag{background:#0b8a4e}
.dm.flag::before,.dm.flag::after{content:"";position:absolute;top:0;bottom:0;width:33.4%;z-index:1}
.dm.flag::before{left:33.3%;background:#fbfbf6}
.dm.flag::after{display:none}
.dm.flag .dm-in{background:rgba(255,255,255,.96);color:#0b3d24;border-radius:22px;padding:30px 24px;box-shadow:0 22px 60px rgba(0,0,0,.35);border:3px solid #0b8a4e}
.dm.flag h1{color:#0b6a3b}
.dm.flag .dm-sheen{position:absolute;inset:0;z-index:3;pointer-events:none;background:linear-gradient(105deg,transparent 35%,rgba(255,255,255,.22) 50%,transparent 65%);background-size:260% 100%;animation:dmSheen 6s ease-in-out infinite}
.dm.neon{background:#07040f}
.dm.neon::before{content:"";position:absolute;left:-20%;right:-20%;bottom:0;height:46%;background:repeating-linear-gradient(90deg,rgba(255,60,200,.35) 0 1px,transparent 1px 60px),repeating-linear-gradient(0deg,rgba(60,200,255,.3) 0 1px,transparent 1px 38px);transform:perspective(300px) rotateX(62deg);transform-origin:bottom;mask-image:linear-gradient(to top,#000,transparent);-webkit-mask-image:linear-gradient(to top,#000,transparent)}
.dm.neon h1{color:#ffd1f5;text-shadow:0 0 8px #ff4fd8,0 0 22px #ff4fd8,0 0 44px #b300ff;animation:dmFlicker 4s infinite}
.dm.neon .dm-brand{color:#6ff3ff;text-shadow:0 0 10px #29d9ff;opacity:1}
.dm.neon p{color:#d6c8ff}
.dm.countdown{background:radial-gradient(ellipse at 50% 20%,#1a2a1f,#070a08 70%)}
.dm.countdown h1{color:#e5c15d}
.dm-cd{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:22px 0 4px}
.dm-cd div{border:1px solid rgba(229,193,93,.4);border-radius:14px;padding:14px 4px;background:rgba(229,193,93,.07)}
.dm-cd b{display:block;font-size:clamp(24px,7vw,34px);color:#fff;font-variant-numeric:tabular-nums}.dm-cd span{font-size:11px;letter-spacing:.14em;text-transform:uppercase;opacity:.7}
@keyframes dmBlink{0%,100%{opacity:1}50%{opacity:.25}}
@keyframes dmEq{from{transform:scaleY(.12)}to{transform:scaleY(1)}}
@keyframes dmSpin{to{transform:rotate(360deg)}}
@keyframes dmSheen{0%{background-position:130% 0}100%{background-position:-130% 0}}
@keyframes dmFlicker{0%,19%,22%,62%,64%,100%{opacity:1}20%,21%,63%{opacity:.55}}
@media(prefers-reduced-motion:reduce){.dm *,.dm::before,.dm::after{animation:none!important}}
`;
let timer=null;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function render(host,d,style){
 if(timer){clearInterval(timer);timer=null;}
 if(!document.getElementById('dmCss')){const s=document.createElement('style');s.id='dmCss';s.textContent=CSS;document.head.appendChild(s);}
 style=STYLES[style||d.style]?(style||d.style):'classic';
 const title=esc(d.title||'We will be back soon'),msg=esc(d.message||'Riseroom is being upgraded. Please check back shortly.'),eta=d.eta?String(d.eta):'';
 const t=eta?Date.parse(eta.replace(' ','T')):NaN;
 let extra='',pre='';
 if(style==='studio'){pre='<div class="onair"><i></i>ON AIR · BACK SOON</div>';extra='<div class="dm-eq" aria-hidden="true">'+Array.from({length:18},(_,i)=>`<i style="animation-delay:${(-Math.random()).toFixed(2)}s;animation-duration:${(.6+Math.random()*.9).toFixed(2)}s"></i>`).join('')+'</div>';}
 if(style==='vinyl')pre='<div class="dm-rec" aria-hidden="true"></div>';
 if(style==='flag')pre='<div class="dm-sheen" aria-hidden="true"></div>';
 if(style==='countdown'&&Number.isFinite(t))extra='<div class="dm-cd" id="dmCd"><div><b>0</b><span>Days</span></div><div><b>0</b><span>Hours</span></div><div><b>0</b><span>Min</span></div><div><b>0</b><span>Sec</span></div></div>';
 host.innerHTML=`<div class="dm ${style}" role="document">${style==='flag'?pre:''}<div class="dm-in">${style==='flag'?'':pre}<div class="dm-brand">Riseroom</div><h1>${title}</h1><p>${msg}</p>${extra}${eta&&!(style==='countdown'&&Number.isFinite(t))?`<p class="eta">Expected back: ${esc(eta)}</p>`:''}</div></div>`;
 const cd=host.querySelector('#dmCd');
 if(cd&&Number.isFinite(t)){const tick=()=>{let l=Math.max(0,t-Date.now());const v=[Math.floor(l/864e5),Math.floor(l%864e5/36e5),Math.floor(l%36e5/6e4),Math.floor(l%6e4/1e3)];cd.querySelectorAll('b').forEach((b,i)=>b.textContent=String(v[i]).padStart(i?2:1,'0'));};tick();timer=setInterval(tick,1000);}
}
window.DeeMaint={render,STYLES};
})();
