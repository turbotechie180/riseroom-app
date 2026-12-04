window.deeSafeMsg=window.deeSafeMsg||function(m){var t=String(m||'');if(/column|relation|function|permission denied|violates|duplicate key|syntax|PGRST|schema|constraint|could not find|postgres|sql|jwt|rpc|stack/i.test(t))return 'Something went wrong on our side. Please try again. If it keeps happening, contact Riseroom support.';return t;};
(()=>{'use strict';
// Listen & Earn: approved songs from other artists. The server decides every counted listen and every
// amount (dee_record_listen); this screen only plays the song and reports 60 seconds of listening.
// Songs come from dee_community_releases, which only returns approved songs DEE RECORDS made public.
const $=id=>document.getElementById(id);
const ctx=()=>window.DeePortalCtx;
const db=()=>ctx()&&ctx().db;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const naira=k=>'₦'+(Number(k||0)/100).toLocaleString('en-NG',{maximumFractionDigits:2});
const mmss=t=>{const x=Math.floor(t||0);return Math.floor(x/60)+':'+String(x%60).padStart(2,'0');};
const lagosDay=()=>{try{return new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Lagos'}).format(new Date());}catch(_){return new Date().toISOString().slice(0,10);}};
let DAY_MAX=5;const NEW_DAYS=7;

const st=document.createElement('style');
st.textContent=`
.ah-qa .ah-le{position:relative;border-color:rgba(216,180,90,.75)!important;background:linear-gradient(135deg,rgba(216,180,90,.22),rgba(216,180,90,.04))!important;animation:le-pulse 2.6s ease-in-out infinite}
.ah-le-badge{position:absolute;top:-9px;right:-6px;background:linear-gradient(135deg,#f3dc9a,#b8902f);color:#15110a;font-size:10.5px;font-weight:800;padding:2px 7px;border-radius:99px;line-height:1.4}
@keyframes le-pulse{0%,100%{box-shadow:0 0 0 0 rgba(216,180,90,.45)}60%{box-shadow:0 0 0 9px rgba(216,180,90,0)}}
.le-top{display:grid;gap:12px}
.le-hero{border-radius:20px;padding:18px;background:linear-gradient(135deg,rgba(216,180,90,.22),rgba(30,44,59,.9) 65%);border:1px solid rgba(216,180,90,.45);position:relative;overflow:hidden}
.le-hero:after{content:"";position:absolute;right:-50px;top:-50px;width:170px;height:170px;border-radius:50%;border:26px solid rgba(243,220,154,.08)}
.le-hero small{opacity:.75;font-size:12px;letter-spacing:.08em;text-transform:uppercase}
.le-latest{display:flex;gap:14px;align-items:center;width:100%;padding:12px;border-radius:18px;border:1px solid rgba(216,180,90,.45);background:rgba(30,44,59,.9);color:inherit;text-align:left;cursor:pointer;font:inherit}
.le-latest-art{width:72px;height:72px;flex:0 0 72px;border-radius:12px;background:#2a3a4d center/cover no-repeat}
.le-latest-t{display:grid;gap:2px;min-width:0}
.le-latest-t small{color:#d9b65d;font-size:11px;letter-spacing:.08em;text-transform:uppercase}
.le-latest-t b{font-size:16px;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.le-latest-t span{opacity:.75;font-size:13px}
.le-dots{display:flex;gap:6px;margin:10px 0 6px}
.le-dot{width:30px;height:8px;border-radius:9px;background:rgba(255,255,255,.18);transition:.4s}
.le-dot.on{background:#f3dc9a;box-shadow:0 0 10px rgba(243,220,154,.8)}
.le-rules{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.le-rule{border-radius:16px;padding:12px;border:1px solid rgba(216,180,90,.25);background:rgba(255,255,255,.03)}
.le-rule b{display:block;font-size:22px;color:#f3dc9a}
.le-rule span{font-size:12.5px;opacity:.75;line-height:1.35;display:block;margin-top:2px}
.le-h{margin:18px 0 8px;font-size:12px;letter-spacing:.1em;text-transform:uppercase;opacity:.7}
.le-song{display:flex;gap:12px;align-items:center;padding:10px;border-radius:16px;border:1px solid rgba(255,255,255,.08);background:rgba(255,255,255,.03);margin-bottom:10px;width:100%;text-align:left;color:inherit;font:inherit;cursor:pointer;transition:transform .18s,border-color .18s;animation:le-up .45s cubic-bezier(.2,.7,.2,1) backwards}
.le-song:hover{transform:translateY(-2px)}
.le-song.on{border-color:rgba(216,180,90,.8);background:rgba(216,180,90,.08)}
.le-art{width:50px;height:50px;border-radius:12px;flex:none;display:grid;place-items:center;font-weight:800;font-size:19px;color:#15110a;background-size:cover;background-position:center}
.le-meta{flex:1;min-width:0}
.le-meta b{display:block;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.le-meta span{font-size:12.5px;opacity:.7}
.le-mine-tag{display:inline-block;font-size:10.5px;font-weight:700;padding:1px 6px;border-radius:6px;border:1px solid rgba(216,180,90,.5);color:#f3dc9a;margin-right:4px}
.le-board{padding:14px 16px!important}
.le-btabs{display:flex;gap:6px;margin-bottom:8px;background:rgba(255,255,255,.04);border-radius:99px;padding:4px}
.le-btabs button{flex:1;white-space:nowrap;border:0;background:none;color:inherit;font:inherit;font-weight:700;font-size:13px;padding:8px;border-radius:99px;cursor:pointer;opacity:.7}
.le-btabs button.on{background:linear-gradient(135deg,#f3dc9a,#b8902f);color:#15110a;opacity:1}
.le-lb{display:flex;align-items:center;gap:10px;padding:9px 0;border-bottom:1px solid rgba(255,255,255,.07);animation:le-up .4s backwards}
.le-lb:last-child{border:0}
.le-lb.me{background:rgba(216,180,90,.08);border-radius:10px;padding:9px 8px}
.le-rank{width:30px;text-align:center;font-weight:800;font-size:16px;flex:none}
.le-lbt{flex:1;min-width:0;display:flex;flex-direction:column}
.le-lbt b{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.le-lb strong{color:#f3dc9a;white-space:nowrap}
.le-lb small{font-weight:400;opacity:.7;font-size:11px}
#leMini{position:fixed;left:12px;right:12px;top:calc(env(safe-area-inset-top,0px) + 8px);z-index:9400;max-width:560px;margin:0 auto;display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:16px;background:var(--panel,#1e2c3b);border:1px solid rgba(216,180,90,.55);box-shadow:0 10px 30px rgba(0,0,0,.45);animation:le-up .35s}
#leMini[hidden]{display:none!important}
#leMini .lm-open{flex:1;min-width:0;display:flex;align-items:center;gap:10px;background:none;border:0;color:inherit;font:inherit;text-align:left;cursor:pointer;padding:0}
#leMini .lm-eq{flex:none;width:32px;height:32px;border-radius:50%;display:flex;align-items:center;justify-content:center;gap:2px;background:linear-gradient(135deg,#f3dc9a,#b8902f)}
#leMini .lm-eq i{width:3px;height:13px;border-radius:2px;background:#15110a;transform:scaleY(.4)}
#leMini.live .lm-eq i{animation:lm-eq .9s ease-in-out infinite}
#leMini.live .lm-eq i:nth-child(2){animation-delay:.18s}#leMini.live .lm-eq i:nth-child(3){animation-delay:.36s}
@keyframes lm-eq{50%{transform:scaleY(1.05)}}
#leMini .lm-t{min-width:0;display:grid}
#leMini .lm-t b{font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#leMini .lm-t span{font-size:12px;color:#d9b65d;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#leMini .lm-s{font-size:11.5px;opacity:.8;max-width:42%;text-align:right;line-height:1.2}
#leMini .lm-pp,#leMini .lm-x{flex:none;width:34px;height:34px;border-radius:50%;border:0;background:rgba(216,180,90,.18);color:#f3dc9a;font-weight:800;cursor:pointer}
.le-item{margin-bottom:10px;animation:le-up .45s cubic-bezier(.2,.7,.2,1) backwards}
.le-item .le-song{margin-bottom:0;animation:none}
.le-art{position:relative;overflow:hidden}
.le-pp{position:absolute;inset:0;display:grid;place-items:center;background:rgba(10,12,16,.45);color:#f3dc9a;font-size:15px;font-weight:900;letter-spacing:-2px}
.le-song.playing .le-pp{background:rgba(10,12,16,.6)}
.le-links{display:flex;flex-wrap:wrap;gap:6px;padding:8px 4px 2px 4px}
.le-links a{font-size:12px;font-weight:600;padding:5px 10px;border-radius:99px;border:1px solid rgba(216,180,90,.35);color:#f3dc9a;text-decoration:none;background:rgba(216,180,90,.06)}
.le-links a.all{border-style:dashed}
.le-art.has-art{background-size:cover!important;background-position:center!important;box-shadow:0 6px 18px rgba(0,0,0,.45),0 0 0 1px rgba(243,220,154,.25);transition:border-radius .5s ease,box-shadow .4s ease,transform .3s ease}
.le-art.has-art::after{content:"";position:absolute;inset:0;background:linear-gradient(115deg,transparent 35%,rgba(255,255,255,.35) 50%,transparent 65%);transform:translateX(-130%);animation:le-shine 5.5s ease-in-out infinite;pointer-events:none}
.le-art.art-in{animation:le-art-in .6s cubic-bezier(.2,.8,.2,1) both}
.le-art.has-art .le-pp{background:rgba(10,12,16,.25);opacity:0;transition:opacity .25s}
.le-song:hover .le-art.has-art .le-pp,.le-song:focus-visible .le-art.has-art .le-pp,.le-song.on .le-art.has-art .le-pp{opacity:1}
.le-song:hover .le-art.has-art{transform:scale(1.06) rotate(-2deg)}
.le-song.playing .le-art.has-art{border-radius:50%;animation:le-spin 6s linear infinite,le-glow 1.8s ease-in-out infinite;box-shadow:0 0 0 2px #f3dc9a,0 0 18px rgba(243,220,154,.55)}
.le-song.playing .le-art.has-art::before{content:"";position:absolute;left:50%;top:50%;width:10px;height:10px;margin:-5px 0 0 -5px;border-radius:50%;background:#15110a;box-shadow:0 0 0 2px rgba(243,220,154,.8);z-index:2}
.le-song.playing .le-art.has-art .le-pp{animation:le-unspin 6s linear infinite;background:transparent}
@keyframes le-art-in{from{opacity:0;transform:scale(.7) rotate(-8deg);filter:blur(6px)}to{opacity:1;transform:none;filter:none}}
@keyframes le-shine{0%,70%{transform:translateX(-130%)}100%{transform:translateX(130%)}}
@keyframes le-spin{to{transform:rotate(360deg)}}
@keyframes le-unspin{to{transform:rotate(-360deg)}}
@keyframes le-glow{50%{box-shadow:0 0 0 2px #f3dc9a,0 0 28px rgba(243,220,154,.85)}}
@media (prefers-reduced-motion:reduce){.le-art.has-art,.le-art.has-art::after,.le-song.playing .le-art.has-art,.le-song.playing .le-art.has-art .le-pp{animation:none!important}}
.le-promo{display:flex;align-items:center;gap:12px;margin-top:12px;padding:14px;border-radius:18px;background:linear-gradient(120deg,#5a3a0a,#b8902f 45%,#f3dc9a 60%,#b8902f 75%,#5a3a0a);background-size:250% 100%;color:#15110a;box-shadow:0 10px 30px rgba(184,144,47,.35);animation:lePromoShine 5s linear infinite,le-up .5s both}
.le-promo-fire{font-size:28px;animation:lePromoFire 1.2s ease-in-out infinite}
.le-promo>div:nth-child(2){flex:1;min-width:0;display:grid;gap:2px}.le-promo b{font-size:16px}.le-promo span{font-size:13px}
.le-promo-t{text-align:right;display:grid}.le-promo-t small{font-size:11px;opacity:.75}.le-promo-t b{font-variant-numeric:tabular-nums;font-size:15px;white-space:nowrap}
.le-rule.promo{border-color:rgba(243,220,154,.7);box-shadow:0 0 18px rgba(243,220,154,.18)}.le-rule s{font-size:13px;opacity:.55;font-weight:600}
.le-tag.promo{background:linear-gradient(135deg,#f3dc9a,#b8902f);color:#15110a;font-weight:800}
.ah-le-badge.promo{animation:lePromoFire 1.2s ease-in-out infinite}
@keyframes lePromoShine{to{background-position:-250% 0}}
@keyframes lePromoFire{0%,100%{transform:scale(1) rotate(-4deg)}50%{transform:scale(1.15) rotate(4deg)}}
@media (prefers-reduced-motion:reduce){.le-promo,.le-promo-fire,.ah-le-badge.promo{animation:none!important}}
.le-h-row{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}
.le-sort{display:flex;gap:4px;padding:3px;border-radius:999px;background:rgba(255,255,255,.05);text-transform:none;letter-spacing:0}
.le-sort button{border:0;background:none;color:inherit;font:inherit;font-size:12px;font-weight:700;padding:6px 11px;border-radius:999px;cursor:pointer;opacity:.7}
.le-sort button.on{background:linear-gradient(135deg,#f3dc9a,#b8902f);color:#15110a;opacity:1}
.le-art.le-def{background:radial-gradient(circle closest-side,#120e06 0 8%,hsl(var(--h,40) 70% 58%) 8.5% 19%,#111 19.5% 28%,#1d1d1d 28.5% 29.5%,#111 30% 41%,#1d1d1d 41.5% 42.5%,#111 43% 55%,#1d1d1d 55.5% 56.5%,#111 57% 69%,#1d1d1d 69.5% 70.5%,#0e0e0e 71% 96%,rgba(0,0,0,.6) 97%,rgba(0,0,0,0) 99%),linear-gradient(135deg,hsl(var(--h,40) 50% 30%),#0b0904);background-size:86% 86%,100% 100%;background-repeat:no-repeat;background-position:center}
.le-song.playing .le-art.le-def{animation:le-spin 4s linear infinite}
.le-new{display:inline-block;margin-left:6px;vertical-align:middle;font-size:9.5px;font-weight:800;letter-spacing:.06em;padding:2px 6px;border-radius:6px;background:linear-gradient(135deg,#f3dc9a,#b8902f);color:#15110a}
.le-tag{font-size:11.5px;padding:4px 8px;border-radius:8px;white-space:nowrap;background:rgba(216,180,90,.16);color:#f3dc9a}
.le-tag.off{background:rgba(255,255,255,.07);color:inherit;opacity:.7}
.le-state{display:block;font-size:12px;color:#d9b65d;margin-top:3px}
.le-mine .le-row{display:flex;justify-content:space-between;gap:10px;padding:8px 0;border-bottom:1px solid rgba(255,255,255,.07);font-size:14px}
.le-mine .le-row:last-child{border:0}
.le-mine{padding:14px 16px!important}
.le-mine .le-row{align-items:center;padding:9px 0}
.le-rt{display:flex;flex-direction:column;min-width:0}
.le-rt b{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.le-sum{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:8px}
.le-sum div{border-radius:12px;padding:10px 6px;text-align:center;background:rgba(255,255,255,.04);border:1px solid rgba(216,180,90,.18)}
.le-sum b{display:block;font-size:18px}
.le-sum span{font-size:11.5px;opacity:.7}
.le-more{margin-top:8px;width:100%;padding:10px;border-radius:12px;border:1px solid rgba(216,180,90,.4);background:transparent;color:#f3dc9a;font:inherit;font-weight:700;cursor:pointer}
.le-rules{margin-bottom:6px}
@keyframes le-up{from{opacity:0;transform:translateY(10px)}}
@media (prefers-reduced-motion:reduce){.ah-qa .ah-le,.le-song{animation:none!important}}`;
document.head.appendChild(st);

// Display-only count of today's counted listens on this device; the server keeps the real limit.
(function(){const s=document.createElement('style');s.textContent='.le-album .le-tag{background:rgba(216,180,90,.18);color:#f0d68a}.le-tracks{display:grid;gap:8px;margin:12px 0 0;padding:0 4px}.le-track{display:flex;align-items:center;gap:12px;width:100%;padding:12px 14px;border-radius:14px;border:1px solid rgba(216,180,90,.25);background:rgba(30,44,59,.85);color:inherit;text-align:left;cursor:pointer;font:inherit}.le-track.on{border-color:#d9b65d}.le-tn{width:22px;text-align:center;color:#d9b65d;font-weight:700}.le-tt{flex:1;min-width:0;display:grid;gap:2px}.le-tt b{font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.le-tt .le-state{font-size:12px;opacity:.75}.le-tp{color:#d9b65d}';document.head.appendChild(s);})();
(function(){const s=document.createElement('style');s.textContent='.le-latest{position:relative;display:block;width:100%;height:270px;margin:0 0 14px;padding:0;border-radius:22px;overflow:hidden;border:1px solid rgba(216,180,90,.45);background:#1e2c3b;color:#fff;text-align:left;cursor:pointer;font:inherit;box-shadow:0 18px 40px rgba(0,0,0,.35);transition:transform .25s ease}.le-latest:active{transform:scale(.985)}.le-latest-bg{position:absolute;inset:-4%;background:#1e2c3b center/cover no-repeat;animation:leKen 16s ease-in-out infinite alternate}.le-latest::after{content:"";position:absolute;inset:0;z-index:1;background:linear-gradient(180deg,rgba(10,14,20,0) 30%,rgba(10,14,20,.88) 100%)}.le-latest::before{content:"";position:absolute;top:0;bottom:0;left:-60%;width:40%;z-index:2;pointer-events:none;background:linear-gradient(100deg,transparent,rgba(255,255,255,.16),transparent);animation:leSheen 5s ease-in-out infinite}.le-latest-big-word{position:absolute;left:12px;bottom:70px;z-index:1;font:900 92px/.9 "Arial Black",Impact,sans-serif;letter-spacing:-2px;text-transform:uppercase;color:rgba(216,180,90,.82);white-space:nowrap;max-width:100%;overflow:hidden;animation:leRise 1s ease both}.le-latest-t{position:absolute;left:18px;right:18px;bottom:16px;z-index:3;display:grid;gap:3px}.le-latest-t small{color:#d9b65d;font-size:12px;letter-spacing:.22em;text-transform:uppercase;animation:leFade .8s .15s ease both}.le-latest-t b{font:500 32px/1.1 Georgia,"Times New Roman",serif;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;animation:leRise .8s .25s ease both}.le-latest-t span{color:#b9c2cc;font-size:14px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;animation:leFade .8s .4s ease both}.le-latest-play{position:absolute;right:18px;top:16px;z-index:3;width:54px;height:54px;border-radius:50%;background:#d9b65d;color:#111;display:grid;place-items:center;font-size:18px;animation:lePulse 2.2s infinite}@keyframes leKen{from{transform:scale(1)}to{transform:scale(1.09)}}@keyframes leSheen{0%,55%{left:-60%}100%{left:120%}}@keyframes leRise{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:none}}@keyframes leFade{from{opacity:0}to{opacity:1}}@keyframes lePulse{0%{box-shadow:0 0 0 0 rgba(216,180,90,.6)}70%,100%{box-shadow:0 0 0 14px rgba(216,180,90,0)}}.le-song{transition:transform .2s ease,background .2s ease}.le-song:active{transform:scale(.985)}.le-song.on .le-art{animation:lePulse 1.8s infinite}.le-album .le-art{box-shadow:0 0 0 2px rgba(216,180,90,.35)}.le-album:hover .le-art{box-shadow:0 0 0 3px rgba(216,180,90,.7)}.le-track{transition:transform .2s ease,border-color .2s ease}.le-track:hover{transform:translateX(4px)}.le-track.on{animation:lePulse 1.8s infinite}.le-tp{transition:transform .2s ease}.le-track.on .le-tp{transform:scale(1.25)}@media (prefers-reduced-motion:reduce){.le-latest *,.le-latest::before,.le-song,.le-track,.le-art{animation:none!important;transition:none!important}}';document.head.appendChild(s);})();
(function(){const s=document.createElement('style');s.textContent='.le-latest{height:auto;display:block;padding-bottom:0}.le-latest-bg{filter:blur(24px) brightness(.5);transform:scale(1.25);animation:none}.le-latest::after{top:auto;height:62%}.le-latest-img{position:relative;z-index:2;display:block;width:calc(100% - 28px);aspect-ratio:1/1;margin:14px auto 0;border-radius:16px;background:#111 center/contain no-repeat;box-shadow:0 14px 34px rgba(0,0,0,.5);animation:leRise .8s ease both}.le-latest-big-word{display:none}.le-latest-t{position:relative;left:auto;right:auto;bottom:auto;z-index:3;padding:16px 20px 20px}.le-latest-play{top:auto;bottom:20px;right:18px}';document.head.appendChild(s);})();
(function(){const s=document.createElement('style');s.textContent='.le-latest-none{display:grid!important;place-items:center;background:linear-gradient(150deg,#3b7be8,#14306a)!important;color:#eef4ff;font-size:40px;font-weight:800}';document.head.appendChild(s);})();
(function(){const s=document.createElement('style');s.textContent='.le-latest{display:flex;align-items:center;gap:14px;height:auto;padding:12px;margin:0 0 14px}.le-latest-bg{filter:blur(22px) brightness(.4);transform:scale(1.3);animation:none}.le-latest::after{top:0;height:100%;background:linear-gradient(90deg,rgba(10,14,20,.35),rgba(10,14,20,.92))}.le-latest-img{position:relative;z-index:2;flex:0 0 112px;width:112px;height:112px;aspect-ratio:auto;margin:0;border-radius:14px;background:#111 center/contain no-repeat;box-shadow:0 10px 24px rgba(0,0,0,.5);animation:leRise .8s ease both}.le-latest-t{position:relative;left:auto;right:auto;bottom:auto;z-index:3;flex:1;min-width:0;padding:0;display:grid;gap:3px}.le-latest-t small{font-size:11px}.le-latest-t b{font:500 22px/1.15 Georgia,"Times New Roman",serif;white-space:normal;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}.le-latest-t span{font-size:12px}.le-latest-play{position:relative;top:auto;right:auto;bottom:auto;z-index:3;flex:0 0 46px;width:46px;height:46px;font-size:15px}';document.head.appendChild(s);})();
const dayKey=()=>'dee-le-count-'+lagosDay();
const getCount=()=>{try{return Math.min(DAY_MAX,Number(localStorage.getItem(dayKey())||0));}catch(_){return 0;}};
const setCount=n=>{try{localStorage.setItem(dayKey(),String(Math.min(DAY_MAX,n)));}catch(_){}};
const earnedKey=id=>'dee-le-earned-'+id;
const wasEarned=id=>{try{return !!localStorage.getItem(earnedKey(id));}catch(_){return false;}};
const markEarned=id=>{try{localStorage.setItem(earnedKey(id),lagosDay());}catch(_){}};

function syncBadge(){
 const b=$('ahLeBadge');if(!b)return;
 // Only show the live rate from the server. Never show a stored or placeholder value.
 if(!amtLoaded){b.textContent='…';b.classList.remove('promo');return;}
 b.textContent=getCount()>=DAY_MAX?'✓':'+₦'+AMT.l;b.classList.toggle('promo',!!AMT.promo);
}

// What the listener is told after 60 seconds.
function note(r){
 const why=r&&r.reason;
 if(r&&r.counted&&window.RRFans&&window.RRFans.note){const m=window.RRFans.note(r);if(m)return m;}
 if(r&&r.counted)return r.amount_kobo?'You earned '+naira(r.amount_kobo)+' 🎉':'You earned for this listen 🎉';
 if(why==='already_listened_today')return 'You already earned from this song today.';
 if(why==='own_song')return 'Listening to your own song is not paid yet.';
 if(why==='daily_budget_reached')return 'Today\u2019s earning limit is reached. Try again tomorrow.';
 if(why==='feature_off'||why==='payouts_off')return 'Earning is not switched on yet.';
 if(why==='monthly_budget_reached')return 'This month’s earning budget is used up.';
 if(why==='daily_song_limit')return 'You have reached today’s limit of '+DAY_MAX+' songs.';
 if(why==='not_public')return 'This song is not open for earning.';
 if(why==='song_limit_reached')return 'You\u2019ve been paid for this song enough times. Try another song.';
 if(why==='campaign_complete')return 'This song\u2019s paid listens are used up. Try another song.';
 return 'This listen did not earn.';
}

// Newest songs (approved within 7 days) stay on top with a NEW badge; the rest shuffle once a day.
function songDate(r){const v=r.released_at||r.published_at||r.approved_at||r.public_at||r.created_at;const t=v?Date.parse(v):NaN;return isNaN(t)?null:t;}
function seeded(str){let h=2166136261;for(const c of str){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}return()=>{h=Math.imul(h^(h>>>15),2246822507);h=Math.imul(h^(h>>>13),3266489909);return((h^=h>>>16)>>>0)/4294967296;};}
function order(rows){
 const now=Date.now(),hasDates=rows.some(r=>songDate(r)!==null);
 let fresh,rest;
 if(hasDates){
  fresh=rows.filter(r=>{const d=songDate(r);return d!==null&&now-d<=NEW_DAYS*864e5;}).sort((a,b)=>songDate(b)-songDate(a));
  rest=rows.filter(r=>!fresh.includes(r));
 }else{fresh=rows.slice(0,3);rest=rows.slice(3);} // the server lists newest first
 const rnd=seeded(lagosDay());
 rest=rest.map(r=>[rnd(),r]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]);
 fresh.forEach(r=>r._new=true);
 return fresh.concat(rest);
}

let player=null; // {id, audio, btn}
const btnFor=id=>{const k=window.CSS&&CSS.escape?CSS.escape(id):id;return document.querySelector('#leList [data-le-song="'+k+'"], #leDetail .le-track[data-le-song="'+k+'"]');};
function setState(id,t){const b=btnFor(id);const s=b&&b.querySelector('.le-state');if(s)s.textContent=t;const d=$('leDStatus');const inView=DETAIL_ID&&(DETAIL_ID===id||(String(DETAIL_ID).startsWith('album:')&&albumTracks(DETAIL_ID).some(x=>x.song_id===id)));if(d&&inView){d.textContent=t;d.hidden=!t;}mini(t);}
/* ---- Listener ad: once a day, 15 seconds into a listen. Off until enabled in the Ads Center (ads_config.listen_ad). ---- */

function stop(text){
 if(!player)return;
 const p=player;player=null;
 p.audio.pause();p.audio.src='';
 const b=btnFor(p.id);if(b)b.classList.remove('on');
 setState(p.id,text||'');hideMini();syncPP();
}
// Songs keep playing while the artist uses other parts of the portal or another app.

// ---- Now-playing bar: follows the artist around the portal ----
let miniEl=null;
function ensureMini(){
 if(miniEl)return miniEl;
 miniEl=document.createElement('div');miniEl.id='leMini';miniEl.hidden=true;miniEl.setAttribute('role','status');
 miniEl.innerHTML='<button type="button" class="lm-open" aria-label="Open Listen and Earn"><span class="lm-eq"><i></i><i></i><i></i></span><span class="lm-t"><b></b><span></span></span></button><span class="lm-s"></span><button type="button" class="lm-pp" aria-label="Pause or play">❚❚</button><button type="button" class="lm-x" aria-label="Stop">✕</button>';
 miniEl.querySelector('.lm-open').addEventListener('click',()=>ctx()&&ctx().go&&ctx().go('listen'));
 miniEl.querySelector('.lm-x').addEventListener('click',()=>stop('Stopped'));
 miniEl.querySelector('.lm-pp').addEventListener('click',async()=>{if(!player)return;if(player.audio.paused){try{await player.audio.play();}catch(_){}}else player.audio.pause();syncPP();});
 document.body.appendChild(miniEl);
 return miniEl;
}
function syncPP(){
 document.querySelectorAll('#leList .le-pp').forEach(x=>{const b=x.closest('[data-le-song]');const on=player&&b&&b.dataset.leSong===player.id;x.textContent=on&&!player.audio.paused?'\u275a\u275a':'\u25b6';x.closest('.le-song').classList.toggle('playing',!!(on&&!player.audio.paused));});
 if(miniEl&&player){miniEl.querySelector('.lm-pp').textContent=player.audio.paused?'▶':'❚❚';miniEl.classList.toggle('live',!player.audio.paused);}
 const dt=$('leDetail');if(dt)dt.classList.toggle('is-playing',!!(player&&DETAIL_ID&&player.id===DETAIL_ID&&!player.audio.paused));
 // Release page play button shows ❚❚ while this song is playing, ▶ when paused or stopped.
 const dp=$('leDPlay');if(dp){const playingHere=!!(player&&DETAIL_ID&&player.id===DETAIL_ID&&!player.audio.paused);dp.textContent=playingHere?'❚❚':'▶';dp.setAttribute('aria-label',playingHere?'Pause':'Play');dp.classList.toggle('is-on',playingHere);}
 const dpa=$('leDPlayAll');if(dpa&&DETAIL_ID&&String(DETAIL_ID).startsWith('album:')){const on=!!(player&&albumTracks(DETAIL_ID).some(t=>t.song_id===player.id));const playingAlb=on&&!player.audio.paused;dpa.textContent=playingAlb?'\u275a\u275a':'\u25b6';dpa.setAttribute('aria-label',playingAlb?'Pause album':'Play album');dpa.classList.toggle('is-on',playingAlb);}}
function showMini(p){const m=ensureMini();miniArt(artCache[p.id]||'');m.querySelector('.lm-t b').textContent=p.title||'Song';m.querySelector('.lm-t span').textContent=p.artist||'';m.hidden=false;syncPP();}
function mini(t){if(miniEl&&!miniEl.hidden)miniEl.querySelector('.lm-s').textContent=t||'';}
function hideMini(){if(miniEl)miniEl.hidden=true;}
// Only one song at a time: a Community song stops ours, and ours stops a Community song.
function stopFeed(){const b=document.querySelector('#deeNowBar:not([hidden]) .dnb-stop');if(b)b.click();}
document.addEventListener('click',e=>{if(player&&e.target.closest&&e.target.closest('[data-song-play],[data-clip-play],[data-ac-play]'))stop('Stopped');},true);

// One audio element for the whole session. iOS Safari only lets later tracks start on their own
// if the element was unlocked by a tap, so the album's next track reuses this element.
const SHARED_AUDIO=new Audio();
const SILENT_WAV='data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=';
function unlockAudio(){try{SHARED_AUDIO.src=SILENT_WAV;const x=SHARED_AUDIO.play();if(x&&x.catch)x.catch(()=>{});}catch(_){}}
function setAudioHandler(ev,fn){SHARED_AUDIO['on'+ev]=fn;}
let PLAY_TOK=0;
async function play(btn,next){
 const id=btn.dataset.leSong;
 const tok=++PLAY_TOK;   // a newer tap wins; errors from an older one are ignored
 if(player&&player.id===id){
  if(player.audio.paused){try{await player.audio.play();}catch(_){}}else player.audio.pause();syncPP();
  return;
 }
 stop();
 unlockAudio();
 try{document.dispatchEvent(new CustomEvent('rr:play',{detail:{song:id}}));}catch(_){}   // recently played and finish rate (rr-social.js)
 const say=t=>setState(id,t);
 stopFeed();
 btn.classList.add('on');say('Loading…');
 try{
  const {data:sess}=await db().auth.getSession();
  const token=sess&&sess.session&&sess.session.access_token;
  if(!token)throw new Error('Sign in again to listen.');
  const res=await fetch(`${window.DEE_SUPABASE_URL}/functions/v1/song-preview?song=${encodeURIComponent(id)}`,{headers:{Authorization:'Bearer '+token,apikey:window.DEE_SUPABASE_ANON_KEY}});
  const out=await res.json().catch(()=>({}));
  if(!res.ok)throw new Error(out.error||'Could not play this song.');
  const audio=SHARED_AUDIO;audio.src=out.url;audio.preload='auto';
  const p={id,audio,btn,next:next||null,title:btn.dataset.leTitle||'',artist:btn.dataset.leArtist||''};player=p;showMini(p);
  audio._deeMeta={title:p.title||'Riseroom',artist:p.artist||'Riseroom artist',album:'Riseroom · Listen & Earn',art:artCache[id]||p.cover_url||p.artwork_url||p.cover_art_url||''};
  let counted=false,msg='';
  const count=async()=>{
   counted=true;
   try{
    const {data:r}=await db().rpc('dee_record_listen',{p_song_id:id});
    msg=note(r);
    if(r&&r.counted){markEarned(id);setCount(getCount()+1);celebrate();document.dispatchEvent(new CustomEvent('dee:earned'));setTimeout(loadBoard,800);}
    if(r&&r.reason==='daily_song_limit')setCount(DAY_MAX);
    if(r&&r.reason==='already_listened_today')markEarned(id);
   }catch(_){msg='Could not check your earning right now.';}
   say(msg);paintProgress();syncBadge();
  };
  setAudioHandler('timeupdate',()=>{
   if(player!==p)return;
   const t=audio.currentTime;
   if(!counted&&t<60)say(mmss(t)+' · '+Math.max(0,Math.ceil(60-t))+'s to earn');
   else if(!msg)say(mmss(t));
   if(!counted&&t>=60)count();
   if(!out.full&&t>=60&&counted){const nx=p.next;stop(msg||'Preview ended');if(nx)nx();}
  });
  setAudioHandler('ended',()=>{if(!(audio.duration>0)||String(audio.src).indexOf('data:')===0)return;if(!counted&&audio.currentTime>=60)count();if(player===p){stop(msg||'Song ended');if(p.next)p.next();}});
  setAudioHandler('error',()=>{if(player===p)stop('Could not play this song.');});
  setAudioHandler('pause',()=>{syncPP();if(player===p&&!audio.ended&&audio.currentTime<(out.full?audio.duration||1e9:60))setState(id,'Paused \u00b7 '+mmss(audio.currentTime));});setAudioHandler('play',syncPP);
  // iPhone can abort play() while the new song is still loading: wait and try again (up to 3 times)
  for(let i=0;;i++){
   if(tok!==PLAY_TOK)return;
   try{await audio.play();break;}
   catch(e){if(e&&e.name==='AbortError'&&i<3&&tok===PLAY_TOK){await new Promise(r=>setTimeout(r,250*(i+1)));continue;}throw e;}
  }
 }catch(e){
  if(tok!==PLAY_TOK)return;   // another song was started; this error doesn't matter
  stop();
  const m=String(e&&e.message||'');
  say(e&&e.name==='AbortError'||/abort/i.test(m)?'Tap ▶ again to play.':e&&e.name==='NotAllowedError'?'Tap ▶ to play.':(window.deeSafeMsg(m)||'Could not play this song.'));
 }
}

function celebrate(){
 try{if(window.DeeConfetti&&window.DeeConfetti.burst)window.DeeConfetti.burst();else if(typeof window.deeCelebrate==='function')window.deeCelebrate();}catch(_){}
}

function paintProgress(){
 const n=getCount();
 const dots=$('leDots');if(dots)dots.innerHTML=Array.from({length:DAY_MAX},(_,i)=>i).map(i=>`<div class="le-dot ${i<n?'on':''}"></div>`).join('');
 const t=$('leToday');if(t)t.textContent=n>=DAY_MAX?'Done for today ✓ Come back tomorrow.':`${n} of ${DAY_MAX} paid listens today`;
}

// Daily leaderboard (needs dee_listen_leaderboard_today; hidden until the backend has it).
let lbTab='songs',lbData=null,lbAll=false,lbPeriod='today';
const MEDAL=['🥇','🥈','🥉'];
async function loadBoard(){
 const wrap=$('leBoard');if(!wrap||!db()||!window.DeeListen)return;
 try{
  const data=await window.DeeListen.leaderboard(db(),lbTab,lbPeriod);
  if(!data){
   if(lbPeriod==='week'){const pp=$('lePeriod');if(pp)pp.hidden=true;lbPeriod='today';return loadBoard();}
   throw new Error('none');
  }
  lbData=data;wrap.hidden=false;paintBoard();
 }catch(_){wrap.hidden=true;}
}
function paintBoard(){
 const box=$('leBoardList');if(!box||!lbData)return;
 const all=(lbTab==='songs'?lbData.songs:lbTab==='artists'?lbData.artists:lbData.listeners)||[];
 const rows=lbAll?all:all.slice(0,10);
 box.innerHTML=rows.length?rows.map((r,i)=>{
  const mine=lbTab==='songs'?r.is_mine:r.is_me;
  const one=Number(r.listens)===1;const unit=lbTab==='listeners'?(one?' paid listen':' paid listens'):(one?' listen':' listens');
  const title=lbTab==='songs'?esc(r.song_title||'Song'):lbTab==='artists'?esc(r.artist_name||'Artist'):esc(r.name||'Artist');
  const sub=lbTab==='songs'?esc(r.artist_name||''):'';
  return `<div class="le-lb ${mine?'me':''}" style="animation-delay:${i*.05}s"><span class="le-rank">${MEDAL[i]||('#'+(i+1))}</span><span class="le-lbt"><b>${title}${mine?' <span class="le-mine-tag">You</span>':''}</b>${sub?`<span class="p-small">${sub}</span>`:''}</span><strong>${Number(r.listens||0)}<small>${unit}</small></strong></div>`;
 }).join('')+(all.length>10?`<button type="button" class="le-more" id="lbMore">${lbAll?'Show top 10':'Show all '+all.length}</button>`:''):(lbPeriod==='week'?'<p class="p-muted" style="margin:6px 0">No listens yet this week. Be the first on the board!</p>':'<p class="p-muted" style="margin:6px 0">No listens yet today. Be the first on the board!</p>');
 const mb=$('lbMore');if(mb)mb.addEventListener('click',()=>{lbAll=!lbAll;paintBoard();});
 const me=lbData.me||{},el=$('leMe');
 const when=lbPeriod==='week'?'this week':'today';
 if(el)el.textContent=me.listens?`You: ${me.listens} paid listen${me.listens>1?'s':''} ${when} · rank #${me.rank} of ${me.listeners} listeners`:(lbPeriod==='week'?'Listen to a song for 60 seconds to get on this week’s board.':'Listen to a song for 60 seconds to get on today’s board.');
 const h=$('leBoardH');if(h)h.textContent=lbPeriod==='week'?'This week\u2019s leaderboard':'Today\u2019s leaderboard';
 const rs=$('leResets');if(rs)rs.textContent=lbPeriod==='week'?'Runs Monday to Sunday. Winners are announced every week. Top songs and artists count listens by other people only.':'Resets at midnight.';
}

// Platform links for each approved release: from its link page (Artist hub) and the published release record.
const PLATS=[['spotify_url','Spotify'],['apple_music_url','Apple Music'],['audiomack_url','Audiomack'],['youtube_url','YouTube'],['youtube_music_url','YouTube Music'],['boomplay_url','Boomplay'],['deezer_url','Deezer'],['tidal_url','Tidal']];
const norm=v=>String(v||'').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'');
const safeUrl=u=>{try{const x=new URL(String(u||''));return x.protocol==='https:'?x.href:'';}catch(_){return '';}};
let linkMap=null;
async function loadLinks(){
 if(linkMap)return linkMap;
 linkMap={};
 const add=(title,artist,obj)=>{
  const k=norm(title);if(!k||!obj)return;
  const e=linkMap[k]||(linkMap[k]={links:{},artist:norm(artist),cover:'',page:''});
  PLATS.forEach(([f])=>{const u=safeUrl(obj[f]);if(u&&!e.links[f])e.links[f]=u;});
  if(!e.cover)e.cover=safeUrl(obj.cover_url||obj.artwork_url);
 };
 try{
  const {data}=await db().from('dee_public_releases').select('*').eq('is_published',true).limit(500);
  (data||[]).forEach(r=>{add(r.title,r.artist,r);const e=linkMap[norm(r.title)];if(e&&!Object.keys(e.links).length&&safeUrl(r.streaming_url))e.links.streaming_url=safeUrl(r.streaming_url);});
 }catch(_){}
 try{
  const {data}=await db().from('dee_link_pages').select('*').eq('kind','release').eq('is_visible',true).limit(500);
  (data||[]).forEach(pg=>{add(pg.match_name,'',pg.platform_links||{});const e=linkMap[norm(pg.match_name)];if(e&&pg.slug)e.page='dee.html?release='+encodeURIComponent(pg.slug);});
 }catch(_){}
 return linkMap;
}
function linksFor(r){
 const e=linkMap&&linkMap[norm(r.song_title)];
 const out=[];
 if(e){PLATS.forEach(([f,l])=>{if(e.links[f])out.push([l,e.links[f]]);});if(e.links.streaming_url)out.push(['Listen',e.links.streaming_url]);}
 const su=safeUrl(r.stream_url);if(su&&!out.some(x=>x[1]===su))out.push([out.length?'More':'Listen',su]);
 return {list:out,page:e&&e.page,cover:e&&e.cover};
}

// Cover art: songs whose artist uploaded artwork show it (with motion); others keep the plain letter tile.
const artCache={};
async function loadArts(ids){
 if(!window.DeeListen)return;
 await window.DeeListen.loadArts(db(),ids);
 ids.forEach(id=>{const u=window.DeeListen.art(id);if(u&&!(id in artCache))artCache[id]=u;if(u)applyArt(id,u);});
}
function applyArt(id,url){
 const el=document.querySelector('#leList .le-art[data-art-id="'+id+'"]');if(!el||el.classList.contains('has-art'))return;
 const img=new Image();
 img.onload=()=>{el.classList.remove('le-def');el.style.backgroundImage=`url("${url.replace(/"/g,'%22')}")`;el.style.backgroundColor='#111';el.classList.add('has-art','art-in');const ini=el.querySelector('.le-ini');if(ini)ini.textContent='';if(player&&player.id===id)miniArt(url);};
 img.src=url;
}
function miniArt(url){const m=miniEl&&miniEl.querySelector('.lm-eq');if(m){m.style.backgroundImage=url?`linear-gradient(rgba(10,12,16,.45),rgba(10,12,16,.45)),url("${url.replace(/"/g,'%22')}")`:'';m.style.backgroundSize='cover';m.style.backgroundPosition='center';}}

// ---- Promo: special amounts for a while (set by DEE RECORDS) ----
const AMT={l:40,o:200,nl:40,no:200,promo:null};
let amtLoaded=false;
let promoTimer=null;
async function loadPromo(){
 try{
  const {data,error}=await db().rpc('dee_listen_current_promo');
  if(error||!data){setTimeout(loadPromo,5000);return;}
  AMT.nl=Math.round((data.normal_listener_kobo||4000)/100);AMT.no=Math.round((data.normal_owner_kobo||20000)/100);
  AMT.promo=data.promo||null;
  AMT.l=AMT.promo?Math.round(AMT.promo.listener_kobo/100):AMT.nl;AMT.o=AMT.promo?Math.round(AMT.promo.owner_kobo/100):AMT.no;
  amtLoaded=true;
 }catch(_){}
 paintPromo();syncBadge();
}
const left=t=>{const s=Math.max(0,Math.floor((new Date(t)-Date.now())/1000));const d=Math.floor(s/86400),h=Math.floor(s%86400/3600),m=Math.floor(s%3600/60),x=s%60;return d?`${d}d ${h}h ${m}m`:h?`${h}h ${m}m ${String(x).padStart(2,'0')}s`:`${m}m ${String(x).padStart(2,'0')}s`;};
function paintPromo(){
 const box=$('lePromo'),L=$('leRuleL'),O=$('leRuleO');
 if(L)L.querySelector('b').innerHTML=AMT.promo&&AMT.l!==AMT.nl?`₦${AMT.l} <s>₦${AMT.nl}</s>`:`₦${AMT.l}`;
 /* Artists no longer earn from listens, so the artist card shows no amount. */
 [L,O].forEach(x=>x&&x.classList.toggle('promo',!!AMT.promo));
 if(!box)return;
 clearInterval(promoTimer);
 if(!AMT.promo){box.hidden=true;return;}
 box.hidden=false;box.className='le-promo';
 box.innerHTML=`<span class="le-promo-fire" aria-hidden="true">🔥</span><div><b>${esc(AMT.promo.name||'Promo')}</b><span>Listen and earn <strong>₦${AMT.l}</strong> per song</span></div><div class="le-promo-t"><small>ends in</small><b id="lePromoLeft">${left(AMT.promo.ends_at)}</b></div>`;
 promoTimer=setInterval(()=>{const el=$('lePromoLeft');if(!el){clearInterval(promoTimer);return;}if(new Date(AMT.promo.ends_at)<=new Date()){clearInterval(promoTimer);loadPromo().then(()=>{if(!$('tab-listen').hidden)load();});return;}el.textContent=left(AMT.promo.ends_at);},1000);
}

// Sort the songs: Mixed (new on top, then shuffled daily), Newest, or Most listened.
let allSongs=[],sortMode='mix';
try{const h=(location.hash||'');if(sessionStorage.getItem('deeLeSort'))sortMode=sessionStorage.getItem('deeLeSort');}catch(_){}
function paintSort(){document.querySelectorAll('#leSort [data-sort]').forEach(b=>b.classList.toggle('on',b.dataset.sort===sortMode));}
window.DeeListenEarn={stop:()=>{try{stop();}catch(_){}},links:async(r)=>{try{await loadLinks();return (linksFor(r)||{}).list||[];}catch(_){return [];}},open:(mode)=>{if(mode){sortMode=mode;try{sessionStorage.setItem('deeLeSort',mode);}catch(_){}}if(ctx()&&ctx().go)ctx().go('listen');setTimeout(()=>{if(allSongs.length&&$('leList'))drawList();},300);},openSong:(id)=>{if(!id)return;if(ctx()&&ctx().go)ctx().go('listen');let n=0;const t=setInterval(()=>{if(allSongs.some(x=>x.song_id===id)&&$('leRoot')){clearInterval(t);openDetail(id);}else if(++n>60){clearInterval(t);}},100);}};
// Song of the day + listen milestones (badges on each song)
function leBadges(r){
 const n=Number(r.listens)||0;let h='';
 if(window.__deeSOD&&String(window.__deeSOD)===String(r.song_id))h+='<span class="le-new le-sod">⭐ SONG OF THE DAY</span>';
 const m=n>=1000?'💎 1K+':n>=500?'🏆 500+':n>=100?'🔥 100+':n>=50?'⭐ 50+':n>=10?'🎉 10+':'';
 if(m)h+='<span class="le-new le-mile">'+m+'</span>';
 return h;
}
window.DeeListenEarnRedraw=()=>{try{drawList();}catch(_){}};
const albumKeyOf=r=>String(r.album_title||'').trim().toLowerCase()+'|'+String(r.artist_name||'').trim().toLowerCase();
const albumIdOf=r=>'album:'+albumKeyOf(r);
const albumTracks=id=>allSongs.filter(r=>r.album_title&&albumIdOf(r)===id).sort((a,b)=>(Number(a.track_no)||0)-(Number(b.track_no)||0)||(Date.parse(a.created_at)||0)-(Date.parse(b.created_at)||0));
// One card per album in the list; the earnings text is shown only on the album page.
function albumRow(r,i){
 const cover=artCache[r.art_id]||'';
 const hue=[...String(r.song_title||'')].reduce((a,c)=>a+c.charCodeAt(0),0)%360;
 const art=cover?`style="background-image:url('${esc(cover)}')"`:`style="--h:${hue}"`;
 const n=r.tracks.length;
 return `<div class="le-item" style="animation-delay:${Math.min(i,10)*.05}s"><button type="button" class="ln-row le-song le-album" data-le-song="${esc(r.song_id)}" data-le-title="${esc(r.song_title||'Album')}" data-le-artist="${esc(r.artist_name||'')}"><span class="ln-art le-art${cover?' has-art':' le-def'}" data-art-id="${esc(r.art_id)}" ${art}><span class="le-ini"></span></span><span class="ln-meta"><b>${esc(r.song_title)}${r._new?'<span class="le-new">NEW</span>':''}</b><span>${r.is_mine?'<span class="le-mine-tag">Your album</span> ':''}${esc(r.artist_name||'Riseroom artist')} · ${n} song${n===1?'':'s'}</span></span><span class="le-tag">Album</span><span class="ln-chev" aria-hidden="true">›</span></button></div>`;
}
// Spin card: campaigns are created in the admin Promo codes page (SQL_spin_campaigns.sql).
const fmtN=n=>Number(n||0).toLocaleString('en-NG');
const sleepMs=ms=>new Promise(res=>setTimeout(res,ms));
const FX_CSS='.le-fx{position:absolute;inset:0;pointer-events:none}.le-fx-sparkle{background-image:radial-gradient(circle,#fff 1px,transparent 1.6px);background-size:46px 46px;animation:leTw 2.4s ease-in-out infinite}.le-fx-snow{background-image:radial-gradient(circle,#fff 1.6px,transparent 2.2px);background-size:38px 38px;animation:leSnow 4s linear infinite}@keyframes leTw{0%,100%{opacity:.25}50%{opacity:1}}@keyframes leSnow{from{background-position:0 0}to{background-position:0 76px}}';
function ensureFxCss(){if(document.getElementById('leFxCss'))return;const st=document.createElement('style');st.id='leFxCss';st.textContent=FX_CSS;document.head.appendChild(st);}
function campFx(c){return ['sparkle','snow'].includes(c.banner_effect)?c.banner_effect:'none';}
function bfPopup(camp,state){
  if(camp.show_popup===false)return;
  const key='spinpop:'+camp.id+':'+(camp._uid||'anon');
  if($('leBFPop'))return;
  try{if(localStorage.getItem(key))return;}catch(_){}
  try{localStorage.setItem(key,'1');}catch(_){}
  ensureFxCss();
  const fx=campFx(camp);
  const amt=Math.round(Number(camp.prize_kobo||0)/100);
  const img=camp.banner_image_url?'<img src="'+esc(camp.banner_image_url)+'" alt="" style="display:block;width:100%;aspect-ratio:16/9;object-fit:cover">':'';
  const msg=state==='played'?'You already spun.':state==='ended'?'All the prizes have been won.':fmtN(camp.remaining)+' left';
  const btn=state==='ready'?'Spin':state==='played'?'Spun':'Ended';
  const o=document.createElement('div'); o.id='leBFPop';
  o.style.cssText='position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:20px';
  o.innerHTML='<div id="leBF" style="position:relative;width:100%;max-width:360px;background:#1e2c3b;color:#f2efe6;border-radius:18px;overflow:hidden;text-align:center;padding-bottom:16px">'+
   '<div style="position:relative">'+img+(fx!=='none'?'<div class="le-fx le-fx-'+fx+'"></div>':'')+
   '<button type="button" id="leBFPopX" aria-label="Close" style="position:absolute;top:8px;right:8px;z-index:2;width:32px;height:32px;border-radius:50%;border:0;background:rgba(0,0,0,.55);color:#fff;font-size:18px">×</button></div>'+
   '<div style="color:#d9b65d;font-size:12px;letter-spacing:.2em;margin-top:12px">'+esc(String(camp.name||'SPIN').toUpperCase())+'</div>'+
   '<div style="font-size:16px;margin:6px 14px 10px">'+esc(camp.banner_text||('Spin for a ₦'+fmtN(amt)+' bonus.'))+'</div>'+
   '<div id="leBFReel" style="font:700 30px/1 Georgia,serif;padding:12px;border-radius:12px;background:#0f1722;color:#f5e6a8;border:1px solid #c9a227;margin:8px auto;max-width:200px">💰</div>'+
   '<button type="button" id="leBFBtn" style="padding:12px 22px;border-radius:999px;border:0;background:#c9a24a;color:#17130a;font-weight:500"'+(state==='ready'?'':' disabled')+'>'+btn+'</button>'+
   '<div id="leBFMsg" style="margin-top:8px;font-size:13px;opacity:.85">'+msg+'</div>'+
   '<div><button type="button" id="leBFPopLater" style="margin-top:10px;background:none;border:0;color:#b9c2cc;font-size:13px">Cancel</button></div></div>';
  document.body.appendChild(o);
  const close=()=>o.remove();
  $('leBFPopLater').onclick=close;
  $('leBFPopX').onclick=close;
  if(state==='ready')$('leBFBtn').onclick=()=>bfSpin(camp,amt);
  o.onclick=e=>{if(e.target===o)close();};
}
async function bfSpin(camp,amt){
  const box=$('leBF')||{dataset:{}},b=$('leBFBtn')||{},m=$('leBFMsg')||{},reel=$('leBFReel')||{classList:{add(){},remove(){}}};
  box.dataset.busy='1'; b.disabled=true; m.textContent=''; reel.classList.add('spinning');
  const SYMS=['🎁','💵','🎉','⭐','🎁','💵','💰'];
  let res=null;
  Promise.resolve(db().rpc('dee_spin_campaign_play',{p_campaign:camp.id})).then(x=>{res=x;},e=>{res={error:e};});
  for(let k=0;k<36;k++){reel.textContent=SYMS[k%SYMS.length];await sleepMs(30+k*k*0.08);}
  for(let t=0;!res&&t<100;t++){reel.textContent=SYMS[Math.floor(Math.random()*SYMS.length)];await sleepMs(120);}
  reel.classList.remove('spinning'); box.dataset.busy='0';
  if(!res||res.error){m.textContent='Sign in to spin, or try again.';b.disabled=false;reel.textContent='💰';return;}
  const d=res.data||{};
  if(d.status==='won'){const w=Math.round(Number(d.amount_kobo)/100);reel.textContent='💰';reel.classList.add('won');m.textContent='You won ₦'+fmtN(w)+'. It is added to your balance.';b.textContent='Won';}
  else if(d.status==='already'){reel.textContent='🎁';m.textContent='You already spun.';b.textContent='Spun';}
  else if(d.status==='gone'){reel.textContent='🎁';m.textContent='All the prizes have been won.';b.textContent='Ended';}
  else {reel.textContent='🎁';m.textContent='This spin is closed.';b.textContent='Closed';}
}
const LATEST_TRIED=new Set();
function drawLatest(all){
  const el=$('leLatest');
  if(!el)return;
  const newest=(all||[]).filter(r=>songDate(r)!==null).sort((a,b)=>songDate(b)-songDate(a))[0]||(all||[])[0];
  if(!newest){el.hidden=true;el.innerHTML='';return;}
  const isAlb=!!newest.album_title;
  const id=isAlb?albumIdOf(newest):newest.song_id;
  const title=isAlb?newest.album_title:(newest.song_title||'Untitled');
  const base=isAlb?(albumTracks(id)[0]||newest):newest;
  const L=linksFor(base);
  const cover=isAlb?(artCache[base.song_id]||''):(artCache[base.song_id]||base.cover_url||base.artwork_url||base.cover_art_url||'');
  // Load the cover for singles too (before, only albums did, so a new single showed an empty black box).
  if(!cover&&base.song_id&&!artCache[base.song_id]&&!LATEST_TRIED.has(base.song_id)){LATEST_TRIED.add(base.song_id);loadArts([base.song_id]).then(()=>{if(artCache[base.song_id])drawLatest(allSongs);}).catch(()=>{});}
  const word=String(title).trim().split(/\s+/)[0].slice(0,12);
  el.hidden=false;
  el.innerHTML='<button type="button" class="le-latest" data-latest="'+esc(id)+'">'+
    '<span class="le-latest-bg"'+(cover?' style="background-image:url(\''+esc(cover)+'\')"':'')+'></span>'+
    (cover?'<span class="le-latest-img" style="background-image:url(\''+esc(cover)+'\')"></span>':'<span class="le-latest-img le-latest-none" aria-hidden="true">'+esc((String(title).trim()[0]||'♪').toUpperCase())+'</span>')+
    '<span class="le-latest-t"><small>'+(isAlb?'New album':'New release')+'</small><b>'+esc(title)+'</b><span>'+esc(newest.artist_name||'')+'</span></span>'+
    '</button>';
  const btn=el.querySelector('[data-latest]');
  if(btn)btn.onclick=()=>openDetail(id);
}

function drawList(){
  const all=allSongs;
  const list=sortMode==='new'?all.slice().sort((a,b)=>(Date.parse(b.created_at)||0)-(Date.parse(a.created_at)||0)):sortMode==='top'?all.slice().sort((a,b)=>(Number(b.listens)||0)-(Number(a.listens)||0)):order(all);
  if(sortMode!=='mix')list.forEach(r=>{if(sortMode==='top')r._new=r._new||false;});
  const seenAlb=new Set();
  const items=list.reduce((acc,r)=>{if(!r.album_title){acc.push(r);return acc;}const id=albumIdOf(r);if(seenAlb.has(id))return acc;seenAlb.add(id);const tr=albumTracks(id);acc.push({song_id:id,is_album:true,art_id:(tr[0]||r).song_id,song_title:r.album_title,artist_name:r.artist_name,tracks:tr,is_mine:tr.some(x=>x.is_mine),_new:tr.some(x=>x._new)});return acc;},[]);
  // Songs and albums whose artist paid for "Top of Listen & Earn" go first (rr-shop.js)
  if(window.RRBoost)try{window.RRBoost(items);}catch(_){}
  drawLatest(all);
  LAST_ORDER=items.map(r=>r.song_id);
  const left=getCount()<DAY_MAX;
  $('leList').innerHTML=items.length?items.map((r,i)=>{
   if(r.is_album)return albumRow(r,i);
   const L=linksFor(r);
   const cover=artCache[r.song_id]||r.cover_url||r.artwork_url||r.cover_art_url||'';
   const done=wasEarned(r.song_id);
   const tag=done?'<span class="le-tag off">Earned ✓</span>':left?`<span class="le-tag${AMT.promo?' promo':''}">+₦${AMT.l}</span>`:'<span class="le-tag off">Listen</span>';
   const hue=[...String(r.song_title||'')].reduce((a,c)=>a+c.charCodeAt(0),0)%360;
   const art=cover?`style="background-image:url('${esc(cover)}')"`:`style="--h:${hue}"`;
   const isOn=player&&player.id===r.song_id;
   const chips=L.list.length||L.page?`<div class="le-links">${L.list.map(([l,u])=>`<a href="${esc(u)}" target="_blank" rel="noopener">${esc(l)}</a>`).join('')}${L.page?`<a class="all" href="${esc(L.page)}" target="_blank" rel="noopener">All links \u2192</a>`:''}</div>`:'';
   return `<div class="le-item" style="animation-delay:${Math.min(i,10)*.05}s"><button type="button" class="ln-row le-song${isOn?' on':''}" data-le-song="${esc(r.song_id)}" data-le-title="${esc(r.song_title||'Song')}" data-le-artist="${esc(r.artist_name||'')}"><span class="ln-art le-art${cover?' has-art':' le-def'}" data-art-id="${esc(r.song_id)}" ${art}><span class="le-ini"></span></span><span class="ln-meta"><b>${esc(r.song_title)}${r._new?'<span class="le-new">NEW</span>':''}${leBadges(r)}</b><span>${r.is_mine?'<span class="le-mine-tag">Your song</span> ':''}${esc(r.artist_name||'Riseroom artist')}${r.genre?' \u00b7 '+esc(r.genre):''}${Number(r.listens)>0?' \u00b7 '+Number(r.listens)+(Number(r.listens)===1?' listen':' listens'):''}</span></span>${tag}<span class="ln-chev" aria-hidden="true">›</span></button></div>`;

  }).join(''):'<p class="p-muted">No approved songs here yet. Songs show here once DEE RECORDS approves them and adds them to the public releases feed.</p>';
  $('leList').querySelectorAll('[data-le-song]').forEach(b=>b.addEventListener('click',()=>openDetail(b.dataset.leSong)));
  loadArts(allSongs.map(r=>r.song_id));
  paintSort();
}


// ---- Release page inside the artist portal: same layout as the listener, with this artist's own links ----
// Album page: the tracks in order. Each track counts as its own song; the next track starts when one finishes.
function playAlbumFrom(tracks,i){
 if(i>=tracks.length)return;
 const t=tracks[i];
 const btn=document.querySelector('#leDetail .le-track[data-le-song="'+t.song_id+'"]');
 if(!btn)return;
 play(btn,()=>playAlbumFrom(tracks,i+1));
}
// Album like: likes are stored per song. The button shows the total across the tracks and likes or unlikes all of them.
async function wireAlbumLike(tracks){
 const lb=$('leDLike'); if(!lb||!db())return;
 let shown={liked:false,total:0};
 const paint=(liked,total)=>{shown={liked,total};lb.dataset.liked=liked?'1':'0';lb.innerHTML=(liked?'♥':'♡')+' Favourite · <span id="leDLikeN">'+total+'</span>';};
 const stats=await Promise.all(tracks.map(t=>Promise.resolve(db().rpc('dee_song_like_stats',{p_song:String(t.song_id)})).then(r=>{if(r.error)console.warn('like stats',r.error);return r.data||{};}).catch(e=>{console.warn('like stats',e);return {};})));
 // People, not likes: one person who likes the album counts once (needs dee_album_like_stats; else the biggest song count)
 const people=async(fallback)=>{try{const r=await db().rpc('dee_album_like_stats',{p_songs:tracks.map(t=>String(t.song_id))});if(!r.error&&r.data)return Number(r.data.people||0);}catch(_){}return fallback;};
 paint(stats.length>0&&stats.every(s=>s.liked),await people(stats.reduce((a,s)=>Math.max(a,Number(s.total||0)),0)));
 lb.setAttribute('aria-label','Like this album');lb.title='People who like this album';
 lb.onclick=async()=>{
   const want=lb.dataset.liked!=='1';lb.disabled=true;
   const res=await Promise.all(tracks.map(t=>Promise.resolve(db().rpc('dee_song_toggle_like',{p_song:String(t.song_id),p_like:want})).catch(e=>({error:e}))));
   lb.disabled=false;
   const bad=res.find(r=>r.error);
   if(bad){console.warn('album like',bad.error);lb.textContent='Sign in to like';setTimeout(()=>paint(shown.liked,shown.total),2000);return;}
   const after=res.map(r=>r.data||{});
   paint(after.length>0&&after.every(s=>s.liked),await people(after.reduce((a,s)=>Math.max(a,Number(s.total||0)),0)));
 };
}
// Streaming and social link icons, shared by the song page and the album page
function leLinkRow(r){
 const L=linksFor(r)||{};
const SOC_ICONS={instagram:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/></svg>',spotify:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M7 10c3-1 7-1 10 1M7.5 13.5c2.5-.8 5.5-.6 7.5.7M6.5 16.5c2-.6 4.5-.4 6 .5"/></svg>',apple:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/></svg>',audiomack:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 18V6l8 6-8 6z"/><path d="M13 18V6l7 6-7 6z"/></svg>',youtube:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14" rx="4"/><path d="M10 9.5v5l4.5-2.5z" fill="currentColor"/></svg>'};
 const SOC=(()=>{let v=r.social_links;if(typeof v==='string'){try{v=JSON.parse(v)}catch(_){v=[]}}return(Array.isArray(v)?v:[]).filter(x=>x&&SOC_ICONS[x.type]&&safeUrl(x.url)).slice(0,3);})();
 const PLAT_ICON=l=>/spotify/i.test(l)?SOC_ICONS.spotify:/apple/i.test(l)?SOC_ICONS.apple:/audiomack/i.test(l)?SOC_ICONS.audiomack:/youtube/i.test(l)&&!/music/i.test(l)?SOC_ICONS.youtube:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/></svg>';
 const platRow=(L.list||[]).map(([l,u])=>{const h=safeUrl(u);return h?'<a class="le-soc-i" href="'+esc(h)+'" target="_blank" rel="noopener" aria-label="'+esc(l)+'" title="'+esc(l)+'">'+PLAT_ICON(l)+'</a>':'';}).join('');
 const allRow=SOC.map(x=>'<a class="le-soc-i" href="'+esc(safeUrl(x.url))+'" target="_blank" rel="noopener" aria-label="'+esc(x.type)+' link">'+SOC_ICONS[x.type]+'</a>').join('')+platRow;
 const socRow='';const LE_FULL=[['spotify','Spotify'],['audiomack','Audiomack'],['youtube','YouTube']];const LE_URLS={};SOC.forEach(x=>{if(x&&x.type)LE_URLS[x.type]=safeUrl(x.url);});(L.list||[]).forEach(([l,u])=>{const k=/spotify/i.test(l)?'spotify':/audiomack/i.test(l)?'audiomack':(/youtube/i.test(l)&&!/music/i.test(l))?'youtube':/apple/i.test(l)?'apple':'';if(k&&!LE_URLS[k])LE_URLS[k]=safeUrl(u);});const LE_BRAND={spotify:'#1DB954',audiomack:'#FFA200',youtube:'#FF0000'};
if(r.spotify_url)LE_URLS.spotify=safeUrl(r.spotify_url);if(r.audiomack_url)LE_URLS.audiomack=safeUrl(r.audiomack_url);if(r.youtube_url)LE_URLS.youtube=safeUrl(r.youtube_url);
const fullRow='<div class="le-soc le-soc-full" style="display:flex;justify-content:center;gap:18px;margin:12px 0;width:100%">'+LE_FULL.map(([k,n])=>LE_URLS[k]?'<a class="le-soc-i" style="display:inline-flex;align-items:center;justify-content:center;width:56px;height:56px;border-radius:999px;border:1px solid '+LE_BRAND[k]+';background:rgba(255,255,255,.06);color:'+LE_BRAND[k]+';text-decoration:none" href="'+esc(LE_URLS[k])+'" target="_blank" rel="noopener" aria-label="'+n+'">'+SOC_ICONS[k].replace('width="18" height="18"','width="28" height="28"')+'</a>':'<span class="le-soc-i" style="display:inline-flex;align-items:center;justify-content:center;width:56px;height:56px;border-radius:999px;border:1px solid #c9a227;background:rgba(245,197,66,.14);color:#f5e6a8;text-decoration:none;opacity:.35" aria-label="'+n+' not added">'+SOC_ICONS[k].replace('width="18" height="18"','width="28" height="28"')+'</span>').join('')+'</div>';
 return fullRow;
}
function openAlbum(id){
 const tracks=albumTracks(id);
 const root=$('leRoot');if(!root||!tracks.length)return;
 DETAIL_ID=id;
 const first=tracks[0];
 const albumTitle=first.album_title||'Album';
 const cover=artCache[first.song_id]||first.cover_url||first.artwork_url||first.cover_art_url||'';
 const hue=[...albumTitle].reduce((a,c)=>a+c.charCodeAt(0),0)%360;
 let d=$('leDetail');
 if(!d){d=document.createElement('div');d.id='leDetail';d.className='ln-detail';root.insertBefore(d,root.firstChild);}d.dataset.album=id;
 swipeNav(d,stepSong);
 const bgStyle=cover?"background-image:url('"+esc(cover)+"')":"--h:"+hue;
 const rows=tracks.map((t,i)=>'<button type="button" class="le-track" data-le-song="'+esc(t.song_id)+'" data-le-title="'+esc(t.song_title||'Track')+'" data-le-artist="'+esc(t.artist_name||'')+'"><span class="le-tn">'+(i+1)+'</span><span class="le-tt"><b>'+esc(t.song_title||'Untitled')+'</b><span class="le-state">'+(wasEarned(t.song_id)?'Earned ✓':'')+'</span></span><span class="le-tp" aria-hidden="true">▶</span></button>').join('');
 d.innerHTML='<div class="ln-dtop"><button type="button" class="ln-back" id="leDBack">← Back</button><span class="ln-dtop-t">Album</span><button type="button" class="ln-dshare" id="leDShare" aria-label="Share this album"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12"/><path d="M7 8l5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg></button></div>'+
  '<div class="ln-dcard"><div class="ln-dpp"><button type="button" class="ln-dplay" id="leDPlayAll" aria-label="Play album" style="width:60px;height:60px;min-width:60px;border-radius:50%;border:0;padding:0;margin:0;display:flex;align-items:center;justify-content:center;background:#f5c542;color:#17130a;font-size:22px;line-height:1;flex:0 0 60px;cursor:pointer">▶</button><button type="button" class="ln-dlike" id="leDLike" aria-label="Like this album" style="margin-left:8px;padding:12px 20px;min-width:76px;border-radius:999px;border:1px solid #c9a227;background:rgba(245,197,66,.14);color:#f5e6a8;font-weight:800;font-size:17px;white-space:nowrap">♡ Favourite · <span id="leDLikeN">0</span></button></div>'+
  '<p class="ln-dearn">You earn ₦'+AMT.l+' per 60-second listen</p><small id="leDStatus" hidden style="display:block;margin-top:6px;color:#d9b65d"></small></div>'+
  '<div class="ln-dcover'+(cover?' has-art':'')+'" style="'+bgStyle+'"></div>'+
  '<div class="le-dname-small" style="text-align:center;font-size:14px;opacity:.85;margin:8px 0 2px">'+esc(first.artist_name||'')+' · '+esc(albumTitle)+'</div>'+
  (()=>{try{
    // Album links are saved under the album title; fall back to any track that has links
    const cand=[Object.assign({},first,{song_title:albumTitle})].concat(tracks);
    const pick=cand.find(t=>{const L=linksFor(t)||{};return (L.list||[]).length||t.spotify_url||t.audiomack_url||t.youtube_url||t.social_links;})||cand[0];
    return leLinkRow(Object.assign({},first,pick,{social_links:pick.social_links||first.social_links}));
  }catch(_){return '';}})()+
  '<div class="le-tracks">'+rows+'</div>';
 d.querySelectorAll('.le-track').forEach((b,i)=>b.addEventListener('click',e=>{
   if(e.target.closest('.le-tp')){playAlbumFrom(tracks,i);return;}
   window.__rrAlbumBack=id;openDetail(tracks[i].song_id);   // its own release page; Back returns to the album
 }));
 $('leDPlayAll').onclick=()=>{if(player&&tracks.some(t=>t.song_id===player.id)){if(player.audio.paused){player.audio.play().catch(()=>{});}else player.audio.pause();syncPP();return;}playAlbumFrom(tracks,0);};
 $('leDBack').onclick=closeDetail;
 $('leDShare').onclick=async()=>{const b=$('leDShare');const url=location.href;const title=albumTitle+' · '+(first.artist_name||'Riseroom');try{if(navigator.share){await navigator.share({title,text:title,url});return;}await navigator.clipboard.writeText(url);b.dataset.done='1';setTimeout(()=>{delete b.dataset.done;},1500);}catch(_){}};
 wireAlbumLike(tracks);
 if(window.DeeSongComments)try{window.DeeSongComments.mount(d,id);}catch(_){}
 $('leDBack').onclick=closeDetail;
 d.hidden=false;root.classList.add('le-detail-open');document.body.classList.add('le-release-open');document.getElementById('tab-listen')?.classList.add('le-in-release');
 scrollTopAll();
}
let DETAIL_ID=null;
function openDetail(id){if(String(id).startsWith('album:')){openAlbum(id);return;}
 const r=allSongs.find(x=>x.song_id===id);if(!r)return;
 const root=$('leRoot');if(!root)return;
 DETAIL_ID=id;try{const u=new URL(location.href);u.searchParams.set('song',id);history.replaceState(null,'',u);}catch(_){}
 const L=linksFor(r);
 const cover=artCache[id]||r.cover_url||r.artwork_url||r.cover_art_url||'';
 const hue=[...String(r.song_title||'')].reduce((a,c)=>a+c.charCodeAt(0),0)%360;
 let d=$('leDetail');
 if(!d){d=document.createElement('div');d.id='leDetail';d.className='ln-detail';root.insertBefore(d,root.firstChild);}d.dataset.album='';
 swipeNav(d,stepSong);
 const bgStyle=cover?"background-image:url('"+esc(cover)+"')":"--h:"+hue;
const SOC_ICONS={instagram:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/></svg>',spotify:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M7 10c3-1 7-1 10 1M7.5 13.5c2.5-.8 5.5-.6 7.5.7M6.5 16.5c2-.6 4.5-.4 6 .5"/></svg>',apple:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/></svg>',audiomack:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 18V6l8 6-8 6z"/><path d="M13 18V6l7 6-7 6z"/></svg>',youtube:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14" rx="4"/><path d="M10 9.5v5l4.5-2.5z" fill="currentColor"/></svg>'};
 const SOC=(()=>{let v=r.social_links;if(typeof v==='string'){try{v=JSON.parse(v)}catch(_){v=[]}}return(Array.isArray(v)?v:[]).filter(x=>x&&SOC_ICONS[x.type]&&safeUrl(x.url)).slice(0,3);})();
 const PLAT_ICON=l=>/spotify/i.test(l)?SOC_ICONS.spotify:/apple/i.test(l)?SOC_ICONS.apple:/audiomack/i.test(l)?SOC_ICONS.audiomack:/youtube/i.test(l)&&!/music/i.test(l)?SOC_ICONS.youtube:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/></svg>';
 const platRow=(L.list||[]).map(([l,u])=>{const h=safeUrl(u);return h?'<a class="le-soc-i" href="'+esc(h)+'" target="_blank" rel="noopener" aria-label="'+esc(l)+'" title="'+esc(l)+'">'+PLAT_ICON(l)+'</a>':'';}).join('');
 const allRow=SOC.map(x=>'<a class="le-soc-i" href="'+esc(safeUrl(x.url))+'" target="_blank" rel="noopener" aria-label="'+esc(x.type)+' link">'+SOC_ICONS[x.type]+'</a>').join('')+platRow;
 const socRow='';const LE_FULL=[['spotify','Spotify'],['audiomack','Audiomack'],['youtube','YouTube']];const LE_URLS={};SOC.forEach(x=>{if(x&&x.type)LE_URLS[x.type]=safeUrl(x.url);});(L.list||[]).forEach(([l,u])=>{const k=/spotify/i.test(l)?'spotify':/audiomack/i.test(l)?'audiomack':(/youtube/i.test(l)&&!/music/i.test(l))?'youtube':/apple/i.test(l)?'apple':'';if(k&&!LE_URLS[k])LE_URLS[k]=safeUrl(u);});const LE_BRAND={spotify:'#1DB954',audiomack:'#FFA200',youtube:'#FF0000'};
if(r.spotify_url)LE_URLS.spotify=safeUrl(r.spotify_url);if(r.audiomack_url)LE_URLS.audiomack=safeUrl(r.audiomack_url);if(r.youtube_url)LE_URLS.youtube=safeUrl(r.youtube_url);
const fullRow='<div class="le-soc le-soc-full" style="display:flex;justify-content:center;gap:18px;margin:12px 0;width:100%">'+LE_FULL.map(([k,n])=>LE_URLS[k]?'<a class="le-soc-i" style="display:inline-flex;align-items:center;justify-content:center;width:56px;height:56px;border-radius:999px;border:1px solid '+LE_BRAND[k]+';background:rgba(255,255,255,.06);color:'+LE_BRAND[k]+';text-decoration:none" href="'+esc(LE_URLS[k])+'" target="_blank" rel="noopener" aria-label="'+n+'">'+SOC_ICONS[k].replace('width="18" height="18"','width="28" height="28"')+'</a>':'<span class="le-soc-i" style="display:inline-flex;align-items:center;justify-content:center;width:56px;height:56px;border-radius:999px;border:1px solid #c9a227;background:rgba(245,197,66,.14);color:#f5e6a8;text-decoration:none;opacity:.35" aria-label="'+n+' not added">'+SOC_ICONS[k].replace('width="18" height="18"','width="28" height="28"')+'</span>').join('')+'</div>';
 d.innerHTML='<div class="ln-dtop"><button type="button" class="ln-back" id="leDBack">← Back</button><span class="ln-dtop-t">Release</span><button type="button" class="ln-dshare" id="leDShare" aria-label="Share this release"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12"/><path d="M7 8l5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg></button></div>'+
  '<div class="ln-dcard"><div class="ln-dpp"><button type="button" class="ln-dplay" id="leDPlay" aria-label="Play">▶</button><button type="button" class="ln-dlike" id="leDLike" aria-label="Like this song" style="margin-left:8px;padding:12px 20px;min-width:76px;border-radius:999px;border:1px solid #c9a227;background:rgba(245,197,66,.14);color:#f5e6a8;font-weight:800;font-size:17px;white-space:nowrap">♡ Favourite · <span id="leDLikeN">0</span></button>'+
  '<div class="ln-dtxt"><small id="leDStatus" hidden>'+(wasEarned(id)?'Earned ✓':'Not started')+'</small>'+socRow+'</div></div>'+
  '<p class="ln-dearn">You earn ₦'+AMT.l+' per 60-second listen</p></div>'+
  '<div class="ln-dcover'+(cover?' has-art':'')+'" style="'+bgStyle+'"></div>'+
  '<div class="le-dname-small" style="text-align:center;font-size:14px;opacity:.85;margin:8px 0 2px">'+esc(r.artist_name||'')+' · '+esc(r.song_title||'')+'</div>'+
    fullRow+'<div class="ln-dwave" aria-hidden="true">'+WAVE+'</div>'+
""; 
 const pb=$('leDPlay');pb.dataset.leSong=id;pb.dataset.leTitle=r.song_title||'';pb.dataset.leArtist=r.artist_name||'';syncPP();
 pb.onclick=()=>play(pb);
 const lb=$('leDLike');
 const paintLike=(st)=>{ if(!st||!lb) return; lb.dataset.liked=st.liked?'1':'0'; lb.innerHTML=(st.liked?'♥':'♡')+' Favourite · <span id="leDLikeN">'+Number(st.total||0)+'</span>'; };
 if(lb){ Promise.resolve(db()&&db().rpc('dee_song_like_stats',{p_song:String(id)})).then(r=>{ if(r&&r.data) paintLike(r.data); }).catch(()=>{}); 
   lb.onclick=async()=>{ const want=lb.dataset.liked!=='1'; lb.disabled=true; const r=await db().rpc('dee_song_toggle_like',{p_song:String(id),p_like:want}); lb.disabled=false; if(r.error){ lb.title='Sign in to like songs'; return; } paintLike(r.data); if(want&&window.RRSpend&&window.RRSpend.toast)window.RRSpend.toast('♥ Saved to your favourites'); }; }
 $('leDBack').onclick=closeDetail;if(window.DeeSongComments)window.DeeSongComments.mount(d,id);
 $('leDShare').onclick=async()=>{const b=$('leDShare');const url=location.href;const title=(r.song_title||'Song')+' · '+(r.artist_name||'Riseroom');try{if(navigator.share){await navigator.share({title,text:title,url});return;}await navigator.clipboard.writeText(url);b.dataset.done='1';setTimeout(()=>{delete b.dataset.done;},1500);}catch(_){}};
 d.hidden=false;root.classList.add('le-detail-open');document.body.classList.add('le-release-open');document.getElementById('tab-listen')?.classList.add('le-in-release');
 scrollTopAll();
}
function closeDetail(){if(window.__rrAlbumBack&&DETAIL_ID&&!String(DETAIL_ID).startsWith('album:')){const a=window.__rrAlbumBack;window.__rrAlbumBack=null;openAlbum(a);scrollTopAll();return;}window.__rrAlbumBack=null;const RT=window.__deeReturn;window.__deeReturn=null;const backTo=RT&&RT.id===String(DETAIL_ID)?RT.tab:null;DETAIL_ID=null;try{const u=new URL(location.href);u.searchParams.delete('song');history.replaceState(null,'',u);}catch(_){}const root=$('leRoot');if(root)root.classList.remove('le-detail-open');const dd=$('leDetail');if(dd)dd.hidden=true;document.body.classList.remove('le-release-open');document.getElementById('tab-listen')?.classList.remove('le-in-release');scrollTopAll();if(backTo&&ctx()&&ctx().go)ctx().go(backTo);}
// The portal may scroll inside a container, not the window, so reset every scrolling parent too.
const WAVE=Array.from({length:32},(_,i)=>`<i style="height:${8+((i*37)%26)}px"></i>`).join('');
function TAGS(r){return [r.genre,'60s to earn','₦'+AMT.l+' for you'].filter(Boolean).map(t=>'<span>'+esc(t)+'</span>').join('');}
let LAST_ORDER=[];
// Swipe left or right on the release page to move through the songs in list order.
function swipeNav(el,go){if(el._swipe)return;el._swipe=1;let sx=0,sy=0;el.addEventListener('touchstart',e=>{sx=e.touches[0].clientX;sy=e.touches[0].clientY;},{passive:true});el.addEventListener('touchend',e=>{const t=e.changedTouches[0],dx=t.clientX-sx,dy=t.clientY-sy;if(Math.abs(dx)>60&&Math.abs(dx)>Math.abs(dy)*1.5)go(dx<0?1:-1);},{passive:true});}
function stepSong(dir){const i=LAST_ORDER.indexOf(DETAIL_ID),j=i+dir;if(i<0||j<0||j>=LAST_ORDER.length)return;openDetail(LAST_ORDER[j]);}
function scrollTopAll(){
 const go=()=>{
  let n=document.getElementById('leRoot');
  while(n){if(n.scrollTop)n.scrollTop=0;n=n.parentElement;}
  document.querySelectorAll('.ap-main,.ap-content,.ap-shell,main,#leDetail').forEach(x=>{if(x.scrollTop)x.scrollTop=0;});
  try{window.scrollTo(0,0);}catch(_){}
  if(document.scrollingElement)document.scrollingElement.scrollTop=0;
  if(document.documentElement)document.documentElement.scrollTop=0;
  if(document.body)document.body.scrollTop=0;
 };
 go();requestAnimationFrame(go);setTimeout(go,60);setTimeout(go,250);
}
(function(){const st=document.createElement('style');st.textContent='#leDetail{display:none}.le-detail-open>#leDetail{display:block}.le-detail-open>*:not(#leDetail){display:none!important}.le-row .ln-chev{margin-left:auto;color:#9ca2ad;font-size:22px;line-height:1}.le-row{width:100%;text-align:left}';document.head.appendChild(st);})();

// Songs played in the Music Community room count as listens too (needs SQL_room_plays.sql; skipped until then).
async function addRoomPlays(rows,field,which){
 const ids=(rows||[]).map(r=>r&&r.song_id).filter(Boolean).map(String);
 if(!ids.length||!db())return false;
 try{const {data,error}=await db().rpc('dee_room_play_counts',{p_songs:ids});if(error||!Array.isArray(data))return false;
  const m={};data.forEach(x=>{m[String(x.song_id)]=x;});
  rows.forEach(r=>{const x=r&&m[String(r.song_id)];if(x)r[field]=Number(r[field]||0)+Number(x[which]||0);});
  return data.length>0;}catch(_){return false;}
}
let loading=false;
async function load(){
 const root=$('leRoot');
 if(!root||!db()||loading)return;
 loading=true;
 root.innerHTML=`<div class="le-top">
  <div id="leLatest" hidden></div>
  <div class="le-hero"><small>Today</small><div class="le-dots" id="leDots"></div><div id="leToday" class="p-small"></div></div>
  <div class="le-rules">
   <div class="le-rule" id="leRuleL"><b>₦${AMT.l}</b><span>for you for each song you listen to · <span id="leDayMax">${DAY_MAX}</span> songs a day</span></div>
   <div class="le-rule" id="leRuleO"><b>Artists</b><span>get real listeners for their approved songs</span></div>
  </div></div>
  <div id="lePromo" hidden></div>
  <div id="leBoard" hidden><p class="le-h" id="leBoardH">Today\u2019s leaderboard</p><div class="p-card le-board"><div class="le-btabs le-period" id="lePeriod"><button type="button" class="on" data-lp="today">Today</button><button type="button" data-lp="week">This week 🏆</button></div><div class="le-btabs"><button type="button" class="on" data-lb="songs">Top songs</button><button type="button" data-lb="artists">Top artists</button><button type="button" data-lb="listeners">Top listeners</button></div><div id="leBoardList"></div><p class="p-small" id="leMe" style="margin:10px 0 0"></p><p class="p-small" id="leResets" style="margin:4px 0 0;opacity:.6">Resets at midnight.</p></div></div>
  <div class="le-h le-h-row"><span>Approved songs</span><span class="le-sort" id="leSort"><button type="button" data-sort="mix">For you</button><button type="button" data-sort="new">Newest</button><button type="button" data-sort="top">Most listened</button></span></div><div id="leList"><p class="p-muted">Loading songs…</p></div>
  <p class="le-h">Your approved songs</p><div class="p-card le-mine" id="leMine"><p class="p-muted">Loading…</p></div>
  <p class="p-small" style="margin-top:12px">Earnings go straight into your <button type="button" class="ah-link" data-le-go="wallet" style="background:none;border:0;color:#d9b65d;padding:0;font:inherit;text-decoration:underline;cursor:pointer">Wallet</button>, and you can withdraw from <span id="leMinWd">₦1,000</span>. <a href="artist-rules.html">Read the rules</a>.</p>`;
 paintProgress();
 db().rpc('dee_my_limits').then(r=>{const m=Number(r&&r.data&&r.data.listen_max);if(m>0&&m<=20&&m!==DAY_MAX){DAY_MAX=m;const e=$('leDayMax');if(e)e.textContent=m;paintProgress();syncBadge();}}).catch(()=>{});
 // The minimum withdrawal comes from the server, the same number the Wallet uses.
 db().rpc('dee_my_earnings').then(r=>{const k=Number(r&&r.data&&r.data.min_withdraw_kobo);const el=document.getElementById('leMinWd');if(el&&k>0)el.textContent='\u20a6'+(k/100).toLocaleString('en-NG');}).catch(()=>{});
 const promoP=loadPromo().then(()=>{if(allSongs.length)drawList();}).catch(()=>{});
 root.querySelector('[data-le-go]').addEventListener('click',()=>ctx()&&ctx().go&&ctx().go('wallet'));
 root.querySelectorAll('[data-lb]').forEach(b=>b.addEventListener('click',()=>{lbTab=b.dataset.lb;lbAll=false;root.querySelectorAll('[data-lb]').forEach(x=>x.classList.toggle('on',x===b));paintBoard();}));
 root.querySelectorAll('[data-lp]').forEach(b=>b.addEventListener('click',()=>{lbPeriod=b.dataset.lp;lbAll=false;root.querySelectorAll('[data-lp]').forEach(x=>x.classList.toggle('on',x===b));loadBoard();}));
 loadBoard();
 const statsP=db().rpc('dee_artist_song_stats');
 root.querySelectorAll('#leSort [data-sort]').forEach(b=>b.addEventListener('click',()=>{sortMode=b.dataset.sort;try{sessionStorage.setItem('deeLeSort',sortMode);}catch(_){}drawList();}));paintSort();
 try{const c=JSON.parse(sessionStorage.getItem('deeLeRows')||'null');if(Array.isArray(c)&&c.length){allSongs=c;drawList();}}catch(_){}
 try{
  const relP=db().rpc('dee_community_releases',{p_limit:200});
  const linkP=loadLinks();
  const {data:rows,error}=await relP;
  if(error)throw error;
  // Every approved song once: drop any repeat of the same song ID.
  const seenSongs=new Set();
  allSongs=(rows||[]).filter(r=>{if(!r||!r.song_id||seenSongs.has(r.song_id))return false;seenSongs.add(r.song_id);return true;});
  try{sessionStorage.setItem('deeLeRows',JSON.stringify(allSongs));}catch(_){}
  drawList();
  {const base=allSongs;addRoomPlays(base,'listens','total').then(ok=>{if(ok&&allSongs===base)drawList();});}
  try{const sid=new URL(location.href).searchParams.get('song');if(sid&&allSongs.some(x=>x.song_id===sid)&&!DETAIL_ID)openDetail(sid);}catch(_){}
  linkP.then(()=>drawList()).catch(()=>{});
 }catch(e){$('leList').innerHTML='<p class="p-status">Could not load songs right now. Pull down to refresh or try again shortly.</p>';}
 try{
  const {data:songs,error}=await statsP;
  if(error)throw error;
  if(songs&&songs.length)await addRoomPlays(songs,'listens_7d','week');
  if(songs&&songs.length){
   const total=songs.reduce((a,x)=>a+Number(x.earned_kobo||0),0);
   const week=songs.reduce((a,x)=>a+Number(x.listens_7d||0),0);
   const sorted=songs.slice().sort((a,b)=>(Number(b.listens_7d||0)-Number(a.listens_7d||0))||(Number(b.earned_kobo||0)-Number(a.earned_kobo||0)));
   const SHOW=3;
   const row=x=>`<div class="le-row"><span class="le-rt"><b>${esc(x.song_title)}</b><span class="p-small">${Number(x.listens_7d||0)} this week</span></span><strong style="color:#7fd99a">${naira(x.earned_kobo)}</strong></div>`;
   $('leMine').innerHTML=`<div class="le-sum"><div><b>${songs.length}</b><span>songs</span></div><div><b>${week}</b><span>listens this week</span></div><div><b style="color:#7fd99a">${naira(total)}</b><span>earned</span></div></div>`+
    sorted.slice(0,SHOW).map(row).join('')+
    (sorted.length>SHOW?`<div id="leMore" hidden>${sorted.slice(SHOW).map(row).join('')}</div><button type="button" class="le-more" id="leMoreBtn">Show all ${sorted.length} songs</button>`:'');
   const mb=$('leMoreBtn');
   if(mb)mb.addEventListener('click',()=>{const m=$('leMore');m.hidden=!m.hidden;mb.textContent=m.hidden?`Show all ${sorted.length} songs`:'Show less';});
  }else{
   $('leMine').innerHTML='<p class="p-muted" style="margin:0">No approved songs yet. <button type="button" data-le-go2="submit" style="background:none;border:0;color:#d9b65d;padding:0;font:inherit;text-decoration:underline;cursor:pointer">Submit music</button> to get a song approved, then real listeners are paid to play it in its promo campaign.</p>';
  }
  const s=$('leMine').querySelector('[data-le-go2]');if(s)s.addEventListener('click',()=>ctx()&&ctx().go&&ctx().go('submit'));
 }catch(_){$('leMine').innerHTML='<p class="p-muted" style="margin:0">Could not load your songs right now.</p>';}
 loading=false;
}

// Load when the tab opens; stop playback when the artist leaves it.
function watch(){
 const tab=$('tab-listen');
 if(!tab)return;
 new MutationObserver(()=>{if(!tab.hidden)load();}).observe(tab,{attributes:true,attributeFilter:['hidden']});
 if(!tab.hidden){const w=setInterval(()=>{if(db()){clearInterval(w);load();}},300);setTimeout(()=>clearInterval(w),15000);}
}
syncBadge();
setInterval(syncBadge,1000);
{const w=setInterval(()=>{if(db()){clearInterval(w);loadPromo();}},500);setTimeout(()=>clearInterval(w),15000);}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',watch);else watch();

// Pop-up on login: shows once per sign-in session when an active campaign has the pop-up turned on in admin.
(function spinLoginPopup(){
  let cx=null;
  let busy=false;
  async function check(){
    if(busy)return;
    busy=true;
    try{
      if(!cx){for(let i=0;i<80&&!cx;i++){cx=window.DeePortalCtx&&window.DeePortalCtx.db?window.DeePortalCtx:null;if(!cx)await sleepMs(250);}}
      if(!cx)return;
      const {data:sess}=await cx.db.auth.getSession();
      if(!sess||!sess.session)return;
      // Wait until the portal has finished loading before showing anything.
      if(document.readyState!=='complete')await new Promise(res=>window.addEventListener('load',res,{once:true}));
      for(let i=0;i<160&&!(cx.account&&cx.account.id);i++)await sleepMs(250);
      if(!(cx.account&&cx.account.id))return;
      await sleepMs(1200);
      const r=await cx.db.rpc('dee_spin_campaigns_active');
      const camp=!r.error&&Array.isArray(r.data)&&r.data.length?r.data[0]:null;
      if(!camp)return;
      const state=camp.played?'played':(Number(camp.remaining)<=0?'ended':'ready');
      camp._uid=sess.session.user.id;
      console.info('[spin popup]',camp.name,state);
      bfPopup(camp,state);
    }catch(_){}
    finally{busy=false;}
  }
  check();
  (async()=>{
    for(let i=0;i<80&&!(window.DeePortalCtx&&window.DeePortalCtx.db);i++)await sleepMs(250);
    const c=window.DeePortalCtx&&window.DeePortalCtx.db;
    if(c&&c.auth&&c.auth.onAuthStateChange){
      c.auth.onAuthStateChange((ev,sess)=>{
        const clearPops=(uid)=>{try{Object.keys(localStorage).filter(k=>k.indexOf('spinpop:')===0&&(!uid||k.endsWith(':'+uid))).forEach(k=>localStorage.removeItem(k));}catch(_){}};
        if(ev==='SIGNED_OUT')clearPops(null);
        if(ev==='SIGNED_IN'&&sess&&sess.user){setTimeout(check,400);}
        else if(ev==='INITIAL_SESSION')setTimeout(check,400);
      });
    }
  })();
})();
})();
