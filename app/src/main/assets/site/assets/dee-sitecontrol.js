/* Maintenance notice for the public website. Shows only when the CEO turns maintenance ON. */
(()=>{'use strict';
const path=location.pathname.split('/').pop()||'index.html';
if(/^admin|-return\.html$|^payment-|^support-return/i.test(path))return;
const loadR=cb=>{if(window.DeeMaint)return cb();const s=document.createElement('script');s.src='assets/dee-maint-render.js?v=1';s.onload=cb;s.onerror=()=>cb();document.head.append(s);};
const show=d=>{if(!d||d.mode!=='maintenance'||document.getElementById('deeMaint'))return;
 const o=document.createElement('div');o.id='deeMaint';o.setAttribute('role','alertdialog');o.setAttribute('aria-modal','true');
 o.style.cssText='position:fixed;inset:0;z-index:2147483000;background:#0b0c0a;overflow:auto';
 document.body.append(o);document.documentElement.style.overflow='hidden';
 loadR(()=>{if(window.DeeMaint){o.firstChild||window.DeeMaint.render(o,d,d.style);}else{o.style.cssText+=';display:flex;align-items:center;justify-content:center;padding:24px;text-align:center;color:#f2efe6;font-family:Arial,sans-serif';o.textContent=(d.title||'We will be back soon')+' — '+(d.message||'Please check back shortly.');}});};
const KEY='dee-site-control-v1';
try{const c=JSON.parse(sessionStorage.getItem(KEY)||'null');if(c&&Date.now()-c.t<60000){show(c.d);return;}}catch(_){}
const go=()=>{const u=window.DEE_SUPABASE_URL,k=window.DEE_SUPABASE_ANON_KEY;if(!u||!k)return;
 fetch(u+'/rest/v1/rpc/dee_get_site_control',{method:'POST',headers:{apikey:k,Authorization:'Bearer '+k,'Content-Type':'application/json'},body:'{}'})
 .then(r=>r.ok?r.json():null).then(d=>{if(!d)return;try{sessionStorage.setItem(KEY,JSON.stringify({t:Date.now(),d}));}catch(_){}show(d);}).catch(()=>{});};
if(window.DEE_SUPABASE_URL)go();else{const s=document.createElement('script');s.src='assets/supabase-config.js';s.onload=go;document.head.append(s);}
})();
