const paths={
help:'<circle cx="12" cy="12" r="9.5"/><path d="M9 9a3 3 0 1 1 5 2.2c-1.4 1-2 1.1-2 2.6m0 3h.01"/>',
invite:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20v-1a5 5 0 0 1 5-5h3a5 5 0 0 1 5 5v1M19 7v7m-3.5-3.5h7"/>',
sound:'<path d="M3 9h4l5-5v16l-5-5H3zM16 8q3 4 0 8m3-11q6 7 0 14"/>',
mute:'<path d="M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6"/>',
copy:'<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M4 16q-1 0-1-2V5q0-2 2-2h9q2 0 2 2"/>',
gavel:'<path d="m9 5 4-4 10 10-4 4zm-4 6 4-4m5 5-10 10-3-3 10-10M12 21h10"/>',
edit:'<path d="m4 16-1 5 5-1L21 7l-4-4zm10-10 4 4"/>',
undo:'<path d="M3 4v7h7M4 10a9 9 0 1 1 1 8"/>',
next:'<path fill="currentColor" d="m5 5 10 7-10 7z"/><path d="M19 5v14"/>',
plus:'<path d="M12 5v14M5 12h14"/>',
bulb:'<path d="M9 17c0-4-4-4-4-9a7 7 0 0 1 14 0c0 5-4 5-4 9zm1 3h4m-3 2h2"/>',
clock:'<path d="M3 4v6h6M4 9a9 9 0 1 1 0 7m8-9v6l4 2"/>',
close:'<path d="m5 5 14 14M19 5 5 19"/>',
users:'<circle cx="9" cy="8" r="3"/><path d="M2 20v-1a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v1M16 5q6 3 0 6m2 4q4 0 4 5"/>',
cup:'<path d="M6 3h12v6Q18 16 12 16T6 9ZM6 5H2q0 8 5 7M18 5h4q0 8-5 7m-5 4v5m-5 0h10"/>',
pitch:'<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M12 5v14M2 10h3v4H2m20-4h-3v4h3"/><circle cx="12" cy="12" r="3"/>',
wallet:'<rect x="3" y="6" width="18" height="14" rx="2"/><path d="M3 10V5l13-3v4m5 5h-5v4h5"/>'
}
function icon(k){return '<svg class="ico" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round" stroke-linecap="round" fill="none" aria-hidden="true">'+paths[k]+'</svg>'}
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
function crest(i){
 return `<svg class="crest" viewBox="0 0 50 54" aria-hidden="true"><path d="M25 2 46 9 44 31Q42 42 25 51 8 42 6 31L4 9Z" fill="var(--team)" stroke="var(--team)" stroke-width="2"/><path d="M25 5 43 11 41 30Q39 40 25 47 11 40 9 30L7 11Z" fill="#151523"/><path fill="var(--team)" d="${i?'M10 14L25 22 40 14 36 22 25 29 14 22ZM14 25 25 32 36 25 32 34 25 40 18 34ZM21 15 25 10 29 15 25 18Z':'M29 8 13 29 23 28 20 42 37 20 27 21Z'}"/></svg>`
}
function shirt(i,filled){
 return `<svg class="shirt" aria-hidden="true" viewBox="0 0 52 45"><path fill="url(#kit${i})" stroke="var(--team)" stroke-width=".9" stroke-linejoin="round" d="M18 3 10 6 2 17 11 23 14 19 13 42H39L38 19 41 23 50 17 42 6 34 3Q26 12 18 3Z"/><path d="M18 3Q26 15 34 3M5 14 13 20M39 20 47 14" stroke="#fff" stroke-opacity=".55" stroke-width="1.6" fill="none"/><path d="M10 7 14 11 14 21 11 23 15 14ZM42 7 38 11 38 21 41 23 37 14Z" fill="#000" opacity=".25"/><path d="M14 38H38M21 10V37M31 10V37" stroke="#fff" stroke-width="3" opacity=".07"/><text x="26" y="31" text-anchor="middle" fill="white" font-family="Arial" font-size="${filled?14:18}" font-weight="900">${filled||'?'}</text></svg>`
}
function side(t,i){
 const roster=t.players.slice(),positions=layout.map((pos,k)=>{
  const j=roster.findIndex(x=>x.pos===pos),p=j<0?null:roster.splice(j,1)[0]
  return `<button class="slot s${k} ${p?'filled':''}" data-act="roster" data-i="${i}" title="${p?esc(p.name)+' · €'+p.price+'M':names[pos]}">${shirt(i,p?.rating)}<span>${p?esc(p.name.split(' ').at(-1)):pos}</span></button>`
 }).join('')
 return `<section class="team t${i}"><div class="identity">${crest(i)}<div><div class="teamname">${esc(t.name)}${ownsTeam(i)?`<button class="edit" aria-label="Rename ${esc(t.name)}" data-i="${i}" data-act="name">${icon('edit')}</button>`:''}</div><small>${icon('users')}${t.players.length} / 11 players</small></div></div>
 <div class="budget"><span>${icon('wallet')}Budget left</span><b>€${t.money}M</b></div>
 <div class="pitch"><svg class="lines" viewBox="0 0 300 400" preserveAspectRatio="none" fill="none" stroke="currentColor" stroke-width="1.3"><defs><linearGradient id="kit${i}" x1=".18" x2=".7" y2="1"><stop stop-color="var(--light)"/><stop offset=".42" stop-color="var(--team)"/><stop offset="1" stop-color="var(--shade)"/></linearGradient></defs><path d="M0 200H300M66 0V63H234V0M110 0V24H190V0M66 400V337H234V400M110 400V376H190V400M115 63Q150 104 185 63M115 337Q150 296 185 337M0 14A14 14 0 0 0 14 0M286 0A14 14 0 0 0 300 14M0 386A14 14 0 0 1 14 400M286 400A14 14 0 0 1 300 386"/><circle cx="150" cy="200" r="44"/><circle cx="150" cy="200" r="2" fill="currentColor"/></svg>${positions}</div>
 <button class="formation" data-act="roster" data-i="${i}">${icon('pitch')} 4-3-3 <span>View squad</span></button></section>`
}
