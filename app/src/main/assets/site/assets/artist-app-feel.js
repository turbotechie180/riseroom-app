/* Riseroom artist portal: haptics only (no new animations, the portal stays calm for daily use).
   Android phones get a short buzz; iPhones (iOS 18+ Safari) get the light system tick. Taps only, never while scrolling. */
(()=>{
  if(window.__rrHaptics)return; window.__rrHaptics=1;
  const ios=/iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  const canVibrate=typeof navigator.vibrate==='function';
  if(!canVibrate&&!ios)return;
  let last=0;
  const buzz=ms=>{
    const now=Date.now(); if(now-last<60)return; last=now;
    if(canVibrate){try{navigator.vibrate(ms);}catch(_){}return;}
    // Safari has no vibrate(); flipping a hidden switch control during a tap plays the system tick.
    try{const l=document.createElement('label');l.setAttribute('aria-hidden','true');l.style.display='none';
      const c=document.createElement('input');c.type='checkbox';c.setAttribute('switch','');l.appendChild(c);
      document.head.appendChild(l);l.click();l.remove();}catch(_){}
  };
  window.rrBuzz=buzz;
  document.addEventListener('click',e=>{
    if(!e.isTrusted||!e.target||!e.target.closest)return;
    const b=e.target.closest('button,a[href],[role=button],[role=tab],summary,select,input[type=checkbox],input[type=radio],input[type=submit],label[for]');
    if(!b||b.disabled||b.getAttribute('aria-disabled')==='true')return;
    if(b.matches('button.p-btn.primary,button[type=submit],input[type=submit],.p-btn.primary'))buzz(14);
    else if(b.closest('.artist-bottom-dock'))buzz(10);
    else buzz(8);
  },{capture:true,passive:true});
})();
