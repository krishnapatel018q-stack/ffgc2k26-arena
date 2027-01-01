(()=>{'use strict';
if(window.__FFGC_HOLO_BOOTED__)return;window.__FFGC_HOLO_BOOTED__=true;
const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
function welcome(){
 if(reduced||sessionStorage.getItem('ffgc_holo_intro_seen'))return;
 sessionStorage.setItem('ffgc_holo_intro_seen','1');
 const root=document.createElement('div');root.className='holo-welcome';root.setAttribute('role','dialog');root.setAttribute('aria-label','FFGC cinematic welcome');
 root.innerHTML='<div class="holo-welcome-grid" aria-hidden="true"></div><div class="holo-welcome-content"><div class="holo-welcome-mark">F</div><div class="holo-welcome-kicker">THE COMPETITION NETWORK</div><div class="holo-welcome-title">FFGC<span>2K27</span></div><div class="holo-welcome-sub">ENTER THE NEXT DIMENSION</div><div class="holo-welcome-line"></div></div><button type="button" class="holo-welcome-skip">SKIP INTRO ↗</button>';
 const finish=()=>{if(root.classList.contains('is-leaving'))return;root.classList.add('is-leaving');setTimeout(()=>root.remove(),800)};
 root.querySelector('button').addEventListener('click',finish);document.body.appendChild(root);setTimeout(finish,3100);
}
function reveal(){
 const targets=document.querySelectorAll('main>.panel,main>.hero,footer');
 if(!('IntersectionObserver'in window)){targets.forEach(x=>x.classList.add('holo-enter'));return}
 const io=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add('holo-enter');io.unobserve(e.target)}}),{threshold:.06});
 targets.forEach(x=>io.observe(x));
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>{welcome();reveal()},{once:true});else{welcome();reveal()}
})();