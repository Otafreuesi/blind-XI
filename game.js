const layout=['LW','ST','RW','CM','CM','CM','LB','CB','CB','RB','GK']
const names={GK:'Goalkeeper',RB:'Right back',LB:'Left back',CB:'Centre back',CM:'Midfielder',RW:'Right winger',LW:'Left winger',ST:'Striker'}
function shuffled(a){a=a.slice();for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
const byName=new Map(pool.map(p=>[p[1],p]))
const byPos=Object.fromEntries(Object.keys(names).map(pos=>[pos,pool.filter(p=>p[0]===pos)]))
function scheduled(g){
 const counts={},out=[]
 for(let n=0;n<g.order.length;n++){
  if(n<g.log.length){out.push(byName.get(g.log[n].name)||[g.log[n].pos,g.log[n].name,g.log[n].rating]);continue}
  const pos=g.order[n],idx=counts[pos]||0;counts[pos]=idx+1;out.push(g.bags[pos][idx])
 }
 return out
}
function balanced(players,teamCount=2){
 for(let i=0;i<teamCount;i++){
  const squad=players.slice(i*11,(i+1)*11)
  if(squad.length<11||squad.some(p=>!p||p[2]<=80))return false
  const tier=k=>squad.filter(p=>p[7]===k).length
  const modern=squad.filter(p=>p[6]==='modern').length
  if(tier('legend')<1||tier('great')<1||tier('solid')<1||modern<2||modern>9)return false
 }
 return true
}
function fresh(teams=['Team Alpha','Team Bravo'],duel=false,budget=100){
 teams=teams.slice(0,4);if(teams.length<2)teams=['Team Alpha','Team Bravo']
 const g={teams,bags:{},order:[],log:[],bids:[],sold:false,revision:0,revealed:1,legacy:false,duel,linked:false,passed:[],opener:0,turn:0,budget,started:false}
 for(let trial=0;trial<1000;trial++){
  for(const pos in names)g.bags[pos]=shuffled(byPos[pos])
  g.order=[]
  for(let i=0;i<teams.length;i++)g.order.push('GK',...shuffled(layout.slice(0,-1)))
  const picks=scheduled(g)
  if(balanced(picks,teams.length))return g
 }
 // Deterministic fallback keeps the game playable if a random sample is unbalanced.
 for(const pos in names)g.bags[pos].sort((a,b)=>Number(a[7]==='solid')-Number(b[7]==='solid'))
 return g
}
function upgradeAuction(g){
 let changed=false
 if(g.budget===undefined){g.budget=100;g.started=!!(g.log.length||g.bids.length||g.passed?.length);changed=true}
 if(!Array.isArray(g.passed))g.passed=g.passed==null?[]:[g.passed]
 if(!Array.isArray(g.teams)||g.teams.length<2)g.teams=['Team Alpha','Team Bravo']
 if(!g.order||g.order.length!==g.teams.length*11){g.order=Array.from({length:g.teams.length},(_,i)=>['GK',...shuffled(layout.slice(0,-1))]).flat();changed=true}
 if(g.turn===undefined){g.turn=g.opener||0;changed=true}
 if(g.bids.length&&typeof g.bids[0]==='number'){g.bids=g.bids.map((seat,i)=>({seat,price:i+1}));changed=true}
 if(changed)g.revision++
 return changed
}
function redraw(g,pos){
 const picks=scheduled(g),n=g.log.length,b=g.bags[pos]
 for(let k=1;k<b.length;k++){
  picks[n]=b[k]
  if(g.legacy||balanced(picks,g.teams.length)){
   const [replacement]=b.splice(k,1);b.push(b[0]);b[0]=replacement;return
  }
 }
 b.push(b.shift())
}
function view(g){
 const count=g.log.length,index=count-Number(g.sold),done=count===g.order.length,pos=done?null:g.order[index],p=done?null:g.bags[pos][0]
 const teams=g.teams.map((name,i)=>{
  const players=g.log.filter(x=>x.seat===i),money=g.budget-players.reduce((t,x)=>t+x.price,0)
  const open=players.filter(x=>x.pos===pos).length<layout.filter(y=>y===pos).length
  return {name,players,money,open,max:money-10+players.length,score:players.reduce((t,x)=>t+x.rating,0)}
 })
 const lead=g.bids.at(-1)?.seat??null
 const active=teams.map((t,i)=>i).filter(i=>teams[i].open&&!g.passed.includes(i)&&i!==lead)
 let turn=g.turn
 if(lead!==null&&active.length===0)turn=null
 else if(lead===null&&active.length===0)turn=null
 return {teams,budget:g.budget,started:g.started,duel:!!g.duel,linked:!!g.linked,turn,passed:g.passed.slice(),log:g.log,sold:g.sold,lot:index+1,pos,hints:p?p.slice(3,3+(g.sold?3:g.revealed)):[],bid:g.bids.at(-1)?.price??0,lead,rev:g.revision,done,total:g.order.length}
}
function settle(g,pos){
 const [,name,rating]=g.bags[pos][0]
 g.log.push({pos,name,rating,...g.bids.at(-1)})
 g.sold=true;g.revealed=3
}
function nextEligible(g,from){
 const s=view(g),n=g.teams.length
 for(let step=1;step<=n;step++){const i=(from+step)%n;if(s.teams[i]?.open&&!g.passed.includes(i)&&i!==s.lead)return i}
 return null
}
function action(g,role,m){
 if(!m||!['bid','name','undo','sell','next','skip','reset','hint','pass','mode','budget'].includes(m.type))return 'Unknown action'
 upgradeAuction(g)
 const n=g.teams.length,participant=!!g.duel
 if(m.type==='budget'&&role!==-1)return 'Only the room owner can set the budget.'
 if(participant){
  if(![-1,...Array.from({length:n-1},(_,i)=>i+1)].includes(role))return 'You are not a player in this room.'
  if(['sell','skip','undo'].includes(m.type))return 'Players manage the auction through their turns.'
  if(role!==-1&&['reset','mode','budget'].includes(m.type))return 'Only the room owner can do that.'
  if(['name','bid','pass'].includes(m.type)&&m.seat!==(role===-1?0:role))return 'That is another player’s team.'
 }else{
  if(role!==-1&&(!['bid','name'].includes(m.type)||m.seat!==role))return 'Only the auctioneer can do that.'
  if(m.type==='pass')return 'Passing is available in player rooms.'
 }
 if(m.rev!==g.revision)return 'The auction changed. Check the latest bid.'
 const s=view(g),seat=m.seat,t=s.teams[seat]
 if(['name','bid','pass'].includes(m.type)&&(!Number.isInteger(seat)||seat<0||seat>=n))return 'Choose a team.'
 if(participant&&['bid','pass'].includes(m.type)&&seat!==s.turn)return 'Wait for your turn.'
 if(m.type==='budget'){
  if(g.started||g.log.length||g.bids.length||g.passed.length)return 'Start a new auction to change the budget.'
  if(!Number.isSafeInteger(m.amount)||m.amount<11||m.amount>9999)return 'Choose a whole amount from €11M to €9,999M.'
  g.budget=m.amount
 }else if(m.type==='name'){
  let name=String(m.name||'').trim().replace(/\\s+/g,' ')
  if(!name||name.length>18||g.teams.some((x,i)=>i!==seat&&x.toLowerCase()===name.toLowerCase()))return 'Choose a distinct name of 1–18 characters.'
  g.teams[seat]=name
 }else if(m.type==='reset'||m.type==='mode'){
  const change=m.type==='mode',teams=change&&!g.duel?['Team Alpha','Team Bravo']:g.teams.slice()
  Object.assign(g,fresh(teams,change?!g.duel:!!g.duel,g.budget),{revision:g.revision,linked:!change&&!!g.linked})
 }else if(m.type==='undo'){
  if(g.sold){g.log.pop();g.sold=false;g.passed=[];g.turn=g.log.length%n;g.bids=[];g.revealed=3}
  else if(g.bids.length){g.bids.pop();g.passed=[];g.turn=g.bids.at(-1)?.seat===undefined?g.opener:(g.bids.at(-1).seat+1)%n}
  else return 'No bids to undo.'
 }else if(m.type==='next'){
  if(!s.sold||s.done)return 'Finish this lot first.'
  g.bags[s.pos].shift();g.sold=false;g.bids=[];g.revealed=1;g.passed=[];g.opener=g.log.length%n;g.turn=g.opener
 }else if(s.sold)return 'This player has been sold.'
 else if(m.type==='hint'){
  if(g.revealed>=3)return 'All three hints are visible.'
  g.revealed++
 }else if(m.type==='pass'){
  if(g.passed.includes(seat))return 'You have already passed on this player.'
  g.passed.push(seat)
  const lead=g.bids.at(-1)?.seat
  if(lead!==undefined){
   const remaining=g.teams.map((_,i)=>i).filter(i=>i!==lead&&s.teams[i].open&&!g.passed.includes(i))
   if(!remaining.length)settle(g,s.pos)
  }else{
   const remaining=g.teams.map((_,i)=>i).filter(i=>s.teams[i].open&&!g.passed.includes(i))
   if(!remaining.length){redraw(g,s.pos);g.revealed=1;g.passed=[];g.turn=(g.opener+1)%n;g.opener=g.turn}
  }
  if(!g.sold&&g.teams.some((x,i)=>x.open&&!g.passed.includes(i)))g.turn=nextEligible(g,seat)
 }else if(m.type==='bid'){
  if(!t.open)return 'Position filled.'
  if(s.lead===seat)return 'Already leading.'
  if(t.max<=s.bid)return 'Reserve €1M for each remaining spot.'
  const price=m.amount===undefined?s.bid+1:m.amount
  if(!Number.isSafeInteger(price)||price<=s.bid)return 'Bid at least €'+(s.bid+1)+'M in whole millions.'
  if(price>t.max)return 'Maximum bid €'+t.max+'M. Keep €1M for each remaining spot.'
  if(g.passed.includes(seat))return 'You have already passed on this player.'
  g.bids.push({seat,price});g.started=true
  const remaining=g.teams.map((_,i)=>i).filter(i=>i!==seat&&s.teams[i].open&&!g.passed.includes(i))
  if(!remaining.length)settle(g,s.pos)
  else g.turn=nextEligible(g,seat)
 }else if(m.type==='sell'){
  if(!s.bid)return 'Enter a bid first.'
  settle(g,s.pos)
 }else if(m.type==='skip'){
  if(s.bid)return 'Undo the bids first.'
  redraw(g,s.pos);g.revealed=1
 }
 if(m.type==='bid'||m.type==='pass')g.started=true
 g.revision++
}
