(()=>{'use strict';
const dashboard=document.getElementById('dashboard');
if(!dashboard||dashboard.dataset.holoRebuiltV3==='1')return;
dashboard.dataset.holoRebuiltV3='1';

const modules=[
 ['overview','⌂','Overview','System snapshot and command shortcuts','COMMAND'],
 ['system','⛨','System & Access','Website availability and approved tester access','OPERATIONS'],
 ['members','♙','Members & Profiles','Member records, teams and profile controls','OPERATIONS'],
 ['tasks','▤','Tasks','Task publishing and task records','OPERATIONS'],
 ['eventverse','✧','Eventverse','Event creation, submissions and evaluation','OPERATIONS'],
 ['voting','⚖','Voting & Decisions','Polls, nominations and Decision Chamber','GOVERNANCE'],
 ['checkin','✓','Daily Check-In','Attendance and manual penalties','GOVERNANCE'],
 ['arcade','⌘','Arcade','Rooms and scorecard administration','EXPERIENCE'],
 ['confession','◉','Confession Room','Private room administration','EXPERIENCE'],
 ['communications','↗','Communications','Announcements and private support','EXPERIENCE'],
 ['requests','◇','Requests & VIP','Member requests and Featured VIP','EXPERIENCE'],
 ['spotlight','✦','Hall of Spotlight','Spotlight publishing and records','PRESERVED'],
 ['activity','≋','Activity History','Administrative records','GOVERNANCE']
];

const shell=document.createElement('div');
shell.id='godAdminCommandCenter';
shell.innerHTML=
 '<header class="fx-admin-topline">'+
  '<div class="fx-brand"><div class="fx-brand-mark">F</div><div><span>FFGC2K26 / AUTHORIZED WORKSPACE</span><strong>GOD ADMIN <i>HOLO CONTROL DECK</i></strong></div></div>'+
  '<div class="fx-top-actions"><label class="fx-search"><span>⌕</span><input id="gaQuickSearch" type="search" placeholder="Search modules and controls..." autocomplete="off"></label><button type="button" class="fx-sidebar-toggle" id="gaSidebarToggle" aria-label="Collapse navigation" aria-pressed="false">☰</button><span class="fx-secure"><i></i> SECURE SESSION</span></div>'+
 '</header>'+
 '<section class="fx-admin-intro"><div><span class="fx-eyebrow">FFGC COMMAND NETWORK / ADMINISTRATOR</span><h2>Control the Arena<span>.</span></h2><p>One secure workspace for every FFGC operation.</p></div><div class="fx-intro-orbit"><span></span><b>F</b></div></section>'+
 '<div class="fx-admin-layout"><aside class="fx-sidebar"><div class="fx-sidebar-label">COMMAND MODULES</div><nav class="fx-nav" aria-label="God Admin modules"></nav><div class="fx-sidebar-foot"><span class="fx-online-dot"></span><div><b>FFGC SYSTEM</b><small>AUTHORIZED ACCESS</small></div></div></aside>'+
 '<main class="fx-workspace"><nav class="fx-mobile-nav" aria-label="Admin modules"></nav></main></div>';
dashboard.appendChild(shell);

const nav=shell.querySelector('.fx-nav');
const mobile=shell.querySelector('.fx-mobile-nav');
const workspace=shell.querySelector('.fx-workspace');
const content={};

let previousGroup='';
modules.forEach((item,index)=>{
 const [key,icon,label,description,group]=item;
 const number=String(index+1).padStart(2,'0');
 if(group!==previousGroup){
  const groupLabel=document.createElement('div');
  groupLabel.className='fx-nav-group-label';
  groupLabel.dataset.gaGroupLabel=group;
  groupLabel.textContent=group;
  nav.appendChild(groupLabel);
  previousGroup=group;
 }
 const button=document.createElement('button');
 button.type='button';
 button.className='fx-nav-item'+(index===0?' is-active':'');
 button.dataset.gaPage=key;
 button.dataset.gaGroup=group;
 button.title=label+' — '+description;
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
 if(key==='spotlight')panel.querySelector('.fx-page-content').innerHTML='<div class="fx-preserved-note"><strong>Hall of Spotlight is preserved.</strong><p>Its existing controls, position, styling and behaviour remain unchanged. Open the original section to manage entries.</p><button type="button" class="fx-preserved-open" data-ga-spotlight-open>OPEN ORIGINAL CONTROLS ↓</button></div>';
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

// Each admin section has an explicit data-ga-target in index.html.
// Group the heading with its following controls until the next section heading.
let activeGroup=[];
const groups=[];
[...dashboard.children].filter(node=>node!==shell).forEach(node=>{
 if(node.matches('h3.adminSub[data-ga-target]')){
  if(activeGroup.length)groups.push(activeGroup);
  activeGroup=[node];
 }else if(activeGroup.length){
  activeGroup.push(node);
 }
});
if(activeGroup.length)groups.push(activeGroup);

groups.forEach(nodes=>{
 const heading=nodes[0];
 const target=heading.dataset.gaTarget;
 if(target==='spotlight'){
  nodes.forEach(node=>{node.classList.add('fx-spotlight-preserved');node.hidden=true;});
  return;
 }
 const section=document.createElement('section');
 section.className='fx-admin-section';
 section.dataset.gaSection=target;
 nodes.forEach(node=>section.appendChild(node));
 move(section,content[target]?target:'system');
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
const overview=document.createElement('section');
overview.className='fx-overview-summary';
overview.innerHTML='<div class="fx-overview-metrics" id="gaOverviewMetrics">'+
 '<article><small>NETWORK MEMBERS</small><strong>—</strong><span>Total registered members</span></article>'+
 '<article><small>ACTIVE TASKS</small><strong>—</strong><span>Currently open challenges</span></article>'+
 '<article><small>CLOSED TASKS</small><strong>—</strong><span>Tasks marked closed</span></article>'+
 '<article><small>PENDING REQUESTS</small><strong>—</strong><span>Awaiting admin review</span></article>'+
 '</div><div class="fx-overview-lower">'+
 '<article class="fx-overview-panel"><header><strong>RECENT ACTIVITY</strong><small>ADMIN AUDIT TRAIL</small></header><div id="gaRecentActivity">Waiting for secure session…</div></article>'+
 '<article class="fx-overview-panel"><header><strong>SYSTEM STATUS</strong><small>LIVE CONFIGURATION</small></header><div id="gaSystemStatus">Waiting for secure session…</div></article>'+
 '</div><p class="fx-overview-footnote">Task-winner totals are not stored as a dedicated field in the current task records; no winner count is fabricated here.</p>';
quick.after(overview);

function activate(key){
 if(!content[key])return;
 const spotlight=key==='spotlight';
 shell.querySelectorAll('[data-ga-panel]').forEach(panel=>panel.classList.toggle('is-active',panel.dataset.gaPanel===key));
 shell.querySelectorAll('[data-ga-page]').forEach(button=>button.classList.toggle('is-active',button.dataset.gaPage===key));
 dashboard.querySelectorAll('.fx-spotlight-preserved').forEach(node=>{node.hidden=!spotlight;});
 shell.dataset.activePage=key;
 dashboard.dataset.gaActivePage=key;
 if(spotlight)dashboard.querySelector('.fx-spotlight-preserved')?.scrollIntoView({behavior:'smooth',block:'start'});
}
shell.addEventListener('click',event=>{
 const spotlightOpen=event.target.closest('[data-ga-spotlight-open]');
 if(spotlightOpen){activate('spotlight');return;}
 const button=event.target.closest('[data-ga-page],[data-ga-quick]');
 if(!button)return;
 activate(button.dataset.gaPage||button.dataset.gaQuick);
});
shell.querySelector('#gaSidebarToggle').addEventListener('click',event=>{
 const collapsed=shell.classList.toggle('is-collapsed');
 event.currentTarget.setAttribute('aria-pressed',String(collapsed));
 event.currentTarget.setAttribute('aria-label',collapsed?'Expand navigation':'Collapse navigation');
});
const search=shell.querySelector('#gaQuickSearch');
search.addEventListener('input',()=>{
 const query=search.value.trim().toLowerCase();
 shell.querySelectorAll('.fx-nav-item,.fx-mobile-item').forEach(button=>{
  const module=modules.find(item=>item[0]===button.dataset.gaPage);
  const haystack=((module||[]).join(' ')+' '+(content[button.dataset.gaPage]?.textContent||'')).toLowerCase();
  button.hidden=!!query&&!haystack.includes(query);
 });
 shell.querySelectorAll('.fx-nav-group-label').forEach(label=>{
  label.hidden=!!query&&!([...nav.querySelectorAll('.fx-nav-item')].some(button=>button.dataset.gaGroup===label.dataset.gaGroup&&!button.hidden));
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
 if(dashboard.classList.contains('hidden')){welcomeStarted=false;return;}
 if(welcomeStarted)return;
 welcomeStarted=true;
 refreshOverview();
 const welcome=document.createElement('div');
 welcome.className='fx-admin-welcome';
 welcome.innerHTML='<div class="fx-welcome-orbit"><span>F</span></div><small>FFGC2K26 / AUTHORIZED</small><strong>GOD ADMIN</strong><em>CONTROL DECK ONLINE</em><button type="button">ENTER COMMAND DECK ↗</button>';
 shell.prepend(welcome);
 const close=()=>{welcome.classList.add('is-leaving');setTimeout(()=>welcome.remove(),420);};
 welcome.querySelector('button').addEventListener('click',close,{once:true});
 setTimeout(close,1900);
}
async function refreshOverview(){
 try{
  const response=await fetch('/api/admin',{credentials:'same-origin',cache:'no-store'});
  const data=await response.json();
  if(!response.ok)throw new Error(data.error||'Admin session unavailable');
  const members=Array.isArray(data.members)?data.members:[];
  const tasks=Array.isArray(data.tasks)?data.tasks:[];
  const pendingBio=members.reduce((count,member)=>count+['bio','photo','banner'].filter(kind=>member.profile?.[kind+'Request']?.status==='pending').length,0);
  const pendingVip=(data.fvipRequests||[]).filter(request=>request.status==='pending').length;
  const metrics=[
   ['NETWORK MEMBERS',members.length,'Total registered members'],
   ['ACTIVE TASKS',tasks.filter(task=>task.status==='active').length,'Currently open challenges'],
   ['CLOSED TASKS',tasks.filter(task=>task.status==='closed').length,'Tasks marked closed'],
   ['PENDING REQUESTS',pendingBio+pendingVip,'Profile and Featured VIP reviews']
  ];
  const metricsRoot=shell.querySelector('#gaOverviewMetrics');
  if(metricsRoot)metricsRoot.innerHTML=metrics.map(item=>'<article><small>'+item[0]+'</small><strong>'+item[1].toLocaleString('en-IN')+'</strong><span>'+item[2]+'</span></article>').join('');
  const history=(data.history||[]).slice(-5).reverse();
  const activityRoot=shell.querySelector('#gaRecentActivity');
  if(activityRoot)activityRoot.innerHTML=history.map(item=>'<div class="fx-activity-row"><strong>'+escapeHtml(item.action||'Admin activity')+'</strong><span>'+escapeHtml(item.detail||'')+'</span><time>'+(item.at?new Date(item.at).toLocaleString():'Time unavailable')+'</time></div>').join('')||'<p class="fx-overview-empty">No administrative activity recorded yet.</p>';
  const mode=data.settings?.siteMode||'unknown';
  const statusRoot=shell.querySelector('#gaSystemStatus');
  if(statusRoot)statusRoot.innerHTML='<div class="fx-system-line"><span class="fx-status-dot"></span><strong>ADMIN SESSION</strong><b>AUTHORIZED</b></div><div class="fx-system-line"><span class="fx-status-dot '+(mode==='public'?'':'is-muted')+'"></span><strong>WEBSITE MODE</strong><b>'+escapeHtml(mode.toUpperCase())+'</b></div><div class="fx-system-line"><span class="fx-status-dot"></span><strong>DATABASE</strong><b>CONNECTED VIA ADMIN API</b></div>';
 }catch(error){
  const activityRoot=shell.querySelector('#gaRecentActivity');
  if(activityRoot)activityRoot.textContent=error.message;
  const statusRoot=shell.querySelector('#gaSystemStatus');
  if(statusRoot)statusRoot.textContent='Unable to verify system status.';
 }
}
function escapeHtml(value){return String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));}
new MutationObserver(startWelcome).observe(dashboard,{attributes:true,attributeFilter:['class']});
setInterval(()=>{if(!dashboard.classList.contains('hidden'))refreshOverview();},30000);
startWelcome();
})();