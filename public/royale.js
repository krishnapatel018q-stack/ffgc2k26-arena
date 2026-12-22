(()=>{
const groups=[
['overview','⌂','Overview',[]],
['confession','💬','Confession Room',[0,1]],
['eventverse','✦','Event Management',[2]],
['settings','⚙','Website Controls',[3]],
['announcements','◈','Announcements',[4,5]],
['support','✉','Support Box',[6,7]],
['profiles','◉','Profiles',[8,9]],
['teams','⚔','Teams',[10,11,12]],
['spotlight','✦','Hall of Spotlight',[13,14,15]],
['chamber','⚖','Decision Chamber',[16,17]],
['arcade','♟','Arcade Scorecards',[18,19]],
['leaderboard','♛','Leaderboard',[20,21]],
['elimination','●','Elimination',[22,23]],
['polls','☷','Polls & Nominations',[24,25,26,27,28]],
['checkin','📅','Daily Check-In',[29,30]],
['tasks','▣','Tasks',[31,32]],
['history','◷','Activity History',[33,34]]];
let current='overview';
function init(){const dash=document.getElementById('dashboard');if(!dash||dash.dataset.royale||dash.dataset.commandCenter==='3.1')return;dash.dataset.royale='1';const children=[...dash.children];const shell=document.createElement('div');shell.className='royale-shell';const side=document.createElement('aside');side.className='royale-side';const workspace=document.createElement('div');workspace.className='royale-workspace';const header=document.createElement('div');header.className='royale-top';header.innerHTML='<button type="button" class="royale-menu" aria-label="Open admin menu">☰</button><div><small>FFGC2K26 / GOD ADMIN</small><h2 id="royaleTitle">Command Center</h2></div><span class="royale-live">● CONTROL ACTIVE</span>';const home=document.createElement('div');home.className='royale-home';home.innerHTML='<div class="royale-welcome"><small>✦ OBSIDIAN ROYALE 4.0</small><h2>Welcome to your Command Center</h2><p>Choose a dedicated management area. All your original controls remain available.</p></div><div class="royale-tiles"></div>';workspace.append(header,home);side.innerHTML='<div class="royale-brand">✦ FFGC<span>2K26</span><small>GOD ADMIN CONSOLE</small></div><div class="royale-links"></div>';shell.append(side,workspace);dash.append(shell);
for(const [key,icon,title,indices] of groups){const section=document.createElement('div');section.className='royale-section';section.dataset.area=key;section.hidden=true;if(key!=='overview'){const heading=document.createElement('div');heading.className='royale-section-heading';heading.innerHTML='<small>GOD ADMIN / MANAGEMENT</small><h2>'+icon+' '+title+'</h2>';section.append(heading);for(const i of indices)if(children[i])section.append(children[i]);workspace.append(section)}const button=document.createElement('button');button.type='button';button.className='royale-link';button.dataset.go=key;button.textContent=icon+'  '+title;side.querySelector('.royale-links').append(button);if(key!=='overview'){const tile=document.createElement('button');tile.type='button';tile.className='royale-tile';tile.dataset.go=key;tile.innerHTML='<span>'+icon+'</span><strong>'+title+'</strong><small>Open controls ↗</small>';home.querySelector('.royale-tiles').append(tile)}}
// Preserve any future controls not accounted for by the initial layout.
const moved=new Set([...workspace.querySelectorAll('.royale-section > *')]);const leftover=children.filter(c=>!moved.has(c));if(leftover.length){const extra=document.createElement('div');extra.className='royale-section';extra.dataset.area='extras';extra.hidden=true;extra.innerHTML='<h2>Additional Controls</h2>';leftover.forEach(c=>extra.append(c));workspace.append(extra);const btn=document.createElement('button');btn.type='button';btn.className='royale-link';btn.dataset.go='extras';btn.textContent='✧  Additional Controls';side.querySelector('.royale-links').append(btn)}
const select=document.getElementById('siteMode');if(select&&!select.querySelector('option[value="shutdown"]')){const opt=document.createElement('option');opt.value='shutdown';opt.textContent='🔴 Complete Shutdown — God Admin only';select.append(opt);const warning=document.createElement('p');warning.className='royale-warning';warning.innerHTML='🔒 <b>Complete Shutdown:</b> All member pages and APIs are blocked. Only God Admin can sign in and reopen the Arena.';select.closest('form')?.append(warning)}
dash.addEventListener('click',e=>{const btn=e.target.closest('[data-go]');if(btn){show(btn.dataset.go);side.classList.remove('open')}if(e.target.closest('.royale-menu'))side.classList.toggle('open')});const settingsForm=select?.closest('form');if(settingsForm)settingsForm.addEventListener('submit',e=>{if(select.value==='shutdown'&&!confirm('COMPLETE SHUTDOWN: All members will lose access immediately. God Admin can reopen the Arena. Continue?'))e.preventDefault()},true);
show('overview')}
function show(key){current=key;const dash=document.getElementById('dashboard');if(!dash?.dataset.royale)return;dash.querySelector('.royale-home').hidden=key!=='overview';dash.querySelectorAll('.royale-section').forEach(el=>el.hidden=el.dataset.area!==key);dash.querySelectorAll('[data-go]').forEach(el=>el.classList.toggle('active',el.dataset.go===key));dash.querySelector('#royaleTitle').textContent=groups.find(x=>x[0]===key)?.[2]||'Additional Controls';dash.querySelector('.royale-workspace').scrollIntoView({block:'start',behavior:'smooth'})}
document.addEventListener('DOMContentLoaded',init);
})();
