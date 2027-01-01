const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { Chess: ServerChess } = require('chess.js');

const PORT = Number(process.env.PORT || 3000);
const ROOT = __dirname;
const SECRET = process.env.SESSION_SECRET ||
  crypto.randomBytes(32).toString('hex');

const ADMIN_USER = process.env.ADMIN_USERNAME || 'godadmin';
const ADMIN_PASS = process.env.ADMIN_PASSWORD;

if (!ADMIN_PASS || ADMIN_PASS.length < 12) {
  console.error('Set ADMIN_PASSWORD (at least 12 characters).');
  process.exit(1);
}

const hash = s =>
  crypto.createHash('sha256').update(String(s)).digest('hex');

const secureEq = (a, b) => {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

const initial = {
  settings: {
    siteMode: 'public',
    resultsVisible: false
  },
  members: [
    ['Adi', 4510],
    ['Krishna', 4368],
    ['Neha', 3411],
    ['Divya', 3193],
    ['Damini', 2804],
    ['Raj', 2096],
    ['Aaradhya', 2015],
    ['Disha', 1935],
    ['Shreya', 1599],
    ['Vihan', 1459],
    ['Pratham', 1204],
    ['Viren', 1001],
    ['Batman', 597],
    ['Rathi', 500],
    ['Suhani', 296]
  ].map(([name, points]) => ({
    id: crypto.randomUUID(),
    name,
    points,
    codeHash: null,
    excluded: false
  })),
  tasks: [],
  announcements: [],
  polls: [],
  history: [],
  teams: [], spotlight: [], supportMessages: [], dailyCheckIns: {startDate:'', records:[], deductions:[]}
};

let db = initial;

// Five shared rooms live only in process memory. They are never written to Supabase.
const arcadeRooms = Array(5).fill(null);
const ARCADE_ROOM_SETUP_TIMEOUT_MS = 2 * 60 * 1000;

// Expire abandoned setup rooms independently of browser activity.
function expireWaitingArcadeRooms(now = Date.now()) {
  for (let i = 0; i < arcadeRooms.length; i++) {
    const room = arcadeRooms[i];
    if (room && room.status === 'waiting' &&
        Number(room.setupExpiresAt) > 0 && now >= Number(room.setupExpiresAt)) {
      arcadeRooms[i] = null;
    }
  }
}
setInterval(expireWaitingArcadeRooms, 1000).unref?.();

const SUPABASE_URL =
  (process.env.SUPABASE_URL || '').replace(/\/$/, '');

const SUPABASE_KEY = process.env.SUPABASE_SECRET_KEY;

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error('Set SUPABASE_URL and SUPABASE_SECRET_KEY.');
  process.exit(1);
}

const endpoint = SUPABASE_URL + '/rest/v1/arena_data';

const headers = {
  apikey: SUPABASE_KEY,
  Authorization: 'Bearer ' + SUPABASE_KEY,
  'Content-Type': 'application/json'
};

async function load() {
  const r = await fetch(endpoint + '?id=eq.1&select=data', {
    headers
  });

  if (!r.ok) {
    throw Error('Supabase read failed: HTTP ' + r.status);
  }

  const rows = await r.json();

  if (!rows.length) {
    throw Error('Missing arena_data row id=1');
  }

  const value = rows[0].data;

  if (!Array.isArray(value.members)) {
    throw Error('Invalid database state');
  }

  if (
    value.members.length === 0 &&
    value.tasks.length === 0 &&
    value.polls.length === 0 &&
    value.history.length === 0
  ) {
    db = initial;
    await save();
  } else {
    db = value;
    db.chamber ||= {sessions:[],activeId:null}; db.teams ||= []; db.spotlight ||= []; db.supportMessages ||= []; db.dailyCheckIns ||= {startDate:'', records:[], deductions:[]}; db.confessionRoom ||= {active:null}; db.eventverse ||= {events:[],teams:[],templates:[],notifications:[],history:[]};
    for (const m of db.members) { m.profile ||= {}; m.profile.pointsHistory ||= []; }
  }
}

// One-time eviction cleanup. Historical poll results and records are retained.
async function applyKartikEviction() {
  db.settings ||= {};
  db.settings.evictedMemberNames ||= [];
  if (db.settings.evictedMemberNames.includes('kartik')) return;
  const removed = db.members.filter(m => m.name.trim().toLowerCase() === 'kartik');
  if (!removed.length) {
    db.settings.evictedMemberNames.push('kartik');
    await save();
    return;
  }
  const ids = new Set(removed.map(m => m.id));
  db.members = db.members.filter(m => !ids.has(m.id));
  for (const t of db.teams || []) {
    t.members = (t.members || []).filter(id => !ids.has(id));
    if (ids.has(t.captainId)) t.captainId = '';
  }
  db.spotlight = (db.spotlight || []).filter(x => !ids.has(x.memberId));
  db.supportMessages = (db.supportMessages || []).filter(x => !ids.has(x.memberId));
  if (db.chamber) {
    for (const session of db.chamber.sessions || []) {
      if (session.status !== 'complete' && session.members?.some(id => ids.has(id))) {
        session.status = 'complete';
        session.reason = 'Session closed following member eviction';
        session.completedAt = Date.now();
      }
    }
    if (db.chamber.sessions?.find(x => x.id === db.chamber.activeId)?.status === 'complete') db.chamber.activeId = null;
  }
  // Keep historical votes, purchases, and records for audit integrity.
  // The removed member can no longer authenticate or participate in any module.
  db.settings.evictedMemberNames.push('kartik');
  await save();
  console.log('Eviction applied: Kartik removed from active membership and access.');
}

async function save() {
  const r = await fetch(endpoint + '?id=eq.1', {
    method: 'PATCH',
    headers: {
      ...headers,
      Prefer: 'return=representation'
    },
    body: JSON.stringify({ data: db })
  });

  if (!r.ok) {
    throw Error('Supabase save failed: HTTP ' + r.status);
  }

  const rows = await r.json();

  if (!rows.length) {
    throw Error('Supabase update affected no rows');
  }
}

function send(res, status, obj) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff'
  });
  res.end(JSON.stringify(obj));
}

function sign(v) {
  return crypto
    .createHmac('sha256', SECRET)
    .update(v)
    .digest('hex');
}

function token() {
  const value = Buffer.from(JSON.stringify({
    u: ADMIN_USER,
    exp: Date.now() + 12 * 3600000
  })).toString('base64url');

  return value + '.' + sign(value);
}

function isAdmin(req) {
  const cookie = (req.headers.cookie || '')
    .split(';')
    .map(s => s.trim())
    .find(s => s.startsWith('arena_session='));

  if (!cookie) return false;

  const t = cookie.slice(14);
  const i = t.lastIndexOf('.');

  if (i < 0 || !secureEq(sign(t.slice(0, i)), t.slice(i + 1))) {
    return false;
  }

  try {
    const d = JSON.parse(
      Buffer.from(t.slice(0, i), 'base64url')
    );
    return d.u === ADMIN_USER && d.exp > Date.now();
  } catch {
    return false;
  }
}

function memberSession(req) {
  const raw = (req.headers.cookie || '').split(';').map(x => x.trim()).find(x => x.startsWith('arena_member='));
  if (!raw) return null;
  const t = raw.slice('arena_member='.length), i = t.lastIndexOf('.');
  if (i < 0 || !secureEq(sign('member:' + t.slice(0,i)),t.slice(i+1))) return null;
  try {
    const d = JSON.parse(Buffer.from(t.slice(0,i),'base64url'));
    if (d.exp < Date.now()) return null;
    const m = db.members.find(x => x.id === d.id);
    return m && m.codeHash && secureEq(m.codeHash,d.codeHash) ? m : null;
  } catch { return null; }
}
function isTester(req) { const m=memberSession(req); return !!(m && (db.settings.testerMemberIds||[]).includes(m.id)); }
function safeProfile(m, detailed=false) {
  const pr=m.profile||{};
  const team=db.teams.find(t => t.members?.includes(m.id));
  const rank=ranked().find(x=>x.id===m.id)?.rank;
  const events=(db.eventverse?.events||[]).filter(e=>(e.participants||[]).includes(m.id));
  const visibleEvents=detailed?events:events.filter(e=>e.visibility!=='invite' && e.status!=='draft');
  const evaluated=[];
  for (const event of events) for (const task of (event.tasks||[])) for (const sub of (task.submissions||[])) {
    if (sub.memberId===m.id && sub.evaluation?.status==='evaluated') evaluated.push({eventId:event.id,eventTitle:event.title,taskTitle:task.title,score:Number(sub.evaluation.score)||0,at:sub.evaluation.at||sub.at||'',status:sub.evaluation.status});
  }
  const now=new Date();
  const performance=Array.from({length:6},(_,i)=>{const d=new Date(now.getFullYear(),now.getMonth()-(5-i),1);const key=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');return {month:d.toLocaleDateString('en-IN',{month:'short'}),score:evaluated.filter(x=>String(x.at||'').slice(0,7)===key && visibleEvents.some(e=>e.id===x.eventId)).reduce((sum,x)=>sum+x.score,0)};});
  const evStats=pr.eventverseStats||{eventsJoined:0,tasksSubmitted:0,tasksEvaluated:0};const taskStats=pr.taskStats||{played:0,won:0};
  const played=Math.max(0,Number(taskStats.played)||0), won=Math.max(0,Number(taskStats.won)||0);
  const publicProfile={
    id:m.id,name:m.name,rank,points:Number(m.points)||0,photo:pr.photo||'',banner:pr.banner||'',theme:pr.theme||'royal',
    taskStats:{played,won,winRate:Math.max(0,Math.min(100,Number.isFinite(Number(taskStats.winRate))?Number(taskStats.winRate):(played?Math.round((won/played)*1000)/10:0)))},
    bio:pr.bio||'',joiningDate:pr.joiningDate||'',title:pr.title||'',position:pr.position||'',team:team?.name||'',captain:team?.captainId===m.id,
    achievements:(pr.achievements||[]).filter(x=>x.public),records:(pr.records||[]).filter(x=>x.public),rankAchievements:pr.rankAchievements||{},currentAdminRank:pr.currentAdminRank||'',visibility:pr.visibility==='private'?'private':'members',
    isVip:pr.vipEligible===true,vipSince:pr.vipSince||'',featuredVip:pr.vipFeatured===true,
    performance,eventStats:{eventsJoined:Math.max(0,Number(evStats.eventsJoined)||0),tasksSubmitted:Math.max(0,Number(evStats.tasksSubmitted)||0),tasksEvaluated:Math.max(0,Number(evStats.tasksEvaluated)||0)}
  };
  if (!detailed) return publicProfile;
  const pointsHistory=Array.isArray(pr.pointsHistory)?pr.pointsHistory:[];
  const requestView=(r,kind)=>r?{id:r.id,status:r.status||'pending',text:r.text||'',value:kind==='bio'?'':(r.value||''),submittedAt:r.submittedAt||'',reason:r.reason||''}:null;
  return {...publicProfile,achievements:pr.achievements||[],records:pr.records||[],
    bioRequest:requestView(pr.bioRequest,'bio'),photoRequest:requestView(pr.photoRequest,'photo'),bannerRequest:requestView(pr.bannerRequest,'banner'),
    privateStats:{eventverseStats:{eventsJoined:Math.max(0,Number(evStats.eventsJoined)||0),tasksSubmitted:Math.max(0,Number(evStats.tasksSubmitted)||0),tasksEvaluated:Math.max(0,Number(evStats.tasksEvaluated)||0)},taskStats:{played,won,winRate:Math.max(0,Math.min(100,Number.isFinite(Number(taskStats.winRate))?Number(taskStats.winRate):(played?Math.round((won/played)*1000)/10:0)))},notifications:(db.eventverse?.notifications||[]).filter(n=>n.memberId===m.id&&n.title!=='Task evaluated').slice(0,8).map(n=>({title:n.title,body:n.body,at:n.at,read:!!n.read})),eventsJoined:Math.max(0,Number(evStats.eventsJoined)||0),evaluatedTasks:Math.max(0,Number(evStats.tasksEvaluated)||0),eventPoints:evaluated.reduce((sum,x)=>sum+x.score,0),
      recentEvaluations:evaluated.sort((x,y)=>new Date(y.at||0)-new Date(x.at||0)).slice(0,12),pointsHistory:pointsHistory.slice(-30).reverse()}
  };
}
function teamView(t) {
  const ms=(t.members||[]).map(id=>db.members.find(m=>m.id===id)).filter(Boolean);
  return {id:t.id,name:t.name,captainId:t.captainId||'',captain:db.members.find(m=>m.id===t.captainId)?.name||'',members:ms.map(m=>({id:m.id,name:m.name})),memberPoints:ms.reduce((sum,m)=>sum+m.points,0),competitionPoints:t.competitionPoints||0};
}
function photoValid(v) {
  return v === '' || (typeof v==='string' && v.length<=450000 && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v));
}
function ranked() {
  return [...db.members]
    .sort((a, b) =>
      b.points - a.points || a.name.localeCompare(b.name)
    )
    .map((m, i) => ({
      id: m.id,
      name: m.name,
      points: m.points,
      rank: i + 1
    }));
}

function nominationSummary(p) {
  const counts = p.choices.map(c =>
    p.votes.filter(v => v.choices.includes(c)).length
  );
  const officialScores = p.officialScores || {};
  const resultCounts = p.choices.map((id, i) =>
    Number.isInteger(officialScores[id]) ? officialScores[id] : counts[i]);
  const requested = Number.isInteger(p.autoNominationCount)
    ? p.autoNominationCount : 3;
  const limit = Math.min(Math.max(requested, 0), p.choices.length);
  const sorted = [...resultCounts].sort((a, b) => b - a);
  // Zero votes do not nominate anyone automatically.
  const cutoff = limit ? sorted[limit - 1] : 0;
  const auto = p.choices.filter((c, i) => limit > 0 &&
    resultCounts[i] > 0 && resultCounts[i] >= cutoff);
  const manual = p.manualNominations || {};
  const ids = [...new Set([...auto, ...Object.keys(manual)])]
    .filter(id => p.choices.includes(id));
  return { counts, resultCounts, nominated: ids.map(id => ({
    id,
    votes: resultCounts[p.choices.indexOf(id)],
    scoreAdjusted: Object.prototype.hasOwnProperty.call(officialScores, id),
    automatic: auto.includes(id),
    manual: Object.prototype.hasOwnProperty.call(manual, id),
    reason: String(manual[id] || '')
  })).sort((a, b) => b.votes - a.votes) };
}

function indiaDateString(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}
function ensureDailyCheckIns() {
  db.dailyCheckIns ||= { startDate: '', records: [], deductions: [] };
  db.dailyCheckIns.records ||= [];
  db.dailyCheckIns.deductions ||= [];
  db.dailyCheckIns.dismissed ||= [];
  if (!db.dailyCheckIns.startDate) db.dailyCheckIns.startDate = indiaDateString();
  return db.dailyCheckIns;
}
function dailyCheckInPending() {
  const data = ensureDailyCheckIns();
  const today = indiaDateString();
  const pending = [];
  const start = new Date(data.startDate + 'T00:00:00+05:30');
  const end = new Date(today + 'T00:00:00+05:30');
  for (let cursor = new Date(start); cursor < end; cursor.setDate(cursor.getDate() + 1)) {
    const date = indiaDateString(cursor);
    for (const member of db.members) {
      const memberStart = member.checkInStartDate || data.startDate;
      if (date < memberStart) continue;
      const checked = data.records.some(r => r.memberId === member.id && r.date === date);
      const processed = data.deductions.some(r => r.memberId === member.id && r.date === date);
      const dismissed = data.dismissed.some(r => r.memberId === member.id && r.date === date);
      if (!checked && !processed && !dismissed) pending.push({ memberId: member.id, memberName: member.name, date, points: 50 });
    }
  }
  return pending;
}

function publicData(admin, req) {
  const tester = !!(req && isTester(req));
  const locked = db.settings.siteMode !== 'public' && !admin && !tester;
  const publicSettings = {...db.settings}; delete publicSettings.testerMemberIds;

  return {
    settings: publicSettings,
    locked,
    leaderboard: locked ? [] : ranked().map(entry => { const member=db.members.find(m=>m.id===entry.id); const profile=member?.profile||{}; return {...entry,membershipTier:profile.vipEligible===true?(profile.vipFeatured===true?'featured':'vip'):'normal'}; }),
    tasks: locked ? [] : db.tasks,
    announcements: locked ? [] : (db.announcements || []).filter(a => !a.hidden && a.status !== 'scheduled').sort((a,b) => Number(!!b.pinned)-Number(!!a.pinned)),
    scheduledAnnouncements: locked ? [] : (db.announcements || []).filter(a => !a.hidden && a.status === 'scheduled' && Number.isFinite(Date.parse(a.scheduledAt))).map(a => ({id:a.id, scheduledAt:a.scheduledAt})),
    polls: locked ? [] : db.polls
      .filter(p => p.status !== 'draft')
      .map(p => ({
        id: p.id,
        title: p.title,
        description: p.description || '',
        type: p.type,
        status: p.status,
        choices: p.choices,
        selectCount: p.selectCount,
        resultsVisible: p.resultsVisible,
        counts: p.resultsVisible === true &&
          (p.type !== 'nomination' || p.status === 'closed')
          ? (p.type === 'nomination' ? nominationSummary(p).resultCounts : p.choices.map(c => p.votes.filter(v => v.choices.includes(c)).length))
          : null,
        nominationResults: p.type === 'nomination' &&
          p.status === 'closed' && p.resultsVisible === true
          ? nominationSummary(p).nominated : null
      })),
    teams: locked ? [] : db.teams.map(teamView).sort((a,b)=>b.competitionPoints-a.competitionPoints),
    spotlight: locked ? [] : db.spotlight.filter(x=>!x.expires || new Date(x.expires).getTime()>Date.now()).sort((a,b)=>a.order-b.order).map(x=>({id:x.id,title:x.title,description:x.description,theme:x.theme,member:safeProfile(db.members.find(m=>m.id===x.memberId)||{id:'',name:'Former member',points:0,profile:{}},false)})),
    publicProfiles: locked ? [] : db.members.filter(m=>(m.profile?.visibility||'public')==='public').map(m=>safeProfile(m,false)),
    publicAdminRanks: locked ? [] : db.members.filter(m=>!!m.profile?.currentAdminRank).map(m=>({id:m.id,currentAdminRank:m.profile.currentAdminRank})),
    admin
  };
}

function bad(res, msg, status = 400) {
  send(res, status, { error: msg });
}

function required(v, max = 150) {
  return typeof v === 'string' &&
    v.trim().length > 0 &&
    v.trim().length <= max;
}

function log(action, detail) {
  db.history.unshift({
    id: crypto.randomUUID(),
    at: new Date().toISOString(),
    action,
    detail
  });

  db.history = db.history.slice(0, 500);
}


// Decision Chamber: server-authoritative timers and nomination records.
function chamberStore(){db.chamber ||= {sessions:[],activeId:null};return db.chamber;}
function chamberActive(){const c=chamberStore();return c.sessions.find(s=>s.id===c.activeId)||null;}
function chamberName(id){return db.members.find(m=>m.id===id)?.name||'Member';}
function chamberNominate(s,ids,reason){
  s.nominated=[...new Set(ids)];s.reason=reason;s.status='complete';s.completedAt=Date.now();
  s.selections={};
  const p=db.polls.find(p=>p.id===s.pollId&&p.type==='nomination');
  if(p){p.manualNominations ||= {};for(const id of s.nominated){if(!p.choices.includes(id))p.choices.push(id);p.manualNominations[id]='Decision Chamber: '+reason;}}
  log('Chamber nomination',s.nominated.map(chamberName).join(', ')+' — '+reason);
}
function chamberTick(s){
  if(!s||s.status==='complete'||s.status==='cancelled')return false;
  const now=Date.now();
  if(s.status==='discussion'){for(const id of s.members){if(s.online[id]&&s.lastSeen?.[id]&&now-s.lastSeen[id]>15000){s.online[id]=false;delete s.selections[id];}}}
  if(s.status==='scheduled'&&now>=s.entryDeadline){
    const absent=s.members.filter(id=>!s.joined[id]);
    if(absent.length){chamberNominate(s,absent,'Missed scheduled reporting deadline');return true;}
    s.status='discussion';s.decisionEndsAt=now+300000;return true;
  }
  if(s.status==='discussion'&&now>=s.decisionEndsAt){
    const missing=s.members.filter(id=>!s.online[id]);
    chamberNominate(s,missing.length?missing:s.members,missing.length?'Did not return before countdown':'No mutual decision');return true;
  }
  return false;
}
function chamberView(s,admin,member){
  if(!s)return null;
  const eligible=!!member&&s.members.includes(member.id);
  const visible=admin||eligible||s.namesVisible!==false;
  const base={id:s.id,status:s.status,namesVisible:s.namesVisible!==false,members:s.members.map((id,i)=>({id:visible?id:null,name:visible?chamberName(id):'Hidden Participant '+(i+1),joined:visible?!!s.joined[id]:false,online:visible?!!s.online[id]:false})),reportAt:s.reportAt,entryDeadline:s.entryDeadline,decisionEndsAt:s.decisionEndsAt||null,completedAt:s.completedAt||null,revealed:!!s.revealed};
  if(admin||eligible){base.messages=s.messages;base.selections=admin?s.selections:{mine:s.selections[member.id]||null};base.nominated=s.status==='complete'&&(admin||s.revealed)?s.nominated:[];base.reason=admin||s.revealed?s.reason:null;}
  if(s.revealed){base.nominated=s.nominated;base.reason=s.reason;}
  return base;
}

// Confession Room 2.0 live event stream. Only authenticated room viewers may subscribe.
const confessionStreams = new Set();
function confessionBroadcast(){
  for(const client of confessionStreams){
    try{client.write('event: update\ndata: '+Date.now()+'\n\n');}
    catch{confessionStreams.delete(client);}
  }
}
// CONFESSION ROOM — isolated from Decision Chamber; only God Admin controls sessions.
function confessionStore(){db.confessionRoom ||= {active:null};return db.confessionRoom;}
function confessionSafe(s,admin,member){
  if(!s)return null;
  const invited=s.invited.includes(member?.id);
  const canRead=admin||(invited&&s.verified?.[member.id]);
  const participants=s.invited.map(id=>({id:admin?id:undefined,isMe:!!member&&id===member.id,removed:s.removed.includes(id),name:db.members.find(m=>m.id===id)?.name||'Member',muted:!!s.muted[id],mediaAllowed:!!s.mediaAllowed[id],verified:!!s.verified[id]}));
  const out={id:s.id,status:s.status,participants,createdAt:s.createdAt,canEnter:!!(invited&&!s.removed.includes(member?.id)),verified:!!(invited&&s.verified?.[member?.id]),removed:!!member&&s.removed.includes(member.id),messages:canRead?s.messages.map(m=>({id:m.id,name:m.name,text:m.text||'',isAdmin:!m.memberId,isMe:!!member&&m.memberId===member.id,media:m.media?{type:m.media.type,name:m.media.name,kind:'image'}:null,replyTo:m.replyTo||'',edited:!!m.editedAt,reactions:m.reactions||{},pinned:s.pinnedMessageId===m.id,at:m.at})):[],pinnedMessageId:s.pinnedMessageId||null,typing:canRead?Object.entries(s.typing||{}).filter(([id,at])=>id!==member?.id&&at&&Date.now()-at<5000).map(([id])=>db.members.find(m=>m.id===id)?.name||'Member'):[]};
  if(admin)out.admin={invited:s.invited,muted:s.muted,mediaAllowed:s.mediaAllowed,removed:s.removed};
  return out;
}
async function confessionDeleteMedia(s){
  const bucket='ffgc2k26-confession';
  const paths=(s.messages||[]).filter(m=>m.media?.path).map(m=>m.media.path);
  if(!paths.length)return;
  const r=await fetch(SUPABASE_URL+'/storage/v1/object/'+bucket,{method:'DELETE',headers:{apikey:SUPABASE_KEY,Authorization:'Bearer '+SUPABASE_KEY,'Content-Type':'application/json'},body:JSON.stringify({prefixes:paths})});
  if(!r.ok)throw Error('Confession media cleanup failed: '+(await r.text()).slice(0,180));
}
async function confessionEnsureBucket(){
  const bucket='ffgc2k26-confession',h={apikey:SUPABASE_KEY,Authorization:'Bearer '+SUPABASE_KEY,'Content-Type':'application/json'};
  const config={public:false,file_size_limit:8*1024*1024,allowed_mime_types:['image/jpeg','image/png','image/webp','image/gif']};
  const r=await fetch(SUPABASE_URL+'/storage/v1/bucket',{method:'POST',headers:h,body:JSON.stringify({id:bucket,name:bucket,...config})});
  if(r.ok)return;
  const detail=await r.text().catch(()=> '');
  let parsed={};try{parsed=JSON.parse(detail)}catch{}
  const exists=r.status===409||parsed.statusCode==='409'||parsed.code==='BucketAlreadyExists'||/already exists|duplicate/i.test(detail);
  if(!exists)throw Error('Confession storage bucket setup failed: '+detail.slice(0,160));
  const update=await fetch(SUPABASE_URL+'/storage/v1/bucket/'+bucket,{method:'PUT',headers:h,body:JSON.stringify(config)});
  if(!update.ok)throw Error('Confession storage bucket update failed: '+(await update.text().catch(()=> '')).slice(0,160));
}

async function api(req, res, url) {
  let b = {};

  if (req.method !== 'GET') {
    try {
      const chunks = [];
      let size = 0;

      for await (const c of req) {
        size += c.length;
        if (size > (url.pathname === '/api/voice/admin' ? 64 * 1024 * 1024 : url.pathname.startsWith('/api/confession/media') ? 11 * 1024 * 1024 : url.pathname.startsWith('/api/eventverse/') ? 220000 : url.pathname.startsWith('/api/member/profile') ? 1100000 : url.pathname === '/api/announcement' ? 6500000 : 100000)) throw Error('Payload too large');
        chunks.push(c);
      }

      b = JSON.parse(
        Buffer.concat(chunks).toString() || '{}'
      );
    } catch {
      return bad(res, 'Invalid request body');
    }
  }

  const route = url.pathname;
  const admin = isAdmin(req);
  // Featured VIP members may use only their dedicated support API while the Arena is in restricted mode.
  const fvipMember = route.startsWith('/api/fvip/') ? memberSession(req) : null;
  const fvipSupportAccess = !!(fvipMember && fvipMember.profile?.vipEligible === true && fvipMember.profile?.vipFeatured === true);
  // Tester access is checked server-side; only IDs explicitly approved by God Admin bypass a site lock.
  if (route === '/api/tester-access' && req.method === 'POST') {
    if (!required(b.code,100)) return bad(res,'Enter your Private ID');
    const m=db.members.find(x=>x.codeHash&&secureEq(x.codeHash,hash(String(b.code).trim().toUpperCase())));
    if (!m || !(db.settings.testerMemberIds||[]).includes(m.id)) return bad(res,'This Private ID does not have tester access',403);
    const v=Buffer.from(JSON.stringify({id:m.id,codeHash:m.codeHash,exp:Date.now()+7*86400000})).toString('base64url');
    res.setHeader('Set-Cookie',`arena_member=${v}.${sign('member:'+v)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=604800${process.env.COOKIE_SECURE==='true'?'; Secure':''}`);
    return send(res,200,{ok:true,name:m.name});
  }
  // Any non-public mode is closed to ordinary members. Only God Admin and explicitly approved testers pass.
  if (db.settings.siteMode !== 'public' && !admin && !isTester(req) && !fvipSupportAccess) {
    if (route === '/api/public' && req.method === 'GET') return send(res,200,{settings:{siteMode:db.settings.siteMode},locked:true,leaderboard:[],tasks:[],announcements:[],polls:[],teams:[],spotlight:[],publicProfiles:[],admin:false});
    if (route === '/api/login' && req.method === 'POST') { /* allow God Admin login */ }
    else return bad(res,'Arena is in restricted mode. Approved tester access is required.',503);
  }



  // VOICE CENTER: isolated metadata + private Supabase Storage bucket.
  if (route.startsWith('/api/voice/')) {
    const member = memberSession(req);
    const bucket = 'ffgc2k26-voice';
    db.voiceBroadcasts ||= [];
    const storageHeaders = { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + SUPABASE_KEY };
    const ensureBucket = async () => {
      const config = { public: false, file_size_limit: 45000000,
        allowed_mime_types: ['audio/mpeg','audio/mp4','audio/x-m4a','audio/wav','audio/ogg','audio/webm'] };
      const r = await fetch(SUPABASE_URL + '/storage/v1/bucket', {
        method: 'POST', headers: { ...storageHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: bucket, name: bucket, ...config })
      });
      if (r.ok) return;
      const detail = await r.text().catch(() => '');
      let parsed = {};
      try { parsed = JSON.parse(detail); } catch {}
      const alreadyExists = r.status === 409 || parsed.statusCode === '409' || parsed.code === 'BucketAlreadyExists';
      if (!alreadyExists) throw Error('Voice Storage bucket setup failed: HTTP ' + r.status + ' ' + detail.slice(0,180));
      const update = await fetch(SUPABASE_URL + '/storage/v1/bucket/' + bucket, {
        method: 'PUT', headers: { ...storageHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify(config)
      });
      if (!update.ok) {
        const updateDetail = await update.text().catch(() => '');
        throw Error('Voice Storage bucket update failed: HTTP ' + update.status + ' ' + updateDetail.slice(0,180));
      }
    };
    const safeBroadcast = x => ({ id:x.id, title:x.title, note:x.note, mime:x.mime, size:x.size, createdAt:x.createdAt, createdBy:x.createdBy });

    if (route === '/api/voice/state' && req.method === 'GET') {
      if (!member && !admin) return bad(res, 'Login with your private member ID first', 401);
      return send(res, 200, { admin, member: member ? { id:member.id, name:member.name } : null,
        broadcasts: db.voiceBroadcasts.filter(x => !x.deleted).map(safeBroadcast) });
    }
    if (route === '/api/voice/audio' && req.method === 'GET') {
      if (!member && !admin) return bad(res, 'Login required', 401);
      const item = db.voiceBroadcasts.find(x => x.id === url.searchParams.get('id') && !x.deleted);
      if (!item) return bad(res, 'Audio not found', 404);
      const r = await fetch(SUPABASE_URL + '/storage/v1/object/' + bucket + '/' + item.path, { headers: storageHeaders });
      if (!r.ok) return bad(res, 'Audio could not be loaded', 502);
      res.writeHead(200, { 'Content-Type': item.mime, 'Content-Length': item.size, 'Cache-Control':'private, no-store', 'X-Content-Type-Options':'nosniff', 'Content-Disposition':'inline' });
      return res.end(Buffer.from(await r.arrayBuffer()));
    }
    if (route === '/api/voice/admin' && req.method === 'POST') {
      if (!admin) return bad(res, 'God Admin authentication required', 403);
      if (b.action === 'publish') {
        if (typeof b.title !== 'string' || !b.title.trim() || b.title.length > 90) return bad(res, 'Enter a title (maximum 90 characters)');
        if (typeof b.audio !== 'string' || !/^data:audio\/(mpeg|mp4|x-m4a|wav|ogg|webm);base64,[A-Za-z0-9+/=]+$/.test(b.audio)) return bad(res, 'Choose a supported audio file');
        const match = b.audio.match(/^data:(audio\/[a-z0-9.+-]+);base64,(.*)$/s);
        const data = Buffer.from(match[2], 'base64');
        if (!data.length || data.length > 45000000) return bad(res, 'Audio must be 45 MB or smaller');
        const ext = ({'audio/mpeg':'mp3','audio/mp4':'m4a','audio/x-m4a':'m4a','audio/wav':'wav','audio/ogg':'ogg','audio/webm':'webm'})[match[1]];
        if (!ext) return bad(res, 'Unsupported audio format');
        await ensureBucket();
        const id = crypto.randomUUID();
        const objectPath = new Date().toISOString().slice(0,10) + '/' + id + '.' + ext;
        const upload = await fetch(SUPABASE_URL + '/storage/v1/object/' + bucket + '/' + objectPath, {
          method:'POST', headers:{...storageHeaders,'Content-Type':match[1],'x-upsert':'false'}, body:data
        });
        if (!upload.ok) { const detail=await upload.text().catch(()=> ''); throw Error('Voice upload failed: HTTP '+upload.status+' '+detail.slice(0,180)); }
        const item = { id, title:b.title.trim(), note:typeof b.note==='string'?b.note.trim().slice(0,240):'', mime:match[1], size:data.length, path:objectPath, createdAt:new Date().toISOString(), createdBy:ADMIN_USER };
        db.voiceBroadcasts.unshift(item);
        await save();
        return send(res, 200, { ok:true, broadcast:safeBroadcast(item) });
      }
      if (b.action === 'delete') {
        const item = db.voiceBroadcasts.find(x => x.id === b.id && !x.deleted);
        if (!item) return bad(res, 'Broadcast not found', 404);
        const remove = await fetch(SUPABASE_URL + '/storage/v1/object/' + bucket, { method:'DELETE', headers:{...storageHeaders,'Content-Type':'application/json'}, body:JSON.stringify({prefixes:[item.path]}) });
        if (!remove.ok && remove.status !== 404) return bad(res, 'Could not delete audio from storage', 502);
        item.deleted = true;
        await save();
        return send(res, 200, {ok:true});
      }
      return bad(res, 'Unknown Voice Center action');
    }
    return bad(res, 'Not found', 404);
  }

  // ELIMINATION ARENA: independent from existing polls and nominations.
  // Stored inside the same Supabase JSON row; no migration or reset required.
  if (route.startsWith('/api/elimination/')) {
    db.eliminationPolls ||= [];
    const member = memberSession(req);
    const now = Date.now();
    const statusOf = p => p.closed ? 'closed' : p.paused ? 'paused' : now < Date.parse(p.startAt) ? 'scheduled' : now >= Date.parse(p.endAt) ? 'closed' : 'active';
    const publicPoll = p => {
      const status=statusOf(p), show=!!p.revealed && status==='closed';
      const data={id:p.id,title:p.title,mode:p.mode,startAt:p.startAt,endAt:p.endAt,status,
        candidates:p.candidateIds.map(id=>({id,name:db.members.find(m=>m.id===id)?.name||'Unknown'})),
        voted:member?!!p.votes.find(v=>v.memberId===member.id):false,
        totalVotes:show?p.votes.length:null,revealed:show};
      if(show) {
        data.counts=Object.fromEntries(p.candidateIds.map(id=>[id,p.votes.filter(v=>v.candidateId===id).length]));
        const counts=Object.values(data.counts), target=p.mode==='save'?Math.min(...counts):Math.max(...counts);
        data.atRisk=p.candidateIds.filter(id=>data.counts[id]===target);
        data.tie=data.atRisk.length>1;
      }
      return data;
    };
    if(route==='/api/elimination/state'&&req.method==='GET'){
      return send(res,200,{polls:db.eliminationPolls.map(p=>admin?{
        ...publicPoll(p),paused:!!p.paused,closed:!!p.closed,revealed:!!p.revealed,
        votes:p.votes.map(v=>({memberId:v.memberId,candidateId:v.candidateId,at:v.at})),
        counts:Object.fromEntries(p.candidateIds.map(id=>[id,p.votes.filter(v=>v.candidateId===id).length]))
      }:publicPoll(p)),members:admin?db.members.map(m=>({id:m.id,name:m.name})):undefined,
      authenticated:!!member});
    }
    if(route==='/api/elimination/vote'&&req.method==='POST'){
      if(db.settings.siteMode!=='public')return bad(res,'Website voting is closed',403);
      const p=db.eliminationPolls.find(x=>x.id===b.pollId);
      if(!p||statusOf(p)!=='active')return bad(res,'Elimination poll is not open',403);
      if(!required(b.code,100))return bad(res,'Enter your private ID');
      const voter=db.members.find(m=>m.codeHash&&secureEq(m.codeHash,hash(String(b.code).trim().toUpperCase())));
      if(!voter)return bad(res,'Incorrect private ID',403);
      if(p.votes.some(v=>v.memberId===voter.id))return bad(res,'This private ID has already voted',409);
      if(!p.candidateIds.includes(b.candidateId))return bad(res,'Choose a valid elimination candidate');
      if(voter.id===b.candidateId)return bad(res,'You cannot vote for yourself',403);
      // Re-check deadline immediately before accepting a vote.
      if(statusOf(p)!=='active')return bad(res,'Voting has closed',403);
      p.votes.push({memberId:voter.id,candidateId:b.candidateId,at:new Date().toISOString()});
      await save();return send(res,200,{ok:true});
    }
    if(route==='/api/elimination/admin'&&req.method==='POST'){
      if(!admin)return bad(res,'God Admin only',403);
      if(b.action==='create'){
        const ids=Array.isArray(b.candidateIds)?b.candidateIds:[];
        if(!required(b.title,140)||!['save','evict'].includes(b.mode))return bad(res,'Invalid poll title or mode');
        if(ids.length<2||new Set(ids).size!==ids.length||!ids.every(id=>db.members.some(m=>m.id===id)))return bad(res,'Select at least two different registered candidates');
        const start=Date.parse(b.startAt),end=Date.parse(b.endAt);
        if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start||end-start>90*86400000)return bad(res,'Choose valid start/end times (max 90 days)');
        db.eliminationPolls.push({id:crypto.randomUUID(),title:b.title.trim(),mode:b.mode,candidateIds:ids,startAt:new Date(start).toISOString(),endAt:new Date(end).toISOString(),paused:false,closed:false,revealed:false,votes:[]});
        log('Elimination poll created',b.title.trim());await save();return send(res,200,{ok:true});
      }
      const p=db.eliminationPolls.find(x=>x.id===b.pollId);
      if(!p)return bad(res,'Poll not found',404);
      if(b.action==='delete'){
        db.eliminationPolls=db.eliminationPolls.filter(x=>x.id!==p.id);
      } else if(b.action==='pause'){
        if(statusOf(p)!=='active')return bad(res,'Only an active poll can be paused');p.paused=true;
      } else if(b.action==='resume'){
        if(!p.paused||p.closed||Date.now()>=Date.parse(p.endAt))return bad(res,'Cannot resume this poll');p.paused=false;
      } else if(b.action==='close'){
        p.closed=true;p.paused=false;
      } else if(b.action==='reveal'){
        if(statusOf(p)!=='closed')return bad(res,'Close the poll before revealing results');p.revealed=!!b.revealed;
      } else if(b.action==='schedule'){
        if(p.votes.length||p.closed||Date.now()>=Date.parse(p.startAt))return bad(res,'Schedule can only be edited before voting starts');
        const start=Date.parse(b.startAt),end=Date.parse(b.endAt);
        if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start||end-start>90*86400000)return bad(res,'Invalid schedule');
        p.startAt=new Date(start).toISOString();p.endAt=new Date(end).toISOString();
      } else return bad(res,'Unknown action');
      log('Elimination poll '+b.action,p.title);await save();return send(res,200,{ok:true});
    }
    return bad(res,'Unknown elimination request',404);
  }

  // CONFESSION ROOM — private multi-member live chat. God Admin identity is always FFGC.
  if(route.startsWith('/api/confession/')){
    const store=confessionStore(),room=store.active,member=memberSession(req);
    if(route==='/api/confession/events'&&req.method==='GET'){
      const allowed=admin||!!(member&&room&&room.status==='active'&&room.invited.includes(member.id)&&room.verified?.[member.id]&&!room.removed.includes(member.id));
      if(!allowed)return bad(res,'Confession Room access denied',403);
      res.writeHead(200,{'Content-Type':'text/event-stream; charset=utf-8','Cache-Control':'no-cache, no-transform','Connection':'keep-alive','X-Accel-Buffering':'no'});
      res.write('event: ready\ndata: connected\n\n');confessionStreams.add(res);
      res.on('close',()=>confessionStreams.delete(res));return;
    }
    if(route==='/api/confession/state'&&req.method==='GET')return send(res,200,{admin,memberId:member?.id||null,room:confessionSafe(room,admin,member),members:admin?db.members.map(m=>({id:m.id,name:m.name})):undefined});
    if(route==='/api/confession/admin'&&req.method==='POST'){
      if(!admin)return bad(res,'God Admin required',403);
      if(b.action==='create'){
        if(room&&room.status==='active')return bad(res,'Close the current Confession Room first');
        const ids=Array.isArray(b.memberIds)?[...new Set(b.memberIds)]:[];
        if(!ids.length||ids.length>30||ids.some(id=>!db.members.some(m=>m.id===id)))return bad(res,'Select between 1 and 30 valid members');
        store.active={id:crypto.randomUUID(),status:'active',invited:ids,verified:{},muted:Object.fromEntries(ids.map(id=>[id,false])),mediaAllowed:Object.fromEntries(ids.map(id=>[id,false])),removed:[],messages:[],createdAt:Date.now(),pinnedMessageId:null,typing:{},lastSeen:{}};
        log('Confession Room opened',ids.map(chamberName).join(', '));await save();confessionBroadcast();return send(res,200,{ok:true});
      }
      if(!room||room.status!=='active')return bad(res,'No active Confession Room');
      if(b.action==='mute'||b.action==='media'){
        if(!room.invited.includes(b.memberId)||room.removed.includes(b.memberId))return bad(res,'Participant not found');
        if(b.action==='mute')room.muted[b.memberId]=!!b.value;else room.mediaAllowed[b.memberId]=!!b.value;
      }else if(b.action==='remove'){
        const ids=Array.isArray(b.memberIds)?b.memberIds:[b.memberId];
        for(const id of ids)if(room.invited.includes(id)&&!room.removed.includes(id)){room.removed.push(id);delete room.verified[id];}
      }else if(b.action==='close'){
        await confessionDeleteMedia(room);room.messages=[];room.status='closed';room.closedAt=Date.now();store.active=null;log('Confession Room closed','Session and chat/media cleanup requested');await save();for(const client of confessionStreams){try{client.end();}catch{}}confessionStreams.clear();return send(res,200,{ok:true});
      }else return bad(res,'Unknown Confession Room action');
      await save();confessionBroadcast();return send(res,200,{ok:true});
    }
    if(route==='/api/confession/enter'&&req.method==='POST'){
      if(!member)return bad(res,'Member login required',401);
      if(!room||room.status!=='active'||!room.invited.includes(member.id)||room.removed.includes(member.id))return bad(res,'You are not invited to this room',403);
      if(!required(b.privateId,100))return bad(res,'Enter your Private ID');
      const verified=db.members.find(m=>m.id===member.id&&m.codeHash&&secureEq(m.codeHash,hash(String(b.privateId).trim().toUpperCase())));
      if(!verified)return bad(res,'Private ID does not match your logged-in account',403);
      room.verified[member.id]=true;room.lastSeen ||= {};room.lastSeen[member.id]=Date.now();await save();confessionBroadcast();return send(res,200,{ok:true});
    }
    if(route==='/api/confession/message'&&req.method==='POST'){
      if(!member||!room||room.status!=='active'||!room.invited.includes(member.id)||room.removed.includes(member.id)||!room.verified[member.id])return bad(res,'Confession Room access denied',403);
      if(room.muted[member.id])return bad(res,'You are muted by FFGC');
      if(!required(b.text,1500))return bad(res,'Enter a message');
      if(room.messages.length>=500)return bad(res,'Session message limit reached');
      room.messages.push({id:crypto.randomUUID(),memberId:member.id,name:member.name,text:b.text.trim(),replyTo:typeof b.replyTo==='string'?b.replyTo:'',at:Date.now()});await save();confessionBroadcast();return send(res,200,{ok:true});
    }
    if(route==='/api/confession/media'&&req.method==='GET'){
      const msg=room?.messages.find(x=>x.id===url.searchParams.get('id')&&x.media?.path);
      if(!room||room.status!=='active'||!msg||(!admin&&(!member||!room.invited.includes(member.id)||room.removed.includes(member.id)||!room.verified[member.id])))return bad(res,'Media access denied',403);
      const file=await fetch(SUPABASE_URL+'/storage/v1/object/ffgc2k26-confession/'+msg.media.path,{headers:{apikey:SUPABASE_KEY,Authorization:'Bearer '+SUPABASE_KEY}});
      if(!file.ok)return bad(res,'Media unavailable',404);
      const bytes=Buffer.from(await file.arrayBuffer());
      const range=req.headers.range;
      if(!/^image\/(jpeg|png|webp|gif)$/.test(msg.media.type||''))return bad(res,'Unsupported media type',415);const headers={'Content-Type':msg.media.type,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
      if(range){
        const match=/^bytes=(\\d*)-(\\d*)$/.exec(range);
        if(!match)return res.writeHead(416,{'Content-Range':'bytes */'+bytes.length}).end();
        let start=match[1]?Number(match[1]):Math.max(0,bytes.length-Number(match[2]||0));
        let end=match[2]&&match[1]?Math.min(Number(match[2]),bytes.length-1):bytes.length-1;
        if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||start>end||start>=bytes.length)return res.writeHead(416,{'Content-Range':'bytes */'+bytes.length}).end();
        headers['Content-Range']='bytes '+start+'-'+end+'/'+bytes.length;
        headers['Content-Length']=end-start+1;
        res.writeHead(206,headers);return res.end(bytes.subarray(start,end+1));
      }
      headers['Content-Length']=bytes.length;res.writeHead(200,headers);return res.end(bytes);
    }
    if(route==='/api/confession/media'&&req.method==='POST'){
      if(!room||room.status!=='active')return bad(res,'No active Confession Room');
      if(!admin&&(!member||!room.invited.includes(member.id)||room.removed.includes(member.id)||!room.verified[member.id]))return bad(res,'Confession Room access denied',403);
      if(!admin&&room.muted[member.id])return bad(res,'You are muted by FFGC');
      if(!admin&&!room.mediaAllowed[member.id])return bad(res,'Media sharing is disabled by FFGC');
      if(typeof b.data!=='string'||!/^data:image\/(jpeg|png|webp|gif);base64,/.test(b.data)||b.data.length>10*1024*1024)return bad(res,'Only images up to 7 MB are allowed');
      const match=b.data.match(/^data:(image\/(?:jpeg|png|webp|gif));base64,([A-Za-z0-9+/=]+)$/);if(!match)return bad(res,'Invalid image');
      const bytes=Buffer.from(match[2],'base64');if(bytes.length>7*1024*1024)return bad(res,'Image exceeds 7 MB');
      await confessionEnsureBucket();const ext=match[1].split('/')[1].replace('jpeg','jpg'),objectPath=room.id+'/'+crypto.randomUUID()+'.'+ext;
      const up=await fetch(SUPABASE_URL+'/storage/v1/object/ffgc2k26-confession/'+objectPath,{method:'POST',headers:{apikey:SUPABASE_KEY,Authorization:'Bearer '+SUPABASE_KEY,'Content-Type':match[1],'x-upsert':'false'},body:bytes});
      if(!up.ok)throw Error('Image upload failed: '+(await up.text()).slice(0,160));
      room.messages.push({id:crypto.randomUUID(),memberId:admin?null:member.id,name:admin?'God Admin':member.name,text:'',media:{path:objectPath,type:match[1],name:String(b.name||'Image').slice(0,100)},at:Date.now()});await save();confessionBroadcast();return send(res,200,{ok:true});
    }
    if(route==='/api/confession/message-action'&&req.method==='POST'){
      const allowed=admin||!!(member&&room&&room.status==='active'&&room.invited.includes(member.id)&&room.verified?.[member.id]&&!room.removed.includes(member.id));
      if(!allowed)return bad(res,'Confession Room access denied',403);
      const msg=room?.messages.find(x=>x.id===b.id);if(!msg)return bad(res,'Message not found',404);
      if((b.action==='delete'||b.action==='react')&&!admin)return bad(res,'Only God Admin can delete messages or add reactions',403);
      const actor='god-admin';
      if(b.action==='edit'){
        return bad(res,'Message editing is disabled in the Confession Room',403);
      }else if(b.action==='delete'){
        if(!admin&&msg.memberId!==member.id)return bad(res,'You can only delete your own message',403);
        if(msg.media?.path)await confessionDeleteMedia({messages:[msg]});
        room.messages=room.messages.filter(x=>x.id!==msg.id);
        if(room.pinnedMessageId===msg.id)room.pinnedMessageId=null;
      }else if(b.action==='pin'||b.action==='unpin'){
        if(!admin)return bad(res,'God Admin required',403);
        room.pinnedMessageId=b.action==='pin'?msg.id:null;
      }else if(b.action==='react'){
        const emoji=['👍','❤️','😂','😮','👏','🔥'].includes(b.emoji)?b.emoji:'👍';
        msg.reactions ||= {};
        if(msg.reactions[actor]===emoji)delete msg.reactions[actor];else msg.reactions[actor]=emoji;
      }else return bad(res,'Unknown message action');
      await save();confessionBroadcast();return send(res,200,{ok:true});
    }
    if(route==='/api/confession/typing'&&req.method==='POST'){
      if(!member||!room||room.status!=='active'||!room.invited.includes(member.id)||room.removed.includes(member.id)||!room.verified?.[member.id])return bad(res,'Confession Room access denied',403);
      room.typing ||= {};room.typing[member.id]=b.typing===true?Date.now():0;
      room.lastSeen ||= {};room.lastSeen[member.id]=Date.now();confessionBroadcast();return send(res,200,{ok:true});
    }
    if(route==='/api/confession/admin-message'&&req.method==='POST'){
      if(!admin)return bad(res,'God Admin required',403);if(!room||room.status!=='active'||!required(b.text,1500))return bad(res,'No active room or empty message');
      room.messages.push({id:crypto.randomUUID(),memberId:null,name:'God Admin',text:b.text.trim(),replyTo:typeof b.replyTo==='string'?b.replyTo:'',at:Date.now()});await save();confessionBroadcast();return send(res,200,{ok:true});
    }
    return bad(res,'Not found',404);
  }

  // DECISION CHAMBER — member/admin authentication is enforced on every route.
  if(route.startsWith('/api/chamber/')){
    const c=chamberStore(),member=memberSession(req),s=chamberActive();
    if(s&&chamberTick(s))await save();
    if(route==='/api/chamber/state'&&req.method==='GET'){
      const history=admin?c.sessions.slice(-30).reverse().map(x=>chamberView(x,true,null)):[];
      return send(res,200,{active:chamberView(s,admin,member),history,admin,memberId:member?.id||null,polls:admin?db.polls.filter(p=>p.type==='nomination').map(p=>({id:p.id,title:p.title,status:p.status})):undefined,members:admin?db.members.map(m=>({id:m.id,name:m.name})):undefined});
    }
    if(!admin&&!member)return bad(res,'Member login required',401);
    if(route==='/api/chamber/admin'&&req.method==='POST'){
      if(!admin)return bad(res,'Admin required',403);
      if(b.action==='schedule'){
        if(s&&['scheduled','discussion'].includes(s.status))return bad(res,'Finish or cancel current session first');
        const members=Array.isArray(b.members)?b.members:[];
        if(members.length!==2||members[0]===members[1]||members.some(id=>!db.members.some(m=>m.id===id)))return bad(res,'Select two distinct members');
        const poll=db.polls.find(p=>p.id===b.pollId&&p.type==='nomination'&&p.status==='draft');
        if(!poll)return bad(res,'Select a draft nomination poll (before voting begins)');
        const reportAt=Date.parse(b.reportAt);
        if(!Number.isFinite(reportAt)||reportAt<Date.now()-60000||reportAt>Date.now()+90*86400000)return bad(res,'Choose a valid future reporting time');
        const x={id:crypto.randomUUID(),members,pollId:poll.id,reportAt,entryDeadline:reportAt+120000,decisionEndsAt:null,status:'scheduled',joined:{},online:{},selections:{},messages:[],nominated:[],revealed:false,namesVisible:b.namesVisible!==false,reason:null,createdAt:Date.now()};
        c.sessions.push(x);c.sessions=c.sessions.slice(-100);c.activeId=x.id;log('Chamber scheduled',members.map(chamberName).join(' vs '));await save();return send(res,200,{ok:true});
      }
      if(!s)return bad(res,'No active session');
      if(b.action==='visibility'){s.namesVisible=!!b.visible;log('Chamber visibility',s.namesVisible?'Shown':'Hidden');}
      else if(b.action==='reschedule'){if(s.status!=='scheduled')return bad(res,'Only scheduled sessions can be rescheduled');const at=Date.parse(b.reportAt);if(!Number.isFinite(at)||at<Date.now()-60000||at>Date.now()+90*86400000)return bad(res,'Choose a valid future reporting time');s.reportAt=at;s.entryDeadline=at+120000;log('Chamber rescheduled',s.id);}
      else if(b.action==='cancel'){if(s.status==='complete')return bad(res,'Completed results cannot be cancelled');s.status='cancelled';log('Chamber cancelled',s.id);}
      else if(b.action==='close'){if(s.status!=='complete'&&s.status!=='cancelled')return bad(res,'Finish or cancel session first');c.activeId=null;}
      else if(b.action==='reveal'){if(s.status!=='complete')return bad(res,'Result not ready');s.revealed=true;log('Chamber result revealed',s.id);}
      else if(b.action==='reveal-all'){for(const x of c.sessions)if(x.status==='complete')x.revealed=true;log('Chamber grand reveal','All completed results');}
      else return bad(res,'Unknown action');
      await save();return send(res,200,{ok:true});
    }
    if(!s||!member||!s.members.includes(member.id))return bad(res,'Chamber access restricted',403);
    if(route==='/api/chamber/join'&&req.method==='POST'){
      if(s.status!=='scheduled'&&s.status!=='discussion')return bad(res,'Session not open');
      if(Date.now()<s.reportAt)return bad(res,'Please wait until your scheduled reporting time');
      if(s.status==='scheduled'&&Date.now()>s.entryDeadline)return bad(res,'Entry deadline passed');
      s.joined[member.id]=true;s.online[member.id]=true;s.lastSeen ||= {};s.lastSeen[member.id]=Date.now();
      if(s.status==='scheduled'&&s.members.every(id=>s.joined[id])){s.status='discussion';s.decisionEndsAt=Date.now()+300000;}
      await save();return send(res,200,{ok:true});
    }
    if(route==='/api/chamber/heartbeat'&&req.method==='POST'){
      if(!s.joined[member.id]||s.status!=='discussion')return bad(res,'Not in discussion');
      // A deliberate exit remains offline until explicit rejoin.
      if(!s.online[member.id])return bad(res,'Rejoin to resume');
      s.lastSeen ||= {};s.lastSeen[member.id]=Date.now();return send(res,200,{ok:true});
    }
    if(route==='/api/chamber/exit'&&req.method==='POST'){
      if(s.status!=='discussion')return bad(res,'No active discussion');s.online[member.id]=false;delete s.selections[member.id];await save();return send(res,200,{ok:true});
    }
    if(route==='/api/chamber/rejoin'&&req.method==='POST'){
      if(s.status!=='discussion'||!s.joined[member.id]||Date.now()>=s.decisionEndsAt)return bad(res,'Rejoin window closed');s.online[member.id]=true;s.lastSeen ||= {};s.lastSeen[member.id]=Date.now();await save();return send(res,200,{ok:true});
    }
    if(route==='/api/chamber/message'&&req.method==='POST'){
      if(s.status!=='discussion'||!s.online[member.id]||!required(b.text,500))return bad(res,'Cannot send message');
      if(s.messages.length>=200)return bad(res,'Chat limit reached');
      s.messages.push({id:crypto.randomUUID(),memberId:member.id,name:member.name,text:b.text.trim(),at:Date.now()});await save();return send(res,200,{ok:true});
    }
    if(route==='/api/chamber/select'&&req.method==='POST'){
      if(s.status!=='discussion'||!s.online[member.id]||!s.members.includes(b.nomineeId))return bad(res,'Invalid nomination choice');
      s.selections[member.id]=b.nomineeId;
      if(s.members.every(id=>s.selections[id]===b.nomineeId))chamberNominate(s,[b.nomineeId],'Mutual agreement');
      await save();return send(res,200,{ok:true});
    }
    return bad(res,'Not found',404);
  }


  // FFGC ARCADE — live rooms are memory-only; only scorecards + leaderboard snapshots persist.
  if (route.startsWith('/api/arcade/')) {
    const member = memberSession(req);
    const arcade = db.arcade ||= { scorecards: {}, leaderboardHistory: [] };
    arcade.scorecards ||= {};
    arcade.leaderboardHistory ||= [];
    const ensureCard = id => {
      const card = arcade.scorecards[id] ||= { played:0, wins:0, losses:0, draws:0 };
      for (const k of ['played','wins','losses','draws']) card[k] = Math.max(0, Math.floor(Number(card[k]) || 0));
      return card;
    };
    const viewCard = m => {
      const c = ensureCard(m.id);
      const points = c.wins * 20 + c.draws * 5 - c.losses * 10;
      return { memberId:m.id, name:m.name, played:c.played, wins:c.wins, losses:c.losses, draws:c.draws,
        points, winRate:c.played ? Math.round(c.wins / c.played * 1000) / 10 : 0 };
    };
    const board = () => db.members.map(viewCard).sort((a,b)=>b.points-a.points||b.winRate-a.winRate||a.name.localeCompare(b.name))
      .map((x,i)=>({...x,rank:i+1}));
    const mine = () => arcadeRooms.find(r=>r && r.players.some(p=>p.memberId===member?.id));
    const roomPublic = r => ({room:r.room,status:r.status,game:r.game,capacity:r.capacity,joined:r.players.length,result:r.result||null,setupExpiresAt:r.status==='waiting'?(Number(r.setupExpiresAt)||null):null,turnStartedAt:(r.game==='chess'||r.game==='checkers'||r.game==='colorsequence')&&r.status==='playing'?(Number(r.turnStartedAt)||null):null});
    const finishRoom = async (room,winnerId,isDraw=false) => {
      if(room.status==='finished') return;
      for(const p of room.players){const c=ensureCard(p.memberId);c.played++;if(isDraw)c.draws++;else if(p.memberId===winnerId)c.wins++;else c.losses++;}
      room.status='finished';
      room.result={winnerId:isDraw?null:winnerId,isDraw,label:isDraw?'Draw':room.game==='dots'||room.game==='checkers'?(room.players.find(p=>p.memberId===winnerId)?.name||'Player')+' Wins':(room.players.findIndex(p=>p.memberId===winnerId)===0?'White':'Black')+' Wins'};
      arcade.leaderboardHistory.push({at:new Date().toISOString(),rows:board().map(x=>({memberId:x.memberId,points:x.points,rank:x.rank,winRate:x.winRate}))});
      arcade.leaderboardHistory=arcade.leaderboardHistory.slice(-100);
      await save();
    };
    const initialCheckers = () => ({pieces:Array.from({length:64},(_,i)=>{const row=Math.floor(i/8),col=i%8;return row<3?(row+col)%2===1?{id:'b'+i,r:row,c:col,side:1,king:false}:null:row>4?(row+col)%2===1?{id:'w'+i,r:row,c:col,side:0,king:false}:null:null;}).filter(Boolean),turn:0,forcedPiece:null,revision:0,moves:0,quietMoves:0});
    const checkerMoves = (g,side) => {
      const pieces=g.pieces.filter(p=>p.side===side&&(!g.forcedPiece||p.id===g.forcedPiece)),captures=[],steps=[],at=(r,c)=>g.pieces.find(p=>p.r===r&&p.c===c);
      for(const p of pieces){const dirs=p.king?[-1,1]:[side===0?-1:1];for(const dr of dirs)for(const dc of [-1,1]){
        const r=p.r+dr,c=p.c+dc;if(r<0||r>7||c<0||c>7)continue;const target=at(r,c);
        if(!target)steps.push({from:{r:p.r,c:p.c},to:{r,c},pieceId:p.id,captureId:null});
        else if(target.side!==side){const rr=r+dr,cc=c+dc;if(rr>=0&&rr<8&&cc>=0&&cc<8&&!at(rr,cc))captures.push({from:{r:p.r,c:p.c},to:{r:rr,c:cc},pieceId:p.id,captureId:target.id});}
      }}
      return captures.length?captures:steps;
    };
    const playCheckerMove = (g,move) => {
      const n={...g,pieces:g.pieces.map(p=>({...p})),revision:Number(g.revision||0)+1,moves:Number(g.moves||0)+1};
      const p=n.pieces.find(x=>x.id===move.pieceId);if(!p)throw Error('Piece not found');const side=p.side;p.r=move.to.r;p.c=move.to.c;
      if(move.captureId){n.pieces=n.pieces.filter(x=>x.id!==move.captureId);n.quietMoves=0;}else n.quietMoves=Number(n.quietMoves||0)+1;
      const promoted=!p.king&&((p.side===0&&p.r===0)||(p.side===1&&p.r===7));if(promoted)p.king=true;
      const more=!!move.captureId&&!promoted&&checkerMoves({...n,forcedPiece:p.id},side).some(x=>x.captureId);
      if(more){n.turn=side;n.forcedPiece=p.id;}else{n.turn=1-side;n.forcedPiece=null;}
      return n;
    };
    const expireCheckersTurn = async room => {
      if(!room||room.game!=='checkers'||room.status!=='playing')return false;
      const started=Number(room.turnStartedAt)||Date.now();
      if(Date.now()-started<30000)return false;
      const timedOutSide=Number(room.gameState?.turn)||0;
      const loser=room.players[timedOutSide],winner=room.players[1-timedOutSide];
      if(!loser||!winner)return false;
      await finishRoom(room,winner.memberId,false);
      room.result.label=winner.name+' Wins — '+loser.name+' timed out and was removed from the match';room.result.kickedMemberId=loser.memberId;
      return true;
    };
    const colorSequenceView = (room,viewer,adminView) => { const g=room.gameState; if(!g)return null; const seat=room.players.findIndex(p=>p.memberId===viewer?.id); const reveal=!!adminView||seat===g.turn; const progress=adminView?Math.max(0,Math.min(g.sequence.length,Number(g.inputProgress)||0)):0; const revealIndex=Math.max(0,Math.min(g.sequence.length,Number(g.revealIndex)||0)); return {...g,sequence:reveal?g.sequence:[],sequenceLength:g.sequence.length,inputProgress:adminView?progress:undefined,revealIndex,revealedColors:adminView&&Array.isArray(g.revealedColors)?g.revealedColors:[],revealComplete:revealIndex>=g.sequence.length,adminPreviewColor:adminView?room.adminPreviewColor:null,activePlayerName:adminView?room.players[g.turn]?.name||'Player':undefined}; };
    const expireColorSequenceTurn = async room => { if(!room||room.game!=='colorsequence'||room.status!=='playing'||!Number(room.turnStartedAt))return false; const started=Number(room.turnStartedAt); if(Date.now()-started<30000)return false; const loser=room.players[Number(room.gameState?.turn)||0],winner=room.players[1-(Number(room.gameState?.turn)||0)]; if(!loser||!winner)return false; await finishRoom(room,winner.memberId,false); room.result.label=winner.name+' Wins — '+loser.name+' ran out of time'; room.result.kickedMemberId=loser.memberId; return true; };
    const expireChessTurn = async room => {
      if(!room||room.game!=='chess'||room.status!=='playing')return false;
      const started=Number(room.turnStartedAt)||Date.now();
      if(Date.now()-started<30000)return false;
      const turn=room.gameState?.turn==='b'?'b':'w';
      const winner=room.players[turn==='w'?1:0];
      if(!winner)return false;
      await finishRoom(room,winner.memberId,false);
      room.result.label=(turn==='w'?'White':'Black')+' Wins — opponent timed out';
      return true;
    };

    if (route === '/api/arcade/room/lock' && req.method === 'POST') {
      if (!isAdmin(req)) return bad(res,'God Admin access required',403);
      const roomIndex=Number(b.room)-1, full=!!(b.full ?? b.locked);
      if (!Number.isInteger(roomIndex)||roomIndex<0||roomIndex>=5) return bad(res,'Choose a valid room');
      db.settings ||= {};
      db.settings.arcadeRoomLocks ||= {};
      if (full && arcadeRooms[roomIndex]) return bad(res,'This room already has a real match.');
      if (full) {
        db.settings.arcadeRoomLocks[String(roomIndex+1)] = true;
        // The newest manually-full room carries the 4/4 display; older manual FULL rooms show 2/2.
        db.settings.arcadeManualFullDisplayRoom = roomIndex+1;
      } else {
        delete db.settings.arcadeRoomLocks[String(roomIndex+1)];
        if (Number(db.settings.arcadeManualFullDisplayRoom) === roomIndex+1) {
          const remaining = Object.keys(db.settings.arcadeRoomLocks).map(Number).filter(n=>n>=1&&n<=5).sort((a,b)=>a-b);
          db.settings.arcadeManualFullDisplayRoom = remaining[0] || null;
        }
      }
      await save();
      return send(res,200,{ok:true,room:roomIndex+1,full});
    }
    if (route === '/api/arcade/state' && req.method === 'GET') {
      expireWaitingArcadeRooms();
      if (!member && !admin) return bad(res,'Login with your private member ID first',401);
      if(member){
        const active=mine();
        if(active && active.status==='playing'){
          const self=active.players.find(p=>p.memberId===member.id);
          if(self) self.lastSeenAt=Date.now();
          const absent=active.players.find(p=>p.memberId!==member.id && Number(p.lastSeenAt)>0 && Date.now()-Number(p.lastSeenAt)>20000);
          if(absent) await finishRoom(active,absent.memberId);
        }
      }
      const current = admin && !member ? (arcadeRooms.find(r=>r && r.status==='playing' && r.game==='colorsequence') || arcadeRooms.find(r=>r && r.status==='playing') || null) : mine();
      if(current && current.status==='playing'){await expireChessTurn(current);await expireCheckersTurn(current);await expireColorSequenceTurn(current);}
      return send(res,200,{admin,member:member?{id:member.id,name:member.name,eventverseStats:{eventsJoined:Number(member.profile?.eventverseStats?.eventsJoined)||0,tasksSubmitted:Number(member.profile?.eventverseStats?.tasksSubmitted)||0,tasksEvaluated:Number(member.profile?.eventverseStats?.tasksEvaluated)||0}}:null,
        rooms:arcadeRooms.map((r,i)=>r?roomPublic(r):((db.settings?.arcadeRoomLocks||{})[String(i+1)]?({room:i+1,status:'playing',locked:true,adminFull:true,game:'adminfull',capacity:Number(db.settings?.arcadeManualFullDisplayRoom)===i+1?4:2,joined:Number(db.settings?.arcadeManualFullDisplayRoom)===i+1?4:2}):({room:i+1,status:'available',locked:false,game:null,capacity:2,joined:0}))),
        currentRoom:current?{...roomPublic(current),id:current.id,code:current.players[0]?.memberId===member?.id?current.code:null,
          players:current.players.map(p=>({id:p.memberId,name:p.name})),gameState:current.game==='colorsequence'?colorSequenceView(current,member,admin):current.gameState||null}:null,
        leaderboard:board(),scorecard:member?viewCard(member):null});
    }
    if (route === '/api/arcade/room/create' && req.method === 'POST') {
      expireWaitingArcadeRooms();
      if (!member) return bad(res,'Member login required',401);
      if (mine()) return bad(res,'Leave your current room first');
      const roomIndex=Number(b.room)-1, game=String(b.game||'').toLowerCase(), capacity=Number(b.capacity);
      if (!Number.isInteger(roomIndex)||roomIndex<0||roomIndex>=5) return bad(res,'Choose a valid room');
      if (arcadeRooms[roomIndex]) return bad(res,'This room is already occupied',409);
      if ((db.settings?.arcadeRoomLocks||{})[String(roomIndex+1)]) return bad(res,'This room is full',409);
      if (game!=='chess' && game!=='dots' && game!=='checkers' && game!=='colorsequence') return bad(res,'Choose a supported Arcade game');
      if (capacity!==2) return bad(res,'This game requires exactly 2 players');
      let code; do { code=String(crypto.randomInt(10000,100000)); } while(arcadeRooms.some(r=>r?.code===code));
      const room={id:crypto.randomUUID(),room:roomIndex+1,game,capacity,code,hostId:member.id,
        players:[{memberId:member.id,name:member.name,lastSeenAt:Date.now()}],status:'waiting',createdAt:Date.now(),setupExpiresAt:Date.now()+ARCADE_ROOM_SETUP_TIMEOUT_MS,lastActivityAt:Date.now(),turnStartedAt:null,gameState:null};
      arcadeRooms[roomIndex]=room;
      return send(res,200,{ok:true,room:roomPublic(room),code});
    }
    if (route === '/api/arcade/room/join' && req.method === 'POST') {
      expireWaitingArcadeRooms();
      if (!member) return bad(res,'Member login required',401);
      if (mine()) return bad(res,'You are already in a room');
      const code=String(b.code||'').trim();
      if (!/^\d{5}$/.test(code)) return bad(res,'Enter a valid 5-digit invitation code');
      const room=arcadeRooms.find(r=>r&&r.code===code&&r.status==='waiting');
      if (!room) return bad(res,'Invitation code is invalid or the room is full',404);
      if (room.players.some(p=>p.memberId===member.id)) return bad(res,'Already joined');
      if (room.players.length>=room.capacity) return bad(res,'Room is full');
      room.players.push({memberId:member.id,name:member.name,lastSeenAt:Date.now()}); room.lastActivityAt=Date.now();
      if(room.players.length===room.capacity){room.status='playing';room.setupExpiresAt=null;room.code=null;if(room.game==='chess'){room.gameState={fen:'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',pgn:'',turn:'w',revision:0};room.turnStartedAt=Date.now();}else if(room.game==='dots'){room.gameState={h:Array.from({length:6},()=>Array(5).fill(null)),v:Array.from({length:5},()=>Array(6).fill(null)),boxes:Array.from({length:5},()=>Array(5).fill(null)),turn:0,moves:0,revision:0};}else if(room.game==='checkers'){room.gameState=initialCheckers();room.turnStartedAt=Date.now();}else if(room.game==='colorsequence'){room.gameState={sequence:Array.from({length:3},()=>crypto.randomInt(0,4)),turn:0,round:1,revision:0,inputProgress:0,replayUsed:false,revealIndex:3,revealedColors:[]};room.gameState.revealedColors=[...room.gameState.sequence];room.turnStartedAt=Date.now()+4500;room.adminPreviewIndex=0;room.adminPreviewColor=null;}}
      return send(res,200,{ok:true,room:roomPublic(room),players:room.players.map(p=>({id:p.memberId,name:p.name}))});
    }
    if (route === '/api/arcade/room/leave' && req.method === 'POST') {
      if (!member) return bad(res,'Member login required',401);
      const room=mine(); if(!room)return bad(res,'You are not in a room');
      if(room.status==='playing'){
        const opponent=room.players.find(p=>p.memberId!==member.id);
        if(opponent) await finishRoom(room,opponent.memberId);
        return send(res,200,{ok:true,forfeit:true,result:room.result});
      }
      room.players=room.players.filter(p=>p.memberId!==member.id);
      if(!room.players.length) arcadeRooms[room.room-1]=null;
      else if(room.status==='waiting'&&room.hostId===member.id) room.hostId=room.players[0].memberId;
      return send(res,200,{ok:true});
    }

    if (route === '/api/arcade/room/action' && req.method === 'POST') {
      if (!member && !(admin && b.revealNext===true)) return bad(res,'Member login required',401);
      const room=(admin&&b.revealNext===true)?arcadeRooms.find(r=>r&&r.id===String(b.roomId||'')&&r.status==='playing'&&r.game==='colorsequence'):mine(); if(!room||room.status!=='playing')return bad(res,'No active game');
      if(admin&&b.revealNext===true){if(room.game!=='colorsequence')return bad(res,'No active Color Sequence match');const g=room.gameState;room.adminPreviewIndex=Number(room.adminPreviewIndex||0)%g.sequence.length;room.adminPreviewColor=g.sequence[room.adminPreviewIndex];room.adminPreviewIndex=(room.adminPreviewIndex+1)%g.sequence.length;room.lastActivityAt=Date.now();return send(res,200,{ok:true,color:room.adminPreviewColor});}
      if(room.game==='chess'&&await expireChessTurn(room))return bad(res,'30-second move timer expired. Your opponent wins.',409); 
       if(room.game==='checkers'&&await expireCheckersTurn(room))return bad(res,'30-second move timer expired. Your opponent wins.',409);
      if(room.game==='colorsequence'&&await expireColorSequenceTurn(room))return bad(res,'30-second turn timer expired. Your opponent wins.',409);
      if(room.game==='dots'){
         const current=room.gameState,playerIndex=room.players.findIndex(p=>p.memberId===member.id);
         if(!current||playerIndex!==Number(current.turn))return bad(res,'It is not your turn',409);
         const edge=b.edge||{},axis=edge.axis,r=Number(edge.r),c=Number(edge.c);
         if(Number(b.revision)!==Number(current.revision||0))return bad(res,'Board changed. Refresh and try again.',409);
         if(axis==='h'){if(!Number.isInteger(r)||r<0||r>5||!Number.isInteger(c)||c<0||c>4||current.h[r][c])return bad(res,'That line is unavailable');}
         else if(axis==='v'){if(!Number.isInteger(r)||r<0||r>4||!Number.isInteger(c)||c<0||c>5||current.v[r][c])return bad(res,'That line is unavailable');}
         else return bad(res,'Invalid line');
         const next={h:current.h.map(row=>row.slice()),v:current.v.map(row=>row.slice()),boxes:current.boxes.map(row=>row.slice()),turn:current.turn,moves:Number(current.moves||0)+1,revision:Number(current.revision||0)+1};
         if(axis==='h')next.h[r][c]=member.id;else next.v[r][c]=member.id;
         const candidates=axis==='h'?[[r-1,c],[r,c]]:[[r,c-1],[r,c]];let claimed=0;
         for(const [br,bc] of candidates){if(br<0||br>=5||bc<0||bc>=5||next.boxes[br][bc])continue;if(next.h[br][bc]&&next.h[br+1][bc]&&next.v[br][bc]&&next.v[br][bc+1]){next.boxes[br][bc]=member.id;claimed++;}}
         if(!claimed)next.turn=1-next.turn;
         room.gameState=next;room.lastActivityAt=Date.now();
         if(next.moves>=60){const counts=room.players.map(p=>next.boxes.flat().filter(id=>id===p.memberId).length);if(counts[0]===counts[1])await finishRoom(room,'',true);else await finishRoom(room,room.players[counts[0]>counts[1]?0:1].memberId,false);}
         return send(res,200,{ok:true,gameState:room.gameState});
       }
       if(room.game==='colorsequence'){
         const current=room.gameState,playerIndex=room.players.findIndex(p=>p.memberId===member.id);
         if(!current||playerIndex!==Number(current.turn))return bad(res,'It is not your turn',409);
         if(Number(current.revealIndex||0)<current.sequence.length)return bad(res,'Wait until God Admin reveals all lights',409);
         if(!Number(room.turnStartedAt))return bad(res,'The 30-second timer has not started yet',409);
         if(Number(b.revision)!==Number(current.revision||0))return bad(res,'Sequence changed. Refresh and try again.',409);
         if(b.repeatLights===true){if(current.replayUsed)return bad(res,'Repeat Lights can be used only once per round',409);if(Number(current.inputProgress||0)>0)return bad(res,'Repeat Lights is available before your first click only',409);current.replayUsed=true;current.inputUpdatedAt=Date.now();room.lastActivityAt=Date.now();return send(res,200,{ok:true,replayUsed:true});}
         if(b.progressOnly===true){const progress=Number(b.progress);if(!Number.isInteger(progress)||progress<0||progress>current.sequence.length)return bad(res,'Invalid sequence progress');current.inputProgress=progress;current.inputUpdatedAt=Date.now();return send(res,200,{ok:true,progress});}
         const pattern=Array.isArray(b.pattern)?b.pattern:[];
         if(pattern.length!==current.sequence.length||pattern.some((v,i)=>!Number.isInteger(v)||v<0||v>3||v!==current.sequence[i])){const winner=room.players[1-playerIndex];await finishRoom(room,winner.memberId,false);room.result.label=winner.name+' Wins — '+member.name+' missed the sequence';}
         else{const sequence=[...current.sequence,crypto.randomInt(0,4)];room.gameState={sequence,turn:1-current.turn,round:Number(current.round||1)+1,revision:Number(current.revision||0)+1,inputProgress:0,replayUsed:false,revealIndex:sequence.length,revealedColors:[...sequence]};room.turnStartedAt=Date.now()+4500;room.adminPreviewIndex=0;room.adminPreviewColor=null;room.lastActivityAt=Date.now();}
         return send(res,200,{ok:true,gameState:room.gameState,status:room.status,result:room.result||null});
       }
       if(room.game==='checkers'){
         const current=room.gameState,playerIndex=room.players.findIndex(p=>p.memberId===member.id);
         if(!current||playerIndex!==Number(current.turn))return bad(res,'It is not your turn',409);
         if(Number(b.revision)!==Number(current.revision||0))return bad(res,'Board changed. Refresh and try again.',409);
         const from=b.move?.from||{},to=b.move?.to||{};
         if(![from.r,from.c,to.r,to.c].every(Number.isInteger)||from.r<0||from.r>7||from.c<0||from.c>7||to.r<0||to.r>7||to.c<0||to.c>7)return bad(res,'Invalid square');
         const legal=checkerMoves(current,playerIndex),chosen=legal.find(m=>m.from.r===from.r&&m.from.c===from.c&&m.to.r===to.r&&m.to.c===to.c);
         if(!chosen)return bad(res,legal.some(m=>m.captureId)?'A capture is mandatory. Choose a highlighted capture.':'That is not a legal move.',409);
         const next=playCheckerMove(current,chosen);room.gameState=next;if(next.turn!==current.turn)room.turnStartedAt=Date.now();room.lastActivityAt=Date.now();
         const sideToMove=next.turn,remaining=next.pieces.filter(p=>p.side===sideToMove).length;
         if(!remaining||!checkerMoves(next,sideToMove).length)await finishRoom(room,room.players[playerIndex].memberId,false);
         else if(next.quietMoves>=80)await finishRoom(room,'',true);
         return send(res,200,{ok:true,gameState:room.gameState});
       }
       if(room.game!=='chess')return bad(res,'Unsupported game');
      // Ephemeral chess position only. Moves are accepted in strict alternating player order.
      if(room.game==='chess'){
        const playerIndex=room.players.findIndex(p=>p.memberId===member.id);
        const current=room.gameState||{fen:'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',pgn:'',turn:'w',revision:0};
        const expected=current.turn==='w'?0:1;
        if(playerIndex!==expected)return bad(res,'It is not your turn',409);
        if(!b.state||typeof b.state.fen!=='string'||b.state.fen.length>200||Number(b.state.revision)!==Number(current.revision||0)+1)return bad(res,'Stale or invalid chess move',409);
        if(!/^[rnbqkpRNBQKP1-8/]+ [wb] (?:K?Q?k?q?|-)(?: [a-h][36]| -) \d+ \d+$/.test(b.state.fen))return bad(res,'Invalid chess position');
        room.gameState={fen:b.state.fen,pgn:String(b.state.pgn||'').slice(0,10000),turn:b.state.turn==='b'?'b':'w',revision:Number(b.state.revision)};
        room.turnStartedAt=Date.now();
        let verified;try{verified=new ServerChess(room.gameState.fen);}catch{return bad(res,'Invalid chess position');}
        if(verified.in_checkmate()){const color=verified.turn()==='w'?'b':'w';await finishRoom(room,room.players[color==='w'?0:1].memberId,false);}
        else if(verified.in_draw()||verified.in_stalemate())await finishRoom(room,'',true);
      } else {
        room.gameState = b.state && typeof b.state==='object' ? b.state : room.gameState;
      }
      room.lastActivityAt=Date.now();
      return send(res,200,{ok:true,gameState:room.gameState});
    }
    if (route === '/api/arcade/room/finish' && req.method === 'POST') {
      if (!member) return bad(res,'Member login required',401);
      const room=mine();
      if(!room||room.status!=='playing')return bad(res,'No active match');
      if(room.hostId!==member.id&&!(room.game==='checkers'&&b.result==='resign'))return bad(res,'Only the room host can submit the match result',403);
      if(room.status==='finished')return send(res,200,{ok:true,result:room.result,leaderboard:board()});
      const isDraw=b.result==='draw';const winnerId=String(b.winnerId||'');
      if(!isDraw&&!room.players.some(p=>p.memberId===winnerId))return bad(res,'Winner must be a player in this room');
      if(room.game==='checkers'&&b.result==='resign'){await finishRoom(room,winnerId,false);}
      else if(room.game==='chess'&&room.gameState?.fen){let verified;try{verified=new ServerChess(room.gameState.fen);}catch{return bad(res,'Invalid chess position');}
        if(verified.in_checkmate()){const color=verified.turn()==='w'?'b':'w';await finishRoom(room,room.players[color==='w'?0:1].memberId,false);}
        else if(verified.in_draw()||verified.in_stalemate())await finishRoom(room,'',true);
        else if(b.result==='resign')await finishRoom(room,winnerId,false);
        else return bad(res,'The chess game is not finished');
      }else await finishRoom(room,winnerId,isDraw);
      return send(res,200,{ok:true,result:room.result,leaderboard:board()});
    }
    if (route === '/api/arcade/admin/scorecards' && req.method === 'GET') {
      if(!admin)return bad(res,'God Admin only',403);
      return send(res,200,{members:board(),leaderboardHistory:arcade.leaderboardHistory.slice(-30).reverse()});
    }
    if (route === '/api/arcade/admin/scorecards' && req.method === 'POST') {
      if(!admin)return bad(res,'God Admin only',403);
      const m=db.members.find(x=>x.id===String(b.memberId||'')); if(!m)return bad(res,'Member not found',404);
      const vals={played:Number(b.played),wins:Number(b.wins),losses:Number(b.losses),draws:Number(b.draws)};
      if(Object.values(vals).some(v=>!Number.isSafeInteger(v)||v<0||v>1000000)||vals.played!==vals.wins+vals.losses+vals.draws)
        return bad(res,'Played must equal wins + losses + draws; all values must be valid non-negative whole numbers');
      arcade.scorecards[m.id]=vals;
      arcade.leaderboardHistory.push({at:new Date().toISOString(),rows:board().map(x=>({memberId:x.memberId,points:x.points,rank:x.rank,winRate:x.winRate}))});
      arcade.leaderboardHistory=arcade.leaderboardHistory.slice(-100);
      await save();
      return send(res,200,{ok:true,member:viewCard(m),leaderboard:board()});
    }
    return bad(res,'Not found',404);
  }


  // ADMIN LOGIN
  if (route === '/api/login' && req.method === 'POST') {
    if (
      b.username === ADMIN_USER &&
      typeof b.password === 'string' &&
      secureEq(hash(b.password), hash(ADMIN_PASS))
    ) {
      res.setHeader(
        'Set-Cookie',
        `arena_session=${token()}; HttpOnly; SameSite=Strict; Path=/; Max-Age=43200${
          process.env.COOKIE_SECURE === 'true' ? '; Secure' : ''
        }`
      );

      return send(res, 200, { ok: true });
    }

    return bad(res, 'Invalid credentials', 401);
  }

  // LOGOUT
  if (route === '/api/logout' && req.method === 'POST') {
    res.setHeader(
      'Set-Cookie',
      'arena_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'
    );

    return send(res, 200, { ok: true });
  }

  // PUBLIC WEBSITE
  if (route === '/api/public' && req.method === 'GET') {
    return send(res, 200, publicData(admin, req));
  }

  // MEMBER LOGIN: existing private voting code, never returned to browser.
  if (route === '/api/member/login' && req.method === 'POST') {
    if (!required(b.code,100)) return bad(res,'Enter private member ID');
    const m=db.members.find(x=>x.codeHash && secureEq(x.codeHash,hash(b.code.trim().toUpperCase())));
    if (!m) return bad(res,'Invalid private member ID',403);
    const v=Buffer.from(JSON.stringify({id:m.id,codeHash:m.codeHash,exp:Date.now()+7*86400000})).toString('base64url');
    res.setHeader('Set-Cookie',`arena_member=${v}.${sign('member:'+v)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=604800${process.env.COOKIE_SECURE==='true'?'; Secure':''}`);
    return send(res,200,{ok:true});
  }
  if (route === '/api/member/logout' && req.method === 'POST') {
    res.setHeader('Set-Cookie','arena_member=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');
    return send(res,200,{ok:true});
  }
  if (route === '/api/member/me' && req.method === 'GET') {
    const m=memberSession(req);
    return m ? send(res,200,{profile:safeProfile(m,true)}) : bad(res,'Member login required',401);
  }
  // FFGC EVENTVERSE — permanent events, personal/team tasks, submissions and evaluation.
  if (route.startsWith('/api/eventverse/')) {
    const ev = db.eventverse ||= {events:[],teams:[],templates:[],notifications:[],history:[]};
    ev.events ||= []; ev.teams ||= []; ev.templates ||= []; ev.notifications ||= []; ev.history ||= [];
    const member = memberSession(req);
    const stamp = () => new Date().toISOString();
    const audit = (action, detail) => { ev.history.unshift({id:crypto.randomUUID(),at:stamp(),action,detail}); ev.history=ev.history.filter(x=>Date.now()-new Date(x.at).getTime()<=7*86400000).slice(0,1000); };
    const notify = (memberId,title,body,eventId='') => ev.notifications.unshift({id:crypto.randomUUID(),memberId,title,body,eventId,at:stamp(),read:false});
    const taskVisibleTo = (t,viewerId) => { if(!viewerId)return false; if(t.type==='team')return ev.teams.some(tm=>tm.id===t.teamId&&(tm.memberIds||[]).includes(viewerId)); return !Array.isArray(t.assigneeIds)||!t.assigneeIds.length||t.assigneeIds.includes(viewerId); };
    const taskRecipients = (e,t) => t.type==='team' ? (ev.teams.find(tm=>tm.id===t.teamId)?.memberIds||[]).filter(id=>(e.participants||[]).includes(id)) : (Array.isArray(t.assigneeIds)&&t.assigneeIds.length ? t.assigneeIds.filter(id=>(e.participants||[]).includes(id)) : (e.participants||[]));
    const eventView = (e,viewerAdmin=false,viewerId='') => { if(!viewerAdmin&&['completed','archived'].includes(e.status)){const memberTasks=(e.tasks||[]).filter(t=>taskVisibleTo(t,viewerId));const memberSubs=memberTasks.map(t=>(t.submissions||[]).find(x=>x.memberId===viewerId)).filter(Boolean);const evaluated=memberSubs.filter(x=>x.evaluation?.status==='evaluated');return {id:e.id,title:e.title,status:e.status,completedAt:e.completedAt||'',progressSummary:{totalTasks:memberTasks.length,submitted:memberSubs.length,evaluated:evaluated.length,points:evaluated.reduce((n,x)=>n+(Number(x.evaluation.score)||0),0)},tasks:[],participants:[],leaderboard:[],certificates:(e.certificates||[]).filter(x=>x.memberId===viewerId),feedback:[]};} const totals=new Map(); for(const t of (e.tasks||[])) for(const sub of (t.submissions||[])) if(sub.evaluation?.status==='evaluated'){const key=t.type==='team'?(ev.teams.find(tm=>tm.id===t.teamId)?.id||sub.memberId):sub.memberId;totals.set(key,(totals.get(key)||0)+(Number(sub.evaluation.score)||0));} const leaderboard=[...totals.entries()].map(([id,points])=>({id,name:ev.teams.find(tm=>tm.id===id)?.name||db.members.find(m=>m.id===id)?.name||'Member',points,kind:ev.teams.some(tm=>tm.id===id)?'team':'member'})).sort((a,b)=>b.points-a.points); return {...e,leaderboard,participants:(e.participants||[]).map(id=>({id,name:db.members.find(m=>m.id===id)?.name||'Former member'})),certificates:viewerAdmin?(e.certificates||[]):(e.certificates||[]).filter(c=>c.memberId===viewerId),feedback:viewerAdmin?(e.feedback||[]):[],tasks:(e.tasks||[]).filter(t=>viewerAdmin||((e.participants||[]).includes(viewerId)&&taskVisibleTo(t,viewerId))).map(t=>({...t,submissions:(t.submissions||[]).filter(x=>viewerAdmin||x.memberId===viewerId||(t.type==='team'&&taskVisibleTo(t,viewerId))).map(x=>({...x,memberName:db.members.find(m=>m.id===x.memberId)?.name||'Former member'})),comments:(t.comments||[]).filter(c=>viewerAdmin||c.memberId===viewerId||taskVisibleTo(t,viewerId))}))}; };
    const taskFor = id => { for (const e of ev.events) { const t=(e.tasks||[]).find(x=>x.id===id); if(t)return {event:e,task:t}; } return null; };
    const requireTaskAccess = (t,memberId) => taskVisibleTo(t,memberId);
    if (route==='/api/eventverse/state' && req.method==='GET') {
      if(!member&&!admin)return bad(res,'Login with your private member ID first',401);
      let scheduledChanged=false; for(const e of ev.events){if(e.status==='upcoming'&&e.startAt&&new Date(e.startAt).getTime()<=Date.now()){e.status='active';scheduledChanged=true;for(const id of (e.participants||[]))notify(id,'Event is live',e.title+' has started.',e.id);} if(e.status==='active'&&e.endAt&&new Date(e.endAt).getTime()<=Date.now()){e.status='completed';e.completedAt=stamp();scheduledChanged=true;} for(const t of (e.tasks||[])){if(t.status==='scheduled'&&t.publishAt&&new Date(t.publishAt).getTime()<=Date.now()){t.status='open';for(const id of taskRecipients(e,t))notify(id,'New task available',t.title,e.id);scheduledChanged=true;} if(t.status==='open'&&t.dueAt&&new Date(t.dueAt).getTime()<=Date.now()){t.status='closed';scheduledChanged=true;}}} if(scheduledChanged)await save();
      const mine=member?ev.events.filter(e=>(e.participants||[]).includes(member.id)).map(e=>eventView(e,false,member.id)):[];
      const publicEvents=ev.events.filter(e=>e.status!=='draft' || admin).map(e=>eventView(e,admin,member?.id||''));
      const myTeams=member?ev.teams.filter(t=>(t.memberIds||[]).includes(member.id)).map(t=>({...t,members:(t.memberIds||[]).map(id=>({id,name:db.members.find(m=>m.id===id)?.name||'Former member'}))})):[];
      ev.notifications=ev.notifications.filter(n=>n.title!=='Task evaluated');
      const notifications=member?ev.notifications.filter(n=>n.memberId===member.id).slice(0,60):[];
      const history=admin?ev.history.filter(x=>Date.now()-new Date(x.at).getTime()<=7*86400000):undefined;
      const allEvents=admin?ev.events.map(e=>eventView(e,true,'')):publicEvents;
      return send(res,200,{admin,member:member?{id:member.id,name:member.name,eventverseStats:{eventsJoined:Number(member.profile?.eventverseStats?.eventsJoined)||0,tasksSubmitted:Number(member.profile?.eventverseStats?.tasksSubmitted)||0,tasksEvaluated:Number(member.profile?.eventverseStats?.tasksEvaluated)||0}}:null,events:allEvents,myEvents:mine,teams:myTeams,allTeams:admin?ev.teams:undefined,templates:admin?ev.templates:undefined,notifications,history,members:admin?db.members.map(m=>({id:m.id,name:m.name})):undefined});
    }
    if(route==='/api/eventverse/admin'&&req.method==='POST'){
      if(!admin)return bad(res,'God Admin authentication required',403);
      const action=b.action;
      if(action==='create_event'||action==='edit_event'){
        if(!required(b.title,100)||!required(b.description||'Event details',2000))return bad(res,'Enter event title and description');
        let e=action==='edit_event'?ev.events.find(x=>x.id===b.id):null;if(action==='edit_event'&&!e)return bad(res,'Event not found',404);
        if(!e){e={id:crypto.randomUUID(),createdAt:stamp(),participants:[],tasks:[],leaderboard:[],feedback:[],statsTracked:true};ev.events.unshift(e);}
        Object.assign(e,{title:b.title.trim(),description:String(b.description||'').trim(),compulsoryJoin:b.compulsoryJoin==='true'||b.compulsoryJoin===true,format:['competition','team_battle','weekly_challenge','tournament','nomination','voting','mystery','special','custom'].includes(b.format)?b.format:'custom',startAt:b.startAt||'',endAt:b.endAt||'',registrationOpen:b.registrationOpen!=='false',maxParticipants:Math.max(0,Number(b.maxParticipants)||0),visibility:b.visibility==='invite'?'invite':'public',inviteIds:Array.isArray(b.inviteIds)?b.inviteIds.filter(id=>db.members.some(m=>m.id===id)):[],rules:String(b.rules||'').slice(0,5000),status:['draft','upcoming','active','completed','archived','paused'].includes(b.status)?b.status:'draft',coverImage:b.coverImage===undefined?(e.coverImage||''):(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(String(b.coverImage||''))&&String(b.coverImage).length<=180000?b.coverImage:''),updatedAt:stamp()});
        if(e.compulsoryJoin&&e.registrationOpen&&['upcoming','active'].includes(e.status)){e.participants||=[];const eligible=db.members.filter(m=>e.visibility!=='invite'||(e.inviteIds||[]).includes(m.id));for(const m of eligible){if(!e.participants.includes(m.id)){e.participants.push(m.id);m.profile||={};m.profile.eventverseStats||={eventsJoined:0,tasksSubmitted:0,tasksEvaluated:0};m.profile.eventverseStats.eventsJoined=(Number(m.profile.eventverseStats.eventsJoined)||0)+1;notify(m.id,'Automatically registered', 'You have been automatically joined to '+e.title+'.',e.id);}}}audit(action==='create_event'?'Event created':'Event updated',e.title);await save();return send(res,200,{ok:true,id:e.id});
      }
      if(action==='event_status') {const e=ev.events.find(x=>x.id===b.id);if(!e)return bad(res,'Event not found',404);if(!['draft','upcoming','active','paused','completed','archived'].includes(b.status))return bad(res,'Invalid status');e.status=b.status;e.updatedAt=stamp();if(b.status==='completed'||b.status==='archived')e.completedAt=stamp();audit('Event status changed',e.title+' → '+b.status);await save();return send(res,200,{ok:true});}
      if(action==='delete_event'){const e=ev.events.find(x=>x.id===b.id);if(!e)return bad(res,'Event not found',404);if(!['completed','archived'].includes(e.status))return bad(res,'Only completed events can be permanently deleted',409);if(!e.statsTracked){const add=(id,key,n=1)=>{const m=db.members.find(x=>x.id===id);if(!m)return;m.profile||={};m.profile.eventverseStats||={eventsJoined:0,tasksSubmitted:0,tasksEvaluated:0};m.profile.eventverseStats[key]=(Number(m.profile.eventverseStats[key])||0)+n;};for(const id of e.participants||[])add(id,'eventsJoined');for(const t of e.tasks||[])for(const sub of t.submissions||[]){const recipients=t.type==='team'?(ev.teams.find(tm=>tm.id===t.teamId)?.memberIds||[sub.memberId]):[sub.memberId];for(const id of recipients){add(id,'tasksSubmitted');if(sub.evaluation?.status==='evaluated')add(id,'tasksEvaluated');}}}ev.events=ev.events.filter(x=>x.id!==b.id);audit('Completed event deleted; member counters retained',e.title);await save();return send(res,200,{ok:true});}
      if(action==='create_task'||action==='edit_task'){
        if(b.status==='scheduled'&&!b.publishAt)return bad(res,'Set a publish time for a scheduled task');
        const e=ev.events.find(x=>x.id===b.eventId);if(!e)return bad(res,'Event not found',404);e.tasks||=[];
        if(!required(b.title,120)||!required(b.description,4000))return bad(res,'Enter task title and instructions');if(b.type==='team'&&!ev.teams.some(tm=>tm.id===b.teamId))return bad(res,'Choose a valid team for this team task');
        let t=action==='edit_task'?e.tasks.find(x=>x.id===b.id):null;if(action==='edit_task'&&!t)return bad(res,'Task not found',404);
        if(!t){t={id:crypto.randomUUID(),submissions:[],comments:[],evaluations:[],history:[]};e.tasks.unshift(t);}
        if(t.title)t.history.unshift({at:stamp(),title:t.title,description:t.description});t.history=(t.history||[]).filter(x=>Date.now()-new Date(x.at).getTime()<=7*86400000);
        Object.assign(t,{title:b.title.trim(),description:b.description.trim(),answerMode:b.type==='team'&&b.answerMode==='team'?'team':'solo',image:b.image===undefined?(t.image||''):(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(String(b.image||''))&&String(b.image).length<=180000?b.image:''),type:b.type==='team'?'team':'personal',teamId:b.teamId||'',assigneeIds:Array.isArray(b.assigneeIds)?b.assigneeIds.filter(id=>db.members.some(m=>m.id===id)):[],maxPoints:Math.max(0,Number(b.maxPoints)||0),priority:['normal','important','urgent'].includes(b.priority)?b.priority:'normal',dueAt:b.dueAt||'',publishAt:b.publishAt||'',status:['draft','scheduled','open','closed'].includes(b.status)?b.status:'open',rubric:Array.isArray(b.rubric)?b.rubric.slice(0,8).map(x=>({name:String(x.name||'Criterion').slice(0,60),points:Math.max(0,Number(x.points)||0)})):[],updatedAt:stamp()});
        if(t.status==='open')for(const id of taskRecipients(e,t))notify(id,'New task available',t.title,e.id);
        audit('Task '+(action==='create_task'?'created':'updated'),e.title+' / '+t.title);await save();return send(res,200,{ok:true,id:t.id});
      }
      if(action==='delete_task'){const found=taskFor(b.id);if(!found)return bad(res,'Task not found',404);if(b.godAdminApproval!=='APPROVE DELETE')return bad(res,'God Admin approval is required. Confirm the exact approval phrase to delete this task.',403);found.event.tasks=found.event.tasks.filter(x=>x.id!==b.id);audit('God Admin approved task deletion',found.task.title);await save();return send(res,200,{ok:true});}
      if(action==='evaluate'){
        const found=taskFor(b.taskId);if(!found)return bad(res,'Task not found',404);const sub=found.task.submissions.find(x=>x.id===b.submissionId);if(!sub)return bad(res,'Submission not found',404);
        const score=Math.max(0,Math.min(found.task.maxPoints,Number(b.score)||0));const before=sub.evaluation?{...sub.evaluation}:null;
        found.task.evaluations||=[];found.task.evaluations.unshift({at:stamp(),submissionId:sub.id,memberId:sub.memberId,previous:before,score,remarks:String(b.remarks||'').slice(0,1000),status:b.status==='revision'?'revision':'evaluated'});
        sub.evaluation={score,remarks:String(b.remarks||'').slice(0,1000),status:b.status==='revision'?'revision':'evaluated',at:stamp()};if(sub.evaluation.status==='evaluated'&&before?.status!=='evaluated'){const m=db.members.find(x=>x.id===sub.memberId);if(m){m.profile||={};m.profile.eventverseStats||={eventsJoined:0,tasksSubmitted:0,tasksEvaluated:0};m.profile.eventverseStats.tasksEvaluated=(Number(m.profile.eventverseStats.tasksEvaluated)||0)+1;}}
        audit('Submission evaluated',found.task.title+' · '+score+' points');await save();return send(res,200,{ok:true});
      }
      if(action==='delete_team'){const team=ev.teams.find(x=>x.id===b.id);if(!team)return bad(res,'Team not found',404);const used=ev.events.some(e=>(e.tasks||[]).some(t=>t.type==='team'&&t.teamId===team.id));if(used)return bad(res,'This team is linked to Eventverse tasks. Reassign or delete those tasks before deleting the team; existing submissions will be preserved.',409);ev.teams=ev.teams.filter(x=>x.id!==team.id);audit('Team deleted',team.name);await save();return send(res,200,{ok:true});}
      if(action==='create_team'){
        if(!required(b.name,60)||!Array.isArray(b.memberIds)||!b.memberIds.length)return bad(res,'Enter team name and members');
        const ids=[...new Set(b.memberIds.filter(id=>db.members.some(m=>m.id===id)))];if(!ids.length)return bad(res,'Select valid members');
        const team={id:crypto.randomUUID(),name:b.name.trim(),memberIds:ids,leaderId:ids.includes(b.leaderId)?b.leaderId:ids[0],createdAt:stamp()};ev.teams.push(team);audit('Team created',team.name);await save();return send(res,200,{ok:true,id:team.id});
      }
      if(action==='template_apply'){const template=ev.templates.find(x=>x.id===b.templateId);if(!template)return bad(res,'Template not found',404);if(!required(b.title||template.name,100))return bad(res,'Enter event title');const e={id:crypto.randomUUID(),title:String(b.title||template.name).trim(),description:String(b.description||'Created from saved event template').slice(0,2000),format:template.format||'custom',rules:template.rules||'',status:'upcoming',startAt:b.startAt||'',endAt:b.endAt||'',registrationOpen:true,maxParticipants:0,visibility:'public',inviteIds:[],participants:[],leaderboard:[],feedback:[],certificates:[],tasks:(template.tasks||[]).map(t=>({...t,id:crypto.randomUUID(),submissions:[],comments:[],evaluations:[],history:[],status:'open',dueAt:'',publishAt:''})),createdAt:stamp(),updatedAt:stamp()};ev.events.unshift(e);audit('Event created from template',e.title);await save();return send(res,200,{ok:true,id:e.id});}
      if(action==='template_save'){
        const e=ev.events.find(x=>x.id===b.eventId);if(!e)return bad(res,'Event not found',404);ev.templates.unshift({id:crypto.randomUUID(),name:String(b.name||e.title).slice(0,100),format:e.format,rules:e.rules,tasks:(e.tasks||[]).map(t=>({title:t.title,description:t.description,type:t.type,maxPoints:t.maxPoints,priority:t.priority,rubric:t.rubric})),createdAt:stamp()});await save();return send(res,200,{ok:true});
      }
      if(action==='publish_notice'){
        if(!required(b.title,120)||!required(b.body,1500))return bad(res,'Enter announcement title and message');const ids=Array.isArray(b.memberIds)?b.memberIds:db.members.map(m=>m.id);ids.forEach(id=>notify(id,b.title.trim(),b.body.trim(),b.eventId||''));audit('Eventverse announcement',b.title);await save();return send(res,200,{ok:true});
      }
      if(action==='comment'){const found=taskFor(b.taskId);if(!found)return bad(res,'Task not found',404);if(!required(b.body,1000))return bad(res,'Write a message');found.task.comments||=[];found.task.comments.push({id:crypto.randomUUID(),memberId:'admin',name:'FFGC',body:b.body.trim(),at:stamp()});for(const id of taskRecipients(found.event,found.task))notify(id,'Task discussion update',found.task.title+' has a new FFGC reply.',found.event.id);await save();return send(res,200,{ok:true});}
      if(action==='publish_certificate'){
        const e=ev.events.find(x=>x.id===b.eventId);if(!e)return bad(res,'Event not found',404);const id=b.memberId;if(!db.members.some(m=>m.id===id))return bad(res,'Member not found');e.certificates||=[];if(!e.certificates.some(c=>c.memberId===id))e.certificates.push({memberId:id,code:'FFGC-'+crypto.randomBytes(4).toString('hex').toUpperCase(),at:stamp()});notify(id,'Certificate available','Your certificate for '+e.title+' is ready.',e.id);await save();return send(res,200,{ok:true});
      }
      return bad(res,'Unknown Eventverse admin action');
    }
    if(route==='/api/eventverse/member'&&req.method==='POST'){
      if(!member)return bad(res,'Login with your private member ID first',401);
      if(b.action==='register'){
        const e=ev.events.find(x=>x.id===b.eventId);if(!e)return bad(res,'Event not found',404);if(!e.registrationOpen||!['upcoming','active'].includes(e.status))return bad(res,'Registration is closed');if(e.visibility==='invite'&&!(e.inviteIds||[]).includes(member.id))return bad(res,'This event is invitation-only');e.participants||=[];if(!e.participants.includes(member.id)){if(e.maxParticipants&&e.participants.length>=e.maxParticipants)return bad(res,'Event is full');e.participants.push(member.id);member.profile||={};member.profile.eventverseStats||={eventsJoined:0,tasksSubmitted:0,tasksEvaluated:0};member.profile.eventverseStats.eventsJoined=(Number(member.profile.eventverseStats.eventsJoined)||0)+1;notify(member.id,'Registration confirmed','You joined '+e.title+'.',e.id);audit('Member registered',member.name+' → '+e.title);}await save();return send(res,200,{ok:true});
      }
      if(b.action==='submit'){
        const found=taskFor(b.taskId);if(!found)return bad(res,'Task not found',404);const {event:e,task:t}=found;if(!(e.participants||[]).includes(member.id))return bad(res,'Join this event before submitting',403);if(['completed','archived'].includes(e.status))return bad(res,'This event is closed');if(t.dueAt&&new Date(t.dueAt).getTime()<=Date.now())return bad(res,'Submission deadline has passed');if(t.status!=='open')return bad(res,'Task is not accepting submissions');if(t.type==='personal'&&t.assigneeIds?.length&&!t.assigneeIds.includes(member.id))return bad(res,'This task is assigned to another member',403);const taskTeam=t.type==='team'?ev.teams.find(tm=>tm.id===t.teamId):null;if(t.type==='team'&&t.answerMode==='team'&&taskTeam?.leaderId!==member.id)return bad(res,'Only the team leader can submit the combined team answer',403);if(!requireTaskAccess(t,member.id))return bad(res,'This task is assigned to another team or member',403);
        const textBody=String(b.text||'').slice(0,5000),imageData=String(b.image||'');if(!textBody&&!imageData)return bad(res,'Add an answer or image');if(imageData&&(!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(imageData)||imageData.length>180000))return bad(res,'Image must be JPG, PNG or WebP and under 130 KB after compression');
        const submissionKey=t.type==='team'&&t.answerMode==='team'?'team:'+taskTeam.id:'member:'+member.id;const old=t.submissions.find(x=>(x.submissionKey||('member:'+x.memberId))===submissionKey);if(old)return bad(res,'This answer has already been submitted and is permanently locked',409);
        const sub={id:crypto.randomUUID(),memberId:member.id,teamId:t.type==='team'?taskTeam?.id:'',submissionKey,text:textBody,image:imageData,submittedAt:stamp(),revision:1,evaluation:null};t.submissions.unshift(sub);member.profile||={};member.profile.eventverseStats||={eventsJoined:0,tasksSubmitted:0,tasksEvaluated:0};member.profile.eventverseStats.tasksSubmitted=(Number(member.profile.eventverseStats.tasksSubmitted)||0)+1;notify(member.id,'Submission received',t.title+' has been submitted.',e.id);audit('Task submitted',member.name+' → '+t.title);await save();return send(res,200,{ok:true});
      }
      if(b.action==='comment'){
        const found=taskFor(b.taskId);if(!found)return bad(res,'Task not found',404);if(!(found.event.participants||[]).includes(member.id))return bad(res,'Join this event to use its discussion',403);if(!requireTaskAccess(found.task,member.id))return bad(res,'This task is assigned to another team or member',403);if(!required(b.body,1000))return bad(res,'Write a message');found.task.comments||=[];found.task.comments.push({id:crypto.randomUUID(),memberId:member.id,name:member.name,body:b.body.trim(),at:stamp()});await save();return send(res,200,{ok:true});
      }
      if(b.action==='feedback'){
        const e=ev.events.find(x=>x.id===b.eventId);if(!e||(e.participants||[]).indexOf(member.id)<0)return bad(res,'Event not found or not joined',404);e.feedback||=[];e.feedback.push({memberId:member.id,rating:Math.max(1,Math.min(5,Number(b.rating)||5)),body:String(b.body||'').slice(0,1000),at:stamp()});await save();return send(res,200,{ok:true});
      }
      if(b.action==='read_notification'){const n=ev.notifications.find(x=>x.id===b.id&&x.memberId===member.id);if(n)n.read=true;await save();return send(res,200,{ok:true});}
      return bad(res,'Unknown Eventverse member action');
    }
    return bad(res,'Unknown Eventverse endpoint',404);
  }

  // DAILY CHECK-IN — only an authenticated private-ID member can check in.
  if (route === '/api/checkin/member' && req.method === 'GET') {
    const m = memberSession(req);
    if (!m) return bad(res, 'Login with your private member ID first', 401);
    const data = ensureDailyCheckIns();
    const today = indiaDateString();
    const checkedIn = data.records.some(r => r.memberId === m.id && r.date === today);
    await save();
    return send(res, 200, { date: today, checkedIn, notice: 'If you miss a daily check-in, the admin may manually deduct 50 points from the following day.' });
  }
  if (route === '/api/checkin/member' && req.method === 'POST') {
    const m = memberSession(req);
    if (!m) return bad(res, 'Login with your private member ID first', 401);
    const data = ensureDailyCheckIns();
    const today = indiaDateString();
    if (data.records.some(r => r.memberId === m.id && r.date === today)) return bad(res, 'You have already checked in today', 409);
    data.records.push({ memberId: m.id, date: today, at: new Date().toISOString() });
    log('Daily check-in', m.name + ' · ' + today);
    await save();
    return send(res, 200, { ok: true, date: today, checkedIn: true });
  }
  if (route === '/api/checkin/admin' && req.method === 'GET') {
    if (!admin) return bad(res, 'Admin authentication required', 401);
    const data = ensureDailyCheckIns();
    const today = indiaDateString();
    const todayMembers = db.members.map(member => ({ memberId: member.id, memberName: member.name, checkedIn: data.records.some(r => r.memberId === member.id && r.date === today) }));
    await save();
    return send(res, 200, { pending: dailyCheckInPending(), deductions: data.deductions.slice(-100).reverse(), startDate: data.startDate, todayMembers });
  }
  if (route === '/api/checkin/admin/auto' && req.method === 'POST') {
    if (!admin) return bad(res, 'Admin authentication required', 401);
    const ids = [...new Set((Array.isArray(b.memberIds) ? b.memberIds : []).filter(id => typeof id === 'string'))];
    if (!ids.length || ids.length > 500) return bad(res, 'Select between 1 and 500 members.');
    const members = ids.map(id => db.members.find(m => m.id === id));
    if (members.some(member => !member)) return bad(res, 'One or more selected members could not be found.');
    const data = ensureDailyCheckIns();
    const today = indiaDateString();
    let checkedIn = 0, alreadyCheckedIn = 0;
    for (const member of members) {
      if (data.records.some(r => r.memberId === member.id && r.date === today)) { alreadyCheckedIn++; continue; }
      data.records.push({ memberId: member.id, date: today, at: new Date().toISOString(), markedBy: ADMIN_USER, markedByName: 'God Admin' });
      checkedIn++;
    }
    log('Admin bulk daily check-in', checkedIn + ' members checked in for ' + today + ' (selected ' + ids.length + ')');
    await save();
    return send(res, 200, { ok: true, checkedIn, alreadyCheckedIn, date: today });
  }
  if (route === '/api/checkin/admin/clear' && req.method === 'POST') {
    if (!admin) return bad(res, 'Admin authentication required', 401);
    const data = ensureDailyCheckIns();
    const pending = dailyCheckInPending();
    const dismissedAt = new Date().toISOString();
    for (const item of pending) {
      if (!data.dismissed.some(r => r.memberId === item.memberId && r.date === item.date)) {
        data.dismissed.push({ memberId: item.memberId, memberName: item.memberName, date: item.date, at: dismissedAt, by: ADMIN_USER });
      }
    }
    log('Daily check-in list cleared', pending.length + ' pending entries dismissed; no points deducted');
    await save();
    return send(res, 200, { ok: true, cleared: pending.length, pointsChanged: false });
  }
  if (route === '/api/checkin/admin' && req.method === 'POST') {
    if (!admin) return bad(res, 'Admin authentication required', 401);
    const data = ensureDailyCheckIns();
    const member = db.members.find(m => m.id === b.memberId);
    if (!member || !/^\d{4}-\d{2}-\d{2}$/.test(String(b.date || ''))) return bad(res, 'Invalid member or missed date');
    const pending = dailyCheckInPending().some(x => x.memberId === b.memberId && x.date === b.date);
    if (!pending) return bad(res, 'This missed check-in is already completed or is not pending', 409);
    member.points = Number(member.points || 0) - 50;
    member.profile ||= {};
    member.profile.pointsHistory ||= [];
    member.profile.pointsHistory.push({delta:-50,reason:'Daily check-in penalty · missed '+b.date,at:new Date().toISOString(),balance:member.points});
    const record = { memberId: member.id, memberName: member.name, date: b.date, points: 50, at: new Date().toISOString(), by: ADMIN_USER };
    data.deductions.push(record);
    log('Daily check-in penalty', member.name + ' · -50 points · missed ' + b.date);
    await save();
    return send(res, 200, { ok: true, deduction: record, points: member.points });
  }

  if (route === '/api/member/profile/request' && req.method === 'POST') {
    const m=memberSession(req);
    if (!m) return bad(res,'Member login required',401);
    m.profile ||= {};
    const kind=String(b.kind||'');
    if (!['photo','banner','bio'].includes(kind)) return bad(res,'Invalid profile request type');
    const current=m.profile[kind+'Request'];
    if (kind==='bio') {
      const value=String(b.value??'').trim();
      if (value.length>250) return bad(res,'Bio must be 250 characters or fewer.');
      if (value===(m.profile.bio||'')) return bad(res,'This is already your approved bio. Make a change before submitting.');
      m.profile.bioRequest={id:crypto.randomUUID(),text:value,status:'pending',submittedAt:new Date().toISOString(),reason:''};
    } else {
      const value=b.value;
      if (!photoValid(value) || !value) return bad(res,'Choose a valid JPG, PNG or WEBP image.');
      m.profile[kind+'Request']={id:crypto.randomUUID(),value,status:'pending',submittedAt:new Date().toISOString(),reason:''};
    }
    log('Member profile '+kind+' approval requested',m.name);
    await save();
    return send(res,200,{ok:true,status:'pending',kind});
  }
  if (route === '/api/member/profile/bio-request' && req.method === 'POST') {
    const m=memberSession(req);
    if (!m) return bad(res,'Member login required',401);
    m.profile ||= {};
    const bio=String(b.bio??'').trim();
    if (bio.length>250) return bad(res,'Bio must be 250 characters or fewer.');
    if (bio===(m.profile.bio||'')) return bad(res,'This is already your approved bio. Make a change before submitting.');
    m.profile.bioRequest={id:crypto.randomUUID(),text:bio,status:'pending',submittedAt:new Date().toISOString(),reason:''};
    log('Member bio approval requested',m.name);
    await save();
    return send(res,200,{ok:true,status:'pending'});
  }
  if (route === '/api/member/profile' && req.method === 'POST') {
    const m=memberSession(req);
    if (!m) return bad(res,'Member login required',401);
    m.profile ||= {};
    if (b.theme!==undefined && !['royal','obsidian','violet','emerald'].includes(b.theme)) return bad(res,'Invalid profile theme.');
    if (b.theme!==undefined) m.profile.theme=b.theme;
    await save();
    return send(res,200,{ok:true});
  }
  if (route === '/api/profile/public' && req.method === 'GET') {
    const viewer=memberSession(req);
    if (!admin && !viewer) return bad(res,'Member login required to view profiles',401);
    const m=db.members.find(x=>x.id===url.searchParams.get('id'));
    if (!m) return bad(res,'Member not found',404);
    if (m.profile?.visibility==='private' && !admin && viewer.id!==m.id) return bad(res,'This member profile is private',403);
    return send(res,200,{profile:safeProfile(m,false)});
  }

  // VIP Lounge headlines — persistent, God Admin managed, member-visible.
  if (route === '/api/vip/headlines') {
    db.vipHeadlines ||= [];
    if (req.method === 'GET') {
      const viewer = memberSession(req);
      if (!admin && !viewer) return bad(res, 'Member login required', 401);
      const headlines = db.vipHeadlines.filter(x => admin || x.active !== false);
      return send(res, 200, { headlines });
    }
    if (req.method === 'POST') {
      if (!admin) return bad(res, 'God Admin authentication required', 403);
      const action = String(b.action || '');
      if (action === 'create') {
        if (!required(b.text, 180)) return bad(res, 'Enter a headline (maximum 180 characters)');
        const audience = b.audience === 'everyone' ? 'everyone' : 'vip';
        const item = { id: crypto.randomUUID(), text: b.text.trim(), audience, active: true, createdAt: new Date().toISOString() };
        db.vipHeadlines.push(item);
        log('VIP Lounge headline published', item.text);
        await save();
        return send(res, 200, { ok: true, headline: item });
      }
      const item = db.vipHeadlines.find(x => x.id === b.id);
      if (!item) return bad(res, 'VIP headline not found', 404);
      if (action === 'edit') {
        if (!required(b.text, 180)) return bad(res, 'Enter a headline (maximum 180 characters)');
        item.text = b.text.trim();
        if (b.audience !== undefined) {
          if (!['vip', 'everyone'].includes(b.audience)) return bad(res, 'Invalid headline audience');
          item.audience = b.audience;
        } else item.audience ||= 'vip';
        item.updatedAt = new Date().toISOString();
        log('VIP Lounge headline edited', item.text);
      } else if (action === 'toggle') {
        item.active = item.active === false;
        log('VIP Lounge headline ' + (item.active ? 'enabled' : 'disabled'), item.text);
      } else if (action === 'delete') {
        db.vipHeadlines = db.vipHeadlines.filter(x => x.id !== item.id);
        log('VIP Lounge headline deleted', item.text);
      } else return bad(res, 'Unknown VIP headline action');
      await save();
      return send(res, 200, { ok: true });
    }
    return bad(res, 'Method not allowed', 405);
  }

  // VIP Lounge is member-only; private profiles stay private even when VIP-enabled.
  if (route === '/api/vip/lounge' && req.method === 'GET') {
    const viewer=memberSession(req);
    if (!admin && !viewer) return bad(res,'Member login required to view the VIP Lounge',401);
    const profiles=db.members
      .filter(m=>m.profile?.vipEligible===true && m.profile?.visibility!=='private')
      .map(m=>({id:m.id,name:m.name,photo:m.profile?.photo||'',bio:m.profile?.bio||'',vipSince:m.profile?.vipSince||'',featured:m.profile?.vipFeatured===true}))
      .sort((a,b)=>Number(b.featured)-Number(a.featured)||a.name.localeCompare(b.name));
    db.vipHeadlines ||= [];
    const headlines = db.vipHeadlines.filter(x => x.active !== false).map(x => ({id:x.id,text:x.text,audience:x.audience || 'vip'}));
    return send(res,200,{profiles,headlines});
  }

  // PRIVATE SUPPORT: server-enforced per-message 24-hour retention.
  if (route.startsWith('/api/support/')) {
    const member = memberSession(req);
    if (!admin && !member) return bad(res,'Login required',401);
    const now=Date.now(), ttl=86400000;
    db.supportMessages ||= [];
    const active=()=>db.supportMessages.filter(x=>now-new Date(x.at).getTime()<ttl);
    if (route==='/api/support/messages' && req.method==='GET') {
      const memberId=admin?url.searchParams.get('memberId'):member.id;
      if (!memberId || (admin&&!db.members.some(x=>x.id===memberId))) return bad(res,'Select member');
      return send(res,200,{messages:active().filter(x=>x.memberId===memberId).map(x=>({id:x.id,from:x.from,text:x.text,at:x.at}))});
    }
    if (route==='/api/support/inbox' && req.method==='GET') {
      if (!admin) return bad(res,'Admin only',403);
      return send(res,200,{inbox:db.members.map(m=>({id:m.id,name:m.name,messages:active().filter(x=>x.memberId===m.id).length,last:active().filter(x=>x.memberId===m.id).at(-1)?.at||null})).filter(x=>x.messages).sort((a,b)=>new Date(b.last)-new Date(a.last))});
    }
    if (route==='/api/support/send' && req.method==='POST') {
      if (typeof b.text!=='string'||!b.text.trim()||b.text.length>1500) return bad(res,'Message must be 1–1500 characters');
      const memberId=admin?b.memberId:member.id;
      if (!db.members.some(x=>x.id===memberId)) return bad(res,'Invalid member');
      const old=active(); const first=!admin&&!old.some(x=>x.memberId===memberId&&x.from==='member');
      db.supportMessages=old;
      db.supportMessages.push({id:crypto.randomUUID(),memberId,from:admin?'support':'member',text:b.text.trim(),at:new Date(now).toISOString()});
      if (first) db.supportMessages.push({id:crypto.randomUUID(),memberId,from:'support',text:'🛡️ Welcome to FFGC2K26 SUPPORT! Your message has been received. Our support team will reply when available. Each message expires 24 hours after being sent.',at:new Date(now).toISOString(),automated:true});
      await save();
      return send(res,200,{ok:true});
    }
    return bad(res,'Unknown support request',404);
  }

  // CHECK WHETHER THE AUTHENTICATED MEMBER HAS ALREADY VOTED
  if (route === '/api/poll-status' && req.method === 'POST') {
    const p = db.polls.find(x => x.id === b.pollId);
    if (!p) return bad(res, 'Poll not found', 404);
    if (!required(b.code, 100)) return bad(res, 'Enter your voting code');
    const m = db.members.find(x =>
      x.codeHash &&
      secureEq(x.codeHash, hash(b.code.trim().toUpperCase()))
    );
    if (!m) return bad(res, 'Invalid voting code', 403);
    return send(res, 200, { memberId: m.id, alreadyVoted: p.votes.some(v => v.memberId === m.id) });
  }

  // VOTING
  if (route === '/api/vote' && req.method === 'POST') {
    if (db.settings.siteMode !== 'public') {
      return bad(res, 'Voting is unavailable');
    }

    const p = db.polls.find(x => x.id === b.pollId);

    if (!p || p.status !== 'active') {
      return bad(res, 'Poll is not active');
    }

    if (!required(b.code, 100)) {
      return bad(res, 'Enter your voting code');
    }

    const m = db.members.find(x =>
      x.codeHash &&
      secureEq(
        x.codeHash,
        hash(b.code.trim().toUpperCase())
      )
    );

    if (!m) {
      return bad(res, 'Invalid voting code', 403);
    }

    if (p.votes.some(v => v.memberId === m.id)) {
      return bad(res, 'You have already voted in this poll');
    }

    if (p.type === 'nomination' && m.excluded) {
      return bad(res, 'You are not eligible to vote');
    }

    if (
      !Array.isArray(b.choices) ||
      b.choices.length !== p.selectCount ||
      new Set(b.choices).size !== b.choices.length ||
      !b.choices.every(x => p.choices.includes(x))
    ) {
      return bad(res, 'Select valid choices');
    }

    if (
      p.type === 'nomination' &&
      b.choices.includes(m.id)
    ) {
      return bad(res, 'You cannot nominate yourself');
    }

    p.votes.push({
      memberId: m.id,
      choices: b.choices,
      at: new Date().toISOString()
    });

    await save();

    return send(res, 200, { ok: true, memberId: m.id });
  }

  // PROTECTED ADMIN ROUTES. FVIP routes have their own member-session / God Admin checks below.
  if (!admin && !route.startsWith('/api/fvip/')) {
    return bad(res, 'Admin authentication required', 401);
  }

  // ADMIN DASHBOARD
  if (route === '/api/admin' && req.method === 'GET') {
    return send(res, 200, {
      ...db,
      settings: {...db.settings, testerMemberIds: undefined},
      testers: (db.settings.testerMemberIds||[]).map(id=>db.members.find(m=>m.id===id)).filter(Boolean).map(m=>({id:m.id,name:m.name})),
      leaderboard: ranked(),
      members: db.members.map(m => ({
        ...m,
        codeHash: undefined,
        hasCode: !!m.codeHash
      }))
    });
  }

  // ADMIN PROFILE RECORDS AND VISIBILITY
  if (route === '/api/profile/admin' && req.method === 'POST') {
    const m=db.members.find(x=>x.id===b.memberId);
    if (!m) return bad(res,'Member not found');
    m.profile ||= {};
    if (b.action==='settings') {
      if (!['members','private'].includes(b.visibility) || typeof b.title!=='string' || b.title.length>100 || typeof (b.adminRemarks||'')!=='string' || String(b.adminRemarks||'').length>1000) return bad(res,'Invalid profile settings');
      m.profile.visibility=b.visibility; m.profile.title=b.title.trim(); m.profile.position=String(b.position||'').trim().slice(0,60); m.profile.adminRemarks=String(b.adminRemarks||'').trim();
    } else if (b.action==='clear-photo') {
      m.profile.photo='';
    } else if (b.action==='clear-banner') {
      m.profile.banner='';
    } else if (b.action==='task-stats') {
      const played=Number(b.played), won=Number(b.won), winRate=Number(b.winRate);
      if (!Number.isSafeInteger(played) || !Number.isSafeInteger(won) || played<0 || won<0 || played>1000000 || won>played || !Number.isFinite(winRate) || winRate<0 || winRate>100) return bad(res,'Invalid task statistics. Wins cannot exceed tasks played and win rate must be 0–100.');
      m.profile.taskStats={played,won,winRate:Math.round(winRate*10)/10};
    } else if (b.action==='joining-date') {
      const value=String(b.joiningDate||'');
      if (value && (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(value+'T00:00:00Z')) || new Date(value+'T00:00:00Z').toISOString().slice(0,10)!==value)) return bad(res,'Enter a valid joining date');
      m.profile.joiningDate=value;
    } else if (['approve-bio','reject-bio','approve-photo','reject-photo','approve-banner','reject-banner'].includes(b.action)) {
      const kind=b.action.split('-')[1],request=m.profile[kind+'Request'];
      if (!request || request.status!=='pending') return bad(res,'No pending '+kind+' request for this member',409);
      const approve=b.action.startsWith('approve-');
      if (approve) { m.profile[kind]=kind==='bio'?String(request.text||'').slice(0,250):request.value; request.status='approved'; request.approvedAt=new Date().toISOString(); request.reason=''; }
      else { request.status='rejected'; request.rejectedAt=new Date().toISOString(); request.reason=String(b.reason||'').trim().slice(0,250); }
      db.eventverse ||= {events:[],teams:[],templates:[],notifications:[],history:[]}; db.eventverse.notifications ||= [];
      const label=kind==='photo'?'profile picture':kind;
      db.eventverse.notifications.unshift({id:crypto.randomUUID(),memberId:m.id,title:label+' request '+(approve?'approved':'rejected'),body:approve?'Your new '+label+' is now visible on your profile.':(request.reason||'Please submit a revised request.'),at:new Date().toISOString(),read:false});
    } else if (b.action==='add-record') {
      if (!['achievements','records'].includes(b.kind) || !required(b.title,120) || typeof b.description!=='string' || b.description.length>500) return bad(res,'Invalid record');
      const date=String(b.atDate||'');
      if (date && (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date+'T12:00:00.000Z')) || new Date(date+'T12:00:00.000Z').toISOString().slice(0,10)!==date)) return bad(res,'Enter a valid achievement date');
      const at=date?new Date(date+'T12:00:00.000Z').toISOString():new Date().toISOString();
      m.profile[b.kind] ||= [];
      m.profile[b.kind].unshift({id:crypto.randomUUID(),title:b.title.trim(),description:b.description.trim(),public:!!b.public,at});
    } else if (b.action==='delete-record') {
      if (!['achievements','records'].includes(b.kind)) return bad(res,'Invalid record type');
      m.profile[b.kind]=(m.profile[b.kind]||[]).filter(x=>x.id!==b.recordId);
    } else if (b.action==='rank-achievements') {
      const keys=['juniorAdmin','seniorAdmin','executiveAdmin','chiefAdmin','supremeAdmin','godAdmin'];
      const allowed=new Set(['locked','ongoing','success','failed']);
      if (!b.rankAchievements || typeof b.rankAchievements!=='object' || Array.isArray(b.rankAchievements) || keys.some(k=>!allowed.has(b.rankAchievements[k]))) return bad(res,'Invalid admin rank achievement status');
      if (b.currentAdminRank!=='' && !keys.includes(b.currentAdminRank)) return bad(res,'Invalid current admin rank');
      m.profile.rankAchievements=Object.fromEntries(keys.map(k=>[k,b.rankAchievements[k]]));
      m.profile.currentAdminRank=b.currentAdminRank||'';
    } else if (b.action==='vip-settings') {
      if (typeof b.vipEligible!=='boolean' || typeof b.featured!=='boolean') return bad(res,'Invalid VIP settings');
      if (b.featured && !b.vipEligible) return bad(res,'Only an eligible VIP can be featured');
      const wasVip=m.profile.vipEligible===true;
      if (b.vipEligible) {
        m.profile.vipEligible=true;
        if (!wasVip || !m.profile.vipSince) m.profile.vipSince=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata'}).format(new Date());
        m.profile.vipFeatured=b.featured;
      } else {
        m.profile.vipEligible=false;
        m.profile.vipFeatured=false;
        m.profile.vipSince='';
      }
    } else return bad(res,'Invalid action');
    log('Profile admin edit',m.name); await save(); return send(res,200,{ok:true});
  }
  // ADMIN TEAMS
  if (route === '/api/team/admin' && req.method === 'POST') {
    if (b.action==='create') {
      if (!required(b.name,70) || db.teams.some(t=>t.name.toLowerCase()===b.name.trim().toLowerCase())) return bad(res,'Invalid or duplicate team name');
      db.teams.push({id:crypto.randomUUID(),name:b.name.trim(),members:[],captainId:'',competitionPoints:0});
    } else {
      const t=db.teams.find(x=>x.id===b.teamId);
      if (!t) return bad(res,'Team not found');
      if (b.action==='assign') {
        if (!db.members.some(m=>m.id===b.memberId)) return bad(res,'Member not found');
        for (const other of db.teams) {other.members=(other.members||[]).filter(x=>x!==b.memberId);if(other.captainId===b.memberId)other.captainId='';}
        t.members.push(b.memberId);
      } else if (b.action==='remove') {
        t.members=t.members.filter(x=>x!==b.memberId); if(t.captainId===b.memberId)t.captainId='';
      } else if (b.action==='captain') {
        if (b.memberId && !t.members.includes(b.memberId)) return bad(res,'Captain must belong to team');
        t.captainId=b.memberId||'';
      } else if (b.action==='points') {
        if (!Number.isSafeInteger(b.points) || Math.abs(b.points)>10000000) return bad(res,'Invalid team points');
        t.competitionPoints=b.points;
      } else if (b.action==='delete') {
        db.teams=db.teams.filter(x=>x.id!==t.id);
      } else return bad(res,'Invalid team action');
    }
    log('Team management',b.action);await save();return send(res,200,{ok:true});
  }
  // ADMIN SPOTLIGHT
  if (route === '/api/spotlight/admin' && req.method === 'POST') {
    if (b.action==='remove') db.spotlight=db.spotlight.filter(x=>x.id!==b.id);
    else if (b.action==='add') {
      if (!db.members.some(m=>m.id===b.memberId) || !required(b.title,100) || typeof b.description!=='string' || b.description.length>10000 || !['obsidian','royal','gold','purple','amethyst','red','crimson','blue','sapphire','emerald','rose','ice','neon','bronze','aurora','celestial','inferno','pearl'].includes(b.theme)) return bad(res,'Invalid spotlight');
      if (b.expires && (!/^\d{4}-\d{2}-\d{2}$/.test(b.expires) || !Number.isFinite(Date.parse(b.expires)))) return bad(res,'Invalid expiry');
      db.spotlight.push({id:crypto.randomUUID(),memberId:b.memberId,title:b.title.trim(),description:b.description.trim(),theme:b.theme,expires:b.expires||'',order:db.spotlight.length});
    } else return bad(res,'Invalid spotlight action');
    log('Spotlight management',b.action);await save();return send(res,200,{ok:true});
  }

  // GOD ADMIN TESTER ACCESS MANAGEMENT
  if (route === '/api/testers' && req.method === 'POST') {
    db.settings.testerMemberIds ||= [];
    if (b.action === 'add') {
      if (!required(b.code,100)) return bad(res,'Enter the member Private ID');
      const m=db.members.find(x=>x.codeHash&&secureEq(x.codeHash,hash(String(b.code).trim().toUpperCase())));
      if (!m) return bad(res,'Invalid Private ID or member has not set a code',403);
      if (!db.settings.testerMemberIds.includes(m.id)) db.settings.testerMemberIds.push(m.id);
      await save(); return send(res,200,{ok:true,name:m.name});
    }
    if (b.action === 'remove' && required(b.memberId,100)) {
      db.settings.testerMemberIds=db.settings.testerMemberIds.filter(id=>id!==b.memberId);
      await save(); return send(res,200,{ok:true});
    }
    return bad(res,'Invalid tester action');
  }

  // WEBSITE SETTINGS
  if (route === '/api/settings' && req.method === 'POST') {
    if (
      !['public', 'maintenance', 'private', 'shutdown'].includes(b.siteMode)
    ) {
      return bad(res, 'Invalid mode');
    }

    db.settings.siteMode = b.siteMode;

    log('Website mode', b.siteMode);
    await save();

    return send(res, 200, { ok: true });
  }

  // ADD MEMBER
  if (route === '/api/members' && req.method === 'POST') {
    if (!required(b.name, 60)) {
      return bad(res, 'Invalid member name');
    }

    if (
      db.members.some(m =>
        m.name.toLowerCase() === b.name.trim().toLowerCase()
      )
    ) {
      return bad(res, 'Member already exists');
    }

    const points = Number(b.points || 0);

    if (!Number.isSafeInteger(points) || points < 0) {
      return bad(res, 'Invalid points');
    }

    const m = {
      id: crypto.randomUUID(),
      name: b.name.trim(),
      points,
      codeHash: null,
      excluded: false,
      checkInStartDate: indiaDateString()
    };

    db.members.push(m);

    log('Member added', m.name);
    await save();

    return send(res, 200, { ok: true });
  }

  // UPDATE MEMBER
  if (
    route === '/api/member/update' &&
    req.method === 'POST'
  ) {
    const m = db.members.find(x => x.id === b.id);

    if (!m) return bad(res, 'Member not found');

    if (b.name !== undefined) {
      if (
        !required(b.name, 60) ||
        db.members.some(x =>
          x.id !== m.id &&
          x.name.toLowerCase() === b.name.trim().toLowerCase()
        )
      ) {
        return bad(res, 'Invalid or duplicate name');
      }

      m.name = b.name.trim();
    }

    if (b.excluded !== undefined) {
      m.excluded = !!b.excluded;
    }

    log('Member updated', m.name);
    await save();

    return send(res, 200, { ok: true });
  }

  // ADD / MINUS POINTS
  if (route === '/api/points' && req.method === 'POST') {
    const m = db.members.find(x => x.id === b.id);
    const delta = Number(b.delta);

    if (
      !m ||
      !Number.isSafeInteger(delta) ||
      Math.abs(delta) > 1000000 ||
      m.points + delta < 0
    ) {
      return bad(res, 'Invalid point adjustment');
    }

    m.points += delta;
    m.profile ||= {};
    m.profile.pointsHistory ||= [];
    m.profile.pointsHistory.push({delta,reason:'God Admin adjustment',at:new Date().toISOString(),balance:m.points});

    log(
      'Points adjusted',
      `${m.name}: ${delta > 0 ? '+' : ''}${delta} (${m.points} total)`
    );

    await save();

    return send(res, 200, { ok: true });
  }

  // GENERATE VOTING CODE
  if (route === '/api/code' && req.method === 'POST') {
    const m = db.members.find(x => x.id === b.id);

    if (!m) return bad(res, 'Member not found');

    const code =
      'FF-' + crypto.randomBytes(9).toString('hex').toUpperCase();

    m.codeHash = hash(code);

    log('Voting code regenerated', m.name);
    await save();

    return send(res, 200, { code });
  }

  // TASK DELETE — admin-only, separate action so accidental form submits cannot remove tasks.
  if (route === '/api/task/delete' && req.method === 'POST') {
    if (!admin) return bad(res, 'Admin authentication required', 401);
    const task = db.tasks.find(x => x.id === b.id);
    if (!task) return bad(res, 'Task not found', 404);
    db.tasks = db.tasks.filter(x => x.id !== b.id);
    log('Task deleted', task.title);
    await save();
    return send(res, 200, { ok: true });
  }

  // TASK MANAGER
  if (route === '/api/task' && req.method === 'POST') {
    if (
      !required(b.title, 120) ||
      !required(b.description, 2000)
    ) {
      return bad(res, 'Enter task title and description');
    }

    let t = b.id
      ? db.tasks.find(x => x.id === b.id)
      : null;

    if (b.id && !t) {
      return bad(res, 'Task not found');
    }

    if (!t) {
      t = { id: crypto.randomUUID() };
      db.tasks.unshift(t);
    }

    Object.assign(t, {
      title: b.title.trim(),
      description: b.description.trim(),
      reward: String(b.reward || ''),
      deadline: String(b.deadline || ''),
      status: ['active', 'closed', 'upcoming'].includes(b.status)
        ? b.status
        : 'active'
    });

    log('Task saved', t.title);
    await save();

    return send(res, 200, { ok: true });
  }

  // ANNOUNCEMENTS — optional poster uploaded to a dedicated public Storage bucket.
  if (route === '/api/announcement' && req.method === 'POST') {
    if (!admin) return bad(res, 'God Admin authentication required', 403);
    if (!required(b.title, 120) || !required(b.body, 20000)) return bad(res, 'Headline and announcement message are required.');
    let posterUrl = '';
    if (b.posterData) {
      if (typeof b.posterData !== 'string') return bad(res, 'Invalid poster image');
      const match = b.posterData.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
      if (!match) return bad(res, 'Poster must be JPG, PNG or WEBP');
      const data = Buffer.from(match[2], 'base64');
      if (!data.length || data.length > 4 * 1024 * 1024) return bad(res, 'Poster must be 4 MB or smaller');
      const ext = ({'image/jpeg':'jpg','image/png':'png','image/webp':'webp'})[match[1]], bucket='ffgc2k26-announcement-posters';
      const sh={apikey:SUPABASE_KEY,Authorization:'Bearer '+SUPABASE_KEY,'Content-Type':'application/json'};
      const config={public:true,file_size_limit:4*1024*1024,allowed_mime_types:['image/jpeg','image/png','image/webp']};
      const created=await fetch(SUPABASE_URL+'/storage/v1/bucket',{method:'POST',headers:sh,body:JSON.stringify({id:bucket,name:bucket,...config})});
      if(!created.ok){const detail=await created.text().catch(()=> '');let parsed={};try{parsed=JSON.parse(detail)}catch{}const exists=created.status===409||parsed.statusCode==='409'||parsed.code==='BucketAlreadyExists'||/already exists|duplicate/i.test(detail);if(!exists)return bad(res,'Poster storage setup failed');}
      const objectPath=new Date().toISOString().slice(0,10)+'/'+crypto.randomUUID()+'.'+ext;
      const uploaded=await fetch(SUPABASE_URL+'/storage/v1/object/'+bucket+'/'+objectPath,{method:'POST',headers:{apikey:SUPABASE_KEY,Authorization:'Bearer '+SUPABASE_KEY,'Content-Type':match[1],'x-upsert':'false'},body:data});
      if(!uploaded.ok)return bad(res,'Poster upload failed: '+(await uploaded.text().catch(()=> '')).slice(0,120));
      posterUrl=SUPABASE_URL+'/storage/v1/object/public/'+bucket+'/'+objectPath;
    }
    const scheduledAt = b.scheduleAt ? new Date(b.scheduleAt) : null;
    if (b.scheduleAt && (!scheduledAt || !Number.isFinite(scheduledAt.getTime()) || scheduledAt.getTime() <= Date.now())) return bad(res, 'Choose a future date and time for scheduling.');
    const item = {id:crypto.randomUUID(),title:b.title.trim(),body:b.body.trim(),...(posterUrl?{posterUrl}:{}),at:scheduledAt?null:new Date().toISOString(),status:scheduledAt?'scheduled':'published',...(scheduledAt?{scheduledAt:scheduledAt.toISOString()}:{})};
    db.announcements.unshift(item);
    log(scheduledAt?'Announcement scheduled':'Announcement published',b.title+' '+(scheduledAt?'for '+scheduledAt.toISOString():''));
    await save();return send(res,200,{ok:true,scheduled:!!scheduledAt});
  }

  // ANNOUNCEMENT MANAGEMENT — admin only, preserves existing records.
  if (route === '/api/announcement/manage' && req.method === 'POST') {
    if (!admin) return bad(res, 'God Admin authentication required', 403);
    const list = db.announcements || (db.announcements = []);
    const index = list.findIndex(a => a.id === b.id);
    if (index < 0) return bad(res, 'Announcement not found', 404);
    const a = list[index];
    if (b.action === 'cancel') {
      if (a.status !== 'scheduled') return bad(res, 'Only scheduled announcements can be cancelled');
      list.splice(index, 1);
      log('Scheduled announcement cancelled', a.title);
    } else if (b.action === 'delete') {
      list.splice(index, 1);
      log('Announcement deleted', a.title);
    } else if (b.action === 'edit') {
      if (!required(b.title, 120) || !required(b.body, 20000))
        return bad(res, 'Headline required (max 120); message must be 1–20,000 characters');
      a.title = b.title.trim(); a.body = b.body.trim();
      a.updatedAt = new Date().toISOString();
      log('Announcement edited', a.title);
    } else if (b.action === 'pin' || b.action === 'hide') {
      if (b.action === 'pin') a.pinned = !!b.value;
      else a.hidden = !!b.value;
      log('Announcement '+b.action, a.title);
    } else return bad(res, 'Unknown announcement action');
    await save();
    return send(res, 200, {ok:true});
  }


  // FEATURED VIP SUPPORT ASSISTANT — every action is verified against the member session.
  if (route.startsWith('/api/fvip/')) {
    const viewer=memberSession(req);
    const isFeatured=!!(viewer&&viewer.profile?.vipEligible===true&&viewer.profile?.vipFeatured===true);
    const isFvipAdmin=admin;
    db.fvipRequests ||= [];
    const labelFor = type => ({confession:'Confession Room Request',poll:'Poll Request',help:'VIP Help Desk',review:'Member Review Request',score:'Score Correction Request',suggest:'VIP Suggestion'})[type]||'VIP Request';
    const summaryFor = (type,p) => {
      if(type==='confession')return 'Participants: '+(p.memberIds||[]).map(id=>db.members.find(m=>m.id===id)?.name||'Unknown').join(', ');
      if(type==='poll')return 'Poll: '+String(p.title||'')+' · '+String(p.type||'normal')+' · '+(p.options||[]).length+' options';
      if(type==='review')return 'Member: '+(db.members.find(m=>m.id===p.targetId)?.name||'Unknown')+' · '+String(p.reason||'');
      if(type==='score')return 'Member: '+(db.members.find(m=>m.id===p.targetId)?.name||'Unknown')+' · '+p.currentScore+' → '+p.expectedScore;
      if(type==='help'||type==='suggest')return String(p.category||'')+' · '+String(p.details||'').slice(0,500);
      return '';
    };
    if(route==='/api/fvip/state'&&req.method==='GET'){
      if(!viewer)return bad(res,'Member login required. Sign in with your own FFGC Private ID; God Admin login is not needed.',401);
      if(!isFeatured)return bad(res,'Featured VIP access required',403);
      return send(res,200,{eligible:true,name:viewer.name,members:db.members.map(m=>({id:m.id,name:m.name}))});
    }
    if(route==='/api/fvip/checkins'&&req.method==='GET'){
      if(!isFeatured)return bad(res,'Featured VIP access required',403);
      const data=ensureDailyCheckIns(),today=indiaDateString();
      const rows=db.members.map(m=>({id:m.id,name:m.name,checkedIn:data.records.some(x=>x.memberId===m.id&&x.date===today)}));
      return send(res,200,{date:today,normal:rows.filter(x=>db.members.find(m=>m.id===x.id)?.profile?.vipEligible!==true),vip:rows.filter(x=>db.members.find(m=>m.id===x.id)?.profile?.vipEligible===true)});
    }
    if(route==='/api/fvip/requests'&&req.method==='GET'){
      if(!isFeatured)return bad(res,'Featured VIP access required',403);
      return send(res,200,{requests:db.fvipRequests.filter(x=>x.memberId===viewer.id).map(x=>({id:x.id,label:x.label,status:x.status,createdAt:x.createdAt,summary:x.summary,adminReply:x.adminReply||''}))});
    }
    if(route==='/api/fvip/requests'&&req.method==='POST'){
      if(!isFeatured)return bad(res,'Featured VIP access required',403);
      const type=String(b.type||''),p=b.payload&&typeof b.payload==='object'?b.payload:{};
      if(!['confession','poll','help','review','score','suggest'].includes(type))return bad(res,'Invalid request type');
      if(type==='confession'){
        const ids=Array.isArray(p.memberIds)?[...new Set(p.memberIds)]:[];
        if(!ids.length||ids.length>30||ids.some(id=>!db.members.some(m=>m.id===id)))return bad(res,'Select between 1 and 30 valid participants');
        p.memberIds=ids;
      }
      if(type==='poll'){
        if(!required(p.title,150)||!required(p.description,2000)||!['normal','nomination'].includes(p.type))return bad(res,'Enter a title, description and poll type');
        const options=Array.isArray(p.options)?p.options.map(x=>String(x).trim()).filter(Boolean):[];
        if(p.type==='normal'&&(options.length<2||options.length>20||options.some(x=>x.length>120)||new Set(options.map(x=>x.toLowerCase())).size!==options.length))return bad(res,'Normal polls need 2–20 different options');
        if(p.type==='nomination'&&options.length)return bad(res,'Nomination poll options are generated from eligible members');
        p.options=options;p.resultsVisible=p.type==='normal'&&!!p.resultsVisible;
      }
      if(type==='help'&&(!['problem','correction','message'].includes(p.category)||!required(p.details,1500)))return bad(res,'Choose a help type and enter details');
      if(type==='review'&&(!db.members.some(m=>m.id===p.targetId)||!required(p.reason,250)||!required(p.details,1500)))return bad(res,'Complete the member review details');
      if(type==='score'&&(!db.members.some(m=>m.id===p.targetId)||!Number.isSafeInteger(Number(p.currentScore))||!Number.isSafeInteger(Number(p.expectedScore))||Number(p.currentScore)<0||Number(p.expectedScore)<0||!required(p.reason,1000)))return bad(res,'Complete the score correction details');
      if(type==='suggest'&&(!['website','feature','general','next-vip'].includes(p.category)||!required(p.details,1500)))return bad(res,'Choose a suggestion category and enter details');
      const request={id:crypto.randomUUID(),memberId:viewer.id,memberName:viewer.name,type,label:labelFor(type),payload:p,summary:summaryFor(type,p),status:'pending',createdAt:new Date().toISOString(),adminReply:''};
      db.fvipRequests.unshift(request);log('Featured VIP request submitted',viewer.name+' · '+request.label);await save();
      return send(res,200,{ok:true,message:'Your '+request.label.toLowerCase()+' has been submitted to God Admin.'});
    }
    if(route==='/api/fvip/admin'&&req.method==='GET'){
      if(!isFvipAdmin)return bad(res,'God Admin required',403);
      return send(res,200,{requests:db.fvipRequests.map(r=>({...r,payload:r.payload}))});
    }
    if(route==='/api/fvip/admin'&&req.method==='POST'){
      if(!isFvipAdmin)return bad(res,'God Admin required',403);
      const r=db.fvipRequests.find(x=>x.id===b.id);if(!r)return bad(res,'Request not found',404);
      if(r.status!=='pending')return bad(res,'This request has already been reviewed',409);
      if(b.action==='approve'){
        if(r.type==='poll'){
          const p=r.payload||{},choices=p.type==='nomination'?db.members.filter(m=>!m.excluded).map(m=>m.id):(p.options||[]);
          if(choices.length<2||choices.length>100)return bad(res,'Poll cannot be created: not enough eligible options');
          db.polls.unshift({id:crypto.randomUUID(),title:p.title.trim(),description:String(p.description||'').trim(),type:p.type,choices,selectCount:1,status:'draft',resultsVisible:p.type==='nomination'?false:!!p.resultsVisible,votes:[],autoNominationCount:3,manualNominations:{}});
          log('VIP poll request approved and draft created',p.title);
        }
        r.status='approved';r.reviewedAt=new Date().toISOString();
      }else if(b.action==='reject'){r.status='rejected';r.reviewedAt=new Date().toISOString();}
      else return bad(res,'Unknown request action');
      await save();return send(res,200,{ok:true,status:r.status});
    }
    return bad(res,'Unknown Featured VIP endpoint',404);
  }

  // CREATE POLL
  if (route === '/api/poll' && req.method === 'POST') {
    if (
      !required(b.title, 150) ||
      !required(b.description, 2000) ||
      !['normal', 'nomination'].includes(b.type)
    ) {
      return bad(res, 'Enter a poll title, description and valid poll type');
    }

    const choices = b.type === 'nomination'
      ? db.members
          .filter(m => !m.excluded)
          .map(m => m.id)
      : Array.isArray(b.choices)
        ? b.choices.map(x => String(x).trim()).filter(Boolean)
        : [];

    if (
      choices.length < 2 ||
      choices.length > 100 ||
      new Set(choices).size !== choices.length
    ) {
      return bad(res, 'Provide 2–100 unique options');
    }

    const selectCount = Number(b.selectCount || 1);

    if (
      !Number.isInteger(selectCount) ||
      selectCount < 1 ||
      selectCount > choices.length
    ) {
      return bad(res, 'Invalid number of selections');
    }

    const p = {
      id: crypto.randomUUID(),
      title: b.title.trim(),
      description: String(b.description || '').trim(),
      type: b.type,
      choices,
      selectCount,
      status: 'draft',
      resultsVisible: b.type === 'nomination' ? false : !!b.resultsVisible,
      votes: [],
      autoNominationCount: 3,
      manualNominations: {}
    };

    db.polls.unshift(p);

    log('Poll created', p.title);
    await save();

    return send(res, 200, { ok: true });
  }

  // ADMIN: EDIT POLL (preserve existing ballots and poll state)
  if (route === '/api/poll/edit' && req.method === 'POST') {
    const p = db.polls.find(x => x.id === b.id);
    if (!p) return bad(res, 'Poll not found', 404);
    if (!required(b.title, 150)) return bad(res, 'Enter a valid poll title');
    const selectCount = Number(b.selectCount);
    if (!Number.isInteger(selectCount) || selectCount < 1 || selectCount > p.choices.length) {
      return bad(res, 'Invalid number of selections');
    }
    // Never change ballot structure after voting starts: existing votes remain valid.
    if (selectCount !== p.selectCount && (p.votes.length || p.status !== 'draft')) {
      return bad(res, 'Selections can only change on an unused draft poll');
    }
    if (p.type === 'normal' && b.choices !== undefined) {
      const choices = Array.isArray(b.choices) ? b.choices.map(x => String(x).trim()).filter(Boolean) : [];
      if (choices.length < 2 || choices.length > 100 || new Set(choices).size !== choices.length) {
        return bad(res, 'Provide 2–100 unique options');
      }
      if (JSON.stringify(choices) !== JSON.stringify(p.choices)) {
        if (p.votes.length || p.status !== 'draft') return bad(res, 'Options can only change on an unused draft poll');
        if (selectCount > choices.length) return bad(res, 'Too many selections for options');
        p.choices = choices;
      }
    }
    p.title = b.title.trim();
    if (b.description !== undefined) {
      if (typeof b.description !== 'string' || b.description.trim().length > 2000) return bad(res, 'Description must be 1–2000 characters');
      p.description = b.description.trim();
    }
    p.selectCount = selectCount;
    log('Poll edited', p.title);
    await save();
    return send(res, 200, { ok: true });
  }

  // ADMIN: DELETE POLL (explicit confirmation in UI)
  if (route === '/api/poll/delete' && req.method === 'POST') {
    const index = db.polls.findIndex(x => x.id === b.id);
    if (index < 0) return bad(res, 'Poll not found', 404);
    const [removed] = db.polls.splice(index, 1);
    log('Poll deleted', `${removed.title} (${removed.votes.length} ballots)`);
    await save();
    return send(res, 200, { ok: true });
  }

  // GOD ADMIN: NOMINATION CONTROL (server-enforced)
  if (route === '/api/nomination/control' && req.method === 'POST') {
    const p = db.polls.find(x => x.id === b.id && x.type === 'nomination');
    if (!p) return bad(res, 'Nomination poll not found');
    if (p.status !== 'closed') {
      return bad(res, 'Close the nomination poll before finalizing nominations');
    }
    if (b.action === 'score') {
      if (!p.choices.includes(b.memberId) || !Number.isSafeInteger(b.score) || b.score < 0 || b.score > 1000000) {
        return bad(res, 'Choose a valid member and score (0–1000000)');
      }
      p.officialScores ||= {};
      p.officialScores[b.memberId] = b.score;
      log('Official nomination score set', `${p.title}: ${b.memberId} = ${b.score}`);
    } else if (b.action === 'score-reset') {
      if (!p.choices.includes(b.memberId)) return bad(res, 'Invalid member');
      p.officialScores ||= {};
      delete p.officialScores[b.memberId];
      log('Official nomination score reset', `${p.title}: ${b.memberId}`);
    } else if (b.action === 'count') {
      if (!Number.isInteger(b.count) || b.count < 0 || b.count > p.choices.length) {
        return bad(res, 'Invalid nomination count');
      }
      p.autoNominationCount = b.count;
      log('Nomination count', `${p.title}: top ${b.count}`);
    } else if (b.action === 'manual-add') {
      if (!p.choices.includes(b.memberId) || !required(b.reason, 300)) {
        return bad(res, 'Choose an eligible member and enter a reason (max 300 characters)');
      }
      p.manualNominations ||= {};
      p.manualNominations[b.memberId] = b.reason.trim();
      log('Manual nomination', `${p.title}: ${db.members.find(m => m.id === b.memberId)?.name}`);
    } else if (b.action === 'manual-remove') {
      p.manualNominations ||= {};
      delete p.manualNominations[b.memberId];
      log('Manual nomination removed', p.title);
    } else {
      return bad(res, 'Invalid nomination action');
    }
    await save();
    return send(res, 200, { ok: true });
  }

  // START / PAUSE / CLOSE POLL
  if (
    route === '/api/poll/status' &&
    req.method === 'POST'
  ) {
    const p = db.polls.find(x => x.id === b.id);

    if (
      !p ||
      !['draft', 'active', 'paused', 'closed'].includes(b.status)
    ) {
      return bad(res, 'Invalid poll or status');
    }

    if (p.status === 'closed' && b.status !== 'closed') {
      return bad(res, 'Closed polls cannot be reopened');
    }

    if (p.type === 'nomination' && b.resultsVisible === true &&
        b.status !== 'closed') {
      return bad(res, 'Close nominations before revealing results');
    }
    p.status = b.status;

    if (typeof b.resultsVisible === 'boolean') {
      p.resultsVisible = b.resultsVisible;
    }

    log('Poll status', `${p.title}: ${p.status}`);
    await save();

    return send(res, 200, { ok: true });
  }

  return bad(res, 'Unknown endpoint', 404);
}

function publishScheduledAnnouncements() {
  const now = Date.now();
  let changed = false;
  for (const item of (db.announcements || [])) {
    if (item.status === 'scheduled' && new Date(item.scheduledAt).getTime() <= now) {
      item.status = 'published';
      item.at = new Date(now).toISOString();
      delete item.scheduledAt;
      log('Scheduled announcement published', item.title);
      changed = true;
    }
  }
  return changed;
}

// Close auctions independently of visits to the Auction House page.
// Repair previously closed auctions missing inventory or spotlight entries.
function settleAuctions() {
  const house = db.auctionHouse;
  if (!house || !Array.isArray(house.auctions)) return false;
  house.inventory ||= [];
  db.spotlight ||= [];
  const now = Date.now(), cycleMs = 10 * 86400000;
  let changed = false;
  for (const a of house.auctions) {
    const endAt = Number(a.endAt);
    if (!a.closed && Number.isFinite(endAt) && endAt <= now) {
      a.closed = true;
      const top = (a.bids || []).at(-1);
      if (top) { a.winnerId = top.memberId; a.winningBid = top.amount; }
      changed = true;
    }
    if (!a.closed || !a.winnerId) continue;
    const winner = db.members.find(m => m.id === a.winnerId);
    if (!winner) continue;
    const wonTime = Number.isFinite(endAt) ? endAt : now;
    if (!house.inventory.some(x => x.auctionId === a.id && x.memberId === a.winnerId)) {
      house.inventory.push({id:crypto.randomUUID(),memberId:a.winnerId,auctionId:a.id,
        title:a.title,description:a.description,wonAt:new Date(wonTime).toISOString(),
        expiresAt:new Date(wonTime + 30 * 86400000).toISOString(),used:false});
      changed = true;
    }
    const cycleEnd = Number(house.cycleStart) + (Number(a.cycle) + 1) * cycleMs;
    if (Number.isFinite(cycleEnd) && cycleEnd > now && !db.spotlight.some(x => x.auctionId === a.id)) {
      db.spotlight.push({id:crypto.randomUUID(),auctionId:a.id,memberId:a.winnerId,
        title:'🏆 Auction Winner — ' + winner.name,
        description:winner.name + ' won ' + a.title + ' for ' + a.winningBid + ' auction coins.',
        theme:'gold',expires:new Date(cycleEnd).toISOString(),order:db.spotlight.length});
      changed = true;
    }
  }
  return changed;
}


// STATIC WEBSITE FILES
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg'
};

const allowedFiles = new Set([
  'index.html',
  'voice-center.html',
  'app.js',
  'style.css',

  // Existing Arena
  'arena4.css',
  'royale.css',
  'royale.js',

  // Royale Arena 6
  'member5.js',
  'fvip-support.js',
  'member5.css',
  'royale6.css',
  'obsidian.css',
  'nebula.css',

  // Auction House
  'auction.js',
  'auction.css',

  // Decision Chamber
  'chamber.js',
  'chamber.css',
  'confession.js',
  'confession.css',

  // FFGC Arcade
  'arcade.js',
  'arcade.css',
  'chess.min.js',

  // FFGC Eventverse
  'eventverse.js',
  'eventverse.css',

  // Elimination Arena
  'elimination.js',
  'elimination.css',
  'new-year-2027.css',
  'new-year-2027.js',
  'new-year-theme-2027.css',
  'royal-entry-motion.css',
  'royal-entry-motion.js'
]);

let requestQueue = Promise.resolve();

const server = http.createServer((req, res) => {
  let u;

  try {
    u = new URL(req.url, 'http://localhost');
  } catch {
    return bad(res, 'Invalid URL');
  }

  // API ROUTES
  if (u.pathname.startsWith('/api/')) {
    const run = () =>
      api(req, res, u).catch(error => {
        console.error(error);

        if (!res.headersSent) {
          bad(res, 'Server error', 500);
        }
      });

    requestQueue = requestQueue.then(run, run);
    return;
  }

  // GOD ADMIN ACCESS
  if (u.pathname === '/god-access') {
    res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store'
    });

    return res.end(
      fs.readFileSync(
        path.join(ROOT, 'public', 'god-access.html')
      )
    );
  }

  // WEBSITE SHUTDOWN — approved testers may reach the login/test screen.
  if (
    db.settings.siteMode === 'shutdown' &&
    !isAdmin(req) && !isTester(req)
  ) {
    res.writeHead(503, {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff'
    });

    return res.end(
      fs.readFileSync(
        path.join(ROOT, 'public', 'shutdown.html')
      )
    );
  }

  // REQUESTED FILE
  const file = u.pathname === '/'
    ? 'index.html'
    : u.pathname.slice(1);

  // ALLOWED WEBSITE FILES
  if (!allowedFiles.has(file)) {
    return bad(res, 'Not found', 404);
  }

  // Serve the pinned chess engine from the installed npm dependency, not an external CDN.
  if (file === 'chess.min.js') {
    return fs.readFile(path.join(ROOT, 'public', 'chess.min.js'), (err, data) => {
      if (err) { console.error('Chess engine file missing:', err.message); return bad(res, 'Chess engine unavailable', 503); }
      res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'public, max-age=86400', 'X-Content-Type-Options': 'nosniff' });
      res.end(data);
    });
  }

  // SERVE FILE
  fs.readFile(
    path.join(ROOT, 'public', file),
    (err, data) => {
      if (err) {
        res.writeHead(404, {
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': 'no-store'
        });

        return res.end('Not found');
      }

      res.writeHead(200, {
        'Content-Type':
          types[path.extname(file)] ||
          'application/octet-stream',
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'no-store'
      });

      res.end(data);
    }
  );
});

// BACKGROUND AUCTION SETTLEMENT
setInterval(() => {
  const run = async () => {
    const auctionChanged = settleAuctions();
    const announcementsChanged = publishScheduledAnnouncements();
    if (auctionChanged || announcementsChanged) await save();
  };

  requestQueue = requestQueue
    .then(run, run)
    .catch(error => {
      console.error('Auction settlement:', error);
    });
}, 10000);

// START SERVER AFTER DATABASE CONNECTION
load()
  .then(async () => {
    await applyKartikEviction();

    if (db.economy) { delete db.economy; await save(); }
    db.eventverse ||= {events:[],teams:[],templates:[],notifications:[],history:[]};
  })
  .then(() =>
    server.listen(PORT, () => {
      console.log(
        `FFGC2K26 running on port ${PORT}`
      );
    })
  )
  .catch(error => {
    console.error(error);
    process.exit(1);
  });
