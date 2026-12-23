const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}})
const valid=/^[A-HJ-NP-Z2-9]{7}$/
const expired=86400000*7
async function transact(db,m){
 const {code,key,type}=m
 if(typeof code!=='string'||!valid.test(code)||typeof key!=='string'||!/^[A-HJ-NP-Z2-9]{26}$/.test(key))return {error:'Check the room code.'}
 for(let attempt=0;attempt<5;attempt++){
  const now=Date.now()
  const row=await db.prepare('SELECT payload,version FROM rooms WHERE code=?').bind(code).first()
  if(!row){
   if(type!=='host')return {error:'Room not found. Check the seven-character code.'}
   const g=fresh(undefined,true)
   if(m.players!==undefined||m.budget!==undefined){
    const error=action(g,-1,{type:'configure',seat:m.players===undefined?2:m.players,amount:m.budget===undefined?100:m.budget,rev:g.revision})
    if(error)return {error}
   }
   const payload={g,host:key,keys:g.teams.map(()=>null),seen:g.teams.map(()=>0)}
   const created=await db.prepare('INSERT OR IGNORE INTO rooms(code,payload,version,updated) VALUES(?,?,0,?)').bind(code,JSON.stringify(payload),now).run()
   if(!created.meta.changes)continue
   return {role:-1,code,state:view(payload.g),connected:g.teams.map(()=>false),taken:g.teams.map(()=>false)}
  }
  const r=JSON.parse(row.payload),g=r.g
  let role=key===r.host?-1:r.keys.indexOf(key),dirty=false
  if(type==='host'&&r.host!==key)return {collision:true}
  if(role===-1&&r.host!==key){
   if(type!=='join')return {error:'Your seat was released. Join again to take a seat.',released:true}
   role=r.keys.findIndex((k,i)=>!k&&(!g.duel||i>0))
   if(role<0)return {error:'This room is full. Ask the room owner to release a seat.'}
   r.keys[role]=key;g.linked=!!g.duel;g.revision++;dirty=true
  }
  if(upgradeAuction(g))dirty=true
  if(role>=0&&now-r.seen[role]>10000){r.seen[role]=now;dirty=true}
  if(type==='drop'){
   if(role!==-1||!Number.isInteger(m.seat)||m.seat<0||m.seat>=r.keys.length||!r.keys[m.seat])return {error:'Choose a guest seat to release.'}
   r.keys[m.seat]=null;r.seen[m.seat]=0
   if(g.duel)g.linked=r.keys.some(Boolean)
   g.revision++;dirty=true
  }else if(!['host','sync','join'].includes(type)){
   if(['mode','configure'].includes(type)&&r.keys.some(Boolean))return {error:'Release guest seats in the invite panel first.'}
   const error=action(g,role,m)
   if(error)return {error}
   if(['mode','configure'].includes(type)){r.keys=g.teams.map(()=>null);r.seen=g.teams.map(()=>0)}
   dirty=true
  }
  if(dirty){
   const saved=await db.prepare('UPDATE rooms SET payload=?,version=version+1,updated=? WHERE code=? AND version=?').bind(JSON.stringify(r),now,code,row.version).run()
   if(!saved.meta.changes)continue
  }
  const unchanged=type==='sync'&&m.rev===g.revision
  return {code,role,state:unchanged?null:view(g),connected:r.seen.map(t=>now-t<32000),taken:r.keys.map(Boolean)}
 }
 return {error:'Another bid arrived. Try again.'}
}
export default {
 async fetch(req,env,ctx){
  const path=new URL(req.url).pathname
  if(req.method==='GET'||req.method==='HEAD'){
   if(path==='/favicon.ico')return new Response(null,{status:204})
   return new Response(req.method==='GET'?page:null,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer'}})
  }
  if(req.method!=='POST'||!['/api','/auction/room'].includes(path)||!req.headers.get('content-type')?.includes('application/json'))return json({error:'Invalid request.'},400)
  try{
   const body=await req.text()
   if(body.length>1500)return json({error:'Request too large.'},413)
   const m=JSON.parse(body)
   const answer=await transact(env.DB,m)
   if(m.type==='host'&&Math.random()<0.04)ctx.waitUntil(env.DB.prepare('DELETE FROM rooms WHERE updated < ?').bind(Date.now()-expired).run())
   return json(answer)
  }catch(err){console.error('Auction request error',err.message);return json({error:'The room did not load. Please try again.'},503)}
 }
}
