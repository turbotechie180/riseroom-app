/* DEE RECORDS public navigation and reveal effects — delegated handler. */
(()=>{'use strict';
 document.addEventListener('click',e=>{
  const btn=e.target.closest('.menu-toggle');
  if(btn){const header=btn.closest('header,.top')||document;const nav=header.querySelector('.site-nav,nav')||document.querySelector('.site-nav,nav');if(nav){const opening=!nav.classList.contains('open');nav.classList.toggle('open',opening);nav.classList.toggle('b17-open',opening);btn.classList.toggle('active',opening);btn.classList.toggle('is-open',opening);btn.setAttribute('aria-expanded',String(opening));btn.setAttribute('aria-label',opening?'Close navigation':'Open navigation');document.documentElement.classList.toggle('b17-nav-open',opening);}return;}
  if(e.target.closest('.site-nav a,header nav a,.top nav a')){document.querySelectorAll('.site-nav.open,.site-nav.b17-open,header nav.open,.top nav.open').forEach(n=>n.classList.remove('open','b17-open'));document.querySelectorAll('.menu-toggle.active').forEach(b=>{b.classList.remove('active','is-open');b.setAttribute('aria-expanded','false');b.setAttribute('aria-label','Open navigation')});document.documentElement.classList.remove('b17-nav-open');}
 });
 const items=document.querySelectorAll('main section,.card,.release');
 if('IntersectionObserver' in window){const io=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in-view');io.unobserve(e.target)}}),{threshold:.08});items.forEach(el=>{el.classList.add('reveal');io.observe(el)})}else items.forEach(el=>el.classList.add('in-view'));
})();
