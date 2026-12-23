const $=s=>document.querySelector(s),modal=$('#modal')
let sound=true,audioCtx,toastTimer,role=-1,state,code,online=false,connected=[false,false]
function notice(msg){$('#toast').textContent=msg;$('#toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),3200)}
function beep(sold){
 if(!sound||!audioCtx)return
 ;(sold?[440,554,659]:[550]).forEach((f,i)=>{
 let a=audioCtx,o=a.createOscillator(),g=a.createGain(),t=a.currentTime+.1*i;o.frequency.value=f;o.connect(g);g.connect(a.destination);g.gain.setValueAtTime(.065,t);g.gain.exponentialRampToValueAtTime(.0001,t+.23);o.start(t);o.stop(t+.24)})
}
function customButton(i,disabled=false){
 return `<button class="customBid" data-act="custom" data-i="${i}" aria-label="Custom bid for ${esc(state.teams[i].name)}" ${disabled?'disabled':''}>${icon('edit')}Custom bid</button>`
}
function editMoney(budget,i){
 const team=state.teams[i],min=budget?11:state.bid+1,max=budget?9999:team.max
 const heading=budget?'Edit budget':'Custom bid'
 const help=budget?'Set the starting budget for both teams. It locks after the first bid or pass.':`<b>${esc(team.name)}</b> · ${state.bid?'Current bid €'+state.bid+'M':'Opening bid €1M'}<br>Enter your total bid in millions. €1M stays reserved for each other open spot.`
 const revision=state.rev
 popup(heading,`<p>${help}</p><form id="moneyForm"><label for="amount">${budget?'Budget per team':'Total bid'} · € millions</label>
 <div class="amountField"><span>€</span><input id="amount" name="amount" required type="number" inputmode="numeric" step="1" min="${min}" max="${max}" value="${budget?state.budget:min}"><span>M</span></div>
 <div class="range">€${min}M minimum · €${max.toLocaleString('en-US')}M maximum</div>
 <div id="moneyError" role="alert"></div><button class="yellow" type="submit" id="placeAmount"></button></form>`)
 const field=$('#amount'),submit=$('#placeAmount')
 field.oninput=()=>{
  const valid=field.validity.valid&&Number.isSafeInteger(field.valueAsNumber)
  submit.disabled=!valid
  submit.textContent=(budget?'Save budget':'Place bid')+(valid?' · €'+field.valueAsNumber+'M':'')
 }
 field.oninput();field.select()
 $('#moneyForm').onsubmit=e=>{
  e.preventDefault()
  if(state.rev!==revision){$('#moneyError').textContent='The room changed. Close this window and check the latest bid.';submit.disabled=true;return}
  if(!field.validity.valid||submit.disabled)return
  modal.close()
  send(budget?'budget':'bid',budget?undefined:i,undefined,field.valueAsNumber)
 }
}
function offer(t,i){
 const {bid,lead}=state
 let why=!t.open?'Position filled':lead===i?'Leading':t.max<=bid?'Limit reached':''
 return `<div class="manualOffer t${i}"><button data-act="bid" data-i="${i}" class="offer" ${why?'disabled':''}><span>${esc(t.name)}</span> ${why?'<b>'+why+'</b>':'<b>+ €1M</b>'}</button>${customButton(i,!!why||t.max<=bid+1)}</div>`
}
function clues(hints,host){
 const titles=['Hard','Football','Achievement']
 const cards=titles.map((title,i)=>{
  if(i<hints.length)return `<div class="hint"><div class="bulb">${icon(['bulb','pitch','cup'][i])}</div><div><label>Hint ${i+1} · ${title}</label><p>${esc(hints[i])}</p></div></div>`
  const ready=i===hints.length&&host
  return `<button class="covered" ${ready?'data-act="hint"':'disabled'}>${icon(i===1?'pitch':'cup')}<span>Hint ${i+1} · ${title}</span><b>${ready?'Reveal':host?'Locked':'Host reveals'}</b></button>`
 }).join('')
 return '<div class="hints" aria-live="polite">'+cards+'</div>'
}
function ownsTeam(i){
 return role===-1?(!state.duel||!state.linked||i===0):role===i
}
function duelControls(){
 const {turn,teams,sold,bid,passed,done,linked}=state
 if(done)return role===-1?'<button class="yellow wide" data-act="reset">Play again</button>':'<p class="wait">Auction complete</p>'
 if(sold)return '<button class="yellow wide" data-act="next">'+icon('next')+'Next player</button>'
 const team=esc(teams[turn].name),solo=!teams[1-turn].open
 const mine=ownsTeam(turn)
 const message=mine?(linked?'Your turn · '+team:team+' to bid'):'Waiting for '+team
 const note=solo?'Only '+team+' needs this position.':passed!=null?'First manager passed. Pass again to draw a new player.':bid?'Pass to sell to '+esc(teams[1-turn].name)+' for €'+bid+'M.':'Open at €1M or set a higher bid. Two passes draw another player.'
 return `<div class="duel t${turn}"><div role="status">${message}</div>
 <div class="offers"><button class="yellow" data-act="bid" data-i="${turn}" ${mine?'':'disabled'}>${solo||passed!=null?'Sign for':bid?'Raise to':'Bid'} €${bid+1}M</button>
 ${solo||passed!=null?'':customButton(turn,!mine||teams[turn].max<=bid+1)}
 ${solo?'':`<button class="pass" data-act="pass" data-i="${turn}" ${mine?'':'disabled'}>Pass</button>`}</div><p>${note}</p></div>`
}
function center(){
 let {teams,sold,lot,pos,hints,bid,lead,log,done}=state,win=log.at(-1),host=role<0
 let diff=teams[0].score-teams[1].score
 let result=done?`<div class="result">${icon('cup')}<strong>${diff?esc(teams[diff>0?0:1].name)+' wins!':'A draw!'}</strong><div>${teams.map((t,i)=>`<p class="t${i}">${esc(t.name)} <b>${t.score} pts</b></p>`).join('')}</div></div>`:''
 return `<section class="lot"><div class="photo ${sold?'revealed':''}"><span class="number">LOT ${String(lot).padStart(2,'0')} <em>/ 22</em></span>
 ${host&&!sold&&!state.duel?`<button class="skip" data-act="skip" ${bid?'disabled':''} title="Draw a different player in this position">Skip ${icon('next')}</button>`:''}
 ${sold?`<div class="reveal"><label>SOLD · ${win.rating} OVR</label><strong>${esc(win.name)}</strong></div>`:'<div class="mystery">?</div>'}
 <div class="position">${names[pos]}</div></div>
 <div class="deck">${done?result:clues(hints,host||state.duel)}
 <div class="value"><div><label>${sold?'Sold to '+esc(teams[lead].name):bid?'Current bid':'Opening bid'}</label><strong>€${bid||1}M</strong>${bid&&!sold?`<span class="t${lead}">${esc(teams[lead].name)} leads</span>`:''}</div></div>
 ${!sold?`<div class="mobileMoney">${teams.map((t,i)=>'<span class="t'+i+'">'+esc(t.name)+' · €'+t.money+'M</span>').join('')}</div>`:''}
 ${!sold&&!state.duel?`<div class="offers">${host?teams.map(offer).join(''):offer(teams[role],role)}</div>`:''}
 ${state.duel?duelControls():host?`<div class="sell"><button class="square" title="${sold?'Reverse sale':'Undo last bid'}" aria-label="${sold?'Reverse sale':'Undo last bid'}" data-act="undo" ${bid?'':'disabled'}>${icon('undo')}</button><button class="yellow" data-act="${done?'reset':sold?'next':'sell'}" ${bid?'':'disabled'}>${icon(done?'cup':sold?'next':'gavel')}${done?'Play again':sold?'Next player':'Sell player'}</button></div>`:`<p class="wait">${done?'Auction complete':online?'Waiting for the auctioneer':'Reconnecting…'}</p>`}
 </div></section>`
}
function render(s){
 if(state&&s.rev>state.rev&&(s.sold!==state.sold||s.bid>state.bid))beep(s.sold)
 state=s
 $('#editBudget').hidden=role!==-1||s.started
 $('#code').textContent=code
 $('#invite').hidden=false
 $('#sound').innerHTML=icon(sound?'sound':'mute')
 $('#role').innerHTML=role===-1?`<button class="mode" data-act="mode" title="Switch game mode">${icon(s.duel?'users':'gavel')}${s.duel?'1v1':'Auctioneer'} ▾</button>`:icon('users')+esc(s.teams[role].name)
 $('#invite').innerHTML=icon(role<0?'invite':'close')+(role<0?(s.duel?'Invite friend':'Invite friends'):'Leave room')
 $('.join').hidden=role!==-1
 $('#arena').innerHTML=side(s.teams[0],0)+center()+side(s.teams[1],1)
 $('#bottom').innerHTML=`<button data-act="history">${icon('clock')}Auction history <small>${s.log.length}</small></button>${role===-1?'<button data-act="reset">'+icon('undo')+'New auction</button>':''}`
}
function popup(title,body){
 modal.innerHTML='<div class="dialogtop"><h2>'+title+'</h2><button class="plain" aria-label="Close" data-act="close">'+icon('close')+'</button></div>'+body
 if(!modal.open)modal.showModal()
 modal.querySelector('input:not([readonly])')?.focus()
}
function list(i){
 let all=i===undefined,rows=state.log.filter(p=>all||p.seat===i)
 popup(all?'Auction history':esc(state.teams[i].name),`<p>${all?rows.length+' of 22 players sold':rows.length+' / 11 players · '+state.teams[i].score+' points · €'+state.teams[i].money+'M left'}</p>`+
 (rows.length?rows.slice().reverse().map(p=>`<div class="item t${p.seat}"><b>${p.pos}</b><div>${esc(p.name)}<small>${esc(state.teams[p.seat].name)} · ${p.rating} OVR</small></div>€${p.price}M</div>`).join(''):'<p>Signings will appear here after the first sale.</p>'))
}
function rename(i){
 popup('Team name',`<form id="nameform"><input required maxlength="18" aria-label="Team name" value="${esc(state.teams[i].name)}"><button class="yellow">Save name</button></form>`)
 $('#nameform input').select()
 $('#nameform').onsubmit=e=>{e.preventDefault();send('name',i,$('#nameform input').value);modal.close()}
}
function confirmAction(title,msg,button,go){
 popup(title,'<p>'+msg+'</p><button class="yellow" id="confirm">'+button+'</button>')
 $('#confirm').onclick=()=>{modal.close();go()}
}
async function copy(v){
 try{await navigator.clipboard.writeText(v);notice('Copied to clipboard')}
 catch{let el=document.createElement('textarea');el.value=v;(modal.open?modal:document.body).append(el);el.select();let ok=document.execCommand('copy');el.remove();if(ok)notice('Copied to clipboard');else popup('Copy manually','<input readonly value="'+esc(v)+'">')}
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button[data-act]');if(!b)return
 try{audioCtx??=new AudioContext();audioCtx.resume()}catch{}
 let a=b.dataset.act,i=Number(b.dataset.i)
 switch(a){
 case 'custom':editMoney(false,i);break
 case 'setBudget':editMoney(true);break
 case 'mode':{
  const target=state.duel?'Auctioneer':'1v1'
  const explanation=state.duel?'Run the auction for two other managers. You control hints and sales.':'Play against one friend. Take turns bidding or passing. The game handles sales.'
  confirmAction('Switch to '+target+'?',explanation+' This starts a fresh auction with €'+state.budget+'M per team.','Switch to '+target,()=>send('mode'))
  break
 }
 case 'help':popup('How to play',`<p><b>1v1.</b> Share a screen and take turns, or tap Invite friend. Once connected, the room owner manages the first team and the guest manages the second. Either manager can reveal hints.</p>
 <p><b>Automatic sales.</b> Take turns bidding or passing. Pass after a bid and your opponent signs the player. Pass twice before bidding to draw a replacement. If just one side needs this position, it signs the player for €1M. If you can’t afford a raise, the other team wins the bid.</p>
 <p><b>Auctioneer mode.</b> Tap the mode beside Auction room to switch. A third person runs the auction for two managers and controls hints and sales.</p>
 <p><b>Build a 4-3-3.</b> Every player is rated 81 or higher. Sign one goalkeeper, four defenders, three midfielders and three forwards.</p>
 <p><b>Starting budget.</b> The room owner can use Edit budget before the first bid or pass. Both teams start with €${state?.budget??100}M each.</p>
 <p><b>Three hints per player.</b> Start with the hard clue. Reveal the football clue, then the achievement, even during bidding. The sale uncovers the player and all three hints.</p>
 <p><b>Bidding.</b> Raise by €1M or tap Custom bid and enter the full price in millions. Enter 15 to bid €15M. Each other open spot needs €1M in reserve.</p>
 <p><b>Auctioneer controls.</b> Skip draws another player before bidding. Undo takes back a bid or reverses the latest sale before the next lot. Sell player locks the price and reveals the signing.</p>
 <p><b>Highest XI total wins.</b> Ratings are our estimates of peak ability. Equal totals mean a draw. Tap any shirt to see a squad.</p>`);break
 case 'sound':sound=!sound;$('#sound').innerHTML=icon(sound?'sound':'mute');if(sound)beep(false);notice(sound?'Sound on':'Sound off');break
 case 'name':rename(i);break
 case 'history':list();break
 case 'roster':list(i);break
 case 'close':modal.close();break
 case 'reset':confirmAction('New auction?','This clears both lineups and restores €'+state.budget+'M per team. You can edit the budget again before the first bid. Managers keep their seats.','Start new auction',()=>send('reset'));break
 case 'undo':if(state.sold)confirmAction('Reverse this sale?','Refund the fee and return to the last bid. The player’s identity has already been shown.','Reverse sale',()=>send('undo'));else send('undo');break
 case 'invite':if(role<0)invite();else confirmAction('Leave room?','You can rejoin using the same code while the host is online.','Leave room',leave);break
 case 'copy':if($('#code').textContent==='—'){joinBox();break}copy(code);if(role<0)invite();break
 case 'join':joinBox();break
 default:send(a,i)
 }
})
