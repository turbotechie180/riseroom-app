/* DEE RECORDS privacy-conscious first-party analytics.
   Approximate geography is requested from ipapi.co. The provider receives the
   visitor's IP to resolve location; this site does not store the IP address.
   Location is approximate and may be unavailable or VPN/proxy affected. */
(()=>{
  if(window.RRConsent&&!window.RRConsent.analytics())return;
  const cfg=window.DEE_SUPABASE_URL&&window.DEE_SUPABASE_ANON_KEY;
  if(!cfg||!window.supabase)return;
  const db=window.supabase.createClient(window.DEE_SUPABASE_URL,window.DEE_SUPABASE_ANON_KEY);
  const key='dee_analytics_session_v1', geoKey='dee_analytics_geo_v1';
  let sid,geo={};
  try{
    sid=sessionStorage.getItem(key);
    if(!sid){sid=(crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random().toString(36).slice(2));sessionStorage.setItem(key,sid);}
    const saved=sessionStorage.getItem(geoKey);if(saved)geo=JSON.parse(saved)||{};
  }catch(e){sid=(crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random().toString(36).slice(2));}
  const host=value=>{try{return value?new URL(value,location.href).hostname.replace(/^www\./,''):null;}catch(e){return null;}};
  const path=()=>location.pathname.replace(/\/{2,}/g,'/').slice(0,240)||'/';
  let geoPromise=null;
  const getGeo=()=>{
    if(geo.country_code||geo.region||geo.city)return Promise.resolve(geo);
    if(!geoPromise)geoPromise=fetch('https://ipapi.co/json/',{headers:{Accept:'application/json'}})
      .then(r=>{if(!r.ok)throw new Error('Geolocation unavailable');return r.json();})
      .then(d=>{
        geo={
          country_code:/^[A-Z]{2}$/.test(String(d.country_code||'').toUpperCase())?String(d.country_code).toUpperCase():null,
          region:String(d.region||'').slice(0,100)||null,
          city:String(d.city||'').slice(0,100)||null
        };
        try{sessionStorage.setItem(geoKey,JSON.stringify(geo));}catch(e){}
        return geo;
      }).catch(()=>({}));
    return geoPromise;
  };
  const send=async(event_type,extra={})=>{
    const locationData=await getGeo();
    const row={event_type,session_id:sid,page_path:path(),page_title:(document.title||'').slice(0,160),referrer_host:host(document.referrer),device_type:/Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)?'mobile':'desktop',country_code:locationData.country_code||null,region:locationData.region||null,city:locationData.city||null,...extra};
    db.from('dee_analytics_events').insert(row).then(({error})=>{if(error)console.debug('Analytics event not saved:',error.message);});
  };
  send('page_view');
  document.addEventListener('click',e=>{
    const a=e.target.closest&&e.target.closest('a[href]');
    if(a){const raw=a.getAttribute('href')||'';if(/^mailto:/i.test(raw)){send('enquiry_click',{link_platform:'email'});return;}
      const dest=host(a.href);if(dest&&dest!==location.hostname.replace(/^www\./,'')){
        const h=dest.toLowerCase();let platform='website';if(h.includes('spotify'))platform='spotify';else if(h.includes('apple'))platform='apple_music';else if(h.includes('audiomack'))platform='audiomack';else if(h.includes('youtube'))platform='youtube';else if(h.includes('instagram'))platform='instagram';else if(h.includes('facebook'))platform='facebook';else if(h.includes('x.com')||h.includes('twitter'))platform='x';
        const stream=['spotify','apple_music','audiomack','youtube'].includes(platform);
        send(stream?'streaming_click':'outbound_click',{link_platform:platform,target_host:dest});
      }
    }
    const play=e.target.closest&&e.target.closest('[data-song-preview] button, .preview-toggle');if(play)send('preview_play');
  },true);
  document.addEventListener('submit',e=>{const f=e.target;if(!f||!f.matches('form'))return;const id=(f.id||'').toLowerCase();if(id.includes('newsletter'))send('newsletter_submit');else if(id.includes('demo')||id.includes('submission'))send('artist_submission');},true);
})();
