(()=> {
  const dashboard=document.getElementById('dashboard');
  if(!dashboard || dashboard.dataset.commandCenter==='3.1') return;
  dashboard.dataset.commandCenter='3.1';
  const shell=document.createElement('div');
  shell.id='godAdminCommandCenter';
  shell.innerHTML=`
    <div class="ga3-heading"><div><span>GOD ADMIN / COMMAND CENTER</span><h2>Control the Arena.</h2><p>All administration tools, arranged by purpose.</p></div><div class="ga3-status"><i></i> SECURE CONTROL</div></div>
    <div class="ga3-layout">
      <aside class="ga3-sidebar" aria-label="Admin navigation">
        <div class="ga3-nav-label">WORKSPACE</div>
        <button class="ga3-nav active" data-ga-page="overview"><b>⌂</b><span>Dashboard</span></button>
        <button class="ga3-nav" data-ga-page="members"><b>♙</b><span>Members</span></button>
        <button class="ga3-nav" data-ga-page="eventverse"><b>✦</b><span>Eventverse</span></button>
        <button class="ga3-nav" data-ga-page="requests"><b>◈</b><span>Profile Requests</span></button>
        <button class="ga3-nav" data-ga-page="arena"><b>⚔</b><span>Arena Control</span></button>
        <button class="ga3-nav" data-ga-page="checkin"><b>✓</b><span>Daily Check-In</span></button>
        <button class="ga3-nav" data-ga-page="tasks"><b>▣</b><span>Tasks</span></button>
        <button class="ga3-nav" data-ga-page="arcade"><b>♟</b><span>Arcade</span></button>
        <button class="ga3-nav" data-ga-page="confession"><b>☏</b><span>Confession Room</span></button>
        <button class="ga3-nav" data-ga-page="activity"><b>▤</b><span>Activity Logs</span></button>
        <div class="ga3-sidebar-foot"><span>FFGC2K26</span><small>GOD ADMIN ACCESS</small></div>
      </aside>
      <div class="ga3-main">
        <div class="ga3-mobile-nav" aria-label="Admin navigation">
          <button class="ga3-nav active" data-ga-page="overview">Dashboard</button><button class="ga3-nav" data-ga-page="members">Members</button><button class="ga3-nav" data-ga-page="eventverse">Eventverse</button><button class="ga3-nav" data-ga-page="requests">Requests</button><button class="ga3-nav" data-ga-page="arena">Arena</button><button class="ga3-nav" data-ga-page="checkin">Check-In</button><button class="ga3-nav" data-ga-page="tasks">Tasks</button><button class="ga3-nav" data-ga-page="arcade">Arcade</button><button class="ga3-nav" data-ga-page="confession">Confession</button><button class="ga3-nav" data-ga-page="activity">Activity</button>
        </div>
        <div class="ga3-page active" data-ga-panel="overview"><div class="ga3-page-title"><div><small>OVERVIEW / 01</small><h3>Command Dashboard</h3><p>Website access and quick status controls.</p></div></div><div class="ga3-content" data-ga-content="overview"></div></div>
        <div class="ga3-page" data-ga-panel="members"><div class="ga3-page-title"><div><small>PEOPLE / 02</small><h3>Member Management</h3><p>Member records, points, teams and profile administration.</p></div></div><div class="ga3-content" data-ga-content="members"></div></div>
        <div class="ga3-page" data-ga-panel="eventverse"><div class="ga3-page-title"><div><small>EVENT OPERATIONS / 03</small><h3>Eventverse Control</h3><p>Open the dedicated event platform and manage task operations.</p></div></div><div class="ga3-content" data-ga-content="eventverse"></div></div>
        <div class="ga3-page" data-ga-panel="requests"><div class="ga3-page-title"><div><small>APPROVAL QUEUE / 04</small><h3>Profile Requests</h3><p>Review member profile, banner and bio submissions.</p></div></div><div class="ga3-content" data-ga-content="requests"></div></div>
        <div class="ga3-page" data-ga-panel="arena"><div class="ga3-page-title"><div><small>COMPETITION SYSTEMS / 05</small><h3>Arena Control</h3><p>Polls, nominations, check-ins, auctions and competition tools.</p></div></div><div class="ga3-content" data-ga-content="arena"></div></div>
        <div class="ga3-page" data-ga-panel="checkin"><div class="ga3-page-title"><div><small>ATTENDANCE / 06</small><h3>Daily Check-In Control</h3><p>Today’s attendance, missed check-ins and manual deductions.</p></div></div><div class="ga3-content" data-ga-content="checkin"></div></div>
        <div class="ga3-page" data-ga-panel="tasks"><div class="ga3-page-title"><div><small>TASK OPERATIONS / 07</small><h3>Task Controls</h3><p>Manage published tasks and task availability.</p></div></div><div class="ga3-content" data-ga-content="tasks"></div></div>
        <div class="ga3-page" data-ga-panel="arcade"><div class="ga3-page-title"><div><small>ARCADE OPERATIONS / 06</small><h3>FFGC Arcade</h3><p>Set room availability and manage Arcade scorecards.</p></div></div><div class="ga3-content" data-ga-content="arcade"><div class="adminCard"><h3>Room Availability</h3><p class="muted">Set each room to FULL or FREE. Members will see FULL rooms as matches in progress.</p><div id="arcadeRoomAdminControls">Loading Arcade rooms…</div></div></div></div>
        <div class="ga3-page" data-ga-panel="confession"><div class="ga3-page-title"><div><small>PRIVATE SESSIONS / 06</small><h3>Confession Room</h3><p>Manage invitations, participants and room messages.</p></div></div><div class="ga3-content" data-ga-content="confession"></div></div>
        <div class="ga3-page" data-ga-panel="activity"><div class="ga3-page-title"><div><small>RECORDS / 07</small><h3>Activity & Communications</h3><p>Announcements, support inbox and administrative history.</p></div></div><div class="ga3-content" data-ga-content="activity"></div></div>
      </div>
    </div>`;
  dashboard.appendChild(shell);
  const content=key=>shell.querySelector('[data-ga-content="'+key+'"]');
  const move=(node,key)=>{if(node)content(key).appendChild(node)};
  const grid=dashboard.querySelector('.adminGrid');
  if(grid){
    [...grid.children].forEach(card=>{
      const title=(card.querySelector('h3')?.textContent||'').toLowerCase();
      const key=title.includes('member')?'members':title.includes('task')?'eventverse':title.includes('poll')?'arena':title.includes('announcement')?'activity':'overview';
      move(card,key);
    });
    grid.remove();
  }
  move(dashboard.querySelector('.confession-launch-card'),'confession');
  move(dashboard.querySelector('#confessionAdminDedicated'),'confession');
  move(dashboard.querySelector('.eventverse-admin-launch'),'eventverse');
  // Split the original dashboard's direct children into independent heading-led groups.
  // Build every group BEFORE moving nodes; otherwise later headings become nested
  // inside earlier wrappers and are accidentally moved to the wrong admin page.
  // Only group the ORIGINAL dashboard content. The command-center shell was
  // appended immediately above and must never be absorbed into the final group.
  const originalChildren=[...dashboard.children].filter(node=>node!==shell);
  const groups=[];
  let currentGroup=null;
  for(const node of originalChildren){
    if(node.matches('h3.adminSub')){
      currentGroup={heading:node,nodes:[node]};
      groups.push(currentGroup);
    }else if(currentGroup){
      currentGroup.nodes.push(node);
    }
  }
  for(const group of groups){
    const label=group.heading.textContent.replace(/\s+/g,' ').trim().toLowerCase();
    // Exact routing prevents adjacent admin lists from landing in the wrong panel.
    const sectionRoutes={
      '📅 daily check-in penalties':'checkin',
      'task controls':'tasks',
      'activity history':'activity'
    };
    let key=sectionRoutes[label] || 'arena';
    if(!sectionRoutes[label]){
      if(label.includes('arcade')) key='arcade';
      else if(label.includes('member profile')||label.includes('team control')||label.includes('members &')) key='members';
      else if(label.includes('announcement')||label.includes('support')) key='activity';
    }
    const section=document.createElement('div');
    section.className='ga3-admin-section';
    section.dataset.gaSection=key;
    group.nodes.forEach(node=>section.appendChild(node));
    move(section,key);
  }
  const navs=[...shell.querySelectorAll('[data-ga-page]')];
  function activate(key){
    shell.querySelectorAll('[data-ga-panel]').forEach(p=>p.classList.toggle('active',p.dataset.gaPanel===key));
    navs.forEach(b=>b.classList.toggle('active',b.dataset.gaPage===key));
    shell.dataset.activePage=key;
    if(key==='eventverse' && !shell.dataset.eventverseOpened){
      shell.dataset.eventverseOpened='1';
    }
  }
  shell.addEventListener('click',e=>{
    const b=e.target.closest('[data-ga-page]');
    if(!b)return;
    activate(b.dataset.gaPage);
  });
  const openEventverse=dashboard.querySelector('#openEventverseAdmin');
  openEventverse?.addEventListener('click',()=>activate('eventverse'));
  activate('overview');
})();