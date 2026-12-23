import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import worker from './dist/server/index.js'
import {createServer} from 'node:http'
const sql=new DatabaseSync(':memory:')
sql.exec(readFileSync('drizzle/0000_auction_rooms.sql','utf8'))
const env={DB:{prepare(query){const s=sql.prepare(query);return {bind(...args){return {async first(){return s.get(...args)},async run(){return {meta:s.run(...args)}}}}}}}}
const base='https://game.test'
const request=(path,options={})=>worker.fetch(new Request(base+path,options),env,{waitUntil(){}})
const page=await(await request('/')).text()
// Legacy bags may need zero new players at a position.
const engine=readFileSync('dist/server/index.js','utf8').split('export default')[0]
const legacy=new Function(engine+';return {fresh,action,view,upgradeAuction}')()
for(let i=0;i<250;i++){
 const g=legacy.fresh(undefined,true)
 legacy.action(g,-1,{type:'bid',seat:0,amount:17,rev:0})
 legacy.action(g,-1,{type:'pass',seat:1,rev:g.revision})
 legacy.action(g,-1,{type:'next',rev:g.revision})
 assert.equal(legacy.view(g).teams[0].money,83)
 delete g.budget;delete g.started
 g.bids=[1,0]
 if(i%2)g.bags[g.order[1]][0]=[g.order[1],'old ineligible',70]
 const migrated=JSON.parse(JSON.stringify(g))
 assert.ok(legacy.upgradeAuction(migrated))
 assert.equal(legacy.view(migrated).bid,i%2?0:2)
 assert.equal(legacy.view(migrated).teams[0].money,83)
 assert.ok(!legacy.upgradeAuction(migrated))
}
console.log('PASS: 250 legacy rooms with an existing signing and unsold bids')
assert.ok(page.includes('Auction room')&&!page.includes('Gianluigi Buffon'))
const script=page.split('<script>')[1].split('</script>')[0]
async function open(search){
 const nodes={},requests=[]
 const doc={querySelector(s){return nodes[s]??={innerHTML:'',classList:{add(){},remove(){}},querySelector(){return{focus(){}}},querySelectorAll(){return[]},showModal(){this.open=true},close(){this.open=false}}},querySelectorAll(){return[]},addEventListener(){}}
 const ctx={document:doc,window:{},location:{origin:base,pathname:'/',search},URLSearchParams,crypto,console,history:{replaceState(){}},localStorage:{getItem(){},setItem(){}},setTimeout(){},clearTimeout(){},AbortController,fetch(path,params){requests.push(JSON.parse(params.body));return request(path,params)}}
 vm.createContext(ctx)
 const run=src=>vm.runInContext(src,ctx)
 run(script)
 await new Promise(resolve=>setImmediate(resolve))
 return {run,nodes,requests,context:ctx}
}
const a=await open(''), code=a.run('code')
assert.equal(a.run('role'),-1)
assert.ok(a.nodes['#arena'].innerHTML.includes('Bid €1M'))
a.run('invite()')
assert.ok(a.nodes['#modal'].innerHTML.includes(base+'/?room='+code))
const b=await open('?room='+code)
assert.equal(b.run('role'),1)
assert.equal(b.run('state.linked'),true)
const c=await open('?room='+code)
assert.ok(c.nodes['#modal'].innerHTML.includes('full'))
const sync=p=>p.run("request(code,{type:'sync'}).then(accept)")
await sync(a)
for(let i=0;i<22;i++){
 const first=a.run('state.turn')===0?a:b,second=first===a?b:a
 await first.run("send('hint')")
 await sync(second)
 assert.equal(second.run('state.hints.length'),2)
 await second.run("send('hint')")
 await sync(first)
 await first.run("send('bid',state.turn)")
 await sync(second)
 if(!second.run('state.sold')){
  await second.run("send('bid',state.turn)")
  await sync(first)
  await first.run("send('pass',state.turn)")
  await sync(second)
 }
 assert.ok(first.run('state.sold')&&second.run('state.sold'))
 if(i<21){await a.run("send('next')");await sync(b)}
}
assert.equal(a.run('state.log.length'),22)
assert.equal(a.run('JSON.stringify(state.log)'),b.run('JSON.stringify(state.log)'))
assert.ok(a.nodes['#arena'].innerHTML.includes('Play again'))
console.log('PASS: online page, room creation, link joins, room capacity, both clients agree after 22 lots')
const play=async (p,type,seat,amount)=>{
 p.context.move={type,seat,amount}
 return p.run("request(code,{...move,rev:state.rev}).then(d=>{accept(d);return d.state})")
}
const fails=async(p,type,seat,amount)=>assert.rejects(()=>play(p,type,seat,amount))
await play(a,'reset');await sync(b)
await fails(b,'budget',1,500)
for(const invalid of [10,1.5,10000,'120',null])await fails(a,'budget',0,invalid)
await play(a,'budget',0,150);await sync(b)
assert.equal(b.run('state.teams[1].money'),150)
assert.equal(b.nodes['#editBudget'].hidden,true)
assert.equal(a.nodes['#editBudget'].hidden,false)
for(const invalid of [0,1.5,'15',141,null])await fails(a,'bid',0,invalid)
await play(a,'bid',0,15);await sync(b)
assert.equal(a.nodes['#editBudget'].hidden,true)
assert.equal(b.run('state.bid'),15)
assert.ok(b.nodes['#arena'].innerHTML.includes('Raise to €16M'))
await fails(a,'budget',0,180)
await fails(b,'bid',1,15)
await play(b,'bid',1,22);await sync(a)
await play(a,'pass',0);await sync(b)
assert.equal(b.run('state.teams[1].money'),128)
assert.equal(a.run('state.log[0].price'),22)
await play(a,'reset')
assert.equal(a.run('state.budget'),150)
await play(a,'bid',0,140)
assert.equal(a.run('state.sold'),true)
assert.equal(a.run('state.teams[0].money'),10)
await play(a,'reset');await play(a,'drop',1);await play(a,'mode')
await play(a,'budget',0,200)
await play(a,'bid',0,15);await play(a,'bid',1,25)
await play(a,'undo');assert.equal(a.run('state.bid'),15)
await play(a,'bid',1);assert.equal(a.run('state.bid'),16)
await play(a,'bid',0,30);await play(a,'sell')
assert.equal(a.run('state.teams[0].money'),170)
await play(a,'undo');assert.equal(a.run('state.teams[0].money'),200)
await play(a,'undo');assert.equal(a.run('state.bid'),16)
console.log('PASS: live API permissions, €150M setup, €15M opening, counterbid, reserve, undo, refund, reset')
for(const n of [3,4]){
 const owner=await open('')
 owner.run('hostSetup()')
 assert.ok(owner.nodes['#modal'].innerHTML.includes('4 players'))
 owner.run("$('#playerCount').value='"+n+"';$('#hostBudget').valueAsNumber=185")
 await owner.run("$('#hostForm').onsubmit({preventDefault(){}})")
 assert.ok(owner.nodes['#modal'].innerHTML.includes('Copy invite link'))
 assert.equal(owner.run('state.budget'),185)
 assert.equal(owner.run('state.teams.length'),n)
 const room=owner.run('code')
 const guests=[]
 for(let i=1;i<n;i++){
  const guest=await open('?room='+room)
  assert.equal(guest.run('role'),i)
  assert.equal(guest.run('state.budget'),185)
  assert.equal(guest.nodes['#arena'].innerHTML.match(/class="shirt"/g).length,n*11)
  guests.push(guest)
 }
 const extra=await open('?room='+room)
 assert.ok(extra.nodes['#modal'].innerHTML.includes('full'))
 await sync(owner)
 await fails(owner,'configure',2,100)
 await fails(guests[0],'configure',4,100)
 await fails(guests.at(-1),'bid',0,1)
 await play(owner,'drop',n-1)
 assert.equal(owner.run('state.linked'),true)
 await assert.rejects(()=>sync(guests.at(-1)))
 const replacement=await open('?room='+room)
 assert.equal(replacement.run('role'),n-1)
 guests[n-2]=replacement
 const clients=[owner,...guests]
 const syncAll=()=>Promise.all(clients.map(sync))
 await syncAll()
 for(let lot=0;lot<n*11;lot++){
  let steps=0
  while(!owner.run('state.sold')){
   const turn=owner.run('state.turn')
   assert.ok(turn>=0&&turn<n&&steps++<20)
   const who=clients[turn]
   const type=who.run('state.bid')&&steps>2?'pass':'bid'
   await play(who,type,turn)
   await syncAll()
  }
  const agreed=owner.run('JSON.stringify(state.log)')
  for(const c of clients)assert.equal(c.run('JSON.stringify(state.log)'),agreed)
  if(lot<n*11-1){await play(owner,'next');await syncAll()}
 }
 assert.equal(owner.run('state.log.length'),n*11)
 assert.equal(owner.run('new Set(state.log.map(p=>p.name)).size'),n*11)
 assert.ok(owner.run('state.teams.every(t=>t.players.length===11&&t.money>=0)'))
 assert.ok(owner.nodes['#arena'].innerHTML.includes('Play again'))
 await play(owner,'reset');await syncAll()
 assert.ok(clients.every(c=>c.run('state.budget===185&&state.log.length===0')))
}
const create=async (room,players,budget)=>(await request('/auction/room',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({code:room,key:'V'.repeat(26),type:'host',players,budget})})).json()
assert.ok((await create('VVVVVV2',5,100)).error)
assert.ok((await create('VVVVVV3',4,null)).error)
const created=await create('VVVVVV4',4,222)
assert.equal(created.state.teams.length,4)
assert.ok(created.state.teams.every(t=>t.money===222))
console.log('PASS: hosted 3/4-manager setup, 77 synchronized sales, room capacity, seat release, rematch and creation validation')
if(process.argv.includes('--serve')){
 createServer(async(req,res)=>{
 let body='';for await(const chunk of req)body+=chunk
 const r=await request(req.url,{method:req.method,headers:req.headers,body:body||undefined})
 res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()))
 }).listen(8348,'127.0.0.1',()=>console.log('http://127.0.0.1:8348/'))
}
