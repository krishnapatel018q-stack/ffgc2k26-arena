(()=>{'use strict';
const dashboard=document.getElementById('dashboard');
if(!dashboard||dashboard.dataset.holoRebuilt==='1')return;
dashboard.dataset.holoRebuilt='1';
const pageDefs=[['overview','⌂','Overview','System status and quick access'],['members','♙','Members & Profiles','Member records, teams and profile controls'],['tasks','▤','Tasks','Task publishing and task records'],['eventverse','✧','Eventverse','Event creation, submissions and evaluation'],['voting','⚖','Voting & Decisions','Polls, nominations and Decision Chamber'],['checkin','✓','Daily Check-In','Attendance and manual penalties'],['arcade','⌘','Arcade','Rooms and scorecard administration'],['confession','◉','Confession Room','Private room administration'],['communications','↗','Communications','Announcements and private support'],['requests','◇','Requests & VIP','Member requests and Featured VIP'],['spotlight','✦','Hall of Spotlight','Spotlight publishing and records'],['activity','≋','Activity History','Administrative records']];
const shell=document.createElement('div');shell.id='godAdminCommandCenter';
shell.innerHTML='<header class="fx-admin-topline"><div class="fx-brand"><div class="fx-brand-mark">F</div><div><span>FFGC2K26 / AUTHORIZED WORKSPACE</span><strong>GOD ADMIN <i>CONTROL DECK</i></strong></div></div><div class="fx-top-actions"><label class="fx-search"><span>⌕</span><input id="gaQuickSearch" type="search" placeholder="Search admin modules..." autocomplete="off"></label><span class="fx-secure"><i></i> SECURE SESSION</span></div></header><section class="fx-admin-intro"><div><span class="fx-eyebrow">HOLOGRAPHIC COMMAND INTERFACE / 01</span><h2>Command the Arena<span>.</span></h2><p>Every control. One command deck. Your FFGC workspace.</p></div><div class="fx-intro-orbit"><span></span><b>F</b></div></section><div class="fx-admin-layout"><aside class="fx-sidebar"><div class="fx-sidebar-label">COMMAND MODULES</div><nav class="fx-nav"></nav><div class="fx-sidebar-foot"><span class="fx-online-dot"></span><div><b>FFGC SYSTEM</b><small>AUTHORIZED ACCESS</small></div></div></aside><main class="fx-workspace"><nav class="fx-mobile-nav" aria-label="Admin modules"></nav></main></div>';
dashboard.appendChild(shell);
const nav=shell.querySelector('.fx-nav'),mobile=shell.querySelector('.fx-mobile-nav'),workspace=shell.querySelector('.fx-workspace'),content={};
pageDefs.forEach((item,i)=>{
 const key=item[0],icon=item[1],label=item[2],desc=item[3],num=String(i+1).padStart(2,'0');
 const button=document.createElement('button');button.type='button';button.className='fx-nav-item'+(!i?' is-active':'');button.dataset.gaPage=key;button.innerHTML='<span class="fx-nav-icon">'+icon+'</span><span>'+label+'</span><small>'+num+'</small>';nav.appendChild(button);
 const mb=document.createElement('button');mb.type='button';mb.className='fx-mobile-item'+(!i?' is-active':'');mb.dataset.gaPage=key;mb.textContent=label;mobile.appendChild(mb);
 const panel=document.createElement('section');panel.className='fx-page'+(!i?' is-active':'');panel.dataset.gaPanel=key;panel.innerHTML='<header class="fx-page-heading"><div><span>CONTROL MODULE / '+num+'</span><h3>'+label+'</h3><p>'+desc+'</p></div><div class="fx-page-code">FFGC / '+num+'</div></header><div class="fx-page-content" data-ga-content="'+key+'"></div>';workspace.appendChild(panel);content[key]=panel.querySelector('.fx-page-content');
});
const place=(node,key)=>{if(node&&content[key])content[key].appendChild(node)};
const grid=dashboard.querySelector(':scope > .adminGrid');
if(grid){[...grid.children].forEach(card=>{const title=(card.querySelector('h3')?.textContent||'').trim().toLowerCase();let key='overview';if(title.includes('add member'))key='members';else if(title.includes('task'))key='tasks';else if(title.includes('poll'))key='voting';else if(title.includes('announcement'))key='communications';place(card,key)});grid.remove();}
place(dashboard.querySelector(':scope > .confession-launch-card'),'confession');
place(dashboard.querySelector(':scope > #confessionAdminDedicated'),'confession');
place(dashboard.querySelector(':scope > .eventverse-admin-launch'),'eventverse');
const sectionMap=[[/announcement controls/,'communications'],[/ffgc2k26 support|private inbox/,'communications'],[/member profile|team control center|members & points/,'members'],[/hall of spotlight/,'spotlight'],[/decision chamber|elimination poll|poll controls|nomination control/,'voting'],[/arcade scorecard/,'arcade'],[/featured vip/,'requests'],[/daily check-in/,'checkin'],[/task controls/,'tasks'],[/activity history/,'activity']];
let current=[],groups=[];
[...dashboard.children].filter(node=>node!==shell).forEach(node=>{if(node.matches('h3.adminSub')){if(current.length)groups.push(current);current=[node];}else if(current.length)current.push(node);});
if(current.length)groups.push(current);
groups.forEach(nodes=>{const heading=(nodes[0].textContent||'').replace(/\s+/g,' ').trim().toLowerCase(),match=sectionMap.find(pair=>pair[0].test(heading)),key=match?match[1]:'voting';const section=document.createElement('section');section.className='fx-admin-section';section.dataset.gaSection=key;nodes.forEach(node=>section.appendChild(node));place(section,key);});
const overview=content.overview,quick=document.createElement('section');quick.className='fx-quick-grid';quick.innerHTML='<div class="fx-quick-heading"><span>QUICK NAVIGATION</span><small>SELECT A COMMAND MODULE</small></div><div class="fx-quick-actions"></div>';
const quickHost=quick.querySelector('.fx-quick-actions');
pageDefs.slice(1).forEach(item=>{const b=document.createElement('button');b.type='button';b.className='fx-quick-card';b.dataset.gaQuick=item[0];b.innerHTML='<span>'+item[1]+'</span><strong>'+item[2]+'</strong><small>OPEN MODULE ↗</small>';quickHost.appendChild(b);});
overview.prepend(quick);
function activate(key){shell.querySelectorAll('[data-ga-panel]').forEach(panel=>panel.classList.toggle('is-active',panel.dataset.gaPanel===key));shell.querySelectorAll('[data-ga-page]').forEach(button=>button.classList.toggle('is-active',button.dataset.gaPage===key));shell.dataset.activePage=key;}
shell.addEventListener('click',event=>{const navButton=event.target.closest('[data-ga-page]'),quickButton=event.target.closest('[data-ga-quick]');if(navButton)activate(navButton.dataset.gaPage);if(quickButton)activate(quickButton.dataset.gaQuick);});
const search=shell.querySelector('#gaQuickSearch');
search.addEventListener('input',()=>{const query=search.value.trim().toLowerCase();shell.querySelectorAll('.fx-nav-item,.fx-mobile-item').forEach(button=>{const def=pageDefs.find(item=>item[0]===button.dataset.gaPage);button.hidden=!!query&&!((def||[]).join(' ').toLowerCase().includes(query)||(content[button.dataset.gaPage]?.textContent||'').toLowerCase().includes(query));});if(query){const found=pageDefs.find(item=>(item.join(' ')+' '+(content[item[0]]?.textContent||'')).toLowerCase().includes(query));if(found)activate(found[0]);}else shell.querySelectorAll('.fx-nav-item,.fx-mobile-item').forEach(button=>button.hidden=false);});
dashboard.querySelector('#openEventverseAdmin')?.addEventListener('click',()=>activate('eventverse'));
dashboard.querySelector('#openConfessionAdmin')?.addEventListener('click',()=>activate('confession'));
activate('overview');
})();