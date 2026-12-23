import assert from 'node:assert/strict'
import {action,view,fresh,layout} from './dist/engine.mjs'

const roleFor=i=>i===0?-1:i
function setup(n,budget){
 const g=fresh(undefined,true)
 assert.equal(action(g,-1,{type:'configure',seat:n,amount:budget,rev:0}),undefined)
 return g
}
function move(g,type,seat,amount,role=roleFor(seat??0)){
 return action(g,role,{type,seat,amount,rev:g.revision})
}
for(const n of [2,3,4]){
 let g=fresh(undefined,true)
 for(const count of [0,1,5,2.5,'4',null]){
  assert.ok(move(g,'configure',count,100,-1))
  assert.equal(g.revision,0)
 }
 for(const budget of [0,10,10000,11.5,'100',null]){
  assert.ok(move(g,'configure',n,budget,-1))
  assert.equal(g.revision,0)
 }
 assert.ok(move(g,'configure',n,100,1))
 g=setup(n,150)
 assert.equal(g.order.length,n*11)
 assert.equal(view(g).teams.length,n)
 assert.ok(view(g).teams.every(t=>t.money===150))
 assert.equal(g.teams.length,new Set(g.teams).size)
 g.linked=true
 assert.ok(move(g,'configure',n,100,-1))
 assert.ok(move(g,'name',n-1,undefined,-1))
 assert.ok(action(g,roleFor(n-1),{type:'name',seat:n-1,name:g.teams[0].toUpperCase(),rev:g.revision}))
 assert.equal(action(g,roleFor(n-1),{type:'name',seat:n-1,name:'Last team',rev:g.revision}),undefined)
 assert.ok(move(g,'bid',1,1,1)) // out of turn
 const first=g.bags.GK[0][1]
 for(let i=0;i<n;i++){
  assert.equal(view(g).turn,i)
  assert.equal(move(g,'pass',i),undefined)
 }
 assert.notEqual(g.bags.GK[0][1],first)
 assert.equal(view(g).turn,1)
 assert.deepEqual(view(g).passed,[])
 assert.ok(move(g,'budget',0,200,-1))
 assert.equal(move(g,'bid',1,15),undefined)
 for(let i=2;i<n;i++){
  assert.equal(view(g).turn,i)
  assert.equal(move(g,'pass',i),undefined)
  assert.equal(view(g).sold,false)
 }
 assert.equal(view(g).turn,0)
 assert.equal(move(g,'bid',0,22),undefined)
 assert.equal(view(g).turn,1)
 assert.equal(move(g,'pass',1),undefined)
 assert.equal(view(g).sold,true)
 assert.equal(view(g).teams[0].money,128)
 assert.equal(view(g).log[0].price,22)
 assert.equal(move(g,'reset'),undefined)
 assert.equal(view(g).budget,150)
 assert.equal(view(g).teams.length,n)
 assert.equal(view(g).teams.at(-1).name,'Last team')
 assert.equal(view(g).linked,true)
 assert.equal(view(g).log.length,0)
 assert.equal(move(g,'bid',0,140),undefined)
 assert.equal(view(g).sold,true)
 assert.equal(view(g).teams[0].money,10)
}
for(const n of [3,4]){
 for(let trial=0;trial<150;trial++){
  const budget=[11,50,100,173,9999][trial%5]
  let g=setup(n,budget);g.linked=true
  for(let lot=0;lot<11*n;lot++){
   assert.equal(view(g).lot,lot+1)
   assert.equal(view(g).hints.length,1)
   // Draw another player occasionally when every eligible manager passes.
   if(trial%2&&lot%3===0){
    const eligible=view(g).teams.filter(t=>t.open).length
    if(eligible>1){
     const original=g.bags[view(g).pos][0][1]
     for(let i=0;i<eligible;i++)assert.equal(move(g,'pass',view(g).turn),undefined)
     assert.notEqual(g.bags[view(g).pos][0][1],original)
    }
   }
   let steps=0
   while(!g.sold){
    const s=view(g),i=s.turn
    assert.ok(Number.isInteger(i)&&i>=0&&i<n)
    assert.ok(s.teams[i].open&&s.teams[i].max>s.bid&&!s.passed.includes(i)&&s.lead!==i)
    assert.ok(steps++<100)
    const type=s.bid&&Math.random()<.35?'pass':'bid'
    const others=s.teams.filter((t,j)=>j!==i&&t.open&&!s.passed.includes(j))
    const price=!s.bid&&!others.length?1:Math.min(s.teams[i].max,s.bid+1+Math.floor(Math.random()*10))
    assert.equal(move(g,type,i,price),undefined)
    assert.ok(view(g).teams.every(t=>t.money>=11-t.players.length))
    // Ensure serializing the room between requests doesn't lose the turn.
    g=JSON.parse(JSON.stringify(g))
   }
   assert.equal(view(g).log.length,lot+1)
   if(lot<11*n-1)assert.equal(move(g,'next'),undefined)
  }
  assert.ok(view(g).done)
  assert.equal(new Set(g.log.map(x=>x.name)).size,11*n)
  for(const t of view(g).teams)assert.deepEqual(t.players.map(p=>p.pos).sort(),layout.slice().sort())
  assert.ok(move(g,'next'))
 }
}
console.log('PASS: 300 complete 3/4-manager games, 11,550 sales, budgets, turn rotation, all-pass redraws, no duplicates, valid XIs and rematches')
