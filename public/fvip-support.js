(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = value => String(value == null ? '' : value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let active=false, memberName='', members=[], step='menu', history=[], selected=[];
  const endpoint = async (path, body) => {
    const r=await fetch(path,{method:body?'POST':'GET',credentials:'same-origin',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined,cache:'no-store'});
    const d=await r.json().catch(()=>({}));
    if(!r.ok) throw new Error(d.error||'Request failed');
    return d;
  };
  function style(){
    if($('fvipAssistantStyles'))return;
    const s=document.createElement('style');s.id='fvipAssistantStyles';
    s.textContent='.fvip-assistant{display:none;margin:18px 0;padding:18px;border:1px solid #a9874b;border-radius:20px;background:radial-gradient(circle at 90% 0%,#7c5a2633,transparent 42%),linear-gradient(145deg,#17130d,#090909);color:#f7edd7;box-shadow:0 18px 50px #0008}.fvip-assistant.is-open{display:block}.fvip-welcome{position:relative;overflow:hidden;text-align:center;padding:28px 14px 24px;border:1px solid #b99858;border-radius:16px;background:linear-gradient(135deg,#251b0c,#0d0b08);animation:fvipEnter .7s ease both}.fvip-welcome:before{content:"";position:absolute;inset:-70%;background:conic-gradient(from 0deg,transparent,#d7b66a33,transparent 30%);animation:fvipSpin 5s linear infinite}.fvip-welcome>*{position:relative}.fvip-crown{font-size:38px;color:#f2d38a;text-shadow:0 0 22px #e6bb62;animation:fvipCrown 1.2s ease both}.fvip-welcome h2{margin:9px 0;color:#f6dfaa;font-size:clamp(24px,5vw,34px);letter-spacing:1px}.fvip-welcome p{margin:0;color:#d2c3a3;font-size:11px;letter-spacing:2px}.fvip-menu-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-top:16px}.fvip-menu-btn,.fvip-action{width:100%;padding:14px 12px;border:1px solid #765e36;border-radius:12px;background:linear-gradient(135deg,#211b12,#111);color:#f6e7c7;text-align:left;font-weight:800;cursor:pointer}.fvip-menu-btn small{display:block;margin-top:5px;color:#b7a37e;font-size:10px;font-weight:500}.fvip-menu-btn:hover,.fvip-action:hover{border-color:#e0bd70;background:#302413}.fvip-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:3px 0 15px}.fvip-head h3{margin:0;color:#f0d59b}.fvip-kicker{font-size:9px;letter-spacing:2px;color:#bfa36c}.fvip-form{display:grid;gap:11px}.fvip-form label{display:grid;gap:6px;color:#dfcfad;font-size:12px}.fvip-form input,.fvip-form textarea,.fvip-form select{width:100%;box-sizing:border-box;padding:12px;border:1px solid #59492e;border-radius:10px;background:#090909;color:#fff}.fvip-form textarea{min-height:86px;resize:vertical}.fvip-form .fvip-checks{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;max-height:260px;overflow:auto;padding:8px;border:1px solid #4c3d27;border-radius:10px}.fvip-checks label{display:flex;align-items:center;gap:7px;padding:6px}.fvip-checks input{width:auto}.fvip-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px}.fvip-action{width:auto;text-align:center}.fvip-action.primary{background:linear-gradient(100deg,#9a773b,#d5b66f);color:#171109;border-color:#e5ca8b}.fvip-status{margin:12px 0;padding:11px;border:1px solid #5c4a2c;border-radius:10px;color:#dfcca5;font-size:12px}.fvip-status.ok{border-color:#3d8060;color:#a6edc8}.fvip-status.bad{border-color:#9b4e4e;color:#ffc0c0}.fvip-request{padding:12px;margin:9px 0;border:1px solid #4e412d;border-radius:11px;background:#100e0a}.fvip-request strong{color:#f0d59b}.fvip-request small{display:block;color:#a99a7c;margin-top:5px}.fvip-command-hint{margin-top:9px;color:#a99570;font-size:10px}.fvip-admin-item{padding:14px;margin:10px 0;border:1px solid #6a5737;border-radius:12px;background:#15120d}.fvip-admin-item p{white-space:pre-wrap;color:#d4c6a9}.fvip-admin-actions{display:flex;gap:8px;flex-wrap:wrap}.fvip-admin-actions button{padding:8px 12px;border-radius:8px;border:1px solid #806b45;background:#211a10;color:#f4e3bd}.fvip-admin-actions button[data-fvip-admin="reject"]{border-color:#8b4c4c;color:#ffc0c0}@keyframes fvipEnter{from{opacity:0;transform:translateY(16px) scale(.97);filter:blur(5px)}to{opacity:1;transform:none;filter:none}}@keyframes fvipSpin{to{transform:rotate(360deg)}}@keyframes fvipCrown{0%{opacity:0;transform:translateY(-22px) scale(.5)}70%{transform:translateY(4px) scale(1.12)}100%{opacity:1;transform:none}}@media(max-width:520px){.fvip-menu-grid{grid-template-columns:1fr}.fvip-assistant{padding:12px}.fvip-form .fvip-checks{grid-template-columns:1fr}}';
    document.head.appendChild(s);
  }
  function host(){
    let el=$('fvipAssistant');if(!el){el=document.createElement('section');el.id='fvipAssistant';el.className='fvip-assistant';$('supportMemberForm')?.before(el);}return el;
  }
  function nav(title,sub){return '<div class="fvip-head"><div><div class="fvip-kicker">FFGC • FEATURED VIP ACCESS</div><h3>'+esc(title)+'</h3></div><span>♛</span></div>'+(sub?'<p class="muted">'+esc(sub)+'</p>':'');}
  function actions(back=true){return '<div class="fvip-actions">'+(back?'<button type="button" class="fvip-action" data-fvip="back">← Back</button>':'')+'<button type="button" class="fvip-action" data-fvip="home">Main Menu</button><button type="button" class="fvip-action" data-fvip="cancel">Cancel</button></div>';}
  function show(html){const el=host();el.innerHTML=html;el.classList.add('is-open');}
  function menu(){
    step='menu';
    show('<div class="fvip-head"><div><div class="fvip-kicker">GOD ADMIN • PRIVATE ASSISTANCE</div><h3>Welcome to FVIP Support</h3></div><span>♛</span></div><div class="fvip-menu-grid">'+
      '<button class="fvip-menu-btn" data-fvip="confession">01 · Confession Room<small>Choose participants and submit a room request</small></button>'+
      '<button class="fvip-menu-btn" data-fvip="checkin">02 · Today’s Check-in<small>View checked-in and pending members</small></button>'+
      '<button class="fvip-menu-btn" data-fvip="poll">03 · Request for a Poll<small>Submit title, description and voting options</small></button>'+
      '<button class="fvip-menu-btn" data-fvip="help">04 · VIP Help Desk<small>Report a problem or message God Admin</small></button>'+
      '<button class="fvip-menu-btn" data-fvip="review">05 · Request for a Member Review<small>Submit a member concern for review</small></button>'+
      '<button class="fvip-menu-btn" data-fvip="score">06 · Request for a Score Correction<small>Ask God Admin to verify a score</small></button>'+
      '<button class="fvip-menu-btn" data-fvip="suggest">07 · VIP Suggestions<small>Website, features, general or next VIP suggestion</small></button>'+
      '<button class="fvip-menu-btn" data-fvip="mine">08 · My Submitted Requests<small>Track pending and completed requests</small></button>'+
      '</div><div class="fvip-command-hint">Type FVIP again below at any time to reset this menu.</div>');
  }
  function welcome(){
    step='welcome';
    const el=host();el.innerHTML='<div class="fvip-welcome"><div class="fvip-crown">♛</div><p>FEATURED VIP • EXCLUSIVE ACCESS</p><h2>Welcome, '+esc(memberName)+'</h2><p>YOUR PRIVATE FFGC SUPPORT DESK</p></div>';el.classList.add('is-open');
    window.setTimeout(()=>{if(active&&step==='welcome')menu();},2200);
  }
  function form(title,fields,kind,sub){
    step=kind;show(nav(title,sub)+'<form class="fvip-form" id="fvipDynamicForm">'+fields+'</form>'+actions());
    $('fvipDynamicForm').addEventListener('submit',async e=>{e.preventDefault();const f=e.currentTarget;const data={};new FormData(f).forEach((v,k)=>{if(data[k]!==undefined){data[k]=Array.isArray(data[k])?data[k].concat(v):[data[k],v]}else data[k]=v;});if(kind==='confession')data.memberIds=[...f.querySelectorAll('[name="memberIds"]:checked')].map(x=>x.value);if(kind==='poll'){data.options=[...f.querySelectorAll('[name="option"]')].map(x=>x.value.trim()).filter(Boolean);data.resultsVisible=f.elements.resultsVisible.checked;data.type=f.elements.type.value;}if(kind==='help')data.category=f.elements.category.value;if(kind==='suggest')data.category=f.elements.category.value;
      try{const result=await endpoint('/api/fvip/requests',{type:kind,payload:data});show(nav('Request submitted')+'<div class="fvip-status ok">✓ '+esc(result.message||'Your request has been submitted to God Admin.')+'</div>'+actions());step='submitted';}catch(err){const box=$('fvipAssistant');let note=box.querySelector('.fvip-status');if(!note){note=document.createElement('div');note.className='fvip-status bad';f.appendChild(note);}note.textContent=err.message;}
    });
  }
  function memberOptions(){return members.map(m=>'<option value="'+esc(m.id)+'">'+esc(m.name)+'</option>').join('');}
  function renderConfession(){form('Request for a Confession Room','<label>Select participants <span class="fvip-kicker">Choose one or more members</span><div class="fvip-checks">'+members.map(m=>'<label><input type="checkbox" name="memberIds" value="'+esc(m.id)+'"> '+esc(m.name)+'</label>').join('')+'</div></label><p class="fvip-kicker">Your selection will be sent to God Admin for review.</p>','confession');}
  function renderPoll(){form('Request for a Poll','<label>Poll Title<input name="title" maxlength="150" required placeholder="Enter poll title"></label><label>Poll Description<textarea name="description" maxlength="2000" required placeholder="Explain what members are voting on"></textarea></label><label>Poll Type<select name="type"><option value="normal">Normal Poll</option><option value="nomination">Nominations Poll</option></select></label><div id="fvipPollOptions"><label>Option 1<input name="option" maxlength="120" required></label><label>Option 2<input name="option" maxlength="120" required></label><button type="button" class="fvip-action" id="fvipAddOption">＋ Add More Options</button></div><label><span><input type="checkbox" name="resultsVisible"> Show live results to members</span></label><button class="fvip-action primary" type="submit">Submit Poll Request</button>','poll');const type=$('fvipDynamicForm').elements.type,opts=$('fvipPollOptions');type.addEventListener('change',()=>{opts.hidden=type.value==='nomination';opts.querySelectorAll('input').forEach(x=>x.required=type.value==='normal');});$('fvipAddOption').addEventListener('click',()=>{const n=opts.querySelectorAll('input').length+1;if(n>20)return;const label=document.createElement('label');label.textContent='Option '+n;const input=document.createElement('input');input.name='option';input.maxLength=120;input.required=type.value==='normal';label.appendChild(input);opts.insertBefore(label,$('fvipAddOption'));});}
  function renderCheckin(){
    step='checkin';show(nav('Today’s Check-in','Choose which member group you want to view.')+'<div class="fvip-menu-grid"><button class="fvip-menu-btn" data-fvip="checkin-normal">Normal Member List<small>Checked in / Pending</small></button><button class="fvip-menu-btn" data-fvip="checkin-vip">VIP Member List<small>Checked in / Pending</small></button></div>'+actions());
  }
  async function checkins(group){
    step='checkins-'+group;
    show(nav(group==='normal'?'Normal Member List':'VIP Member List','Select members using the checkboxes, then choose Auto Check-in.'));
    try{
      const d=await endpoint('/api/fvip/checkins'),rows=d[group]||[];
      const checked=rows.filter(x=>x.checkedIn),pending=rows.filter(x=>!x.checkedIn);
      const list=rows.map(x=>'<label class="fvip-request fvip-checkin-row"><span><input type="checkbox" class="fvip-auto-checkin-member" value="'+esc(x.id)+'"> <strong>'+esc(x.name)+'</strong></span><small>'+(x.checkedIn?'✓ Already checked in today':'◷ Pending check-in')+'</small></label>').join('');
      const html='<div class="fvip-status ok">Checked In · '+checked.length+' &nbsp; | &nbsp; Pending · '+pending.length+'</div>'+
        '<div class="fvip-actions" style="align-items:center"><button type="button" class="fvip-action primary" data-fvip-auto-checkin="'+group+'">✓ Auto Check-in Selected</button><span class="fvip-kicker" id="fvipSelectedCount">0 selected</span></div>'+
        (list||'<div class="fvip-status">No members found.</div>');
      show(nav(group==='normal'?'Normal Member List':'VIP Member List','Tick only the members you want to check in.')+html+actions());
      const updateCount=()=>{const n=host().querySelectorAll('.fvip-auto-checkin-member:checked').length;const el=$('fvipSelectedCount');if(el)el.textContent=n+' selected';};
      host().querySelectorAll('.fvip-auto-checkin-member').forEach(input=>input.addEventListener('change',updateCount));
    }catch(e){show(nav('Check-in unavailable')+'<div class="fvip-status bad">'+esc(e.message)+'</div>'+actions());}
  }
  async function myRequests(){step='mine';show(nav('My Submitted Requests','Your request history and current status.'));try{const d=await endpoint('/api/fvip/requests');const list=d.requests||[];show(nav('My Submitted Requests','Your request history and current status.')+(list.map(r=>'<div class="fvip-request"><strong>'+esc(r.label)+'</strong><small>'+esc(r.status.toUpperCase())+' · '+esc(new Date(r.createdAt).toLocaleString())+'</small><p>'+esc(r.summary||'')+'</p>'+(r.adminReply?'<small>God Admin: '+esc(r.adminReply)+'</small>':'')+'</div>').join('')||'<div class="fvip-status">You have not submitted any requests yet.</div>')+actions());}catch(e){show(nav('Unable to load requests')+'<div class="fvip-status bad">'+esc(e.message)+'</div>'+actions());}}
  async function start(){
    try{const d=await endpoint('/api/fvip/state');if(!d.eligible)throw new Error('Featured VIP access required');active=true;memberName=d.name;members=d.members||[];history=[];welcome();}
    catch(e){active=false;if(e.message==='Member login required. Sign in with your own FFGC Private ID; God Admin login is not needed.')throw new Error('First log in to your own Member Profile using your FFGC Private ID. You do not need God Admin credentials.');throw e;}
  }
  function openForm(kind){
    if(kind==='confession')return renderConfession();
    if(kind==='poll')return renderPoll();
    if(kind==='help')return form('VIP Help Desk','<label>Request Type<select name="category"><option value="problem">Report a Problem</option><option value="correction">Request Website / Profile Correction</option><option value="message">Message God Admin</option></select></label><label>Details<textarea name="details" maxlength="1500" required placeholder="Explain your issue or message"></textarea></label><button class="fvip-action primary" type="submit">Submit Request</button>','help');
    if(kind==='review')return form('Request for a Member Review','<label>Select Member<select name="targetId" required><option value="">Choose member</option>'+memberOptions()+'</select></label><label>Review Reason<input name="reason" maxlength="250" required placeholder="Reason for review"></label><label>Supporting Details<textarea name="details" maxlength="1500" required></textarea></label><button class="fvip-action primary" type="submit">Submit Request</button>','review');
    if(kind==='score')return form('Request for a Score Correction','<label>Select Member<select name="targetId" required><option value="">Choose member</option>'+memberOptions()+'</select></label><label>Current Score<input name="currentScore" type="number" min="0" max="10000000" required></label><label>Expected Correction<input name="expectedScore" type="number" min="0" max="10000000" required></label><label>Reason<textarea name="reason" maxlength="1000" required></textarea></label><button class="fvip-action primary" type="submit">Submit Request</button>','score');
    if(kind==='suggest')return form('VIP Suggestions','<label>Suggestion Category<select name="category"><option value="website">Website Improvement</option><option value="feature">New Feature Suggestion</option><option value="general">General FFGC Suggestion</option><option value="next-vip">Next VIP Suggestion</option></select></label><label>Your Suggestion<textarea name="details" maxlength="1500" required placeholder="Write your suggestion"></textarea></label><button class="fvip-action primary" type="submit">Submit Suggestion</button>','suggest');
  }
  document.addEventListener('click',async e=>{
    const auto=e.target.closest('[data-fvip-auto-checkin]');
    if(!auto||!active)return;
    const ids=[...host().querySelectorAll('.fvip-auto-checkin-member:checked')].map(x=>x.value);
    if(!ids.length){const box=host().querySelector('.fvip-status');if(box){box.className='fvip-status bad';box.textContent='Select at least one member first.';}return;}
    if(!window.confirm('Auto check-in '+ids.length+' selected member(s) for today?'))return;
    auto.disabled=true;auto.textContent='Processing…';
    try{
      const result=await endpoint('/api/fvip/checkins/auto',{memberIds:ids});
      await checkins(auto.dataset.fvipAutoCheckin);
      const status=host().querySelector('.fvip-status');
      if(status){status.className='fvip-status ok';status.textContent='✓ Auto check-in complete: '+result.checkedIn+' checked in, '+result.alreadyCheckedIn+' were already checked in.';}
    }catch(err){
      auto.disabled=false;auto.textContent='✓ Auto Check-in Selected';
      const status=host().querySelector('.fvip-status');
      if(status){status.className='fvip-status bad';status.textContent=err.message;}
    }
  });
  document.addEventListener('click',e=>{
    const b=e.target.closest('[data-fvip]');if(!b||!active)return;
    const a=b.dataset.fvip;
    if(a==='home'){menu();return;}
    if(a==='cancel'){active=false;host().classList.remove('is-open');step='menu';return;}
    if(a==='back'){if(step==='checkins-normal'||step==='checkins-vip'){renderCheckin();return;}menu();return;}
    if(a==='confession'||a==='poll'||a==='help'||a==='review'||a==='score'||a==='suggest'){openForm(a);return;}
    if(a==='checkin'){renderCheckin();return;}
    if(a==='checkin-normal'||a==='checkin-vip'){checkins(a==='checkin-normal'?'normal':'vip');return;}
    if(a==='mine'){myRequests();return;}
  });
  document.addEventListener('submit',e=>{
    if(e.target.id!=='supportMemberForm')return;
    const input=e.target.elements.text, value=input.value.trim();
    if(value.toUpperCase()==='FVIP'){
      e.preventDefault();e.stopImmediatePropagation();
      if(active){menu();return;}
      start().catch(err=>{show(nav('Featured VIP access required')+'<div class="fvip-status bad">'+esc(err.message||'This assistant is available only to Featured VIP members.')+'</div><div class="fvip-actions"><button type="button" class="fvip-action" data-fvip="cancel">Close</button></div>');});
      return;
    }
    if(active){e.preventDefault();e.stopImmediatePropagation();input.value='';const note=host().querySelector('.fvip-command-hint');if(note)note.textContent='Use the menu buttons. Type FVIP to reset the menu.';}
  },true);
  async function renderAdmin(){
    const box=$('fvipAdminRequests'),pollBox=$('fvipAdminPollRequests');if(!box&&!pollBox)return;
    try{
      const d=await endpoint('/api/fvip/admin');const reqs=d.requests||[];
      const card=r=>'<article class="fvip-admin-item"><div class="fvip-kicker">'+esc(r.type.toUpperCase())+' · '+esc(r.status.toUpperCase())+'</div><strong>'+esc(r.memberName)+' — '+esc(r.label)+'</strong><small>'+esc(new Date(r.createdAt).toLocaleString())+'</small><p>'+esc(r.summary||'')+'</p><details><summary>View submitted details</summary><pre style="white-space:pre-wrap;color:#d7c8a8">'+esc(JSON.stringify(r.payload,null,2))+'</pre></details>'+(r.status==='pending'?'<div class="fvip-admin-actions"><button data-fvip-admin="approve" data-id="'+esc(r.id)+'">Approve</button><button data-fvip-admin="reject" data-id="'+esc(r.id)+'">Reject</button></div>':'')+'</article>';
      const pollReqs=reqs.filter(r=>r.type==='poll'),otherReqs=reqs.filter(r=>r.type!=='poll');
      if(pollBox)pollBox.innerHTML=pollReqs.map(card).join('')||'<p class="muted">No Featured VIP poll requests.</p>';
      if(box)box.innerHTML=otherReqs.map(card).join('')||'<p class="muted">No other Featured VIP requests yet.</p>';
    }catch(e){if(box)box.innerHTML='<p class="muted">Featured VIP request inbox is unavailable until God Admin logs in.</p>';if(pollBox)pollBox.innerHTML='<p class="muted">Poll requests are unavailable until God Admin logs in.</p>';}
  }
  document.addEventListener('click',e=>{
    const b=e.target.closest('[data-fvip-admin]');if(!b)return;
    endpoint('/api/fvip/admin',{action:b.dataset.fvipAdmin,id:b.dataset.id}).then(()=>renderAdmin()).catch(err=>alert(err.message));
  });
  document.addEventListener('click',e=>{if(e.target.closest('#supportInboxRefresh'))renderAdmin();});
  setInterval(renderAdmin,15000);
  document.addEventListener('DOMContentLoaded',()=>{style();host();renderAdmin();});
  style();host();renderAdmin();
})();