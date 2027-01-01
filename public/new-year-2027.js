/* Temporary New Year 2K27 intro: session-scoped, with canvas fireworks. */
(async function(){
 const overlay=document.getElementById('ffgcNewYearIntro');
 const now=new Date();
 const newYearThemeActive=now.getFullYear()===2027&&now.getMonth()===0&&now.getDate()>=1&&now.getDate()<=7;
 if(newYearThemeActive){document.body.classList.add('ffgc-newyear-theme');const ribbon=document.createElement('div');ribbon.className='ny-theme-ribbon';ribbon.textContent='✦ FFGC · NEW YEAR 2K27 · A NEW ERA BEGINS ✦';const header=document.querySelector('body > header');if(header)header.insertAdjacentElement('afterend',ribbon);}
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
 const canvas=document.getElementById('ffgcNewYearFireworks'),ctx=canvas?.getContext('2d');
 let raf=0,alive=true,particles=[],lastBurst=0,started=performance.now();
 const colors=['#ffe7a8','#e9bd65','#fff4d5','#c98b3c','#f7d98e'];
 function resize(){if(!canvas||!ctx)return;const d=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(innerWidth*d);canvas.height=Math.round(innerHeight*d);ctx.setTransform(d,0,0,d,0,0);}
 function burst(x,y){
   const count=54+Math.floor(Math.random()*30),color=colors[Math.floor(Math.random()*colors.length)];
   for(let i=0;i<count;i++){const a=Math.random()*Math.PI*2,s=1.1+Math.random()*4.2;particles.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:55+Math.random()*38,max:90,r:.7+Math.random()*1.8,color});}
 }
 function frame(now){
   if(!alive||!ctx)return;
   const w=innerWidth,h=innerHeight;
   ctx.clearRect(0,0,w,h);
   if(now-lastBurst>1050){burst(w*(.12+Math.random()*.76),h*(.12+Math.random()*.48));lastBurst=now;}
   particles=particles.filter(p=>p.life>0);
   for(const p of particles){p.x+=p.vx;p.y+=p.vy;p.vx*=.986;p.vy=p.vy*.986+.018;p.life--;ctx.globalAlpha=Math.max(0,p.life/p.max);ctx.fillStyle=p.color;ctx.shadowBlur=12;ctx.shadowColor=p.color;ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,Math.PI*2);ctx.fill();}
   ctx.globalAlpha=1;ctx.shadowBlur=0;
   if(now-started<11800)raf=requestAnimationFrame(frame);
 }
 if(canvas&&ctx){resize();addEventListener('resize',resize,{passive:true});raf=requestAnimationFrame(frame);}
 window.setTimeout(()=>{
   alive=false;if(raf)cancelAnimationFrame(raf);
   overlay.classList.add('is-leaving');
   window.setTimeout(()=>{overlay.hidden=true;overlay.classList.remove('is-leaving');},900);
 },12200);
})();
