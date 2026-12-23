import {readFileSync} from 'node:fs'
import {action,view,fresh} from './dist/engine.mjs'
import assert from 'node:assert/strict'
const code=readFileSync('host.mjs','utf8')
const run=new Function('action','view','fresh',code.slice(code.indexOf('const rooms='),code.indexOf('createServer(async'))+';return run')(action,view,fresh)
const call=(i,type,props={})=>run({type,key:'ABCD'[i].repeat(26),code:'ABCDEF2',...props,rev:props.rev===undefined?undefined:props.rev+1},i===0)
assert.ok(call(1,'host').error)
assert.equal(call(0,'host').role,-1)
assert.equal(run({type:'mode',key:'A'.repeat(26),code:'ABCDEF2',rev:0},true).state.duel,false)
assert.equal(call(1,'join').role,0)
assert.equal(call(2,'join').role,1)
assert.ok(call(3,'join').error)
assert.ok(call(2,'bid',{seat:0,rev:0}).error)
assert.equal(call(1,'bid',{seat:0,rev:0}).state.bid,1)
assert.ok(call(1,'sell',{rev:1}).error)
assert.equal(call(2,'bid',{seat:1,rev:1}).state.bid,2)
assert.equal(call(0,'sell',{rev:2}).state.log.length,1)
assert.equal(call(2,'sync').state.teams[1].money,98)
assert.ok(call(1,'reset',{rev:3}).error)
assert.equal(call(0,'drop',{seat:1}).connected[1],false)
assert.ok(call(2,'sync').error)
assert.equal(call(0,'next',{rev:3}).state.hints.length,1)
assert.ok(call(1,'hint',{rev:4}).error)
assert.equal(call(0,'hint',{rev:4}).state.hints.length,2)
assert.equal(call(1,'sync').state.hints.length,2)
assert.equal(call(0,'hint',{rev:5}).state.hints.length,3)
assert.equal(call(1,'sync').state.hints.length,3)
console.log('PASS: Wi-Fi request handler, capacity, seat ownership, bid steps, budget sync and disconnection')

const duel=(i,type,rest={})=>run({key:'ABC'[i].repeat(26),code:'ZZZZZZZ',type,...rest},i===0)
assert.equal(duel(0,'host').state.duel,true)
assert.equal(duel(1,'join').role,1)
assert.ok(duel(2,'join').error)
assert.equal(duel(0,'sync').state.linked,true)
assert.equal(duel(0,'bid',{rev:1,seat:0}).state.bid,1)
assert.ok(duel(0,'pass',{rev:2,seat:1}).error)
assert.ok(duel(1,'sell',{rev:2}).error)
assert.equal(duel(1,'pass',{rev:2,seat:1}).state.sold,true)
assert.equal(duel(0,'sync').state.teams[0].money,99)
assert.equal(duel(1,'next',{rev:3}).state.turn,1)
assert.equal(duel(0,'drop',{seat:1}).state.linked,false)
assert.equal(duel(2,'join').role,1)
console.log('PASS: Wi-Fi 1v1 room, automatic sale, owner restrictions and seat release')


for(const n of [3,4]){
 const code=n===3?'ZZZZZZ3':'ZZZZZZ4'
 const req=(i,type,rest={})=>run({key:'ABCDE'[i].repeat(26),code,type,...rest},i===0)
 let s=req(0,'host',{players:n,budget:177}).state
 assert.equal(s.teams.length,n)
 assert.equal(s.budget,177)
 for(let i=1;i<n;i++)assert.equal(req(i,'join').role,i)
 assert.ok(req(n,'join').error)
 s=req(0,'sync').state
 assert.ok(req(1,'configure',{rev:s.rev,seat:2,amount:50}).error)
 assert.ok(req(0,'configure',{rev:s.rev,seat:2,amount:50}).error)
 assert.equal(req(n-1,'join').role,n-1)
 s=req(0,'bid',{rev:s.rev,seat:0,amount:15}).state
 for(let i=1;i<n;i++){
  assert.equal(s.turn,i)
  s=req(i,'pass',{rev:s.rev,seat:i}).state
 }
 assert.equal(s.sold,true)
 assert.equal(s.teams[0].money,162)
 assert.equal(req(0,'drop',{seat:n-1}).state.linked,true)
 assert.ok(req(n-1,'sync').error)
 assert.equal(req(n,'join').role,n-1)
}
console.log('PASS: Wi-Fi 3/4-manager creation, custom budgets, capacity, pass rotation and seat replacement')
