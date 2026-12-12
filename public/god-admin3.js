window.initGodAdminCommandCenter = function(){
  const dashboard=document.getElementById('dashboard');
  if(!dashboard || dashboard.dataset.commandCenter==='3.1') return false;
  const shell=document.createElement('div');
  shell.id='godAdminCommandCenter';
  shell.innerHTML=`
    <div class="ga3-heading"><div><span>GOD ADMIN / COMMAND CENTER</span><h2>Control the Arena.</h2><p>All administration tools, arranged by purpose.</p></div><div class="ga3-heading-actions"><div class="ga3-status"><i></i> SECURE CONTROL</div><button type="button" class="ga3-ai-launch" data-ga-open-ai>✦ OPEN FFGC AI</button></div></div>
    <div class="ga3-layout">
      <aside class="ga3-sidebar" aria-label="Admin navigation">
        <div class="ga3-nav-label">WORKSPACE</div>
        <button class="ga3-nav active" data-ga-page="overview"><b>⌂</b><span>Dashboard</span></button>
        <button class="ga3-nav" data-ga-page="members"><b>♙</b><span>Members</span></button>
        <button class="ga3-nav" data-ga-page="eventverse"><b>✦</b><span>Eventverse</span></button>
        <button class="ga3-nav" data-ga-page="requests"><b>◈</b><span>Profile Requests</span></button>
        <button class="ga3-nav" data-ga-page="arena"><b>⚔</b><span>Arena Control</span></button>
        <button class="ga3-nav" data-ga-page="arcade"><b>♟</b><span>Arcade</span></button>
        <button class="ga3-nav" data-ga-page="confession"><b>☏</b><span>Confession Room</span></button>
        <button class="ga3-nav" data-ga-page="activity"><b>▤</b><span>Activity Logs</span></button>
        <button class="ga3-nav ga3-ai-nav" data-ga-page="ai"><b>✦</b><span>FFGC AI</span></button>
        <div class="ga3-sidebar-foot"><span>FFGC2K26</span><small>GOD ADMIN ACCESS</small></div>
      </aside>
      <div class="ga3-main">
        <div class="ga3-mobile-nav" aria-label="Admin navigation">
          <button class="ga3-nav active" data-ga-page="overview">Dashboard</button><button class="ga3-nav" data-ga-page="members">Members</button><button class="ga3-nav" data-ga-page="eventverse">Eventverse</button><button class="ga3-nav" data-ga-page="requests">Requests</button><button class="ga3-nav" data-ga-page="arena">Arena</button><button class="ga3-nav" data-ga-page="arcade">Arcade</button><button class="ga3-nav" data-ga-page="confession">Confession</button><button class="ga3-nav" data-ga-page="activity">Activity</button><button class="ga3-nav ga3-ai-nav" data-ga-page="ai">✦ FFGC AI</button>
        </div>
        <div class="ga3-page active" data-ga-panel="overview"><div class="ga3-page-title"><div><small>OVERVIEW / 01</small><h3>Command Dashboard</h3><p>Website access and quick status controls.</p></div></div><div class="ga3-content" data-ga-content="overview"></div></div>
        <div class="ga3-page" data-ga-panel="members"><div class="ga3-page-title"><div><small>PEOPLE / 02</small><h3>Member Management</h3><p>Member records, points, teams and profile administration.</p></div></div><div class="ga3-content" data-ga-content="members"></div></div>
        <div class="ga3-page" data-ga-panel="eventverse"><div class="ga3-page-title"><div><small>EVENT OPERATIONS / 03</small><h3>Eventverse Control</h3><p>Open the dedicated event platform and manage task operations.</p></div></div><div class="ga3-content" data-ga-content="eventverse"></div></div>
        <div class="ga3-page" data-ga-panel="requests"><div class="ga3-page-title"><div><small>APPROVAL QUEUE / 04</small><h3>Profile Requests</h3><p>Review member profile, banner and bio submissions.</p></div></div><div class="ga3-content" data-ga-content="requests"></div></div>
        <div class="ga3-page" data-ga-panel="arena"><div class="ga3-page-title"><div><small>COMPETITION SYSTEMS / 05</small><h3>Arena Control</h3><p>Polls, nominations, check-ins, auctions and competition tools.</p></div></div><div class="ga3-content" data-ga-content="arena"></div></div>
        <div class="ga3-page" data-ga-panel="arcade"><div class="ga3-page-title"><div><small>ARCADE OPERATIONS / 06</small><h3>FFGC Arcade</h3><p>Set room availability and manage Arcade scorecards.</p></div></div><div class="ga3-content" data-ga-content="arcade"><div class="adminCard"><h3>Room Availability</h3><p class="muted">Set each room to FULL or FREE. Members will see FULL rooms as matches in progress.</p><div id="arcadeRoomAdminControls">Loading Arcade rooms…</div></div></div></div>
        <div class="ga3-page" data-ga-panel="confession"><div class="ga3-page-title"><div><small>PRIVATE SESSIONS / 06</small><h3>Confession Room</h3><p>Manage invitations, participants and room messages.</p></div></div><div class="ga3-content" data-ga-content="confession"></div></div>
        <div class="ga3-page" data-ga-panel="activity"><div class="ga3-page-title"><div><small>RECORDS / 07</small><h3>Activity & Communications</h3><p>Announcements, support inbox and administrative history.</p></div></div><div class="ga3-content" data-ga-content="activity"></div></div>
        <div class="ga3-page" data-ga-panel="ai"><div class="ga3-page-title"><div><small>INTELLIGENCE / 08</small><h3>FFGC AI God Admin</h3><p>Private AI command assistant. All changes require your approval.</p></div><span class="ga3-ai-secure">✦ GOD ADMIN ONLY</span></div>
          <div class="ga3-ai-shell">
            <div class="ga3-ai-top"><div><span class="ga3-ai-orb">✦</span><div><b>FFGC AI</b><small>PROFESSIONAL ARENA ASSISTANT</small></div></div><span id="ga3AiConnection" class="ga3-ai-status">Checking connection…</span></div>
            <div class="ga3-ai-note">Voice and text commands · Approval required for every change · AI data expires after 72 hours.</div>
            <div id="ga3AiMessages" class="ga3-ai-messages" aria-live="polite"><div class="ga3-ai-empty">Welcome to FFGC AI. Ask about members, points or the leaderboard.</div></div>
            <div id="ga3AiPending" class="ga3-ai-pending" hidden></div>
            <form id="ga3AiForm" class="ga3-ai-form"><textarea id="ga3AiInput" maxlength="2000" rows="2" placeholder="Type a command… e.g. Krish ke 500 points add karo" required></textarea><div class="ga3-ai-actions"><button type="button" id="ga3AiMic" class="ga3-ai-mic" aria-label="Use voice">🎙 Voice</button><button type="button" id="ga3AiSpeak" class="ga3-ai-mic" aria-pressed="false">🔊 Read replies: Off</button><span id="ga3AiVoiceStatus">Text + voice</span><button type="submit" id="ga3AiSend">Send ↗</button></div></form>
            <div class="ga3-ai-shortcuts"><button type="button" data-ai-prompt="Current leaderboard dikhao">Leaderboard</button><button type="button" data-ai-prompt="Krish ke current points batao">Find member</button><button type="button" data-ai-prompt="Available AI capabilities batao">Capabilities</button></div>
            <div class="ga3-ai-retention">Session history is private to God Admin and automatically deleted after 72 hours.</div>
          </div>
        </div>
      </div>
    </div>`;
  dashboard.appendChild(shell);
  const content=key=>shell.querySelector('[data-ga-content="'+key+'"]');
  // Unified single-page workspace: AI first, followed by every admin module.
  const unifiedMain=shell.querySelector('.ga3-main');
  const unifiedAI=shell.querySelector('[data-ga-panel="ai"]');
  if(unifiedMain&&unifiedAI) unifiedMain.prepend(unifiedAI);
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
  const headings=[...dashboard.querySelectorAll(':scope > h3.adminSub')];
  headings.forEach(h=>{
    let label=h.textContent.toLowerCase(),key='arena';
    if(label.includes('arcade')) key='arcade';
    else if(label.includes('member profile')) key='members';
    else if(label.includes('team control')||label.includes('members &')) key='members';
    else if(label.includes('task controls')) key='eventverse';
    else if(label.includes('announcement')||label.includes('support')||label.includes('activity')) key='activity';
    let node=h;
    while(node){
      const next=node.nextElementSibling;
      if(node!==h && node.matches('h3.adminSub')) break;
      move(node,key);
      node=next;
    }
  });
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

  // FFGC AI — admin-only UI. The server independently verifies the God Admin cookie.
  const aiPage=shell.querySelector('[data-ga-panel="ai"]');
  if(aiPage){
    const $ai=id=>aiPage.querySelector('#'+id);
    const messages=$ai('ga3AiMessages'), input=$ai('ga3AiInput'), pendingBox=$ai('ga3AiPending');
    let aiSession=sessionStorage.getItem('ffgc_ai_session')||crypto.randomUUID();
    sessionStorage.setItem('ffgc_ai_session',aiSession);
    let aiBusy=false, recognition=null, aiSpeak=false;
    const aiApi=async(url,opts={})=>{const r=await fetch(url,{credentials:'same-origin',...opts});let d={};try{d=await r.json()}catch{}if(!r.ok)throw Error(d.error||'Request failed ('+r.status+')');return d};
    const addMsg=(role,text)=>{const empty=messages.querySelector('.ga3-ai-empty');empty?.remove();const el=document.createElement('div');el.className='ga3-ai-msg '+(role==='user'?'user':'assistant');const who=document.createElement('small');who.textContent=role==='user'?'YOU':'FFGC AI';const body=document.createElement('div');body.textContent=text;el.append(who,body);messages.appendChild(el);messages.scrollTop=messages.scrollHeight;if(role==='assistant'&&aiSpeak&&window.speechSynthesis){window.speechSynthesis.cancel();const utterance=new SpeechSynthesisUtterance(text);utterance.lang='hi-IN';window.speechSynthesis.speak(utterance)}};
    const showPending=p=>{pendingBox.hidden=!p;pendingBox.replaceChildren();if(!p)return;const title=document.createElement('b');title.textContent='Approval required';const desc=document.createElement('p');desc.textContent=p.memberName+': '+(p.delta>0?'+':'')+p.delta+' points · '+p.before+' → '+p.after;const reason=document.createElement('small');reason.textContent='Reason: '+p.reason;const actions=document.createElement('div');actions.className='ga3-ai-approve-actions';const approve=document.createElement('button');approve.textContent='Approve & Execute';approve.addEventListener('click',async()=>{approve.disabled=true;try{const out=await aiApi('/api/ai/approve',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({sessionId:aiSession,actionId:p.id})});addMsg('assistant',out.message+' New balance: '+out.balance+'.');showPending(null)}catch(e){addMsg('assistant','Approval failed: '+e.message);approve.disabled=false}});const cancel=document.createElement('button');cancel.className='ghost';cancel.textContent='Cancel';cancel.addEventListener('click',async()=>{try{await aiApi('/api/ai/cancel',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({sessionId:aiSession})});showPending(null);addMsg('assistant','Pending operation cancelled.')}catch(e){addMsg('assistant',e.message)}});actions.append(approve,cancel);pendingBox.append(title,desc,reason,actions);};
    const loadAI=async()=>{try{const state=await aiApi('/api/ai/state');$ai('ga3AiConnection').textContent=state.configured?'AI ENGINE CONNECTED':'API KEY REQUIRED';$ai('ga3AiConnection').classList.toggle('ready',state.configured);const saved=await aiApi('/api/ai/session?id='+encodeURIComponent(aiSession));messages.replaceChildren();(saved.messages||[]).forEach(m=>addMsg(m.role,m.content));showPending(saved.pendingAction);if(!state.configured)addMsg('assistant','AI engine is not configured yet. Add GROQ_API_KEY to the Render environment to activate live commands.');}catch(e){$ai('ga3AiConnection').textContent='NOT CONNECTED';addMsg('assistant',e.message)}};
    $ai('ga3AiForm').addEventListener('submit',async e=>{e.preventDefault();const message=input.value.trim();if(!message||aiBusy)return;aiBusy=true;$ai('ga3AiSend').disabled=true;addMsg('user',message);input.value='';try{const out=await aiApi('/api/ai/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({sessionId:aiSession,message})});addMsg('assistant',out.answer);showPending(out.pendingAction)}catch(err){addMsg('assistant','Request failed: '+err.message)}finally{aiBusy=false;$ai('ga3AiSend').disabled=false}});
    aiPage.addEventListener('click',e=>{const b=e.target.closest('[data-ai-prompt]');if(b){input.value=b.dataset.aiPrompt;input.focus()}});
    const mic=$ai('ga3AiMic'), voiceStatus=$ai('ga3AiVoiceStatus'), speak=$ai('ga3AiSpeak');speak.addEventListener('click',()=>{aiSpeak=!aiSpeak;speak.textContent=aiSpeak?'🔊 Read replies: On':'🔊 Read replies: Off';speak.setAttribute('aria-pressed',String(aiSpeak));if(!aiSpeak&&window.speechSynthesis)window.speechSynthesis.cancel()});
    const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
    if(Speech){recognition=new Speech();recognition.lang='hi-IN';recognition.interimResults=false;recognition.maxAlternatives=1;recognition.onstart=()=>{voiceStatus.textContent='Listening…'};recognition.onresult=e=>{input.value=e.results[0][0].transcript;voiceStatus.textContent='Voice captured — press Send'};recognition.onerror=()=>{voiceStatus.textContent='Voice recognition unavailable'};recognition.onend=()=>{mic.disabled=false};mic.addEventListener('click',()=>{try{mic.disabled=true;recognition.start()}catch{mic.disabled=false;voiceStatus.textContent='Microphone busy'}})}else{mic.disabled=true;voiceStatus.textContent='Voice input not supported in this browser'}
    const originalActivate=activate;
    // Load the unified command console immediately; all module controls remain below it.
    if(!aiPage.dataset.loaded){aiPage.dataset.loaded='1';loadAI()}
    shell.addEventListener('click',e=>{if(e.target.closest('[data-ga-page="ai"],[data-ga-open-ai]'))activate('ai')});
  }

  activate('overview');
  dashboard.dataset.commandCenter='3.1';
  return true;
};

// Initial attempt plus a second attempt after successful God Admin login.
try { window.initGodAdminCommandCenter(); } catch (error) { console.error('FFGC command center initialization failed:', error); }