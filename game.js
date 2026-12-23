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
 const n=players.length/layout.length
 return modern>=4*n&&modern<=7*n&&groups.legend>=Math.ceil(2.5*n)&&groups.legend<=6*n&&groups.great>=Math.ceil(2.5*n)&&groups.solid>=n
}
function fresh(teams=['Team Alpha','Team Bravo'],duel=false,budget=100){
 const g={teams,bags:{},order:[],log:[],bids:[],sold:false,revision:0,revealed:1,legacy:false,duel,linked:false,passed:null,opener:0,cursor:null,budget,started:false}
 // Each manager gets one full formation's worth of lots. Check the actual draw, not the full pool.
 for(let trial=0;trial<600;trial++){
  for(let pos in names)g.bags[pos]=shuffled(byPos[pos])
  g.order=['GK',...shuffled(layout.slice(0,-1)),...Array.from({length:teams.length-1},()=>shuffled(layout)).flat()]
  const picks=scheduled(g)
  if(!balanced(picks))continue
  if(trial<100&&teams.some((_,i)=>
   !['legend','great','solid'].every(k=>picks.slice(i*11,(i+1)*11).some(p=>p[7]===k))))continue
  return g
 }
 // The larger draw has ample reserves and can still play with any valid mix.
 if(teams.length>2)return g
 // A fixed, balanced 1v1 reserve also works when randomness is unavailable.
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
// Old saved 1v1 rooms stored a single passed seat. New rooms keep all
// passes for the current lot, including passes made before the first bid.
function passedSeats(g){
 return Array.isArray(g.passed)?g.passed:g.passed==null?[]:[g.passed]
}
function nextBidder(teams,passed,lead,bid,start){
 for(let offset=0;offset<teams.length;offset++){
  const i=(start+offset)%teams.length
  if(i!==lead&&!passed.includes(i)&&teams[i].open&&teams[i].max>bid)return i
 }
 return null
}
function teamNames(current,count){
 const result=current.slice(0,count)
 const defaults=['Team Alpha','Team Bravo','Team Charlie','Team Delta']
 while(result.length<count){
  const name=defaults.find(name=>!result.some(t=>t.toLowerCase()===name.toLowerCase()))
  result.push(name)
 }
 return result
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
 const bid=g.bids.at(-1)?.price??0,passed=passedSeats(g)
 const start=g.cursor??(lead!==undefined?(lead+1)%teams.length:passed.length?(passed.at(-1)+1)%teams.length:g.opener)
 const turn=!g.duel||g.sold?null:nextBidder(teams,passed,lead,bid,start)
 return {teams,budget:g.budget,started:g.started,duel:!!g.duel,linked:!!g.linked,turn,passed,log:g.log,sold:g.sold,lot:index+1,pos,hints:p.slice(3,3+(g.sold?3:g.revealed)),bid,lead,rev:g.revision,done:count===g.order.length}
}
function settle(g,pos){
 const [,name,rating]=g.bags[pos][0]
 g.log.push({pos,name,rating,...g.bids.at(-1)})
 g.sold=true;g.revealed=3
}
function action(g,role,m){
 if(!m||!['bid','name','undo','sell','next','skip','reset','hint','pass','mode','budget','configure'].includes(m.type))return 'Unknown action'
 if(['budget','configure'].includes(m.type)&&role!==-1)return 'Only the room owner can set the budget.'
 if(g.duel){
  if(!(role===-1||Number.isInteger(role)&&role>0&&role<g.teams.length)||['sell','skip','undo'].includes(m.type))return 'The game runs this auction.'
  if(role!==-1&&['reset','mode'].includes(m.type))return 'Only the room owner can restart.'
  if(['name','bid','pass'].includes(m.type)&&((role>=0&&m.seat!==role)||(role===-1&&g.linked&&m.seat!==0)))return 'That is your opponent’s team.'
 }else{
  if(m.type==='pass')return 'Passing is available in manager mode.'
  if(role!==-1&&(!['bid','name'].includes(m.type)||m.seat!==role))return 'Only the auctioneer can do that.'
 }
 if(m.rev!==g.revision)return 'The auction changed. Check the latest bid.'
 const s=view(g),t=s.teams[m.seat]
 if(['name','bid','pass'].includes(m.type)&&(!Number.isInteger(m.seat)||m.seat<0||m.seat>=g.teams.length))return 'Choose a team.'
 if(g.duel&&['bid','pass'].includes(m.type)&&m.seat!==s.turn)return 'Wait for your turn.'
 if(m.type==='configure'){
  if(!g.duel)return 'Switch to manager mode to host multiple players.'
  if(g.started||g.linked)return 'Configure the room before bidding or inviting managers.'
  if(!Number.isInteger(m.seat)||m.seat<2||m.seat>4)return 'Choose 2, 3 or 4 players.'
  if(!Number.isSafeInteger(m.amount)||m.amount<11||m.amount>9999)return 'Choose a whole amount from €11M to €9,999M.'
  if(m.seat===g.teams.length)g.budget=m.amount
  else Object.assign(g,fresh(teamNames(g.teams,m.seat),true,m.amount),{revision:g.revision})
 }else if(m.type==='budget'){
  if(g.started)return 'Start a new auction to change the budget.'
  if(!Number.isSafeInteger(m.amount)||m.amount<11||m.amount>9999)return 'Choose a whole amount from €11M to €9,999M.'
  g.budget=m.amount
 }else if(m.type==='name'){
  let n=String(m.name||'').trim().replace(/\s+/g,' ')
  if(!n||n.length>18||g.teams.some((name,i)=>i!==m.seat&&name.toLowerCase()===n.toLowerCase()))return 'Choose a distinct name of 1–18 characters.'
  g.teams[m.seat]=n
 }else if(m.type==='reset'||m.type==='mode'){
  const change=m.type==='mode'
  Object.assign(g,fresh(change?g.teams.slice(0,2):g.teams,change?!g.duel:!!g.duel,g.budget),{revision:g.revision,linked:!change&&!!g.linked})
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
  g.passed=null;g.cursor=null;g.opener=g.log.length%g.teams.length
 }else if(s.sold)return 'This player has been sold.'
 else if(m.type==='hint'){
  if(g.revealed>=3)return 'All three hints are visible.'
  g.revealed++
 }
 else if(m.type==='pass'){
  if(!s.bid&&s.teams.filter(team=>team.open).length===1)return 'Only your team needs this position.'
  g.passed=[...s.passed,m.seat]
  g.cursor=(m.seat+1)%g.teams.length
  if(nextBidder(s.teams,g.passed,s.lead,s.bid,g.cursor)===null){
   if(s.bid)settle(g,s.pos)
   else{
    redraw(g,s.pos);g.revealed=1;g.passed=null;g.cursor=null
    g.opener=(g.opener+1)%g.teams.length
   }
  }
 }
 else if(m.type==='bid'){
  if(!t.open)return 'Position filled.'
  if(t.max<=s.bid)return 'Reserve €1M for each remaining spot.'
  if(m.seat===s.lead)return 'Already leading.'
  const price=m.amount===undefined?s.bid+1:m.amount
  if(!Number.isSafeInteger(price)||price<=s.bid)return 'Bid at least €'+(s.bid+1)+'M in whole millions.'
  if(price>t.max)return 'Maximum bid €'+t.max+'M. Keep €1M for each remaining spot.'
  // A sole remaining contender signs at the opening price.
  if(g.duel&&!s.bid&&!s.teams.some((team,i)=>i!==m.seat&&team.open&&!s.passed.includes(i))&&price!==1)return 'An uncontested player costs €1M.'
  g.bids.push({seat:m.seat,price})
  g.cursor=(m.seat+1)%g.teams.length
  if(g.duel&&nextBidder(s.teams,s.passed,m.seat,price,g.cursor)===null)settle(g,s.pos)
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
