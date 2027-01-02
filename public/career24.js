import {HEROES} from './data.js'
import {esc,icon,pic,clock,teams} from './ui.js'
const key='dday24:career'
const historyLimit=50
const heroes=new Map(HEROES.map(h=>[h.id,h]))
const modes=new Map(Object.entries({
 classic:'Cổ điển',fast:'Đấu nhanh',random:'Ngẫu nhiên',mid:'Một đường',custom:'Tùy chỉnh',survival:'Sinh tồn'
}))
const tiers=[[0,'Đồng'],[100,'Bạc'],[250,'Vàng'],[500,'Bạch kim'],[800,'Kim cương'],[1200,'Huyền thoại']]
const fields=['kills','deaths','assists','farm','towers','earned','damageDone','healingDone']
const count=n=>Number.isFinite(n)?Math.max(0,Math.floor(n)):0
const nameOf=n=>typeof n==='string'?n.trim().replace(/\s+/g,' ').slice(0,22):''
const summary=row=>Object.fromEntries(fields.map(k=>[k,count(row?.[k])]))
const format=new Intl.NumberFormat('vi-VN')
const n=v=>format.format(count(v))
const winRate=r=>r.games?Math.round(100*r.wins/r.games)+'%':'—'
const kda=r=>[r.kills,r.deaths,r.assists].map(n).join(' / ')
const rate=r=>(r.kills+r.assists)/Math.max(1,r.deaths)
const ratio=r=>r.games?rate(r).toFixed(2).replace('.',','):'—'
const stamp=new Intl.DateTimeFormat('vi-VN',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'})
const heroLabel=id=>esc(heroes.get(id)?.name||id)
function rank(points){
 const i=tiers.filter(([start])=>points>=start).length-1
 const [start,label]=tiers[i]
 return {start,label,next:tiers[i+1]}
}

// Lifetime totals are independent from history and replay eviction.
let volatile=null
function load(){
 if(volatile)return volatile
 let data
 try{data=JSON.parse(localStorage.getItem(key))}catch{}
 const list=v=>Array.isArray(v)?v:[]
 const byHero=list(data?.byHero).filter(r=>heroes.has(r?.heroId)).map(r=>({
   heroId:r.heroId,games:count(r.games),wins:count(r.wins),...summary(r)
 }))
 return {
   name:nameOf(data?.name),points:count(data?.points),streak:count(data?.streak),best:count(data?.best),
   byHero,seen:list(data?.seen).filter(x=>typeof x==='string').slice(0,500),
   history:list(data?.history).filter(r=>heroes.has(r?.heroId)&&[0,1].includes(r.team)&&[0,1].includes(r.winner)&&
     Array.isArray(r.teammates)&&r.teammates.every(t=>heroes.has(t?.heroId))&&
     Number.isFinite(r.date)&&Math.abs(r.date)<=8.64e15).slice(0,historyLimit)
 }
}
function save(data){
 try{
   localStorage.setItem(key,JSON.stringify(data))
   volatile=null
 }catch{volatile=data}
}
export function careerName(){return load().name}

export function recordResult({state,slot,matchId,online=false,replayId=null}={}){
 if(![0,1].includes(state?.winner)||!Array.isArray(state.units)||
   ['training','botbattle','custom'].includes(state.rules)||state.watchClassic40||state.freeCast||state.cheat||state.test||state.debug||state.replay||state.testMode||state.testing||state.practice||state.cheats||state.playback||state.sandbox||state.training||state.spectator||state.dummy||state.units.some(h=>h.dummy)||!Number.isInteger(slot))return false
 const id=String(matchId??'').trim()
 const players=state.units.filter(u=>u.kind==='hero')
 const h=players.find(u=>u.slot===slot)
 if(!id||!h||h.bot||h.dummy||!heroes.has(h.code)||![0,1].includes(h.team))return false
 const data=load()
 if(data.seen.includes(id))return false
 const win=h.team===state.winner,rated=true
 const delta=rated?(win?20:-Math.min(12,data.points)):0
 data.points+=delta
 data.streak=win?data.streak+1:0
 data.best=Math.max(data.best,data.streak)
 const row={
   matchId:id,date:Date.now(),replayId,online:!!online,heroId:h.code,team:h.team,winner:state.winner,
   rules:state.rules,size:count(state.size)||1,time:count(state.time),level:count(h.level),
   score:teams.map((_,i)=>count(state.score?.[i])),...summary(h),
   teammates:players.filter(t=>t!==h&&t.team===h.team&&heroes.has(t.code)).map(t=>({
     name:nameOf(t.name),heroId:t.code,bot:!!t.bot,...summary(t)
   })),
   rated,delta,points:data.points,rank:rank(data.points).label
 }
 let stats=data.byHero.find(r=>r.heroId===h.code)
 if(!stats){
   stats={heroId:h.code,games:0,wins:0,...summary()}
   data.byHero.push(stats)
 }
 stats.games++
 if(win)stats.wins++
 for(const k of fields)stats[k]+=row[k]
 data.history.unshift(row)
 data.history.length=Math.min(data.history.length,historyLimit)
 data.seen=[id,...data.seen.slice(0,499)]
 if(!data.name)data.name=nameOf(h.name)
 save(data)
 return true
}

function totals(data){
 const total={games:0,wins:0,...summary()}
 for(const h of data.byHero)for(const k of Object.keys(total))total[k]+=h[k]
 return total
}
const stat=(value,label)=>`<div><strong>${value}</strong><small>${label}</small></div>`
function overview(data){
 const all=totals(data)
 const {start,label,next}=rank(data.points)
 const progress=next?`<progress value="${data.points-start}" max="${next[0]-start}" aria-label="Tiến độ lên hạng ${next[1]}"></progress>
   <small>Còn ${n(next[0]-data.points)} điểm để lên ${next[1]}</small>`:'<small>Đã đạt hạng cao nhất</small>'
 return `<div class="ca-rank">
   <div class="ca-crest">${icon('medal')}</div>
   <div><small>Hạng trên máy này</small><div class="ca-tier">${label} <span>${n(data.points)} điểm</span></div>${progress}</div>
   <p>Điểm cá nhân chỉ lưu trên máy này. Thắng +20, thua −12, tối thiểu 0. Mở cúp Vinh danh ở sảnh để xem điểm mùa Online.</p>
 </div>
 <div class="ca-stats">
   ${stat(n(all.games),'Tổng trận')}${stat(n(all.wins),'Thắng')}${stat(winRate(all),'Tỉ lệ thắng')}${stat(ratio(all),'KDA')}
   ${stat(n(all.farm),'Lính đã hạ')}${stat(n(all.towers),'Trụ đã phá')}${stat(n(data.streak),'Chuỗi thắng')}${stat(n(data.best),'Chuỗi tốt nhất')}
 </div>
 <div class="ca-heading"><h3>Trận gần đây</h3>${data.history.length>2?'<button data-page="1">Xem tất cả '+icon('next')+'</button>':''}</div>`
}
function league(data){
 if(!data.byHero.length)return empty('Hoàn thành trận đầu tiên để xem thứ hạng tướng của bạn.')
 const sorted=[...data.byHero].sort((a,b)=>b.wins-a.wins||b.games-a.games||rate(b)-rate(a))
 return `<p>Xếp hạng tướng của bạn trên máy này theo số trận thắng, sau đó đến số trận đã chơi và KDA.</p>
   <table><thead><tr><th scope="col">Hạng</th><th scope="col">Tướng</th><th scope="col">Trận</th><th scope="col">Thắng</th><th scope="col">Tỉ lệ</th><th scope="col">KDA</th></tr></thead>
   <tbody>${sorted.map((s,i)=>`<tr><td>${i+1}</td><th scope="row"><div>${pic(heroes.get(s.heroId))}${heroLabel(s.heroId)}</div></th>
     <td>${n(s.games)}</td><td>${n(s.wins)}</td><td>${winRate(s)}</td><td>${ratio(s)}</td></tr>`).join('')}</tbody></table>`
}
const empty=msg=>`<div class="ca-empty">${icon('shield')}<p>${msg}</p></div>`
function match(r,index,available){
 const won=r.winner===r.team
 const score=[r.team,1-r.team].map(i=>n(r.score?.[i])).join(' – ')
 const points=r.rated?`${r.delta>0?'+':''}${esc(r.delta)} điểm`:'Không tính điểm'
 const partners=r.teammates.map(t=>`<li>${pic(heroes.get(t.heroId))}<span>${esc(t.name)||heroLabel(t.heroId)}
   <small>${heroLabel(t.heroId)}</small></span><b>${kda(t)}</b></li>`).join('')
 return `<article class="${won?'ca-win':'ca-loss'}">
   <details><summary>
     ${pic(heroes.get(r.heroId))}<span><b>${heroLabel(r.heroId)}</b><small>${r.online?'Qua mạng':'Solo'} · ${n(r.size)}v${n(r.size)} · ${modes.get(r.rules)||'Khác'}</small></span>
     <span class="ca-outcome"><b>${won?'Thắng':'Thua'}</b><small>${points}</small></span>
     <span class="ca-kda"><b>${kda(r)}</b><small>${n(r.farm)} lính · ${clock(count(r.time))}</small></span>
     ${icon('next')}
   </summary>
   <div class="ca-report">
     <p>${stamp.format(r.date)} · ${teams[r.team]} ${score} ${teams[1-r.team]} · Cấp ${n(r.level)}</p>
     <div class="ca-stats">${stat(n(r.earned),'Vàng kiếm được')}${stat(n(r.damageDone),'Sát thương')}${stat(n(r.healingDone),'Hồi máu')}${stat(n(r.towers),'Trụ đã phá')}</div>
     ${partners?`<h3>Đồng đội</h3><ul>${partners}</ul>`:''}
   </div></details>
   ${available?`<button data-replay="${index}" aria-label="Xem lại trận của ${heroLabel(r.heroId)}">${icon('play')}Xem lại</button>`:'<small class="ca-no-replay">Không có bản ghi</small>'}
 </article>`
}

export function openCareer({onReplay,hasReplay,onName}={}){
 if(document.getElementById('career24'))return
 const data=load()
 const box=document.createElement('dialog')
 box.id='career24'
 box.setAttribute('aria-labelledby','ca-title')
 box.innerHTML=`<header><h2 id="ca-title">Hồ sơ trên máy</h2>
   <form><input aria-label="Tên người chơi" maxlength="22" required autocomplete="off" placeholder="Tên người chơi" value="${esc(data.name||'Người chơi')}">
   <button type="submit">${icon('save')}Lưu tên</button></form>
   <button data-close class="square" aria-label="Đóng hồ sơ" autofocus>${icon('close')}</button></header>
   <div class="ca-tabs">${['Tổng quan','Lịch sử đấu','Xếp hạng tướng'].map((label,i)=>`<button data-page="${i}">${label}</button>`).join('')}</div>
   <section></section><footer role="status"></footer>`
 const view=box.querySelector('section'),status=box.querySelector('footer')
 const form=box.querySelector('form'),input=form.querySelector('input')
 const notice=msg=>{
   status.textContent=volatile?'Bộ nhớ trình duyệt không khả dụng. Hồ sơ chỉ lưu trong phiên này.':msg||'Hồ sơ và điểm hạng chỉ lưu trong trình duyệt này.'
 }
 function playable(r){
   try{return r.replayId!=null&&typeof onReplay==='function'&&!!hasReplay?.(r.replayId)}
   catch{return false}
 }
 function history(filter){
   return data.history.map((r,i)=>{
     const win=r.team===r.winner
     if(filter==='wins'&&!win||filter==='losses'&&win)return ''
     const available=playable(r)
     return filter==='replays'&&!available?'':match(r,i,available)
   }).join('')||empty(data.history.length?'Không có trận phù hợp.':'Hoàn thành một trận đấu để xem lịch sử.')
 }
 function show(page){
   box.querySelectorAll('.ca-tabs button').forEach((b,i)=>{
     b.classList.toggle('on',i===page)
     b.setAttribute('aria-pressed',String(i===page))
   })
   if(page===0){
     view.innerHTML=overview(data)+(data.history.slice(0,2).map((r,i)=>match(r,i,playable(r))).join('')||
       empty('Hoàn thành trận đấu đầu tiên để ghi lại thành tích của bạn.'))
   }else if(page===1){
     view.innerHTML=`<div class="ca-heading"><span>${historyLimit} trận gần nhất</span>
       <select aria-label="Lọc lịch sử đấu"><option value="all">Tất cả</option><option value="wins">Trận thắng</option><option value="losses">Trận thua</option><option value="replays">Có bản ghi</option></select></div>
       <div class="ca-log">${history('all')}</div>`
     const filter=view.querySelector('select')
     filter.onchange=()=>{view.querySelector('.ca-log').innerHTML=history(filter.value)}
   }else view.innerHTML=league(data)
   view.scrollTop=0
 }
 function dismiss(){
   if(box.open)box.close()
   box.remove()
 }
 form.onsubmit=e=>{
   e.preventDefault()
   const name=nameOf(input.value)
   if(!name){input.setCustomValidity('Vui lòng nhập tên.');input.reportValidity();return}
   data.name=input.value=name
   save({...load(),name})
   notice('Đã lưu tên người chơi.')
   onName?.(name)
 }
 input.oninput=()=>input.setCustomValidity('')
 box.onkeydown=e=>e.stopPropagation()
 box.onclose=()=>box.remove()
 box.onclick=e=>{
   e.stopPropagation()
   if(e.target===box){
     const {left,right,top,bottom}=box.getBoundingClientRect()
     if(e.clientX<left||e.clientX>right||e.clientY<top||e.clientY>bottom)dismiss()
     return
   }
   const b=e.target.closest('button')
   if(!b)return
   if(b.hasAttribute('data-close'))return dismiss()
   if(b.hasAttribute('data-page'))return show(Number(b.dataset.page))
   if(b.hasAttribute('data-replay')){
     const r=data.history[Number(b.dataset.replay)]
     if(!playable(r)){notice('Bản ghi trận đấu này không còn trên máy.');b.disabled=true;return}
     dismiss()
     onReplay(r.replayId)
   }
 }
 notice()
 show(0)
 document.body.append(box)
 box.showModal()
 return dismiss
}
