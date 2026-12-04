/* DEE RECORDS: make any phone photo uploadable.
   Turns HEIC/HEIF, "image/jpg", files with no extension, and very large photos into a clean JPEG
   (max 3000px on the longest side) before upload. PNG with transparency stays PNG. */
(()=>{'use strict';
const OK=['image/jpeg','image/png','image/webp'];
const extOf=f=>(String(f&&f.name||'').split('.').pop()||'').toLowerCase();
const looksImage=f=>!!f&&(/^image\//i.test(f.type||'')||['jpg','jpeg','png','webp','heic','heif','gif','bmp'].includes(extOf(f)));
const decode=f=>new Promise((res,rej)=>{
 if(window.createImageBitmap){createImageBitmap(f).then(res,()=>viaImg());}else viaImg();
 function viaImg(){const u=URL.createObjectURL(f),im=new Image();im.onload=()=>{res(im);setTimeout(()=>URL.revokeObjectURL(u),1000);};im.onerror=()=>{URL.revokeObjectURL(u);rej(new Error('decode'));};im.src=u;}
});
async function fix(file,opts){
 const o=Object.assign({maxSide:3000,maxBytes:8*1024*1024,quality:0.9},opts||{});
 if(!file)return file;
 if(!looksImage(file))throw new Error('That file is not a picture. Choose a JPG or PNG image.');
 const type=String(file.type||'').toLowerCase();
 const fine=OK.includes(type)&&['jpg','jpeg','png','webp'].includes(extOf(file))&&file.size<=o.maxBytes;
 let img;
 try{img=await decode(file);}catch(_){
  if(fine)return file;
  throw new Error(/heic|heif/.test(type+extOf(file))?'This phone can’t read HEIC photos here. Take a screenshot of the picture, or change your camera to "Most Compatible", then try again.':'That picture could not be opened. Try a JPG or PNG image.');
 }
 const w=img.width||img.naturalWidth,h=img.height||img.naturalHeight;
 if(fine&&Math.max(w,h)<=o.maxSide)return file;
 const s=Math.min(1,o.maxSide/Math.max(w,h));
 const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w*s));c.height=Math.max(1,Math.round(h*s));
 const keepPng=type==='image/png';
 const ctx=c.getContext('2d');if(!keepPng){ctx.fillStyle='#000';ctx.fillRect(0,0,c.width,c.height);}
 ctx.drawImage(img,0,0,c.width,c.height);
 let q=o.quality,blob=null;
 for(let i=0;i<4;i++){
  blob=await new Promise(r=>c.toBlob(r,keepPng?'image/png':'image/jpeg',q));
  if(!blob)break;if(blob.size<=o.maxBytes||keepPng)break;q-=0.15;
 }
 if(!blob)throw new Error('That picture could not be prepared. Try a different image.');
 if(keepPng&&blob.size>o.maxBytes){blob=await new Promise(r=>c.toBlob(r,'image/jpeg',0.85));}
 const outType=blob.type||'image/jpeg';
 const base=String(file.name||'artwork').replace(/\.[^.]*$/,'').replace(/[^a-zA-Z0-9._-]+/g,'-').slice(0,60)||'artwork';
 return new File([blob],base+(outType==='image/png'?'.png':'.jpg'),{type:outType});
}
window.DeeImageFix={fix,looksImage};
})();
