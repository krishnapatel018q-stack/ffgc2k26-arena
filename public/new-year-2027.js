/* Temporary New Year 2K27 intro. The session flag prevents replay on same-tab refresh. */
(async function(){
 const overlay=document.getElementById('ffgcNewYearIntro');
 if(!overlay)return;
 let seen=false;
 try{seen=sessionStorage.getItem('ffgc_newyear_2k27_seen')==='1';}catch(_){}
 if(seen){overlay.hidden=true;return;}
 try{sessionStorage.setItem('ffgc_newyear_2k27_seen','1');}catch(_){}
 const nameNode=overlay.querySelector('[data-ny-member-name]');
 try{
   const response=await fetch('/api/member/me',{credentials:'same-origin',headers:{Accept:'application/json'}});
   if(response.ok){
     const data=await response.json();
     const name=String(data?.profile?.name||'').trim();
     if(name){nameNode.textContent=name;nameNode.closest('.ny-scene-two').querySelector('.ny-small').textContent='A NEW YEAR. A NEW CHAPTER.';}
   }
 }catch(_){}
 window.setTimeout(()=>{
   overlay.classList.add('is-leaving');
   window.setTimeout(()=>{overlay.hidden=true;overlay.classList.remove('is-leaving');},700);
 },5900);
})();
