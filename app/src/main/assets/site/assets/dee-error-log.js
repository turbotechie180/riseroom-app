/* DEE RECORDS: report real JavaScript errors to Admin → Bug scanner.
   Sends only the page, error text, file, line and browser type. At most 5 per page visit. */
(()=>{'use strict';
if(window.__deeErrLog)return;window.__deeErrLog=true;
const seen=new Set();let sent=0;
const IGNORE=/^Script error\.?$|ResizeObserver loop|extension|NotAllowedError: play\(\)|The play\(\) request was interrupted|AbortError|Load failed$|Failed to fetch$|NetworkError/i;
const browser=()=>{const u=navigator.userAgent||'';const b=/Edg\//.test(u)?'Edge':/CriOS|Chrome\//.test(u)?'Chrome':/FxiOS|Firefox\//.test(u)?'Firefox':/Safari\//.test(u)?'Safari':'Other';const d=/iPhone|iPad/.test(u)?'iPhone/iPad':/Android/.test(u)?'Android':/Windows/.test(u)?'Windows':/Mac OS/.test(u)?'Mac':'Other';return b+' · '+d;};
function report(msg,src,line){
 try{
  msg=String(msg||'').slice(0,400);src=String(src||'').replace(location.origin,'').split('?')[0].slice(0,200);
  if(!msg||IGNORE.test(msg))return;
  if(/^(chrome|moz|safari|webkit)-extension:/.test(src))return;
  if(src&&/^https?:/.test(src)&&!src.includes(location.hostname))return; // other websites' scripts
  const key=msg+'|'+src+'|'+line;if(seen.has(key)||sent>=5)return;seen.add(key);sent++;
  const U=window.DEE_SUPABASE_URL,K=window.DEE_SUPABASE_ANON_KEY;if(!U||!K)return;
  fetch(U+'/rest/v1/rpc/dee_log_client_error',{method:'POST',keepalive:true,headers:{'Content-Type':'application/json',apikey:K,Authorization:'Bearer '+K},
   body:JSON.stringify({p_page:location.pathname,p_message:msg,p_source:src,p_line:Number(line)||null,p_browser:browser()})}).catch(()=>{});
 }catch(_){}
}
window.addEventListener('error',e=>{if(e&&e.message)report(e.message,e.filename,e.lineno);});
window.addEventListener('unhandledrejection',e=>{const r=e&&e.reason;const m=r&&(r.message||String(r));if(m&&!/JWT|session|sign in|Sign-in|Auth/i.test(m))report('Unhandled: '+m,(r&&r.stack||'').split('\n')[1]||'',0);});
})();
