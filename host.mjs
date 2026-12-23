import {createServer} from 'node:http'
import {networkInterfaces} from 'node:os'
import {readFileSync} from 'node:fs'
import {action,view,fresh} from './engine.mjs'
const hostIP=Object.values(networkInterfaces()).flat().find(n=>n.family==='IPv4'&&!n.internal&&/^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(n.address))?.address||'127.0.0.1'
const port=Number(process.env.PORT)||8347
const url='http://'+hostIP+':'+port+'/'
const page=readFileSync(new URL('BlindXI.html',import.meta.url),'utf8').replace('<script>','<script>window.localArena='+JSON.stringify(url)+';')
const rooms=new Map()
function run(m,local){
 let {code,key,type}=m
 if(typeof code!=='string'||typeof key!=='string'||!/^[A-Z2-9]{7}$/.test(code)||!/^[A-Z2-9]{26}$/.test(key))return {error:'Invalid code or key.'}
 let room=rooms.get(code)
 if(type==='host'&&!room&&local){
  room={g:fresh(undefined,true),host:key,keys:[null,null],seen:[0,0]};rooms.set(code,room)
 }
 if(!room)return {error:'Room not found. Check your code and ask the host to open the game.'}
 let role=room.host===key?-1:room.keys.indexOf(key)
 if(key!==room.host&&role===-1){
  if(type!=='join')return {error:'Join the room first.'}
  role=room.keys.findIndex((k,i)=>(!room.g.duel||i===1)&&(!k||(!room.g.duel&&Date.now()-room.seen[i]>25000)))
  if(role<0)return {error:room.g.duel?'This 1v1 already has two players.':'Both manager seats are taken.'}
  room.keys[role]=key
  if(room.g.duel){room.g.linked=true;room.g.revision++}
 }
 if(role>=0)room.seen[role]=Date.now()
 if(type==='drop'&&role===-1&&[0,1].includes(m.seat)){
  room.keys[m.seat]=null;room.seen[m.seat]=0
  if(room.g.duel&&m.seat===1){room.g.linked=false;room.g.revision++}
 }
 else if(!['host','join','sync'].includes(type)){
  if(type==='mode'&&room.seen.some(t=>Date.now()-t<9000))return {error:'Remove connected players in the invite panel before switching modes.'}
  const error=action(room.g,role,m);if(error)return {error}
  if(type==='mode'){room.keys=[null,null];room.seen=[0,0]}
 }
 return {code,state:view(room.g),role,connected:room.seen.map(t=>Date.now()-t<9000)}
}
createServer(async(req,res)=>{
 res.setHeader('cache-control','no-store')
 if(req.method==='GET'&&req.url.split('?')[0]==='/'){res.setHeader('content-type','text/html; charset=utf-8');return res.end(page)}
 if(req.method!=='POST'||req.url!=='/api'||req.headers['content-type']!=='application/json'||(req.headers.origin&&req.headers.origin!=='http://'+req.headers.host)){res.writeHead(404);return res.end()}
 res.setHeader('content-type','application/json')
 try{let b='';for await(const s of req){b+=s;if(b.length>2048)throw Error()}
 res.end(JSON.stringify(run(JSON.parse(b),req.socket.remoteAddress==='127.0.0.1')))}
 catch{res.end(JSON.stringify({error:'Invalid request.'}))}
}).listen(port,'0.0.0.0',()=>console.log('Room owner: http://127.0.0.1:'+port+'/\nWi-Fi: '+url))
