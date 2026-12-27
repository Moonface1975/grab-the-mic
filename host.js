// Runs on the board (index.html). Opens a room, listens for buzzes and tells phones what is happening.
import {ready,connect,now,within,why,ref,onValue,set,update,remove,get} from './fire.js';
const G=window.GTM,$=i=>document.getElementById(i),low=s=>String(s).trim().toLowerCase();
let F,room=null,players={},offs=[],at=0,flipping=false,pending=null,listening='',buzzes={},online=true;
const path=p=>ref(F.db,'rooms/'+room+(p?'/'+p:''));
const joinURL=()=>new URL('buzz.html',location.href).href.split('#')[0]+'#'+room;
const msg=t=>{$('roommsg').textContent=t||'';$('roommsg').hidden=!t};
const chosen=()=>{const m={};for(const [u,p] of Object.entries(players))if(!m[low(p.name)]||p.joined>players[m[low(p.name)]].joined)m[low(p.name)]=u;return m};

function qr(){const q=qrcode(0,'M');q.addData(joinURL());q.make();return q.createSvgTag({cellSize:6,margin:12,scalable:true})}
function draw(){
  $('roomopen').hidden=!!room;$('roomlive').hidden=!room;$('roomopen').disabled=!ready;
  if(!ready)msg('Phone buzzers aren’t set up yet. The game works without them.');
  if(!room)return;
  document.querySelectorAll('.qr').forEach(e=>{if(e.dataset.r!==room){e.dataset.r=room;e.innerHTML=qr()}});
  document.querySelectorAll('.code').forEach(e=>e.textContent=room);
  document.querySelectorAll('.joinurl').forEach(e=>e.textContent=joinURL().split('#')[0].replace(/^https?:\/\//,''));
  const c=Object.values(chosen()).map(u=>players[u]);
  document.querySelectorAll('.joined').forEach(e=>{e.textContent='';if(!c.length)e.textContent='Nobody yet.';for(const p of c){const s=document.createElement('span');s.className='chip';s.textContent=(p.on?'📱 ':'💤 ')+p.name;e.append(s)}});
}
window.roomChip=()=>room?`<button class="chip" data-do="roominfo">📱 Room ${room}${online?'':': offline'}</button>`:'';
G.DO.roominfo=()=>$('roomdlg').showModal();

function publish(){
  if(!room||flipping)return;const S=G.S,s={screen:S.screen,turn:S.turn||0,phase:S.phase||'ready',at,names:S.names.map(n=>n.trim()).filter(Boolean),who:'',mute:'',word:'',twist:'',worth:0,end:0,secs:0,steal:false,goal:S.opt.goal,pos:{},winner:''};
  if(S.screen!=='setup'&&S.P){
    s.names=S.P.map(p=>p.name);s.pos=S.P.map(p=>p.pos);s.mute=S.mute?S.P[S.mute.p].name:'';
    if(S.word){s.word=S.word[0];s.twist=S.twist||'';s.steal=!!S.steal;s.worth=S.word[1]+(S.twist?1:0)+(S.steal||S.phase==='steal'?1:0)}
    if(S.phase==='sing')s.who=S.P[S.who].name;
    if(S.phase==='steal'||S.phase==='sing'&&S.opt.secs){s.end=now()+S.end-Date.now();s.secs=S.phase==='steal'?5:S.opt.secs}
    if(S.screen==='over')s.winner=[...S.P].sort((a,b)=>b.pos-a.pos)[0].name;
  }
  send({state:s});listen();
}
const send=o=>update(path(),o).catch(e=>console.warn(e));
function listen(){const t='t'+(G.S.turn||0);if(t===listening)return;listening=t;if(offs.buzz)offs.buzz();buzzes={};clearTimeout(pending);pending=null;window.buzzHold=false;
  offs.buzz=onValue(path('buzz/'+t),s=>{buzzes=s.val()||{};if(!pending&&order().length){window.buzzHold=true;pending=setTimeout(settle,450)}})}
// Everyone's buzz carries the shared-clock time it was pressed, so a slow signal doesn't lose you the race.
function order(){const S=G.S,m=chosen();if(!S.P||S.screen!=='game')return[];
  return Object.entries(buzzes).map(([u,b])=>{const p=players[u];return {i:p&&m[low(p.name)]===u?S.P.findIndex(x=>low(x.name)===low(p.name)):-1,t:b.t<=b.at+100&&b.at-b.t<3000?b.t:b.at}}).filter(b=>b.i>=0&&!(S.mute&&S.mute.p===b.i)).sort((a,b)=>a.t-b.t)}
function settle(){pending=null;const S=G.S,o=order();
  if((S.phase==='open'||S.phase==='steal')&&o.length){G.DO.grab({dataset:{v:o[0].i}});
    const n=document.createElement('p');n.className='buzznote';n.textContent=o[1]?`${S.P[o[0].i].name} beat ${S.P[o[1].i].name} by ${((o[1].t-o[0].t)/1000).toFixed(2)} seconds.`:`${S.P[o[0].i].name} buzzed first.`;$('act').prepend(n)}
  window.buzzHold=false}

// The flip is announced slightly early so every phone unlocks at the same instant the card turns.
const flip=G.DO.flip;
G.DO.flip=()=>{const S=G.S;if(!room)return flip();if(S.phase!=='ready'||flipping)return;
  try{speechSynthesis.speak(new SpeechSynthesisUtterance(' '))}catch(e){}G.tone([[300,0,.05]]);
  S.turn=(S.turn||0)+1;at=now()+900;send({state:{screen:'game',turn:S.turn,phase:'soon',at,names:S.P.map(p=>p.name),pos:S.P.map(p=>p.pos),mute:S.mute&&S.round<=S.mute.until?S.P[S.mute.p].name:'',goal:S.opt.goal},buzz:null});
  listen();flipping=true;const b=document.querySelector('[data-do=flip]');b.textContent='Fingers on buzzers...';b.disabled=true;
  setTimeout(()=>{flipping=false;if(S.screen==='game'&&S.phase==='ready')flip();else publish()},900)};

function people(v){players=v||{};const S=G.S;S.known=S.known||{};let ch=false;const m=chosen();
  for(const u of Object.values(m)){const n=players[u].name.trim(),old=S.known[u];if(old===n)continue;S.known[u]=n;
    if(S.names.some(x=>low(x)===low(n)))continue;
    let i=old?S.names.findIndex(x=>low(x)===low(old)):-1;if(i<0)i=S.names.findIndex(x=>!x.trim());
    if(i>=0)S.names[i]=n;else if(S.names.length<10)S.names.push(n);else continue;ch=true}
  draw();if(ch&&S.screen==='setup'){const a=document.activeElement,id=a&&a.id;G.show();if(/^p\d/.test(id)&&$(id))$(id).focus()}else if(ch)publish()}
function attach(){G.S.room=room;listening='';offs.push(onValue(path('players'),s=>people(s.val())),onValue(ref(F.db,'.info/connected'),s=>{online=!!s.val();if(G.S.screen==='game')G.chips()}));draw();G.show()}
function detach(){offs.forEach(f=>f());if(offs.buzz)offs.buzz();offs=[];room=null;players={};G.S.room=null;G.S.known={};draw();G.show()}

$('roomopen').onclick=async()=>{const b=$('roomopen');b.disabled=true;b.textContent='Opening...';msg('');
  try{F=await within(connect());const L='ABCDEFGHJKMNPQRSTUVWXYZ';let c;
    for(let k=0;k<3;k++){c=Array.from(crypto.getRandomValues(new Uint32Array(5)),n=>L[n%L.length]).join('');
      try{await within(set(ref(F.db,'rooms/'+c),{host:F.uid,created:Date.now()}));break}catch(e){if(k===2||e.message==='timeout')throw e}}
    G.S.known={};room=c;G.S.made=Date.now();attach()}
  catch(e){console.warn(e);msg(why(e))}
  b.textContent='📱 Open a room for phones';b.disabled=!ready};
$('roomclose').onclick=()=>{remove(path()).catch(()=>{});detach()};
window.onShow=publish;draw();
// Pick the room back up after a refresh; tidy away yesterday's.
if(ready&&G.S.room)(async()=>{try{F=await within(connect());room=G.S.room;const s=await within(get(path('host')));
  if(s.val()!==F.uid){detach();return}
  if(Date.now()-(G.S.made||0)>864e5&&G.S.screen==='setup'){remove(path());detach();return}attach()}catch(e){room=null;msg(why(e))}})();
