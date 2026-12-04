/* DEE RECORDS: lock-screen / control-centre player.
   Shows the song title, artist and cover (or the Riseroom cover) instead of
   "Artist Portal | DEE RECORDS" with the white logo. Works for every audio player in the portal:
   a player can set audio._deeMeta = {title, artist, art} before calling play(). */
(()=>{'use strict';
if(!('mediaSession' in navigator)||!window.HTMLMediaElement||window.__deeMediaSession)return;
window.__deeMediaSession=true;
const DARK=[{src:new URL('assets/rr-player-art-512.png',location.href).href,sizes:'512x512',type:'image/png'}];
let current=null;
const set=(a,k,f)=>{try{navigator.mediaSession.setActionHandler(k,f);}catch(_){}};
function apply(a){
 const m=a._deeMeta||{};
 const art=m.art?[{src:m.art,sizes:'512x512'}].concat(DARK):DARK;
 try{navigator.mediaSession.metadata=new MediaMetadata({title:m.title||'Riseroom',artist:m.artist||'Riseroom',album:m.album||'Riseroom · Listen & Earn',artwork:art});}catch(_){}
 current=a;
 set(a,'play',()=>{current&&current.play().catch(()=>{});});
 set(a,'pause',()=>{if(current&&current._deeRadio){current.play().catch(()=>{});return;}current&&current.pause();});
 if(a._deeRadio){['seekbackward','seekforward','seekto','nexttrack','previoustrack'].forEach(k=>set(a,k,null));}
 else{
 set(a,'seekbackward',d=>{if(current)current.currentTime=Math.max(0,current.currentTime-((d&&d.seekOffset)||10));});
 set(a,'seekforward',d=>{if(current)current.currentTime=Math.min(current.duration||1e9,current.currentTime+((d&&d.seekOffset)||10));});
 set(a,'seekto',d=>{if(current&&d&&typeof d.seekTime==='number')current.currentTime=d.seekTime;});}
 if(!a._deeMetaHooked){a._deeMetaHooked=true;
  a.addEventListener('play',()=>{try{navigator.mediaSession.playbackState='playing';}catch(_){}});
  a.addEventListener('pause',()=>{try{navigator.mediaSession.playbackState='paused';}catch(_){}});}
}
const orig=HTMLMediaElement.prototype.play;
HTMLMediaElement.prototype.play=function(){try{if(this instanceof HTMLAudioElement||this.tagName==='AUDIO')apply(this);}catch(_){}return orig.apply(this,arguments);};
window.DeeMedia={update(a,meta){if(!a)return;a._deeMeta=Object.assign({},a._deeMeta||{},meta||{});if(current===a)apply(a);}};
})();
