const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
function random(n=7){return Array.from(crypto.getRandomValues(new Uint8Array(n)),x=>alphabet[x%32]).join('')}
function load(k){try{return JSON.parse(localStorage.getItem('blxi4'+k))}catch{}}
function save(k,v){try{localStorage.setItem('blxi4'+k,JSON.stringify(v))}catch{}}
const local=location.protocol==='file:',lan=!!window.localArena,base=window.localArena||location.origin+location.pathname
const client=load('id')||random(26);save('id',client)
function resumeGame(){
 const g=load('threeHints')||load('game')
 if(!g)return fresh(undefined,true)
 if(!('duel' in g)&&!g.log.length&&!g.bids.length)return fresh(g.teams,true)
 if(g.revealed){upgradeAuction(g);return g}
 if(!g.log.length&&!g.bids.length)return fresh(g.teams)
 // Preserve signings and bids from a two-clue game without reusing outdated facts.
 upgradeAuction(g)
 g.revealed=g.sold?3:1
 g.legacy=true
 return g
}
let game=resumeGame(),home=load('home')||random(),peer,wire,seatKeys=game.teams.map((_,i)=>load('keys')?.[i]||null),links=game.teams.map(()=>null),taken=seatKeys.map(Boolean),connectedCode='',peerReady,serverKey=load('serverKey')||random(26)
connected=game.teams.map(()=>false)
if(game.duel)game.linked=seatKeys.some(Boolean)
save('serverKey',serverKey);save('home',home)
const urlCode=new URLSearchParams(location.search).get('room')?.toUpperCase()
function setRoomStatus(msg){if($('#status'))$('#status').textContent=msg}
function notifyGuests(){
 save('threeHints',game);render(view(game));updateSeats()
 links.forEach((w,i)=>{if(w?.open)w.send({state,seat:i,code})})
}
function updateSeats(){
 if(!$('#seats'))return
 $('#seats').innerHTML=state.teams.map((t,i)=>{
  const mine=state.duel&&i===0,held=lan?taken[i]:!!seatKeys[i]
  return `<div class="item t${i}"><b>${i+1}</b><div>${esc(t.name)}<small>${mine?'You':connected[i]?'Connected':held?'Waiting for friend to reconnect':'Open seat'}</small></div>${!mine&&(connected[i]||held)?'<button class="plain" data-drop="'+i+'">'+(connected[i]?'Remove':'Release seat')+'</button>':''}</div>`
 }).join('')
 modal.querySelectorAll('[data-drop]').forEach(b=>b.onclick=()=>{
 let i=+b.dataset.drop
 if(lan){api({type:'drop',seat:i}).then(accept).catch(err=>setRoomStatus(err.message));return}
 if(links[i]?.open)links[i].send({error:'The host released your seat.',removed:true})
 seatKeys[i]=null;save('keys',seatKeys);links[i]=null;connected[i]=false
 if(game.duel){game.linked=seatKeys.some(Boolean);game.revision++;notifyGuests()}
 updateSeats()
 })
}
function bindGuest(c){
 let seat=-1
 c.on('data',m=>{
  if(!m||typeof m!=='object')return
  if(seat<0){
   if(m.type!=='join'||typeof m.key!=='string'||!/^[A-Z2-9]{26}$/.test(m.key))return
   let i=seatKeys.indexOf(m.key)
   if(game.duel&&i===-1)i=seatKeys.findIndex((key,i)=>i>0&&!key)
   if(!game.duel&&i===-1)i=links.findIndex(w=>!w?.open)
   if(i===-1){c.send({error:game.duel?'This room is full.':'Both managers are already in this room.',removed:true});return}
   if(game.duel&&!seatKeys[i]){game.linked=true;game.revision++;notifyGuests()}
   seat=i;seatKeys[i]=m.key;save('keys',seatKeys);links[i]=c;connected[i]=true;updateSeats()
   c.send({state,seat,code});return
  }
  if(links[seat]!==c)return
  const err=action(game,seat,m);if(err)c.send({error:err,state,seat,code});else notifyGuests()
 })
 const closed=()=>{if(seat>=0&&links[seat]===c){links[seat]=null;connected[seat]=false;updateSeats()}}
 c.on('close',closed);c.on('error',closed)
}
function loadPeer(){
 if(window.Peer)return Promise.resolve()
 if(!peerReady)peerReady=new Promise((ok,fail)=>{
  const el=document.createElement('script');el.src='https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js'
  el.onload=()=>ok();el.onerror=()=>{peerReady=null;fail(new Error('Could not reach online rooms. Check internet access or play on one screen.'))};document.head.append(el)
 })
 return peerReady
}
function stopPeer(){
 let old=peer;peer=null;wire=null;online=false;connectedCode='';connected=game.teams.map(()=>false);links=game.teams.map(()=>null);old?.destroy()
}
async function startPeer(target){
 try{
 await loadPeer()
 if(!target&&online&&connectedCode===code){setRoomStatus('Room open · Keep this tab open.');return}
 stopPeer()
 const host=!target
 let p=host?new Peer('blindxi6-'+code,{debug:0}):new Peer({debug:0});peer=p
 let timer=setTimeout(()=>{if(p===peer&&!online){setRoomStatus('Connection timed out. Check the code and internet access.');if(role>=0)notice('Connection lost. Leave and rejoin the room.')}},14000)
 p.on('error',e=>{if(p!==peer)return
 let msg=e.type==='peer-unavailable'?'Room not found. Both players need the same game version. Check that invites are open.':'Room connection failed. Please retry.'
 if(e.type==='unavailable-id')msg='Room already open in another tab. Close that tab first.'
 setRoomStatus(msg);if(!modal.open)notice(msg)})
 p.on('disconnected',()=>{if(p===peer&&!p.destroyed){online=false;setRoomStatus('Reconnecting…');try{p.reconnect()}catch{}}})
 if(host)p.on('connection',bindGuest)
 p.on('open',()=>{
  if(p!==peer)return
  if(host){online=true;connectedCode=code;clearTimeout(timer);setRoomStatus('Room open · Keep this tab open.');return}
  const c=p.connect('blindxi6-'+target,{reliable:true});wire=c
  c.on('open',()=>c.send({type:'join',key:client}))
  c.on('data',d=>{
   if(c!==wire)return
   clearTimeout(timer)
   if(d.removed){if(role>=0)leave();setRoomStatus(d.error);notice(d.error);return}
   if(d.state){if(!online)modal.close();online=true;code=d.code;role=d.seat;render(d.state)}
   if(d.error)notice(d.error)
  })
  c.on('close',()=>{if(wire===c){online=false;if(role>=0){render(state);joinBox(target,'Disconnected. Join again to recover your seat.')}else setRoomStatus('The host closed this room.')}})
  c.on('error',()=>setRoomStatus('Could not connect. Try another network.'))
 })
 }catch(e){setRoomStatus(e.message)}
}
let polling,pending=false
async function api(m){
 const res=await fetch('/api',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({code,key:serverKey,...m}),cache:'no-store'})
 const d=await res.json();if(d.error)throw Error(d.error);return d
}
function accept(d){
 if(d.code!==code)return
 if(!online||d.role!==role||!state||d.state.rev>state.rev){role=d.role;online=true;render(d.state)}
 connected=d.connected;taken=d.taken||d.connected;updateSeats()
}
async function connectLan(target){
 try{
 let d=await api({type:target?'join':'host',code:target||home})
 clearInterval(polling);online=false;code=d.code;state=null;accept(d);modal.close()
 polling=setInterval(async()=>{
  if(pending)return
  try{accept(await api({type:'sync'}))}catch(e){if(online){online=false;notice('Room disconnected. Reload to rejoin.')}}
 },850)
 }catch(e){if(!$('#status'))joinBox(target||'');setRoomStatus(e.message)}
}
function invite(){
 let url=local?code:base+'?room='+code
 const people=state.duel?(state.teams.length===2?'your friend':'your '+(state.teams.length-1)+' friends'):'both friends'
 popup(state.duel&&state.teams.length===2?'Invite friend':'Invite friends',`<p>${local?'Send '+people+' this same HTML file. Ask them to open it in a browser, choose Join room and enter this code. Keep this tab open.':lan?'Share this link with '+people+' on the same Wi-Fi. Keep the game server running.':'Send this link to '+people+'. Keep this tab open while you play.'}</p>
 <button class="code" id="copyCode">${code} ${icon('copy')}</button>${local?'':'<input aria-label="Invite link" readonly value="'+esc(url)+'"><button class="yellow" id="copyLink">Copy invite link</button>'}
 <p id="status" class="status">${lan?'Room open':'Connecting to online rooms…'}</p><div id="seats"></div>`)
 $('#copyCode').onclick=()=>{copy(code);setRoomStatus('Room code copied')}
 if(!local)$('#copyLink').onclick=()=>{copy(url);setRoomStatus('Invite link copied')}
 updateSeats();if(!lan)startPeer()
}
function joinBox(target='',message=''){
 popup('Join room',`<p>Enter the seven-character code your friend shared.</p><form id="joinform"><input placeholder="Room code" autocomplete="off" required maxlength="7" aria-label="Room code" style="text-transform:uppercase" value="${esc(target)}"><button class="yellow">Join room</button></form><p id="status" class="status">${esc(message)}</p>`)
 $('#joinform').onsubmit=e=>{e.preventDefault();const v=$('#joinform input').value.trim().toUpperCase()
 if(v.length!==7||[...v].some(x=>!alphabet.includes(x)))return setRoomStatus('Enter the seven characters from the host.')
 if(v===home)return setRoomStatus('That is your own room code.')
 setRoomStatus('Joining '+v+'…');if(lan)connectLan(v);else startPeer(v)}
}
function leave(){
 clearInterval(polling);stopPeer();role=-1;code=home
 if(!local)history.replaceState(null,'',location.pathname)
 if(lan&&location.hostname!=='127.0.0.1'){state=null;$('#arena').innerHTML='';$('#bottom').innerHTML='';$('#invite').hidden=true;$('.join').hidden=false;$('#role').textContent='Manager';$('#code').textContent='—';joinBox();return}
 if(lan)connectLan();else render(view(game))
}
async function send(type,seat,name,amount){
 let m={type,seat,name,amount,rev:state.rev}
 if(['mode','configure'].includes(type)&&(lan?taken:seatKeys).some(Boolean)){notice('Release guest seats in the invite panel before changing the room.');return false}
 if(lan){if(pending)return false;pending=true;try{accept(await api(m));return true}catch(e){notice(e.message);return false}finally{pending=false}}
 if(role===-1){
  const err=action(game,-1,m);if(err){notice(err);return false}
  if(['mode','configure'].includes(type)){seatKeys=game.teams.map(()=>null);links=seatKeys.slice();connected=seatKeys.map(Boolean);save('keys',seatKeys)}
  notifyGuests();return true
 }
 else if(wire?.open)wire.send(m);else joinBox(code,'Connection lost. Join again.')
}
document.querySelectorAll('nav,.top').forEach(el=>el.innerHTML=el.innerHTML.replace(/~(\w+)~/g,(_,k)=>icon(k)))
code=home;render(view(game))
if(lan&&location.hostname!=='127.0.0.1'){
 $('#arena').innerHTML='';$('#bottom').innerHTML='';$('#invite').hidden=true;$('.join').hidden=false;$('#role').textContent='Manager';$('#code').textContent='—'
 if(urlCode)connectLan(urlCode);else joinBox()
}
else if(lan)connectLan(urlCode)
else if(urlCode&&urlCode!==home&&/^[A-Z2-9]{7}$/.test(urlCode)){joinBox(urlCode);$('#joinform').requestSubmit()}

