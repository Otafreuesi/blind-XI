const layout=['LW','ST','RW','CM','CM','CM','LB','CB','CB','RB','GK']
const names={GK:'Goalkeeper',RB:'Right back',LB:'Left back',CB:'Centre back',CM:'Midfielder',RW:'Right winger',LW:'Left winger',ST:'Striker'}
function shuffled(a){
 a=a.slice()
 for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
 return a
}
const byName=new Map(pool.map(p=>[p[1],p]))
const byPos=Object.fromEntries(Object.keys(names).map(pos=>[pos,pool.filter(p=>p[0]===pos)]))
function scheduled(g){
 const counts={}
 return g.order.map((pos,n)=>{
  if(n<g.log.length)return byName.get(g.log[n].name)||[pos,g.log[n].name,g.log[n].rating]
  const idx=counts[pos]||0
  counts[pos]=idx+1
  return g.bags[pos][idx]
 })
}
function balanced(players){
 const groups={legend:0,great:0,solid:0}
 let modern=0
 for(const p of players){
  if(!p||p[2]<=80)return false
  groups[p[7]]++
  if(p[6]==='modern')modern++
 }
 return modern>=8&&modern<=14&&groups.legend>=5&&groups.legend<=12&&groups.great>=5&&groups.solid>=2
}
function fresh(teams=['Team Alpha','Team Bravo'],duel=false,budget=100){
 const g={teams,bags:{},order:[],log:[],bids:[],sold:false,revision:0,revealed:1,legacy:false,duel,linked:false,passed:null,opener:0,budget,started:false}
 // Randomise within each position, then check the actual 22 lots, not the full pool.
 for(let trial=0;trial<600;trial++){
  for(let pos in names)g.bags[pos]=shuffled(byPos[pos])
  g.order=['GK',...shuffled(layout.slice(0,-1)),...shuffled(layout)]
  const picks=scheduled(g)
  if(!balanced(picks))continue
  if(trial<100&&[picks.slice(0,11),picks.slice(11)].some(half=>
    !['legend','great','solid'].every(k=>half.some(p=>p[7]===k))))continue
  return g
 }
 // A fixed, balanced reserve pool also works when randomness is unavailable.
 const reserve=['Gianluigi Buffon','Jordan Pickford','Cafu','Achraf Hakimi','Theo Hernández','Patrice Evra',
  'William Saliba','Paolo Maldini','Pepe','Harry Maguire','Rodri','Luka Modrić','Jude Bellingham',
  'Andrea Pirlo','James Ward-Prowse','Marouane Fellaini','Pelé','Erling Haaland','Lamine Yamal',
  'Theo Walcott','Vinícius Júnior','Ronaldinho']
 for(let b of Object.values(g.bags))b.sort((a,b)=>Number(reserve.includes(b[1]))-Number(reserve.includes(a[1])))
 return g
}
// Keep completed transactions in saved rooms. Replace ineligible unsold lots
// before exposing any hints, and never transfer bids to a different player.
function upgradeAuction(g){
 if(g.budget!==undefined)return false
 g.budget=100
 g.started=!!(g.log.length||g.bids.length||g.passed!=null)
 g.bids=g.bids.map((seat,i)=>({seat,price:i+1}))
 const current=g.order[g.log.length-Number(g.sold)]
 const previous=g.bags[current][0]
 if(!g.sold&&!byName.has(previous[1])){
  g.bids=[];g.passed=null;g.revealed=1
 }
 const excluded=new Set(g.log.map(p=>p.name))
 for(const pos in names){
  const remaining=g.bags[pos].filter(p=>byName.has(p[1])&&!excluded.has(p[1])).map(p=>byName.get(p[1]))
  const extras=byPos[pos].filter(p=>!excluded.has(p[1])&&!remaining.includes(p))
  g.bags[pos]=remaining.concat(shuffled(extras))
 }
 if(g.sold)g.bags[current].unshift(previous)
 g.legacy=g.log.some(p=>p.rating<=80)
 g.revision++
 return true
}
function redraw(g,pos){
 const picks=scheduled(g),n=g.log.length,b=g.bags[pos]
 const slots=g.order.slice(n).filter(p=>p===pos).length
 // Try unused reserves first. Rotate the skipped card to the bottom.
 for(let k=slots;k<b.length;k++){
  picks[n]=b[k]
  if(!g.legacy&&!balanced(picks))continue
  const [replacement]=b.splice(k,1)
  b.push(b[0]);b[0]=replacement
  return
 }
 if(slots>1){b.splice(slots-1,0,b.shift());return}
 // On a late skip it can be impossible to match the opening distribution
 // exactly. Keep every tier and both eras represented without blocking play.
 for(let min=3;min>0;min--){
  for(let k=1;k<b.length;k++){
   picks[n]=b[k]
   if(!['classic','modern'].every(era=>picks.filter(p=>p[6]===era).length>=2*min))continue
   if(!['legend','great','solid'].every(tier=>picks.filter(p=>p[7]===tier).length>=Math.min(min,tier==='solid'?1:3)))continue
   const [replacement]=b.splice(k,1)
   b.push(b[0]);b[0]=replacement
   return
  }
 }
 b.push(b.shift())
}
function view(g){
 const count=g.log.length, index=count-Number(g.sold),pos=g.order[index]
 const p=g.bags[pos][0]
 let teams=g.teams.map((name,i)=>{
  const players=g.log.filter(x=>x.seat===i)
  const money=g.budget-players.reduce((t,x)=>t+x.price,0)
  const open=players.filter(x=>x.pos===pos).length<layout.filter(y=>y===pos).length
  return {name,players,money,open,max:money-10+players.length,score:players.reduce((t,x)=>t+x.rating,0)}
 })
 const lead=g.bids.at(-1)?.seat
 const turn=!g.duel||g.sold?null:g.bids.length?1-lead:g.passed!=null?1-g.passed:teams[g.opener].open?g.opener:1-g.opener
 return {teams,budget:g.budget,started:g.started,duel:!!g.duel,linked:!!g.linked,turn,passed:g.passed??null,log:g.log,sold:g.sold,lot:index+1,pos,hints:p.slice(3,3+(g.sold?3:g.revealed)),bid:g.bids.at(-1)?.price??0,lead,rev:g.revision,done:count===22}
}
function settle(g,pos){
 const [,name,rating]=g.bags[pos][0]
 g.log.push({pos,name,rating,...g.bids.at(-1)})
 g.sold=true;g.revealed=3
}
function action(g,role,m){
 if(!m||!['bid','name','undo','sell','next','skip','reset','hint','pass','mode','budget'].includes(m.type))return 'Unknown action'
 if(m.type==='budget'&&role!==-1)return 'Only the room owner can set the budget.'
 if(g.duel){
  if(![-1,1].includes(role)||['sell','skip','undo'].includes(m.type))return 'The game runs this auction.'
  if(role!==-1&&['reset','mode'].includes(m.type))return 'Only the room owner can restart.'
  if(['name','bid','pass'].includes(m.type)&&((role===1&&m.seat!==1)||(role===-1&&g.linked&&m.seat!==0)))return 'That is your opponent’s team.'
 }else{
  if(m.type==='pass')return 'Passing is available in 1v1.'
  if(role!==-1&&(!['bid','name'].includes(m.type)||m.seat!==role))return 'Only the auctioneer can do that.'
 }
 if(m.rev!==g.revision)return 'The auction changed. Check the latest bid.'
 const s=view(g),t=s.teams[m.seat]
 if(['name','bid','pass'].includes(m.type)&&![0,1].includes(m.seat))return 'Choose a team.'
 if(g.duel&&['bid','pass'].includes(m.type)&&m.seat!==s.turn)return 'Wait for your turn.'
 if(m.type==='budget'){
  if(g.started)return 'Start a new auction to change the budget.'
  if(!Number.isSafeInteger(m.amount)||m.amount<11||m.amount>9999)return 'Choose a whole amount from €11M to €9,999M.'
  g.budget=m.amount
 }else if(m.type==='name'){
  let n=String(m.name||'').trim().replace(/\s+/g,' ')
  if(!n||n.length>18||n.toLowerCase()===g.teams[1-m.seat].toLowerCase())return 'Choose a distinct name of 1–18 characters.'
  g.teams[m.seat]=n
 }else if(m.type==='reset'||m.type==='mode'){
  const change=m.type==='mode'
  Object.assign(g,fresh(g.teams,change?!g.duel:!!g.duel,g.budget),{revision:g.revision,linked:!change&&!!g.linked})
 }else if(m.type==='undo'){
  if(g.sold){
   const last=g.log.pop();g.sold=false
   if(last.rating<=80){g.bags[s.pos].shift();g.bids=[];g.revealed=1}
  }
  else if(g.bids.length)g.bids.pop()
  else return 'No bids to undo.'
 }else if(m.type==='next'){
  if(!s.sold||s.done)return 'Finish this lot first.'
  g.bags[s.pos].shift();g.sold=false;g.bids=[];g.revealed=1
  g.passed=null;g.opener=g.log.length%2
 }else if(s.sold)return 'This player has been sold.'
 else if(m.type==='hint'){
  if(g.revealed>=3)return 'All three hints are visible.'
  g.revealed++
 }
 else if(m.type==='pass'){
  if(s.bid)settle(g,s.pos)
  else if(!s.teams[1-m.seat].open)return 'Only your team needs this position.'
  else if(g.passed!=null){
   redraw(g,s.pos);g.revealed=1;g.passed=null;g.opener=1-g.opener
  }else g.passed=m.seat
 }
 else if(m.type==='bid'){
  if(!t.open)return 'Position filled.'
  if(t.max<=s.bid)return 'Reserve €1M for each remaining spot.'
  if(m.seat===s.lead)return 'Already leading.'
  const price=m.amount===undefined?s.bid+1:m.amount
  if(!Number.isSafeInteger(price)||price<=s.bid)return 'Bid at least €'+(s.bid+1)+'M in whole millions.'
  if(price>t.max)return 'Maximum bid €'+t.max+'M. Keep €1M for each remaining spot.'
  if(g.duel&&(!s.teams[1-m.seat].open||g.passed!=null)&&price!==1)return 'An uncontested player costs €1M.'
  g.bids.push({seat:m.seat,price})
  const opponent=s.teams[1-m.seat]
  if(g.duel&&(g.passed!=null||!opponent.open||opponent.max<=price))settle(g,s.pos)
 }else if(m.type==='sell'){
  if(!s.bid)return 'Enter a bid first.'
  settle(g,s.pos)
 }else if(m.type==='skip'){
  if(s.bid)return 'Undo the bids first.'
  const error=redraw(g,s.pos);if(error)return error
  g.revealed=1
 }
 if(m.type==='bid'||m.type==='pass')g.started=true
 g.revision++
}
