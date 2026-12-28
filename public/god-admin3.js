(()=>{'use strict';
const dashboard=document.getElementById('dashboard');
if(!dashboard||dashboard.dataset.holoRebuiltV3==='1')return;
dashboard.dataset.holoRebuiltV3='1';

const modules=[
 ['overview','⌂','Overview','System snapshot and command shortcuts'],
 ['system','⛨','System & Access','Website availability and approved tester access'],
 ['members','♙','Members & Profiles','Member records, teams and profile controls'],
 ['tasks','▤','Tasks','Task publishing and task records'],
 ['eventverse','✧','Eventverse','Event creation, submissions and evaluation'],
 ['voting','⚖','Voting & Decisions','Polls, nominations and Decision Chamber'],
 ['checkin','✓','Daily Check-In','Attendance and manual penalties'],
 ['arcade','⌘','Arcade','Rooms and scorecard administration'],
 ['confession','◉','Confession Room','Private room administration'],
 ['communications','↗','Communications','Announcements and private support'],
 ['requests','◇','Requests & VIP','Member requests and Featured VIP'],
 ['spotlight','✦','Hall of Spotlight','Spotlight publishing and records'],
 ['activity','≋','Activity History','Administrative records']
];

const shell=document.createElement('div');
shell.id='godAdminCommandCenter';
shell.innerHTML=
 '<header class="fx-admin-topline">'+
  '<div class="fx-brand"><div class="fx-brand-mark">F</div><div><span>FFGC2K26 / AUTHORIZED WORKSPACE</span><strong>GOD ADMIN <i>HOLO CONTROL DECK</i></strong></div></div>'+
  '<div class="fx-top-actions"><label class="fx-search"><span>⌕</span><input id="gaQuickSearch" type="search" placeholder="Search modules and controls..." autocomplete="off"></label><span class="fx-secure"><i></i> SECURE SESSION</span></div>'+
 '</header>'+
 '<section class="fx-admin-intro"><div><span class="fx-eyebrow">FFGC COMMAND NETWORK / ADMINISTRATOR</span><h2>Control the Arena<span>.</span></h2><p>One secure workspace for every FFGC operation.</p></div><div class="fx-intro-orbit"><span></span><b>F</b></div></section>'+
 '<div class="fx-admin-layout"><aside class="fx-sidebar"><div class="fx-sidebar-label">COMMAND MODULES</div><nav class="fx-nav" aria-label="God Admin modules"></nav><div class="fx-sidebar-foot"><span class="fx-online-dot"></span><div><b>FFGC SYSTEM</b><small>AUTHORIZED ACCESS</small></div></div></aside>'+
 '<main class="fx-workspace"><nav class="fx-mobile-nav" aria-label="Admin modules"></nav></main></div>';
dashboard.appendChild(shell);

const nav=shell.querySelector('.fx-nav');
const mobile=shell.querySelector('.fx-mobile-nav');
const workspace=shell.querySelector('.fx-workspace');
const content={};

modules.forEach((item,index)=>{
 const [key,icon,label,description]=item;
 const number=String(index+1).padStart(2,'0');
 const button=document.createElement('button');
 button.type='button';
 button.className='fx-nav-item'+(index===0?' is-active':'');
 button.dataset.gaPage=key;
 button.innerHTML='<span class="fx-nav-icon">'+icon+'</span><span>'+label+'</span><small>'+number+'</small>';
 nav.appendChild(button);

 const mobileButton=document.createElement('button');
 mobileButton.type='button';
 mobileButton.className='fx-mobile-item'+(index===0?' is-active':'');
 mobileButton.dataset.gaPage=key;
 mobileButton.textContent=label;
 mobile.appendChild(mobileButton);

 const panel=document.createElement('section');
 panel.className='fx-page'+(index===0?' is-active':'');
 panel.dataset.gaPanel=key;
 panel.innerHTML='<header class="fx-page-heading"><div><span>CONTROL MODULE / '+number+'</span><h3>'+label+'</h3><p>'+description+'</p></div><div class="fx-page-code">FFGC / '+number+'</div></header><div class="fx-page-content" data-ga-content="'+key+'"></div>';
 workspace.appendChild(panel);
 content[key]=panel.querySelector('.fx-page-content');
});

const move=(node,key)=>{
 if(node&&content[key])content[key].appendChild(node);
};

// Place creation forms by stable form IDs, never by card-heading text.
const adminGrid=dashboard.querySelector(':scope > .adminGrid');
if(adminGrid){
 const destinations=[
  ['#siteMode','system'],
  ['#memberForm','members'],
  ['#newsForm','communications'],
  ['#taskForm','tasks'],
  ['#pollForm','voting']
 ];
 destinations.forEach(([selector,key])=>{
  const formOrControl=adminGrid.querySelector(selector);
  const card=formOrControl?.closest('.adminCard');
  move(card,key);
 });
 adminGrid.remove();
}

// Launch controls retain their original DOM nodes and event listeners.
move(dashboard.querySelector(':scope > .confession-launch-card'),'confession');
move(dashboard.querySelector(':scope > #confessionAdminDedicated'),'confession');
move(dashboard.querySelector(':scope > .eventverse-admin-launch'),'eventverse');

// COMPLETE RESET of the three affected module bodies. Locate content by IDs,
// then move the original nodes (never clone renderer targets or listeners).
const isolatedTargets=new Set(['checkin','tasks','activity']);
const isolatedNodes=new Set();
function resetModule(target,headingSelector,bodySelector,resolveBody,validate){
 const heading=dashboard.querySelector(headingSelector);
 const anchor=dashboard.querySelector(bodySelector);
 const body=anchor?resolveBody(anchor):null;
 if(!content[target]||!heading||!anchor||!body||!validate(body)){
  console.error('[God Admin] Reset validation failed:',target);
  return false;
 }
 const section=document.createElement('section');
 section.className='fx-admin-section';
 section.dataset.gaSection=target;
 section.append(heading,body);
 content[target].replaceChildren(section);
 isolatedNodes.add(heading);
 isolatedNodes.add(body);
 return true;
}
const isolatedOk=[
 resetModule('checkin','h3.adminSub[data-ga-target="checkin"]','#checkInTodayList',node=>node.closest('.adminCard'),node=>
  !!node.querySelector('#checkInTodayList')&&!!node.querySelector('#checkInPendingList')&&!!node.querySelector('#checkInHistory')),
 resetModule('tasks','h3.adminSub[data-ga-target="tasks"]','#adminTasks',node=>node,node=>node.id==='adminTasks'),
 resetModule('activity','h3.adminSub[data-ga-target="activity"]','#history',node=>node,node=>node.id==='history')
];
if(isolatedOk.some(ok=>!ok))console.error('[God Admin] One or more module resets failed validation.');
// Other admin modules keep their existing data-ga-target grouping.
const sectionHeadings=[...dashboard.querySelectorAll('h3.adminSub[data-ga-target]')];
sectionHeadings.forEach(heading=>{
 const target=heading.dataset.gaTarget;
 if(isolatedTargets.has(target)||isolatedNodes.has(heading))return;
 const section=document.createElement('section');
 section.className='fx-admin-section';
 section.dataset.gaSection=target;
 let node=heading;
 while(node && !(node!==heading && node.matches('h3.adminSub[data-ga-target]'))){
  const next=node.nextElementSibling;
  section.appendChild(node);
  node=next;
 }
 if(content[target])content[target].appendChild(section);
 else content.system.appendChild(section);
});

// Quick navigation is generated from the same module registry as the sidebar.
const quick=document.createElement('section');
quick.className='fx-quick-grid';
quick.innerHTML='<div class="fx-quick-heading"><span>QUICK COMMANDS</span><small>OPEN A MODULE</small></div><div class="fx-quick-actions"></div>';
const quickActions=quick.querySelector('.fx-quick-actions');
modules.slice(1).forEach(item=>{
 const button=document.createElement('button');
 button.type='button';
 button.className='fx-quick-card';
 button.dataset.gaQuick=item[0];
 button.innerHTML='<span>'+item[1]+'</span><strong>'+item[2]+'</strong><small>OPEN MODULE ↗</small>';
 quickActions.appendChild(button);
});
content.overview.prepend(quick);

function activate(key){
 if(!content[key])return;
 shell.querySelectorAll('[data-ga-panel]').forEach(panel=>panel.classList.toggle('is-active',panel.dataset.gaPanel===key));
 shell.querySelectorAll('[data-ga-page]').forEach(button=>button.classList.toggle('is-active',button.dataset.gaPage===key));
 shell.dataset.activePage=key;
}
// Delete and recreate the three navigation controls with direct, fixed routes.
function resetNavButton(oldButton,key,label,kind){
 const fresh=oldButton.cloneNode(true);
 fresh.dataset.gaPage=key;
 if(kind==='desktop')fresh.innerHTML='<span class="fx-nav-icon">'+({checkin:'✓',tasks:'▤',activity:'≋'}[key])+'</span><span>'+label+'</span><small>'+({checkin:'07',tasks:'04',activity:'13'}[key])+'</small>';
 else fresh.textContent=label;
 oldButton.replaceWith(fresh);
 fresh.addEventListener('click',()=>activate(key));
}
[['checkin','Daily Check-In'],['tasks','Tasks'],['activity','Activity History']].forEach(([key,label])=>{
 const desktop=nav.querySelector('[data-ga-page="'+key+'"]');
 const compact=mobile.querySelector('[data-ga-page="'+key+'"]');
 if(desktop)resetNavButton(desktop,key,label,'desktop');
 if(compact)resetNavButton(compact,key,label,'mobile');
});
shell.querySelectorAll('.fx-nav-item:not([data-ga-page="checkin"]):not([data-ga-page="tasks"]):not([data-ga-page="activity"]),.fx-mobile-item:not([data-ga-page="checkin"]):not([data-ga-page="tasks"]):not([data-ga-page="activity"])').forEach(button=>{
 button.addEventListener('click',()=>activate(button.dataset.gaPage));
});
shell.querySelectorAll('[data-ga-quick]').forEach(button=>button.addEventListener('click',()=>activate(button.dataset.gaQuick)));
const search=shell.querySelector('#gaQuickSearch');
search.addEventListener('input',()=>{
 const query=search.value.trim().toLowerCase();
 shell.querySelectorAll('.fx-nav-item,.fx-mobile-item').forEach(button=>{
  const module=modules.find(item=>item[0]===button.dataset.gaPage);
  const haystack=((module||[]).join(' ')+' '+(content[button.dataset.gaPage]?.textContent||'')).toLowerCase();
  button.hidden=!!query&&!haystack.includes(query);
 });
 if(query){
  const match=modules.find(item=>(item.join(' ')+' '+(content[item[0]]?.textContent||'')).toLowerCase().includes(query));
  if(match)activate(match[0]);
 }else{
  shell.querySelectorAll('.fx-nav-item,.fx-mobile-item').forEach(button=>button.hidden=false);
 }
});
dashboard.querySelector('#openEventverseAdmin')?.addEventListener('click',()=>activate('eventverse'));
dashboard.querySelector('#openConfessionAdmin')?.addEventListener('click',()=>activate('confession'));
activate('overview');

// Admin-only cinematic welcome. It starts when the authenticated dashboard is revealed.
let welcomeStarted=false;
function startWelcome(){
 if(welcomeStarted||dashboard.classList.contains('hidden'))return;
 welcomeStarted=true;
 const welcome=document.createElement('div');
 welcome.className='fx-admin-welcome';
 welcome.innerHTML='<div class="fx-welcome-orbit"><span>F</span></div><small>FFGC2K26 / AUTHORIZED</small><strong>GOD ADMIN</strong><em>CONTROL DECK ONLINE</em><button type="button">ENTER COMMAND DECK ↗</button>';
 shell.prepend(welcome);
 const close=()=>{welcome.classList.add('is-leaving');setTimeout(()=>welcome.remove(),420);};
 welcome.querySelector('button').addEventListener('click',close,{once:true});
 setTimeout(close,1900);
}
new MutationObserver(startWelcome).observe(dashboard,{attributes:true,attributeFilter:['class']});
startWelcome();
})();