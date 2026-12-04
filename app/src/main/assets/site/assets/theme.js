/* DEE RECORDS Build 17 — persistent dark-only brand theme loaded from Supabase */
(()=>{'use strict';
 const root=document.documentElement;
 const palettes={gold:{accent:'#e1bd65'},blue:{accent:'#70a9e8'},green:{accent:'#46b879'},purple:{accent:'#b49ad9'},silver:{accent:'#c5cbd0'}};
 const logoFilters={original:'none',blue:'sepia(1) saturate(3) hue-rotate(172deg)',purple:'sepia(1) saturate(3) hue-rotate(228deg)',pink:'sepia(1) saturate(3.2) hue-rotate(275deg)',orange:'sepia(1) saturate(4) hue-rotate(-12deg)',teal:'sepia(1) saturate(2.6) hue-rotate(135deg)',black:'grayscale(1) brightness(.18)',gold:'sepia(1) saturate(2.1) hue-rotate(2deg)',red:'sepia(1) saturate(5) hue-rotate(315deg)',emerald:'sepia(1) saturate(2.4) hue-rotate(85deg)',white:'grayscale(1) brightness(0) invert(1)',silver:'grayscale(1) brightness(1.45)',rainbow:'saturate(2.8) hue-rotate(115deg)'};
 // Every place the DEE RECORDS logo is drawn, on every page.
 const LOGO_SEL='[data-dee-brand-logo]'; /* Riseroom: keep the Riseroom logo as it is */
 let currentFilter='none',logoTimer=null;
 function paintLogos(f){document.querySelectorAll(LOGO_SEL).forEach(img=>{img.style.filter=f;img.style.webkitFilter=f;img.style.transition='filter .25s ease';});}
 // Logos added after the page loads (menus, headers built by scripts) get the same finish.
 new MutationObserver(()=>{clearTimeout(logoTimer);logoTimer=setTimeout(()=>paintLogos(currentFilter),80);}).observe(document,{childList:true,subtree:true});
 const defaults={bg:'#070a08',panel:'#101712',fg:'#f5f1e7',muted:'#aeb8ae',green:'#238653',accent:'#e1bd65'};
 // The artist portal has its own Dim / Dark / Light choice, so it only takes the brand accent colours.
 const isPortal=/artist-portal/.test(location.pathname);
 function forceDark(){root.setAttribute('data-theme','dark');root.setAttribute('data-mode','dark');root.style.colorScheme='dark';}
 let lastCfg=null;
 function applyBrand(cfg){
 try{const k={small:.82,large:1.22}[cfg&&cfg.logoSize]||1;let st=document.getElementById('dee-logo-size');if(!st){st=document.createElement('style');st.id='dee-logo-size';document.head.appendChild(st);}st.textContent='.dee-season-wrap,img.brand-mark,.p-brand img,.brand img,.site-header img,[data-dee-brand-logo]{transform:scale('+k+');transform-origin:center;}';}catch(e){}
  if(!cfg||typeof cfg!=='object')return;
  lastCfg=cfg;
  const c=cfg.colors||{};
  const darken=(hex,fallback)=>{if(!/^#[0-9a-f]{6}$/i.test(hex||''))return fallback;let n=parseInt(hex.slice(1),16),r=n>>16,g=(n>>8)&255,b=n&255,l=(.2126*r+.7152*g+.0722*b)/255;if(l>.20){let k=.20/l;r=Math.round(r*k);g=Math.round(g*k);b=Math.round(b*k);}return '#'+[r,g,b].map(x=>x.toString(16).padStart(2,'0')).join('');};
  const v={bg:darken(c.bg,defaults.bg),panel:darken(c.panel,defaults.panel),fg:cfg.colors?.fg||defaults.fg,muted:cfg.colors?.muted||defaults.muted,green:c.green||defaults.green,accent:cfg.customAccent||palettes[cfg.preset]?.accent||defaults.accent};
  const vars={'--bg':v.bg,'--background':v.bg,'--b17-bg':v.bg,'--panel':v.panel,'--panel2':'#151f18','--b17-panel':v.panel,'--cream':v.fg,'--text':v.fg,'--fg':v.fg,'--b17-fg':v.fg,'--muted':v.muted,'--b17-muted':v.muted,'--line':(/^#[0-9a-f]{6}$/i.test(c.line||'')?c.line:'color-mix(in srgb,'+v.accent+' 24%,transparent)'),'--gold':v.accent,'--gold2':v.accent,'--b17-gold':v.accent,'--accent':v.accent,'--green':v.green,'--b17-green':v.green,'--dee-brand-bg':v.bg,'--dee-brand-panel':v.panel,'--dee-brand-fg':v.fg,'--dee-brand-muted':v.muted,'--dee-brand-green':v.green,'--dee-brand-accent':v.accent};
  // Portal in Light mode keeps its own light colours; Dim and Dark take the brand text, background and accent.
  const portalLight=isPortal&&root.getAttribute('data-ap-theme')==='light';
  const lightKeys=['--bg','--background','--b17-bg','--panel','--panel2','--b17-panel','--cream','--text','--fg','--b17-fg','--muted','--b17-muted','--dee-brand-bg','--dee-brand-panel','--dee-brand-fg','--dee-brand-muted'];
  // The portal keeps its own Dim / Dark / Light backgrounds, so brand backgrounds are left out there.
  const portalBgKeys=['--bg','--background','--b17-bg','--panel','--panel2','--b17-panel','--dee-brand-bg','--dee-brand-panel'];
  const toRemove=!isPortal?[]:(portalLight?lightKeys:portalBgKeys);
  Object.entries(vars).forEach(([k,val])=>{if(toRemove.includes(k))root.style.removeProperty(k);else root.style.setProperty(k,val,'important');});
  if(typeof cfg.fontFamily==='string'&&/^[a-zA-Z0-9 ,"'-]{1,80}$/.test(cfg.fontFamily))root.style.setProperty('--dee-font-family',cfg.fontFamily,'important');
  const f=logoFilters[cfg.logoTint]||'none';currentFilter=f;
  Object.entries({'--adm-bg':v.bg,'--adm-panel':v.panel,'--adm-panel2':'#151f18','--adm-gold':v.accent,'--adm-green':v.green,'--adm-text':v.fg,'--adm-muted':v.muted,'--adm-line':'color-mix(in srgb,'+v.accent+' 24%,transparent)'}).forEach(([k,val])=>root.style.setProperty(k,val,'important'));
  document.querySelectorAll(LOGO_SEL).forEach(img=>{img.style.filter=f;img.style.webkitFilter=f;img.style.transition='filter .25s ease';});
 }
 function applyLogo(url,tint){const f=logoFilters[tint]||'none';currentFilter=f;document.querySelectorAll(LOGO_SEL).forEach(img=>{if(url){img.src=url+(url.includes('?')?'&':'?')+'v='+Date.now();img.dataset.deeAppliedLogo=url;}img.style.filter=f;img.style.webkitFilter=f;img.style.transition='filter .25s ease';});
  const deco=typeof tint==='string'&&tint.indexOf('deco-')===0?tint.slice(5):null;window.DEE_PENDING_LOGO_DECO=deco;if(window.DEESetLogoDecoration)window.DEESetLogoDecoration(deco);}
 if(!isPortal)forceDark();
 window.DEETheme=Object.assign(window.DEETheme||{},{applyMode:()=>{forceDark();return'dark';},applyBrand,applyLogo,palettes,logoFilters,get mode(){return'dark';}});
 // Reads the saved theme with a plain request, so it works whatever order the page's scripts load in.
 async function loadPublished(){
  const url=window.DEE_SUPABASE_URL,key=window.DEE_SUPABASE_ANON_KEY;
  if(!url||!key)return;
  try{
   let cfg=null;
   try{const res=await fetch(url.replace(/\/$/,'')+'/rest/v1/rpc/dee_get_public_site_theme',{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json',Accept:'application/json'},body:'{}',cache:'no-store'});if(res.ok)cfg=await res.json();}catch(e){}
   // If the public function gives no logo or colours, read the saved settings row instead.
   // Also read the saved settings when the public function has no logo address, so a new logo always reaches every page.
   {
    try{const r2=await fetch(url.replace(/\/$/,'')+'/rest/v1/site_settings?id=eq.true&select=theme_config',{headers:{apikey:key,Authorization:'Bearer '+key,Accept:'application/json'},cache:'no-store'});
     if(r2.ok){const rows=await r2.json();if(rows&&rows[0]&&rows[0].theme_config&&typeof rows[0].theme_config==='object')cfg=Object.assign({},cfg||{},rows[0].theme_config);}}catch(e){}
   }
   if(!cfg||typeof cfg!=='object')return;
   if(cfg.logoUrl||cfg.logoTint){try{applyLogo(cfg.logoUrl||null,cfg.logoTint);}catch(e){}}
   try{applyBrand(cfg);}catch(e){}
  }catch(e){/* Keep the built-in look if the saved theme cannot be read. */}
 }
 if(isPortal)new MutationObserver(()=>{if(lastCfg)applyBrand(lastCfg);}).observe(root,{attributes:true,attributeFilter:['data-ap-theme']});
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',loadPublished,{once:true});else loadPublished();
})();
