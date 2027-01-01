(()=>{'use strict';
const loader=document.getElementById('ffgcRoyalLoader');
const finish=()=>{if(loader){setTimeout(()=>loader.classList.add('is-gone'),650);setTimeout(()=>loader.remove(),1450)}};
if(document.readyState==='complete')finish();else window.addEventListener('load',finish,{once:true});
const reduce=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if(!reduce){
 document.body.classList.add('ffgc-motion-ready');
 const sections=[...document.querySelectorAll('main>.panel,#publicContent>.panel')];
 if('IntersectionObserver' in window){
  const io=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('ffgc-section-visible');io.unobserve(entry.target)}}),{threshold:.06,rootMargin:'0px 0px -35px 0px'});
  sections.forEach((el,i)=>{if(i===0)el.classList.add('ffgc-section-visible');io.observe(el)});
 }else sections.forEach(el=>el.classList.add('ffgc-section-visible'));
}else document.querySelectorAll('main>.panel,#publicContent>.panel').forEach(el=>el.classList.add('ffgc-section-visible'));
})();