/* DEE RECORDS permanent dark-only guard: prevents legacy seasonal/theme scripts from enabling light mode. */
(()=>{'use strict';
 const root=document.documentElement;
 const force=()=>{if(root.getAttribute('data-theme')!=='dark')root.setAttribute('data-theme','dark');if(root.getAttribute('data-mode')!=='dark')root.setAttribute('data-mode','dark');root.style.setProperty('color-scheme','dark','important');};
 force();
 const observer=new MutationObserver(records=>{for(const r of records){if(r.type==='attributes'&&(r.attributeName==='data-theme'||r.attributeName==='data-mode'||r.attributeName==='style')){force();break;}}});
 observer.observe(root,{attributes:true,attributeFilter:['data-theme','data-mode','style']});
 window.DEE_DARK_ONLY=true;
})();
