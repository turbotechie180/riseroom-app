/* Artist portal appearance picker. Stores the choice on this device only. */
(function(){
  var KEY='dee-ap-theme';
  function read(){try{return localStorage.getItem(KEY)||'dim';}catch(e){return 'dim';}}
  function write(v){try{localStorage.setItem(KEY,v);}catch(e){}}
  function apply(choice){
    var mode=choice==='system'?(window.matchMedia&&matchMedia('(prefers-color-scheme: light)').matches?'light':'dim'):choice;
    document.documentElement.setAttribute('data-ap-theme',mode);
    document.querySelectorAll('.apt-seg button').forEach(function(b){b.setAttribute('aria-pressed',String(b.dataset.apt===choice));});
  }
  function build(){
    var host=document.getElementById('settingsAppearance');
    if(!host||document.getElementById('aptCard'))return;
    var card=document.createElement('div');
    card.className='p-card apt-card';
    card.innerHTML='<h3>Appearance</h3><p class="muted">Choose how Riseroom looks on this device.</p>'+
      '<div class="apt-seg" role="group" aria-label="Appearance">'+
      '<button type="button" data-apt="dim">Dim (default)</button>'+
      '<button type="button" data-apt="dark">Dark</button>'+
      '<button type="button" data-apt="light">Light</button>'+
      '<button type="button" data-apt="system">Phone setting</button></div>';
    host.replaceWith(card);card.id='aptCard';
    card.querySelectorAll('button').forEach(function(b){b.addEventListener('click',function(){write(b.dataset.apt);apply(b.dataset.apt);});});
    apply(read());
  }
  apply(read());
  if(window.matchMedia)matchMedia('(prefers-color-scheme: light)').addEventListener&&matchMedia('(prefers-color-scheme: light)').addEventListener('change',function(){if(read()==='system')apply('system');});
  function run(){build();}
  function deletion(){
    var btn=document.getElementById('requestDeleteBtn');if(!btn)return;
    btn.addEventListener('click',async function(){
      var st=document.getElementById('deleteStatus');
      if(!window.confirm('Send a request to delete your artist account?'))return;
      btn.disabled=true;st.textContent='Sending your request…';
      try{
        var db=window.supabase.createClient(window.DEE_SUPABASE_URL,window.DEE_SUPABASE_ANON_KEY);
        var u=(await db.auth.getUser()).data.user; if(!u) throw new Error('Please sign in again.');
        var reason=(document.getElementById('deleteReason').value||'').trim()||null;
        var r=await db.from('dee_account_deletion_requests').insert({auth_user_id:u.id,email:u.email||null,reason:reason});
        if(r.error) throw r.error;
        st.textContent='Request sent. The Riseroom team will contact you.';
      }catch(e){st.textContent='Your request could not be sent yet. Please try again or contact Riseroom support.';btn.disabled=false;}
    });
  }
  function run(){build();deletion();}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',run);else run();
})();
