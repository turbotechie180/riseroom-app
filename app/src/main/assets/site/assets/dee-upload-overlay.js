/* DEE RECORDS: one upload screen for every upload on the site.
   Shows a full-screen "Uploading your files…" panel while files upload, then "Opening secure payment…"
   until the page moves to Flutterwave. Other scripts can call it directly:
     DeeUploadOverlay.show('Uploading your files…', 'Keep this page open.')
     DeeUploadOverlay.progress(0-100 or null for moving bar)
     DeeUploadOverlay.hide()
   It also watches status messages (role="status" / .p-status) so older forms get it automatically. */
(()=>{
 if(window.DeeUploadOverlay)return;
 const css=document.createElement('style');
 css.textContent=`#deeUpOv{position:fixed;inset:0;z-index:2147483600;display:none;place-items:center;padding:24px;background:rgba(6,7,9,.9);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);color:#f6f5f1;text-align:center;font-family:inherit}
 #deeUpOv.on{display:grid}
 #deeUpOv .bx{max-width:340px;width:100%}
 #deeUpOv .sp{width:52px;height:52px;margin:0 auto 16px;border-radius:50%;border:3px solid rgba(214,168,59,.25);border-top-color:#d6a83b;animation:deeUpSpin 1s linear infinite}
 #deeUpOv b{display:block;font-size:19px;margin-bottom:12px}
 #deeUpOv .br{height:7px;border-radius:99px;background:rgba(255,255,255,.1);overflow:hidden;margin:0 auto 12px}
 #deeUpOv .br i{display:block;height:100%;width:0;border-radius:99px;background:linear-gradient(90deg,#c99a30,#f0d991);transition:width .25s}
 #deeUpOv .br.ind i{width:35%;animation:deeUpMove 1.3s ease-in-out infinite}
 #deeUpOv p{margin:0;font-size:14px;opacity:.8}
 @keyframes deeUpSpin{to{transform:rotate(360deg)}}
 @keyframes deeUpMove{0%{transform:translateX(-110%)}100%{transform:translateX(300%)}}`;
 document.head.appendChild(css);
 let el=null,timer=null;
 const ensure=()=>{if(el)return el;el=document.createElement('div');el.id='deeUpOv';el.setAttribute('role','status');el.setAttribute('aria-live','polite');
  el.innerHTML='<div class="bx"><div class="sp"></div><b id="deeUpT">Uploading your files…</b><div class="br ind" id="deeUpBar"><i></i></div><p id="deeUpS">Keep this page open.</p></div>';
  (document.body||document.documentElement).appendChild(el);return el;};
 const api={
  show(t,s){ensure();document.getElementById('deeUpT').textContent=t||'Uploading your files…';document.getElementById('deeUpS').textContent=s||'Keep this page open.';el.classList.add('on');
   clearTimeout(timer);timer=setTimeout(api.hide,120000);},
  progress(p){ensure();const bar=document.getElementById('deeUpBar');if(p==null){bar.classList.add('ind');bar.firstChild.style.width='';}else{bar.classList.remove('ind');bar.firstChild.style.width=Math.max(3,Math.min(100,p))+'%';}},
  hide(){clearTimeout(timer);if(el)el.classList.remove('on');}
 };
 window.DeeUploadOverlay=api;
 window.addEventListener('pageshow',api.hide);

 // automatic: react to status messages written by existing forms
 const UP=/\buploading\b/i, BAD=/could not|couldn.t|failed|error|try again|too (big|large)|not allowed/i;
 const PAY=/(connecting to secure|preparing secure|redirecting to flutterwave|checkout (is )?ready|opening secure)/i;
 let active=false;
 const check=node=>{
  const t=(node&&node.textContent||'').trim();if(!t)return;
  if(BAD.test(t)){if(active){active=false;api.hide();}return;}
  if(PAY.test(t)){active=true;api.show('Opening secure payment…','Your files are saved. Taking you to Flutterwave.');api.progress(100);return;}
  if(UP.test(t)){active=true;api.show('Uploading your files…','Keep this page open. This can take a minute on slow networks.');api.progress(null);return;}
  if(active){active=false;api.hide();}
 };
 const watch=()=>{
  const mo=new MutationObserver(list=>{for(const m of list){const n=m.target.nodeType===3?m.target.parentElement:m.target;const host=n&&n.closest&&n.closest('[role="status"],.p-status,[aria-live]');if(host&&host.id!=='deeUpOv'&&!host.closest('#deeUpOv'))check(host);}});
  mo.observe(document.body,{subtree:true,childList:true,characterData:true});
 };
 if(document.body)watch();else document.addEventListener('DOMContentLoaded',watch);
})();
