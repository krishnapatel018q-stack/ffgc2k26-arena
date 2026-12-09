(()=>{
'use strict';

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
}[c]));

let state = null;
let busy = false;
let lastError = '';
let replyTarget = null;
let liveSource = null;
let typingTimer = null;

async function api(path, body) {
  const r = await fetch('/api/confession/' + path, {
    method: body ? 'POST' : 'GET',
    headers: {'Content-Type':'application/json'},
    credentials: 'same-origin',
    cache: 'no-store',
    body: body ? JSON.stringify(body) : undefined
  });

  let d = {};
  try { d = await r.json(); } catch {}
  if (!r.ok) throw Error(d.error || 'Request failed (' + r.status + ')');
  return d;
}

function say(e) {
  alert(e.message || String(e));
}

function readAsDataUrl(file) {
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(reader.result);
    reader.onerror=()=>reject(new Error('Image could not be read on this device.'));
    reader.readAsDataURL(file);
  });
}

async function imageUploadData(file) {
  if(!file || !/^image\/(jpeg|png|webp|gif)$/.test(file.type)) throw new Error('Choose a JPG, PNG, WEBP or GIF image.');
  if(file.type==='image/gif') {
    if(file.size>7*1024*1024) throw new Error('GIF images must be 7 MB or smaller.');
    return readAsDataUrl(file);
  }
  if(file.size<=5*1024*1024) return readAsDataUrl(file);
  if(typeof createImageBitmap!=='function') throw new Error('This image is too large. Choose an image under 5 MB.');
  let bitmap;
  try { bitmap=await createImageBitmap(file); }
  catch { throw new Error('This image format could not be prepared. Try saving it as JPG or PNG.'); }
  try {
    const scale=Math.min(1,1800/Math.max(bitmap.width,bitmap.height));
    const canvas=document.createElement('canvas');
    canvas.width=Math.max(1,Math.round(bitmap.width*scale));
    canvas.height=Math.max(1,Math.round(bitmap.height*scale));
    const ctx=canvas.getContext('2d');
    if(!ctx) throw new Error('Image processing is unavailable on this device.');
    ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
    const mime=file.type==='image/png'?'image/webp':file.type;
    let blob=await new Promise(resolve=>canvas.toBlob(resolve,mime,.82));
    if(!blob) throw new Error('Image compression failed.');
    if(blob.size>7*1024*1024) blob=await new Promise(resolve=>canvas.toBlob(resolve,mime,.62));
    if(!blob||blob.size>7*1024*1024) throw new Error('Image is still larger than 7 MB after compression.');
    return await readAsDataUrl(blob);
  } finally { bitmap.close?.(); }
}

function showConfessionImage(src) {
  let viewer=document.getElementById('cfImageViewer');
  if(!viewer){
    viewer=document.createElement('div');
    viewer.id='cfImageViewer';
    viewer.innerHTML='<button type="button" class="cf-image-viewer-close" aria-label="Close image">×</button><img alt="Full-screen shared image">';
    document.body.appendChild(viewer);
    viewer.addEventListener('click',e=>{if(e.target===viewer||e.target.closest('.cf-image-viewer-close'))viewer.classList.remove('is-open');});
  }
  const image=viewer.querySelector('img');
  image.src=src;
  viewer.classList.add('is-open');
  document.body.classList.add('cf-image-viewer-open');
  viewer.querySelector('button').focus({preventScroll:true});
}

document.addEventListener('click',e=>{
  const image=e.target.closest('#confessionRoom .cf-msg img, #confessionAdmin .cf-msg img');
  if(image){e.preventDefault();showConfessionImage(image.currentSrc||image.src);}
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){
    const viewer=document.getElementById('cfImageViewer');
    if(viewer?.classList.contains('is-open')){
      viewer.classList.remove('is-open');
      document.body.classList.remove('cf-image-viewer-open');
    }
  }
});
// Discourage casual saving/copying. Browser-level controls cannot block OS screenshots.
['contextmenu','dragstart'].forEach(type=>{
  document.addEventListener(type,e=>{
    if(e.target.closest('#confessionRoom, #confessionAdmin, #cfImageViewer')) e.preventDefault();
  });
});
document.addEventListener('click',e=>{
  const close=e.target.closest('#cfImageViewer .cf-image-viewer-close');
  if(close || e.target.id==='cfImageViewer'){
    document.body.classList.remove('cf-image-viewer-open');
  }
});

function chatMarkup(room) {
  const pinned=(room.messages||[]).find(m=>m.pinned);
  return `<div class="cf-chat-tools">
    <input class="cf-chat-search" type="search" placeholder="Search this conversation…" aria-label="Search messages">
    <span>${(room.messages||[]).length} messages</span>
  </div>
  ${pinned?`<div class="cf-pinned"><span>PINNED MESSAGE</span><b>${esc(pinned.text||'Image shared')}</b></div>`:''}
  <div class="cf-chat" id="cfChat">
    ${(room.messages || []).map(m => {
      const reply=(room.messages||[]).find(x=>x.id===m.replyTo);
      const reactions=Object.values(m.reactions||{}).reduce((a,e)=>(a[e]=(a[e]||0)+1,a),{});
      return `
      <article class="cf-msg ${m.isMe ? 'cf-mine' : ''} ${m.isAdmin ? 'cf-official cf-god-admin-message' : ''}" data-message-id="${esc(m.id)}">
        ${m.isAdmin
          ? `<div class="cf-official-heading"><span class="cf-official-crown">♛</span><span>GOD ADMIN</span><small>OFFICIAL MESSAGE</small></div>`
          : `<b>${esc(m.name)}</b>`}
        ${reply?`<div class="cf-reply-preview"><strong>${esc(reply.name)}</strong><span>${esc(reply.text||'Image shared')}</span></div>`:''}
        ${m.text ? `<p>${esc(m.text)}</p>` : ''}
        ${m.media ? `<img loading="lazy" src="/api/confession/media?id=${encodeURIComponent(m.id)}" alt="Shared image">` : ''}
        <small>${new Date(m.at).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}${m.edited?' · edited':''}${m.pinned?' · pinned':''}</small>
        <div class="cf-message-actions">
          <button type="button" data-msg-action="reply" data-id="${esc(m.id)}">↩ Reply</button>
          ${state?.admin?`<button type="button" data-msg-action="react" data-emoji="👍" data-id="${esc(m.id)}">👍</button><button type="button" data-msg-action="react" data-emoji="❤️" data-id="${esc(m.id)}">❤️</button><button type="button" data-msg-action="react" data-emoji="😂" data-id="${esc(m.id)}">😂</button>`:''}
          ${state?.admin?`<button type="button" data-msg-action="delete" data-id="${esc(m.id)}">Delete</button><button type="button" data-msg-action="${m.pinned?'unpin':'pin'}" data-id="${esc(m.id)}">${m.pinned?'Unpin':'Pin'}</button>`:''}
        </div>
        ${Object.keys(reactions).length?`<div class="cf-reactions">${Object.entries(reactions).map(([e,n])=>`<span>${e} ${n}</span>`).join('')}</div>`:''}
      </article>`;
    }).join('') || '<div class="cf-chat-empty">No messages yet. Start the conversation.</div>'}
  </div>
  ${room.typing?.length?`<div class="cf-typing">${esc(room.typing.join(', '))} typing…</div>`:''}`;
}

/* ADMIN PANEL */
function renderAdmin() {
  const box = $('confessionAdmin');
  if (!box) return;

  // IMPORTANT: Never replace the Admin Panel while the admin
  // is interacting with any control inside it.
  if (box.contains(document.activeElement)) return;

  // Preserve checked members and unsent message.
  const selectedIds = [
    ...box.querySelectorAll('.cf-member-pick input[name="memberId"]:checked')
  ].map(x => x.value);

  const oldMessage = $('cfAdminSend')?.elements?.text?.value || '';

  if (!state) {
    box.innerHTML = `
      <div class="cf-card">
        <b>Confession Room Controls</b>
        <p class="cf-muted">${esc(lastError || 'Connecting...')}</p>
        <button type="button" id="cfRetry">Retry</button>
      </div>`;
    $('cfRetry')?.addEventListener('click', refresh);
    return;
  }

  if (!state.admin) {
    box.innerHTML = `
      <div class="cf-card">
        <b>God Admin access required</b>
        <p class="cf-muted">God Admin account se login karke refresh karein.</p>
        <button type="button" id="cfRetry">Refresh Status</button>
      </div>`;
    $('cfRetry')?.addEventListener('click', refresh);
    return;
  }

  const room = state.room;
  const members = state.members || [];
  let html = '';

  if (!room) {
    html = `
      <div class="cf-card cf-create-card">
        <div class="cf-head">
          <b>Create Confession Room</b>
          <span>GOD ADMIN</span>
        </div>

        <p>Select invited members for this private session.</p>

        <div class="cf-member-pick">
          ${members.map(m => `
            <label>
              <input type="checkbox"
                name="memberId"
                value="${esc(m.id)}">
              ${esc(m.name)}
            </label>
          `).join('') || '<p class="cf-muted">No members available.</p>'}
        </div>

        <form id="cfCreate">
          <button type="submit">＋ Create Confession Room</button>
        </form>
      </div>`;
  } else {
    html = `
      <div class="cf-card">
        <div class="cf-head">
          <b>Active Session Controls</b>
          <span class="cf-live">LIVE</span>
        </div>

        <div class="cf-admin-list">
          ${room.participants.map(p => `
            <div class="cf-admin-person">
              <b>${esc(p.name)}</b>
              <small>
                ${p.verified ? 'Verified' : 'Not entered'}
                ${p.removed ? ' · Removed' : ''}
              </small>

              <div class="cf-actions">
                <button type="button"
                  data-cf="mute"
                  data-id="${esc(p.id)}"
                  data-value="${!p.muted}"
                  ${p.removed ? 'disabled' : ''}>
                  ${p.muted ? 'Unmute' : 'Mute'}
                </button>

                <button type="button"
                  data-cf="media"
                  data-id="${esc(p.id)}"
                  data-value="${!p.mediaAllowed}"
                  ${p.removed ? 'disabled' : ''}>
                  ${p.mediaAllowed ? 'Disable Media' : 'Allow Media'}
                </button>

                <button type="button"
                  class="cf-danger"
                  data-cf="remove"
                  data-id="${esc(p.id)}"
                  ${p.removed ? 'disabled' : ''}>
                  Remove
                </button>
              </div>
            </div>
          `).join('')}
        </div>

        <div class="cf-composer-wrap">
          <div class="cf-composer-label"><span>GOD ADMIN MESSAGE</span><small>Choose how members receive it</small></div>
          <form id="cfAdminSend" class="cf-send cf-admin-composer">
            <div class="cf-replying" id="cfReplying" hidden></div><textarea name="text" maxlength="1500" placeholder="Write your message here..." required></textarea>
            <button type="submit" class="cf-send-text">↗ Send Message</button>
          </form>
        </div>

        <form id="cfAdminMedia" class="cf-send">
          <input type="file"
            name="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            required>
          <button type="submit">Send Photo as God Admin</button>
        </form>

        <div class="cf-admin-chat">
          <div class="cf-chat-heading cf-admin-chat-heading"><div><span class="cf-chat-eyebrow">LIVE PRIVATE CHANNEL</span><h3>Session Conversation</h3><p>Messages from invited participants appear here.</p></div><span class="cf-connection">● LIVE</span></div>
          ${chatMarkup(room)}
        </div>

        <button type="button"
          class="cf-danger"
          id="cfClose">
          Close Room &amp; Delete Chat
        </button>
      </div>`;
  }

  box.innerHTML = html;

  // Restore selected checkboxes after rendering.
  selectedIds.forEach(id => {
    const cb = [...box.querySelectorAll(
      '.cf-member-pick input[name="memberId"]'
    )].find(x => x.value === id);

    if (cb) cb.checked = true;
  });

  if ($('cfAdminSend')?.elements?.text) {
    $('cfAdminSend').elements.text.value = oldMessage;
  }

  /* CREATE ROOM */
  const create = $('cfCreate');

  if (create) {
    create.onsubmit = async e => {
      e.preventDefault();

      const ids = [
        ...box.querySelectorAll(
          '.cf-member-pick input[name="memberId"]:checked'
        )
      ].map(x => x.value);

      if (!ids.length) {
        alert('At least one member select karo.');
        return;
      }

      // Release focus before refreshing the panel.
      document.activeElement?.blur();

      try {
        await api('admin', {
          action: 'create',
          memberIds: ids
        });
        await refresh();
      } catch (err) {
        say(err);
      }
    };
  }

  /* ADMIN TEXT MESSAGE */
  const af = $('cfAdminSend');

  if (af) {
    af.onsubmit = async e => {
      e.preventDefault();

      const message = af.elements.text.value.trim();
      if (!message) return;
      const button = af.querySelector('button[type="submit"]');
      if (button) button.disabled = true;
      document.activeElement?.blur();
      try {
        await api('admin-message', {text:message,replyTo:replyTarget?.id||''});
        replyTarget=null;
        af.elements.text.value = '';
        await refresh();
      } catch (err) {
        say(err);
      } finally {
        if (button) button.disabled = false;
      }
    };
  }

  /* ADMIN IMAGE — validate, compress large photos, and surface upload errors. */
  const adminMedia = $('cfAdminMedia');
  if (adminMedia) {
    adminMedia.onsubmit = async e => {
      e.preventDefault();
      const f=adminMedia.elements.file.files[0];
      if(!f)return;
      const button=adminMedia.querySelector('button[type="submit"]');
      const label=button?.textContent||'Send Photo as God Admin';
      if(button){button.disabled=true;button.textContent='Uploading image…';}
      document.activeElement?.blur();
      try {
        const data=await imageUploadData(f);
        await api('media',{data,name:f.name});
        adminMedia.reset();
        await refresh();
      } catch(err) { say(err); }
      finally { if(button){button.disabled=false;button.textContent=label;} }
    };
  }

  /* CLOSE ROOM */
  const close = $('cfClose');

  if (close) {
    close.onclick = async () => {
      if (!confirm(
        'Close this session and permanently delete its chat and uploaded images?'
      )) return;

      close.blur();

      try {
        await api('admin', {action:'close'});
        await refresh();
      } catch (err) {
        say(err);
      }
    };
  }

  /* MUTE / MEDIA / REMOVE */
  box.querySelectorAll('[data-cf]').forEach(btn => {
    btn.onclick = async () => {
      const action = btn.dataset.cf;
      const memberId = btn.dataset.id;
      const value = btn.dataset.value === 'true';

      btn.blur();

      try {
        await api('admin', {
          action,
          memberId,
          value
        });
        await refresh();
      } catch (err) {
        say(err);
      }
    };
  });

  const chat = box.querySelector('#cfChat');
  if (chat) chat.scrollTop = chat.scrollHeight;
}

/* MEMBER PANEL */
function renderMember() {
  const publicBox = $('confessionPublic');
  const privateBox = $('confessionPrivate');

  if (!publicBox || !privateBox || !state) return;

  const room = state.room;

  if (!room) {
    publicBox.innerHTML =
      '<div class="cf-empty">The Confession Room is currently closed.</div>';
    privateBox.innerHTML = '';
    return;
  }

  publicBox.innerHTML = `
    <div class="cf-banner">
      <span>● LIVE SESSION</span>
      <h3>FFGC CONFESSION ROOM</h3>
      <p>${room.participants.map(p => esc(p.name)).join(' · ')}</p>
    </div>`;

  // Do not interrupt a member while typing or selecting a file.
  const active = document.activeElement;
  const preserveInput = active &&
    ['INPUT','TEXTAREA','SELECT'].includes(active.tagName) &&
    active.closest('#confessionRoom');

  if (preserveInput) return;

  if (room.removed) {
    privateBox.innerHTML =
      '<div class="cf-empty">Your access has been removed by FFGC.</div>';
  } else if (!room.canEnter) {
    privateBox.innerHTML =
      '<div class="cf-empty">This room is invite-only.</div>';
  } else if (!room.verified) {
    privateBox.innerHTML = `
      <form id="cfVerify" class="cf-card">
        <h3>🔐 Verify Your Entry</h3>
        <p>Enter your Private ID to enter this invited session.</p>
        <input name="privateId"
          type="password"
          autocomplete="off"
          placeholder="Your Private ID"
          required>
        <button type="submit">Verify &amp; Enter</button>
      </form>`;
  } else {
    const me = room.participants.find(p => p.isMe);

    privateBox.innerHTML = `
      <div class="cf-card cf-member-chat-card">
        <div class="cf-chat-heading">
          <div><span class="cf-chat-eyebrow">SECURE PRIVATE CHANNEL</span><h3>Confession Conversation</h3><p>Messages are visible only to invited members and God Admin.</p></div>
          <span class="cf-connection">${me?.muted ? 'MUTED' : '● CONNECTED'}</span>
        </div>

        ${chatMarkup(room)}

        ${me?.muted
          ? '<p class="cf-muted">You are muted. You can still read messages.</p>'
          : `<div class="cf-composer-wrap cf-member-composer">
            <div class="cf-composer-label"><span>YOUR MESSAGE</span><small>Private conversation</small></div>
            <form id="cfSend" class="cf-send">
              <div class="cf-replying" id="cfReplying" hidden></div><textarea name="text" maxlength="1500" placeholder="Type your message..." required></textarea>
              <button type="submit">Send Message ↗</button>
            </form>
          </div>`}

        ${!me?.muted && me?.mediaAllowed
          ? `<form id="cfMedia" class="cf-send">
               <input type="file"
                 name="file"
                 accept="image/jpeg,image/png,image/webp,image/gif"
                 required>
               <button type="submit">Send Photo</button>
             </form>`
          : '<p class="cf-muted">Photo sharing is currently disabled by FFGC.</p>'}
      </div>`;
  }

  const verify = $('cfVerify');

  if (verify) {
    verify.onsubmit = async e => {
      e.preventDefault();

      const privateId = verify.elements.privateId.value;
      document.activeElement?.blur();

      try {
        await api('enter', {privateId});
        await refresh();
      } catch (err) {
        say(err);
      }
    };
  }

  const send = $('cfSend');

  if (send) {
    send.onsubmit = async e => {
      e.preventDefault();

      const message = send.elements.text.value.trim();
      if (!message) return;

      document.activeElement?.blur();

      try {
        await api('message', {text:message,replyTo:replyTarget?.id||''});
        replyTarget=null;
        await refresh();
      } catch (err) {
        say(err);
      }
    };
  }

  const media = $('cfMedia');
  if (media) {
    media.onsubmit = async e => {
      e.preventDefault();
      const f=media.elements.file.files[0];
      if(!f)return;
      const button=media.querySelector('button[type="submit"]');
      const label=button?.textContent||'Send Photo';
      if(button){button.disabled=true;button.textContent='Uploading image…';}
      document.activeElement?.blur();
      try {
        const data=await imageUploadData(f);
        await api('media',{data,name:f.name});
        media.reset();
        await refresh();
      } catch(err) { say(err); }
      finally { if(button){button.disabled=false;button.textContent=label;} }
    };
  }

  const chat = $('cfChat');
  if (chat) chat.scrollTop = chat.scrollHeight;
}

function bindMessageActions(root) {
  root.querySelectorAll('.cf-chat-search').forEach(input=>{
    input.oninput=()=>{const q=input.value.toLowerCase();root.querySelectorAll('.cf-msg').forEach(m=>m.hidden=!m.textContent.toLowerCase().includes(q));};
  });
  root.querySelectorAll('[data-msg-action]').forEach(btn=>btn.onclick=async()=>{
    const action=btn.dataset.msgAction,id=btn.dataset.id;
    if(!state?.admin&&['react','delete','pin','unpin'].includes(action))return;
    if(action==='reply'){
      const msg=state?.room?.messages?.find(x=>x.id===id);replyTarget=msg?{id:msg.id,name:msg.name,text:msg.text||'Image shared'}:null;
      const area=root.querySelector('textarea[name="text"]');const banner=root.querySelector('#cfReplying');
      if(banner&&replyTarget){banner.hidden=false;banner.textContent='Replying to '+replyTarget.name+': '+replyTarget.text;}
      area?.focus();return;
    }
    const payload={action,id};if(action==='react')payload.emoji=btn.dataset.emoji;
    if(action==='edit'){const current=state?.room?.messages?.find(x=>x.id===id);const value=prompt('Edit your message',current?.text||'');if(value===null)return;payload.text=value;}
    if(action==='delete'&&!confirm('Delete this message?'))return;
    try{await api('message-action',payload);await refresh();}catch(e){say(e);}
  });
}

/* REFRESH */
function render() {
  renderMember();
  renderAdmin();
  bindMessageActions(document.getElementById('confessionRoom')||document);
  bindMessageActions(document.getElementById('confessionAdmin')||document);
}

async function refresh() {
  if (busy) return;

  busy = true;

  try {
    state = await api('state');
    lastError = '';
    render();
  } catch (e) {
    lastError = e.message || 'Unable to load Confession Room';
    state = null;
    renderAdmin();
    console.warn('Confession Room:', lastError);
  } finally {
    busy = false;
  }
}

function connectLive(){
  if(liveSource)return;
  try{
    liveSource=new EventSource('/api/confession/events');
    liveSource.addEventListener('update',()=>refresh());
    liveSource.onerror=()=>{liveSource?.close();liveSource=null;};
  }catch{liveSource=null;}
}
refresh();connectLive();
setInterval(()=>{if(!liveSource)connectLive();else refresh();},15000);
document.addEventListener('input',e=>{
  if(e.target.matches('#cfSend textarea')){
    clearTimeout(typingTimer);
    api('typing',{typing:true}).catch(()=>{});
    typingTimer=setTimeout(()=>api('typing',{typing:false}).catch(()=>{}),1800);
  }
});

})();
