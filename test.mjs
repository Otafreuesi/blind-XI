import assert from 'node:assert/strict'
import {view,fresh,action,pool,layout} from './dist/engine.mjs'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
assert.equal(new Set(pool.map(p=>p[1])).size,90)
assert.ok(pool.every(p=>p[2]>80))
for(let pos of new Set(layout))assert.ok(pool.filter(p=>p[0]===pos).length>=10)
const roster=new Map(pool.map(p=>[p[1],p]))
for(let p of pool){
 assert.ok(p.length===8&&p[3].length&&p[4].length&&p[5].length)
 assert.equal(new Set(p.slice(3,6)).size,3)
 assert.ok(!p.slice(3,6).join(' ').includes(p[1]))
}
function checkMix(g,redrawn){
 const cards=g.log.map(p=>roster.get(p.name))
 const qty=t=>cards.filter(p=>p[7]===t).length
 for(const t of ['legend','great','solid'])assert.ok(qty(t)>=1)
 for(const era of ['modern','classic'])assert.ok(cards.some(p=>p[6]===era))
 if(redrawn)return
 assert.ok(qty('legend')>=5&&qty('great')>=5&&qty('solid')>=2)
 for(const era of ['modern','classic']){
  assert.ok(cards.filter(p=>p[6]===era).length>=8)
 }
 assert.ok(cards.every(p=>p[2]>80))
}
let g=fresh()
const play=(type,seat,role=-1,rev=g.revision)=>action(g,role,{rev,type,seat})
assert.ok(play('bid',0,1))
assert.ok(play('sell',0,0))
assert.ok(play('sell'))
let first=g.bags.GK[0][1]
assert.ok(!JSON.stringify(view(g)).includes(first))
assert.equal(view(g).hints.length,1)
assert.ok(play('hint',0,0))
assert.ok(!play('hint'))
assert.equal(view(g).hints.length,2)
assert.ok(!JSON.stringify(view(g)).includes(g.bags.GK[0][5]))
assert.ok(!play('skip'))
assert.equal(view(g).hints.length,1)
assert.notEqual(first,g.bags.GK[0][1])
for(let i=0;i<90;i++)assert.ok(!play('bid',i%2,i%2))
assert.ok(play('bid',0))
assert.ok(!play('undo'))
assert.ok(!play('sell'))
assert.equal(view(g).teams[0].money,11)
assert.ok(!play('undo'))
assert.equal(view(g).teams[0].money,100)
assert.equal(view(g).bid,89)
for(let k=0;k<200;k++){
 g=fresh()
 for(let n=0;n<22;n++){
 let s=view(g)
 assert.equal(s.lot,n+1)
 assert.equal(s.hints.length,1)
 if(k%2&&n%3===0){
  let before=g.bags[s.pos][0][1]
  assert.ok(!play('skip'))
  assert.notEqual(before,g.bags[s.pos][0][1])
  s=view(g)
 }
 assert.ok(!play('hint'))
 assert.equal(view(g).hints.length,2)
 let starters=s.teams.map((t,i)=>t.open?i:-1).filter(i=>i>=0)
 assert.ok(starters.length)
 let seat=starters[Math.floor(Math.random()*starters.length)]
 let count=1+Math.floor(Math.random()*34)
 while(count--){
 let before=g.revision
 assert.ok(!play('bid',seat,seat))
 if(view(g).bid===1&&n%2===1){
  assert.ok(!play('hint'))
  assert.deepEqual(view(g).hints,g.bags[s.pos][0].slice(3,6))
  assert.ok(play('hint'))
  assert.equal(view(g).bid,1)
 }
 assert.ok(play('bid',seat,seat));assert.ok(play('bid',1-seat,1-seat,before))
 seat=1-seat;s=view(g)
 if(!s.teams[seat].open||s.teams[seat].max<=s.bid)break
 }
 assert.ok(!play('sell'))
 assert.equal(view(g).hints.length,3)
 if(n<21)assert.ok(!play('next'))
 }
 assert.ok(view(g).done)
 checkMix(g,k%2)
 assert.equal(new Set(g.log.map(p=>p.name)).size,22)
 for(let t of view(g).teams){
 assert.ok(t.money>=0)
 assert.deepEqual(t.players.map(p=>p.pos).sort(),layout.slice().sort())
 }
}
console.log('PASS: 200 randomized auctions, 4,400 sales, reserves, reversals, role and stale-bid checks')
const html=readFileSync('dist/BlindXI.html','utf8')
const script=html.split('<script>')[1].split('</script>')[0]
function page(){
 const nodes={}
 const handlers={}
 let doc={querySelector(s){return nodes[s]??={innerHTML:'',classList:{add(){},remove(){}},querySelector(){},querySelectorAll(){return[]},showModal(){this.open=true},close(){this.open=false}}},querySelectorAll(){return[]},addEventListener(k,v){handlers[k]=v}}
 let context={document:doc,window:{},location:{protocol:'file:'},URLSearchParams,crypto,console,localStorage:{getItem(){},setItem(){}},setTimeout(){},clearTimeout(){}}
 vm.createContext(context)
 const run=s=>vm.runInContext(s,context)
 run(script)
 return {run,nodes,handlers,context}
}
let p=page()
assert.equal(p.run("state.duel"),true)
assert.ok(!html.includes('id="sound"')&&!html.includes('AudioContext'))
await p.run("send('mode')")
assert.equal(p.nodes['#arena'].innerHTML.match(/class="shirt"/g).length,22)
assert.ok(p.nodes['#arena'].innerHTML.includes('Hint 1 · Hard'))
assert.ok(p.nodes['#arena'].innerHTML.includes('Hint 2 · Football'))
assert.ok(p.nodes['#arena'].innerHTML.includes('Hint 3 · Achievement'))
assert.ok(p.nodes['#arena'].innerHTML.includes('data-act="hint"'))
await p.run("send('hint')")
await p.run("send('hint')")
assert.ok(!p.nodes['#arena'].innerHTML.includes('data-act="hint"'))
for(let a of ['help','roster','history','name','reset']){
 if(a==='name')continue
 p.handlers.click({target:{closest(){return {dataset:{act:a,i:'0'}}}}})
}
for(let i=0;i<22;i++){
 await p.run("send('bid',state.teams[0].open?0:1)")
 await p.run("send('sell')")
 assert.ok(p.nodes['#arena'].innerHTML.includes('SOLD'))
 if(i!==21)await p.run("send('next')")
}
assert.ok(p.nodes['#arena'].innerHTML.includes('Play again'))
console.log('PASS: HTML script initialization, both pitches, bid, sell, reveal, history, squad and final screen')
let host=page(),clients=[page(),page(),page()]
await host.run("send('mode')")
for(let [i,client] of clients.entries()){
 const fns={}
 const conn={open:true,on(k,v){fns[k]=v},send(d){if(d.state){client.context.msg=structuredClone(d);client.run('role=msg.seat;render(msg.state)')}else assert.ok(d.removed&&i===2)}}
 host.context.conn=conn;host.run('bindGuest(conn)')
 client.context.toHost=fns.data
 fns.data({type:'join',key:'ABC'[i].repeat(26)})
}
clients[0].run("toHost({type:'hint',seat:role,rev:state.rev})")
assert.equal(clients[1].run('state.hints.length'),1)
await host.run("send('hint')")
assert.equal(clients[0].run('state.hints.length'),2)
assert.ok(!clients[0].nodes['#arena'].innerHTML.includes('data-act="hint"'))
for(let i=0;i<2;i++)clients[i].run("toHost({type:'bid',seat:role,rev:state.rev})")
await host.run("send('hint')")
assert.equal(clients[1].run('state.hints.length'),3)
clients[0].run("toHost({type:'sell',seat:role,rev:state.rev})")
assert.ok(!host.run('state.sold'))
await host.run("send('sell')")
assert.equal(clients[1].run('state.teams[1].money'),98)
assert.equal(clients[0].run('state.log[0].price'),2)
console.log('PASS: simulated 3-device messaging, 3rd bidder rejected, only host can sell, clients in sync')

const h=page(),friend=page()
function connectGuest(key){
 const events={},inbox=[]
 h.context.socket={open:true,on(k,fn){events[k]=fn},send(d){inbox.push(d);if(key==='X'&&d.state){friend.context.answer=structuredClone(d);friend.run('role=answer.seat;online=true;render(answer.state)')}}}
 h.run('bindGuest(socket)')
 events.data({type:'join',key:key.repeat(26)})
 return {inbox,events}
}
assert.ok(h.nodes['#arena'].innerHTML.includes('Bid €1M'))
assert.ok(!h.nodes['#arena'].innerHTML.includes('Sell player'))
const participant=connectGuest('X')
assert.equal(participant.inbox[0].seat,1)
assert.equal(h.run('state.linked'),true)
assert.equal(connectGuest('Y').inbox[0].removed,true)
friend.context.sendToRoom=participant.events.data
friend.run("sendToRoom({type:'bid',seat:1,rev:state.rev})")
assert.equal(h.run('state.bid'),0)
await h.run("send('bid',0)")
assert.ok(friend.nodes['#arena'].innerHTML.includes('Raise to €2M'))
await h.run("send('pass',1)")
assert.equal(h.run('state.sold'),false)
friend.run("sendToRoom({type:'hint',rev:state.rev})")
assert.equal(h.run('state.hints.length'),2)
friend.run("sendToRoom({type:'bid',seat:1,rev:state.rev})")
await h.run("send('pass',0)")
assert.equal(friend.run('state.teams[1].money'),98)
assert.equal(friend.run('state.hints.length'),3)
friend.run("sendToRoom({type:'next',rev:state.rev})")
assert.equal(h.run('state.turn'),1)
assert.equal(h.run('state.lot'),2)
participant.events.close()
assert.equal(connectGuest('Y').inbox[0].removed,true)
assert.equal(connectGuest('X').inbox[0].seat,1)
console.log('PASS: simulated 1v1 invite, exclusive seats, bidding, guest hints, pass, sale, next, reconnect')
const shared=page()
await shared.run("send('pass',0)")
await shared.run("send('bid',1)")
assert.equal(shared.run('state.teams[1].money'),99)
assert.ok(shared.nodes['#arena'].innerHTML.includes('SOLD'))
await shared.run("send('reset')")
assert.equal(shared.run('state.duel'),true)
assert.equal(shared.run('state.log.length'),0)
console.log('PASS: shared screen and rematch')
for(let k=0;k<250;k++){
 g=fresh(undefined,true)
 g.linked=true
 const doIt=(type,seat)=>{let problem=play(type,seat,seat===1?1:-1);assert.equal(problem,undefined)}
 const draw=g.bags.GK[0][1]
 doIt('hint',1);doIt('pass',0);doIt('pass',1)
 assert.equal(view(g).hints.length,1)
 assert.notEqual(draw,g.bags.GK[0][1])
 assert.equal(view(g).turn,1)
 for(let i=0;i<22;i++){
  const before=view(g)
  assert.equal(before.lot,i+1)
  assert.equal(before.hints.length,1)
  assert.ok(play('sell'))
  assert.ok(play('undo'))
  assert.ok(play('skip'))
  // Keep both bidders active for the dedicated €90M limit case.
  if((i!==0||k!==0)&&before.teams.every(t=>t.open)&&Math.random()<.2)doIt('pass',before.turn)
  if(i===0&&k===0){
   for(let j=0;j<90;j++)doIt('bid',view(g).turn)
   assert.equal(view(g).sold,true)
   assert.equal(view(g).teams[0].money,10)
  }
  let n=1+Math.floor(Math.random()*17)
  while(!g.sold){
   const t=view(g).turn
   assert.ok(play('bid',1-t,t===1?-1:1))
   if(!g.bids.length||n-->0)doIt('bid',t)
   else doIt('pass',t)
  }
  const after=view(g)
  assert.equal(after.hints.length,3)
  assert.equal(after.log.length,i+1)
  assert.ok(after.teams.every(t=>t.money>=11-t.players.length))
  if(i<21)doIt('next',i%2)
 }
 assert.equal(view(g).done,true)
 assert.equal(new Set(g.log.map(x=>x.name)).size,22)
 for(let t of view(g).teams)assert.deepEqual(t.players.map(p=>p.pos).sort(),layout.slice().sort())
}
console.log('PASS: 250 full duels, 5500 automatic sales, turn limits, overbid protection and complete XIs')


for(const n of [3,4]){
 const owner=page(),guests=Array.from({length:n-1},()=>page())
 owner.run('hostSetup()')
 assert.ok(owner.nodes['#modal'].innerHTML.includes('4 players'))
 owner.run("$('#playerCount').value='"+n+"';$('#hostBudget').valueAsNumber=175")
 // Use actual setup submit handler; the simulated page has no real PeerJS network.
 owner.run('startPeer=()=>{}')
 await owner.run("$('#hostForm').onsubmit({preventDefault(){}})")
 assert.equal(owner.run('state.budget'),175)
 assert.equal(owner.run('state.teams.length'),n)
 assert.ok(owner.nodes['#modal'].innerHTML.includes('your '+(n-1)+' friends'))
 assert.equal(owner.nodes['#arena'].innerHTML.match(/class="shirt"/g).length,n*11)
 assert.ok(owner.nodes['#arena'].innerHTML.includes('/ '+n*11))
 function attach(index,key){
  const events={},inbox=[]
  owner.context.socket={open:true,on(k,fn){events[k]=fn},send(d){
   inbox.push(d)
   if(d.state&&guests[index]){
    guests[index].context.msg=structuredClone(d)
    guests[index].run('role=msg.seat;render(msg.state)')
   }
  }}
  owner.run('bindGuest(socket)');events.data({type:'join',key:key.repeat(26)})
  if(guests[index])guests[index].context.sendToRoom=events.data
  return {events,inbox}
 }
 const connections=guests.map((_,i)=>attach(i,'XYZ'[i]))
 assert.deepEqual(connections.map(c=>c.inbox[0].seat),Array.from({length:n-1},(_,i)=>i+1))
 assert.ok(attach(n-1,'W').inbox[0].removed)
 await owner.run("send('bid',0,undefined,15)")
 for(let i=0;i<n-1;i++){
  const c=guests[i]
  assert.equal(c.run('state.turn'),i+1)
  c.run("sendToRoom({type:'pass',seat:role,rev:state.rev})")
 }
 assert.equal(owner.run('state.sold'),true)
 assert.equal(owner.run('state.teams[0].money'),160)
 for(const c of guests)assert.equal(c.run('state.teams[0].money'),160)
 connections.at(-1).events.close()
 assert.ok(attach(n-1,'W').inbox[0].removed)
 assert.equal(attach(n-2,'XYZ'[n-2]).inbox[0].seat,n-1)
 await owner.run("send('reset')")
 assert.equal(owner.run('state.teams.length'),n)
 assert.equal(owner.run('state.budget'),175)
}
console.log('PASS: standalone host setup, 3/4 pitches, PeerJS seat allocation, full rooms, synchronized bids and reconnect')
