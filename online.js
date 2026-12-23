const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
function random(n){return Array.from(crypto.getRandomValues(new Uint8Array(n)),x=>alphabet[x%32]).join('')}
function keep(name,v){try{localStorage.setItem('blindxi-live-'+name,v)}catch{}return v}
function stored(name,n){let v;try{v=localStorage.getItem('blindxi-live-'+name)}catch{}return v&&v.length===n?v:keep(name,random(n))}
const key=stored('seat',26)
let home=stored('home',7),taken=[false,false],clock,busy=false,session=0,loading=false
const target=new URLSearchParams(location.search).get('room')?.toUpperCase()
const link=c=>location.origin+location.pathname+'?room='+c
document.querySelectorAll('nav,.top').forEach(el=>el.innerHTML=el.innerHTML.replace(/~(\w+)~/g,(_,k)=>icon(k)))
$('#sound').innerHTML=icon('sound')
$('#arena').innerHTML='<p class="loading">Opening the auction…</p>'
$('#invite').disabled=true
$('.code').disabled=true
async function request(room,params,limit=15000){
 const ctrl=new AbortController(),timeout=setTimeout(()=>ctrl.abort(),limit)
 try{
  const res=await fetch('/auction/room',{method:'POST',headers:{'content-type':'application/json','accept':'application/json'},cache:'no-store',body:JSON.stringify({...params,code:room,key}),signal:ctrl.signal})
  if(!res.headers.get('content-type')?.includes('application/json')){
   throw new TypeError('The room server is unavailable (HTTP '+res.status+'). Please retry in a moment.')
  }
  const data=await res.json()
  if(data.error)throw Object.assign(Error(data.error),{released:data.released})
  return data
 }finally{clearTimeout(timeout)}
}
// Opening a seat again with the same key is safe. Never replay a bid or sale.
async function openSeat(room,type){
 try{return await request(room,{type},12000)}
 catch(e){
  if(e.name!=='AbortError'&&e.name!=='TypeError')throw e
  const msg=$('#status')||$('.loading')
  if(msg)msg.textContent='Reconnecting to the auction…'
  return request(room,{type},30000)
 }
}
function accept(d){
 if(d.code!==code||d.state&&state&&d.state.rev<state.rev)return
 const wasOffline=!online
 online=true;role=d.role;connected=d.connected;taken=d.taken||d.connected.map(()=>false)
 if(d.state&&(!state||state.rev!==d.state.rev||wasOffline))render(d.state)
 if($('#seats'))updateSeats()
}
function poll(){
 clearTimeout(clock)
 const epoch=session
 clock=setTimeout(async()=>{
  if(epoch!==session)return
  if(!busy&&!loading&&!document.hidden){
   try{
    const d=await request(code,{type:'sync',rev:online?state.rev:-1})
    if(epoch===session)accept(d)
   }catch(e){
    if(epoch!==session)return
    if(e.released){notice(e.message);leave();return}
    if(online)notice('Connection interrupted. Reconnecting…')
    online=false
   }
  }
  if(epoch===session)poll()
 },document.hidden?5000:role===-1&&!taken.some(Boolean)?2000:1000)
}
async function enter(room,owner=false){
 if(loading)return
 loading=true
 const msg=$('#status')
 if(msg)msg.textContent='Opening room…'
 try{
  let d=await openSeat(room,owner?'host':'join')
  if(owner&&d.collision){room=home=keep('home',random(7));d=await openSeat(room,'host')}
  if(!d.state)throw Error('Room unavailable. Please try again.')
  session++;online=false;state=null;code=d.code
  modal.close();modal.innerHTML=''
  $('#invite').disabled=false;$('.code').disabled=false
  accept(d)
  try{history.replaceState(null,'',d.role===-1?location.pathname:link(room))}catch{}
  poll()
 }catch(e){
  const reason=e.name==='AbortError'?'Room timed out. Please try again.':e.message
  if($('#status')&&modal.open)$('#status').textContent=reason
  else if(!owner)joinBox(room,reason)
  else popup('Room unavailable','<p>'+esc(reason)+'</p><button class="yellow" id="retry">Retry</button>')
  if($('#retry'))$('#retry').onclick=()=>{modal.close();enter(home,true)}
 }finally{loading=false}
}
async function send(type,seat,name,amount){
 if(!state||busy||loading)return false
 const epoch=session
 busy=true
 try{
  const d=await request(code,{type,seat,name,amount,rev:state.rev})
  if(epoch===session){accept(d);return true}
  return false
 }catch(e){
  if(e.released){leave();return false}
  notice(e.message)
  try{const d=await request(code,{type:'sync'});if(epoch===session)accept(d)}catch{}
  return false
 }finally{busy=false}
}
function updateSeats(){
 const el=$('#seats')
 if(!el)return
 const list=state.teams.map((t,i)=>{
  const mine=state.duel&&i===0
  const info=mine?'You':connected[i]?'Connected':taken[i]?'Reserved for reconnect':'Open seat'
  return `<div class="item t${i}"><b>${i+1}</b><div>${esc(t.name)}<small>${info}</small></div>${taken[i]?'<button class="plain" data-drop="'+i+'">Release seat</button>':''}</div>`
 }).join('')
 if(el.innerHTML===list)return
 el.innerHTML=list
 el.querySelectorAll('[data-drop]').forEach(b=>b.onclick=()=>send('drop',Number(b.dataset.drop)))
}
function invite(){
 const url=link(code)
 popup(state.duel&&state.teams.length===2?'Invite friend':'Invite friends',`<p>${state.duel?'Send the same link to '+(state.teams.length-1)+' friend'+(state.teams.length>2?'s':'')+'. You manage the first team; your friends take the remaining seats.':'Send the same link to both managers. You control the auction.'}</p>
 <input readonly aria-label="Invite link" value="${esc(url)}"><button id="copyLink" class="yellow">${icon('copy')}Copy invite link</button>
 <p>Or choose Join room and enter this code.</p>
 <button class="code" id="copyCode">${code} ${icon('copy')}</button><div id="seats"></div>`)
 $('#copyLink').onclick=async()=>{await copy(url);if($('#copyLink'))$('#copyLink').textContent='Link copied'}
 $('#copyCode').onclick=()=>copy(code)
 modal.querySelector('input').onclick=e=>e.target.select()
 updateSeats()
}
function joinBox(room='',msg=''){
 popup('Join room',`<p>Enter your friend’s seven-character room code.</p><form id="joinform"><input required aria-label="Room code" autocomplete="off" maxlength="7" style="text-transform:uppercase" value="${esc(room)}" placeholder="Room code"><button class="yellow">Join room</button></form><p id="status" class="status">${esc(msg)}</p>${state?'':'<button class="plain" id="own">Open my room</button>'}`)
 if($('#own'))$('#own').onclick=()=>enter(home,true)
 $('#joinform').onsubmit=e=>{
  e.preventDefault()
  const v=$('#joinform input').value.trim().toUpperCase()
  if(v.length!==7||[...v].some(x=>!alphabet.includes(x))){$('#status').textContent='Check the seven characters.';return}
  enter(v,v===home)
 }
}
function leave(){enter(home,true)}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&state)poll()})
enter(target||home,!target||target===home)
