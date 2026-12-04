/* Cinematic extras: split headline letters, count-up numbers, and reveal on scroll. Skipped when reduced motion is requested. */
(function(){
  if(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  function splitNode(node, counter){
    if(node.nodeType===3){
      var frag=document.createDocumentFragment();
      Array.prototype.forEach.call(node.textContent, function(ch){
        var sp=document.createElement('span');
        sp.className='cin-ch';
        sp.style.animationDelay=(counter.i*0.035).toFixed(3)+'s';
        sp.textContent=ch===' '?' ':ch;
        counter.i++;
        frag.appendChild(sp);
      });
      node.parentNode.replaceChild(frag,node);
    } else if(node.nodeType===1 && node.tagName!=='BR'){
      Array.prototype.slice.call(node.childNodes).forEach(function(c){ splitNode(c, counter); });
    }
  }
  function splitHero(){
    var h=document.querySelector('.hero h1');
    if(!h || h.dataset.cinSplit) return;
    h.dataset.cinSplit='1';
    h.classList.add('cin-split');
    splitNode(h,{i:0});
  }
  function countUp(el){
    var target=parseFloat(el.dataset.countUp)||0;
    var start=performance.now(), dur=1200;
    function tick(t){
      var p=Math.min((t-start)/dur,1);
      el.textContent=Math.round(target*(1-Math.pow(1-p,3))).toLocaleString();
      if(p<1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }
  function watchCounts(){
    if(!('IntersectionObserver' in window)) return;
    var io=new IntersectionObserver(function(entries){
      entries.forEach(function(e){ if(e.isIntersecting){ countUp(e.target); io.unobserve(e.target); } });
    },{threshold:0.4});
    document.querySelectorAll('[data-count-up]').forEach(function(el){ io.observe(el); });
  }
  function revealOnScroll(){
    if(!('IntersectionObserver' in window)) return;
    var targets=document.querySelectorAll('.section-head, .cards, .blog-grid, .cta, .story');
    var io=new IntersectionObserver(function(entries){
      entries.forEach(function(e){ if(e.isIntersecting){ e.target.classList.add('cin-in'); io.unobserve(e.target); } });
    },{threshold:0.15});
    targets.forEach(function(el){ el.classList.add('cin-pre'); io.observe(el); });
  }
  function init(){ watchCounts(); revealOnScroll(); }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

/* Artist portal: reveal cards on scroll and ease tabs in when they open. Same guard as above. */
(function(){
  if(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  function scan(){
    var els=document.querySelectorAll('.p-panel .p-card, .p-panel .ap-card, .ap-card, .sum-panel .card');
    if(!('IntersectionObserver' in window)){ return; }
    var io=new IntersectionObserver(function(entries){
      entries.forEach(function(e){
        if(!e.isIntersecting) return;
        e.target.classList.add('cin-in');
        io.unobserve(e.target);
        setTimeout(function(){ e.target.classList.remove('cin-pre','cin-in'); }, 1000);
      });
    },{threshold:0.08,rootMargin:'0px 0px -6% 0px'});
    els.forEach(function(el){
      if(el.dataset.cinPortal) return;
      el.dataset.cinPortal='1';
      el.classList.add('cin-pre');
      io.observe(el);
    });
  }
  function tabs(){
    if(!('MutationObserver' in window)) return;
    document.querySelectorAll('.p-panel').forEach(function(p){
      if(p.dataset.cinTab) return;
      p.dataset.cinTab='1';
      new MutationObserver(function(){
        if(!p.hidden){ p.classList.remove('cin-tab'); void p.offsetWidth; p.classList.add('cin-tab'); }
      }).observe(p,{attributes:true,attributeFilter:['hidden']});
    });
  }
  function run(){
    scan(); tabs();
    // Cards that load later (releases, wallet, lists) are picked up for a short while.
    var n=0, t=setInterval(function(){ scan(); tabs(); if(++n>10) clearInterval(t); },1000);
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', run); else run();
})();

/* Scroll progress bar, and the hero glow drifts slightly as you scroll. Public site and portal. */
(function(){
  if(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  function init(){
    var bar=document.createElement('div');
    bar.setAttribute('aria-hidden','true');
    var portal=!!document.querySelector('.p-panel');
    bar.style.cssText='position:fixed;top:0;left:0;height:2px;width:0;z-index:9999;pointer-events:none;background:linear-gradient(90deg,'+(portal?'#4d9bff,#9cc8ff':'#d8b45a,#f3dc9a')+');box-shadow:0 0 12px rgba(216,180,90,.45);transition:width .12s linear';
    document.body.appendChild(bar);
    var root=document.documentElement, ticking=false;
    function update(){
      ticking=false;
      var max=root.scrollHeight-root.clientHeight;
      var p=max>0?(root.scrollTop/max):0;
      bar.style.width=(p*100).toFixed(2)+'%';
      root.style.setProperty('--cin-y', root.scrollTop.toFixed(0));
    }
    window.addEventListener('scroll',function(){ if(!ticking){ ticking=true; requestAnimationFrame(update); } },{passive:true});
    update();
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
